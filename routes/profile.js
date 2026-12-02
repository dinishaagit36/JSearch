const router = require('express').Router();
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { upload, verifyUploads } = require('../middleware/upload');
const { httpError, str, toList, removeFiles } = require('../utils/helpers');
const { isPhone, normalizePhone } = require('../utils/validators');
const { cleanEducation, cleanExperience, cleanLinks, cleanCompanySize, strength } = require('../utils/profile');

router.use(requireAuth);

const out = (u) => ({ user: u, strength: strength(u) });

router.get('/', (req, res) => res.json(out(req.user)));

router.put('/', async (req, res) => {
  const u = req.user;
  const b = req.body || {};

  if (b.name !== undefined) {
    if (!str(b.name, 100)) throw httpError(400, 'Name cannot be empty');
    u.name = str(b.name, 100);
  }
  if (b.phone !== undefined) {
    if (!isPhone(b.phone)) throw httpError(400, 'Enter a valid phone number (7-15 digits)');
    const phone = normalizePhone(b.phone);
    if (phone !== u.phone) {
      if (await User.exists({ phone, _id: { $ne: u._id } })) throw httpError(409, 'That phone number is already used by another account');
      u.phone = phone;
    }
  }
  if (b.address !== undefined) u.address = str(b.address, 200);
  if (b.gender !== undefined) u.gender = ['Male', 'Female', 'Other'].includes(b.gender) ? b.gender : '';

  if (u.role === 'seeker') {
    if (b.headline !== undefined) u.headline = str(b.headline, 120);
    if (b.summary !== undefined) u.summary = str(b.summary, 1500);
    if (b.preferredLocation !== undefined) u.preferredLocation = str(b.preferredLocation, 120);
    if (b.dob !== undefined) {
      if (b.dob === '' || b.dob === null) u.dob = undefined;
      else {
        const d = new Date(b.dob);
        if (Number.isNaN(d.getTime()) || d > new Date()) throw httpError(400, 'Enter a valid date of birth');
        u.dob = d;
      }
    }
    if (b.expectedSalary !== undefined) {
      if (b.expectedSalary === '' || b.expectedSalary === null) u.expectedSalary = undefined;
      else {
        const n = Number(b.expectedSalary);
        if (!Number.isFinite(n) || n < 0) throw httpError(400, 'Enter a valid expected salary');
        u.expectedSalary = n;
      }
    }
    if (b.skills !== undefined) u.skills = toList(b.skills, { max: 30, len: 40 });
    if (b.education !== undefined) u.education = cleanEducation(b.education);
    if (b.experience !== undefined) u.experience = cleanExperience(b.experience);
    if (b.links !== undefined) u.links = cleanLinks(b.links);
  } else if (u.role === 'employer') {
    if (b.companyName !== undefined) {
      if (!str(b.companyName, 120)) throw httpError(400, 'Company name cannot be empty');
      u.companyName = str(b.companyName, 120);
    }
    if (b.companyLocation !== undefined) u.companyLocation = str(b.companyLocation, 120);
    if (b.companyDescription !== undefined) u.companyDescription = str(b.companyDescription, 2000);
    if (b.industry !== undefined) u.industry = str(b.industry, 80);
    if (b.companySize !== undefined) u.companySize = cleanCompanySize(b.companySize);
    if (b.website !== undefined) u.website = cleanLinks({ portfolio: b.website }).portfolio;
  }

  await u.save();
  res.json(out(u));
});

// Replace one stored file (photo / resume / logo) and delete the old one from disk.
async function replaceFile(req, res, slot, allowedRoles) {
  if (!allowedRoles.includes(req.user.role)) throw httpError(403, 'You do not have permission to do that');
  const f = req.file;
  if (!f) throw httpError(400, 'Choose a file to upload');
  const old = req.user[slot] && req.user[slot].filename;
  req.user[slot] = { filename: f.filename, originalName: f.originalname, mimeType: f.mimetype, size: f.size };
  await req.user.save();
  removeFiles([old]);
  res.json(out(req.user));
}

router.post('/photo', upload.single('photo'), verifyUploads, (req, res) => replaceFile(req, res, 'photo', ['seeker']));
router.post('/resume', upload.single('cv'), verifyUploads, (req, res) => replaceFile(req, res, 'resume', ['seeker']));
router.post('/logo', upload.single('logo'), verifyUploads, (req, res) => replaceFile(req, res, 'logo', ['employer']));

router.delete('/:slot', async (req, res) => {
  const slot = req.params.slot;
  if (!['photo', 'resume', 'logo'].includes(slot)) throw httpError(404, 'Not found');
  const old = req.user[slot] && req.user[slot].filename;
  req.user[slot] = undefined;
  await req.user.save();
  removeFiles([old]);
  res.json(out(req.user));
});

module.exports = router;
