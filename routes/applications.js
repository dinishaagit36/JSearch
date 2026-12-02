const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const router = require('express').Router();
const Application = require('../models/Application');
const Job = require('../models/Job');
const config = require('../config');
const { AVAILABILITY } = require('../config/constants');
const { upload, verifyUploads } = require('../middleware/upload');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError, isValidId, str, removeFiles } = require('../utils/helpers');
const { shapeApp } = require('../utils/shape');

// Statuses an employer/admin may move an application to.
const REVIEW_STATUSES = ['under_review', 'shortlisted', 'interview', 'hired', 'rejected'];
const FILE_FIELDS = 'filename originalName mimeType size';

router.param('id', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));
router.param('jobId', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));

// Applications get their own copy of the profile files, so deleting/replacing the profile later can't break them.
function copyStored(file, { required }) {
  if (!file || !file.filename) return undefined;
  const name = crypto.randomBytes(16).toString('hex') + path.extname(file.filename);
  try {
    fs.copyFileSync(path.join(config.uploadDir, path.basename(file.filename)), path.join(config.uploadDir, name));
  } catch (_) {
    if (required) throw httpError(400, 'Your saved CV could not be found. Please upload it again on your profile.');
    return undefined;
  }
  return { filename: name, originalName: file.originalName, mimeType: file.mimeType, size: file.size };
}

// ---------- apply (job seeker). Uses the profile + optional new CV + cover letter ----------
router.post('/', requireRole('seeker'), upload.single('cv'), verifyUploads, async (req, res) => {
  const newCv = req.file;
  const created = [newCv && newCv.filename];
  try {
    const b = req.body || {};
    const u = req.user;
    if (!isValidId(b.jobId)) throw httpError(400, 'Choose a job to apply for');
    const job = await Job.findOne({ _id: b.jobId, status: 'active' });
    if (!job) throw httpError(404, 'This vacancy is no longer open');
    if (job.vacancies < 1) throw httpError(409, 'There are no vacancies left for this job');
    if (job.deadline && job.deadline < new Date()) throw httpError(409, 'The application deadline for this job has passed');

    const missing = [];
    if (!u.name) missing.push('name');
    if (!u.phone) missing.push('phone');
    if (!(u.skills || []).length) missing.push('at least one skill');
    if (!newCv && !(u.resume && u.resume.filename)) missing.push('a CV / resume');
    if (missing.length) throw httpError(400, `Please complete your profile first: add ${missing.join(', ')}.`, { code: 'PROFILE_INCOMPLETE' });

    const coverLetter = str(b.coverLetter, 2000);
    const availability = AVAILABILITY.includes(b.availability) ? b.availability : 'Immediately';
    let expectedSalary = u.expectedSalary;
    if (b.expectedSalary !== undefined && b.expectedSalary !== '') {
      expectedSalary = Number(b.expectedSalary);
      if (!Number.isFinite(expectedSalary) || expectedSalary < 0) throw httpError(400, 'Enter a valid expected salary');
    }

    // An unpaid or withdrawn earlier attempt is replaced; any other earlier application blocks a duplicate.
    const existing = await Application.findOne({ job: job._id, applicant: u._id });
    if (existing) {
      if (!['pending_payment', 'withdrawn'].includes(existing.status)) throw httpError(409, 'You have already applied for this job');
      removeFiles([existing.cv && existing.cv.filename, existing.photo && existing.photo.filename]);
      await existing.deleteOne();
    }

    const cv = newCv
      ? { filename: newCv.filename, originalName: newCv.originalname, mimeType: newCv.mimetype, size: newCv.size }
      : copyStored(u.resume, { required: true });
    const photo = copyStored(u.photo, { required: false });
    created.push(!newCv && cv && cv.filename, photo && photo.filename);

    const needsPayment = config.fees.application > 0;
    const status = needsPayment ? 'pending_payment' : 'submitted';
    const app = await Application.create({
      job: job._id,
      applicant: u._id,
      name: u.name,
      phone: u.phone,
      email: u.email,
      address: u.address,
      dob: u.dob,
      headline: u.headline,
      summary: u.summary,
      skills: u.skills,
      education: u.education.map((e) => e.toObject()),
      experience: u.experience.map((e) => e.toObject()),
      links: u.links ? { linkedin: u.links.linkedin, github: u.links.github, portfolio: u.links.portfolio } : {},
      cv,
      photo,
      coverLetter,
      expectedSalary,
      availability,
      status,
      statusHistory: [{ status, note: needsPayment ? 'Application created, awaiting fee payment' : 'Application submitted' }],
    });
    res.status(201).json({ application: { id: app._id, status: app.status }, fee: config.fees.application });
  } catch (err) {
    removeFiles(created); // nothing was saved, so don't leave orphan files behind
    throw err;
  }
});

