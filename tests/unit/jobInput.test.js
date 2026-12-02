const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { cleanJobInput } = require('../../utils/jobInput');

const base = (o = {}) => ({ title: 'QA Engineer', company: 'Acme', location: 'Pokhara', requirements: 'Test things', vacancies: 2, ...o });
const rejects = (input, pattern, opts) =>
  assert.throws(
    () => cleanJobInput(input, opts),
    (e) => e.status === 400 && pattern.test(e.message),
    `expected 400 ${pattern} for ${JSON.stringify(input)}`
  );

describe('jobInput: valid input', () => {
  it('applies defaults to optional fields', () => {
    const j = cleanJobInput(base());
    assert.equal(j.category, 'Other');
    assert.equal(j.type, 'Full-Time');
    assert.equal(j.level, 'Entry Level');
    assert.equal(j.education, 'Any');
    assert.equal(j.experienceYears, 0);
    assert.equal(j.salaryMin, null);
    assert.equal(j.salaryMax, null);
    assert.equal(j.salaryNegotiable, false);
    assert.equal(j.deadline, null);
    assert.deepEqual(j.skills, []);
    assert.equal(j.description, '');
  });
  it('trims text and caps lengths', () => {
    const j = cleanJobInput(base({ title: '  ' + 'T'.repeat(200) + '  ', requirements: 'R'.repeat(4000), description: 'D'.repeat(6000) }));
    assert.equal(j.title.length, 120);
    assert.equal(j.requirements.length, 3000);
    assert.equal(j.description.length, 5000);
  });
  it('accepts valid enum values', () => {
    const j = cleanJobInput(base({ category: 'Legal', type: 'Remote', level: 'Top Level', education: 'PhD' }));
    assert.deepEqual([j.category, j.type, j.level, j.education], ['Legal', 'Remote', 'Top Level', 'PhD']);
  });
  it('de-duplicates skills case-insensitively and enforces limits', () => {
    assert.deepEqual(cleanJobInput(base({ skills: 'React, node.js ,REACT, ' })).skills, ['React', 'node.js']);
    const many = Array.from({ length: 30 }, (_, i) => `skill${i}`);
    assert.equal(cleanJobInput(base({ skills: many })).skills.length, 15);
    assert.equal(cleanJobInput(base({ skills: ['x'.repeat(50)] })).skills[0].length, 30);
  });
  it('accepts numeric strings from form posts', () => {
    const j = cleanJobInput(base({ vacancies: '3', experienceYears: '4', salaryMin: '1000', salaryMax: '2000.4' }));
    assert.equal(j.vacancies, 3);
    assert.equal(j.experienceYears, 4);
    assert.equal(j.salaryMin, 1000);
    assert.equal(j.salaryMax, 2000); // rounded
  });
});

describe('jobInput: required fields', () => {
  it('rejects a missing or blank title, company, location, requirements', () => {
    rejects(base({ title: '   ' }), /title is required/i);
    rejects(base({ company: '' }), /company name is required/i);
    rejects(base({ location: undefined }), /location is required/i);
    rejects(base({ requirements: '' }), /requirements are required/i);
  });
  it('rejects a null body', () => {
    rejects(null, /title is required/i);
  });
});

describe('jobInput: enum validation', () => {
  it('rejects values outside the allowed lists', () => {
    rejects(base({ category: 'Astronaut' }), /Invalid category/);
    rejects(base({ type: 'Casual' }), /Invalid job type/);
    rejects(base({ level: 'God Level' }), /Invalid job level/);
    rejects(base({ education: 'Kindergarten' }), /Invalid education/);
  });
  it('treats empty string as "not provided" (uses the default)', () => {
    assert.equal(cleanJobInput(base({ category: '' })).category, 'Other');
  });
});

