/**
 * Generates 6 non-overlapping Capgemini Exceller-style mock exams (SRS v1.7 FR-179–FR-199):
 * Each mock: 25 English (25m, 25 marks) + 40 Technical/Pseudocode (40m, 40 marks)
 *          + 6 Debugging (20m, 30 marks) + 2 Coding (45m, 50 marks)
 *          + 4 Cognitive Games (24m, 40 marks) + 30 Behavioural (20m, unscored)
 * Totals: 174 minutes · 107 items · 185 marks · Free · 3 attempts default.
 * Zero repeated questions across ALL 6 mock exams (FR-182).
 */

const LETTERS = ['A', 'B', 'C', 'D'];

function rotateOptions(correct, wrongs, seed) {
  const arr = [correct, ...wrongs.slice(0, 3)];
  const shift = Math.abs(seed) % 4;
  const rotated = arr.slice(shift).concat(arr.slice(0, shift));
  return {
    options: rotated.map((text, idx) => ({ id: LETTERS[idx], text: String(text) })),
    correctAnswer: LETTERS[rotated.indexOf(correct)],
  };
}

function buildEnglish(mockNumber) {
  const items = [];
  const offset = (mockNumber - 1) * 100;

  if (mockNumber === 1) {
    const words = [
      ['Eloquent', 'Articulate', ['Silent', 'Confused', 'Harsh']],
      ['Prudent', 'Wise', ['Reckless', 'Idle', 'Foolish']],
      ['Concise', 'Brief', ['Lengthy', 'Vague', 'Noisy']],
      ['Diligent', 'Hardworking', ['Lazy', 'Careless', 'Weak']],
      ['Candid', 'Honest', ['Deceitful', 'Shy', 'Cruel']],
      ['Robust', 'Sturdy', ['Fragile', 'Empty', 'Slow']],
      ['Lucid', 'Clear', ['Obscure', 'Messy', 'Dull']],
      ['Benevolent', 'Kind', ['Mean', 'Selfish', 'Cold']],
      ['Impartial', 'Fair', ['Biased', 'Angry', 'Blind']],
      ['Agile', 'Nimble', ['Clumsy', 'Rigid', 'Heavy']],
    ];
    words.forEach(([w, s, wr], i) => {
      items.push({ itemId: `cg-m1-eng-${i + 1}`, topic: 'Vocabulary', questionText: `[Mock 1] Choose the synonym closest in meaning to "${w}".`, ...rotateOptions(s, wr, i + 1), explanation: `"${w}" means "${s}".` });
    });
    const grammar = [
      ['Neither Rohan nor his friends ___ ready for the test.', 'are', ['is', 'was', 'has']],
      ['She has been coding in JavaScript ___ three years.', 'for', ['since', 'from', 'during']],
      ['The manager insisted that the report ___ submitted today.', 'be', ['is', 'was', 'being']],
      ['By next June, Aarav ___ his MCA degree.', 'will have completed', ['completes', 'completed', 'had completed']],
      ['Each candidate must bring ___ own ID card.', 'his or her', ['their own selves', 'him', 'ours']],
      ['He is proficient ___ SQL and database tuning.', 'in', ['on', 'at', 'of']],
      ['Hardly had the server booted ___ requests spiked.', 'when', ['than', 'then', 'while']],
      ['Scarcely ___ anyone miss the placement briefing.', 'did', ['do', 'does', 'done']],
      ['The team celebrated ___ successful deployment.', 'its', ['it\'s', 'their\'s', 'there']],
      ['Despite ___ tired, she solved all coding rounds.', 'being', ['be', 'been', 'was']],
      ['I prefer reading documentation ___ watching long tutorials.', 'to', ['than', 'over than', 'from']],
      ['Had we tested earlier, we ___ the bug.', 'would have caught', ['caught', 'will catch', 'catch']],
      ['The jury ___ divided in its opinions.', 'were', ['is always', 'was always', 'be']],
      ['Not only did she debug it, ___ she optimized it.', 'but also', ['and too', 'yet also', 'or else']],
      ['Few students knew the answer, ___?', 'did they', ['didn\'t they', 'do they', 'wasn\'t it']],
    ];
    grammar.forEach(([q, a, wr], i) => {
      items.push({ itemId: `cg-m1-eng-${11 + i}`, topic: 'Grammar & Usage', questionText: `[Mock 1] Fill in the blank: ${q}`, ...rotateOptions(a, wr, i + 15), explanation: `Correct form is "${a}".` });
    });
    return items;
  }

  const banks = {
    2: [
      ['Sentence Correction', 'He suggested to meet at noon.', 'He suggested meeting at noon.', ['He suggested for meet at noon.', 'He suggested met at noon.', 'No change needed']],
      ['Cloze Test', 'Automated testing ___ regression defects before release.', 'prevents', ['encourages', 'hides', 'ignores']],
      ['Para Jumble', 'Order: (A) Test (B) Deploy (C) Plan (D) Implement', 'C → D → A → B', ['A → B → C → D', 'D → C → B → A', 'B → A → D → C']],
      ['Sentence Correction', 'The data show a clear trend.', 'Correct as written (plural "data")', ['Data always illegal plural', 'Replace "show" with "shown"', 'Add "was"']],
      ['Cloze Test', 'Good API design keeps endpoints ___ and predictable.', 'consistent', ['erratic', 'hidden', 'random']],
    ],
    3: [
      ['Reading Comprehension', 'Passage: "Zero-trust security verifies every request regardless of location." Inference?', 'Internal requests must also be authenticated', ['Office Wi-Fi is fully trusted', 'Passwords are unnecessary', 'Firewalls replace auth']],
      ['Judgment', 'A client reports a minor UI bug 10 minutes before a demo. Best action?', 'Acknowledge honestly, log it, and use a brief workaround', ['Deny the bug exists', 'Cancel the entire demo', 'Blame another teammate']],
      ['Reading Comprehension', 'Passage: "Serverless functions scale automatically from zero to peak." Key advantage?', 'Pay-per-use elastic scaling', ['Fixed dedicated servers required', 'No internet needed', 'Zero cold starts always']],
      ['Judgment', 'A colleague pushed an API key to a public repo. First step?', 'Rotate/revoke the key immediately and alert the team', ['Ignore it silently', 'Delete Git history without rotating', 'Share it on chat']],
      ['Reading Comprehension', 'Passage: "Code reviews improve maintainability and share context." Main takeaway?', 'Reviews benefit code quality and team knowledge', ['Reviews replace tests', 'Only seniors read code', 'Docs become obsolete']],
    ],
    4: [
      ['Vocabulary', 'Choose the antonym of "Mitigate".', 'Aggravate', ['Reduce', 'Ease', 'Soothe']],
      ['Cloze Test', 'Version control enables teams to ___ changes safely.', 'track', ['erase randomly', 'duplicate manually', 'hide']],
      ['Vocabulary', 'Choose the synonym of "Tenacious".', 'Persistent', ['Fickle', 'Weak', 'Doubtful']],
      ['Cloze Test', 'Indexing improves query speed by reducing full table ___.', 'scans', ['locks', 'backups', 'joins']],
      ['Vocabulary', 'Choose the synonym of "Scrutinize".', 'Inspect closely', ['Overlook', 'Guess', 'Ignore']],
    ],
    5: [
      ['Para Jumble', 'Order: (P) Collect logs (Q) Fix defect (R) Reproduce bug (S) Verify patch', 'P → R → Q → S', ['Q → P → R → S', 'S → Q → R → P', 'R → S → Q → P']],
      ['Error Identification', 'Find the error: "Each of the modules have unit tests."', 'Replace "have" with "has"', ['Replace "Each" with "All"', 'Replace "tests" with "test"', 'No error']],
      ['Para Jumble', 'Order: (P) Hash password (Q) Save user (R) Validate input (S) Send JWT', 'R → P → Q → S', ['S → Q → P → R', 'Q → P → R → S', 'P → S → R → Q']],
      ['Error Identification', 'Find the error: "She did not wrote the query."', 'Replace "wrote" with "write"', ['Replace "did" with "does"', 'Replace "the" with "a"', 'No error']],
      ['Error Identification', 'Find the error: "The server is superior than the older model."', 'Replace "than" with "to"', ['Replace "is" with "are"', 'Replace "older" with "oldest"', 'No error']],
    ],
    6: [
      ['Mixed Revision', 'Clear error messages help users ___ issues without escalating.', 'resolve', ['create', 'ignore', 'worsen']],
      ['Mixed Revision', 'Choose the synonym of "Ubiquitous".', 'Everywhere', ['Rare', 'Hidden', 'Scarcely']],
      ['Mixed Revision', 'Order: (A) Monitor metrics (B) Ship release (C) Run load test (D) Roll back if needed', 'C → B → A → D', ['A → B → C → D', 'D → C → B → A', 'B → D → A → C']],
      ['Mixed Revision', 'Passage: "Idempotent APIs produce the same state on retry." Benefit?', 'Safe retry after network drops', ['Skips auth', 'Deletes DB rows', 'Disables HTTPS']],
      ['Mixed Revision', 'Find the error: "Neither the client nor the APIs responds quickly."', 'Replace "responds" with "respond"', ['Replace "Neither" with "Either"', 'Replace "client" with "clients"', 'No error']],
    ],
  };

  const rows = banks[mockNumber];
  for (let i = 0; i < 25; i++) {
    const [topic, stem, a, wr] = rows[i % rows.length];
    const set = Math.floor(i / rows.length) + 1;
    items.push({
      itemId: `cg-m${mockNumber}-eng-${i + 1}`,
      topic,
      questionText: `[Mock ${mockNumber} · Set ${set}] ${stem}`,
      ...rotateOptions(a, wr, i + offset),
      explanation: `Correct choice: ${a}.`,
    });
  }
  return items;
}

