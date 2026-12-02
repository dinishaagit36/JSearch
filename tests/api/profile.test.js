const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, client, pdf } = require('./helpers');
let env, c;
before(async () => {
  env = await start();
  c = client(env.base);
  await c.post('/auth/register', { name: 'Profile Tester', email: `p${Date.now()}@t.com`, phone: '98' + String(Date.now()).slice(-8), password: 'Passw0rdOK', role: 'seeker' });
});
after(async () => { await env.stop(); });

test('TC-PROF: saving skills, education and experience raises profile strength', async () => {
  const before = (await c.get('/profile')).data.strength.percent;
  const r = await c.put('/profile', { headline: 'QA Engineer', summary: 'I test things.', skills: ['Postman', 'Selenium', 'SQL'], education: [{ level: 'Bachelor', degree: 'BSc CSIT', institution: 'TU', year: 2022 }], experience: [{ title: 'QA Intern', company: 'Acme', from: '2023-01', to: '2023-06', description: 'Wrote tests' }], expectedSalary: 40000 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const after = (await c.get('/profile')).data;
  assert.ok(after.strength.percent > before);
  assert.deepEqual(after.user.skills, ['Postman', 'Selenium', 'SQL']);
  assert.equal(after.user.education.length, 1);
});

test('TC-PROF: uploading a valid PDF CV works and a renamed .exe is rejected', async () => {
  const ok = new FormData(); ok.append('cv', pdf(), 'my cv.pdf');
  assert.equal((await c.upload('/profile/resume', ok)).status, 200);
  assert.equal((await c.get('/profile')).data.user.hasResume, true);
  const bad = new FormData(); bad.append('cv', new Blob([Buffer.from('MZ\x90\x00fake exe')]), 'virus.pdf');
  assert.ok([400, 415].includes((await c.upload('/profile/resume', bad)).status));
});

test('TC-PROF: unknown upload slot is rejected', async () => {
  assert.ok([400, 404].includes((await c.upload('/profile/passport', new FormData())).status));
});

test('TC-PROF: HTML in profile text is stored as text (frontend escapes it), not executed server-side', async () => {
  const r = await c.put('/profile', { headline: '<img src=x onerror=alert(1)>' });
  assert.equal(r.status, 200);
  assert.equal((await c.get('/profile')).data.user.headline.includes('<img'), true); // stored raw; every page renders via App.esc
});
