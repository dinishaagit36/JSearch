const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { shapeJob, shapeApp } = require('../../utils/shape');

const SECRET_NAME = 'a1b2c3d4e5f60718293a4b5c6d7e8f90.pdf';

const rawJob = (o = {}) => ({
  _id: 'job1',
  title: 'QA Engineer',
  company: 'Acme',
  location: 'Pokhara',
  category: 'IT & Software',
  type: 'Full-Time',
  level: 'Mid Level',
  experienceYears: 2,
  education: 'Bachelor',
  skills: ['Postman'],
  vacancies: 2,
  salaryMin: 40000,
  salaryMax: 60000,
  requirements: 'Test',
  description: '',
  status: 'active',
  employer: 'emp1',
  ...o,
});

describe('shape.shapeJob', () => {
  it('exposes the public fields and defaults missing ones', () => {
    const j = shapeJob(rawJob(), null);
    assert.equal(j.id, 'job1');
    assert.equal(j.title, 'QA Engineer');
    assert.equal(j.salaryNegotiable, false);
    assert.equal(j.featured, false);
    assert.equal(j.views, 0);
    assert.equal(j.deadline, null);
    assert.equal(j.commentCount, 0);
    assert.equal(j.saved, false);
    assert.equal(j.employerId, 'emp1');
    assert.equal(j.logoUrl, null);
  });
  it('passes through the comment count', () => {
    assert.equal(shapeJob(rawJob(), null, { commentCount: 7 }).commentCount, 7);
  });
  it('marks a job as saved only for a user who saved it', () => {
    assert.equal(shapeJob(rawJob(), { savedJobs: ['x', 'job1'] }).saved, true);
    assert.equal(shapeJob(rawJob(), { savedJobs: ['x'] }).saved, false);
    assert.equal(shapeJob(rawJob(), {}).saved, false);
  });
  it('builds a logo URL from a populated employer and never leaks the file name', () => {
    const j = shapeJob(rawJob({ employer: { _id: 'emp1', logo: { filename: SECRET_NAME } } }), null);
    assert.equal(j.employerId, 'emp1');
    assert.equal(j.logoUrl, '/api/files/logo/emp1');
    assert.ok(!JSON.stringify(j).includes(SECRET_NAME));
  });
  it('gives no logo URL when the employer has no logo', () => {
    assert.equal(shapeJob(rawJob({ employer: { _id: 'emp1', logo: {} } }), null).logoUrl, null);
  });
  it('does not expose the raw employer document or internal Mongo fields', () => {
    const j = shapeJob(rawJob({ employer: { _id: 'emp1', passwordHash: 'secret', email: 'e@x.com' }, __v: 3 }), null);
    const text = JSON.stringify(j);
    assert.ok(!text.includes('secret'));
    assert.ok(!text.includes('e@x.com'));
    assert.equal('employer' in j, false);
    assert.equal('__v' in j, false);
  });
});

const rawApp = (o = {}) => ({
  _id: 'app1',
  job: { _id: 'job1', title: 'QA Engineer', company: 'Acme', location: 'Pokhara', status: 'active' },
  status: 'submitted',
  statusHistory: [{ status: 'submitted', note: 'ok', at: new Date(0), _id: 'h1' }],
  coverLetter: 'Hello',
  expectedSalary: 50000,
  availability: 'Immediately',
  cv: { filename: SECRET_NAME, originalName: 'resume.pdf' },
  photo: { filename: 'photo-secret.png', originalName: 'me.png' },
  name: 'Sita',
  phone: '9800000002',
  email: 's@x.com',
  address: 'Pokhara',
  headline: 'Dev',
  skills: ['React'],
  education: [{ level: 'Bachelor', institution: 'TU', _id: 'e1' }],
  experience: [{ title: 'Dev', company: 'Acme', _id: 'x1' }],
  links: { github: 'https://github.com/a' },
  employerNote: 'private note',
  payment: 'pay1',
  ...o,
});

describe('shape.shapeApp', () => {
  it('for the applicant: no profile snapshot, no employer note, no stored file names', () => {
    const a = shapeApp(rawApp());
    const text = JSON.stringify(a);
    assert.equal(a.id, 'app1');
    assert.equal(a.job.title, 'QA Engineer');
    assert.equal(a.hasCv, true);
    assert.equal(a.cvName, 'resume.pdf');
    assert.equal(a.hasPhoto, true);
    assert.equal('applicant' in a, false);
    assert.equal('employerNote' in a, false);
    assert.ok(!text.includes(SECRET_NAME));
    assert.ok(!text.includes('photo-secret'));
    assert.ok(!text.includes('private note'));
  });
  it('for the employer: includes the snapshot and note, still no stored file names', () => {
    const a = shapeApp(rawApp(), { forEmployer: true });
    const text = JSON.stringify(a);
    assert.equal(a.employerNote, 'private note');
    assert.equal(a.applicant.name, 'Sita');
    assert.deepEqual(a.applicant.skills, ['React']);
    assert.equal(a.applicant.education[0].institution, 'TU');
    assert.ok(!text.includes(SECRET_NAME));
    assert.ok(!text.includes('photo-secret'));
    assert.ok(!text.includes('"_id"'));
    assert.ok(!text.includes('pay1'));
  });
  it('copes with an unpopulated job reference and missing files', () => {
    const a = shapeApp(rawApp({ job: 'job9', cv: undefined, photo: undefined }));
    assert.deepEqual(a.job, { id: 'job9' });
    assert.equal(a.hasCv, false);
    assert.equal(a.hasPhoto, false);
  });
  it('strips internal ids from status history entries', () => {
    const a = shapeApp(rawApp());
    assert.deepEqual(Object.keys(a.statusHistory[0]).sort(), ['at', 'note', 'status']);
  });
});
