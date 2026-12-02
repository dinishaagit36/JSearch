const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { isEmail, isPhone, normalizePhone, passwordProblem } = require('../../utils/validators');

describe('validators.isEmail', () => {
  it('accepts normal addresses and trims whitespace', () => {
    assert.equal(isEmail('a@b.co'), true);
    assert.equal(isEmail('first.last+tag@example.com.np'), true);
    assert.equal(isEmail('  a@b.co  '), true);
  });
  it('rejects malformed addresses', () => {
    for (const v of ['', 'a', 'a@b', '@b.co', 'a@.co', 'a b@c.com', 'a@b@c.com', null, undefined]) {
      assert.equal(isEmail(v), false, `should reject ${JSON.stringify(v)}`);
    }
  });
  it('rejects addresses longer than 150 characters', () => {
    assert.equal(isEmail('a'.repeat(140) + '@b.com'), true);
    assert.equal(isEmail('a'.repeat(150) + '@b.com'), false);
  });
});

describe('validators.normalizePhone / isPhone', () => {
  it('strips spaces and dashes', () => {
    assert.equal(normalizePhone('98 00-000 001'), '9800000001');
    assert.equal(normalizePhone(null), '');
  });
  it('accepts 7-15 digits with optional leading +', () => {
    assert.equal(isPhone('9800000001'), true);
    assert.equal(isPhone('+977 980-0000001'), true);
    assert.equal(isPhone('1234567'), true);
    assert.equal(isPhone('123456789012345'), true);
  });
  it('rejects too short, too long and non-numeric values (boundary values)', () => {
    assert.equal(isPhone('123456'), false); // 6 digits
    assert.equal(isPhone('1234567890123456'), false); // 16 digits
    assert.equal(isPhone('98abc00001'), false);
    assert.equal(isPhone(''), false);
    assert.equal(isPhone(undefined), false);
  });
});

describe('validators.passwordProblem', () => {
  it('returns null for an acceptable password', () => {
    assert.equal(passwordProblem('abcdefg1'), null);
    assert.equal(passwordProblem('Passw0rd!'), null);
  });
  it('enforces the minimum length of 8', () => {
    assert.match(passwordProblem('abc1234'), /at least 8/);
    assert.equal(passwordProblem('abc12345'), null);
  });
  it('enforces the maximum length of 72', () => {
    assert.equal(passwordProblem('a1' + 'x'.repeat(70)), null); // exactly 72
    assert.match(passwordProblem('a1' + 'x'.repeat(71)), /too long/);
  });
  it('requires a letter and a digit', () => {
    assert.match(passwordProblem('abcdefgh'), /letter and one number/);
    assert.match(passwordProblem('12345678'), /letter and one number/);
  });
  it('treats missing values as too short', () => {
    assert.match(passwordProblem(undefined), /at least 8/);
    assert.match(passwordProblem(null), /at least 8/);
  });
});
