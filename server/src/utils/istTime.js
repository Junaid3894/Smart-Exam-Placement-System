/**
 * India Standard Time (IST, UTC+05:30) date utilities.
 * Satisfies BR-17 (day runs midnight to midnight IST using server time),
 * BR-18 (at most +1 per day), BR-19 (streak visible until end of day after
 * last active day, then shows 0), and BR-20 (daily goal change applies next day).
 */
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns YYYY-MM-DD for the given Date in IST.
 */
function getISTDateString(date = new Date()) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the YYYY-MM-DD string shifted by `deltaDays` relative to `dateStr`.
 */
function shiftDateString(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d) + deltaDays * DAY_MS;
  const dt = new Date(ms);
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Whole-day difference: `laterStr - earlierStr`.
 */
function diffDateStrings(earlierStr, laterStr) {
  const [y1, m1, d1] = earlierStr.split('-').map(Number);
  const [y2, m2, d2] = laterStr.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/**
 * Returns the Sunday-to-Saturday week date strings containing `dateStr`.
 */
function getWeekDateStrings(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun ... 6 = Sat
  const sunday = shiftDateString(dateStr, -dow);
  return Array.from({ length: 7 }, (_, i) => shiftDateString(sunday, i));
}

/**
 * Returns all YYYY-MM-DD strings for a given calendar year.
 */
function getYearDateStrings(year) {
  const dates = [];
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  for (let ms = start; ms < end; ms += DAY_MS) {
    const dt = new Date(ms);
    dates.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
    );
  }
  return dates;
}

/**
 * Given a stored streak document's `lastActiveDate` and `currentStreak`,
 * returns the effective visible current streak for `todayStr` (BR-19).
 */
function getEffectiveCurrentStreak(lastActiveDate, currentStreak, todayStr = getISTDateString()) {
  if (!lastActiveDate || !currentStreak) return 0;
  const gap = diffDateStrings(lastActiveDate, todayStr);
  if (gap <= 1) return currentStreak; // Active today or yesterday
  return 0; // Missed at least one full day
}

module.exports = {
  getISTDateString,
  shiftDateString,
  diffDateStrings,
  getWeekDateStrings,
  getYearDateStrings,
  getEffectiveCurrentStreak,
};
