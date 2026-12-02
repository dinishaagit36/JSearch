const mongoose = require('mongoose');
const { CATEGORIES, JOB_TYPES, LEVELS, EDUCATION, JOB_STATUSES } = require('../config/constants');

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: CATEGORIES, default: 'Other', index: true },
    type: { type: String, enum: JOB_TYPES, default: 'Full-Time' },
    level: { type: String, enum: LEVELS, default: 'Entry Level' },
    experienceYears: { type: Number, min: 0, max: 30, default: 0 },
    education: { type: String, enum: EDUCATION, default: 'Any' },
    skills: { type: [String], default: [] },
    vacancies: { type: Number, required: true, min: 0, max: 10000 },
    salaryMin: { type: Number, min: 0, default: null },
    salaryMax: { type: Number, min: 0, default: null },
    salaryNegotiable: { type: Boolean, default: false },
    requirements: { type: String, required: true, trim: true, maxlength: 3000 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    deadline: { type: Date, default: null },
    employer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: JOB_STATUSES, default: 'pending_payment', index: true },
    featured: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
    publishedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, featured: -1, publishedAt: -1 });

// Stamp publishedAt the first time a job becomes active.
jobSchema.pre('save', function (next) {
  if (this.status === 'active' && !this.publishedAt) this.publishedAt = new Date();
  next();
});

module.exports = mongoose.model('Job', jobSchema);
