const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAttemptSnapshot } = require('../src/services/evaluationService');

const SAMPLE_SNAPSHOT = [
  {
    questionId: 'q1',
    sectionName: 'Quantitative Aptitude',
    topicName: 'Percentages',
    difficulty: 'Easy',
    questionText: 'What is 10% of 200?',
    options: [{ id: 'A', text: '20' }, { id: 'B', text: '25' }],
    marks: 2,
    negativeMarks: 0.5,
    correctAnswer: 'A',
    explanation: '200 * 0.1 = 20',
  },
  {
    questionId: 'q2',
    sectionName: 'Quantitative Aptitude',
    topicName: 'Percentages',
    difficulty: 'Medium',
    questionText: 'What is 25% of 80?',
    options: [{ id: 'A', text: '15' }, { id: 'B', text: '20' }],
    marks: 2,
    negativeMarks: 0.5,
    correctAnswer: 'B',
    explanation: '80 / 4 = 20',
  },
  {
    questionId: 'q3',
    sectionName: 'Logical Reasoning',
    topicName: 'Series',
    difficulty: 'Easy',
    questionText: 'Next in 2, 4, 8, ?',
    options: [{ id: 'A', text: '12' }, { id: 'B', text: '16' }],
    marks: 1,
    negativeMarks: 0,
    correctAnswer: 'B',
    explanation: 'Doubles each step.',
  },
];

test('Section 12.1: Evaluates correct, incorrect (no negative marking), and unattempted answers', () => {
  const res = evaluateAttemptSnapshot({
    questionSnapshot: SAMPLE_SNAPSHOT,
    answers: [
      { questionId: 'q1', selectedAnswer: 'a' }, // case-insensitive correct (+2)
      { questionId: 'q2', selectedAnswer: 'A' }, // wrong (0)
      // q3 unattempted (0)
    ],
    negativeMarking: false,
    passingMarks: 2,
  });

  assert.equal(res.totalMarks, 5);
  assert.equal(res.obtainedMarks, 2);
  assert.equal(res.percentage, 40);
  assert.equal(res.resultStatus, 'Pass');
  assert.equal(res.correctCount, 1);
  assert.equal(res.incorrectCount, 1);
  assert.equal(res.unattemptedCount, 1);
  assert.equal(res.sectionAnalysis.length, 2);
  assert.equal(res.topicAnalysis.find((t) => t.topicName === 'Percentages').accuracy, 50);
});

test('BR-10: Applies per-question or default negative marking only when enabled', () => {
  const res = evaluateAttemptSnapshot({
    questionSnapshot: SAMPLE_SNAPSHOT,
    answers: [
      { questionId: 'q1', selectedAnswer: 'A' }, // +2
      { questionId: 'q2', selectedAnswer: 'A' }, // -0.5 (question override)
      { questionId: 'q3', selectedAnswer: 'A' }, // -0.25 (default penalty)
    ],
    negativeMarking: true,
    negativeMarksPerQuestion: 0.25,
    passingMarks: 2,
  });

  assert.equal(res.obtainedMarks, 1.25);
  assert.equal(res.percentage, 25);
  assert.equal(res.resultStatus, 'Fail');
});

test('Clamps negative total score at 0 for percentage consistency', () => {
  const res = evaluateAttemptSnapshot({
    questionSnapshot: SAMPLE_SNAPSHOT,
    answers: [
      { questionId: 'q1', selectedAnswer: 'B' }, // -0.5
      { questionId: 'q2', selectedAnswer: 'A' }, // -0.5
    ],
    negativeMarking: true,
    negativeMarksPerQuestion: 0.5,
    passingMarks: 1,
  });

  assert.equal(res.rawObtainedMarks, -1);
  assert.equal(res.obtainedMarks, 0);
  assert.equal(res.percentage, 0);
  assert.equal(res.resultStatus, 'Fail');
});
