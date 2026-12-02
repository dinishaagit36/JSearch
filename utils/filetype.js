// Checks the first bytes of an uploaded file ("magic numbers") so a renamed .exe can't pass as a .pdf.
const fs = require('fs');
const path = require('path');

function detect(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf.slice(0, 4).toString('latin1') === '%PDF') return 'pdf';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'docx'; // zip container
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return 'doc';
  return null;
}

const EXT_TYPES = { '.pdf': ['pdf'], '.doc': ['doc'], '.docx': ['docx'], '.jpg': ['jpg'], '.jpeg': ['jpg'], '.png': ['png'] };
const extMatches = (ext, type) => !!type && (EXT_TYPES[String(ext).toLowerCase()] || []).includes(type);

function checkFile(filepath, originalName) {
  const fd = fs.openSync(filepath, 'r');
  try {
    const buf = Buffer.alloc(8);
    fs.readSync(fd, buf, 0, 8, 0);
    return extMatches(path.extname(originalName), detect(buf));
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { detect, extMatches, checkFile };