describe('jobInput: vacancies and experience boundaries', () => {
  it('accepts the boundaries 1 and 10000', () => {
    assert.equal(cleanJobInput(base({ vacancies: 1 })).vacancies, 1);
    assert.equal(cleanJobInput(base({ vacancies: 10000 })).vacancies, 10000);
  });
  it('rejects 0, 10001, decimals, text and missing', () => {
    for (const v of [0, -1, 10001, 1.5, 'abc', undefined, null, '']) {
      rejects(base({ vacancies: v }), /Vacancies must be/);
    }
  });
  it('accepts experience 0 and 30, rejects -1, 31, decimals and text', () => {
    assert.equal(cleanJobInput(base({ experienceYears: 0 })).experienceYears, 0);
    assert.equal(cleanJobInput(base({ experienceYears: 30 })).experienceYears, 30);
    for (const v of [-1, 31, 1.5, 'abc']) rejects(base({ experienceYears: v }), /Experience must be/);
  });
});

describe('jobInput: salary', () => {
  it('allows only a minimum, only a maximum, or equal values', () => {
    assert.equal(cleanJobInput(base({ salaryMin: 10 })).salaryMax, null);
    assert.equal(cleanJobInput(base({ salaryMax: 10 })).salaryMin, null);
    const j = cleanJobInput(base({ salaryMin: 500, salaryMax: 500 }));
    assert.deepEqual([j.salaryMin, j.salaryMax], [500, 500]);
  });
  it('accepts 0 and the 100,000,000 ceiling', () => {
    assert.equal(cleanJobInput(base({ salaryMin: 0 })).salaryMin, 0);
    assert.equal(cleanJobInput(base({ salaryMax: 100000000 })).salaryMax, 100000000);
  });
  it('rejects negative, non-numeric and absurdly large values', () => {
    rejects(base({ salaryMin: -5 }), /Minimum salary/);
    rejects(base({ salaryMax: 'lots' }), /Maximum salary/);
    rejects(base({ salaryMax: 100000001 }), /Maximum salary/);
  });
  it('rejects a maximum below the minimum', () => {
    rejects(base({ salaryMin: 2000, salaryMax: 1000 }), /cannot be lower/);
  });
  it('parses the negotiable flag from true / "true" / "on" only', () => {
    assert.equal(cleanJobInput(base({ salaryNegotiable: true })).salaryNegotiable, true);
    assert.equal(cleanJobInput(base({ salaryNegotiable: 'true' })).salaryNegotiable, true);
    assert.equal(cleanJobInput(base({ salaryNegotiable: 'on' })).salaryNegotiable, true);
    assert.equal(cleanJobInput(base({ salaryNegotiable: 'false' })).salaryNegotiable, false);
    assert.equal(cleanJobInput(base({ salaryNegotiable: 1 })).salaryNegotiable, false);
  });
});

describe('jobInput: deadline', () => {
  it('treats empty values as "no deadline"', () => {
    for (const v of [undefined, null, '']) assert.equal(cleanJobInput(base({ deadline: v })).deadline, null);
  });
  it('treats a plain date as the END of that day (UTC)', () => {
    const d = cleanJobInput(base({ deadline: '2099-06-15' })).deadline;
    assert.equal(d.toISOString(), '2099-06-15T23:59:59.999Z');
  });
  it('rejects unparsable dates', () => {
    rejects(base({ deadline: 'next friday' }), /valid application deadline/);
    rejects(base({ deadline: '2099-13-45' }), /valid application deadline/);
  });
  it('allows a past deadline unless a future one is required', () => {
    assert.ok(cleanJobInput(base({ deadline: '2001-01-01' })).deadline instanceof Date);
    rejects(base({ deadline: '2001-01-01' }), /cannot be in the past/, { requireFutureDeadline: true });
  });
  it('accepts a future deadline when one is required', () => {
    assert.ok(cleanJobInput(base({ deadline: '2099-01-01' }), { requireFutureDeadline: true }).deadline instanceof Date);
  });
  it('accepts today as a deadline (end of day has not passed)', () => {
    const today = new Date().toISOString().slice(0, 10);
    assert.doesNotThrow(() => cleanJobInput(base({ deadline: today }), { requireFutureDeadline: true }));
  });
});
