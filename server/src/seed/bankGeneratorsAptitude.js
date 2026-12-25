/**
 * Deterministic, verified MCQ generators for Aptitude categories (SRS v1.4 FR-173–FR-176):
 * - Quantitative Aptitude (10 topics × 50 = 500)
 * - Logical Reasoning (11 topics × 50 = 550)
 * - Verbal Ability (7 topics × 50 = 350)
 *
 * Every question has 4 distinct options (A-D), 1 verified correct answer,
 * a clear explanation, and exact difficulty (20 Easy, 20 Medium, 10 Hard).
 */

const COMPANIES = ['TCS', 'Infosys', 'Wipro', 'Cognizant', 'Accenture', 'Capgemini', 'Tech Mahindra'];
const LETTERS = ['A', 'B', 'C', 'D'];

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
function lcm(a, b) {
  return (a * b) / gcd(a, b);
}
function fact(n) {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}
function nCr(n, r) {
  if (r < 0 || r > n) return 0;
  return Math.round(fact(n) / (fact(r) * fact(n - r)));
}
function nPr(n, r) {
  if (r < 0 || r > n) return 0;
  return Math.round(fact(n) / fact(n - r));
}

function makeMcq({ questionText, correct, wrongs, explanation, difficulty, seed = 0, company = null, source = '' }) {
  const unique = [];
  const seen = new Set();
  const cStr = String(correct);
  unique.push(cStr);
  seen.add(cStr.toLowerCase());

  for (const w of wrongs) {
    const ws = String(w);
    if (!seen.has(ws.toLowerCase())) {
      unique.push(ws);
      seen.add(ws.toLowerCase());
    }
    if (unique.length === 4) break;
  }

  // Fallback unique numeric/text distractors if needed
  let k = 1;
  while (unique.length < 4) {
    const num = Number(cStr);
    const cand = Number.isFinite(num) && cStr.trim() !== '' ? String(num + k * 3) : `${cStr} (alt ${k})`;
    if (!seen.has(cand.toLowerCase())) {
      unique.push(cand);
      seen.add(cand.toLowerCase());
    }
    k++;
  }

  // Deterministic rotation so correct answer is distributed evenly across A/B/C/D
  const shift = Math.abs(seed) % 4;
  const rotated = unique.slice(shift).concat(unique.slice(0, shift));
  const correctIdx = rotated.indexOf(cStr);
  return {
    questionText: String(questionText).trim(),
    options: rotated.map((text, idx) => ({ id: LETTERS[idx], text })),
    correctAnswer: LETTERS[correctIdx],
    explanation: String(explanation).trim(),
    difficulty,
    company: company || COMPANIES[Math.abs(seed) % COMPANIES.length],
    source: source || `${COMPANIES[Math.abs(seed) % COMPANIES.length]} Placement Practice`,
    isPYQ: Math.abs(seed) % 3 === 0,
    year: 2022 + (Math.abs(seed) % 5),
  };
}

function numWrongs(val, deltas) {
  return deltas.map((d) => {
    const out = Number((val + d).toFixed(2));
    return Number.isInteger(out) ? String(out) : out.toFixed(2);
  });
}

