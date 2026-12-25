const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateCodingSubmission } = require('../src/services/codeExecutionService');

const TWO_SUM_CASES = [
  { input: '[[2, 7, 11, 15], 9]', expectedOutput: '[0, 1]', isHidden: false },
  { input: '[[3, 3], 6]', expectedOutput: '[0, 1]', isHidden: true },
];

test('Coding Sandbox: Accepts valid JavaScript solution and hides hidden test data', async () => {
  const code = `
    function twoSum(nums, target) {
      const map = new Map();
      for (let i = 0; i < nums.length; i++) {
        const need = target - nums[i];
        if (map.has(need)) return [map.get(need), i];
        map.set(nums[i], i);
      }
      return [];
    }
  `;
  const res = await evaluateCodingSubmission({
    language: 'javascript',
    code,
    functionName: 'twoSum',
    testCases: TWO_SUM_CASES,
  });

  assert.equal(res.status, 'Accepted');
  assert.equal(res.passedCount, 2);
  assert.equal(res.totalCount, 2);
  assert.equal(res.results[1].input, 'Hidden');
  assert.equal(res.results[1].expectedOutput, 'Hidden');
});

test('Coding Sandbox: Reports Wrong Answer cleanly', async () => {
  const res = await evaluateCodingSubmission({
    language: 'javascript',
    code: 'function twoSum() { return [0, 0]; }',
    functionName: 'twoSum',
    testCases: TWO_SUM_CASES,
  });

  assert.equal(res.status, 'Wrong Answer');
  assert.equal(res.passedCount, 0);
});

test('Coding Sandbox: Enforces timeout on infinite loops', async () => {
  const res = await evaluateCodingSubmission({
    language: 'javascript',
    code: 'function twoSum() { while (true) {} }',
    functionName: 'twoSum',
    testCases: TWO_SUM_CASES,
  });

  assert.equal(res.status, 'Time Limit Exceeded');
});

test('Coding Sandbox: Blocks access to Node.js process and require globals', async () => {
  const res = await evaluateCodingSubmission({
    language: 'javascript',
    code: 'function twoSum() { return typeof process === "undefined" && typeof require === "undefined"; }',
    functionName: 'twoSum',
    testCases: [{ input: '[[], 0]', expectedOutput: 'true', isHidden: false }],
  });

  assert.equal(res.status, 'Accepted');
  assert.equal(res.passedCount, 1);
});

test('Coding Sandbox: Returns honest message for unconfigured external language', async () => {
  const res = await evaluateCodingSubmission({
    language: 'python',
    code: 'def twoSum(nums, target): return []',
    functionName: 'twoSum',
    testCases: TWO_SUM_CASES,
  });

  assert.equal(res.status, 'External Sandbox Required');
  assert.match(res.errorMessage, /CODE_EXECUTION_URL/);
});
