const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { httpError, removeFiles } = require('../utils/helpers');
const { checkFile } = require('../utils/filetype');

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED = {
  cv: { exts: ['.pdf', '.doc', '.docx'], label: 'CV must be a PDF, DOC or DOCX file' },
  photo: { exts: ['.jpg', '.jpeg', '.png'], label: 'Photograph must be a JPG or PNG image' },
  logo: { exts: ['.jpg', '.jpeg', '.png'], label: 'Logo must be a JPG or PNG image' },
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  // Random server-side name: the client-supplied name is never used on disk.
  filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase()),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter(req, file, cb) {
    const rule = ALLOWED[file.fieldname];
    if (!rule) return cb(httpError(400, 'Unexpected file field'));
    if (!rule.exts.includes(path.extname(file.originalname).toLowerCase())) return cb(httpError(400, rule.label));
    cb(null, true);
  },
});

// Run after multer: confirms the file CONTENT matches its extension (rejects e.g. an .exe renamed to .pdf).
function verifyUploads(req, res, next) {
  const files = [];
  if (req.file) files.push(req.file);
  if (req.files) files.push(...(Array.isArray(req.files) ? req.files : Object.values(req.files).flat()));
  for (const f of files) {
    let ok = false;
    try { ok = checkFile(f.path, f.originalname); } catch (_) { ok = false; }
    if (!ok) {
      removeFiles(files.map((x) => x.filename));
      return next(httpError(400, `"${f.originalname}" is not a valid ${f.fieldname === 'cv' ? 'document' : 'image'} file`));
    }
  }
  next();
}

module.exports = { upload, verifyUploads };
