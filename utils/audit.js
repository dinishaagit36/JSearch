const AuditLog = require('../models/AuditLog');

const norm = (v) => (v instanceof Date ? v.toISOString() : Array.isArray(v) ? JSON.stringify(v) : v ?? null);

// Compares two plain objects and returns { field: [before, after] } for the fields that differ.
function diff(before, after, fields) {
  const out = {};
  for (const f of fields) {
    const a = norm(before[f]);
    const b = norm(after[f]);
    if (a !== b) out[f] = [a, b];
  }
  return out;
}

async function logAction(actor, action, targetType, targetId, summary, changes) {
  try {
    await AuditLog.create({ actor: actor._id, actorName: actor.name, action, targetType, targetId, summary: String(summary || '').slice(0, 300), changes });
  } catch (err) {
    console.error('audit log failed:', err.message); // never block the real action because logging failed
  }
}

module.exports = { diff, logAction };