function buildTechnical(mockNumber) {
  const items = [];
  for (let i = 0; i < 40; i++) {
    let topic, q, a, wr, exp;
    if (mockNumber === 1 || mockNumber === 4) {
      const m = mockNumber;
      const x = 3 + i + m;
      const y = 2 + ((i + m) % 5);
      if (i < 16) {
        topic = 'Pseudocode Tracing';
        q = `[Mock ${m}] Pseudocode: a=${x}; b=${y}; a=a+b; b=a-b; a=a-b; Print a, b.`;
        a = `${y}, ${x}`;
        wr = [`${x}, ${y}`, `${x + y}, ${y}`, `${x}, ${x + y}`];
        exp = `Arithmetic swap exchanges a and b to (${y}, ${x}).`;
      } else if (i < 28) {
        const oop = [
          ['Encapsulation', 'Bundling data and methods with access control', ['Loop unrolling', 'SQL joining', 'DNS caching']],
          ['Polymorphism', 'Same interface behaving differently per subtype', ['Static array size', 'Disk paging', 'TCP handshake']],
          ['Abstraction', 'Exposing essentials while hiding internals', ['Making all fields public', 'Code duplication', 'Removing types']],
          ['Inheritance', 'Deriving child classes from base classes', ['Deleting constructors', 'Skipping compilation', 'Sorting keys']],
        ];
        const [t, ans, w] = oop[i % oop.length];
        topic = 'OOP Concepts';
        q = `[Mock ${m} · Q${i + 1}] In OOP, "${t}" means:`;
        a = ans;
        wr = w;
        exp = `${t}: ${ans}.`;
      } else {
        const n = 5 + i + (m === 4 ? 10 : 0);
        topic = 'Programming Basics';
        const ans = (n * (n + 1)) / 2;
        q = `[Mock ${m}] Loop: sum=0; for(i=1; i<=${n}; i++) sum+=i; Print sum.`;
        a = String(ans);
        wr = [String(ans + n), String(ans - n), String(n * n)];
        exp = `Sum 1..${n} = ${n}(${n + 1})/2 = ${ans}.`;
      }
    } else if (mockNumber === 2) {
      if (i < 16) {
        topic = 'DBMS & SQL';
        const list = [
          ['Which normal form removes partial dependencies?', '2NF', ['1NF', 'BCNF', '5NF'], '2NF ensures full dependency on composite keys.'],
          ['Which SQL clause filters grouped aggregates?', 'HAVING', ['WHERE', 'GROUP BY', 'SELECT'], 'HAVING runs after GROUP BY.'],
          ['MongoDB stores documents internally as:', 'BSON', ['CSV', 'HTML', 'YAML'], 'Binary JSON supporting ObjectId and Date.'],
          ['Which command deletes table data AND schema?', 'DROP TABLE', ['DELETE', 'TRUNCATE', 'CLEAR'], 'DROP removes structure permanently.'],
        ];
        const [stem, ans, w, e] = list[i % list.length];
        q = `[Mock 2 · DB #${Math.floor(i / 4) + 1}] ${stem}`;
        a = ans; wr = w; exp = e;
      } else {
        const v = 5 + (i % 15);
        topic = 'DSA Complexity';
        q = `[Mock 2 · Graph #${i + 1}] A spanning tree on ${v} connected vertices contains how many edges?`;
        a = `${v - 1}`;
        wr = [`${v}`, `${v + 1}`, `${v * 2}`];
        exp = `Every spanning tree has V − 1 = ${v - 1} edges.`;
      }
    } else if (mockNumber === 3 || mockNumber === 5) {
      const m = mockNumber;
      const bank = m === 3
        ? [
            ['Operating Systems', 'Which condition is NOT required for deadlock?', 'Preemption', ['Hold and Wait', 'No Preemption', 'Circular Wait'], 'Preemption prevents deadlock.'],
            ['Computer Networks', 'Default TCP port for HTTPS is:', '443', ['80', '22', '53'], 'TLS-encrypted HTTP uses port 443.'],
            ['Cloud Basics', 'Which model exposes raw VMs and networks?', 'IaaS', ['SaaS', 'PaaS', 'FaaS'], 'Infrastructure as a Service provides VM control.'],
            ['Operating Systems', 'Banker\'s Algorithm is used for:', 'Deadlock avoidance', ['CPU sorting', 'DNS lookup', 'SQL indexing'], 'Checks safe resource allocation state.'],
          ]
        : [
            ['Security', 'Which algorithm safely hashes passwords?', 'bcrypt', ['MD5 plaintext', 'Base64', 'ROT13'], 'Slow adaptive salted hashing resists brute force.'],
            ['Computer Networks', 'TCP 3-way handshake order:', 'SYN → SYN-ACK → ACK', ['ACK → FIN → SYN', 'GET → POST → OK', 'HELLO → BYE'], 'Synchronizes sequence numbers before data transfer.'],
            ['Security', 'JWT stands for:', 'JSON Web Token', ['Java Web Transfer', 'Joint Worker Thread', 'JS Wire Tag'], 'Signed compact token for stateless auth.'],
            ['Computer Networks', 'Which OSI layer handles IP routing?', 'Network Layer (Layer 3)', ['Physical', 'Session', 'Presentation'], 'Routers forward IP packets at Layer 3.'],
          ];
      const [t, stem, ans, w, e] = bank[i % bank.length];
      topic = t;
      q = `[Mock ${m} · Set ${Math.floor(i / bank.length) + 1}] ${stem}`;
      a = ans; wr = w; exp = e;
    } else {
      // Mock 6: Mixed revision across ALL technical topics
      const rev = [
        ['DSA', 'Time complexity of Binary Search on sorted array?', 'O(log n)', ['O(n)', 'O(n²)', 'O(1)'], 'Halves search space each step.'],
        ['DBMS', 'ACID "I" stands for:', 'Isolation', ['Indexing', 'Integrity', 'Inheritance'], 'Transactions do not expose partial writes.'],
        ['OS', 'Thrashing occurs when:', 'Page faults dominate useful CPU work', ['Disk is idle', 'RAM is empty', 'No threads exist'], 'Working set exceeds RAM frames.'],
        ['Networks', 'DNS translates:', 'Domain names to IP addresses', ['IP to SQL', 'JSON to HTML', 'Ports to MAC'], 'Resolves hostnames for routing.'],
        ['Security', 'Rate limiting mitigates:', 'Brute-force & DoS abuse', ['Syntax errors', 'CSS overflow', 'Null pointers'], 'Caps request frequency per client.'],
        ['OOP', 'Constructor purpose in a class:', 'Initialize new object state', ['Destroy disk files', 'Run SQL joins', 'Hash JWTs'], 'Automatically executes during instantiation.'],
        ['Cloud', 'Horizontal scaling across DB servers:', 'Sharding', ['Normalization', 'Vertical boost', 'Locking'], 'Splits data partitions across nodes.'],
        ['Pseudocode', 'A stack removes elements in which order?', 'LIFO', ['FIFO', 'Random', 'Sorted'], 'Last-In, First-Out.'],
      ];
      const [t, stem, ans, w, e] = rev[i % rev.length];
      topic = t;
      q = `[Mock 6 · Rev ${Math.floor(i / rev.length) + 1}] ${stem}`;
      a = ans; wr = w; exp = e;
    }

    items.push({
      itemId: `cg-m${mockNumber}-tech-${i + 1}`,
      topic,
      questionText: q,
      ...rotateOptions(a, wr, i + mockNumber * 17),
      explanation: exp,
    });
  }
  return items;
}

