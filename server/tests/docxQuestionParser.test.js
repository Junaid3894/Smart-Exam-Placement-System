const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadParser() {
  const modPath = path.resolve(__dirname, '../../client/src/utils/docxQuestionParser.js');
  return import(pathToFileURL(modPath).href);
}

test('ExamFlow Parser: Parses Appendix A format with multi-line explanation', async () => {
  const { parseQuestionsFromText } = await loadParser();
  const sample = `
Q1. Find the average of 65, 85, 70, 90, and 105.
A) 75
B) 83
C) 80
D) 87
Answer: B
Explanation: The sum is 415.
Dividing by 5 gives 83.

Q2. Which protocol runs on port 443?
A. HTTP
B. HTTPS
C. FTP
D. SSH
Ans: HTTPS
`;
  const res = parseQuestionsFromText(sample);
  assert.equal(res.questions.length, 2);
  assert.equal(res.errors.length, 0);
  assert.equal(res.warnings.length, 1); // Q2 missing explanation warning
  assert.equal(res.questions[0].correctAnswer, 'B');
  assert.match(res.questions[0].explanation, /415/);
  assert.match(res.questions[0].explanation, /83/);
  assert.equal(res.questions[1].correctAnswer, 'B'); // matched full text "HTTPS"!
});

test('ExamFlow Parser: Reports blocking errors for missing answer or wrong option count', async () => {
  const { parseQuestionsFromText } = await loadParser();
  const bad = `
1) Question without answer?
(A) One
(B) Two
(C) Three
(D) Four

2. Question with only two options?
A. Yes
B. No
Correct Answer: Z
`;
  const res = parseQuestionsFromText(bad);
  assert.equal(res.questions.length, 2);
  assert.ok(res.errors.some((e) => e.qNum === 1 && /Missing correct answer/i.test(e.message)));
  assert.ok(res.errors.some((e) => e.qNum === 2 && /exactly 4/i.test(e.message)));
  assert.ok(res.errors.some((e) => e.qNum === 2 && /does not match/i.test(e.message)));
});
