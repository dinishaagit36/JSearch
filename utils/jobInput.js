// Validates and normalises a job posting. Shared by employers (create/edit) and admins (create/edit).
const { CATEGORIES, JOB_TYPES, LEVELS, EDUCATION } = require('../config/constants');
const { httpError, str, toList } = require('./helpers');

const choice = (value, allowed, fallback, label) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (!allowed.includes(value)) throw httpError(400, `Invalid ${label}`);
  return value;
};

function money(v, label) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100000000) throw httpError(400, `${label} must be a valid amount`);
  return Math.round(n);
}

function parseDeadline(v, requireFuture) {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  // A plain date means "until the end of that day".
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s);
  if (Number.isNaN(d.getTime())) throw httpError(400, 'Enter a valid application deadline');
  if (requireFuture && d < new Date()) throw httpError(400, 'Application deadline cannot be in the past');
  return d;
}

function cleanJobInput(b, { requireFutureDeadline = false } = {}) {
  b = b || {};
  const out = {
    title: str(b.title, 120),
    company: str(b.company, 120),
    location: str(b.location, 120),
    requirements: str(b.requirements, 3000),
    description: str(b.description, 5000),
    skills: toList(b.skills, { max: 15, len: 30 }),
  };
  if (!out.title) throw httpError(400, 'Job title is required');
  if (!out.company) throw httpError(400, 'Company name is required');
  if (!out.location) throw httpError(400, 'Location is required');
  if (!out.requirements) throw httpError(400, 'Job requirements are required');

  out.category = choice(b.category, CATEGORIES, 'Other', 'category');
  out.type = choice(b.type, JOB_TYPES, 'Full-Time', 'job type');
  out.level = choice(b.level, LEVELS, 'Entry Level', 'job level');
  out.education = choice(b.education, EDUCATION, 'Any', 'education level');

  const exp = b.experienceYears === undefined || b.experienceYears === '' ? 0 : Number(b.experienceYears);
  if (!Number.isInteger(exp) || exp < 0 || exp > 30) throw httpError(400, 'Experience must be a whole number between 0 and 30 years');
  out.experienceYears = exp;

  const vacancies = Number(b.vacancies);
  if (!Number.isInteger(vacancies) || vacancies < 1 || vacancies > 10000) throw httpError(400, 'Vacancies must be a whole number of at least 1');
  out.vacancies = vacancies;

  out.salaryMin = money(b.salaryMin, 'Minimum salary');
  out.salaryMax = money(b.salaryMax, 'Maximum salary');
  if (out.salaryMin !== null && out.salaryMax !== null && out.salaryMax < out.salaryMin) {
    throw httpError(400, 'Maximum salary cannot be lower than minimum salary');
  }
  out.salaryNegotiable = b.salaryNegotiable === true || b.salaryNegotiable === 'true' || b.salaryNegotiable === 'on';

  out.deadline = parseDeadline(b.deadline, requireFutureDeadline);
  return out;
}

module.exports = { cleanJobInput };
