const path = require('path');

const env = process.env;
const isProd = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test';
const demoMode = env.DEMO_MODE === 'true';

const posInt = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
// Fees may be 0 (= free).
const fee = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);

module.exports = {
  isProd,
  isTest,
  demoMode,
  port: posInt(env.PORT, 5000),
  appUrl: (env.APP_URL || `http://localhost:${posInt(env.PORT, 5000)}`).replace(/\/$/, ''),
  jwtSecret: env.JWT_SECRET || '',
  uploadDir: path.join(__dirname, '..', 'uploads'),
  trustProxy: isProd || demoMode || env.TRUST_PROXY === 'true',
  authRateLimit: isTest ? 100000 : 30, // login/register attempts per 15 min per IP
  fees: {
    application: fee(env.APPLICATION_FEE, 0),
    jobPosting: fee(env.JOB_POSTING_FEE, 0),
  },
  // The fake payment page is for development and the public demo only.
  paymentMode: demoMode ? 'mock' : isProd ? 'esewa' : env.PAYMENT_MODE === 'esewa' ? 'esewa' : 'mock',
  esewa: {
    productCode: env.ESEWA_PRODUCT_CODE || 'EPAYTEST',
    secretKey: env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q(',
    formUrl: env.ESEWA_FORM_URL || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
  },
  // Accounts shown on the login page when DEMO_MODE=true.
  demoAccounts: [
    { role: 'Job seeker', email: 'seeker@jsearch.local', password: 'Seeker@12345' },
    { role: 'Employer', email: 'employer@jsearch.local', password: 'Employer@12345' },
  ],
};
