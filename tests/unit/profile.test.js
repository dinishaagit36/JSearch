const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../utils/profile');

const rejects = (fn, pattern) => assert.throws(fn, (e) => e.status === 400 && pattern.test(e.message), `expected 400 ${pattern}`);
const edu = (o = {}) => ({ level: 'Bachelor', degree: 'BSc CSIT', institution: 'TU', year: 2022, grade: '3.5', ...o });
const exp = (o = {}) => ({ title: 'Developer', company: 'Acme', from: '2022-01', to: '2023-01', ...o });

describe('profile.cleanEducation', () => {
  it('normalises a valid entry', () => {
    const [e] = P.cleanEducation([edu({ degree: '  BSc  ', year: '2021' })]);
    assert.deepEqual(e, { level: 'Bachelor', degree: 'BSc', institution: 'TU', year: 2021, grade: '3.5' });
  });
  it('accepts an empty list and optional year/grade', () => {
    assert.deepEqual(P.cleanEducation([]), []);
    const [e] = P.cleanEducation([{ level: 'SEE', institution: 'Local School' }]);
    assert.equal(e.year, null);
    assert.equal(e.grade, '');
  });
  it('rejects non-arrays and more than 8 entries', () => {
    rejects(() => P.cleanEducation('nope'), /must be a list/);
    rejects(() => P.cleanEducation(Array.from({ length: 9 }, () => edu())), /up to 8/);
    assert.equal(P.cleanEducation(Array.from({ length: 8 }, () => edu())).length, 8);
  });
  it('rejects a missing level, level "Any", and a missing institution', () => {
    rejects(() => P.cleanEducation([edu({ level: '' })]), /choose a level/);
    rejects(() => P.cleanEducation([edu({ level: 'Any' })]), /choose a level/);
    rejects(() => P.cleanEducation([edu({ institution: '  ' })]), /institution is required/);
  });
  it('validates the year range (1950 .. current year + 6)', () => {
    const maxYear = new Date().getFullYear() + 6;
    assert.equal(P.cleanEducation([edu({ year: 1950 })])[0].year, 1950);
    assert.equal(P.cleanEducation([edu({ year: maxYear })])[0].year, maxYear);
    rejects(() => P.cleanEducation([edu({ year: 1949 })]), /valid year/);
    rejects(() => P.cleanEducation([edu({ year: maxYear + 1 })]), /valid year/);
    rejects(() => P.cleanEducation([edu({ year: 2020.5 })]), /valid year/);
    rejects(() => P.cleanEducation([edu({ year: 'abc' })]), /valid year/);
  });
  it('reports which entry is wrong', () => {
    rejects(() => P.cleanEducation([edu(), edu({ institution: '' })]), /Education #2/);
  });
});

describe('profile.cleanExperience', () => {
  it('normalises dates and keeps the description', () => {
    const [e] = P.cleanExperience([exp({ description: 'Did things' })]);
    assert.equal(e.from.toISOString(), '2022-01-01T00:00:00.000Z');
    assert.equal(e.to.toISOString(), '2023-01-01T00:00:00.000Z');
    assert.equal(e.current, false);
    assert.equal(e.description, 'Did things');
  });
  it('ignores the end date when the job is current', () => {
    const [e] = P.cleanExperience([exp({ current: true, to: '2020-01' })]);
    assert.equal(e.current, true);
    assert.equal(e.to, null);
  });
  it('rejects missing title, company and start date', () => {
    rejects(() => P.cleanExperience([exp({ title: '' })]), /job title is required/);
    rejects(() => P.cleanExperience([exp({ company: '' })]), /company is required/);
    rejects(() => P.cleanExperience([exp({ from: '' })]), /start date is required/);
  });
  it('rejects invalid dates and an end date before the start date', () => {
    rejects(() => P.cleanExperience([exp({ from: 'garbage' })]), /not a valid date/);
    rejects(() => P.cleanExperience([exp({ from: '2023-06', to: '2023-01' })]), /before the start date/);
  });
  it('accepts an end date equal to the start date', () => {
    assert.doesNotThrow(() => P.cleanExperience([exp({ from: '2023-01', to: '2023-01' })]));
  });
  it('rejects non-arrays and more than 10 entries', () => {
    rejects(() => P.cleanExperience({}), /must be a list/);
    rejects(() => P.cleanExperience(Array.from({ length: 11 }, () => exp())), /up to 10/);
  });
});

describe('profile.cleanLinks', () => {
  it('returns empty strings for missing links', () => {
    assert.deepEqual(P.cleanLinks({}), { linkedin: '', github: '', portfolio: '' });
    assert.deepEqual(P.cleanLinks(undefined), { linkedin: '', github: '', portfolio: '' });
  });
  it('adds https:// when the scheme is missing and keeps http(s) links', () => {
    const l = P.cleanLinks({ github: 'github.com/example', linkedin: 'http://linkedin.com/in/x' });
    assert.equal(l.github, 'https://github.com/example');
    assert.equal(l.linkedin, 'http://linkedin.com/in/x');
  });
  it('ignores unknown keys', () => {
    const l = P.cleanLinks({ twitter: 'x.com/a', github: 'github.com/a' });
    assert.equal('twitter' in l, false);
  });
  it('rejects values that are not valid web links', () => {
    rejects(() => P.cleanLinks({ github: 'http://' }), /valid github link/);
    rejects(() => P.cleanLinks({ portfolio: 'javascript:alert(1)' }), /valid portfolio link/);
  });
});

describe('profile.cleanCompanySize', () => {
  it('accepts listed sizes and empty values', () => {
    assert.equal(P.cleanCompanySize('11-50'), '11-50');
    assert.equal(P.cleanCompanySize(''), '');
    assert.equal(P.cleanCompanySize(undefined), '');
  });
  it('rejects unknown sizes', () => {
    rejects(() => P.cleanCompanySize('huge'), /Invalid company size/);
  });
});

describe('profile.seekerStrength', () => {
  const full = {
    photo: { filename: 'p.png' },
    headline: 'Dev',
    summary: 'x'.repeat(30),
    address: 'Pokhara',
    skills: ['a', 'b', 'c'],
    education: [{}],
    experience: [{}],
    resume: { filename: 'r.pdf' },
    links: { github: 'https://github.com/a' },
  };
  it('scores an empty profile 0 with 9 missing items', () => {
    const s = P.seekerStrength({});
    assert.equal(s.percent, 0);
    assert.equal(s.missing.length, 9);
  });
  it('scores a complete profile 100 with nothing missing', () => {
    const s = P.seekerStrength(full);
    assert.equal(s.percent, 100);
    assert.deepEqual(s.missing, []);
  });
  it('weights each section as documented', () => {
    assert.equal(P.seekerStrength({ photo: { filename: 'x' } }).percent, 10);
    assert.equal(P.seekerStrength({ skills: ['a', 'b', 'c'] }).percent, 20);
    assert.equal(P.seekerStrength({ resume: { filename: 'x' } }).percent, 15);
    assert.equal(P.seekerStrength({ education: [{}] }).percent, 15);
  });
  it('needs 3 skills and a 30-character summary to score those items', () => {
    assert.equal(P.seekerStrength({ skills: ['a', 'b'] }).percent, 0);
    assert.equal(P.seekerStrength({ summary: 'x'.repeat(29) }).percent, 0);
    assert.equal(P.seekerStrength({ summary: 'x'.repeat(30) }).percent, 10);
  });
  it('ignores a photo/resume object without a filename', () => {
    assert.equal(P.seekerStrength({ photo: {}, resume: {} }).percent, 0);
  });
  it('lists missing items with stable keys', () => {
    const keys = P.seekerStrength({ headline: 'x' }).missing.map((m) => m.key);
    assert.ok(keys.includes('resume') && keys.includes('skills') && !keys.includes('headline'));
  });
});

describe('profile.companyStrength / strength()', () => {
  const full = { logo: { filename: 'l.png' }, companyDescription: 'x'.repeat(30), companyLocation: 'Pokhara', industry: 'IT', companySize: '11-50', website: 'https://a.com' };
  it('scores empty 0 and complete 100', () => {
    assert.equal(P.companyStrength({}).percent, 0);
    assert.equal(P.companyStrength(full).percent, 100);
    assert.deepEqual(P.companyStrength(full).missing, []);
  });
  it('strength() picks the right meter per role', () => {
    assert.equal(P.strength({ role: 'employer', ...full }).percent, 100);
    assert.equal(P.strength({ role: 'seeker' }).percent, 0);
    assert.deepEqual(P.strength({ role: 'admin' }), { percent: 100, missing: [] });
  });
});
