const router = require('express').Router();
const User = require('../models/User');
const Job = require('../models/Job');
const { httpError, isValidId } = require('../utils/helpers');
const { shapeJob } = require('../utils/shape');

const notExpired = () => ({ $or: [{ deadline: null }, { deadline: { $gte: new Date() } }] });
const publicCompany = (u, openJobs) => ({
  id: u._id,
  name: u.companyName || u.name,
  location: u.companyLocation,
  description: u.companyDescription,
  website: u.website,
  industry: u.industry,
  size: u.companySize,
  logoUrl: u.logo && u.logo.filename ? `/api/files/logo/${u._id}` : null,
  openJobs,
});

// Companies that currently have open vacancies, busiest first.
router.get('/', async (req, res) => {
  const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 8));
  const rows = await Job.aggregate([
    { $match: { status: 'active', ...notExpired() } },
    { $group: { _id: '$employer', n: { $sum: 1 } } },
    { $sort: { n: -1 } },
    { $limit: limit * 2 },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) }, role: 'employer', isActive: true });
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const companies = rows.filter((r) => byId.has(String(r._id))).slice(0, limit).map((r) => publicCompany(byId.get(String(r._id)), r.n));
  res.json({ companies });
});

router.get('/:id', async (req, res) => {
  if (!isValidId(req.params.id)) throw httpError(404, 'Company not found');
  const u = await User.findOne({ _id: req.params.id, role: 'employer', isActive: true });
  if (!u) throw httpError(404, 'Company not found');
  const jobs = await Job.find({ employer: u._id, status: 'active', ...notExpired() }).sort({ featured: -1, publishedAt: -1 }).populate('employer', 'logo');
  res.json({ company: publicCompany(u, jobs.length), jobs: jobs.map((j) => shapeJob(j, req.user)) });
});

module.exports = router;
