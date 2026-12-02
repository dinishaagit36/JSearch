const mongoose = require('mongoose');
const { COMPANY_SIZES } = require('../config/constants');

const fileSchema = new mongoose.Schema({ filename: String, originalName: String, mimeType: String, size: Number }, { _id: false });

const educationSchema = new mongoose.Schema(
  { level: String, degree: { type: String, default: '' }, institution: String, year: Number, grade: { type: String, default: '' } },
  { _id: false }
);
const experienceSchema = new mongoose.Schema(
  { title: String, company: String, from: Date, to: Date, current: { type: Boolean, default: false }, description: { type: String, default: '' } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    address: { type: String, trim: true, maxlength: 200, default: '' },
    gender: { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
    role: { type: String, enum: ['seeker', 'employer', 'admin'], default: 'seeker' },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },

    // ----- job seeker profile -----
    headline: { type: String, trim: true, maxlength: 120, default: '' },
    summary: { type: String, trim: true, maxlength: 1500, default: '' },
    dob: Date,
    skills: { type: [String], default: [] },
    education: { type: [educationSchema], default: [] },
    experience: { type: [experienceSchema], default: [] },
    links: {
      linkedin: { type: String, default: '' },
      github: { type: String, default: '' },
      portfolio: { type: String, default: '' },
    },
    expectedSalary: Number,
    preferredLocation: { type: String, trim: true, maxlength: 120, default: '' },
    photo: fileSchema,
    resume: fileSchema,
    savedJobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],

    // ----- employer / company profile -----
    companyName: { type: String, trim: true, maxlength: 120, default: '' },
    companyLocation: { type: String, trim: true, maxlength: 120, default: '' },
    companyDescription: { type: String, trim: true, maxlength: 2000, default: '' },
    website: { type: String, trim: true, maxlength: 200, default: '' },
    industry: { type: String, trim: true, maxlength: 80, default: '' },
    companySize: { type: String, enum: [...COMPANY_SIZES, ''], default: '' },
    logo: fileSchema,
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id;
        ret.hasPhoto = !!(ret.photo && ret.photo.filename);
        ret.hasResume = !!(ret.resume && ret.resume.filename);
        ret.resumeName = ret.resume && ret.resume.originalName;
        ret.hasLogo = !!(ret.logo && ret.logo.filename);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.photo; // internal file names never leave the server
        delete ret.resume;
        delete ret.logo;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
