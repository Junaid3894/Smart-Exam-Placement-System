const { spawn } = require('child_process');
const env = require('../config/env');

const DEFAULT_TIMEOUT_MS = 2500;
const MAX_OUTPUT_BYTES = 128 * 1024;

/**
 * Isolated worker script executed in a separate short-lived Node.js subprocess
 * with a stripped vm context (no require, process, fs, net, or child_process).
 * Communicates strictly via stdin/stdout JSON.
 */
const WORKER_SCRIPT = `
'use strict';
const vm = require('vm');

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  const startAll = Date.now();
  try {
    const payload = JSON.parse(raw);
    const { code, functionName, testCases } = payload;

    const sandbox = Object.create(null);
    sandbox.Math = Math;
    sandbox.Number = Number;
    sandbox.String = String;
    sandbox.Boolean = Boolean;
    sandbox.Array = Array;
    sandbox.Object = Object;
    sandbox.Map = Map;
    sandbox.Set = Set;
    sandbox.JSON = JSON;
    sandbox.parseInt = parseInt;
    sandbox.parseFloat = parseFloat;
    sandbox.isNaN = isNaN;
    sandbox.isFinite = isFinite;
    sandbox.console = Object.freeze({ log() {}, warn() {}, error() {} });

    const context = vm.createContext(sandbox, {
      codeGeneration: { strings: false, wasm: false },
    });

    const script = new vm.Script(
      '"use strict";\\n' + code + '\\n;typeof ' + functionName + ' === "function" ? ' + functionName + ' : null;',
      { filename: 'submission.js' }
    );
    const fn = script.runInContext(context, { timeout: 1000 });

    if (typeof fn !== 'function') {
      process.stdout.write(JSON.stringify({
        status: 'Runtime Error',
        errorMessage: 'Function "' + functionName + '" was not found. Keep the starter function signature.',
        passedCount: 0,
        totalCount: testCases.length,
        executionTimeMs: Date.now() - startAll,
        results: [],
      }));
      return;
    }

    const results = [];
    let passedCount = 0;

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const t0 = Date.now();
      try {
        const args = JSON.parse(tc.input);
        const argList = Array.isArray(args) ? args : [args];
        // Deep-clone inputs via JSON so user code cannot mutate across runs
        sandbox.__args = JSON.parse(JSON.stringify(argList));
        sandbox.__fn = fn;
        const callScript = new vm.Script('__fn.apply(null, __args)');
        const actual = callScript.runInContext(context, { timeout: 1000 });
        const actualStr = JSON.stringify(actual);
        const expectedNormalized = JSON.stringify(JSON.parse(tc.expectedOutput));
        const passed = actualStr === expectedNormalized;
        if (passed) passedCount++;
        results.push({
          index: i + 1,
          isHidden: Boolean(tc.isHidden),
          input: tc.isHidden ? 'Hidden' : tc.input,
          expectedOutput: tc.isHidden ? 'Hidden' : expectedNormalized,
          actualOutput: tc.isHidden ? (passed ? 'Passed' : 'Mismatch') : (actualStr === undefined ? 'undefined' : actualStr),
          passed,
          timeMs: Date.now() - t0,
        });
      } catch (err) {
        results.push({
          index: i + 1,
          isHidden: Boolean(tc.isHidden),
          input: tc.isHidden ? 'Hidden' : tc.input,
          expectedOutput: tc.isHidden ? 'Hidden' : tc.expectedOutput,
          actualOutput: '',
          passed: false,
          error: String(err && err.message ? err.message : err),
          timeMs: Date.now() - t0,
        });
      }
    }

    const allPassed = passedCount === testCases.length && testCases.length > 0;
    const hasTimeout = results.some((r) => r.error && /timed out/i.test(r.error));
    const hasError = results.some((r) => Boolean(r.error));

    process.stdout.write(JSON.stringify({
      status: hasTimeout ? 'Time Limit Exceeded' : hasError && !allPassed ? 'Runtime Error' : allPassed ? 'Accepted' : 'Wrong Answer',
      errorMessage: hasError ? (results.find((r) => r.error)?.error || '') : '',
      passedCount,
      totalCount: testCases.length,
      executionTimeMs: Date.now() - startAll,
      results,
    }));
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    process.stdout.write(JSON.stringify({
      status: /timed out/i.test(msg) ? 'Time Limit Exceeded' : 'Runtime Error',
      errorMessage: msg,
      passedCount: 0,
      totalCount: 0,
      executionTimeMs: Date.now() - startAll,
      results: [],
    }));
  }
});
`;

