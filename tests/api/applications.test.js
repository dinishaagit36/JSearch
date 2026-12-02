const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, client, pdf } = require('./helpers');
let env, seeker, applicant, emp, jobId, appId;

before(async () => {
  env = await start();
  seeker = client(env.base); await seeker.login('seeker@jsearch.local', 'Seeker@12345');
  emp = client(env.base); await emp.login('employer@jsearch.local', 'Employer@12345');
  jobId = (await emp.get('/jobs/mine')).data.jobs.find((j) => j.status === 'active').id;

  // A fresh applicant with skills, so "apply" is tested from a clean state (no seeded application on any job).
  applicant = client(env.base);
  const reg = await applicant.post('/auth/register', { name: 'Test Applicant', email: `applicant${Date.now()}@t.com`, phone: '95' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'seeker' });
  assert.equal(reg.status, 201, JSON.stringify(reg.data));
  const prof = await applicant.put('/profile', { headline: 'QA Tester', skills: ['Testing', 'Postman'] });
  assert.equal(prof.status, 200, JSON.stringify(prof.data));
});
after(async () => { await env.stop(); });

const form = (extra = {}) => { const f = new FormData(); f.append('jobId', jobId); f.append('coverLetter', 'Hello'); for (const [k, v] of Object.entries(extra)) f.append(k, v); return f; };
const withCv = () => { const f = form(); f.append('cv', pdf(), 'cv.pdf'); return f; };

test('TC-APP: a seeker with skills and a CV can apply (fee is 0)', async () => {
  const r = await applicant.upload('/applications', withCv());
  assert.equal(r.status, 201, JSON.stringify(r.data));
  appId = r.data.application.id;
  const mine = (await applicant.get('/applications/mine')).data.applications;
  assert.equal(mine.length, 1);
});

test('TC-APP: applying twice to the same job is rejected', async () => {
  assert.equal((await applicant.upload('/applications', withCv())).status, 409);
});

test('TC-APP: anonymous users and employers cannot apply', async () => {
  assert.equal((await client(env.base).upload('/applications', form())).status, 401);
  assert.equal((await emp.upload('/applications', form())).status, 403);
});

test('TC-APP: a fake CV (wrong magic bytes) is rejected', async () => {
  const fresh = client(env.base);
  await fresh.post('/auth/register', { name: 'New Seeker', email: `n${Date.now()}@t.com`, phone: '98' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'seeker' });
  await fresh.put('/profile', { skills: ['Testing'] });
  const f = form(); f.append('cv', new Blob(['<script>alert(1)</script>'], { type: 'application/pdf' }), 'cv.pdf');
  const r = await fresh.upload('/applications', f);
  assert.ok([400, 415].includes(r.status), String(r.status));
});

test('TC-APP: incomplete profile (no skills / CV) returns PROFILE_INCOMPLETE', async () => {
  const fresh = client(env.base);
  await fresh.post('/auth/register', { name: 'Empty Profile', email: `e${Date.now()}@t.com`, phone: '97' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'seeker' });
  const r = await fresh.upload('/applications', form());
  assert.equal(r.status, 400);
  assert.equal(r.data.code, 'PROFILE_INCOMPLETE');
});

test('TC-APP: employer sees applicants for own job and can change status; seeker cannot', async () => {
  const list = await emp.get(`/applications/job/${jobId}`);
  assert.equal(list.status, 200);
  assert.ok(list.data.applications.some((a) => a.id === appId), 'the new application is visible to the employer');
  assert.equal((await emp.patch(`/applications/${appId}/status`, { status: 'shortlisted', note: 'Good fit' })).status, 200);
  assert.equal((await applicant.patch(`/applications/${appId}/status`, { status: 'hired' })).status, 403);
});

test('TC-APP: a CV file is only downloadable by its owner, the employer or admin', async () => {
  assert.equal((await client(env.base).get(`/applications/${appId}/files/cv`)).status, 401);
  const stranger = client(env.base);
  await stranger.post('/auth/register', { name: 'Stranger', email: `s${Date.now()}@t.com`, phone: '96' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'seeker' });
  assert.ok([403, 404].includes((await stranger.get(`/applications/${appId}/files/cv`)).status));
  assert.equal((await emp.get(`/applications/${appId}/files/cv`)).status, 200);
});