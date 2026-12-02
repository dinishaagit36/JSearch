const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { httpError, escapeRegex, isValidId, str, toList } = require('../../utils/helpers');

describe('helpers.httpError', () => {
  it('creates an Error carrying a status and extra fields', () => {
    const e = httpError(409, 'Nope', { code: 'X' });
    assert.ok(e instanceof Error);
    assert.equal(e.status, 409);
    assert.equal(e.message, 'Nope');
    assert.equal(e.code, 'X');
  });
});

describe('helpers.escapeRegex', () => {
  it('escapes every regex metacharacter so user input cannot form a pattern', () => {
    const special = '.*+?^${}()|[]\\';
    const rx = new RegExp(escapeRegex(special));
    assert.ok(rx.test(special));
    assert.ok(!new RegExp(escapeRegex('a.c')).test('abc'));
  });
  it('neutralises a catastrophic-backtracking style pattern', () => {
    const rx = new RegExp(escapeRegex('(a+)+$'));
    assert.ok(!rx.test('aaaaaaaaaaaaaaaaaaaa!'));
    assert.ok(rx.test('(a+)+$'));
  });
});

describe('helpers.isValidId', () => {
  it('accepts 24-character hex strings', () => {
    assert.equal(isValidId('507f1f77bcf86cd799439011'), true);
    assert.equal(isValidId('507F1F77BCF86CD799439011'), true);
  });
  it('rejects everything else', () => {
    for (const v of ['', 'abc', '507f1f77bcf86cd79943901', '507f1f77bcf86cd7994390111', '507f1f77bcf86cd79943901g', undefined, null, { $ne: 1 }]) {
      assert.equal(isValidId(v), false, `should reject ${JSON.stringify(v)}`);
    }
  });
});

describe('helpers.str', () => {
  it('trims, converts null/undefined to empty and limits length', () => {
    assert.equal(str('  hi  '), 'hi');
    assert.equal(str(null), '');
    assert.equal(str(undefined), '');
    assert.equal(str(42), '42');
    assert.equal(str('abcdef', 3), 'abc');
  });
  it('defaults to a 500-character limit', () => {
    assert.equal(str('x'.repeat(600)).length, 500);
  });
});

describe('helpers.toList', () => {
  it('splits comma separated text', () => {
    assert.deepEqual(toList('a, b ,c'), ['a', 'b', 'c']);
  });
  it('accepts arrays and drops blanks', () => {
    assert.deepEqual(toList(['a', '', '  ', 'b']), ['a', 'b']);
  });
  it('removes case-insensitive duplicates, keeping the first spelling', () => {
    assert.deepEqual(toList(['React', 'react', 'REACT', 'Vue']), ['React', 'Vue']);
  });
  it('limits the number of items and the length of each', () => {
    assert.equal(toList(Array.from({ length: 50 }, (_, i) => 'x' + i), { max: 5 }).length, 5);
    assert.equal(toList(['y'.repeat(100)], { len: 10 })[0].length, 10);
  });
  it('returns [] for empty input', () => {
    assert.deepEqual(toList(''), []);
    assert.deepEqual(toList(undefined), []);
    assert.deepEqual(toList(null), []);
  });
});
