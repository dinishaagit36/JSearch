const router = require('express').Router();
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Payment = require('../models/Payment');
const AuditLog = require('../models/AuditLog');
const config = require('../config');
const { JOB_STATUSES } = require('../config/constants');
const { requireRole } = require('../middleware/auth');
const { httpError, isValidId, escapeRegex, str } = require('../utils/helpers');
const { cleanJobInput } = require('../utils/jobInput');
const { cleanCompanySize } = require('../utils/profile');
const { isPhone, normalizePhone } = require('../utils/validators');
const { shapeJob } = require('../utils/shape');
const { deleteJobCascade } = require('../utils/cleanup');
const { diff, logAction } = require('../utils/audit');

router.use(requireRole('admin'));
router.param('id', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));

const JOB_FIELDS = ['title', 'company', 'location', 'category', 'type', 'level', 'experienceYears', 'education', 'skills', 'vacancies', 'salaryMin', 'salaryMax', 'salaryNegotiable', 'requirements', 'description', 'deadline', 'status', 'featured', 'reviewNote'];
const ADMIN_JOB_STATUSES = ['active', 'pending_review', 'closed', 'rejected'];

const countBy = async (Model, field, match = {}) => {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: '$' + field, n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
};

// ---------- overview ----------
router.get('/stats', async (req, res) => {
  const [users, jobs, applications, categories, revenueRows, recentJobs, recentApps] = await Promise.all([
    countBy(User, 'role'),
    countBy(Job, 'status'),
    countBy(Application, 'status'),
    countBy(Job, 'category', { status: 'active' }),
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: '$purpose', total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
    Job.find().sort({ createdAt: -1 }).limit(6).select('title company status createdAt'),
    Application.find({ status: { $ne: 'pending_payment' } }).sort({ createdAt: -1 }).limit(6).populate('job', 'title').select('name status createdAt job'),
  ]);
  res.json({
    users,
    jobs,
    applications,
    categories,
    revenue: Object.fromEntries(revenueRows.map((r) => [r._id, { total: r.total, count: r.n }])),
    recentJobs: recentJobs.map((j) => ({ id: j._id, title: j.title, company: j.company, status: j.status, createdAt: j.createdAt })),
    recentApplications: recentApps.map((a) => ({ id: a._id, name: a.name, job: a.job && a.job.title, status: a.status, createdAt: a.createdAt })),
  });
});

// ---------- jobs: see everything anyone has posted ----------
router.get('/jobs', async (req, res) => {
  const filter = {};
  if (JOB_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const q = str(req.query.q, 60);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: rx }, { company: rx }, { location: rx }];
  }
  const jobs = await Job.find(filter).sort({ createdAt: -1 }).limit(300).populate('employer', 'name email companyName');
  const rows = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) }, status: { $nin: ['pending_payment', 'withdrawn'] } } },
    { $group: { _id: '$job', n: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((r) => [String(r._id), r.n]));
  res.json({
    jobs: jobs.map((j) => ({
      ...shapeJob({ ...j.toObject(), employer: j.employer && j.employer._id }, null),
      employer: j.employer && { id: j.employer._id, name: j.employer.name, email: j.employer.email, companyName: j.employer.companyName },
      applicants: counts.get(String(j._id)) || 0,
    })),
  });
});

router.get('/jobs/:id', async (req, res) => {
  const job = await Job.findById(req.params.id).populate('employer', 'name email companyName');
  if (!job) throw httpError(404, 'Job not found');
  res.json({
    job: {
      ...shapeJob({ ...job.toObject(), employer: job.employer && job.employer._id }, null),
      employer: job.employer && { id: job.employer._id, name: job.employer.name, email: job.employer.email, companyName: job.employer.companyName },
    },
  });
});

async function resolveEmployer(employerId, fallback) {
  if (employerId === undefined || employerId === '' || employerId === null) return fallback;
  if (!isValidId(employerId)) throw httpError(400, 'Invalid employer');
  const emp = await User.findOne({ _id: employerId, role: 'employer' });
  if (!emp) throw httpError(400, 'That employer account does not exist');
  return emp;
}

