// npm run seed         -> creates the admin account and, if the database has no jobs yet, demo companies/jobs/users
// npm run seed:reset   -> wipes users, jobs, applications, comments, payments and the activity log first (development / demo only)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Job = require('../models/Job');
const Comment = require('../models/Comment');
const Application = require('../models/Application');
const Payment = require('../models/Payment');
const AuditLog = require('../models/AuditLog');

const day = 24 * 60 * 60 * 1000;
const inDays = (n) => new Date(Date.now() + n * day);
const hash = (p) => bcrypt.hash(p, 10);

const COMPANIES = [
  { key: 'employer', email: 'employer@jsearch.local', phone: '9800000001', companyName: 'WebWorks Pvt. Ltd.', location: 'Pokhara', industry: 'IT & Software', size: '51-200', website: 'https://example.com/webworks', description: 'Web and mobile product studio building software for tourism and finance clients across Nepal. Small teams, real ownership, and a friendly office with a lake view.' },
  { key: 'codezone', email: 'hr.codezone@jsearch.local', phone: '9800000011', companyName: 'CodeZone', location: 'Kathmandu', industry: 'IT & Software', size: '11-50', description: 'Backend and cloud consultancy helping startups ship reliable APIs.' },
  { key: 'himalayan', email: 'hr.himalayan@jsearch.local', phone: '9800000012', companyName: 'Himalayan Finance', location: 'Kathmandu', industry: 'Banking & Finance', size: '201-500', description: 'A development bank with branches in 30 districts, growing its digital banking team.' },
  { key: 'kantipur', email: 'hr.kantipur@jsearch.local', phone: '9800000013', companyName: 'Kantipur Academy', location: 'Lekhnath', industry: 'Teaching & Education', size: '51-200', description: 'A +2 and bachelor-level college focused on practical, project-based learning.' },
  { key: 'shree', email: 'hr.shree@jsearch.local', phone: '9800000014', companyName: 'Shree Advertising', location: 'Pokhara', industry: 'Sales & Marketing', size: '11-50', description: 'Creative agency for hotels, trekking brands and local manufacturers.' },
  { key: 'rg', email: 'hr.rg@jsearch.local', phone: '9800000015', companyName: 'R & G Associates', location: 'Butwal', industry: 'Accounting & Audit', size: '11-50', description: 'Chartered accountants providing audit, tax and advisory services.' },
];

