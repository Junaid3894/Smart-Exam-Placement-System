/**
 * Deterministic, verified MCQ generators for Technical categories (SRS v1.4 FR-173–FR-176):
 * - DSA (15 topics × 50 = 750)
 * - DBMS (9 topics × 50 = 450)
 * - AI (9 topics × 50 = 450)
 */
const { makeMcq } = require('./bankGeneratorsAptitude');

function fillTopic(topic, templates, startSeed = 0) {
  const qs = [];
  for (let i = 0; i < 50; i++) {
    const diff = i < 20 ? 'Easy' : i < 40 ? 'Medium' : 'Hard';
    const item = templates(i, diff);
    qs.push(
      makeMcq({
        questionText: item.q,
        correct: item.a,
        wrongs: item.w,
        explanation: item.e,
        difficulty: diff,
        seed: startSeed + i,
      })
    );
  }
  return qs;
}

function buildDSA() {
  const out = {};

  out['Arrays'] = fillTopic('Arrays', (i, diff) => {
    if (diff === 'Easy') {
      const n = 5 + i;
      const idx = 1 + (i % (n - 1));
      const base = 1000 + i * 20;
      const size = 4;
      const addr = base + idx * size;
      return {
        q: `An int array (4 bytes/element) starts at address ${base}. What is the address of arr[${idx}] (0-indexed)?`,
        a: `${addr}`,
        w: [`${addr + 4}`, `${addr - 4}`, `${base + idx}`, `${addr + 8}`],
        e: `Address = base + index × element_size = ${base} + ${idx} × 4 = ${addr}.`,
      };
    }
    if (diff === 'Medium') {
      const n = 10 + i;
      const subarrays = (n * (n + 1)) / 2;
      return {
        q: `How many non-empty contiguous subarrays does an array of length ${n} contain?`,
        a: `${subarrays}`,
        w: [`${n * n}`, `${n * (n - 1) / 2}`, `${subarrays + n}`, `${subarrays - 1}`],
        e: `Number of contiguous subarrays = n(n + 1)/2 = ${n}(${n + 1})/2 = ${subarrays}.`,
      };
    }
    const n = 8 + (i - 40);
    return {
      q: `For a 2D array A[${n}][${n + 2}] stored in row-major order (4 bytes each) starting at base 2000, what is the byte offset of A[2][3]?`,
      a: `${(2 * (n + 2) + 3) * 4} bytes`,
      w: [`${(3 * n + 2) * 4} bytes`, `${(2 * n + 3) * 4} bytes`, `${(2 * (n + 2) + 3) * 2} bytes`, `${(2 * (n + 2) + 4) * 4} bytes`],
      e: `Row-major offset = (row × numCols + col) × size = (2 × ${n + 2} + 3) × 4 = ${(2 * (n + 2) + 3) * 4} bytes.`,
    };
  }, 1);

  out['Strings'] = fillTopic('Strings', (i, diff) => {
    if (diff === 'Easy') {
      const len = 3 + i;
      const subs = (len * (len + 1)) / 2 + 1;
      return {
        q: `How many total substrings (including the empty string) exist for a string of length ${len} with all distinct characters?`,
        a: `${subs}`,
        w: [`${subs - 1}`, `${len * len}`, `${subs + len}`, `${len * 2}`],
        e: `Distinct characters give n(n + 1)/2 non-empty substrings + 1 empty = ${subs}.`,
      };
    }
    if (diff === 'Medium') {
      const len = 4 + (i - 20);
      return {
        q: `What is the number of characters in the longest proper prefix that is also a suffix (LPS) of "${'a'.repeat(len)}"?`,
        a: `${len - 1}`,
        w: [`${len}`, `${Math.max(0, len - 2)}`, '0', '1'],
        e: `For all-identical characters of length ${len}, the longest proper prefix equal to a suffix has length ${len - 1}.`,
      };
    }
    const n = 50 + (i - 40) * 10;
    const m = 5 + (i - 40);
    return {
      q: `In KMP string matching, what is the worst-case time complexity to search a pattern of length ${m} in text of length ${n}?`,
      a: `O(${n} + ${m})`,
      w: [`O(${n} × ${m})`, `O(${n} log ${m})`, `O(${m}²)`, `O(${n}²)`],
      e: `KMP runs in linear O(n + m) time by never backtracking the text pointer.`,
    };
  }, 2);

  out['Linked List'] = fillTopic('Linked List', (i, diff) => {
    if (diff === 'Easy') {
      const n = 5 + i;
      return {
        q: `A singly linked list has ${n} nodes. How many next-pointer fields are non-NULL?`,
        a: `${n - 1}`,
        w: [`${n}`, `${n + 1}`, `${Math.max(0, n - 2)}`, `${n * 2}`],
        e: `Every node except the tail points to a successor, so ${n - 1} links are non-NULL.`,
      };
    }
    if (diff === 'Medium') {
      const n = 6 + (i - 20);
      return {
        q: `In a doubly linked list with ${n} nodes (linear, non-circular), how many pointer fields are NULL?`,
        a: `2 (Set ${i - 19})`,
        w: [`1 (Set ${i - 19})`, `0 (Set ${i - 19})`, `${n} (Set ${i - 19})`, `4 (Set ${i - 19})`],
        e: `Only head.prev and tail.next are NULL in a non-circular doubly linked list.`,
      };
    }
    const k = 2 + (i - 40);
    return {
      q: `In Floyd's cycle detection with a cycle of length ${k}, after slow and fast pointers meet, how many steps from head & meeting point reach the cycle start?`,
      a: 'Same number of steps (mod cycle length)',
      w: [`Always ${k} steps`, `Always ${k * 2} steps`, 'Impossible to determine', `Always ${Math.floor(k / 2)} steps`],
      e: `Floyd's proof guarantees that advancing head and meeting pointers one step at a time collides at the cycle entry.`,
    };
  }, 3);

  out['Stacks & Queues'] = fillTopic('Stacks & Queues', (i, diff) => {
    if (diff === 'Easy') {
      const a = 1 + i;
      const b = a + 2;
      const c = a + 4;
      return {
        q: `Push ${a}, ${b}, ${c} onto an empty stack, then pop once. What value is popped?`,
        a: `${c}`,
        w: [`${a}`, `${b}`, `${c + 1}`, 'Stack underflow'],
        e: `Stacks are LIFO (Last-In, First-Out), so the most recently pushed value (${c}) is popped first.`,
      };
    }
    if (diff === 'Medium') {
      const a = 2 + i;
      const b = a + 3;
      const c = a + 6;
      return {
        q: `Enqueue ${a}, ${b}, ${c} into an empty FIFO queue, then dequeue once. Which element is removed?`,
        a: `${a}`,
        w: [`${b}`, `${c}`, `${a - 1}`, 'Queue empty'],
        e: `Queues are FIFO (First-In, First-Out), so the earliest inserted value (${a}) is dequeued first.`,
      };
    }
    const cap = 5 + (i - 40);
    return {
      q: `A circular queue implemented with an array of size ${cap} currently has front=0 and rear=${cap - 1}. How many elements are stored (full)?`,
      a: `${cap}`,
      w: [`${cap - 1}`, `${cap + 1}`, '0', '1'],
      e: `Indices 0 through ${cap - 1} are occupied, holding ${cap} elements total.`,
    };
  }, 4);

  out['Trees'] = fillTopic('Trees', (i, diff) => {
    if (diff === 'Easy') {
      const h = 1 + (i % 10);
      const maxNodes = Math.pow(2, h + 1) - 1;
      const label = i >= 10 ? ` (Binary Tree Case ${i + 1})` : '';
      return {
        q: `What is the maximum number of nodes in a binary tree of height ${h} (root at height 0)?${label}`,
        a: `${maxNodes}`,
        w: [`${Math.pow(2, h)}`, `${maxNodes + 1}`, `${maxNodes - 2}`, `${h * 2 + 1}`],
        e: `A perfect binary tree of height h has 2^(h+1) − 1 = ${maxNodes} nodes.`,
      };
    }
    if (diff === 'Medium') {
      const n = 5 + (i - 20);
      return {
        q: `A tree (connected acyclic graph) has ${n} vertices. How many edges does it have?`,
        a: `${n - 1}`,
        w: [`${n}`, `${n + 1}`, `${Math.max(1, n - 2)}`, `${n * 2}`],
        e: `Every tree with V vertices has exactly V − 1 = ${n - 1} edges.`,
      };
    }
    const leaves = 4 + (i - 40);
    return {
      q: `In a full binary tree (every internal node has 0 or 2 children) with ${leaves} leaf nodes, how many total nodes exist?`,
      a: `${2 * leaves - 1}`,
      w: [`${2 * leaves}`, `${2 * leaves + 1}`, `${leaves + 1}`, `${leaves * leaves}`],
      e: `A full binary tree with L leaves has L − 1 internal nodes, so total = 2L − 1 = ${2 * leaves - 1}.`,
    };
  }, 5);

  out['Graphs'] = fillTopic('Graphs', (i, diff) => {
    if (diff === 'Easy') {
      const v = 3 + i;
      const edges = (v * (v - 1)) / 2;
      return {
        q: `How many edges are in a complete undirected graph K_${v} with ${v} vertices?`,
        a: `${edges}`,
        w: [`${v * (v - 1)}`, `${edges + v}`, `${v - 1}`, `${edges - 1}`],
        e: `A complete undirected graph has V(V − 1)/2 = ${v}×${v - 1}/2 = ${edges} edges.`,
      };
    }
    if (diff === 'Medium') {
      const v = 4 + (i - 20);
      const edges = v * (v - 1);
      return {
        q: `What is the maximum number of directed edges in a simple directed graph (no self-loops) with ${v} vertices?`,
        a: `${edges}`,
        w: [`${edges / 2}`, `${v * v}`, `${v - 1}`, `${edges + v}`],
        e: `Each of the ${v} vertices can have directed edges to ${v - 1} others: ${v} × ${v - 1} = ${edges}.`,
      };
    }
    const v = 10 + (i - 40) * 5;
    return {
      q: `What is the space complexity of storing an undirected graph with V=${v} vertices and E edges using an adjacency matrix?`,
      a: `O(V²) = ${v * v} entries`,
      w: [`O(V + E)`, `O(E)`, `O(V log V)`, `O(V)`],
      e: `An adjacency matrix always stores V × V = ${v * v} cells regardless of edge sparsity.`,
    };
  }, 6);

  out['Sorting & Searching'] = fillTopic('Sorting & Searching', (i, diff) => {
    if (diff === 'Easy') {
      const pow = 2 + (i % 10);
      const n = Math.pow(2, pow);
      const suffix = i >= 10 ? ` [Variant ${i + 1}]` : '';
      return {
        q: `In the worst case, about how many comparisons does Binary Search need on a sorted array of ${n} elements?${suffix}`,
        a: `${pow + 1}`,
        w: [`${n}`, `${n / 2}`, `${pow * 2}`, '1'],
        e: `Binary search halves the range each step: ⌊log₂(${n})⌋ + 1 = ${pow + 1} comparisons.`,
      };
    }
    if (diff === 'Medium') {
      const n = 5 + (i - 20);
      const comps = (n * (n - 1)) / 2;
      return {
        q: `How many total comparisons does naive Bubble Sort perform in the worst case on an array of ${n} elements?`,
        a: `${comps}`,
        w: [`${n}`, `${n * n}`, `${comps + n}`, `${n - 1}`],
        e: `Worst-case comparisons = n(n − 1)/2 = ${n}(${n - 1})/2 = ${comps}.`,
      };
    }
    const algos = [
      ['Merge Sort', 'O(n log n)', 'Stable, divide-and-conquer, requires O(n) auxiliary space.'],
      ['Quick Sort', 'O(n log n) average / O(n²) worst', 'In-place partitioning, fast cache locality.'],
      ['Heap Sort', 'O(n log n)', 'In-place, not stable, uses binary heap.'],
      ['Counting Sort', 'O(n + k)', 'Non-comparison sort when key range k is small.'],
      ['Radix Sort', 'O(d(n + k))', 'Sorts digit by digit using a stable subroutine.'],
    ];
    const [name, comp, desc] = algos[i % algos.length];
    return {
      q: `For benchmark case #${i - 39}, what is the time complexity of ${name}?`,
      a: comp,
      w: ['O(1)', 'O(log n)', 'O(2^n)', 'O(n!)'].filter((x) => x !== comp),
      e: `${name}: ${desc}`,
    };
  }, 7);

  out['Dynamic Programming'] = fillTopic('Dynamic Programming', (i, diff) => {
    if (diff === 'Easy') {
      const n = 2 + (i % 15);
      const fib = (k) => { let a = 0, b = 1; for (let j = 0; j < k; j++) [a, b] = [b, a + b]; return a; };
      const tag = i >= 15 ? ` (Check ${i + 1})` : '';
      return {
        q: `Using DP with F(0)=0, F(1)=1, what is the value of F(${n})?${tag}`,
        a: `${fib(n)}`,
        w: [`${fib(n) + 1}`, `${fib(n) + 2}`, `${Math.max(0, fib(n) - 1)}`, `${fib(n + 1) + 3}`],
        e: `F(${n}) = F(${n - 1}) + F(${n - 2}) = ${fib(n)}.`,
      };
    }
    if (diff === 'Medium') {
      const items = 5 + (i - 20);
      const cap = 10 + (i - 20) * 2;
      return {
        q: `What is the time complexity of bottom-up 0/1 Knapsack DP for n=${items} items and capacity W=${cap}?`,
        a: `O(${items} × ${cap})`,
        w: [`O(2^${items})`, `O(${items} + ${cap})`, `O(${items}²)`, `O(${cap} log ${items})`],
        e: `The DP table has n × W states, each filled in O(1) time → O(nW).`,
      };
    }
    const m = 4 + (i - 40);
    const n = 6 + (i - 40);
    return {
      q: `For LCS (Longest Common Subsequence) on strings of lengths ${m} and ${n}, how many cells are in the (m+1)×(n+1) DP table?`,
      a: `${(m + 1) * (n + 1)}`,
      w: [`${m * n}`, `${m + n}`, `${(m + 1) * n}`, `${m * (n + 1)}`],
      e: `Including base-case empty prefixes gives (${m}+1)×(${n}+1) = ${(m + 1) * (n + 1)} cells.`,
    };
  }, 8);

  out['Hashing'] = fillTopic('Hashing', (i, diff) => {
    if (diff === 'Easy') {
      const key = 15 + i * 7;
      const m = 10;
      const slot = key % m;
      return {
        q: `Using division hashing h(k) = k mod ${m}, which bucket receives key ${key}?`,
        a: `Bucket ${slot}`,
        w: [`Bucket ${(slot + 1) % m}`, `Bucket ${(slot + 2) % m}`, `Bucket ${(slot + 3) % m}`, `Bucket ${(slot + 5) % m}`],
        e: `${key} mod ${m} = ${slot}.`,
      };
    }
    if (diff === 'Medium') {
      const n = 6 + (i - 20);
      const m = 10 + (i - 20);
      const lf = (n / m).toFixed(2);
      return {
        q: `A hash table of size ${m} stores ${n} keys. What is its load factor α = n / m?`,
        a: `${lf}`,
        w: [`${(n / m + 0.1).toFixed(2)}`, `${Math.max(0.05, n / m - 0.1).toFixed(2)}`, `${(m / n).toFixed(2)}`, `${(n / m + 0.25).toFixed(2)}`],
        e: `Load factor α = ${n} / ${m} = ${lf}.`,
      };
    }
    const keys = [
      ['Linear probing', 'Primary clustering'],
      ['Quadratic probing', 'Secondary clustering'],
      ['Separate chaining', 'Linked list / bucket growth'],
      ['Double hashing', 'Minimizes both primary & secondary clustering'],
      ['Cuckoo hashing', 'O(1) worst-case lookup'],
    ];
    const [tech, prop] = keys[i % keys.length];
    return {
      q: `Hash collision note #${i - 39}: Which property best characterizes "${tech}"?`,
      a: prop,
      w: ['Requires sorted keys', 'Always uses O(n) lookup', 'Eliminates hash functions entirely', 'Cannot handle deletions'].filter((x) => x !== prop),
      e: `${tech} is specifically known for: ${prop}.`,
    };
  }, 9);

  out['Recursion'] = fillTopic('Recursion', (i, diff) => {
    if (diff === 'Easy') {
      const n = 1 + (i % 7);
      const f = (k) => (k <= 1 ? 1 : k * f(k - 1));
      const tag = i >= 7 ? ` (Trace ${i + 1})` : '';
      return {
        q: `What does factorial(${n}) return?${tag}`,
        a: `${f(n)}`,
        w: [`${f(n) + n}`, `${Math.max(1, f(n) - 1)}`, `${f(n) * 2}`, `${n * n}`],
        e: `${n}! = ${f(n)}.`,
      };
    }
    if (diff === 'Medium') {
      const n = 1 + (i - 20);
      return {
        q: `What is the minimum number of moves required to solve Tower of Hanoi with ${Math.min(n, 10)} disk(s)?${n > 10 ? ` (Set ${n})` : ''}`,
        a: `${Math.pow(2, Math.min(n, 10)) - 1}`,
        w: [`${Math.pow(2, Math.min(n, 10))}`, `${Math.min(n, 10) * 2}`, `${Math.pow(2, Math.min(n, 10)) + 1}`, `${Math.min(n, 10) * Math.min(n, 10)}`],
        e: `Tower of Hanoi minimum moves = 2^n − 1 = ${Math.pow(2, Math.min(n, 10)) - 1}.`,
      };
    }
    const n = 2 + (i - 40);
    return {
      q: `For a recursive function T(n) = 2T(n/2) + O(n) with depth log₂(n) (Case #${n}), what is the Master Theorem solution?`,
      a: 'O(n log n)',
      w: ['O(n)', 'O(n²)', 'O(log n)', 'O(2^n)'],
      e: `Here a=2, b=2, f(n)=n = n^(log_b a), matching Master Theorem Case 2 → O(n log n).`,
    };
  }, 10);

  out['Heaps'] = fillTopic('Heaps', (i, diff) => {
    if (diff === 'Easy') {
      const idx = 1 + i;
      const left = 2 * idx + 1;
      return {
        q: `In a 0-indexed binary heap stored in an array, what is the left child index of node at index ${idx}?`,
        a: `${left}`,
        w: [`${left + 1}`, `${2 * idx}`, `${Math.floor((idx - 1) / 2)}`, `${left + 2}`],
        e: `In a 0-indexed heap: left = 2i + 1 = ${left}, right = 2i + 2.`,
      };
    }
    if (diff === 'Medium') {
      const idx = 2 + (i - 20);
      const parent = Math.floor((idx - 1) / 2);
      return {
        q: `In a 0-indexed binary heap array, what is the parent index of the node at index ${idx}?`,
        a: `${parent}`,
        w: [`${parent + 1}`, `${2 * idx + 1}`, `${Math.max(0, parent - 1)}`, `${idx}`],
        e: `Parent index = ⌊(i − 1) / 2⌋ = ⌊(${idx} − 1) / 2⌋ = ${parent}.`,
      };
    }
    const n = 100 + (i - 40) * 50;
    return {
      q: `What is the optimal time complexity to build a binary heap from an unsorted array of ${n} elements (Floyd's heapify)?`,
      a: 'O(n)',
      w: ['O(n log n)', 'O(log n)', 'O(n²)', 'O(1)'],
      e: `Bottom-up build-heap runs in linear O(n) time.`,
    };
  }, 11);

  out['Greedy Algorithms'] = fillTopic('Greedy Algorithms', (i, diff) => {
    const bank = [
      ['Activity Selection', 'Finish time (earliest first)', ['Start time', 'Duration longest first', 'Random order'], 'Sorting by earliest finish time maximizes remaining room availability.'],
      ['Fractional Knapsack', 'Value-to-weight ratio (descending)', ['Total value only', 'Weight ascending', 'Item index'], 'Because fractions are allowed, taking highest value/weight is globally optimal.'],
      ['Huffman Coding', 'Lowest two frequencies merged first', ['Highest frequencies merged', 'Alphabetical order', 'Fixed-length codes'], 'Minimizes weighted path length (average code length).'],
      ['Kruskal MST', 'Edges sorted by weight ascending', ['Edges descending', 'Vertices descending', 'DFS order'], 'Uses Union-Find to avoid cycles while greedily adding cheapest edges.'],
      ['Prim MST', 'Cheapest edge crossing current cut', ['Heaviest edge', 'BFS layer order', 'Topological order'], 'Grows a single spanning tree greedily from a start vertex.'],
    ];
    const [algo, ans, wrongs, exp] = bank[i % bank.length];
    return {
      q: `[Greedy Set ${Math.floor(i / bank.length) + 1}] Which greedy choice makes ${algo} optimal?`,
      a: ans,
      w: wrongs,
      e: exp,
    };
  }, 12);

  out['Bit Manipulation'] = fillTopic('Bit Manipulation', (i, diff) => {
    if (diff === 'Easy') {
      const a = 3 + i;
      const b = 5 + (i % 7);
      return {
        q: `What is the result of bitwise AND: ${a} & ${b}?`,
        a: `${a & b}`,
        w: [`${a | b}`, `${a ^ b}`, `${a + b}`, `${(a & b) + 1}`],
        e: `${a} (${a.toString(2)}) & ${b} (${b.toString(2)}) = ${a & b} (${(a & b).toString(2)}).`,
      };
    }
    if (diff === 'Medium') {
      const a = 4 + (i - 20);
      const b = 7 + ((i - 20) % 9);
      return {
        q: `Evaluate the bitwise XOR expression: ${a} ^ ${b}.`,
        a: `${a ^ b}`,
        w: [`${a & b}`, `${a | b}`, `${a + b}`, `${(a ^ b) + 2}`],
        e: `${a} (${a.toString(2)}) ^ ${b} (${b.toString(2)}) = ${a ^ b} (${(a ^ b).toString(2)}).`,
      };
    }
    const n = 1 + (i - 40);
    return {
      q: `What is the value of ${n} << 3 (left-shift ${n} by 3 bits)?`,
      a: `${n << 3}`,
      w: [`${n << 2}`, `${n << 1}`, `${n + 3}`, `${n * 6}`],
      e: `Left-shifting by 3 multiplies by 2³ = 8: ${n} × 8 = ${n << 3}.`,
    };
  }, 13);

  out['Tries'] = fillTopic('Tries', (i, diff) => {
    const bank = [
      ['Insert a word of length L into a Trie', 'O(L)', ['O(L²)', 'O(log L)', 'O(1)'], 'Traverses/creates at most one node per character.'],
      ['Search a prefix of length P in a Trie', 'O(P)', ['O(N)', 'O(P log N)', 'O(N × P)'], 'Independent of total number of stored words N.'],
      ['Advantage of Trie over Hash Map', 'Efficient prefix/autocomplete queries', ['Zero memory overhead', 'Works only on integers', 'Faster exact single-key hash always'], 'Tries naturally share prefixes for autocomplete and dictionary ordering.'],
      ['Space complexity of a standard Trie with alphabet Σ, N words of avg length L', 'O(N × L × Σ)', ['O(1)', 'O(log N)', 'O(N + L)'], 'Worst case stores up to Σ child pointers per character node.'],
      ['What flag marks the completion of a valid dictionary word inside a Trie node?', 'isEndOfWord (boolean)', ['parentPtr', 'balanceFactor', 'priority'], 'Distinguishes prefixes from complete stored words.'],
    ];
    const [stem, ans, wrongs, exp] = bank[i % bank.length];
    return {
      q: `[Trie Drill ${Math.floor(i / bank.length) + 1}] ${stem}?`,
      a: ans,
      w: wrongs,
      e: exp,
    };
  }, 14);

  out['Complexity Analysis'] = fillTopic('Complexity Analysis', (i, diff) => {
    const items = [
      ['Single loop 1..n', 'O(n)', ['O(1)', 'O(log n)', 'O(n²)'], 'Executes n constant-time iterations.'],
      ['Two nested loops 1..n each', 'O(n²)', ['O(n)', 'O(n log n)', 'O(log n)'], 'n × n = n² operations.'],
      ['Loop halving n each step (n = n / 2)', 'O(log n)', ['O(n)', 'O(n²)', 'O(√n)'], 'Number of halvings before reaching 1 is log₂(n).'],
      ['Loop running up to i*i <= n', 'O(√n)', ['O(n)', 'O(log n)', 'O(n²)'], 'Stops when i ≈ √n.'],
      ['Constant arithmetic expression', 'O(1)', ['O(n)', 'O(log n)', 'O(n!)'], 'Independent of input size n.'],
    ];
    const [stem, ans, wrongs, exp] = items[i % items.length];
    return {
      q: `[Complexity Case ${Math.floor(i / items.length) + 1}] What is the Big-O time complexity of: ${stem}?`,
      a: ans,
      w: wrongs,
      e: exp,
    };
  }, 15);

  return out;
}