// Admin can post a vacancy for any company (or for itself); no fee, live immediately unless a status is given.
router.post('/jobs', async (req, res) => {
  const b = req.body || {};
  const emp = await resolveEmployer(b.employerId, req.user);
  const data = cleanJobInput({ ...b, company: str(b.company, 120) || emp.companyName }, { requireFutureDeadline: true });
  const status = ADMIN_JOB_STATUSES.includes(b.status) ? b.status : 'active';
  const job = await Job.create({ ...data, employer: emp._id, status, featured: b.featured === true || b.featured === 'true' });
  await logAction(req.user, 'job.create', 'job', job._id, `Created "${job.title}" at ${job.company}`);
  res.status(201).json({ id: job._id });
});

// Edit ANY field of any vacancy (fix a recruiter's mistakes). Every change is written to the activity log.
router.put('/jobs/:id', async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw httpError(404, 'Job not found');
  const b = req.body || {};
  const before = job.toObject();

  Object.assign(job, cleanJobInput({ ...b, company: str(b.company, 120) || job.company }));
  if (b.status !== undefined) {
    if (!ADMIN_JOB_STATUSES.includes(b.status) && b.status !== job.status) throw httpError(400, 'Invalid status');
    job.status = b.status;
  }
  if (b.featured !== undefined) job.featured = b.featured === true || b.featured === 'true';
  if (b.reviewNote !== undefined) job.reviewNote = str(b.reviewNote, 300);
  if (b.employerId) job.employer = (await resolveEmployer(b.employerId))._id;

  const changes = diff(before, job.toObject(), JOB_FIELDS);
  await job.save();
  if (Object.keys(changes).length) await logAction(req.user, 'job.edit', 'job', job._id, `Edited "${job.title}" (${Object.keys(changes).join(', ')})`, changes);
  res.json({ ok: true, changed: Object.keys(changes) });
});

// Approve / reject / close / re-open.
router.patch('/jobs/:id/status', async (req, res) => {
  const { status, note } = req.body || {};
  if (!ADMIN_JOB_STATUSES.includes(status)) throw httpError(400, 'Status must be active, pending_review, rejected or closed');
  const job = await Job.findById(req.params.id);
  if (!job) throw httpError(404, 'Job not found');
  if (job.status === 'pending_payment') throw httpError(409, 'The employer has not paid the posting fee yet');
  const from = job.status;
  job.status = status;
  job.reviewNote = status === 'rejected' ? str(note, 300) : '';
  await job.save();
  await logAction(req.user, `job.${status}`, 'job', job._id, `${from} -> ${status}: "${job.title}"${note ? ` (${str(note, 100)})` : ''}`);
  res.json({ ok: true });
});

router.patch('/jobs/:id/feature', async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw httpError(404, 'Job not found');
  job.featured = !!(req.body && req.body.featured);
  await job.save();
  await logAction(req.user, job.featured ? 'job.feature' : 'job.unfeature', 'job', job._id, `${job.featured ? 'Featured' : 'Un-featured'} "${job.title}"`);
  res.json({ ok: true, featured: job.featured });
});

router.delete('/jobs/:id', async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw httpError(404, 'Job not found');
  await deleteJobCascade(job._id);
  await logAction(req.user, 'job.delete', 'job', job._id, `Deleted "${job.title}" at ${job.company}`);
  res.json({ ok: true });
});

// ---------- applications ----------
router.get('/applications', async (req, res) => {
  const filter = { status: { $ne: 'pending_payment' } };
  if (req.query.status) filter.status = String(req.query.status);
  if (isValidId(req.query.jobId)) filter.job = req.query.jobId;
  const apps = await Application.find(filter).sort({ createdAt: -1 }).limit(300).populate('job', 'title company');
  res.json({
    applications: apps.map((a) => ({
      id: a._id,
      name: a.name,
      email: a.email,
      phone: a.phone,
      headline: a.headline,
      skills: a.skills,
      job: a.job && `${a.job.title} - ${a.job.company}`,
      expectedSalary: a.expectedSalary,
      status: a.status,
      hasCv: !!(a.cv && a.cv.filename),
      hasPhoto: !!(a.photo && a.photo.filename),
      createdAt: a.createdAt,
    })),
  });
});

