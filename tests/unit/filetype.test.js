const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { detect, extMatches, checkFile } = require('../../utils/filetype');

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(16)]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const DOCX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(16)]);
const DOC = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(16)]);
const EXE = Buffer.from('MZ\x90\x00\x03\x00\x00\x00 fake windows executable');

describe('filetype.detect', () => {
  it('recognises each supported signature', () => {
    assert.equal(detect(PDF), 'pdf');
    assert.equal(detect(PNG), 'png');
    assert.equal(detect(JPG), 'jpg');
    assert.equal(detect(DOCX), 'docx');
    assert.equal(detect(DOC), 'doc');
  });
  it('returns null for unknown, empty or too-short input', () => {
    assert.equal(detect(EXE), null);
    assert.equal(detect(Buffer.from('plain text file')), null);
    assert.equal(detect(Buffer.alloc(0)), null);
    assert.equal(detect(Buffer.from('%PD')), null);
    assert.equal(detect(undefined), null);
    assert.equal(detect(null), null);
  });
  it('does not mistake an empty zip (PK 05 06) for a DOCX', () => {
    assert.equal(detect(Buffer.from([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0])), null);
  });
});

describe('filetype.extMatches', () => {
  it('matches extension to detected type, case-insensitively', () => {
    assert.equal(extMatches('.pdf', 'pdf'), true);
    assert.equal(extMatches('.PDF', 'pdf'), true);
    assert.equal(extMatches('.jpeg', 'jpg'), true);
    assert.equal(extMatches('.jpg', 'jpg'), true);
    assert.equal(extMatches('.docx', 'docx'), true);
    assert.equal(extMatches('.doc', 'doc'), true);
  });
  it('rejects mismatches, unknown extensions and null types', () => {
    assert.equal(extMatches('.pdf', 'png'), false);
    assert.equal(extMatches('.docx', 'pdf'), false);
    assert.equal(extMatches('.exe', 'pdf'), false);
    assert.equal(extMatches('.gif', 'png'), false);
    assert.equal(extMatches('.pdf', null), false);
  });
});

describe('filetype.checkFile (reads the first bytes from disk)', () => {
  let dir;
  const write = (name, buf) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, buf);
    return p;
  };
  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsearch-filetype-'));
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('accepts a real PDF named .pdf and a real PNG named .png', () => {
    assert.equal(checkFile(write('a.pdf', PDF), 'resume.pdf'), true);
    assert.equal(checkFile(write('b.png', PNG), 'photo.png'), true);
    assert.equal(checkFile(write('c.jpg', JPG), 'photo.JPEG'), true);
  });
  it('rejects an executable renamed to .pdf', () => {
    assert.equal(checkFile(write('d.pdf', EXE), 'cv.pdf'), false);
  });
  it('rejects a PDF renamed to .png', () => {
    assert.equal(checkFile(write('e.png', PDF), 'photo.png'), false);
  });
  it('rejects a file shorter than the 4-byte signature', () => {
    assert.equal(checkFile(write('f.pdf', Buffer.from('%P')), 'cv.pdf'), false);
  });
  it('throws when the file does not exist (callers treat this as invalid)', () => {
    assert.throws(() => checkFile(path.join(dir, 'missing.pdf'), 'cv.pdf'));
  });
});
