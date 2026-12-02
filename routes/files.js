const path = require('path');
const router = require('express').Router();
const User = require('../models/User');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { httpError, isValidId } = require('../utils/helpers');

router.param('userId', (req, res, next, val) => (isValidId(val) ? next() : next(httpError(404, 'Not found'))));

function send(res, file, { download = false, cache = 'private, max-age=60' } = {}) {
  if (!file || !file.filename) throw httpError(404, 'File not found');
  if (download) res.attachment(file.originalName || 'file');
  res.set('Cache-Control', cache);
  res.sendFile(path.join(config.uploadDir, path.basename(file.filename)), (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'File not found' });
  });
}

// Company logos are public (they appear on job cards).
router.get('/logo/:userId', async (req, res) => {
  const u = await User.findOne({ _id: req.params.userId, role: 'employer', isActive: true }).select('logo');
  send(res, u && u.logo, { cache: 'public, max-age=300' });
});

// A person's own photo / CV (admins can open any). Employers get applicants' files through the application instead.
async function ownFile(req, res, slot, download) {
  if (String(req.user._id) !== req.params.userId && req.user.role !== 'admin') throw httpError(403, 'Not allowed');
  const u = await User.findById(req.params.userId).select(slot);
  send(res, u && u[slot], { download });
}
router.get('/avatar/:userId', requireAuth, (req, res) => ownFile(req, res, 'photo', false));
router.get('/resume/:userId', requireAuth, (req, res) => ownFile(req, res, 'resume', true));

module.exports = router;
