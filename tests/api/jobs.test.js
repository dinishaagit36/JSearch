const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, client, jobBody } = require('./helpers');
let env, admin, emp;
before(async () => {
  env = await start();
  admin = client(env.base); assert.equal((await admin.login('admin@test.local', 'Admin@12345')).status, 200);
  emp = client(env.base); assert.equal((await emp.login('employer@jsearch.local', 'Employer@12345')).status, 200);
});
after(async () => { await env.stop(); });

test('TC-JOB: public list returns only active jobs, with filters', async () => {
  const all = await client(env.base).get('/jobs');
  assert.equal(all.status, 200);
  assert.ok(all.data.jobs.length > 0);
  assert.ok(all.data.jobs.every((j) => j.status === 'active'));
  const f = await client(env.base).get('/jobs?category=' + encodeURIComponent('IT & Software'));
  assert.ok(f.data.jobs.every((j) => j.category === 'IT & Software'));
});

test('TC-JOB: search is regex-safe (no crash on special characters)', async () => {
  assert.equal((await client(env.base).get('/jobs?q=' + encodeURIComponent('(((['))).status, 200);
});

test('TC-JOB: employer posts a vacancy -> pending_review, invisible to public until approved', async () => {
  const r = await emp.post('/jobs', jobBody({ title: 'Needs Review ' + Date.now() }));
  assert.equal(r.status, 201);
  assert.equal(r.data.job.status, 'pending_review');
  const id = r.data.job.id;
  assert.equal((await client(env.base).get(`/jobs/${id}`)).status, 404);
  assert.equal((await admin.patch(`/admin/jobs/${id}/status`, { status: 'active' })).status, 200);
  assert.equal((await client(env.base).get(`/jobs/${id}`)).status, 200);
});

test('TC-JOB: validation rejects empty title and negative salary', async () => {
  assert.equal((await emp.post('/jobs', jobBody({ title: '' }))).status, 400);
  assert.equal((await emp.post('/jobs', jobBody({ salaryMin: -5 }))).status, 400);
});

test('TC-JOB: seekers cannot post vacancies', async () => {
  const s = client(env.base); await s.login('seeker@jsearch.local', 'Seeker@12345');
  assert.equal((await s.post('/jobs', jobBody())).status, 403);
});

test('TC-JOB: an employer cannot edit or delete another employer\'s vacancy', async () => {
  const mine = (await emp.post('/jobs', jobBody({ title: 'Mine ' + Date.now() }))).data.job;
  const o2 = client(env.base); await o2.post('/auth/register', { name: 'Other2', email: `o2${Date.now()}@t.com`, phone: '98' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'employer', companyName: 'Other Two' });
  assert.ok([403, 404].includes((await o2.put(`/jobs/${mine.id}`, jobBody())).status));
  assert.ok([403, 404].includes((await o2.del(`/jobs/${mine.id}`)).status));
});

test('TC-ADMIN: admin can add, edit (audit-logged), feature and delete a vacancy', async () => {
  const c = await admin.post('/admin/jobs', jobBody({ title: 'Admin Added', status: 'active' }));
  assert.equal(c.status, 201);
  const id = c.data.id;
  assert.ok(id);
  const e = await admin.put(`/admin/jobs/${id}`, jobBody({ title: 'Admin Fixed Typo', status: 'active' }));
  assert.equal(e.status, 200);
  assert.ok(e.data.changed.includes('title'));
  assert.equal((await admin.patch(`/admin/jobs/${id}/feature`, { featured: true })).status, 200);
  const log = await admin.get('/admin/audit');
  assert.ok(log.data.logs.some((l) => /Admin Fixed Typo|Admin Added/.test(JSON.stringify(l))));
  assert.equal((await admin.del(`/admin/jobs/${id}`)).status, 200);
  assert.equal((await client(env.base).get(`/jobs/${id}`)).status, 404);
});

test('TC-ADMIN: non-admin gets 403 on admin endpoints', async () => {
  assert.equal((await emp.get('/admin/stats')).status, 403);
  assert.equal((await emp.get('/admin/users')).status, 403);
});