// [company key, title, category, type, level, experience years, education, skills, vacancies, salary min, max, location, featured, deadline days, requirements]
const JOBS = [
  ['employer', 'Frontend Developer', 'IT & Software', 'Full-Time', 'Mid Level', 2, 'Bachelor', ['React', 'JavaScript', 'CSS', 'Git'], 2, 50000, 80000, 'Pokhara', true, 25, 'Build responsive interfaces in React, work closely with designers, write clean and tested code.'],
  ['employer', 'UI/UX Designer', 'Design & Creative', 'Full-Time', 'Entry Level', 1, 'Bachelor', ['Figma', 'Prototyping', 'User research'], 1, 35000, 55000, 'Pokhara', false, 20, 'Design web and mobile flows, create design systems and run quick usability tests.'],
  ['employer', 'Node.js Intern', 'IT & Software', 'Internship', 'Entry Level', 0, '+2', ['JavaScript', 'Node.js', 'MongoDB'], 3, 10000, 15000, 'Pokhara', false, 30, 'Learn to build REST APIs with a mentor. Final-year students and fresh graduates welcome.'],
  ['codezone', 'Backend Engineer', 'IT & Software', 'Full-Time', 'Senior Level', 4, 'Bachelor', ['Node.js', 'MongoDB', 'AWS', 'Docker'], 3, 90000, 140000, 'Kathmandu', true, 18, 'Design scalable APIs, review code, mentor juniors and own production reliability.'],
  ['codezone', 'Flutter Developer', 'IT & Software', 'Full-Time', 'Mid Level', 2, 'Bachelor', ['Flutter', 'Dart', 'Firebase'], 1, 60000, 90000, 'Kathmandu', false, 22, 'Ship cross-platform mobile apps used by thousands of customers.'],
  ['himalayan', 'Relationship Officer', 'Banking & Finance', 'Full-Time', 'Entry Level', 1, 'Bachelor', ['Customer service', 'Sales', 'MS Excel'], 5, 30000, 45000, 'Butwal', true, 15, 'Manage client accounts, promote loan and deposit products and meet quarterly targets.'],
  ['himalayan', 'Credit Analyst', 'Banking & Finance', 'Full-Time', 'Mid Level', 3, 'Master', ['Financial analysis', 'Risk assessment', 'MS Excel'], 2, 70000, 100000, 'Kathmandu', false, 28, 'Assess loan proposals, prepare credit memos and monitor portfolio risk.'],
  ['kantipur', 'Mathematics Teacher', 'Teaching & Education', 'Full-Time', 'Mid Level', 2, 'Master', ['Teaching', 'Mathematics', 'Communication'], 2, 35000, 50000, 'Lekhnath', false, 21, 'Teach +2 mathematics, prepare lesson plans and mentor students for board exams.'],
  ['kantipur', 'Social Studies Teacher', 'Teaching & Education', 'Part-Time', 'Entry Level', 0, 'Bachelor', ['Teaching', 'Social studies'], 1, 15000, 22000, 'Lekhnath', false, 12, 'Part-time position for grades 8-10, mornings only.'],
  ['shree', 'Graphic Designer', 'Design & Creative', 'Full-Time', 'Entry Level', 1, 'Diploma', ['Photoshop', 'Illustrator', 'Typography'], 5, 25000, 40000, 'Pokhara', false, 26, 'Create print and social media designs for hotel and trekking clients.'],
  ['shree', 'Senior Accountant', 'Accounting & Audit', 'Full-Time', 'Senior Level', 5, 'Bachelor', ['Tally', 'VAT & tax', 'Financial reporting'], 1, 55000, 75000, 'Pokhara', false, 14, 'Own bookkeeping, VAT returns and monthly management reports.'],
  ['rg', 'Junior Auditor', 'Accounting & Audit', 'Full-Time', 'Entry Level', 0, 'Bachelor', ['Auditing', 'MS Excel', 'Tally'], 3, 22000, 32000, 'Butwal', false, 24, 'Assist on statutory audits; CA part-passed students preferred.'],
  ['rg', 'HR Manager', 'Admin & HR', 'Full-Time', 'Senior Level', 5, 'Master', ['Recruitment', 'Labour law', 'Payroll'], 1, 80000, 110000, 'Butwal', false, 30, 'Lead hiring, onboarding, payroll and employee relations for a growing team.'],
  ['shree', 'Marketing Executive', 'Sales & Marketing', 'Contract', 'Mid Level', 2, 'Bachelor', ['Digital marketing', 'SEO', 'Content writing'], 2, 40000, 60000, 'Pokhara', false, 19, 'Plan and run campaigns across Facebook, Instagram and Google.'],
  ['codezone', 'Remote QA Engineer', 'IT & Software', 'Remote', 'Mid Level', 2, 'Bachelor', ['Manual testing', 'Postman', 'Selenium', 'Test cases'], 1, 55000, 80000, 'Remote', true, 27, 'Write test plans, run API and UI tests and report defects clearly. Work from anywhere in Nepal.'],
];

async function ensureUser(data, password) {
  let user = await User.findOne({ email: data.email });
  if (!user) user = await User.create({ ...data, passwordHash: await hash(password) });
  return user;
}