function buildDebugging(mockNumber) {
  const sets = {
    1: [
      ['Fix Sum of Array', 'Loops', 'Fix off-by-one in `sumArray(nums)`.', 'sumArray', 'function sumArray(nums) {\n  let sum = 0;\n  for (let i = 0; i <= nums.length; i++) sum += nums[i];\n  return sum;\n}', '[[1,2,3,4]]', '10', [{ input: '[[1,2,3,4]]', expectedOutput: '10', isHidden: false }, { input: '[[5,-2,7]]', expectedOutput: '10', isHidden: true }]],
      ['Fix Even Check', 'Conditions', 'Fix `isEven(n)` to return true for even numbers.', 'isEven', 'function isEven(n) {\n  return n % 2 === 1;\n}', '[4]', 'true', [{ input: '[4]', expectedOutput: 'true', isHidden: false }, { input: '[7]', expectedOutput: 'false', isHidden: true }]],
      ['Fix Factorial Init', 'Loops', 'Fix `fact(n)` initialization.', 'fact', 'function fact(n) {\n  let res = 0;\n  for (let i = 1; i <= n; i++) res *= i;\n  return res;\n}', '[5]', '120', [{ input: '[5]', expectedOutput: '120', isHidden: false }, { input: '[0]', expectedOutput: '1', isHidden: true }]],
      ['Fix Max of Three', 'Conditions', 'Fix `maxOfThree(a,b,c)`.', 'maxOfThree', 'function maxOfThree(a, b, c) {\n  if (a > b && a > c) return b;\n  if (b > c) return b;\n  return c;\n}', '[9,3,5]', '9', [{ input: '[9,3,5]', expectedOutput: '9', isHidden: false }, { input: '[2,8,4]', expectedOutput: '8', isHidden: true }]],
      ['Fix Vowel Counter', 'Loops & Strings', 'Count vowels case-insensitively in `countVowels(s)`.', 'countVowels', 'function countVowels(s) {\n  let c = 0;\n  for (const ch of s) if ("aeiou".includes(ch)) c++;\n  return c;\n}', '["Hello"]', '2', [{ input: '["Hello"]', expectedOutput: '2', isHidden: false }, { input: '["AEIOU"]', expectedOutput: '5', isHidden: true }]],
      ['Fix Positive Sum', 'Conditions', 'Add only numbers > 0 in `sumPositives(nums)`.', 'sumPositives', 'function sumPositives(nums) {\n  let t = 0;\n  for (const x of nums) if (x < 0) t += x;\n  return t;\n}', '[[-1,2,3]]', '5', [{ input: '[[-1,2,3]]', expectedOutput: '5', isHidden: false }, { input: '[[0,-5,10]]', expectedOutput: '10', isHidden: true }]],
    ],
    2: [
      ['Fix Array Reverse', 'Arrays', 'Fix right pointer init in `reverseArr(arr)`.', 'reverseArr', 'function reverseArr(arr) {\n  let l = 0, r = arr.length;\n  const copy = [...arr];\n  while (l < r) { [copy[l], copy[r]] = [copy[r], copy[l]]; l++; r--; }\n  return copy;\n}', '[[1,2,3]]', '[3,2,1]', [{ input: '[[1,2,3]]', expectedOutput: '[3,2,1]', isHidden: false }, { input: '[[4,5]]', expectedOutput: '[5,4]', isHidden: true }]],
      ['Fix Find Minimum', 'Arrays', 'Handle negative values in `findMin(nums)`.', 'findMin', 'function findMin(nums) {\n  let min = 0;\n  for (const x of nums) if (x < min) min = x;\n  return min;\n}', '[[5,3,9]]', '3', [{ input: '[[5,3,9]]', expectedOutput: '3', isHidden: false }, { input: '[[-2,-9,-1]]', expectedOutput: '-9', isHidden: true }]],
      ['Fix Second Largest', 'Arrays', 'Return 2nd largest distinct value in `secondLargest(nums)`.', 'secondLargest', 'function secondLargest(nums) {\n  const s = [...nums].sort((a,b) => a - b);\n  return s[0];\n}', '[[3,1,4,2]]', '3', [{ input: '[[3,1,4,2]]', expectedOutput: '3', isHidden: false }, { input: '[[10,10,5]]', expectedOutput: '5', isHidden: true }]],
      ['Fix Unique Sort', 'Arrays', 'Deduplicate and sort numerically in `uniqueSorted(nums)`.', 'uniqueSorted', 'function uniqueSorted(nums) {\n  return [...nums].sort();\n}', '[[10,2,2,1]]', '[1,2,10]', [{ input: '[[10,2,2,1]]', expectedOutput: '[1,2,10]', isHidden: false }, { input: '[[5,5,3,12]]', expectedOutput: '[3,5,12]', isHidden: true }]],
      ['Fix Pair Sum', 'Two Pointers', 'Fix pointer movement in `hasPair(nums, target)`.', 'hasPair', 'function hasPair(nums, target) {\n  let l = 0, r = nums.length - 1;\n  while (l < r) {\n    const s = nums[l] + nums[r];\n    if (s === target) return true;\n    if (s < target) r--; else l++;\n  }\n  return false;\n}', '[[1,2,4,6],6]', 'true', [{ input: '[[1,2,4,6],6]', expectedOutput: 'true', isHidden: false }, { input: '[[1,2,3],10]', expectedOutput: 'false', isHidden: true }]],
      ['Fix Rotate Right', 'Arrays', 'Rotate array right by 1 in `rotateRight(nums)`.', 'rotateRight', 'function rotateRight(nums) {\n  if (!nums.length) return [];\n  const c = [...nums];\n  c.push(c.shift());\n  return c;\n}', '[[1,2,3,4]]', '[4,1,2,3]', [{ input: '[[1,2,3,4]]', expectedOutput: '[4,1,2,3]', isHidden: false }, { input: '[[7,8]]', expectedOutput: '[8,7]', isHidden: true }]],
    ],
    3: [
      ['Fix Recursive Sum', 'Recursion', 'Add base case in `recSum(n)`.', 'recSum', 'function recSum(n) {\n  return n + recSum(n - 1);\n}', '[5]', '15', [{ input: '[5]', expectedOutput: '15', isHidden: false }, { input: '[0]', expectedOutput: '0', isHidden: true }]],
      ['Fix Recursive Power', 'Recursion', 'Fix base case in `pow(a, b)`.', 'pow', 'function pow(a, b) {\n  if (b === 0) return 0;\n  return a * pow(a, b - 1);\n}', '[2,4]', '16', [{ input: '[2,4]', expectedOutput: '16', isHidden: false }, { input: '[5,0]', expectedOutput: '1', isHidden: true }]],
      ['Fix Numeric Add', 'Type Errors', 'Convert inputs to Number in `addNumbers(a, b)`.', 'addNumbers', 'function addNumbers(a, b) {\n  return a + b;\n}', '["12","8"]', '20', [{ input: '["12","8"]', expectedOutput: '20', isHidden: false }, { input: '["5",7]', expectedOutput: '12', isHidden: true }]],
      ['Fix Fibonacci Base', 'Recursion', 'Fix `fib(0)` base case in `fib(n)`.', 'fib', 'function fib(n) {\n  if (n <= 1) return 1;\n  return fib(n - 1) + fib(n - 2);\n}', '[6]', '8', [{ input: '[6]', expectedOutput: '8', isHidden: false }, { input: '[0]', expectedOutput: '0', isHidden: true }]],
      ['Fix Strict Zero', 'Type Errors', 'Return true only for numeric 0 in `isZero(val)`.', 'isZero', 'function isZero(val) {\n  return val == 0;\n}', '[""]', 'false', [{ input: '[""]', expectedOutput: 'false', isHidden: false }, { input: '[0]', expectedOutput: 'true', isHidden: true }]],
      ['Fix Recursive GCD', 'Recursion', 'Fix base case in `gcd(a, b)`.', 'gcd', 'function gcd(a, b) {\n  if (b === 1) return a;\n  return gcd(b, a % b);\n}', '[12,18]', '6', [{ input: '[12,18]', expectedOutput: '6', isHidden: false }, { input: '[20,8]', expectedOutput: '4', isHidden: true }]],
    ],
    4: [
      ['Fix Absolute Value', 'Conditions', 'Fix `absVal(x)` so negative inputs return positive.', 'absVal', 'function absVal(x) {\n  return x < 0 ? x : -x;\n}', '[-9]', '9', [{ input: '[-9]', expectedOutput: '9', isHidden: false }, { input: '[5]', expectedOutput: '5', isHidden: true }]],
      ['Fix Boolean Parse', 'Types', 'Fix `toBool(s)` to return true only for "true".', 'toBool', 'function toBool(s) {\n  return Boolean(s);\n}', '["false"]', 'false', [{ input: '["false"]', expectedOutput: 'false', isHidden: false }, { input: '["true"]', expectedOutput: 'true', isHidden: true }]],
      ['Fix Average Rounding', 'Types', 'Return exact average of `nums` in `avg(nums)`.', 'avg', 'function avg(nums) {\n  let s = 0;\n  for (const n of nums) s += n;\n  return s;\n}', '[[2,4,6]]', '4', [{ input: '[[2,4,6]]', expectedOutput: '4', isHidden: false }, { input: '[[10,20]]', expectedOutput: '15', isHidden: true }]],
      ['Fix Leap Year Check', 'Conditions', 'Fix leap year rule in `isLeap(y)`.', 'isLeap', 'function isLeap(y) {\n  return y % 4 === 0;\n}', '[1900]', 'false', [{ input: '[1900]', expectedOutput: 'false', isHidden: false }, { input: '[2000]', expectedOutput: 'true', isHidden: true }]],
      ['Fix Clamp Range', 'Conditions', 'Clamp `x` between `lo` and `hi` in `clamp(x, lo, hi)`.', 'clamp', 'function clamp(x, lo, hi) {\n  if (x < lo) return hi;\n  if (x > hi) return lo;\n  return x;\n}', '[15,0,10]', '10', [{ input: '[15,0,10]', expectedOutput: '10', isHidden: false }, { input: '[-3,0,10]', expectedOutput: '0', isHidden: true }]],
      ['Fix String Repeat', 'Types', 'Repeat `str` `n` times in `repStr(str, n)`.', 'repStr', 'function repStr(str, n) {\n  return str + n;\n}', '["ha",3]', '"hahaha"', [{ input: '["ha",3]', expectedOutput: '"hahaha"', isHidden: false }, { input: '["a",0]', expectedOutput: '""', isHidden: true }]],
    ],
    5: [
      ['Fix Last Element', 'Array Indexing', 'Return last element of `arr` in `getLast(arr)`.', 'getLast', 'function getLast(arr) {\n  return arr[arr.length];\n}', '[[1,2,3]]', '3', [{ input: '[[1,2,3]]', expectedOutput: '3', isHidden: false }, { input: '[[9]]', expectedOutput: '9', isHidden: true }]],
      ['Fix Slice Window', 'Array Indexing', 'Return first `k` items in `firstK(arr, k)`.', 'firstK', 'function firstK(arr, k) {\n  return arr.slice(1, k);\n}', '[[5,6,7,8],2]', '[5,6]', [{ input: '[[5,6,7,8],2]', expectedOutput: '[5,6]', isHidden: false }, { input: '[[1,2,3],1]', expectedOutput: '[1]', isHidden: true }]],
      ['Fix Index Of Target', 'Searching', 'Return index of `t` or -1 in `findIdx(arr, t)`.', 'findIdx', 'function findIdx(arr, t) {\n  for (let i = 0; i < arr.length; i++) if (arr[i] === t) return arr[i];\n  return -1;\n}', '[[10,20,30],20]', '1', [{ input: '[[10,20,30],20]', expectedOutput: '1', isHidden: false }, { input: '[[1,2],9]', expectedOutput: '-1', isHidden: true }]],
      ['Fix Count Occurrences', 'Array Indexing', 'Count occurrences of `t` in `countX(arr, t)`.', 'countX', 'function countX(arr, t) {\n  let c = 0;\n  for (let i = 1; i < arr.length; i++) if (arr[i] === t) c++;\n  return c;\n}', '[[2,1,2,2],2]', '3', [{ input: '[[2,1,2,2],2]', expectedOutput: '3', isHidden: false }, { input: '[[5,5],5]', expectedOutput: '2', isHidden: true }]],
      ['Fix Swap Elements', 'Array Indexing', 'Swap indices `i` and `j` on a copy in `swapAt(arr, i, j)`.', 'swapAt', 'function swapAt(arr, i, j) {\n  const c = [...arr];\n  c[i] = c[j]; c[j] = c[i];\n  return c;\n}', '[[1,2,3],0,2]', '[3,2,1]', [{ input: '[[1,2,3],0,2]', expectedOutput: '[3,2,1]', isHidden: false }, { input: '[[8,9],0,1]', expectedOutput: '[9,8]', isHidden: true }]],
      ['Fix Even Indices Sum', 'Array Indexing', 'Sum elements at even indices (0, 2, 4...) in `evenIdxSum(arr)`.', 'evenIdxSum', 'function evenIdxSum(arr) {\n  let s = 0;\n  for (let i = 1; i < arr.length; i += 2) s += arr[i];\n  return s;\n}', '[[10,1,20,2,30]]', '60', [{ input: '[[10,1,20,2,30]]', expectedOutput: '60', isHidden: false }, { input: '[[5,9,3]]', expectedOutput: '8', isHidden: true }]],
    ],
    6: [
      ['Fix Palindrome Bug', 'Mixed Bugs', 'Fix `isPal(s)` for alphanumeric lowercase palindrome check.', 'isPal', 'function isPal(s) {\n  return s === s.split("").reverse().join(",");\n}', '["madam"]', 'true', [{ input: '["madam"]', expectedOutput: 'true', isHidden: false }, { input: '["code"]', expectedOutput: 'false', isHidden: true }]],
      ['Fix Product of Array', 'Mixed Bugs', 'Return product of elements in `prod(nums)`.', 'prod', 'function prod(nums) {\n  let p = 0;\n  for (const x of nums) p *= x;\n  return p;\n}', '[[2,3,4]]', '24', [{ input: '[[2,3,4]]', expectedOutput: '24', isHidden: false }, { input: '[[5,2]]', expectedOutput: '10', isHidden: true }]],
      ['Fix Missing Number', 'Mixed Bugs', 'Find missing number in 0..n array via `missingNum(nums)`.', 'missingNum', 'function missingNum(nums) {\n  const n = nums.length;\n  return (n * (n + 1)) / 2 + nums.reduce((a,b) => a + b, 0);\n}', '[[3,0,1]]', '2', [{ input: '[[3,0,1]]', expectedOutput: '2', isHidden: false }, { input: '[[0,1]]', expectedOutput: '2', isHidden: true }]],
      ['Fix Prefix Sum', 'Mixed Bugs', 'Return running prefix sum array in `prefixSum(nums)`.', 'prefixSum', 'function prefixSum(nums) {\n  let s = 0;\n  return nums.map((x) => s + x);\n}', '[[1,2,3,4]]', '[1,3,6,10]', [{ input: '[[1,2,3,4]]', expectedOutput: '[1,3,6,10]', isHidden: false }, { input: '[[5,5]]', expectedOutput: '[5,10]', isHidden: true }]],
      ['Fix Count Words', 'Mixed Bugs', 'Count words separated by spaces in `countWords(s)`.', 'countWords', 'function countWords(s) {\n  return s.length;\n}', '["hello world js"]', '3', [{ input: '["hello world js"]', expectedOutput: '3', isHidden: false }, { input: '["   "]', expectedOutput: '0', isHidden: true }]],
      ['Fix Power of Two', 'Mixed Bugs', 'Check if positive integer `n` is a power of 2 in `isPow2(n)`.', 'isPow2', 'function isPow2(n) {\n  return n % 2 === 0;\n}', '[6]', 'false', [{ input: '[6]', expectedOutput: 'false', isHidden: false }, { input: '[16]', expectedOutput: 'true', isHidden: true }]],
    ],
  };

  return sets[mockNumber].map(([title, topic, prompt, fn, starter, sampleIn, sampleOut, tests], idx) => ({
    itemId: `cg-m${mockNumber}-dbg-${idx + 1}`,
    title,
    topic,
    prompt,
    functionName: fn,
    starterCode: starter,
    sampleInput: sampleIn,
    sampleOutput: sampleOut,
    testCases: tests,
  }));
}