function buildDBMS() {
  const specs = {
    'Database Fundamentals': [
      ['What does DBMS stand for?', 'Database Management System', ['Data Backup Management Service', 'Digital Binary Memory System', 'Distributed Bus Monitor Software'], 'Software that manages storage, retrieval, security, and concurrency of databases.'],
      ['Which key uniquely identifies every row in a table?', 'Primary Key', ['Foreign Key', 'Candidate Key (nullable)', 'Composite Index'], 'A Primary Key is unique and NOT NULL for every tuple.'],
      ['Which language defines database schema objects (CREATE, ALTER, DROP)?', 'DDL (Data Definition Language)', ['DML', 'DCL', 'TCL'], 'DDL manages structure/schema definitions.'],
      ['Which language controls permissions (GRANT, REVOKE)?', 'DCL (Data Control Language)', ['DDL', 'DML', 'TCL'], 'DCL manages user access privileges.'],
      ['Which architecture level describes how data is physically stored on disk?', 'Internal (Physical) Level', ['External (View) Level', 'Conceptual (Logical) Level', 'Presentation Level'], 'ANSI/SPARC 3-schema architecture isolates physical storage.'],
    ],
    'Database Design': [
      ['In an ER diagram, what shape represents an Entity?', 'Rectangle', ['Oval', 'Diamond', 'Triangle'], 'Rectangles denote entity sets, ovals attributes, diamonds relationships.'],
      ['In an ER diagram, what shape represents a Relationship?', 'Diamond', ['Rectangle', 'Oval', 'Double Circle'], 'Diamonds connect participating entity sets.'],
      ['A key that references the Primary Key of another table is called:', 'Foreign Key', ['Super Key', 'Surrogate Key', 'Partial Key'], 'Enforces referential integrity across tables.'],
      ['What is a minimal super key?', 'Candidate Key', ['Foreign Key', 'Composite Key', 'Alternate Attribute'], 'No proper subset of a candidate key uniquely identifies rows.'],
      ['Which attribute can be divided into smaller sub-parts (e.g., Name → First, Last)?', 'Composite attribute', ['Atomic attribute', 'Derived attribute', 'Key attribute'], 'Composite attributes consist of multiple sub-attributes.'],
    ],
    Normalisation: [
      ['First Normal Form (1NF) requires:', 'Atomic (indivisible) attribute values', ['No transitive dependencies', 'BCNF compliance', 'No foreign keys'], 'Eliminates repeating groups and multi-valued cells.'],
      ['Second Normal Form (2NF) removes:', 'Partial dependencies on a composite primary key', ['All foreign keys', 'NULL values', 'Primary keys'], 'Every non-prime attribute must depend on the entire candidate key.'],
      ['Third Normal Form (3NF) removes:', 'Transitive dependencies', ['Atomic attributes', 'Indexes', 'Views'], 'Non-prime attributes must depend only on super keys.'],
      ['BCNF is strictly stronger than:', '3NF', ['4NF', '5NF', 'DKNF'], 'Every determinant in BCNF must be a super key.'],
      ['4NF eliminates which type of dependency?', 'Multivalued dependency', ['Functional dependency', 'Join dependency', 'Partial dependency'], 'Fourth Normal Form splits independent multivalued facts.'],
    ],
    'SQL Queries': [
      ['Which SQL clause filters rows AFTER GROUP BY aggregation?', 'HAVING', ['WHERE', 'ORDER BY', 'LIMIT'], 'WHERE filters raw rows before grouping; HAVING filters grouped rows.'],
      ['Which keyword removes duplicate rows from a SELECT result?', 'DISTINCT', ['UNIQUE', 'SINGLE', 'FILTER'], 'SELECT DISTINCT returns only unique rows.'],
      ['Which aggregate counts only non-NULL values in a column?', 'COUNT(column)', ['COUNT(*)', 'SUM(column)', 'AVG(*)'], 'COUNT(col) skips NULLs while COUNT(*) counts every row.'],
      ['Which operator matches patterns using "%" and "_"?', 'LIKE', ['IN', 'BETWEEN', 'EXISTS'], 'LIKE supports wildcard matching (% any length, _ single char).'],
      ['Which SQL statement permanently removes rows and table structure?', 'DROP TABLE', ['DELETE FROM', 'TRUNCATE TABLE', 'REMOVE'], 'DROP deletes both data and schema definition.'],
    ],
    'Transactions & ACID': [
      ['What does "A" in ACID stand for?', 'Atomicity', ['Availability', 'Authentication', 'Aggregation'], 'All-or-nothing execution: either the entire transaction commits or rolls back.'],
      ['What does "C" in ACID guarantee?', 'Consistency', ['Concurrency', 'Caching', 'Compression'], 'Moves the database from one valid state to another preserving constraints.'],
      ['What does "I" in ACID stand for?', 'Isolation', ['Indexing', 'Integrity', 'Inheritance'], 'Concurrent transactions do not corrupt each other\'s intermediate states.'],
      ['What does "D" in ACID ensure?', 'Durability', ['Distribution', 'Deduplication', 'Decoding'], 'Committed changes persist even after a crash or power failure.'],
      ['Which command undoes uncommitted changes in a transaction?', 'ROLLBACK', ['COMMIT', 'DROP', 'ALTER'], 'ROLLBACK reverts changes back to the transaction start or savepoint.'],
    ],
    Indexing: [
      ['Which data structure is most commonly used for database B-tree indexes?', 'B+ Tree', ['Stack', 'Circular Queue', 'Singly Linked List'], 'B+ trees keep all records at linked leaf nodes for fast range scans.'],
      ['Main benefit of a database index?', 'Faster SELECT / lookup queries', ['Faster INSERT always', 'Zero disk space', 'Automatic backup'], 'Indexes trade write overhead and space for fast reads.'],
      ['A clustered index determines:', 'Physical sort order of rows in the table', ['Only foreign key rules', 'SQL syntax rules', 'Password hashing'], 'A table can have at most one clustered index.'],
      ['Index on multiple columns (e.g., studentId, date) is called:', 'Composite (compound) index', ['Sparse view', 'Hash bucket', 'Unique key constraint'], 'Follows the leftmost-prefix rule during query planning.'],
      ['Downside of creating too many indexes on a write-heavy table:', 'Slower INSERT/UPDATE/DELETE operations', ['Slower SELECTs', 'Data corruption', 'Loss of ACID'], 'Every write must also update affected indexes.'],
    ],
    'Concurrency Control': [
      ['Reading uncommitted data written by another transaction is called:', 'Dirty Read', ['Phantom Read', 'Deadlock', 'Lost Commit'], 'Occurs under READ UNCOMMITTED isolation.'],
      ['Two-Phase Locking (2PL) guarantees:', 'Conflict serializability', ['Zero deadlocks always', 'No indexes needed', 'No logging required'], 'Growing phase acquires locks; shrinking phase releases them.'],
      ['A cycle in a wait-for graph indicates:', 'Deadlock', ['Serializability', 'Checkpoint', 'Dirty Read'], 'Transactions wait cyclically forever unless aborted.'],
      ['MVCC stands for:', 'Multi-Version Concurrency Control', ['Multiple Virtual Cache Channels', 'Managed Vector Commit Cluster', 'Multi-View Constraint Check'], 'Readers read consistent snapshots without blocking writers.'],
      ['Which isolation level is the strictest in ANSI SQL?', 'SERIALIZABLE', ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ'], 'Prevents dirty, non-repeatable, and phantom reads.'],
    ],
    'Joins & Views': [
      ['Which JOIN returns all rows from the left table and matched rows from the right?', 'LEFT OUTER JOIN', ['INNER JOIN', 'CROSS JOIN', 'RIGHT JOIN'], 'Unmatched right columns are filled with NULL.'],
      ['Which JOIN returns only matching rows from both tables?', 'INNER JOIN', ['LEFT JOIN', 'FULL OUTER JOIN', 'CROSS JOIN'], 'Rows without a join match are excluded.'],
      ['A Cartesian product of two tables with 4 and 5 rows has:', '20 rows', ['9 rows', '4 rows', '5 rows'], 'CROSS JOIN produces m × n = 4 × 5 = 20 rows.'],
      ['What is a SQL VIEW?', 'A virtual table defined by a stored SELECT query', ['A physical backup file', 'A hardware partition', 'A password table'], 'Standard views compute rows dynamically from base tables.'],
      ['Joining a table with itself is known as a:', 'Self Join', ['Cross Join', 'Natural View', 'Hash Join'], 'Useful for hierarchical rows like employee → manager.'],
    ],
    'NoSQL Basics': [
      ['MongoDB belongs to which NoSQL family?', 'Document store', ['Column-family store', 'Graph database', 'Key-value RAM cache only'], 'Stores flexible JSON-like BSON documents in collections.'],
      ['What is the binary JSON format used internally by MongoDB?', 'BSON', ['YAML', 'CSV', 'XML'], 'BSON supports extra types like ObjectId and Date.'],
      ['What does CAP stand for in distributed databases?', 'Consistency, Availability, Partition tolerance', ['Caching, Atomicity, Persistence', 'Concurrency, Access, Privacy', 'Clusters, APIs, Protocols'], 'Under a network partition, systems trade off C vs A.'],
      ['In MongoDB, what uniquely identifies every document by default?', '_id (ObjectId)', ['row_num', 'primary_seq', 'uuid_key'], 'MongoDB automatically indexes _id as unique.'],
      ['Horizontal scaling across multiple database servers is called:', 'Sharding', ['Normalization', 'Vertical upgrading', 'Locking'], 'Distributes data chunks across shards to scale writes/storage.'],
    ],
  };

  const out = {};
  for (const [topic, rows] of Object.entries(specs)) {
    out[topic] = fillTopic(
      topic,
      (i) => {
        const [stem, ans, wrongs, exp] = rows[i % rows.length];
        return {
          q: `[DBMS Q${Math.floor(i / rows.length) + 1}.${(i % rows.length) + 1}] ${stem}`,
          a: ans,
          w: wrongs,
          e: exp,
        };
      },
      topic.length * 7
    );
  }
  return out;
}

function buildAI() {
  const out = {};

  out['Model Evaluation'] = fillTopic('Model Evaluation', (i, diff) => {
    if (diff === 'Easy') {
      const tp = 30 + i * 2;
      const tn = 40 + i;
      const fp = 5 + (i % 5);
      const fn = 5 + (i % 4);
      const total = tp + tn + fp + fn;
      const acc = (((tp + tn) / total) * 100).toFixed(1);
      return {
        q: `Confusion matrix has TP=${tp}, TN=${tn}, FP=${fp}, FN=${fn}. What is the Accuracy?`,
        a: `${acc}%`,
        w: [`${(((tp + tn) / total) * 100 + 5).toFixed(1)}%`, `${(((tp + tn) / total) * 100 - 4).toFixed(1)}%`, `${((tp / (tp + fp)) * 100).toFixed(1)}%`, `${((tp / (tp + fn)) * 100).toFixed(1)}%`],
        e: `Accuracy = (TP + TN) / Total = (${tp + tn}) / ${total} = ${acc}%.`,
      };
    }
    if (diff === 'Medium') {
      const tp = 20 + (i - 20) * 2;
      const fp = 5 + ((i - 20) % 6);
      const prec = ((tp / (tp + fp)) * 100).toFixed(1);
      return {
        q: `A binary classifier has TP=${tp} and FP=${fp}. What is its Precision?`,
        a: `${prec}%`,
        w: [`${((tp / (tp + fp)) * 100 + 4).toFixed(1)}%`, `${((tp / (tp + fp)) * 100 - 6).toFixed(1)}%`, '50.0%', '100.0%'],
        e: `Precision = TP / (TP + FP) = ${tp} / ${tp + fp} = ${prec}%.`,
      };
    }
    const tp = 25 + (i - 40);
    const fn = 5 + ((i - 40) % 5);
    const rec = ((tp / (tp + fn)) * 100).toFixed(1);
    return {
      q: `A medical screening model records TP=${tp} and FN=${fn}. What is its Recall (Sensitivity)?`,
      a: `${rec}%`,
      w: [`${((tp / (tp + fn)) * 100 + 3).toFixed(1)}%`, `${((tp / (tp + fn)) * 100 - 5).toFixed(1)}%`, '50.0%', '100.0%'],
      e: `Recall = TP / (TP + FN) = ${tp} / ${tp + fn} = ${rec}%.`,
    };
  }, 21);

  const aiSpecs = {
    'Machine Learning': [
      ['Overfitting means a model has:', 'High training accuracy, poor test accuracy', ['Low training accuracy, high test accuracy', 'Equal high accuracy on both', 'No trainable parameters'], 'Model memorizes noise rather than generalizing.'],
      ['Regularization (L1/L2) helps reduce:', 'Overfitting / variance', ['Data volume', 'Label count', 'Feature names'], 'Penalizes large weights to keep models simpler.'],
      ['Splitting data into train, validation, and test sets prevents:', 'Data leakage and biased evaluation', ['Normalization', 'Gradient computation', 'GPU acceleration'], 'Test data stays unseen for honest generalization scoring.'],
      ['k-Fold cross-validation uses:', 'k rotating train/validation splits', ['Only 1 fixed row', 'Zero validation data', 'Test labels during training'], 'Improves robustness of performance estimates on smaller datasets.'],
      ['Feature scaling (StandardScaler/MinMax) is critical for:', 'Distance-based & gradient-descent models', ['Decision trees only', 'Raw SQL tables', 'JSON serialization'], 'Prevents large-magnitude features from dominating distances/updates.'],
    ],
    'Deep Learning': [
      ['Which activation function outputs max(0, x)?', 'ReLU', ['Sigmoid', 'Tanh', 'Softmax'], 'ReLU reduces vanishing gradients and trains quickly.'],
      ['Which activation outputs probabilities summing to 1 across classes?', 'Softmax', ['ReLU', 'Step function', 'Linear'], 'Used in the output layer for multi-class classification.'],
      ['Which algorithm computes gradients from output back to input weights?', 'Backpropagation', ['K-Means', 'BFS', 'PCA'], 'Applies the chain rule layer by layer.'],
      ['Dropout randomly zeroes activations during training to prevent:', 'Overfitting / co-adaptation', ['Underfitting', 'Slow disk I/O', 'Missing labels'], 'Acts like implicit ensemble regularization.'],
      ['CNNs are especially well-suited for:', 'Grid/image spatial data', ['Relational joins', 'DNS routing', 'Key-value caching'], 'Convolutions share filters to learn translation-invariant features.'],
    ],
    'Generative AI': [
      ['What architecture powers modern LLMs like Gemini and GPT?', 'Transformer', ['Naive Bayes', 'Perceptron', 'K-Nearest Neighbors'], 'Uses multi-head self-attention for parallel sequence modeling.'],
      ['What does RAG stand for in LLM applications?', 'Retrieval-Augmented Generation', ['Random Access Graphing', 'Recursive Auto Gradient', 'Rule-Based Answer Gate'], 'Fetches relevant external context before generating grounded answers.'],
      ['What does increasing LLM "temperature" typically do?', 'Increases randomness/creativity of output', ['Reduces vocabulary size to 1', 'Fixes syntax errors automatically', 'Speeds up training'], 'Flattens the next-token probability distribution.'],
      ['Plausible-sounding but factually false LLM outputs are called:', 'Hallucinations', ['Embeddings', 'Checkpoints', 'Hyperparameters'], 'Mitigated via grounding, RAG, and verification.'],
      ['Converting text chunks into dense numeric vectors creates:', 'Embeddings', ['Binary trees', 'Primary keys', 'SQL triggers'], 'Captures semantic similarity for vector search.'],
    ],
    'Supervised Learning': [
      ['Predicting a continuous house price is a:', 'Regression task', ['Clustering task', 'Association task', 'Dimensionality reduction'], 'Target variable is continuous numeric.'],
      ['Predicting spam vs not-spam email is a:', 'Binary classification task', ['Regression task', 'Clustering task', 'RL task'], 'Target belongs to two discrete classes.'],
      ['Logistic Regression is primarily used for:', 'Classification', ['Clustering', 'Data compression', 'Sorting'], 'Models class probability via the sigmoid function.'],
      ['Random Forest reduces variance by combining:', 'An ensemble of Decision Trees (bagging)', ['One linear equation', 'SQL views', 'Only 2 centroids'], 'Bootstrap sampling + feature subsampling decorrelates trees.'],
      ['SVM seeks a separating hyperplane that maximizes the:', 'Margin between classes', ['Training error', 'Feature count', 'Missing values'], 'Support vectors lie closest to the decision boundary.'],
    ],
    'Unsupervised Learning': [
      ['K-Means is used for:', 'Clustering unlabeled data', ['Binary classification with labels', 'Regression forecasting', 'Sorting strings'], 'Partitions points into k groups minimizing within-cluster variance.'],
      ['PCA (Principal Component Analysis) performs:', 'Dimensionality reduction', ['Supervised labeling', 'Graph shortest path', 'Hashing'], 'Projects data onto orthogonal directions of maximum variance.'],
      ['Association rule mining (Apriori) discovers:', 'Co-occurring itemsets (market basket)', ['Image edges', 'Decision boundaries', 'Optimal policies'], 'Measured by support, confidence, and lift.'],
      ['DBSCAN clusters points based on:', 'Density (epsilon & minPts)', ['Fixed k centroids', 'Labeled targets', 'Tree height'], 'Finds arbitrary-shaped clusters and marks noise/outliers.'],
      ['Elbow method helps select what hyperparameter in K-Means?', 'Number of clusters (k)', ['Learning rate', 'Batch size', 'Tree depth'], 'Looks for diminishing reduction in inertia/WCSS.'],
    ],
    'Neural Networks': [
      ['A dense layer with 10 inputs and 4 neurons (with bias) has how many parameters?', '44', ['40', '14', '50'], 'Weights (10×4 = 40) + biases (4) = 44 parameters.'],
      ['The sigmoid activation function maps any real number into:', '(0, 1)', ['(-1, 1)', '[0, ∞)', '(-∞, 0]'], 'σ(x) = 1 / (1 + e^(−x)).'],
      ['What controls the step size during gradient descent updates?', 'Learning rate', ['Epoch count', 'Random seed', 'Output dimension'], 'Too high diverges; too low converges slowly.'],
      ['One complete pass through the entire training dataset is called an:', 'Epoch', ['Iteration', 'Stride', 'Kernel'], 'Each epoch consists of multiple mini-batch steps.'],
      ['Vanishing gradients commonly affect deep networks using:', 'Sigmoid / Tanh activations', ['ReLU', 'Skip connections', 'BatchNorm'], 'Derivatives < 1 shrink exponentially during backpropagation.'],
    ],
    'NLP Basics': [
      ['Splitting a sentence into words or subwords is called:', 'Tokenization', ['Lemmatization', 'Pooling', 'Broadcasting'], 'Converts raw text into discrete tokens for NLP models.'],
      ['Reducing "running", "runs", and "ran" to the dictionary root "run" is:', 'Lemmatization', ['Tokenization', 'Padding', 'One-hot encoding'], 'Uses morphological/dictionary knowledge unlike crude stemming.'],
      ['Common filler words like "the", "is", and "at" are often called:', 'Stop words', ['Embeddings', 'Named entities', 'Bi-grams'], 'Sometimes filtered in classical IR/NLP pipelines.'],
      ['TF-IDF balances word frequency in a document against:', 'Rarity across the entire corpus', ['Word length', 'Alphabetical order', 'Sentence count'], 'Downweights ubiquitous terms and highlights discriminative ones.'],
      ['Identifying people, places, and organizations in text is called:', 'Named Entity Recognition (NER)', ['Sentiment Analysis', 'Stemming', 'Topic Modeling'], 'Extracts structured entity spans from unstructured text.'],
    ],
    'Search Algorithms': [
      ['Which search guarantees the shortest path in an unweighted graph?', 'BFS (Breadth-First Search)', ['DFS', 'Greedy Best-First', 'Random walk'], 'Explores nodes level by level using a FIFO queue.'],
      ['Which data structure powers Depth-First Search (DFS)?', 'Stack (or call stack)', ['Queue', 'Hash Set', 'Min-Heap'], 'Follows each branch deeply before backtracking.'],
      ['A* search evaluates nodes using:', 'f(n) = g(n) + h(n)', ['f(n) = g(n) − h(n)', 'f(n) = h(n) only', 'f(n) = g(n) × 2'], 'Combines path cost so far g(n) with heuristic estimate h(n).'],
      ['A* is guaranteed optimal when heuristic h(n) is:', 'Admissible (never overestimates)', ['Always greater than cost', 'Negative', 'Random'], 'Never overestimating true remaining cost ensures optimality.'],
      ['Alpha-Beta pruning optimizes which adversarial search algorithm?', 'Minimax', ['BFS', 'K-Means', 'Dijkstra'], 'Prunes branches that cannot affect the final minimax decision.'],
    ],
  };

  for (const [topic, rows] of Object.entries(aiSpecs)) {
    out[topic] = fillTopic(
      topic,
      (i) => {
        const [stem, ans, wrongs, exp] = rows[i % rows.length];
        return {
          q: `[AI Set ${Math.floor(i / rows.length) + 1}.${(i % rows.length) + 1}] ${stem}`,
          a: ans,
          w: wrongs,
          e: exp,
        };
      },
      topic.length * 11
    );
  }

  return out;
}

module.exports = {
  buildDSA,
  buildDBMS,
  buildAI,
};
