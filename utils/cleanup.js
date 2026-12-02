const Job = require('../models/Job');
const Comment = require('../models/Comment');
const Application = require('../models/Application');
const User = require('../models/User');
const { removeFiles } = require('./helpers');

// Deletes a job together with its comments, applications and uploaded files, and un-saves it for everyone.
// Payment records are kept for accounting.
async function deleteJobCascade(jobId) {
  const apps = await Application.find({ job: jobId }).select('cv photo');
  removeFiles(apps.flatMap((a) => [a.cv && a.cv.filename, a.photo && a.photo.filename]));
  await Promise.all([
    Application.deleteMany({ job: jobId }),
    Comment.deleteMany({ job: jobId }),
    User.updateMany({ savedJobs: jobId }, { $pull: { savedJobs: jobId } }),
    Job.deleteOne({ _id: jobId }),
  ]);
}

module.exports = { deleteJobCascade };