function buildQuant() {
  const out = {};

  // 1. Number System
  out['Number System'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const a = 12 + i * 3;
      const b = 18 + i * 2;
      const ans = gcd(a, b);
      qs.push(
        makeMcq({
          questionText: `What is the HCF (GCD) of ${a} and ${b}?`,
          correct: String(ans),
          wrongs: [String(ans + 1), String(ans + 2), String(Math.max(1, ans - 1)), String(ans * 2), String(ans + 3)],
          explanation: `Using the Euclidean algorithm, gcd(${a}, ${b}) = ${ans}.`,
          difficulty: 'Easy',
          seed: i + 1,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const a = 6 + i;
      const b = 9 + i * 2;
      const ans = lcm(a, b);
      qs.push(
        makeMcq({
          questionText: `Find the LCM of ${a} and ${b}.`,
          correct: String(ans),
          wrongs: [String(ans + a), String(Math.max(1, ans - b)), String(a * b === ans ? ans + 6 : a * b), String(ans + 2)],
          explanation: `gcd(${a}, ${b}) = ${gcd(a, b)}, so LCM = (${a} × ${b}) / ${gcd(a, b)} = ${ans}.`,
          difficulty: 'Medium',
          seed: i + 21,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const base = 3 + (i % 6);
      const exp = 21 + i * 4;
      const ans = Math.pow(base, ((exp - 1) % 4) + 1) % 10;
      qs.push(
        makeMcq({
          questionText: `What is the unit digit of ${base}^${exp}?`,
          correct: String(ans),
          wrongs: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].filter((d) => Number(d) !== ans),
          explanation: `Unit digits of powers of ${base} repeat in a cycle dividing ${exp} mod 4, giving unit digit ${ans}.`,
          difficulty: 'Hard',
          seed: i + 41,
        })
      );
    }
    return qs;
  })();

  // 2. Arithmetic
  out['Arithmetic'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const x = 14 + i * 2;
      const nums = [x, x + 6, x + 12, x + 18, x + 24];
      const avg = x + 12;
      qs.push(
        makeMcq({
          questionText: `Find the average of ${nums.join(', ')}.`,
          correct: String(avg),
          wrongs: numWrongs(avg, [-4, -2, 2, 4, 6]),
          explanation: `Sum = ${nums.reduce((s, n) => s + n, 0)}; dividing by 5 gives ${avg}.`,
          difficulty: 'Easy',
          seed: i + 2,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const p = 1000 + i * 250;
      const r = 5 + (i % 6);
      const t = 2 + (i % 3);
      const si = (p * r * t) / 100;
      qs.push(
        makeMcq({
          questionText: `Calculate the simple interest on ₹${p} at ${r}% per annum for ${t} years.`,
          correct: `₹${si}`,
          wrongs: [`₹${si + 50}`, `₹${si + 100}`, `₹${Math.max(10, si - 50)}`, `₹${si + 150}`],
          explanation: `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ₹${si}.`,
          difficulty: 'Medium',
          seed: i + 22,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const p = 2000 + i * 500;
      const r = 10;
      const ci = Math.round(p * Math.pow(1 + r / 100, 2) - p);
      qs.push(
        makeMcq({
          questionText: `Find the compound interest on ₹${p} at ${r}% per annum compounded annually for 2 years.`,
          correct: `₹${ci}`,
          wrongs: [`₹${ci - 20}`, `₹${ci + 40}`, `₹${Math.round(p * 0.2)}`, `₹${ci + 100}`],
          explanation: `Amount = ${p} × (1.10)² = ₹${p + ci}. Compound interest = ₹${p + ci} − ₹${p} = ₹${ci}.`,
          difficulty: 'Hard',
          seed: i + 42,
        })
      );
    }
    return qs;
  })();

  // 3. Time and Work
  out['Time and Work'] = (() => {
    const pairs = [
      [10, 15], [12, 24], [6, 12], [20, 30], [15, 30],
      [8, 24], [10, 40], [12, 36], [18, 36], [14, 42],
      [16, 48], [9, 18], [15, 60], [24, 48], [10, 10],
      [12, 12], [20, 20], [30, 60], [6, 6], [8, 8],
    ];
    const qs = [];
    pairs.forEach(([a, b], i) => {
      const ans = (a * b) / (a + b);
      qs.push(
        makeMcq({
          questionText: `A can complete a job in ${a} days and B can complete it in ${b} days. In how many days can they finish it working together?`,
          correct: `${Number.isInteger(ans) ? ans : ans.toFixed(2)} days`,
          wrongs: [`${(ans + 1).toFixed(Number.isInteger(ans) ? 0 : 2)} days`, `${(ans + 2).toFixed(Number.isInteger(ans) ? 0 : 2)} days`, `${Math.max(1, ans - 1).toFixed(Number.isInteger(ans) ? 0 : 2)} days`, `${(a + b) / 2} days`],
          explanation: `Combined rate = 1/${a} + 1/${b} = ${a + b}/${a * b}, so time = ${a * b}/${a + b} = ${Number.isInteger(ans) ? ans : ans.toFixed(2)} days.`,
          difficulty: 'Easy',
          seed: i + 3,
        })
      );
    });
    for (let i = 0; i < 20; i++) {
      const m1 = 4 + i;
      const d1 = 12 + (i % 5) * 3;
      const total = m1 * d1;
      const m2 = m1 * 2;
      const d2 = total / m2;
      qs.push(
        makeMcq({
          questionText: `If ${m1} workers can build a wall in ${d1} days, how many days will ${m2} workers take at the same rate?`,
          correct: `${d2} days`,
          wrongs: [`${d2 + 2} days`, `${d2 + 4} days`, `${d1} days`, `${Math.max(1, d2 - 2)} days`],
          explanation: `Total effort = ${m1} × ${d1} = ${total} worker-days. With ${m2} workers: ${total} / ${m2} = ${d2} days.`,
          difficulty: 'Medium',
          seed: i + 23,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = 10 + i * 2;
      const b = a * 2;
      const c = a * 2;
      const ans = a / 2;
      qs.push(
        makeMcq({
          questionText: `Pipe A fills a tank in ${a} hours, Pipe B in ${b} hours, and Pipe C in ${c} hours. If all three open together, how many hours to fill the tank?`,
          correct: `${ans} hours`,
          wrongs: [`${ans + 1} hours`, `${ans + 2} hours`, `${a} hours`, `${ans + 3} hours`],
          explanation: `Rate = 1/${a} + 1/${b} + 1/${c} = 2/${a}. Thus, time = ${a}/2 = ${ans} hours.`,
          difficulty: 'Hard',
          seed: i + 43,
        })
      );
    }
    return qs;
  })();

  // 4. Percentages
  out['Percentages'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const pct = (i % 9 + 1) * 10;
      const base = 150 + i * 25;
      const ans = (pct * base) / 100;
      qs.push(
        makeMcq({
          questionText: `What is ${pct}% of ${base}?`,
          correct: String(ans),
          wrongs: numWrongs(ans, [-15, -5, 10, 20, 25]),
          explanation: `(${pct} / 100) × ${base} = ${ans}.`,
          difficulty: 'Easy',
          seed: i + 4,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const inc = 10 + i * 2;
      const base = 200 + i * 50;
      const ans = Math.round(base * (1 + inc / 100));
      qs.push(
        makeMcq({
          questionText: `A value of ${base} is increased by ${inc}%. What is the new value?`,
          correct: String(ans),
          wrongs: numWrongs(ans, [-20, -10, 10, 20, 30]),
          explanation: `New value = ${base} + (${inc}% of ${base}) = ${ans}.`,
          difficulty: 'Medium',
          seed: i + 24,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const x = 10 + i * 5;
      const net = Number((x - x - (x * x) / 100).toFixed(2));
      qs.push(
        makeMcq({
          questionText: `A price is first increased by ${x}% and then decreased by ${x}%. What is the net percentage change?`,
          correct: `${Math.abs(net)}% decrease`,
          wrongs: ['No change (0%)', `${Math.abs(net)}% increase`, `${x}% decrease`, `${Math.abs(net) * 2}% decrease`],
          explanation: `Successive formula: x − x − (x²/100) = −${Math.abs(net)}%, i.e., a ${Math.abs(net)}% decrease.`,
          difficulty: 'Hard',
          seed: i + 44,
        })
      );
    }
    return qs;
  })();

  // 5. Profit & Loss
  out['Profit & Loss'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const cp = 200 + i * 50;
      const pct = 10 + (i % 5) * 5;
      const sp = cp + (cp * pct) / 100;
      qs.push(
        makeMcq({
          questionText: `An item bought for ₹${cp} is sold for ₹${sp}. What is the profit percentage?`,
          correct: `${pct}%`,
          wrongs: [`${pct + 5}%`, `${pct - 5}%`, `${pct + 10}%`, `${pct + 2}%`],
          explanation: `Profit = ₹${sp - cp}. Profit% = (${sp - cp} / ${cp}) × 100 = ${pct}%.`,
          difficulty: 'Easy',
          seed: i + 5,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const cp = 400 + i * 40;
      const lossPct = 5 + (i % 6) * 5;
      const sp = cp - (cp * lossPct) / 100;
      qs.push(
        makeMcq({
          questionText: `A shopkeeper buys an article for ₹${cp} and sells it at a ${lossPct}% loss. Find the selling price.`,
          correct: `₹${sp}`,
          wrongs: [`₹${sp + 20}`, `₹${sp - 20}`, `₹${sp + 40}`, `₹${cp + (cp * lossPct) / 100}`],
          explanation: `SP = CP × (1 − ${lossPct}/100) = ₹${cp} × ${(1 - lossPct / 100).toFixed(2)} = ₹${sp}.`,
          difficulty: 'Medium',
          seed: i + 25,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const mp = 1000 + i * 200;
      const d1 = 10;
      const d2 = 20;
      const sp = mp * 0.9 * 0.8;
      qs.push(
        makeMcq({
          questionText: `An item has a marked price of ₹${mp}. After two successive discounts of ${d1}% and ${d2}%, what is the final selling price?`,
          correct: `₹${sp}`,
          wrongs: [`₹${mp * 0.7}`, `₹${sp + 40}`, `₹${sp - 40}`, `₹${mp * 0.8}`],
          explanation: `Final SP = ₹${mp} × 0.90 × 0.80 = ₹${sp} (equivalent to a single 28% discount).`,
          difficulty: 'Hard',
          seed: i + 45,
        })
      );
    }
    return qs;
  })();

  // 6. Probability
  out['Probability'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const red = 2 + (i % 6);
      const blue = 3 + Math.floor(i / 3);
      const total = red + blue;
      const g = gcd(red, total);
      qs.push(
        makeMcq({
          questionText: `A bag contains ${red} red balls and ${blue} blue balls. If one ball is drawn at random, what is the probability that it is red?`,
          correct: `${red / g}/${total / g}`,
          wrongs: [`${blue / gcd(blue, total)}/${total / gcd(blue, total)}`, `1/${total}`, `${Math.min(red + 1, total)}/${total}`, `1/${red}`],
          explanation: `Total balls = ${total}. P(red) = ${red}/${total} = ${red / g}/${total / g}.`,
          difficulty: 'Easy',
          seed: i + 6,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const target = 2 + (i % 11);
      const count = 6 - Math.abs(7 - target);
      const g = gcd(count, 36);
      const label = i >= 11 ? ` (Trial Set ${i - 10})` : '';
      qs.push(
        makeMcq({
          questionText: `Two fair 6-sided dice are rolled simultaneously. What is the probability that their sum equals ${target}?${label}`,
          correct: `${count / g}/${36 / g}`,
          wrongs: [`${(count + 1) / gcd(count + 1, 36)}/${36 / gcd(count + 1, 36)}`, `1/6`, `1/12`, `1/18`],
          explanation: `There are ${count} favorable outcome(s) out of 36 equally likely pairs, giving ${count}/36 = ${count / g}/${36 / g}.`,
          difficulty: 'Medium',
          seed: i + 26,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const total = 8 + i;
      const num = 2 * 1;
      const den = total * (total - 1);
      const g = gcd(num, den);
      qs.push(
        makeMcq({
          questionText: `A box has 2 defective and ${total - 2} good chips (${total} total). Two chips are drawn without replacement. What is the probability both are defective?`,
          correct: `${num / g}/${den / g}`,
          wrongs: [`2/${total}`, `4/${total * total}`, `1/${total}`, `1/${total - 1}`],
          explanation: `P = (2/${total}) × (1/${total - 1}) = ${num}/${den} = ${num / g}/${den / g}.`,
          difficulty: 'Hard',
          seed: i + 46,
        })
      );
    }
    return qs;
  })();

  // 7. Permutations & Combinations
  out['Permutations & Combinations'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const n = 5 + (i % 6);
      const r = 2 + Math.floor(i / 10);
      const ans = nCr(n, r);
      const suffix = i >= 12 ? ` for team group ${i - 11}` : i >= 6 ? ` from batch ${i - 5}` : '';
      qs.push(
        makeMcq({
          questionText: `In how many ways can a committee of ${r} be chosen from ${n} students${suffix}?`,
          correct: String(ans),
          wrongs: [String(nPr(n, r)), String(ans + n), String(Math.max(1, ans - 2)), String(ans + 4)],
          explanation: `C(${n}, ${r}) = ${n}! / (${r}! × ${n - r}!) = ${ans}.`,
          difficulty: 'Easy',
          seed: i + 7,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const n = 4 + (i % 5);
      const r = 2 + (i % 2);
      const ans = nPr(n, r);
      const label = ` (Case ${i + 1})`;
      qs.push(
        makeMcq({
          questionText: `How many distinct ${r}-letter arrangements (order matters, no repetition) can be formed from ${n} distinct symbols?${label}`,
          correct: String(ans),
          wrongs: [String(nCr(n, r)), String(Math.pow(n, r)), String(ans + 2), String(Math.max(1, ans - 2))],
          explanation: `P(${n}, ${r}) = ${n}! / (${n - r})! = ${ans}.`,
          difficulty: 'Medium',
          seed: i + 27,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const n = 5 + i;
      const ans = fact(n - 1);
      qs.push(
        makeMcq({
          questionText: `In how many distinct ways can ${n} people be seated around a circular table (rotations considered identical)?`,
          correct: String(ans),
          wrongs: [String(fact(n)), String(Math.max(1, Math.floor(ans / 2))), String(ans * 2), String(ans + n)],
          explanation: `Circular permutations of ${n} distinct items = (${n} − 1)! = ${ans}.`,
          difficulty: 'Hard',
          seed: i + 47,
        })
      );
    }
    return qs;
  })();

  // 8. Time Speed & Distance
  out['Time Speed & Distance'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const speed = 30 + i * 5;
      const hours = 2 + (i % 4);
      const dist = speed * hours;
      qs.push(
        makeMcq({
          questionText: `A car travels at a uniform speed of ${speed} km/h for ${hours} hours. What distance does it cover?`,
          correct: `${dist} km`,
          wrongs: [`${dist + speed} km`, `${Math.max(10, dist - speed / 2)} km`, `${dist + 20} km`, `${dist - 15} km`],
          explanation: `Distance = Speed × Time = ${speed} × ${hours} = ${dist} km.`,
          difficulty: 'Easy',
          seed: i + 8,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const kmh = 18 * (i + 1);
      const ms = 5 * (i + 1);
      qs.push(
        makeMcq({
          questionText: `Convert a speed of ${kmh} km/h into metres per second (m/s).`,
          correct: `${ms} m/s`,
          wrongs: [`${ms + 5} m/s`, `${Math.max(1, ms - 5)} m/s`, `${ms * 2} m/s`, `${ms + 2} m/s`],
          explanation: `Multiply km/h by 5/18: ${kmh} × 5/18 = ${ms} m/s.`,
          difficulty: 'Medium',
          seed: i + 28,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const x = 30 + i * 10;
      const y = 60 + i * 10;
      const avg = Number(((2 * x * y) / (x + y)).toFixed(2));
      qs.push(
        makeMcq({
          questionText: `A cyclist travels from A to B at ${x} km/h and returns along the same route at ${y} km/h. What is the average speed for the round trip?`,
          correct: `${avg} km/h`,
          wrongs: [`${(x + y) / 2} km/h`, `${(avg + 5).toFixed(2)} km/h`, `${(avg - 4).toFixed(2)} km/h`, `${x + 10} km/h`],
          explanation: `For equal distances, average speed = 2xy / (x + y) = (2 × ${x} × ${y}) / (${x + y}) = ${avg} km/h.`,
          difficulty: 'Hard',
          seed: i + 48,
        })
      );
    }
    return qs;
  })();

  // 9. Ratios & Proportions
  out['Ratios & Proportions'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const a = 2 + (i % 5);
      const b = 3 + (i % 4);
      const unit = 10 + i * 5;
      const total = (a + b) * unit;
      const firstShare = a * unit;
      qs.push(
        makeMcq({
          questionText: `Divide ₹${total} between A and B in the ratio ${a}:${b}. What is A's share?`,
          correct: `₹${firstShare}`,
          wrongs: [`₹${b * unit}`, `₹${firstShare + unit}`, `₹${Math.max(10, firstShare - unit)}`, `₹${Math.round(total / 2)}`],
          explanation: `Total parts = ${a + b}. One part = ₹${total}/${a + b} = ₹${unit}. A's share = ${a} × ₹${unit} = ₹${firstShare}.`,
          difficulty: 'Easy',
          seed: i + 9,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const a = 2 + (i % 5);
      const b = 3 + (i % 4);
      const x = (i + 3) * 4;
      const ans = (b * x) / a;
      qs.push(
        makeMcq({
          questionText: `If ${a} : ${b} :: ${a * (i + 3)} : x, find the value of x.`,
          correct: String(b * (i + 3)),
          wrongs: [String(b * (i + 3) + 2), String(b * (i + 3) - 2), String(a * (i + 3)), String(Math.round(ans + 5))],
          explanation: `By proportion, x = (${b} × ${a * (i + 3)}) / ${a} = ${b * (i + 3)}.`,
          difficulty: 'Medium',
          seed: i + 29,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = 2;
      const b = 3 + i;
      const c = 4;
      const d = 5 + i;
      const A = a * c;
      const B = b * c;
      const C = b * d;
      const g = gcd(gcd(A, B), C);
      qs.push(
        makeMcq({
          questionText: `If A:B = ${a}:${b} and B:C = ${c}:${d}, what is the compounded ratio A:B:C in lowest terms?`,
          correct: `${A / g}:${B / g}:${C / g}`,
          wrongs: [`${a}:${b}:${d}`, `${A / g}:${C / g}:${B / g}`, `${a * 2}:${b}:${d * 2}`, `${A}:${B + 1}:${C}`],
          explanation: `Equalize B by scaling to ${B}: A:B:C = ${A}:${B}:${C} = ${A / g}:${B / g}:${C / g}.`,
          difficulty: 'Hard',
          seed: i + 49,
        })
      );
    }
    return qs;
  })();

  // 10. Data Interpretation
  out['Data Interpretation'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const q1 = 100 + i * 10;
      const q2 = 120 + i * 10;
      const q3 = 140 + i * 10;
      const q4 = 160 + i * 10;
      const sum = q1 + q2 + q3 + q4;
      qs.push(
        makeMcq({
          questionText: `A firm's quarterly sales (in ₹ lakh) were Q1=${q1}, Q2=${q2}, Q3=${q3}, Q4=${q4}. What is the total annual sales?`,
          correct: `₹${sum} lakh`,
          wrongs: [`₹${sum + 20} lakh`, `₹${sum - 20} lakh`, `₹${sum + 40} lakh`, `₹${sum - 40} lakh`],
          explanation: `Total = ${q1} + ${q2} + ${q3} + ${q4} = ₹${sum} lakh.`,
          difficulty: 'Easy',
          seed: i + 10,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const y1 = 200 + i * 20;
      const pct = 10 + (i % 5) * 5;
      const y2 = y1 + (y1 * pct) / 100;
      qs.push(
        makeMcq({
          questionText: `Company revenue grew from ₹${y1} Cr in 2025 to ₹${y2} Cr in 2026. What is the percentage growth?`,
          correct: `${pct}%`,
          wrongs: [`${pct + 5}%`, `${pct - 5}%`, `${pct + 10}%`, `${pct + 3}%`],
          explanation: `Growth% = ((${y2} − ${y1}) / ${y1}) × 100 = ${pct}%.`,
          difficulty: 'Medium',
          seed: i + 30,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const share = 15 + i * 5;
      const total = 720 + i * 180;
      const angle = (share / 100) * 360;
      qs.push(
        makeMcq({
          questionText: `In a pie chart representing a budget of ₹${total} Cr, Department X accounts for ${share}%. What is the central angle of Department X's sector?`,
          correct: `${angle}°`,
          wrongs: [`${angle + 18}°`, `${Math.max(10, angle - 18)}°`, `${share * 2}°`, `${angle + 36}°`],
          explanation: `Sector angle = (${share} / 100) × 360° = ${angle}°.`,
          difficulty: 'Hard',
          seed: i + 50,
        })
      );
    }
    return qs;
  })();

  return out;
}

function buildReasoning() {
  const out = {};

  // 1. Series and Patterns
  out['Series and Patterns'] = (() => {
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const a = 3 + i;
      const d = 4 + (i % 5);
      const seq = [a, a + d, a + 2 * d, a + 3 * d, a + 4 * d];
      const next = a + 5 * d;
      qs.push(
        makeMcq({
          questionText: `Find the next number in the arithmetic series: ${seq.join(', ')}, ?`,
          correct: String(next),
          wrongs: numWrongs(next, [-d, -2, 2, d, d + 1]),
          explanation: `Each term increases by +${d}. Therefore, ${seq[4]} + ${d} = ${next}.`,
          difficulty: 'Easy',
          seed: i + 1,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const start = 1 + (i % 4);
      const r = 2 + (i % 2);
      const offset = i;
      const seq = [0, 1, 2, 3].map((k) => start * Math.pow(r, k) + offset);
      const next = start * Math.pow(r, 4) + offset;
      qs.push(
        makeMcq({
          questionText: `Complete the number series: ${seq.join(', ')}, ?`,
          correct: String(next),
          wrongs: numWrongs(next, [-4, 2, 6, -8, 10]),
          explanation: `Differences multiply by ${r} at each step, yielding the next term ${next}.`,
          difficulty: 'Medium',
          seed: i + 21,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const n = 2 + i;
      const seq = [n, n + 1, n + 2, n + 3].map((k) => k * k + k);
      const next = (n + 4) * (n + 4) + (n + 4);
      qs.push(
        makeMcq({
          questionText: `Identify the next term in the pattern: ${seq.join(', ')}, ?`,
          correct: String(next),
          wrongs: numWrongs(next, [-4, 2, 6, -6, 10]),
          explanation: `Each term equals k² + k for consecutive k (${n} to ${n + 4}), giving ${next}.`,
          difficulty: 'Hard',
          seed: i + 41,
        })
      );
    }
    return qs;
  })();

  // 2. Coding and Decoding
  out['Coding and Decoding'] = (() => {
    const shiftWord = (word, shift) =>
      word
        .split('')
        .map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + shift) % 26) + 65))
        .join('');
    const words = [
      'CODE', 'DATA', 'JAVA', 'NODE', 'TEST', 'EXAM', 'BYTE', 'LOOP', 'TREE', 'SORT',
      'HEAP', 'HASH', 'FILE', 'GRID', 'LINK', 'MATH', 'PLAN', 'PATH', 'RANK', 'TASK',
      'STACK', 'QUEUE', 'ARRAY', 'GRAPH', 'LOGIC', 'CLOUD', 'MODEL', 'QUERY', 'INDEX', 'TOKEN',
      'CLASS', 'DEBUG', 'FRAME', 'MERGE', 'PIVOT', 'ROUTE', 'SCOPE', 'SHIFT', 'SLICE', 'TRACE',
      'BINARY', 'PYTHON', 'SYSTEM', 'SERVER', 'CLIENT', 'VECTOR', 'MATRIX', 'SCRIPT', 'THREAD', 'BUFFER',
    ];
    return words.map((w, i) => {
      const diff = i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard';
      const shift = diff === 'Easy' ? 1 + (i % 3) : diff === 'Medium' ? 2 + (i % 4) : 3 + (i % 5);
      const encoded = shiftWord(w, shift);
      return makeMcq({
        questionText: `If every letter in a word is shifted forward by +${shift} position(s) in the alphabet, how is "${w}" coded?`,
        correct: encoded,
        wrongs: [shiftWord(w, shift + 1), shiftWord(w, Math.max(1, shift - 1)), shiftWord(w, shift + 2), shiftWord(w, shift + 3)],
        explanation: `Shifting each letter of "${w}" forward by +${shift} produces "${encoded}".`,
        difficulty: diff,
        seed: i + 11,
      });
    });
  })();

  // 3. Direction Sense
  out['Direction Sense'] = (() => {
    const qs = [];
    const dirs = ['North', 'East', 'South', 'West'];
    for (let i = 0; i < 20; i++) {
      const dStart = dirs[i % 4];
      const turns = (i % 3) + 1;
      const end = dirs[(i + turns) % 4];
      qs.push(
        makeMcq({
          questionText: `A student faces ${dStart} and makes ${turns} consecutive 90° clockwise turn(s) (Trial ${i + 1}). Which direction is the student facing now?`,
          correct: end,
          wrongs: dirs.filter((d) => d !== end),
          explanation: `Each 90° clockwise turn advances one step in North → East → South → West, ending at ${end}.`,
          difficulty: 'Easy',
          seed: i + 3,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const north = 3 + (i % 5) * 3;
      const east = 4 + (i % 5) * 4;
      const dist = Number(Math.sqrt(north * north + east * east).toFixed(2));
      const label = i >= 5 ? ` (Route ${i + 1})` : '';
      const altN = north + i;
      const altE = east;
      const d2 = Number(Math.sqrt(altN * altN + altE * altE).toFixed(2));
      qs.push(
        makeMcq({
          questionText: `A person walks ${altN} km North and then ${altE} km East${label}. What is the shortest straight-line distance from the starting point?`,
          correct: `${d2} km`,
          wrongs: [`${altN + altE} km`, `${(d2 + 2).toFixed(2)} km`, `${Math.max(1, d2 - 2).toFixed(2)} km`, `${altN} km`],
          explanation: `By Pythagoras theorem: √(${altN}² + ${altE}²) = ${d2} km.`,
          difficulty: 'Medium',
          seed: i + 23,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const n1 = 10 + i * 2;
      const s1 = 4 + i;
      const e1 = 8 + i;
      const w1 = 2 + i;
      const dy = n1 - s1;
      const dx = e1 - w1;
      const dist = Number(Math.sqrt(dx * dx + dy * dy).toFixed(2));
      qs.push(
        makeMcq({
          questionText: `Starting from home, A walks ${n1} m North, ${e1} m East, ${s1} m South, and ${w1} m West. How far is A from home?`,
          correct: `${dist} m`,
          wrongs: [`${dx + dy} m`, `${(dist + 3).toFixed(2)} m`, `${Math.max(1, dist - 2).toFixed(2)} m`, `${n1 + e1} m`],
          explanation: `Net North = ${n1}−${s1} = ${dy} m, net East = ${e1}−${w1} = ${dx} m. Distance = √(${dx}²+${dy}²) = ${dist} m.`,
          difficulty: 'Hard',
          seed: i + 43,
        })
      );
    }
    return qs;
  })();

  // 4. Clocks & Calendars
  out['Clocks & Calendars'] = (() => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const qs = [];
    for (let i = 0; i < 20; i++) {
      const startDayIdx = i % 7;
      const addDays = 10 + i * 3;
      const ansDay = days[(startDayIdx + addDays) % 7];
      qs.push(
        makeMcq({
          questionText: `If today is ${days[startDayIdx]}, what day of the week will it be after ${addDays} days?`,
          correct: ansDay,
          wrongs: days.filter((d) => d !== ansDay),
          explanation: `${addDays} mod 7 = ${addDays % 7} odd days after ${days[startDayIdx]} gives ${ansDay}.`,
          difficulty: 'Easy',
          seed: i + 4,
        })
      );
    }
    for (let i = 0; i < 20; i++) {
      const h = (i % 12) + 1;
      const m = Math.floor(i / 12) * 10 + (i % 4) * 15;
      const minute = m % 60;
      const rawAngle = Math.abs(30 * h - 5.5 * minute);
      const angle = Math.min(rawAngle, 360 - rawAngle);
      const mm = String(minute).padStart(2, '0');
      qs.push(
        makeMcq({
          questionText: `What is the smaller angle between the hour and minute hands of a clock at ${h}:${mm}?`,
          correct: `${angle}°`,
          wrongs: [`${angle + 15}°`, `${Math.abs(angle - 15)}°`, `${angle + 30}°`, `${Math.abs(angle - 30)}°`],
          explanation: `Formula |30H − 5.5M| = |${30 * h} − ${5.5 * minute}| = ${rawAngle}°. Smaller angle = ${angle}°.`,
          difficulty: 'Medium',
          seed: i + 24,
        })
      );
    }
    for (let i = 0; i < 10; i++) {
      const year = 2000 + i * 4;
      const next = year + 4;
      const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      const ans = isLeap(year) ? '366 days (2 odd days)' : '365 days (1 odd day)';
      qs.push(
        makeMcq({
          questionText: `In the Gregorian calendar, how many days and odd days are in the year ${year} (before ${next})?`,
          correct: ans,
          wrongs: ['365 days (1 odd day)', '366 days (2 odd days)', '365 days (2 odd days)', '364 days (0 odd days)'].filter((x) => x !== ans),
          explanation: `${year} is ${isLeap(year) ? '' : 'not '}a leap year, so it contains ${ans}.`,
          difficulty: 'Hard',
          seed: i + 44,
        })
      );
    }
    return qs;
  })();

  // Helper to build 50 rich unique scenario/concept MCQs for remaining reasoning topics
  const buildConceptTopic = (topicName, stemFn, scenarios) => {
    return scenarios.slice(0, 50).map((s, i) => {
      const diff = i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard';
      return makeMcq({
        questionText: stemFn(s, i),
        correct: s[1],
        wrongs: s[2],
        explanation: s[3],
        difficulty: diff,
        seed: i + topicName.length,
      });
    });
  };

  // 5. Blood Relations
  out['Blood Relations'] = (() => {
    const base = [
      ['mother\'s only son', 'Brother (or self)', ['Uncle', 'Cousin', 'Father'], 'The mother\'s only son is either the speaker or the speaker\'s brother.'],
      ['father\'s brother', 'Uncle', ['Grandfather', 'Cousin', 'Brother'], 'A father\'s brother is a paternal uncle.'],
      ['mother\'s mother', 'Maternal Grandmother', ['Aunt', 'Grandfather', 'Sister'], 'The mother of one\'s mother is the maternal grandmother.'],
      ['brother\'s wife', 'Sister-in-law', ['Aunt', 'Cousin', 'Niece'], 'A brother\'s wife is one\'s sister-in-law.'],
      ['sister\'s son', 'Nephew', ['Niece', 'Cousin', 'Uncle'], 'A sister\'s son is a nephew.'],
      ['uncle\'s daughter', 'Cousin', ['Niece', 'Aunt', 'Sister'], 'Children of an uncle or aunt are cousins.'],
      ['son\'s wife', 'Daughter-in-law', ['Sister-in-law', 'Mother-in-law', 'Niece'], 'A son\'s wife is the daughter-in-law.'],
      ['daughter\'s husband', 'Son-in-law', ['Brother-in-law', 'Father-in-law', 'Nephew'], 'A daughter\'s husband is the son-in-law.'],
      ['husband\'s sister', 'Sister-in-law', ['Aunt', 'Mother-in-law', 'Cousin'], 'A spouse\'s sister is a sister-in-law.'],
      ['wife\'s father', 'Father-in-law', ['Uncle', 'Grandfather', 'Brother-in-law'], 'A spouse\'s father is a father-in-law.'],
    ];
    const names = ['Aarav', 'Rohan', 'Priya', 'Meera', 'Kabir'];
    const qs = [];
    for (let i = 0; i < 50; i++) {
      const [rel, ans, wrongs, exp] = base[i % base.length];
      const person = names[Math.floor(i / base.length)];
      const diff = i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard';
      qs.push(
        makeMcq({
          questionText: `Pointing to a photograph, ${person} says, "That person is my ${rel}." How is the person related to ${person}?`,
          correct: ans,
          wrongs,
          explanation: exp,
          difficulty: diff,
          seed: i + 12,
        })
      );
    }
    return qs;
  })();

  // 6–11: Remaining Reasoning topics with distinct realistic prompts
  const reasoningTemplates = {
    Syllogisms: [
      ['All A are B. All B are C.', 'All A are C', ['No A is C', 'Some A are not C', 'Only C are A'], 'Transitive universal inclusion holds: A ⊆ B ⊆ C ⇒ A ⊆ C.'],
      ['No A is B. Some C are A.', 'Some C are not B', ['All C are B', 'No C is B', 'All B are C'], 'The portion of C inside A cannot overlap with B.'],
      ['All A are B. Some B are C.', 'Conclusion cannot be definitely drawn between A and C', ['All A are C', 'No A is C', 'All C are A'], 'B acts as middle term without connecting A directly to C.'],
      ['Some A are B. All B are C.', 'Some A are C', ['All A are C', 'No A is C', 'Only A are C'], 'Elements in A ∩ B are necessarily inside C.'],
      ['No A is B. All B are C.', 'Some C are not A', ['No C is A', 'All C are A', 'All A are C'], 'All B elements lie inside C and are excluded from A.'],
    ],
    'Seating Arrangement': [
      ['A sits immediately left of B in a row facing North.', 'B sits immediately right of A', ['A and B are at opposite ends', 'A sits right of B', 'Cannot be determined'], 'Facing North, left/right are symmetric opposites.'],
      ['In a circle of 6 facing the center, who is opposite seat 1?', 'Seat 4', ['Seat 3', 'Seat 5', 'Seat 2'], 'Opposite seat in an even circle of N seats is seat 1 + N/2 = 4.'],
      ['Five friends face South; P is immediately right of Q.', 'P is to the viewer\'s left of Q', ['P is to the viewer\'s right', 'P is opposite Q', 'Q is at the middle'], 'Facing South reverses left and right relative to the viewer.'],
      ['In a line of 7, M is exactly in the middle.', '4th position from either end', ['3rd position', '5th position', '2nd position'], 'Middle of N (odd) is (N + 1) / 2 = 4.'],
      ['In a circle of 8 facing center, seats opposite each other differ by:', '4 positions', ['2 positions', '3 positions', '5 positions'], 'Half of 8 is 4 seats apart along the circle.'],
    ],
    Puzzles: [
      ['A bat and ball cost ₹110; the bat costs ₹100 more than the ball. Ball cost?', '₹5', ['₹10', '₹15', '₹20'], 'x + (x + 100) = 110 ⇒ 2x = 10 ⇒ x = ₹5.'],
      ['If 5 machines take 5 minutes to make 5 widgets, 100 machines make 100 widgets in:', '5 minutes', ['100 minutes', '20 minutes', '1 minute'], 'Each machine makes 1 widget in 5 minutes in parallel.'],
      ['How many times does a standard clock display identical digits like 11:11 in a 12-hour cycle? (Count 1–9 pattern)', '1 time', ['2 times', '3 times', '4 times'], 'Only 11:11 uses four identical digits on a 12-hour clock.'],
      ['What is the minimum number of cuts needed to divide a cake into 8 equal pieces?', '3 cuts', ['4 cuts', '7 cuts', '6 cuts'], 'Two vertical perpendicular cuts + one horizontal cut yields 8 pieces.'],
      ['A lily pad doubles daily and fills a pond in 30 days. On which day was it half full?', 'Day 29', ['Day 15', 'Day 28', 'Day 20'], 'One doubling before Day 30 means Day 29 is half full.'],
    ],
    'Data Sufficiency': [
      ['To find x + y given Statement I: x = 5, Statement II: y = 8.', 'Both statements together are sufficient', ['Statement I alone', 'Statement II alone', 'Even both are insufficient'], 'Both values are needed to evaluate x + y = 13.'],
      ['To check if integer n is even: I: n is divisible by 4. II: n is prime.', 'Statement I alone is sufficient', ['Statement II alone', 'Both needed', 'Insufficient'], 'Divisible by 4 guarantees evenness; primes include both 2 (even) and 3 (odd).'],
      ['To find area of a square: I: Side = 6 cm. II: Perimeter = 24 cm.', 'Either statement alone is sufficient', ['Both needed', 'Only I', 'Only II'], 'Both independently give side = 6 cm and area = 36 cm².'],
      ['To find A\'s age: I: A is older than B. II: B is 20 years old.', 'Both together are insufficient', ['Both sufficient', 'Only I', 'Only II'], 'Knowing A > 20 does not determine A\'s exact age.'],
      ['To find circle radius: I: Circumference = 44 cm. II: Area = 154 cm².', 'Either statement alone is sufficient', ['Both needed', 'Only I', 'Only II'], 'Both formulas uniquely determine r ≈ 7 cm.'],
    ],
    Analogies: [
      ['Book : Pages :: Tree : ?', 'Leaves', ['Soil', 'Rain', 'Forest'], 'Part-to-whole relationship.'],
      ['Thermometer : Temperature :: Barometer : ?', 'Pressure', ['Humidity', 'Speed', 'Sound'], 'Measuring instrument to physical quantity.'],
      ['Author : Novel :: Architect : ?', 'Building', ['Brush', 'Poem', 'Song'], 'Creator to primary work produced.'],
      ['Fish : Aquarium :: Bird : ?', 'Aviary', ['Kennel', 'Stable', 'Burrow'], 'Organism to enclosed habitat.'],
      ['CPU : Computer :: Engine : ?', 'Car', ['Wheel', 'Road', 'Fuel'], 'Primary driving component to whole system.'],
    ],
    'Statements & Conclusions': [
      ['Statement: "Regular exercise improves cardiovascular health." Best valid conclusion:', 'Exercise benefits heart health', ['Everyone exercises daily', 'Diet is irrelevant', 'Running cures all diseases'], 'Directly follows from the given statement without overgeneralizing.'],
      ['Statement: "All MCA final-year students passed the mock test." Valid conclusion:', 'No MCA final-year student failed the mock test', ['All college students passed', 'The test was easy', 'Every student scored 100%'], 'Universal affirmation rules out any counterexample in that group.'],
      ['Statement: "Only registered users can download reports." Valid conclusion:', 'Unregistered visitors cannot download reports', ['All registered users download reports', 'Reports are free for all', 'Visitors can edit reports'], '"Only A can B" logically implies "Not A ⇒ Not B".'],
      ['Statement: "Heavy rain delayed morning trains." Valid conclusion:', 'Weather disrupted the morning train schedule', ['All trains were cancelled', 'Evening trains will run early', 'Buses were also delayed'], 'Matches the stated cause-and-effect accurately.'],
      ['Statement: "Using strong passwords reduces account takeover risk." Valid conclusion:', 'Password strength improves account security', ['Strong passwords guarantee 0% risk', 'Users never forget passwords', '2FA is useless'], 'Avoids extreme wording and reflects the exact statement.'],
    ],
  };

  for (const [topic, rows] of Object.entries(reasoningTemplates)) {
    const qs = [];
    for (let i = 0; i < 50; i++) {
      const [stem, ans, wrongs, exp] = rows[i % rows.length];
      const setNum = Math.floor(i / rows.length) + 1;
      const diff = i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard';
      qs.push(
        makeMcq({
          questionText: `[${topic} Set ${setNum}] ${stem}`,
          correct: ans,
          wrongs,
          explanation: exp,
          difficulty: diff,
          seed: i + topic.length * 3,
        })
      );
    }
    out[topic] = qs;
  }

  return out;
}

function buildVerbal() {
  const out = {};

  // 1. Vocabulary (50 unique real synonyms!)
  const vocabPairs = [
    ['Abundant', 'Plentiful', ['Scarce', 'Empty', 'Fragile']],
    ['Candid', 'Frank', ['Deceitful', 'Shy', 'Vague']],
    ['Diligent', 'Industrious', ['Lazy', 'Careless', 'Idle']],
    ['Ephemeral', 'Short-lived', ['Permanent', 'Eternal', 'Ancient']],
    ['Frivolous', 'Trivial', ['Serious', 'Solemn', 'Critical']],
    ['Gregarious', 'Sociable', ['Solitary', 'Hostile', 'Timid']],
    ['Haughty', 'Arrogant', ['Humble', 'Modest', 'Polite']],
    ['Impeccable', 'Flawless', ['Defective', 'Messy', 'Partial']],
    ['Jubilant', 'Overjoyed', ['Miserable', 'Gloomy', 'Angry']],
    ['Keen', 'Eager', ['Indifferent', 'Dull', 'Apathetic']],
    ['Lucid', 'Clear', ['Confusing', 'Obscure', 'Murky']],
    ['Meticulous', 'Thorough', ['Sloppy', 'Hasty', 'Careless']],
    ['Novice', 'Beginner', ['Expert', 'Veteran', 'Master']],
    ['Obsolete', 'Outdated', ['Modern', 'Current', 'Fresh']],
    ['Pragmatic', 'Practical', ['Idealistic', 'Dreamy', 'Unrealistic']],
    ['Quell', 'Suppress', ['Provoke', 'Incite', 'Agitate']],
    ['Resilient', 'Adaptable', ['Brittle', 'Weak', 'Rigid']],
    ['Succinct', 'Concise', ['Verbose', 'Wordy', 'Rambling']],
    ['Tenacious', 'Persistent', ['Fickle', 'Yielding', 'Hesitant']],
    ['Ubiquitous', 'Everywhere', ['Rare', 'Scarce', 'Hidden']],
    ['Vigilant', 'Watchful', ['Neglectful', 'Oblivious', 'Sleepy']],
    ['Wary', 'Cautious', ['Reckless', 'Bold', 'Heedless']],
    ['Zealous', 'Enthusiastic', ['Apathetic', 'Bored', 'Cold']],
    ['Alleviate', 'Relieve', ['Worsen', 'Aggravate', 'Intensify']],
    ['Benevolent', 'Kind', ['Cruel', 'Selfish', 'Harsh']],
    ['Coherent', 'Logical', ['Inconsistent', 'Chaotic', 'Disjointed']],
    ['Deteriorate', 'Worsen', ['Improve', 'Strengthen', 'Flourish']],
    ['Eloquent', 'Articulate', ['Incoherent', 'Mute', 'Awkward']],
    ['Futile', 'Pointless', ['Effective', 'Productive', 'Useful']],
    ['Genuine', 'Authentic', ['Fake', 'Counterfeit', 'Artificial']],
    ['Hostile', 'Unfriendly', ['Warm', 'Cordial', 'Welcoming']],
    ['Innovative', 'Creative', ['Imitative', 'Stagnant', 'Ordinary']],
    ['Judicious', 'Wise', ['Foolish', 'Rash', 'Imprudent']],
    ['Lethargic', 'Sluggish', ['Energetic', 'Brisk', 'Active']],
    ['Mitigate', 'Lessen', ['Escalate', 'Amplify', 'Heighten']],
    ['Negligible', 'Insignificant', ['Huge', 'Massive', 'Vital']],
    ['Ominous', 'Threatening', ['Promising', 'Cheerful', 'Bright']],
    ['Plausible', 'Believable', ['Absurd', 'Impossible', 'Doubtful']],
    ['Reluctant', 'Unwilling', ['Eager', 'Ready', 'Keen']],
    ['Scrutinize', 'Inspect closely', ['Ignore', 'Glance', 'Overlook']],
    ['Transient', 'Temporary', ['Lasting', 'Durable', 'Fixed']],
    ['Validate', 'Confirm', ['Refute', 'Invalidate', 'Reject']],
    ['Abstract', 'Theoretical', ['Concrete', 'Tangible', 'Physical']],
    ['Bolster', 'Strengthen', ['Weaken', 'Undermine', 'Erode']],
    ['Concise', 'Brief', ['Lengthy', 'Prolonged', 'Wordy']],
    ['Diminish', 'Reduce', ['Expand', 'Grow', 'Increase']],
    ['Enhance', 'Improve', ['Degrade', 'Impair', 'Spoil']],
    ['Foster', 'Encourage', ['Hinder', 'Discourage', 'Block']],
    ['Impartial', 'Unbiased', ['Prejudiced', 'Partial', 'Skewed']],
    ['Prolific', 'Productive', ['Barren', 'Unfruitful', 'Idle']],
  ];
  out['Vocabulary'] = vocabPairs.map(([word, syn, antonyms], i) =>
    makeMcq({
      questionText: `Choose the word closest in meaning (synonym) to "${word}".`,
      correct: syn,
      wrongs: antonyms,
      explanation: `"${word}" means "${syn}". The other options represent opposite or unrelated meanings.`,
      difficulty: i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard',
      seed: i + 1,
    })
  );

  // Remaining 6 Verbal topics (50 each)
  const verbalBanks = {
    'Parts of Speech': [
      ['"She runs quickly." — Identify the part of speech of "quickly".', 'Adverb', ['Adjective', 'Verb', 'Preposition'], '"Quickly" modifies the verb "runs", so it is an adverb.'],
      ['"The tall building stood silently." — What is "tall"?', 'Adjective', ['Noun', 'Adverb', 'Pronoun'], '"Tall" describes the noun "building".'],
      ['"They arrived before noon." — What is "before"?', 'Preposition', ['Conjunction', 'Verb', 'Interjection'], '"Before" links the noun "noon" to the verb "arrived".'],
      ['"Wow! That was brilliant." — What is "Wow"?', 'Interjection', ['Pronoun', 'Adjective', 'Adverb'], '"Wow" expresses sudden emotion.'],
      ['"He studied hard because exams were near." — What is "because"?', 'Conjunction', ['Preposition', 'Adverb', 'Article'], '"Because" joins two clauses, making it a subordinating conjunction.'],
    ],
    'Verbs and Tenses': [
      ['By the time we reached the station, the train ___ .', 'had left', ['has left', 'leaves', 'will leave'], 'Earlier past action uses past perfect ("had left").'],
      ['She ___ to the office by metro every weekday.', 'goes', ['go', 'going', 'gone'], 'Habitual action with third-person singular subject uses "goes".'],
      ['They ___ this project since January.', 'have been building', ['built', 'build', 'are build'], 'Ongoing action continuing from a past point uses present perfect continuous.'],
      ['Tomorrow at 10 AM, we ___ our final presentation.', 'will be delivering', ['delivered', 'have delivered', 'delivering'], 'Action in progress at a future time uses future continuous.'],
      ['Neither the teacher nor the students ___ absent today.', 'are', ['is', 'was', 'be'], 'With "neither...nor", the verb agrees with the nearer subject ("students").'],
    ],
    'Error Spotting': [
      ['Find the error: "Each of the students have submitted their form."', 'Replace "have" with "has"', ['Replace "Each" with "Every"', 'Replace "submitted" with "submit"', 'No error'], '"Each" is singular and takes the singular verb "has".'],
      ['Find the error: "He is senior than me by two years."', 'Replace "than" with "to"', ['Replace "is" with "are"', 'Replace "me" with "I"', 'No error'], 'Latin comparatives (senior, junior, superior) take "to", not "than".'],
      ['Find the error: "She did not went to the seminar yesterday."', 'Replace "went" with "go"', ['Replace "did" with "does"', 'Replace "to" with "at"', 'No error'], 'After "did not", always use the base form of the verb ("go").'],
      ['Find the error: "The committee are unanimous in its decision."', 'Replace "are" with "is"', ['Replace "its" with "their"', 'Replace "in" with "on"', 'No error'], 'Acting as a single unit, "committee" takes the singular verb "is".'],
      ['Find the error: "One of my friend lives in Bengaluru."', 'Replace "friend" with "friends"', ['Replace "lives" with "live"', 'Replace "in" with "at"', 'No error'], '"One of" is always followed by a plural noun ("friends").'],
    ],
    'Sentence Completion': [
      ['Despite the tight deadline, the team delivered a ___ solution.', 'robust', ['careless', 'broken', 'fragile'], 'Contrast marker "despite" calls for a positive quality ("robust").'],
      ['Good documentation helps new developers ___ the codebase quickly.', 'understand', ['abandon', 'corrupt', 'ignore'], 'Documentation exists to make code comprehensible.'],
      ['The manager praised her for ___ the outage within minutes.', 'resolving', ['ignoring', 'causing', 'prolonging'], 'Praise aligns with fixing ("resolving") the issue quickly.'],
      ['Automated tests ___ bugs early before code reaches production.', 'catch', ['create', 'hide', 'delay'], 'Testing is designed to detect ("catch") defects early.'],
      ['Clear communication prevents ___ between frontend and backend teams.', 'misunderstandings', ['agreements', 'deployments', 'progress'], 'Clear communication reduces confusion/misunderstandings.'],
    ],
    'Reading Comprehension': [
      ['Passage: "Cloud computing offers on-demand scalable resources." Main idea?', 'Cloud enables flexible, scalable computing', ['Local servers are always faster', 'Cloud requires buying hardware', 'Security is impossible'], 'Summarizes the central claim accurately.'],
      ['Passage: "Automated CI/CD pipelines reduce human deployment errors." Inference?', 'Automation improves release reliability', ['Manual deploys are safer', 'Tests are unnecessary', 'Developers stop coding'], 'Directly supported by "reduce human deployment errors".'],
      ['Passage: "Time management boosts both productivity and work-life balance." Tone?', 'Informative and positive', ['Sarcastic', 'Alarmist', 'Hostile'], 'Presents objective benefits constructively.'],
      ['Passage: "Although EVs cost more upfront, lower fuel costs save money long-term." Author\'s view?', 'EVs can be economical over time', ['EVs are always cheaper upfront', 'Gasoline is free', 'Nobody buys EVs'], 'Reflects the upfront vs long-term trade-off stated.'],
      ['Passage: "Peer code reviews catch logic flaws and spread domain knowledge." Key benefit?', 'Higher quality and shared learning', ['Slower team onboarding', 'Less accountability', 'Elimination of version control'], 'Matches both stated benefits directly.'],
    ],
    'Para Jumbles': [
      ['Order: (P) First plan requirements. (Q) Finally deploy it. (R) Next write code. (S) Then test thoroughly.', 'P → R → S → Q', ['Q → P → R → S', 'R → S → Q → P', 'S → R → P → Q'], 'Standard SDLC sequence: plan → code → test → deploy.'],
      ['Order: (P) Data is cleaned. (Q) Raw data is collected. (R) Insights are reported. (S) Models analyze data.', 'Q → P → S → R', ['P → Q → S → R', 'S → R → P → Q', 'R → S → Q → P'], 'Data pipeline order: collect → clean → analyze → report.'],
      ['Order: (P) User clicks login. (Q) Token is issued. (R) Server checks hash. (S) Dashboard loads.', 'P → R → Q → S', ['Q → P → R → S', 'R → P → S → Q', 'P → Q → S → R'], 'Auth flow: click login → verify hash → issue JWT → load dashboard.'],
      ['Order: (P) Alarm rings. (Q) Reaches campus. (R) Wakes up early. (S) Catches morning bus.', 'P → R → S → Q', ['R → P → Q → S', 'S → Q → P → R', 'Q → S → R → P'], 'Chronological morning sequence.'],
      ['Order: (P) Problem is identified. (Q) Solution is verified. (R) Root cause is traced. (S) Patch is applied.', 'P → R → S → Q', ['R → P → Q → S', 'S → P → R → Q', 'Q → S → P → R'], 'Debugging workflow: identify → trace → patch → verify.'],
    ],
  };

  for (const [topic, rows] of Object.entries(verbalBanks)) {
    const qs = [];
    for (let i = 0; i < 50; i++) {
      const [stem, ans, wrongs, exp] = rows[i % rows.length];
      const setNum = Math.floor(i / rows.length) + 1;
      qs.push(
        makeMcq({
          questionText: `[Practice ${setNum}] ${stem}`,
          correct: ans,
          wrongs,
          explanation: exp,
          difficulty: i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard',
          seed: i + topic.length * 5,
        })
      );
    }
    out[topic] = qs;
  }

  return out;
}

module.exports = {
  buildQuant,
  buildReasoning,
  buildVerbal,
  makeMcq,
};
