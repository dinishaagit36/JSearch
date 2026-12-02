const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const config = require('../config');
const { setAuthCookie, clearAuthCookie, requireAuth } = require('../middleware/auth');
const { httpError, str } = require('../utils/helpers');
const { isEmail, isPhone, normalizePhone, passwordProblem } = require('../utils/validators');

router.post('/register', async (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 100);
  const email = str(b.email, 150).toLowerCase();
  const phone = normalizePhone(b.phone);
  const password = String(b.password ?? '');
  const role = b.role === 'employer' ? 'employer' : 'seeker'; // admins can never self-register

  if (!name) throw httpError(400, 'Full name is required');
  if (!isEmail(email)) throw httpError(400, 'Enter a valid email address');
  if (!isPhone(phone)) throw httpError(400, 'Enter a valid phone number (7-15 digits)');
  const problem = passwordProblem(password);
  if (problem) throw httpError(400, problem);
  if (b.confirmPassword !== undefined && b.confirmPassword !== password) throw httpError(400, 'Passwords do not match');
  if (role === 'employer' && !str(b.companyName, 120)) throw httpError(400, 'Company name is required for employer accounts');

  if (await User.findOne({ $or: [{ email }, { phone }] })) {
    throw httpError(409, 'An account with this email or phone number already exists');
  }

  const user = await User.create({
    name,
    email,
    phone,
    role,
    companyName: role === 'employer' ? str(b.companyName, 120) : '',
    companyLocation: role === 'employer' ? str(b.companyLocation, 120) : '',
    passwordHash: await bcrypt.hash(password, 10),
  });

  setAuthCookie(res, user);
  res.status(201).json({ user });
});

router.post('/login', async (req, res) => {
  const identifier = str(req.body && req.body.identifier, 150);
  const password = String((req.body && req.body.password) ?? '');
  if (!identifier || !password) throw httpError(400, 'Enter your email/phone and password');

  const user = await User.findOne({
    $or: [{ email: identifier.toLowerCase() }, { phone: normalizePhone(identifier) }],
  }).select('+passwordHash');

  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw httpError(401, 'Incorrect email/phone or password');
  if (!user.isActive) throw httpError(403, 'This account has been deactivated. Contact support.');

  setAuthCookie(res, user);
  res.json({ user });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user || null });
});

router.post('/me/password', requireAuth, async (req, res) => {
  if (config.demoMode) throw httpError(403, 'Password changes are disabled in the public demo');
  const { currentPassword, newPassword } = req.body || {};
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(String(currentPassword ?? ''), user.passwordHash))) {
    throw httpError(400, 'Current password is incorrect');
  }
  const problem = passwordProblem(newPassword);
  if (problem) throw httpError(400, problem);
  user.passwordHash = await bcrypt.hash(String(newPassword), 10);
  await user.save();
  res.json({ ok: true });
});

module.exports = router;
