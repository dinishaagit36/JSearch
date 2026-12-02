// Single source of truth for dropdown values. The frontend receives these through GET /api/config.
module.exports = {
  CATEGORIES: [
    'IT & Software',
    'Banking & Finance',
    'Accounting & Audit',
    'Teaching & Education',
    'Healthcare',
    'Engineering & Construction',
    'Sales & Marketing',
    'Design & Creative',
    'Hospitality & Tourism',
    'Legal',
    'Admin & HR',
    'Customer Service',
    'NGO & Development',
    'Other',
  ],
  JOB_TYPES: ['Full-Time', 'Part-Time', 'Contract', 'Internship', 'Remote'],
  LEVELS: ['Entry Level', 'Mid Level', 'Senior Level', 'Top Level'],
  EDUCATION: ['Any', 'SEE', '+2', 'Diploma', 'Bachelor', 'Master', 'PhD'],
  COMPANY_SIZES: ['1-10', '11-50', '51-200', '201-500', '500+'],
  AVAILABILITY: ['Immediately', 'Within 2 weeks', 'Within 1 month', 'More than 1 month'],
  JOB_STATUSES: ['pending_payment', 'pending_review', 'active', 'closed', 'rejected'],
  // Pipeline of an application, from payment to final decision.
  APP_STATUSES: ['pending_payment', 'submitted', 'under_review', 'shortlisted', 'interview', 'hired', 'rejected', 'withdrawn'],
};