async function seed({ reset = false } = {}) {
  if (reset) {
    if (process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'true' && process.env.FORCE_RESET !== 'true') {
      throw new Error('Refusing to reset a production database. Set FORCE_RESET=true if you really mean it.');
    }
    await Promise.all([User, Job, Comment, Application, Payment, AuditLog].map((M) => M.deleteMany({})));
    console.log('Database cleared.');
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@jsearch.local').toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD || 'ChangeMe@12345';
  await ensureUser({ name: 'JSearch Admin', email: adminEmail, phone: '9800000000', role: 'admin' }, adminPass);
  console.log(`Admin ready:      ${adminEmail}`);

  if ((await Job.countDocuments()) > 0) {
    console.log('Jobs already exist - skipped demo data.');
    return;
  }

  const employers = {};
  for (const c of COMPANIES) {
    employers[c.key] = await ensureUser(
      { name: `${c.companyName} HR`, email: c.email, phone: c.phone, role: 'employer', companyName: c.companyName, companyLocation: c.location, industry: c.industry, companySize: c.size, website: c.website || '', companyDescription: c.description },
      'Employer@12345'
    );
  }

  const seeker = await ensureUser(
    {
      name: 'Sita Sharma',
      email: 'seeker@jsearch.local',
      phone: '9800000002',
      role: 'seeker',
      address: 'Lakeside, Pokhara',
      gender: 'Female',
      dob: new Date('2000-04-12'),
      headline: 'Frontend Developer | React & Node.js',
      summary: 'CSIT graduate with one year of experience building responsive web apps. I enjoy clean UI, accessible design and learning new tools quickly.',
      skills: ['React', 'JavaScript', 'HTML', 'CSS', 'Node.js', 'MongoDB', 'Git'],
      education: [{ level: 'Bachelor', degree: 'BSc CSIT', institution: 'Tribhuvan University', year: 2023, grade: '3.6 CGPA' }, { level: '+2', degree: 'Science', institution: 'Prithvi Narayan Campus', year: 2019, grade: '3.4 GPA' }],
      experience: [{ title: 'Junior Web Developer', company: 'PixelNest Studio', from: new Date('2023-09-01'), to: null, current: true, description: 'Built landing pages and dashboards in React; improved page speed by 35%.' }],
      links: { linkedin: 'https://www.linkedin.com/in/example', github: 'https://github.com/example', portfolio: '' },
      expectedSalary: 60000,
      preferredLocation: 'Pokhara',
    },
    'Seeker@12345'
  );

  const jobs = [];
  for (const [key, title, category, type, level, years, education, skills, vacancies, salaryMin, salaryMax, location, featured, deadlineDays, requirements] of JOBS) {
    const emp = employers[key];
    jobs.push(
      await Job.create({
        title, category, type, level, experienceYears: years, education, skills, vacancies, salaryMin, salaryMax, location, featured, requirements,
        description: `${emp.companyName} is hiring a ${title}. You will join a supportive team and get room to grow.\n\nWhat we offer: competitive pay, paid leave and a learning budget.`,
        company: emp.companyName,
        employer: emp._id,
        deadline: inDays(deadlineDays),
        status: 'active',
        views: Math.floor(Math.random() * 400) + 20,
      })
    );
  }
  // A vacancy waiting in the admin review queue, so the admin panel has something to show.
  await Job.create({ title: 'Receptionist', company: 'Kantipur Academy', location: 'Lekhnath', category: 'Admin & HR', type: 'Full-Time', level: 'Entry Level', education: '+2', skills: ['Communication', 'MS Office'], vacancies: 1, salaryMin: 20000, salaryMax: 28000, requirements: 'Pleasant personality and good English.', deadline: inDays(10), employer: employers.kantipur._id, status: 'pending_review' });

  for (const [i, texts] of [[0, ['Is remote work possible?', 'What is the interview process like?']], [3, ['Can fresh graduates apply?']], [5, ['Which branch is this position in?']]]) {
    for (const text of texts) await Comment.create({ job: jobs[i]._id, user: seeker._id, text });
  }

  // Two sample applications to the demo employer (no files attached in demo data).
  const snap = { applicant: seeker._id, name: seeker.name, phone: seeker.phone, email: seeker.email, address: seeker.address, dob: seeker.dob, headline: seeker.headline, summary: seeker.summary, skills: seeker.skills, education: seeker.education.map((e) => e.toObject()), experience: seeker.experience.map((e) => e.toObject()), links: seeker.links.toObject ? seeker.links.toObject() : seeker.links, expectedSalary: 60000, availability: 'Within 2 weeks' };
  await Application.create({ ...snap, job: jobs[0]._id, coverLetter: 'I have built several React dashboards and would love to join WebWorks.', status: 'shortlisted', statusHistory: [{ status: 'submitted', note: 'Application submitted' }, { status: 'shortlisted', note: 'Strong portfolio' }] });
  await Application.create({ ...snap, job: jobs[2]._id, coverLetter: 'Eager to learn backend development.', status: 'submitted', statusHistory: [{ status: 'submitted', note: 'Application submitted' }] });

  console.log(`Created ${COMPANIES.length} companies, ${jobs.length + 1} jobs, 1 demo job seeker.`);
  console.log('Demo job seeker:  seeker@jsearch.local    /  Seeker@12345');
  console.log('Demo employer:    employer@jsearch.local  /  Employer@12345');
}

module.exports = { seed };

if (require.main === module) {
  const connectDB = require('../config/db');
  (async () => {
    await connectDB();
    await seed({ reset: process.argv.includes('--reset') });
    await mongoose.disconnect();
  })().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
