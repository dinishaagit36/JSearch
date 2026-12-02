const fs = require('fs');
const path = require('path');
const config = require('../config');

const httpError = (status, message, extra) => Object.assign(new Error(message), { status }, extra);
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isValidId = (id) => /^[a-f\d]{24}$/i.test(String(id));
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);

// "a, b, c" or ["a","b"] -> unique, trimmed, length-limited list (case-insensitive de-duplication).
function toList(v, { max = 15, len = 40 } = {}) {
  const arr = Array.isArray(v) ? v : String(v ?? '').split(',');
  const seen = new Set();
  const out = [];
  for (const x of arr) {
    const s = String(x ?? '').trim().slice(0, len);
    const k = s.toLowerCase();
    if (s && !seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
    if (out.length >= max) break;
  }
  return out;
}

function removeFiles(names) {
  for (const n of names) {
    if (!n) continue;
    fs.unlink(path.join(config.uploadDir, path.basename(n)), () => {});
  }
}

module.exports = { httpError, escapeRegex, isValidId, str, toList, removeFiles };
