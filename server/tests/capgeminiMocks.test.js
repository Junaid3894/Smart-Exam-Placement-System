const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCapgeminiMocksData } = require('../src/seed/capgeminiMocksData');

test('SRS v1.7 FR-179/197/199: All 6 Capgemini mocks have 174 min, 107 items, 185 marks, Free, 3 attempts', () => {
  const mocks = buildCapgeminiMocksData();
  assert.equal(mocks.length, 6);

  for (const mock of mocks) {
    assert.equal(mock.accessType, 'Free');
    assert.equal(mock.attemptLimit, 3);
    assert.equal(mock.totalMinutes, 174);
    assert.equal(mock.totalItems, 107);
    assert.equal(mock.totalMarks, 185);

    assert.equal(mock.sections.english.durationMinutes, 25);
    assert.equal(mock.sections.english.items.length, 25);
    assert.equal(mock.sections.technical.durationMinutes, 40);
    assert.equal(mock.sections.technical.items.length, 40);
    assert.equal(mock.sections.debugging.durationMinutes, 20);
    assert.equal(mock.sections.debugging.items.length, 6);
    assert.equal(mock.sections.coding.durationMinutes, 45);
    assert.equal(mock.sections.coding.items.length, 2);
    assert.equal(mock.sections.cognitive.durationMinutes, 24);
    assert.equal(mock.sections.cognitive.items.length, 4);
    assert.equal(mock.sections.behavioural.durationMinutes, 20);
    assert.equal(mock.sections.behavioural.items.length, 30);

    const totalItems = Object.values(mock.sections).reduce((a, s) => a + s.items.length, 0);
    assert.equal(totalItems, 107);

    const sumMin = Object.values(mock.sections).reduce((a, s) => a + s.durationMinutes, 0);
    assert.equal(sumMin, 174);

    for (const item of [...mock.sections.debugging.items, ...mock.sections.coding.items]) {
      assert.ok(item.testCases.some((t) => t.isHidden), `${item.title} missing hidden test case`);
    }
  }
});

test('SRS v1.7 FR-182: Zero repeated questions across ALL 6 Capgemini mocks', () => {
  const mocks = buildCapgeminiMocksData();
  const seen = new Set();

  for (const mock of mocks) {
    for (const sec of ['english', 'technical']) {
      for (const item of mock.sections[sec].items) {
        const key = `${sec}::${item.questionText.trim().toLowerCase()}`;
        assert.ok(!seen.has(key), `Duplicate ${sec} question: ${item.questionText}`);
        seen.add(key);
      }
    }
    for (const sec of ['debugging', 'coding']) {
      for (const item of mock.sections[sec].items) {
        const key = `${sec}::${item.title.trim().toLowerCase()}`;
        assert.ok(!seen.has(key), `Duplicate ${sec} title: ${item.title}`);
        seen.add(key);
      }
    }
    for (const item of mock.sections.cognitive.items) {
      const key = `cog::${item.title.trim().toLowerCase()}`;
      assert.ok(!seen.has(key), `Duplicate cognitive game: ${item.title}`);
      seen.add(key);
    }
    for (const item of mock.sections.behavioural.items) {
      const key = `beh::${item.statement.trim().toLowerCase()}`;
      assert.ok(!seen.has(key), `Duplicate behavioural statement: ${item.statement}`);
      seen.add(key);
    }
  }
});
