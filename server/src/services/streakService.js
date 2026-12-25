const Streak = require('../models/Streak');
const PracticeActivity = require('../models/PracticeActivity');
const { Notification } = require('../models/Extras');
const { awardPoints } = require('./rewardService');
const {
  getISTDateString,
  diffDateStrings,
  getWeekDateStrings,
  getYearDateStrings,
  getEffectiveCurrentStreak,
} = require('../utils/istTime');

const MILESTONES = [
  { days: 7, points: 50 },
  { days: 30, points: 200 },
  { days: 100, points: 750 },
];

/**
 * Ensures a student has a Streak document and applies any pending daily goal
 * whose effective date (IST) has arrived (BR-20).
 */
async function getOrCreateStreak(studentId, now = new Date()) {
  const todayStr = getISTDateString(now);
  let streak = await Streak.findOne({ studentId });
  if (!streak) {
    streak = await Streak.create({
      studentId,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      dailyGoal: 10,
      milestonesAwarded: [],
    });
  }

  if (
    streak.pendingDailyGoal !== null &&
    streak.pendingGoalEffectiveDate &&
    streak.pendingGoalEffectiveDate <= todayStr
  ) {
    streak.dailyGoal = streak.pendingDailyGoal;
    streak.pendingDailyGoal = null;
    streak.pendingGoalEffectiveDate = null;
    await streak.save();
  }

  return streak;
}

/**
 * Records distinct questions answered by a student on the IST server date of `now`.
 * Updates PracticeActivity, Streak, Milestones, and Rewards server-side only (BR-16–BR-20).
 */
async function recordActivity(studentId, questionIds = [], { testSubmitted = false, now = new Date() } = {}) {
  const todayStr = getISTDateString(now);
  const streak = await getOrCreateStreak(studentId, now);

  let activity = await PracticeActivity.findOne({ studentId, date: todayStr });
  if (!activity) {
    activity = await PracticeActivity.create({
      studentId,
      date: todayStr,
      questionIds: [],
      goalTarget: streak.dailyGoal,
      testSubmitted: false,
      qualified: false,
    });
  }

  // Deduplicate question IDs for today (TC-025)
  const existingSet = new Set(activity.questionIds.map((id) => String(id)));
  for (const qId of questionIds) {
    if (qId) existingSet.add(String(qId));
  }
  activity.questionIds = Array.from(existingSet);
  if (testSubmitted) {
    activity.testSubmitted = true;
  }

  const wasQualified = activity.qualified;
  const distinctCount = activity.questionIds.length;
  const isNowQualified = distinctCount >= activity.goalTarget;
  activity.qualified = isNowQualified;
  await activity.save();

  // First daily practice bonus (at least 1 question answered today)
  if (distinctCount >= 1) {
    await awardPoints({
      studentId,
      points: 5,
      type: 'daily_activity',
      description: `Daily practice activity (${todayStr})`,
      referenceKey: `daily_active:${todayStr}`,
    });
  }

  let streakUpdated = false;
  const unlockedMilestones = [];

  // Only increment streak once per qualifying day (BR-18, TC-022)
  if (isNowQualified && !wasQualified && streak.lastActiveDate !== todayStr) {
    if (!streak.lastActiveDate) {
      streak.currentStreak = 1;
    } else {
      const gap = diffDateStrings(streak.lastActiveDate, todayStr);
      if (gap === 1) {
        streak.currentStreak += 1; // Consecutive day (TC-021)
      } else if (gap > 1) {
        streak.currentStreak = 1; // Missed one or more days (TC-023)
      }
      // If gap === 0, already counted today (handled by lastActiveDate !== todayStr)
    }

    streak.lastActiveDate = todayStr;
    if (streak.currentStreak > streak.longestStreak) {
      streak.longestStreak = streak.currentStreak;
    }
    streakUpdated = true;

    // Award daily goal completion bonus
    await awardPoints({
      studentId,
      points: 15,
      type: 'daily_activity',
      description: `Completed daily goal on ${todayStr}`,
      referenceKey: `daily_goal:${todayStr}`,
    });

    // Check 7, 30, 100-day milestones (FR-158)
    for (const m of MILESTONES) {
      if (streak.currentStreak >= m.days && !streak.milestonesAwarded.includes(m.days)) {
        streak.milestonesAwarded.push(m.days);
        unlockedMilestones.push(m.days);
        await awardPoints({
          studentId,
          points: m.points,
          type: 'streak_milestone',
          description: `Unlocked ${m.days}-day streak milestone!`,
          referenceKey: `milestone:${m.days}`,
        });
        await Notification.create({
          userId: studentId,
          title: `${m.days}-Day Streak Milestone!`,
          message: `You reached a ${m.days}-day practice streak and earned ${m.points} bonus points.`,
          type: 'streak',
        });
      }
    }

    await streak.save();
  }

  return {
    date: todayStr,
    todayCount: distinctCount,
    dailyGoal: activity.goalTarget,
    qualified: activity.qualified,
    streakUpdated,
    unlockedMilestones,
    currentStreak: getEffectiveCurrentStreak(streak.lastActiveDate, streak.currentStreak, todayStr),
    longestStreak: streak.longestStreak,
  };
}

