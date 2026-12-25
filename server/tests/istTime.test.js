const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getISTDateString,
  shiftDateString,
  diffDateStrings,
  getWeekDateStrings,
  getYearDateStrings,
  getEffectiveCurrentStreak,
} = require('../src/utils/istTime');

test('TC-024: IST midnight boundary assigns dates accurately (UTC+05:30)', () => {
  // 2026-12-23T18:29:59Z === 2026-12-23 23:59:59 IST
  const beforeMidnight = new Date('2026-12-23T18:29:59Z');
  // 2026-12-23T18:30:00Z === 2026-12-24 00:00:00 IST
  const atMidnight = new Date('2026-12-23T18:30:00Z');

  assert.equal(getISTDateString(beforeMidnight), '2026-12-23');
  assert.equal(getISTDateString(atMidnight), '2026-12-24');
});

test('BR-19: Effective streak stays visible through the next day, then resets to 0', () => {
  assert.equal(getEffectiveCurrentStreak('2026-12-23', 5, '2026-12-23'), 5); // same day
  assert.equal(getEffectiveCurrentStreak('2026-12-22', 5, '2026-12-23'), 5); // yesterday
  assert.equal(getEffectiveCurrentStreak('2026-12-21', 5, '2026-12-23'), 0); // missed full day
  assert.equal(getEffectiveCurrentStreak(null, 0, '2026-12-23'), 0);
});

test('shiftDateString and diffDateStrings handle month/year rollovers', () => {
  assert.equal(shiftDateString('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDateString('2027-01-01', -1), '2026-12-31');
  assert.equal(diffDateStrings('2026-12-20', '2026-12-23'), 3);
});

test('getWeekDateStrings returns Sunday-to-Saturday (7 days)', () => {
  // 2026-12-23 is a Wednesday
  const week = getWeekDateStrings('2026-12-23');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-20'); // Sunday
  assert.equal(week[3], '2026-12-23'); // Wednesday
  assert.equal(week[6], '2026-12-26'); // Saturday
});

test('getYearDateStrings returns 365 days for 2026 and 366 for leap year 2028', () => {
  assert.equal(getYearDateStrings(2026).length, 365);
  assert.equal(getYearDateStrings(2028).length, 366);
});