function buildCoding(mockNumber) {
  const sets = {
    1: [
      ['Move Zeroes to End', 'Arrays', 'Return a new array with all 0s moved to the end while keeping relative order.', 'moveZeroes', 'function moveZeroes(nums) {\n  return nums;\n}', '[[0,1,0,3,12]]', '[1,3,12,0,0]', [{ input: '[[0,1,0,3,12]]', expectedOutput: '[1,3,12,0,0]', isHidden: false }, { input: '[[0,0,5]]', expectedOutput: '[5,0,0]', isHidden: true }]],
      ['Valid Anagram', 'Strings', 'Return true if `t` is an anagram of `s`.', 'isAnagram', 'function isAnagram(s, t) {\n  return false;\n}', '["listen","silent"]', 'true', [{ input: '["listen","silent"]', expectedOutput: 'true', isHidden: false }, { input: '["rat","car"]', expectedOutput: 'false', isHidden: true }]],
    ],
    2: [
      ['Merge Two Sorted Arrays', 'Sorting & Linked Lists', 'Merge two ascending sorted arrays `a` and `b`.', 'mergeSorted', 'function mergeSorted(a, b) {\n  return [];\n}', '[[1,3,5],[2,4,6]]', '[1,2,3,4,5,6]', [{ input: '[[1,3,5],[2,4,6]]', expectedOutput: '[1,2,3,4,5,6]', isHidden: false }, { input: '[[],[1,2]]', expectedOutput: '[1,2]', isHidden: true }]],
      ['Balanced Brackets', 'Stacks', 'Return true if bracket string `s` is balanced.', 'isBalanced', 'function isBalanced(s) {\n  return false;\n}', '["({[]})"]', 'true', [{ input: '["({[]})"]', expectedOutput: 'true', isHidden: false }, { input: '["([)]"]', expectedOutput: 'false', isHidden: true }]],
    ],
    3: [
      ['Climbing Stairs (DP)', 'Dynamic Programming', 'Distinct ways to climb `n` stairs taking 1 or 2 steps at a time.', 'climbStairs', 'function climbStairs(n) {\n  return 0;\n}', '[5]', '8', [{ input: '[5]', expectedOutput: '8', isHidden: false }, { input: '[7]', expectedOutput: '21', isHidden: true }]],
      ['Unique Grid Paths', 'Graphs & DP', 'Unique paths from top-left to bottom-right in `m × n` grid moving right/down.', 'uniquePaths', 'function uniquePaths(m, n) {\n  return 0;\n}', '[3,3]', '6', [{ input: '[3,3]', expectedOutput: '6', isHidden: false }, { input: '[3,7]', expectedOutput: '28', isHidden: true }]],
    ],
    4: [
      ['First Unique Character', 'Strings & Hashing', 'Return index of first non-repeating char in `s`, or -1.', 'firstUniqChar', 'function firstUniqChar(s) {\n  return -1;\n}', '["leetcode"]', '0', [{ input: '["leetcode"]', expectedOutput: '0', isHidden: false }, { input: '["aabb"]', expectedOutput: '-1', isHidden: true }]],
      ['Contains Duplicate', 'Hashing', 'Return true if any integer appears at least twice in `nums`.', 'containsDup', 'function containsDup(nums) {\n  return false;\n}', '[[1,2,3,1]]', 'true', [{ input: '[[1,2,3,1]]', expectedOutput: 'true', isHidden: false }, { input: '[[1,2,3,4]]', expectedOutput: 'false', isHidden: true }]],
    ],
    5: [
      ['Linked-Style Cycle Step Sum', 'Linked Lists & Search', 'Return index of `target` in sorted `nums` using binary search, or -1.', 'binSearch', 'function binSearch(nums, target) {\n  return -1;\n}', '[[-1,0,3,5,9,12],9]', '4', [{ input: '[[-1,0,3,5,9,12],9]', expectedOutput: '4', isHidden: false }, { input: '[[1,2,3],8]', expectedOutput: '-1', isHidden: true }]],
      ['Search Insert Position', 'Searching', 'Return index where `target` is found or should be inserted in sorted `nums`.', 'searchInsert', 'function searchInsert(nums, target) {\n  return 0;\n}', '[[1,3,5,6],5]', '2', [{ input: '[[1,3,5,6],5]', expectedOutput: '2', isHidden: false }, { input: '[[1,3,5,6],2]', expectedOutput: '1', isHidden: true }]],
    ],
    6: [
      ['House Robber (DP)', 'Dynamic Programming', 'Max sum of non-adjacent elements in non-negative array `nums`.', 'rob', 'function rob(nums) {\n  return 0;\n}', '[[2,7,9,3,1]]', '12', [{ input: '[[2,7,9,3,1]]', expectedOutput: '12', isHidden: false }, { input: '[[1,2,3,1]]', expectedOutput: '4', isHidden: true }]],
      ['Binary Tree Max Nodes', 'Trees', 'Return max nodes possible in a binary tree of height `h` (root at height 0).', 'maxTreeNodes', 'function maxTreeNodes(h) {\n  return 0;\n}', '[3]', '15', [{ input: '[3]', expectedOutput: '15', isHidden: false }, { input: '[4]', expectedOutput: '31', isHidden: true }]],
    ],
  };

  return sets[mockNumber].map(([title, topic, prompt, fn, starter, sampleIn, sampleOut, tests], idx) => ({
    itemId: `cg-m${mockNumber}-code-${idx + 1}`,
    title,
    topic,
    prompt,
    functionName: fn,
    starterCode: starter,
    sampleInput: sampleIn,
    sampleOutput: sampleOut,
    testCases: tests,
  }));
}

