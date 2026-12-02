const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');

const COOKIE = 'jsearch_token';
const WEEK = 7 * 24 * 60 * 60 * 1000;

function setAuthCookie(res, user) {
  const token = jwt.sign({ id: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: WEEK });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.isProd });
}

// Attaches req.user (or null) on every API request.
async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies && req.cookies[COOKIE];
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const user = await User.findById(payload.id);
      if (user && user.isActive) req.user = user;
    } catch (_) {
      /* invalid or expired token: treat as logged out */
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue' });
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have permission to do that' });
  next();
};

module.exports = { setAuthCookie, clearAuthCookie, loadUser, requireAuth, requireRole };
