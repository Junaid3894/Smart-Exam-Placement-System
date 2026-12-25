const { AuditLog } = require('../models/Extras');

async function logAudit({ req = null, actor = null, action, entityType = '', entityId = '', details = {} }) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorId: user?._id || user?.id || null,
      actorRole: user?.role || '',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details,
      ipAddress: req?.ip || '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record audit entry:', err.message);
  }
}

module.exports = { logAudit };
