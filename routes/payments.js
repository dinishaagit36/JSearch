const crypto = require('crypto');
const router = require('express').Router();
const Payment = require('../models/Payment');
const Application = require('../models/Application');
const Job = require('../models/Job');
const config = require('../config');
const esewa = require('../utils/esewa');
const { requireAuth } = require('../middleware/auth');
const { httpError, isValidId } = require('../utils/helpers');

const resultUrl = (status, txn) => `/payment-result.html?status=${status}&txn=${encodeURIComponent(txn || '')}`;

// Marks a payment paid exactly once and releases whatever it was paying for.
async function markPaid(paymentId, providerRef, raw) {
  const payment = await Payment.findOneAndUpdate(
    { _id: paymentId, status: { $ne: 'paid' } },
    { status: 'paid', providerRef: providerRef || '', paidAt: new Date(), raw },
    { new: true }
  );
  if (!payment) return Payment.findById(paymentId); // already processed (e.g. callback received twice)

  if (payment.purpose === 'application') {
    const app = await Application.findOne({ _id: payment.application, status: 'pending_payment' });
    if (app) {
      app.status = 'submitted';
      app.payment = payment._id;
      app.statusHistory.push({ status: 'submitted', note: 'Application fee paid' });
      await app.save();
    }
  } else {
    // Vacancy fee paid -> goes to the admin review queue.
    await Job.updateOne({ _id: payment.job, status: 'pending_payment' }, { status: 'pending_review' });
  }
  return payment;
}

async function markFailed(paymentId) {
  await Payment.updateOne({ _id: paymentId, status: 'initiated' }, { status: 'failed' });
}

// ---------- start a payment ----------
router.post('/initiate', requireAuth, async (req, res) => {
  const { purpose, applicationId, jobId } = req.body || {};
  const refs = {};
  let amount;

  if (purpose === 'application') {
    if (req.user.role !== 'seeker') throw httpError(403, 'Only job seekers can pay application fees');
    if (!isValidId(applicationId)) throw httpError(400, 'Invalid application');
    const app = await Application.findOne({ _id: applicationId, applicant: req.user._id });
    if (!app) throw httpError(404, 'Application not found');
    if (app.status !== 'pending_payment') throw httpError(409, 'This application has already been paid for');
    amount = config.fees.application;
    refs.application = app._id;
    refs.job = app.job;
  } else if (purpose === 'job_posting') {
    if (req.user.role !== 'employer') throw httpError(403, 'Only employers can pay posting fees');
    if (!isValidId(jobId)) throw httpError(400, 'Invalid vacancy');
    const job = await Job.findOne({ _id: jobId, employer: req.user._id });
    if (!job) throw httpError(404, 'Vacancy not found');
    if (job.status !== 'pending_payment') throw httpError(409, 'This vacancy has already been paid for');
    amount = config.fees.jobPosting; // amount always comes from the server, never from the browser
    refs.job = job._id;
  } else {
    throw httpError(400, 'Unknown payment purpose');
  }
  if (!(amount > 0)) throw httpError(400, 'No payment is required');

  const mode = config.paymentMode;
  const txn = crypto.randomUUID();
  await Payment.create({ user: req.user._id, purpose, ...refs, amount, transactionUuid: txn, provider: mode });

  if (mode === 'mock') return res.json({ mode, redirect: `/mock-pay.html?txn=${txn}` });

  const total = String(amount);
  const fields = {
    amount: total,
    tax_amount: '0',
    total_amount: total,
    transaction_uuid: txn,
    product_code: config.esewa.productCode,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: `${config.appUrl}/api/payments/esewa/success`,
    failure_url: `${config.appUrl}/api/payments/esewa/failure?txn=${txn}`,
    signed_field_names: 'total_amount,transaction_uuid,product_code',
  };
  fields.signature = esewa.sign(fields, fields.signed_field_names, config.esewa.secretKey);
  res.json({ mode, url: config.esewa.formUrl, fields });
});

// ---------- eSewa callbacks (eSewa redirects the browser here) ----------
router.get('/esewa/success', async (req, res) => {
  let data;
  try {
    data = JSON.parse(Buffer.from(String(req.query.data || ''), 'base64').toString('utf8'));
  } catch (_) {
    return res.redirect(resultUrl('failed'));
  }
  const payment = await Payment.findOne({ transactionUuid: String(data.transaction_uuid || ''), provider: 'esewa' });
  if (!payment) return res.redirect(resultUrl('failed'));

  const validSig = esewa.verify(data, config.esewa.secretKey);
  const amountOk = Number(String(data.total_amount).replace(/,/g, '')) === payment.amount;
  const productOk = data.product_code === config.esewa.productCode;

  if (validSig && amountOk && productOk && data.status === 'COMPLETE') {
    await markPaid(payment._id, data.transaction_code, data);
    return res.redirect(resultUrl('success', payment.transactionUuid));
  }
  await markFailed(payment._id);
  res.redirect(resultUrl('failed', payment.transactionUuid));
});

router.get('/esewa/failure', async (req, res) => {
  const txn = String(req.query.txn || '');
  const payment = await Payment.findOne({ transactionUuid: txn, provider: 'esewa' });
  if (payment) await markFailed(payment._id);
  res.redirect(resultUrl('failed', txn));
});

// ---------- mock gateway (development / public demo only) ----------
router.get('/mock/:txn', requireAuth, async (req, res) => {
  if (config.paymentMode !== 'mock') throw httpError(404, 'Not found');
  const p = await Payment.findOne({ transactionUuid: req.params.txn, user: req.user._id, provider: 'mock' }).populate('job', 'title');
  if (!p) throw httpError(404, 'Payment not found');
  res.json({ amount: p.amount, currency: p.currency, purpose: p.purpose, status: p.status, jobTitle: p.job && p.job.title });
});

router.post('/mock/:txn', requireAuth, async (req, res) => {
  if (config.paymentMode !== 'mock') throw httpError(404, 'Not found');
  const p = await Payment.findOne({ transactionUuid: req.params.txn, user: req.user._id, provider: 'mock' });
  if (!p) throw httpError(404, 'Payment not found');
  if (p.status !== 'initiated') return res.json({ redirect: resultUrl(p.status === 'paid' ? 'success' : 'failed', p.transactionUuid) });
  if (req.body && req.body.outcome === 'pay') {
    await markPaid(p._id, 'MOCK-' + p.transactionUuid.slice(0, 8), { mock: true });
    return res.json({ redirect: resultUrl('success', p.transactionUuid) });
  }
  await markFailed(p._id);
  res.json({ redirect: resultUrl('failed', p.transactionUuid) });
});

// ---------- result page + history ----------
router.get('/status/:txn', requireAuth, async (req, res) => {
  const p = await Payment.findOne({ transactionUuid: req.params.txn, user: req.user._id }).populate('job', 'title');
  if (!p) throw httpError(404, 'Payment not found');
  res.json({
    payment: { amount: p.amount, currency: p.currency, purpose: p.purpose, status: p.status, reference: p.providerRef, jobTitle: p.job && p.job.title, paidAt: p.paidAt },
  });
});

router.get('/mine', requireAuth, async (req, res) => {
  const list = await Payment.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).populate('job', 'title');
  res.json({
    payments: list.map((p) => ({
      id: p._id,
      purpose: p.purpose,
      amount: p.amount,
      status: p.status,
      provider: p.provider,
      reference: p.providerRef,
      jobTitle: p.job && p.job.title,
      createdAt: p.createdAt,
    })),
  });
});

module.exports = router;
