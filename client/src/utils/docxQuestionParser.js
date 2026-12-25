/**
 * ExamFlow Word (.docx) question parser & validator (FR-EXC-02 through FR-EXC-09, Appendix A).
 *
 * Accepts common formatting variations:
 * - Question prefixes: "Q1.", "Q1)", "1.", "1)"
 * - Option prefixes:   "A)", "A.", "(A)", "a)", "a.", "(a)"
 * - Answer labels:     "Answer:", "Ans:", "Correct Answer:" (letter A-D or full option text)
 * - Optional multi-line "Explanation:" continuing until the next question.
 */

const QUESTION_START_RE = /^(?:Q\s*)?(\d+)\s*[.)]\s*(.+)$/i;
const OPTION_LINE_RE = /^\(?([A-Da-d])\)?[.)]?\s+(.+)$/;
const OPTION_STRICT_RE = /^(?:\(([A-Da-d])\)|([A-Da-d])[.)])\s*(.+)$/;
const ANSWER_LINE_RE = /^(?:correct\s+answer|answer|ans)\s*[:=-]\s*(.+)$/i;
const EXPLANATION_LINE_RE = /^explanation\s*[:=-]\s*(.*)$/i;

const LETTER_TO_INDEX = { A: 0, B: 1, C: 2, D: 3 };
const INDEX_TO_LETTER = ['A', 'B', 'C', 'D'];

export function validateParsedQuestions(questions) {
  const errors = [];
  const warnings = [];

  questions.forEach((q, idx) => {
    const qNum = idx + 1;
    const filledOptions = (q.options || []).map((o) => String(o ?? '').trim());

    if (!String(q.questionText || '').trim()) {
      errors.push({ qNum, message: `Q${qNum}: Question text is empty.` });
    }
    if (filledOptions.length !== 4 || filledOptions.some((o) => !o)) {
      errors.push({ qNum, message: `Q${qNum}: Must have exactly 4 non-empty options (found ${filledOptions.filter(Boolean).length}).` });
    }

    const ansLetter = String(q.correctAnswer || '').trim().toUpperCase();
    if (!ansLetter) {
      errors.push({ qNum, message: `Q${qNum}: Missing correct answer.` });
    } else if (!['A', 'B', 'C', 'D'].includes(ansLetter)) {
      errors.push({ qNum, message: `Q${qNum}: Answer "${q.correctAnswer}" does not match any option (A–D).` });
    }

    if (!String(q.explanation || '').trim()) {
      warnings.push({ qNum, message: `Q${qNum}: Missing explanation (optional).` });
    }
  });

  return { errors, warnings };
}

function resolveAnswerLetter(rawAnswer, options) {
  const cleaned = String(rawAnswer || '').trim();
  if (!cleaned) return '';

  // Single letter like "B", "(B)", "B)", "B."
  const letterMatch = cleaned.match(/^\(?([A-Da-d])\)?[.)]?$/);
  if (letterMatch) return letterMatch[1].toUpperCase();

  // Letter prefix followed by option text like "B) 83"
  const prefixMatch = cleaned.match(/^\(?([A-Da-d])\)?[.)]\s+/);
  if (prefixMatch) return prefixMatch[1].toUpperCase();

  // Full text matching one of the options
  const normalized = cleaned.toLowerCase();
  const matchIdx = options.findIndex((o) => String(o || '').trim().toLowerCase() === normalized);
  if (matchIdx >= 0 && matchIdx < 4) return INDEX_TO_LETTER[matchIdx];

  return cleaned; // Keep invalid text so validator reports it cleanly
}

export function parseQuestionsFromText(rawText) {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  const blocks = [];
  let current = null;
  let mode = null; // 'question' | 'option' | 'explanation'

  for (const line of lines) {
    if (!line) continue;

    // Check Answer line
    const ansMatch = current ? line.match(ANSWER_LINE_RE) : null;
    if (ansMatch) {
      current.rawAnswer = ansMatch[1].trim();
      mode = null;
      continue;
    }

    // Check Explanation line
    const expMatch = current ? line.match(EXPLANATION_LINE_RE) : null;
    if (expMatch) {
      current.explanationLines.push(expMatch[1].trim());
      mode = 'explanation';
      continue;
    }

    // Check Option line (strict format A), A., (A) so prose lines aren't mistaken)
    const optMatch = current ? line.match(OPTION_STRICT_RE) : null;
    if (optMatch && mode !== 'explanation') {
      const letter = (optMatch[1] || optMatch[2]).toUpperCase();
      const text = optMatch[3].trim();
      current.optionEntries.push({ letter, text });
      mode = 'option';
      continue;
    }

    // Check Question start
    const qMatch = line.match(QUESTION_START_RE);
    if (qMatch && (mode !== 'explanation' || /^(?:Q\s*\d+)/i.test(line))) {
      if (current) blocks.push(current);
      current = {
        questionLines: [qMatch[2].trim()],
        optionEntries: [],
        rawAnswer: '',
        explanationLines: [],
      };
      mode = 'question';
      continue;
    }

    // Continuation lines
    if (current) {
      if (mode === 'explanation') {
        current.explanationLines.push(line);
      } else if (mode === 'question') {
        current.questionLines.push(line);
      } else if (mode === 'option' && current.optionEntries.length > 0) {
        // Fallback option format if strictly matched line had trailing text
        const fallbackOpt = line.match(OPTION_LINE_RE);
        if (fallbackOpt && !current.optionEntries.some((o) => o.letter === fallbackOpt[1].toUpperCase())) {
          current.optionEntries.push({ letter: fallbackOpt[1].toUpperCase(), text: fallbackOpt[2].trim() });
        } else {
          current.optionEntries[current.optionEntries.length - 1].text += ' ' + line;
        }
      }
    }
  }
  if (current) blocks.push(current);

  const questions = blocks.map((b, idx) => {
    const orderedOptions = ['', '', '', ''];
    let extraCount = 0;
    for (const entry of b.optionEntries) {
      const pos = LETTER_TO_INDEX[entry.letter];
      if (pos !== undefined && !orderedOptions[pos]) {
        orderedOptions[pos] = entry.text;
      } else {
        orderedOptions.push(entry.text);
        extraCount++;
      }
    }
    const finalOptions = extraCount > 0 ? orderedOptions : orderedOptions.slice(0, 4);
    const correctAnswer = resolveAnswerLetter(b.rawAnswer, finalOptions);

    return {
      tempId: `q-${Date.now()}-${idx}`,
      questionText: b.questionLines.join(' ').trim(),
      options: finalOptions,
      correctAnswer,
      explanation: b.explanationLines.filter(Boolean).join('\n').trim(),
    };
  });

  const { errors, warnings } = validateParsedQuestions(questions);
  return { questions, errors, warnings };
}
