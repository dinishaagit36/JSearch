// Turns database documents into the JSON the frontend receives (never leaks file names or internals).
const idOf = (x) => (x && x._id ? x._id : x);

function shapeJob(job, me, { commentCount = 0 } = {}) {
  const emp = job.employer && job.employer._id ? job.employer : null;
  const employerId = idOf(job.employer);
  const saved = !!(me && Array.isArray(me.savedJobs) && me.savedJobs.some((x) => String(x) === String(job._id)));
  return {
    id: job._id,
    title: job.title,
    company: job.company,
    location: job.location,
    category: job.category,
    type: job.type,
    level: job.level,
    experienceYears: job.experienceYears,
    education: job.education,
    skills: job.skills || [],
    vacancies: job.vacancies,
    salaryMin: job.salaryMin ?? null,
    salaryMax: job.salaryMax ?? null,
    salaryNegotiable: !!job.salaryNegotiable,
    requirements: job.requirements,
    description: job.description,
    deadline: job.deadline || null,
    status: job.status,
    featured: !!job.featured,
    views: job.views || 0,
    publishedAt: job.publishedAt,
    createdAt: job.createdAt,
    reviewNote: job.reviewNote || '',
    commentCount,
    saved,
    employerId,
    logoUrl: emp && emp.logo && emp.logo.filename ? `/api/files/logo/${emp._id}` : null,
  };
}

function shapeApp(a, { forEmployer = false } = {}) {
  const job = a.job && a.job.title
    ? { id: a.job._id, title: a.job.title, company: a.job.company, location: a.job.location, status: a.job.status }
    : { id: idOf(a.job) };
  const out = {
    id: a._id,
    job,
    status: a.status,
    statusHistory: (a.statusHistory || []).map((h) => ({ status: h.status, note: h.note, at: h.at })),
    createdAt: a.createdAt,
    coverLetter: a.coverLetter,
    expectedSalary: a.expectedSalary,
    availability: a.availability,
    hasCv: !!(a.cv && a.cv.filename),
    cvName: a.cv && a.cv.originalName,
    hasPhoto: !!(a.photo && a.photo.filename),
  };
  if (forEmployer) {
    out.employerNote = a.employerNote || '';
    out.applicant = {
      name: a.name,
      phone: a.phone,
      email: a.email,
      address: a.address,
      dob: a.dob,
      headline: a.headline,
      summary: a.summary,
      skills: a.skills || [],
      education: (a.education || []).map((e) => ({ level: e.level, degree: e.degree, institution: e.institution, year: e.year, grade: e.grade })),
      experience: (a.experience || []).map((e) => ({ title: e.title, company: e.company, from: e.from, to: e.to, current: e.current, description: e.description })),
      links: a.links || {},
    };
  }
  return out;
}

module.exports = { shapeJob, shapeApp };
