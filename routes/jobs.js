const router = require('express').Router();
const Job = require('../models/Job');
const User = require('../models/User');
const Comment = require('../models/Comment');
const Application = require('../models/Application');
const config = require('../config');
const { CATEGORIES, JOB_TYPES, LEVELS } = require('../config/constants');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError, escapeRegex, isValidId, str } = require('../utils/helpers');
const { cleanJobInput } = require('../utils/jobInput');
const { deleteJobCascade } = require('../utils/cleanup');
const { shapeJob } = require('../utils/shape');

router.param('id', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));
router.param('cid', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));

// Jobs past their deadline stop showing up (a job without a deadline never expires).
const notExpired = () => ({ $or: [{ deadline: null }, { deadline: { $gte: new Date() } }] });
const canManage = (user, job) => user && (user.role === 'admin' || String(job.employer && job.employer._id ? job.employer._id : job.employer) === String(user._id));

async function commentCounts(ids) {
  const rows = await Comment.aggregate([{ $match: { job: { $in: ids } } }, { $group: { _id: '$job', n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

// ---------- public search ----------
router.get('/', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const and = [{ status: 'active' }, notExpired()];

  const q = str(req.query.q, 60);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    and.push({ $or: [{ title: rx }, { company: rx }, { requirements: rx }, { skills: rx }, { category: rx }] });
  }
  const location = str(req.query.location, 60);
  if (location) and.push({ location: new RegExp(escapeRegex(location), 'i') });
  if (CATEGORIES.includes(req.query.category)) and.push({ category: req.query.category });
  if (JOB_TYPES.includes(req.query.type)) and.push({ type: req.query.type });
  if (LEVELS.includes(req.query.level)) and.push({ level: req.query.level });
  if (isValidId(req.query.company)) and.push({ employer: req.query.company });
  if (req.query.featured === '1') and.push({ featured: true });
  const minSalary = Number(req.query.minSalary);
  if (Number.isFinite(minSalary) && minSalary > 0) and.push({ $or: [{ salaryMax: { $gte: minSalary } }, { salaryMin: { $gte: minSalary } }] });
  const exp = req.query.experience === undefined || req.query.experience === '' ? NaN : Number(req.query.experience);
  if (Number.isFinite(exp) && exp >= 0) and.push({ experienceYears: { $lte: exp } }); // "jobs I'm qualified for"

  const sorts = {
    latest: { featured: -1, publishedAt: -1 },
    newest: { publishedAt: -1 },
    salary: { salaryMax: -1, publishedAt: -1 },
    popular: { views: -1, publishedAt: -1 },
  };
  const sort = sorts[req.query.sort] || sorts.latest;
  const filter = { $and: and };

  const [jobs, total] = await Promise.all([
    Job.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('employer', 'logo'),
    Job.countDocuments(filter),
  ]);
  const counts = await commentCounts(jobs.map((j) => j._id));
  res.json({
    jobs: jobs.map((j) => shapeJob(j, req.user, { commentCount: counts.get(String(j._id)) || 0 })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
});

// ---------- homepage facets: jobs per category and top locations ----------
router.get('/meta', async (req, res) => {
  const match = { $match: { status: 'active', ...notExpired() } };
  const [cats, locs, total] = await Promise.all([
    Job.aggregate([match, { $group: { _id: '$category', n: { $sum: 1 } } }]),
    Job.aggregate([match, { $group: { _id: '$location', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 8 }]),
    Job.countDocuments({ status: 'active', ...notExpired() }),
  ]);
  const byCat = new Map(cats.map((c) => [c._id, c.n]));
  res.json({
    total,
    categories: CATEGORIES.map((name) => ({ name, count: byCat.get(name) || 0 })),
    locations: locs.map((l) => ({ name: l._id, count: l.n })),
  });
});

// ---------- employer: my vacancies ----------
router.get('/mine', requireRole('employer'), async (req, res) => {
  const jobs = await Job.find({ employer: req.user._id }).sort({ createdAt: -1 });
  const rows = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) }, status: { $nin: ['pending_payment', 'withdrawn'] } } },
    { $group: { _id: '$job', n: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((r) => [String(r._id), r.n]));
  res.json({ jobs: jobs.map((j) => ({ ...shapeJob(j, req.user), applicants: counts.get(String(j._id)) || 0 })) });
});

// ---------- seeker: saved jobs ----------
router.get('/saved', requireRole('seeker'), async (req, res) => {
  const jobs = await Job.find({ _id: { $in: req.user.savedJobs }, status: 'active' }).populate('employer', 'logo');
  res.json({ jobs: jobs.map((j) => shapeJob(j, req.user)) });
});

// ---------- create (employer) ----------
// With a posting fee the vacancy waits for payment; either way an admin reviews it before it goes live.
router.post('/', requireRole('employer'), async (req, res) => {
  const data = cleanJobInput({ ...req.body, company: str(req.body && req.body.company, 120) || req.user.companyName || req.user.name }, { requireFutureDeadline: true });
  const job = await Job.create({
    ...data,
    employer: req.user._id,
    status: config.fees.jobPosting > 0 ? 'pending_payment' : 'pending_review',
  });
  res.status(201).json({ job: shapeJob(job, req.user), fee: config.fees.jobPosting });
});

// ---------- edit (employer, own vacancy). A rejected vacancy goes back to review after editing ----------
router.put('/:id', requireRole('employer'), async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job || String(job.employer) !== String(req.user._id)) throw httpError(404, 'Job not found');
  if (job.status === 'closed') throw httpError(409, 'A closed vacancy cannot be edited');
  // Only insist on a future deadline when the deadline is actually being changed.
  const newDeadline = req.body && req.body.deadline ? String(req.body.deadline).slice(0, 10) : '';
  const oldDeadline = job.deadline ? job.deadline.toISOString().slice(0, 10) : '';
  const data = cleanJobInput(
    { ...req.body, company: str(req.body && req.body.company, 120) || job.company },
    { requireFutureDeadline: !!newDeadline && newDeadline !== oldDeadline }
  );
  Object.assign(job, data);
  if (job.status === 'rejected') {
    job.status = config.fees.jobPosting > 0 ? 'pending_payment' : 'pending_review';
    job.reviewNote = '';
  }
  await job.save();
  res.json({ job: shapeJob(job, req.user) });
});

// ---------- single job ----------
router.get('/:id', async (req, res) => {
  const job = await Job.findById(req.params.id).populate('employer', 'logo companyName');
  if (!job || (job.status !== 'active' && !canManage(req.user, job))) throw httpError(404, 'Job not found');

  if (job.status === 'active' && !canManage(req.user, job)) {
    Job.updateOne({ _id: job._id }, { $inc: { views: 1 } }).catch(() => {});
    job.views += 1;
  }
  const [n, related] = await Promise.all([
    Comment.countDocuments({ job: job._id }),
    Job.find({ status: 'active', category: job.category, _id: { $ne: job._id }, ...notExpired() }).sort({ publishedAt: -1 }).limit(3).populate('employer', 'logo'),
  ]);
  res.json({
    job: shapeJob(job, req.user, { commentCount: n }),
    related: related.map((j) => shapeJob(j, req.user)),
  });
});

router.patch('/:id/close', requireAuth, async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job || !canManage(req.user, job)) throw httpError(404, 'Job not found');
  job.status = 'closed';
  await job.save();
  res.json({ job: shapeJob(job, req.user) });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job || !canManage(req.user, job)) throw httpError(404, 'Job not found');
  // Employers may only delete vacancies that were never published; admins can delete anything.
  if (req.user.role !== 'admin' && !['pending_payment', 'pending_review', 'rejected'].includes(job.status)) {
    throw httpError(403, 'Published vacancies cannot be deleted. Close the vacancy instead.');
  }
  await deleteJobCascade(job._id);
  res.json({ ok: true });
});

