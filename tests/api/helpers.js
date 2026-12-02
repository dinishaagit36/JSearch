require('dns').setServers(['8.8.8.8', '1.1.1.1']);

// Shared setup for API tests. Needs a MongoDB reachable at MONGODB_URI_TEST (database is WIPED by seed --reset).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-test-secret-test-secret';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';
process.env.APPLICATION_FEE = '0';
process.env.JOB_POSTING_FEE = '0';
process.env.RATE_LIMIT_AUTH = '1000';

const mongoose = require('mongoose');
const { createApp } = require('../../app');
const { seed } = require('../../scripts/seed');

const URI = process.env.MONGODB_URI_TEST;

async function start() {
  if (!URI) throw new Error('Set MONGODB_URI_TEST (e.g. mongodb://127.0.0.1:27017/jsearch_test) to run API tests');
  if (!/test/i.test(URI)) throw new Error('MONGODB_URI_TEST must contain "test" - this database is wiped');
  await mongoose.connect(URI);
  await seed({ reset: true });
  const server = await new Promise((res) => { const s = createApp().listen(0, () => res(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return { base, stop: async () => { server.close(); await mongoose.disconnect(); } };
}

// Tiny client with its own cookie jar.
function client(base) {
  let cookie = '';
  async function call(method, path, { json, form } = {}) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    let body;
    if (json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
    if (form) body = form;
    const r = await fetch(base + path, { method, headers, body, redirect: 'manual' });
    const set = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    for (const c of set) { const [kv] = c.split(';'); cookie = /=;?$/.test(kv) ? '' : kv; }
    const text = await r.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data, headers: r.headers };
  }
  return {
    get: (p) => call('GET', p), post: (p, json) => call('POST', p, { json }), put: (p, json) => call('PUT', p, { json }),
    patch: (p, json) => call('PATCH', p, { json }), del: (p) => call('DELETE', p), upload: (p, form) => call('POST', p, { form }),
    login: async (identifier, password) => { const r = await call('POST', '/auth/login', { json: { identifier, password } }); return r; },
  };
}

const jobBody = (o = {}) => ({ title: 'QA Engineer', company: 'Test Co', location: 'Pokhara', category: 'IT & Software', type: 'Full-Time', level: 'Entry Level', vacancies: 2, education: 'Bachelor', experienceYears: 1, skills: ['Testing', 'Postman'], salaryMin: 30000, salaryMax: 50000, requirements: 'Write test cases.', ...o });
const pdf = () => new Blob([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')], { type: 'application/pdf' });

module.exports = { start, client, jobBody, pdf };
