const mongoose = require('mongoose');

// One row per payment attempt (eSewa needs a fresh transaction id each time).
const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['application', 'job_posting'], required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'NPR' },
    transactionUuid: { type: String, required: true, unique: true },
    provider: { type: String, enum: ['esewa', 'mock'], required: true },
    status: { type: String, enum: ['initiated', 'paid', 'failed'], default: 'initiated', index: true },
    providerRef: { type: String, default: '' },
    paidAt: Date,
    raw: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