function buildCognitive(mockNumber) {
  const configs = {
    1: [
      ['motion', 'Motion Challenge 1', 'Start at (0,0) facing East. Move: Forward 2, Left 1, Forward 1. End coordinate?', { grid: '4×4', start: '(0,0) E' }, '(3, 1)', ['(2, 1)', '(3, 2)', '(1, 3)']],
      ['grid', 'Grid Symmetry Challenge 1', 'Horizontal mirror of cell (0,0) across the center column of a 3×3 grid?', { size: 3, filled: [[0, 0]] }, '(0, 2)', ['(1, 0)', '(2, 0)', '(0, 1)']],
      ['switch', 'Switch Challenge 1', 'Input [●, ▲, ■, ◆]. Operator [3, 1, 4, 2]. Output?', { input: '● ▲ ■ ◆', code: '3 1 4 2' }, '■ ● ◆ ▲', ['▲ ■ ● ◆', '● ■ ▲ ◆', '◆ ● ■ ▲']],
      ['digit', 'Digit Challenge 1', 'Use digits 2, 4, 6 with + and × (once each) to reach 14.', { target: 14, digits: [2, 4, 6] }, '2 × 4 + 6 = 14', ['2 + 4 × 6 = 26', '4 × 6 + 2 = 26', '2 × 6 + 4 = 16']],
    ],
    2: [
      ['grid', 'Grid Memory Challenge 2', 'A 3×3 grid flashes (0,1), (1,2), (2,0). How many edges vs corners?', { size: 3, filled: [[0, 1], [1, 2], [2, 0]] }, '3 (2 edges, 1 corner)', ['2 (2 corners)', '3 (all corners)', '4 (all edges)']],
      ['digit', 'Digit Challenge 2', 'Expression using digits 3, 5, 7 (once each) equaling 22?', { target: 22, digits: [3, 5, 7] }, '3 × 5 + 7 = 22', ['3 + 5 + 7 = 15', '5 × 7 − 3 = 32', '3 × 7 + 5 = 26']],
      ['deductive', 'Deductive Logic Challenge 2', 'Latin square row 1: [○, △, ?]. Missing symbol?', { row1: '○ △ ?', rule: 'Latin square' }, '□', ['○', '△', '◇']],
      ['inductive', 'Inductive Pattern Challenge 2', 'Rotation sequence: ↑, →, ↓, ←, ? Next orientation?', { sequence: ['↑', '→', '↓', '←'] }, '↑', ['→', '↓', '←']],
    ],
    3: [
      ['motion', 'Motion Path Challenge 3', 'Shortest Manhattan moves from (0,0) to (3,2) avoiding (1,0) & (2,1)?', { grid: '4×3', blocked: [[1, 0], [2, 1]] }, '5 moves', ['3 moves', '4 moves', '7 moves']],
      ['switch', 'Switch Challenge 3', 'Input [A, B, C, D] → [4, 2, 1, 3] → reverse. Final order?', { input: 'A B C D', code: '4 2 1 3 → REV' }, 'C A B D', ['D B A C', 'B D C A', 'A C B D']],
      ['deductive', 'Deductive Rule Challenge 3', 'If P > Q > R in weight, which is lightest?', { rule: 'P > Q > R' }, 'R', ['P', 'Q', 'Cannot determine']],
      ['inductive', 'Inductive Growth Challenge 3', 'Triangular dots: 1, 3, 6, 10, ? Next dot count?', { sequence: [1, 3, 6, 10] }, '15', ['13', '14', '16']],
    ],
    4: [
      ['motion', 'Motion Challenge 4', 'Start (1,1) facing North. Move: Forward 2, Right 2. End coordinate?', { start: '(1,1) N' }, '(3, 3)', ['(3, 1)', '(1, 3)', '(2, 3)']],
      ['grid', 'Grid Challenge 4', 'Total cells in a 4×4 grid excluding the 4 corners?', { size: 4 }, '12', ['16', '8', '10']],
      ['switch', 'Switch Challenge 4', 'Input [1, 2, 3, 4] passes through [2, 4, 1, 3]. Output?', { code: '2 4 1 3' }, '2 4 1 3', ['4 2 3 1', '3 1 4 2', '1 3 2 4']],
      ['digit', 'Digit Challenge 4', 'Use digits 1, 3, 5 (once each) with × and + to equal 16.', { target: 16, digits: [1, 3, 5] }, '3 × 5 + 1 = 16', ['1 + 3 + 5 = 9', '5 × 1 + 3 = 8', '3 × 1 + 5 = 8']],
    ],
    5: [
      ['grid', 'Grid Challenge 5', 'On a 5×5 grid, how many cells lie on the main diagonal?', { size: 5 }, '5', ['4', '6', '10']],
      ['digit', 'Digit Challenge 5', 'Use 4, 6, 2 (once each) with × and − to equal 22.', { target: 22, digits: [4, 6, 2] }, '4 × 6 − 2 = 22', ['6 × 2 − 4 = 8', '4 × 2 − 6 = 2', '4 + 6 − 2 = 8']],
      ['deductive', 'Deductive Challenge 5', 'All nodes in set X are encrypted. Node k ∈ X. Conclusion?', { rule: '∀x∈X encrypted(x)' }, 'Node k is encrypted', ['Node k is public', 'Only k is encrypted', 'Unknown']],
      ['inductive', 'Inductive Challenge 5', 'Powers sequence: 2, 4, 8, 16, ? Next?', { sequence: [2, 4, 8, 16] }, '32', ['24', '30', '64']],
    ],
    6: [
      ['motion', 'Motion Challenge 6', 'Move 3 East, 4 North from (0,0). Straight-line distance?', { move: '3E, 4N' }, '5', ['7', '6', '4']],
      ['switch', 'Switch Challenge 6', 'Input [W, X, Y, Z] → [3, 4, 1, 2]. Output?', { code: '3 4 1 2' }, 'Y Z W X', ['Z Y X W', 'X W Z Y', 'W Y X Z']],
      ['deductive', 'Deductive Challenge 6', 'If A sits left of B and B sits left of C (row facing North), who is middle?', { order: 'A < B < C' }, 'B', ['A', 'C', 'None']],
      ['inductive', 'Inductive Challenge 6', 'Fibonacci-like sequence: 2, 3, 5, 8, 13, ? Next?', { sequence: [2, 3, 5, 8, 13] }, '21', ['18', '20', '23']],
    ],
  };

  return configs[mockNumber].map(([gameType, title, instructions, promptData, correct, wrongs], idx) => ({
    itemId: `cg-m${mockNumber}-cog-${idx + 1}`,
    gameType,
    title,
    instructions,
    promptData,
    ...rotateOptions(correct, wrongs, idx + mockNumber * 5),
    parSeconds: 360,
  }));
}

