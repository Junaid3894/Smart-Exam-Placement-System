const { UserSubscription } = require('../models/Extras');

/**
 * Returns the active premium subscription for a student, if any (BR-11).
 */
async function getActiveSubscription(studentId) {
  if (!studentId) return null;
  const now = new Date();
  const sub = await UserSubscription.findOne({
    studentId,
    status: 'Active',
    expiresAt: { $gt: now },
  })
    .sort({ expiresAt: -1 })
    .lean();
  return sub;
}

async function hasPremiumAccess(user) {
  if (!user) return false;
  if (user.role === 'Admin' || user.role === 'Teacher') return true;
  const sub = await getActiveSubscription(user._id || user.id);
  return Boolean(sub && sub.isPremium);
}

module.exports = { getActiveSubscription, hasPremiumAccess };