/**
 * Returns the student's current streak summary and weekly Sun-Sat progress.
 */
async function getStreakSummary(studentId, now = new Date()) {
  const todayStr = getISTDateString(now);
  const streak = await getOrCreateStreak(studentId, now);
  const effectiveCurrent = getEffectiveCurrentStreak(streak.lastActiveDate, streak.currentStreak, todayStr);

  const [todayActivity, allActivities, weekActivities] = await Promise.all([
    PracticeActivity.findOne({ studentId, date: todayStr }).lean(),
    PracticeActivity.find({ studentId }).select('date questionIds qualified').lean(),
    PracticeActivity.find({
      studentId,
      date: { $in: getWeekDateStrings(todayStr) },
    }).lean(),
  ]);

  const weekDates = getWeekDateStrings(todayStr);
  const weekMap = new Map(weekActivities.map((a) => [a.date, a]));
  const dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const weekly = weekDates.map((d, i) => {
    const rec = weekMap.get(d);
    const count = rec ? rec.questionIds.length : 0;
    return {
      date: d,
      label: dayLabels[i],
      count,
      qualified: Boolean(rec?.qualified),
      active: count > 0,
      isToday: d === todayStr,
      goalTarget: rec?.goalTarget || streak.dailyGoal,
    };
  });

  const activeDaysTotal = allActivities.filter((a) => a.questionIds.length > 0).length;
  const weeklyActiveDays = weekly.filter((d) => d.active).length;
  const todayCount = todayActivity ? todayActivity.questionIds.length : 0;
  const todayGoalTarget = todayActivity ? todayActivity.goalTarget : streak.dailyGoal;
  const streakAtRisk = effectiveCurrent > 0 && streak.lastActiveDate !== todayStr && todayCount < todayGoalTarget;

  return {
    today: todayStr,
    currentStreak: effectiveCurrent,
    longestStreak: streak.longestStreak,
    dailyGoal: streak.dailyGoal,
    todayGoalTarget,
    pendingDailyGoal: streak.pendingDailyGoal,
    pendingGoalEffectiveDate: streak.pendingGoalEffectiveDate,
    todayCount,
    goalMetToday: Boolean(todayActivity?.qualified),
    activeDaysTotal,
    weeklyActiveDays,
    streakAtRisk,
    milestonesAwarded: streak.milestonesAwarded,
    weekly,
  };
}

/**
 * Returns year-long calendar activity data for the Practice Dashboard Card (FR-159–FR-165).
 */
async function getStreakCalendar(studentId, year = new Date().getUTCFullYear()) {
  const todayStr = getISTDateString();
  const dates = getYearDateStrings(year);
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;

  const activities = await PracticeActivity.find({
    studentId,
    date: { $gte: start, $lte: end },
  }).lean();

  const map = new Map(activities.map((a) => [a.date, a]));
  const days = dates.map((d) => {
    const rec = map.get(d);
    const count = rec ? rec.questionIds.length : 0;
    const status = rec?.qualified ? 'goal_met' : count > 0 ? 'practiced' : 'none';
    return {
      date: d,
      count,
      status,
      goalTarget: rec?.goalTarget || 10,
      isToday: d === todayStr,
    };
  });

  return {
    year,
    today: todayStr,
    totalActiveDays: days.filter((d) => d.count > 0).length,
    totalGoalMetDays: days.filter((d) => d.status === 'goal_met').length,
    days,
  };
}

module.exports = {
  getOrCreateStreak,
  recordActivity,
  getStreakSummary,
  getStreakCalendar,
};