// ---------- users ----------
router.get('/users', async (req, res) => {
  const filter = {};
  if (['seeker', 'employer', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  const q = str(req.query.q, 60);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { companyName: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(500);
  res.json({ users });
});

router.get('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  const [jobs, applications] = await Promise.all([Job.countDocuments({ employer: user._id }), Application.countDocuments({ applicant: user._id, status: { $ne: 'pending_payment' } })]);
  res.json({ user, stats: { jobs, applications } });
});

const USER_FIELDS = ['name', 'phone', 'address', 'headline', 'summary', 'companyName', 'companyLocation', 'companyDescription', 'website', 'industry', 'companySize'];

// Fix someone's profile / company details (e.g. a typo in a company name).
router.put('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  const b = req.body || {};
  const before = user.toObject();

  if (b.name !== undefined) {
    if (!str(b.name, 100)) throw httpError(400, 'Name cannot be empty');
    user.name = str(b.name, 100);
  }
  if (b.phone !== undefined) {
    if (!isPhone(b.phone)) throw httpError(400, 'Enter a valid phone number (7-15 digits)');
    const phone = normalizePhone(b.phone);
    if (phone !== user.phone) {
      if (await User.exists({ phone, _id: { $ne: user._id } })) throw httpError(409, 'That phone number is already used by another account');
      user.phone = phone;
    }
  }
  if (b.address !== undefined) user.address = str(b.address, 200);
  if (user.role === 'seeker') {
    if (b.headline !== undefined) user.headline = str(b.headline, 120);
    if (b.summary !== undefined) user.summary = str(b.summary, 1500);
  }
  if (user.role === 'employer') {
    if (b.companyName !== undefined) {
      if (!str(b.companyName, 120)) throw httpError(400, 'Company name cannot be empty');
      user.companyName = str(b.companyName, 120);
    }
    if (b.companyLocation !== undefined) user.companyLocation = str(b.companyLocation, 120);
    if (b.companyDescription !== undefined) user.companyDescription = str(b.companyDescription, 2000);
    if (b.website !== undefined) user.website = str(b.website, 200);
    if (b.industry !== undefined) user.industry = str(b.industry, 80);
    if (b.companySize !== undefined) user.companySize = cleanCompanySize(b.companySize);
  }

  const changes = diff(before, user.toObject(), USER_FIELDS);
  await user.save();
  if (Object.keys(changes).length) await logAction(req.user, 'user.edit', 'user', user._id, `Edited ${user.role} "${user.name}" (${Object.keys(changes).join(', ')})`, changes);
  res.json({ user });
});

router.patch('/users/:id/active', async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw httpError(400, 'You cannot deactivate your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  if (config.demoMode && /@jsearch\.local$/.test(user.email)) throw httpError(403, 'Demo accounts cannot be deactivated in the public demo');
  user.isActive = !!(req.body && req.body.isActive);
  await user.save();
  await logAction(req.user, user.isActive ? 'user.activate' : 'user.deactivate', 'user', user._id, `${user.isActive ? 'Activated' : 'Deactivated'} ${user.role} "${user.name}"`);
  res.json({ user });
});

// ---------- payments + activity log ----------
router.get('/payments', async (req, res) => {
  const list = await Payment.find().sort({ createdAt: -1 }).limit(300).populate('user', 'name email').populate('job', 'title');
  res.json({
    payments: list.map((p) => ({
      id: p._id,
      user: p.user && `${p.user.name} (${p.user.email})`,
      purpose: p.purpose,
      job: p.job && p.job.title,
      amount: p.amount,
      status: p.status,
      provider: p.provider,
      reference: p.providerRef,
      createdAt: p.createdAt,
    })),
  });
});

router.get('/audit', async (req, res) => {
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(150).lean();
  res.json({ logs: logs.map((l) => ({ id: l._id, actor: l.actorName, action: l.action, targetType: l.targetType, targetId: l.targetId, summary: l.summary, changes: l.changes, createdAt: l.createdAt })) });
});

module.exports = router;
