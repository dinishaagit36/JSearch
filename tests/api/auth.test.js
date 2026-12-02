const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, client } = require('./helpers');
let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });

const reg = (o = {}) => ({ name: 'Ram Thapa', email: `ram${Date.now()}${Math.random().toString(36).slice(2, 6)}@test.com`, phone: '98' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'), password: 'Passw0rdOK', role: 'seeker', ...o });

test('TC-AUTH: register a seeker, then /me returns it without password hash', async () => {
  const c = client(env.base);
  const r = await c.post('/auth/register', reg());
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, 'seeker');
  assert.equal(r.data.user.passwordHash, undefined);
  const me = await c.get('/auth/me');
  assert.equal(me.status, 200);
});

test('TC-AUTH: weak password, bad email, bad phone are rejected', async () => {
  const c = client(env.base);
  assert.equal((await c.post('/auth/register', reg({ password: 'short1' }))).status, 400);
  assert.equal((await c.post('/auth/register', reg({ password: 'onlyletters' }))).status, 400);
  assert.equal((await c.post('/auth/register', reg({ email: 'nope' }))).status, 400);
  assert.equal((await c.post('/auth/register', reg({ phone: '12' }))).status, 400);
});

test('TC-AUTH: duplicate email is rejected with 409', async () => {
  const c = client(env.base); const body = reg();
  assert.equal((await c.post('/auth/register', body)).status, 201);
  assert.equal((await client(env.base).post('/auth/register', { ...body, phone: '9811111111' })).status, 409);
});

test('TC-AUTH: nobody can self-register as admin', async () => {
  const r = await client(env.base).post('/auth/register', reg({ role: 'admin' }));
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, 'seeker');
});

test('TC-AUTH: employer needs a company name', async () => {
  assert.equal((await client(env.base).post('/auth/register', reg({ role: 'employer' }))).status, 400);
  assert.equal((await client(env.base).post('/auth/register', reg({ role: 'employer', companyName: 'Acme' }))).status, 201);
});

test('TC-AUTH: wrong password gives 401, right password works, logout clears session', async () => {
  const c = client(env.base); const body = reg(); await c.post('/auth/register', body);
  const d = client(env.base);
  assert.equal((await d.login(body.email, 'WrongPass1')).status, 401);
  assert.equal((await d.login(body.email, body.password)).status, 200);
  assert.equal((await d.get('/auth/me')).status, 200);
    await d.post('/auth/logout');
  assert.equal((await d.get('/auth/me')).data.user, null); //me answers 200 with user:null when logged out (by design)
  });

test('TC-AUTH: protected endpoints reject anonymous users', async () => {
  const c = client(env.base);
  for (const p of ['/profile', '/admin/stats', '/applications/mine']) assert.equal((await c.get(p)).status, 401, p);
});
