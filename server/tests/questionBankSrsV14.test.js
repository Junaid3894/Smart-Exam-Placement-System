const test = require('node:test');
const assert = require('node:assert/strict');
const { getAllGeneratedBanks, normalize } = require('../src/seed/ensureQuestionBank');

const EXPECTED_CATEGORY_COUNTS = {
  'Quantitative Aptitude': 10,
  'Logical Reasoning': 11,
  'Verbal Ability': 7,
  DSA: 15,
  DBMS: 9,
  AI: 9,
};

test('SRS v1.4 FR-173/174/175/176 & TC-029: All 61 topics have 50 unique valid MCQs (20E/20M/10H)', () => {
  const banks = getAllGeneratedBanks();
  let totalTopics = 0;
  let totalQuestions = 0;

  for (const [catName, expectedTopics] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
    const catBank = banks[catName];
    assert.ok(catBank, `Missing category bank: ${catName}`);
    const topicNames = Object.keys(catBank);
    assert.equal(topicNames.length, expectedTopics, `${catName} topic count mismatch`);

    for (const topicName of topicNames) {
      totalTopics++;
      const qs = catBank[topicName];
      assert.ok(qs.length >= 50, `${catName}::${topicName} has only ${qs.length} MCQs`);

      const diffCounts = { Easy: 0, Medium: 0, Hard: 0 };
      const seen = new Set();

      for (const q of qs) {
        totalQuestions++;
        diffCounts[q.difficulty] = (diffCounts[q.difficulty] || 0) + 1;

        // FR-175: 4 distinct options, 1 valid answer, non-empty explanation
        assert.equal(q.options.length, 4, `${topicName} option count != 4: ${q.questionText}`);
        const optTexts = new Set(q.options.map((o) => String(o.text).trim().toLowerCase()));
        assert.equal(optTexts.size, 4, `${topicName} duplicate options in: ${q.questionText}`);
        assert.ok(['A', 'B', 'C', 'D'].includes(q.correctAnswer), `${topicName} invalid answer`);
        assert.ok(String(q.explanation || '').trim().length >= 5, `${topicName} missing explanation`);

        // FR-176: zero duplicate questionText within topic
        const key = normalize(q.questionText);
        assert.ok(!seen.has(key), `Duplicate question in ${catName}::${topicName}: ${q.questionText}`);
        seen.add(key);
      }

      assert.ok(diffCounts.Easy >= 20, `${topicName} Easy=${diffCounts.Easy} < 20`);
      assert.ok(diffCounts.Medium >= 20, `${topicName} Medium=${diffCounts.Medium} < 20`);
      assert.ok(diffCounts.Hard >= 10, `${topicName} Hard=${diffCounts.Hard} < 10`);
    }
  }

  assert.equal(totalTopics, 61);
  assert.ok(totalQuestions >= 3050);
});