// ---------- save / unsave (bookmark) ----------
router.post('/:id/save', requireRole('seeker'), async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, status: 'active' }).select('_id');
  if (!job) throw httpError(404, 'Job not found');
  const already = req.user.savedJobs.some((x) => x.equals(job._id));
  await User.updateOne({ _id: req.user._id }, already ? { $pull: { savedJobs: job._id } } : { $addToSet: { savedJobs: job._id } });
  res.json({ saved: !already });
});

// ---------- questions & comments (one level of replies) ----------
router.get('/:id/comments', async (req, res) => {
  const list = await Comment.find({ job: req.params.id }).sort({ createdAt: 1 }).populate('user', 'name role').lean();
  const me = req.user;
  const byId = new Map();
  const top = [];
  for (const c of list) {
    const node = {
      id: c._id,
      text: c.text,
      createdAt: c.createdAt,
      user: { name: c.user ? c.user.name : 'Deleted user', role: c.user ? c.user.role : null },
      canDelete: !!me && (me.role === 'admin' || (c.user && String(c.user._id) === String(me._id))),
      replies: [],
    };
    byId.set(String(c._id), node);
    if (c.parent) {
      const p = byId.get(String(c.parent));
      if (p) p.replies.push(node);
    } else top.push(node);
  }
  res.json({ comments: top });
});

router.post('/:id/comments', requireAuth, async (req, res) => {
  const text = str(req.body && req.body.text, 500);
  if (!text) throw httpError(400, 'Comment cannot be empty');
  const job = await Job.findOne({ _id: req.params.id, status: 'active' });
  if (!job) throw httpError(404, 'Job not found');

  let parent = null;
  if (req.body.parent) {
    if (!isValidId(req.body.parent)) throw httpError(400, 'Invalid parent comment');
    const p = await Comment.findOne({ _id: req.body.parent, job: job._id, parent: null });
    if (!p) throw httpError(400, 'You can only reply to a top-level comment on this job');
    parent = p._id;
  }
  const c = await Comment.create({ job: job._id, user: req.user._id, text, parent });
  res.status(201).json({ id: c._id });
});

router.delete('/:id/comments/:cid', requireAuth, async (req, res) => {
  const c = await Comment.findOne({ _id: req.params.cid, job: req.params.id });
  if (!c) throw httpError(404, 'Comment not found');
  if (req.user.role !== 'admin' && String(c.user) !== String(req.user._id)) throw httpError(403, 'Not allowed');
  await Comment.deleteMany({ $or: [{ _id: c._id }, { parent: c._id }] });
  res.json({ ok: true });
});

module.exports = router;