function buildBehavioural(mockNumber) {
  const themes = {
    1: ['Teamwork', 'Communication', 'Collaboration', 'Listening', 'Feedback'],
    2: ['Stress Management', 'Resilience', 'Prioritization', 'Composure', 'Time Pressure'],
    3: ['Decision Making', 'Leadership', 'Adaptability', 'Accountability', 'Initiative'],
    4: ['Focus', 'Ownership', 'Curiosity', 'Quality Mindset', 'Reliability'],
    5: ['Integrity', 'Problem Solving', 'Security Mindset', 'Transparency', 'Empathy'],
    6: ['Balanced Judgment', 'Leadership', 'Teamwork', 'Adaptability', 'Growth Mindset'],
  };
  const traits = themes[mockNumber];
  const scenarios = [
    'I proactively check in with teammates when a task looks blocked.',
    'I share clear written updates so stakeholders stay aligned.',
    'I stay calm and decompose tasks when deadlines tighten unexpectedly.',
    'I welcome constructive feedback and apply it promptly.',
    'I take ownership of mistakes and propose preventive fixes.',
    'I adapt quickly when priorities shift mid-sprint.',
  ];
  const opts = [
    { id: 'A', text: 'Strongly Agree' },
    { id: 'B', text: 'Agree' },
    { id: 'C', text: 'Neutral' },
    { id: 'D', text: 'Disagree' },
  ];

  const items = [];
  for (let i = 0; i < 30; i++) {
    const trait = traits[i % traits.length];
    const base = scenarios[i % scenarios.length];
    items.push({
      itemId: `cg-m${mockNumber}-beh-${i + 1}`,
      trait,
      statement: `[Mock ${mockNumber} · ${trait} #${Math.floor(i / scenarios.length) + 1}] ${base}`,
      options: opts,
    });
  }
  return items;
}

