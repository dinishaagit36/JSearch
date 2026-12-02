// Validation of the structured parts of a profile + the "profile strength" meter.
const { EDUCATION, COMPANY_SIZES } = require('../config/constants');
const { httpError, str } = require('./helpers');

const LEVELS = EDUCATION.filter((e) => e !== 'Any');

function asDate(v, label) {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  const d = new Date(/^\d{4}-\d{2}$/.test(s) ? `${s}-01T00:00:00.000Z` : s);
  if (Number.isNaN(d.getTime())) throw httpError(400, `${label} is not a valid date`);
  return d;
}

function cleanEducation(input) {
  if (!Array.isArray(input)) throw httpError(400, 'Education must be a list');
  if (input.length > 8) throw httpError(400, 'You can add up to 8 education entries');
  const maxYear = new Date().getFullYear() + 6;
  return input.map((e, i) => {
    const n = i + 1;
    const level = str(e && e.level, 20);
    if (!LEVELS.includes(level)) throw httpError(400, `Education #${n}: choose a level`);
    const institution = str(e.institution, 120);
    if (!institution) throw httpError(400, `Education #${n}: institution is required`);
    let year = null;
    if (e.year !== undefined && e.year !== null && e.year !== '') {
      year = Number(e.year);
      if (!Number.isInteger(year) || year < 1950 || year > maxYear) throw httpError(400, `Education #${n}: enter a valid year`);
    }
    return { level, degree: str(e.degree, 100), institution, year, grade: str(e.grade, 30) };
  });
}

function cleanExperience(input) {
  if (!Array.isArray(input)) throw httpError(400, 'Experience must be a list');
  if (input.length > 10) throw httpError(400, 'You can add up to 10 experience entries');
  return input.map((e, i) => {
    const n = i + 1;
    const title = str(e && e.title, 100);
    const company = str(e && e.company, 120);
    if (!title) throw httpError(400, `Experience #${n}: job title is required`);
    if (!company) throw httpError(400, `Experience #${n}: company is required`);
    const from = asDate(e.from, `Experience #${n} start date`);
    if (!from) throw httpError(400, `Experience #${n}: start date is required`);
    const current = e.current === true || e.current === 'true';
    const to = current ? null : asDate(e.to, `Experience #${n} end date`);
    if (to && to < from) throw httpError(400, `Experience #${n}: end date is before the start date`);
    return { title, company, from, to, current, description: str(e.description, 600) };
  });
}

function cleanLinks(input) {
  const out = {};
  for (const key of ['linkedin', 'github', 'portfolio']) {
    let v = str(input && input[key], 200);
    if (!v) { out[key] = ''; continue; }
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    let u;
    try { u = new URL(v); } catch (_) { throw httpError(400, `Enter a valid ${key} link`); }
    if (!['http:', 'https:'].includes(u.protocol)) throw httpError(400, `Enter a valid ${key} link`);
    out[key] = u.toString();
  }
  return out;
}

const cleanCompanySize = (v) => {
  if (v === undefined || v === null || v === '') return '';
  if (!COMPANY_SIZES.includes(v)) throw httpError(400, 'Invalid company size');
  return v;
};

// Job-seeker profile strength. Weights add up to 100.
function seekerStrength(u) {
  const checks = [
    [10, !!(u.photo && u.photo.filename), 'photo', 'Add a profile photo'],
    [10, !!(u.headline && u.headline.trim()), 'headline', 'Write a headline'],
    [10, !!(u.summary && u.summary.trim().length >= 30), 'summary', 'Write a short summary (30+ characters)'],
    [5, !!(u.address && u.address.trim()), 'address', 'Add your address'],
    [20, (u.skills || []).length >= 3, 'skills', 'Add at least 3 skills'],
    [15, (u.education || []).length >= 1, 'education', 'Add your education'],
    [10, (u.experience || []).length >= 1, 'experience', 'Add work experience'],
    [15, !!(u.resume && u.resume.filename), 'resume', 'Upload your CV / resume'],
    [5, !!(u.links && (u.links.linkedin || u.links.github || u.links.portfolio)), 'links', 'Add a LinkedIn, GitHub or portfolio link'],
  ];
  return {
    percent: checks.reduce((n, c) => n + (c[1] ? c[0] : 0), 0),
    missing: checks.filter((c) => !c[1]).map((c) => ({ key: c[2], label: c[3] })),
  };
}

function companyStrength(u) {
  const checks = [
    [25, !!(u.logo && u.logo.filename), 'logo', 'Upload your company logo'],
    [25, !!(u.companyDescription && u.companyDescription.trim().length >= 30), 'companyDescription', 'Describe your company (30+ characters)'],
    [15, !!u.companyLocation, 'companyLocation', 'Add your location'],
    [15, !!u.industry, 'industry', 'Choose your industry'],
    [10, !!u.companySize, 'companySize', 'Add your company size'],
    [10, !!u.website, 'website', 'Add your website'],
  ];
  return {
    percent: checks.reduce((n, c) => n + (c[1] ? c[0] : 0), 0),
    missing: checks.filter((c) => !c[1]).map((c) => ({ key: c[2], label: c[3] })),
  };
}

const strength = (u) => (u.role === 'employer' ? companyStrength(u) : u.role === 'seeker' ? seekerStrength(u) : { percent: 100, missing: [] });

module.exports = { cleanEducation, cleanExperience, cleanLinks, cleanCompanySize, seekerStrength, companyStrength, strength };
