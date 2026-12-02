const mongoose = require('mongoose');

// Who changed what. Written whenever an admin edits, approves, rejects or removes someone else's data.
const auditSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: String,
    action: { type: String, required: true },
    targetType: { type: String, enum: ['job', 'user', 'application'], required: true },
    targetId: mongoose.Schema.Types.ObjectId,
    summary: { type: String, maxlength: 300 },
    changes: mongoose.Schema.Types.Mixed, // { field: [before, after] }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('AuditLog', auditSchema);
