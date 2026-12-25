const mongoose = require('mongoose');

const streakSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    currentStreak: { type: Number, default: 0, min: 0 },
    longestStreak: { type: Number, default: 0, min: 0 },
    lastActiveDate: { type: String, default: null }, // YYYY-MM-DD in IST
    dailyGoal: { type: Number, default: 10, min: 1, max: 200 },
    // BR-20: A changed daily goal applies from the next day (IST).
    pendingDailyGoal: { type: Number, default: null, min: 1, max: 200 },
    pendingGoalEffectiveDate: { type: String, default: null }, // YYYY-MM-DD in IST
    milestonesAwarded: { type: [Number], default: [] }, // e.g., [7, 30, 100]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Streak', streakSchema);
