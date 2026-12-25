const env = require('../config/env');
const User = require('../models/User');
const { RewardTransaction } = require('../models/Extras');

/**
 * Awards reward points idempotently using a unique (studentId, referenceKey) pair.
 * Prevents duplicate claims (BR-12, FR-128, TC-018).
 */
async function awardPoints({ studentId, points, type, description, referenceKey }) {
  if (!env.enableRewards || points <= 0) {
    return { awarded: false, reason: 'disabled_or_zero' };
  }

  try {
    const tx = await RewardTransaction.create({
      studentId,
      points,
      type,
      description,
      referenceKey,
    });
    await User.findByIdAndUpdate(studentId, { $inc: { rewardPoints: points } });
    return { awarded: true, transaction: tx };
  } catch (err) {
    if (err.code === 11000) {
      return { awarded: false, duplicate: true, reason: 'already_claimed' };
    }
    throw err;
  }
}

module.exports = { awardPoints };
