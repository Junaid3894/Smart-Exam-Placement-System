const express = require('express');
const { z } = require('zod');

const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');
const { getISTDateString, shiftDateString } = require('../utils/istTime');
const {
  getOrCreateStreak,
  getStreakSummary,
  getStreakCalendar,
} = require('../services/streakService');

const router = express.Router();

const goalSchema = z.object({
  dailyGoal: z.coerce.number().int().min(1, 'Goal must be at least 1 question').max(100, 'Goal cannot exceed 100'),
});

// GET /api/streaks/me (Section 11.10)
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const summary = await getStreakSummary(req.user._id);
    res.json({ success: true, streak: summary });
  })
);

// GET /api/streaks/me/calendar (FR-156, FR-160–FR-163)
router.get(
  '/me/calendar',
  authenticate,
  asyncHandler(async (req, res) => {
    const year = Number(req.query.year) || new Date().getUTCFullYear();
    const calendar = await getStreakCalendar(req.user._id, year);
    res.json({ success: true, calendar });
  })
);

// PATCH /api/streaks/me/goal (BR-20: changed daily goal applies from the NEXT day in IST!)
router.patch(
  '/me/goal',
  authenticate,
  validate(goalSchema),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const todayStr = getISTDateString(now);
    const tomorrowStr = shiftDateString(todayStr, 1);

    const streak = await getOrCreateStreak(req.user._id, now);
    streak.pendingDailyGoal = req.body.dailyGoal;
    streak.pendingGoalEffectiveDate = tomorrowStr;
    await streak.save();

    const summary = await getStreakSummary(req.user._id, now);
    res.json({
      success: true,
      message: `Daily goal updated to ${req.body.dailyGoal} questions. It will take effect tomorrow (${tomorrowStr} IST).`,
      streak: summary,
    });
  })
);

module.exports = router;