/**
 * Executes JavaScript code in an isolated child process with stripped VM context
 * and strict wall-clock kill timeout (never executed directly in the main server event loop).
 */
function executeJavaScriptSandboxed({ code, functionName, testCases, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    // Pass minimal empty env so student subprocess cannot read secrets or MONGODB_URI
    const child = spawn(process.execPath, ['-e', WORKER_SCRIPT], {
      env: {},
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore kill errors
      }
      finish({
        status: 'Time Limit Exceeded',
        errorMessage: `Execution exceeded ${timeoutMs}ms limit.`,
        passedCount: 0,
        totalCount: testCases.length,
        executionTimeMs: Date.now() - startTime,
        results: [],
      });
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > MAX_OUTPUT_BYTES) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
        finish({
          status: 'Runtime Error',
          errorMessage: 'Output limit exceeded.',
          passedCount: 0,
          totalCount: testCases.length,
          executionTimeMs: Date.now() - startTime,
          results: [],
        });
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      finish({
        status: 'Runtime Error',
        errorMessage: `Sandbox error: ${err.message}`,
        passedCount: 0,
        totalCount: testCases.length,
        executionTimeMs: Date.now() - startTime,
        results: [],
      });
    });

    child.on('close', () => {
      if (!stdout.trim()) {
        return finish({
          status: 'Runtime Error',
          errorMessage: stderr.trim() || 'Execution terminated unexpectedly.',
          passedCount: 0,
          totalCount: testCases.length,
          executionTimeMs: Date.now() - startTime,
          results: [],
        });
      }
      try {
        const parsed = JSON.parse(stdout);
        finish(parsed);
      } catch {
        finish({
          status: 'Runtime Error',
          errorMessage: 'Invalid sandbox output.',
          passedCount: 0,
          totalCount: testCases.length,
          executionTimeMs: Date.now() - startTime,
          results: [],
        });
      }
    });

    try {
      child.stdin.write(JSON.stringify({ code, functionName, testCases }));
      child.stdin.end();
    } catch {
      // ignore closed pipe
    }
  });
}

/**
 * Evaluates a coding submission against test cases.
 * JavaScript runs in the isolated local subprocess sandbox.
 * Python/C++/Java are routed to an external sandbox service if CODE_EXECUTION_URL is configured.
 */
async function evaluateCodingSubmission({ language = 'javascript', code, functionName, testCases }) {
  if (language === 'javascript') {
    return executeJavaScriptSandboxed({ code, functionName, testCases });
  }

  if (env.codeExecutionUrl) {
    try {
      const response = await fetch(env.codeExecutionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code, functionName, testCases }),
      });
      if (!response.ok) {
        return {
          status: 'Runtime Error',
          errorMessage: `External execution service returned HTTP ${response.status}.`,
          passedCount: 0,
          totalCount: testCases.length,
          executionTimeMs: 0,
          results: [],
        };
      }
      return await response.json();
    } catch (err) {
      return {
        status: 'Runtime Error',
        errorMessage: `Failed to reach external execution service: ${err.message}`,
        passedCount: 0,
        totalCount: testCases.length,
        executionTimeMs: 0,
        results: [],
      };
    }
  }

  return {
    status: 'External Sandbox Required',
    errorMessage: `${language.toUpperCase()} execution requires an external isolated sandbox service (set CODE_EXECUTION_URL in server/.env). Switch to JavaScript to run and grade immediately in the built-in isolated sandbox.`,
    passedCount: 0,
    totalCount: testCases.length,
    executionTimeMs: 0,
    results: [],
  };
}

module.exports = { evaluateCodingSubmission, executeJavaScriptSandboxed };