// ---------- job seeker: my applications ----------
router.get('/mine', requireRole('seeker'), async (req, res) => {
  const apps = await Application.find({ applicant: req.user._id }).sort({ createdAt: -1 }).populate('job', 'title company location status');
  res.json({ applications: apps.map((a) => shapeApp(a)) });
});

// ---------- employer / admin: applicants of one job ----------
router.get('/job/:jobId', requireAuth, async (req, res) => {
  const job = await Job.findById(req.params.jobId);
  if (!job) throw httpError(404, 'Job not found');
  if (req.user.role !== 'admin' && String(job.employer) !== String(req.user._id)) throw httpError(403, 'Not allowed');
  const filter = { job: job._id, status: { $nin: ['pending_payment'] } };
  if (req.query.status) filter.status = String(req.query.status);
  const apps = await Application.find(filter).sort({ createdAt: -1 });
  res.json({
    job: { id: job._id, title: job.title, vacancies: job.vacancies, status: job.status },
    applications: apps.map((a) => shapeApp(a, { forEmployer: true })),
  });
});

async function loadForReview(req) {
  const app = await Application.findById(req.params.id).populate('job');
  if (!app) throw httpError(404, 'Application not found');
  const isAdmin = req.user.role === 'admin';
  const isEmployer = !!app.job && String(app.job.employer) === String(req.user._id);
  const isApplicant = String(app.applicant) === String(req.user._id);
  return { app, isAdmin, isEmployer, isApplicant };
}

// ---------- employer / admin: move an application through the pipeline ----------
router.patch('/:id/status', requireAuth, async (req, res) => {
  const { app, isAdmin, isEmployer } = await loadForReview(req);
  if (!isAdmin && !isEmployer) throw httpError(403, 'Not allowed');
  const status = req.body && req.body.status;
  if (!REVIEW_STATUSES.includes(status)) throw httpError(400, 'Invalid status');
  if (app.status === 'pending_payment') throw httpError(409, 'The applicant has not paid the application fee yet');
  if (app.status === 'withdrawn') throw httpError(409, 'The applicant has withdrawn this application');

  if (req.body.employerNote !== undefined) app.employerNote = str(req.body.employerNote, 500);
  const job = app.job;
  if (app.status !== status) {
    const wasHired = app.status === 'hired';
    app.status = status;
    app.statusHistory.push({ status, note: str(req.body.note, 300) });
    // Filling a vacancy reduces the count; the job closes automatically when none are left.
    if (status === 'hired' && job.vacancies > 0) {
      job.vacancies -= 1;
      if (job.vacancies === 0 && job.status === 'active') job.status = 'closed';
      await job.save();
    } else if (wasHired) {
      job.vacancies += 1;
      await job.save();
    }
  }
  await app.save();
  res.json({ application: shapeApp(app, { forEmployer: true }) });
});

// ---------- job seeker: withdraw ----------
router.patch('/:id/withdraw', requireRole('seeker'), async (req, res) => {
  const app = await Application.findOne({ _id: req.params.id, applicant: req.user._id });
  if (!app) throw httpError(404, 'Application not found');
  if (['hired', 'rejected', 'withdrawn'].includes(app.status)) throw httpError(409, 'This application can no longer be withdrawn');
  app.status = 'withdrawn';
  app.statusHistory.push({ status: 'withdrawn', note: 'Withdrawn by applicant' });
  await app.save();
  res.json({ application: shapeApp(app) });
});

// ---------- download CV / photograph (applicant, the job's employer, or admin) ----------
router.get('/:id/files/:kind', requireAuth, async (req, res) => {
  const kind = req.params.kind;
  if (!['cv', 'photo'].includes(kind)) throw httpError(404, 'Not found');
  const { app, isAdmin, isEmployer, isApplicant } = await loadForReview(req);
  if (!isAdmin && !isEmployer && !isApplicant) throw httpError(403, 'Not allowed');
  if (isEmployer && app.status === 'pending_payment') throw httpError(403, 'Not allowed');
  const f = app[kind];
  if (!f || !f.filename) throw httpError(404, 'File not found');

  const full = path.join(config.uploadDir, path.basename(f.filename));
  if (kind === 'cv') res.attachment(f.originalName || 'cv');
  res.set('Cache-Control', 'private, max-age=60');
  res.sendFile(full, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'File not found' });
  });
});

module.exports = router;