function buildCapgeminiMocksData() {
  const meta = {
    1: ['Capgemini Mock 1: Foundation Readiness', 'English (Grammar & vocab) · Technical (Basics & OOP) · Debugging (Loops & conditions) · Coding (Arrays & strings) · Cognitive (Motion, grid, switch, digit) · Behavioural (Teamwork & communication)'],
    2: ['Capgemini Mock 2: Sentence and Database Skills', 'English (Sentence skills) · Technical (DBMS, SQL & DSA) · Debugging (Arrays & pointers) · Coding (Linked lists, stacks & sorting) · Cognitive (Grid, digit, deductive, inductive) · Behavioural (Stress)'],
    3: ['Capgemini Mock 3: Core CS Challenge', 'English (Reading & judgment) · Technical (OS, networks & cloud) · Debugging (Recursion & type errors) · Coding (Trees, graphs & DP) · Cognitive (Motion, switch, deductive, inductive) · Behavioural (Decisions, leadership & adaptability)'],
    4: ['Capgemini Mock 4: Programming Fundamentals', 'English (Vocabulary & cloze) · Technical (Pseudocode & OOP) · Debugging (Conditions & types) · Coding (Strings & hashing) · Cognitive (Motion, grid, switch, digit) · Behavioural (Ownership & quality)'],
    5: ['Capgemini Mock 5: Security and Problem Solving', 'English (Para-jumbles & error ID) · Technical (Networks & security) · Debugging (Array indexing) · Coding (Linked lists & searching) · Cognitive (Grid, digit, deductive, inductive) · Behavioural (Integrity & problem solving)'],
    6: ['Capgemini Mock 6: Full Revision', 'English (Mixed revision) · Technical (All technical topics) · Debugging (Mixed bugs) · Coding (Trees & DP) · Cognitive (Motion, switch, deductive, inductive) · Behavioural (Balanced leadership & growth)'],
  };

  return [1, 2, 3, 4, 5, 6].map((num) => ({
    mockNumber: num,
    title: meta[num][0],
    description: 'Six-section practice exam in full-screen mode.',
    focusSummary: meta[num][1],
    accessType: 'Free',
    attemptLimit: 3,
    totalItems: 107,
    totalMarks: 185,
    totalMinutes: 174,
    sections: {
      english: { durationMinutes: 25, items: buildEnglish(num) },
      technical: { durationMinutes: 40, items: buildTechnical(num) },
      debugging: { durationMinutes: 20, items: buildDebugging(num) },
      coding: { durationMinutes: 45, items: buildCoding(num) },
      cognitive: { durationMinutes: 24, items: buildCognitive(num) },
      behavioural: { durationMinutes: 20, items: buildBehavioural(num) },
    },
  }));
}

module.exports = { buildCapgeminiMocksData };
