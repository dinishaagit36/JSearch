const mongoose = require('mongoose');
const { APP_STATUSES, AVAILABILITY } = require('../config/constants');

const fileSchema = new mongoose.Schema({ filename: String, originalName: String, mimeType: String, size: Number }, { _id: false });

// An application stores a SNAPSHOT of the applicant's profile at the time of applying,
// so later profile edits never change what the employer already received.
const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    applicant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    name: String,
    phone: String,
    email: String,
    address: String,
    dob: Date,
    headline: String,
    summary: String,
    skills: [String],
    education: [{ level: String, degree: String, institution: String, year: Number, grade: String, _id: false }],
    experience: [{ title: String, company: String, from: Date, to: Date, current: Boolean, description: String, _id: false }],
    links: { linkedin: String, github: String, portfolio: String },
    cv: fileSchema,
    photo: fileSchema,

    coverLetter: { type: String, trim: true, maxlength: 2000, default: '' },
    expectedSalary: { type: Number, min: 0 },
    availability: { type: String, enum: AVAILABILITY, default: 'Immediately' },

    status: { type: String, enum: APP_STATUSES, default: 'pending_payment', index: true },
    statusHistory: [{ status: String, note: { type: String, default: '' }, at: { type: Date, default: Date.now }, _id: false }],
    employerNote: { type: String, trim: true, maxlength: 500, default: '' }, // private to employer/admin
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  },
  { timestamps: true }
);

// One application per person per job.
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
