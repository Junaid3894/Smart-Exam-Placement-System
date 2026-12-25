const ExamAttempt = require('../models/ExamAttempt');
const Result = require('../models/Result');
const { Notification } = require('../models/Extras');
const { recordActivity } = require('./streakService');
const { awardPoints } = require('./rewardService');

/**
 * Pure evaluation engine implementing Section 12.1 scoring rules (BR-09, BR-10).
 * Separated from DB I/O so business rules are 100% unit-testable.
 */
function evaluateAttemptSnapshot({
  questionSnapshot = [],
  answers = [],
  negativeMarking = false,
  negativeMarksPerQuestion = 0,
  passingMarks = 0,
  fallbackTotalMarks = 1,
}) {
  const answerMap = new Map(
    answers.map((a) => [String(a.questionId), a])
  );

  let obtainedMarks = 0;
  let totalMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const sectionBuckets = new Map();
  const topicBuckets = new Map();
  const questionReview = [];
  const answeredQuestionIds = [];

  for (const q of questionSnapshot) {
    const qMarks = Number(q.marks) || 1;
    totalMarks += qMarks;

    const sectionName = q.sectionName || 'General';
    const topicName = q.topicName || 'General';

    if (!sectionBuckets.has(sectionName)) {
      sectionBuckets.set(sectionName, {
        sectionName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        obtainedMarks: 0,
        maxMarks: 0,
      });
    }
    const sec = sectionBuckets.get(sectionName);
    sec.total += 1;
    sec.maxMarks += qMarks;

    if (!topicBuckets.has(topicName)) {
      topicBuckets.set(topicName, {
        topicName,
        total: 0,
        correct: 0,
        incorrect: 0,
        accuracy: 0,
      });
    }
    const top = topicBuckets.get(topicName);
    top.total += 1;

    const ans = answerMap.get(String(q.questionId));
    const selected = ans ? ans.selectedAnswer : null;
    const isAttempted = selected !== null && selected !== undefined && String(selected).trim() !== '';

    let isCorrect = false;
    let marksAwarded = 0;

    if (!isAttempted) {
      unattemptedCount += 1;
    } else {
      answeredQuestionIds.push(q.questionId);
      sec.attempted += 1;
      const correctVal = String(q.correctAnswer).trim().toLowerCase();
      const selectedVal = String(selected).trim().toLowerCase();
      isCorrect = correctVal === selectedVal;

      if (isCorrect) {
        correctCount += 1;
        sec.correct += 1;
        top.correct += 1;
        marksAwarded = qMarks;
      } else {
        incorrectCount += 1;
        sec.incorrect += 1;
        top.incorrect += 1;
        if (negativeMarking) {
          const penalty = Number(q.negativeMarks) > 0
            ? Number(q.negativeMarks)
            : Number(negativeMarksPerQuestion) || 0;
          marksAwarded = -penalty;
        }
      }
    }

    sec.obtainedMarks = Number((sec.obtainedMarks + marksAwarded).toFixed(2));
    obtainedMarks = Number((obtainedMarks + marksAwarded).toFixed(2));

    questionReview.push({
      questionId: q.questionId,
      questionText: q.questionText,
      sectionName,
      topicName,
      difficulty: q.difficulty,
      options: q.options,
      selectedAnswer: isAttempted ? selected : null,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation || '',
      marksAwarded,
      maxMarks: qMarks,
    });
  }

  const clampedObtained = Math.max(0, obtainedMarks);
  const maxMarks = totalMarks > 0 ? totalMarks : fallbackTotalMarks || 1;
  const percentage = Number(((clampedObtained / maxMarks) * 100).toFixed(2));
  const resultStatus = clampedObtained >= (passingMarks || 0) ? 'Pass' : 'Fail';

  const topicAnalysis = Array.from(topicBuckets.values()).map((t) => ({
    ...t,
    accuracy: t.correct + t.incorrect > 0 ? Number(((t.correct / (t.correct + t.incorrect)) * 100).toFixed(1)) : 0,
  }));

  return {
    obtainedMarks: clampedObtained,
    rawObtainedMarks: obtainedMarks,
    totalMarks: maxMarks,
    percentage,
    resultStatus,
    correctCount,
    incorrectCount,
    unattemptedCount,
    sectionAnalysis: Array.from(sectionBuckets.values()),
    topicAnalysis,
    questionReview,
    answeredQuestionIds,
  };
}

/**
 * Finalizes an ExamAttempt idempotently using its immutable questionSnapshot (BR-08, BR-09, BR-10).
 * Safe against concurrent / duplicate submission requests (TC-012).
 */
async function finalizeAttempt(attemptId, { status = 'Submitted', autoSubmittedByViolation = false, now = new Date() } = {}) {
  // Atomically flip InProgress -> target status so duplicate submissions are rejected
  const updateSet = { status, submittedAt: now };
  if (autoSubmittedByViolation) updateSet.autoSubmittedByViolation = true;
  const lockedAttempt = await ExamAttempt.findOneAndUpdate(
    { _id: attemptId, status: 'InProgress' },
    { $set: updateSet },
    { new: true }
  ).select('+questionSnapshot.correctAnswer');

  if (!lockedAttempt) {
    // Check if already finalized
    const existingAttempt = await ExamAttempt.findById(attemptId).lean();
    if (!existingAttempt) return { notFound: true };
    const existingResult = await Result.findOne({ attemptId }).lean();
    return { alreadySubmitted: true, attempt: existingAttempt, result: existingResult };
  }

  const evalResult = evaluateAttemptSnapshot({
    questionSnapshot: lockedAttempt.questionSnapshot,
    answers: lockedAttempt.answers,
    negativeMarking: lockedAttempt.negativeMarking,
    negativeMarksPerQuestion: lockedAttempt.negativeMarksPerQuestion,
    passingMarks: lockedAttempt.passingMarks,
    fallbackTotalMarks: lockedAttempt.totalMarks,
  });

  const {
    obtainedMarks: clampedObtained,
    totalMarks: maxMarks,
    percentage,
    resultStatus,
    correctCount,
    incorrectCount,
    unattemptedCount,
    sectionAnalysis,
    topicAnalysis,
    questionReview,
    answeredQuestionIds,
  } = evalResult;

  const timeSpentSeconds = Math.max(
    0,
    Math.min(
      lockedAttempt.durationMinutes * 60,
      Math.round((now.getTime() - lockedAttempt.startedAt.getTime()) / 1000)
    )
  );

  const isPublished = lockedAttempt.kind === 'mock' || lockedAttempt.resultVisibility === 'Immediate';

  lockedAttempt.obtainedMarks = clampedObtained;
  await lockedAttempt.save();

  const result = await Result.create({
    attemptId: lockedAttempt._id,
    studentId: lockedAttempt.studentId,
    kind: lockedAttempt.kind,
    examId: lockedAttempt.examId,
    mockTestId: lockedAttempt.mockTestId,
    title: lockedAttempt.title,
    obtainedMarks: clampedObtained,
    totalMarks: maxMarks,
    passingMarks: lockedAttempt.passingMarks || 0,
    percentage,
    resultStatus,
    correctCount,
    incorrectCount,
    unattemptedCount,
    timeSpentSeconds,
    fullscreenExits: lockedAttempt.fullscreenExits || 0,
    autoSubmittedByViolation: Boolean(autoSubmittedByViolation || lockedAttempt.autoSubmittedByViolation),
    sectionAnalysis,
    topicAnalysis,
    questionReview,
    isPublished,
    publishedAt: isPublished ? now : null,
  });

  // Update daily streak with submitted test questions (FR-150)
  if (answeredQuestionIds.length > 0) {
    await recordActivity(lockedAttempt.studentId, answeredQuestionIds, {
      testSubmitted: true,
      now,
    });
  }

  // Award completion reward points (idempotent per attempt)
  await awardPoints({
    studentId: lockedAttempt.studentId,
    points: lockedAttempt.kind === 'exam' ? 30 : 20,
    type: lockedAttempt.kind === 'exam' ? 'exam_complete' : 'mock_complete',
    description: `Completed ${lockedAttempt.kind === 'exam' ? 'examination' : 'mock test'}: ${lockedAttempt.title}`,
    referenceKey: `attempt:${lockedAttempt._id}`,
  });

  await Notification.create({
    userId: lockedAttempt.studentId,
    title: isPublished ? 'Result Published' : 'Submission Recorded',
    message: isPublished
      ? `Your result for "${lockedAttempt.title}" is available (${percentage}% — ${resultStatus}).`
      : `Your attempt for "${lockedAttempt.title}" has been submitted. Results will appear after teacher approval.`,
    type: 'result',
  });

  return {
    alreadySubmitted: false,
    attempt: lockedAttempt,
    result,
  };
}

/**
 * Checks if an InProgress attempt has expired on the server and auto-submits it if so.
 */
async function autoSubmitIfExpired(attempt) {
  if (!attempt || attempt.status !== 'InProgress') return null;
  if (Date.now() >= new Date(attempt.expiresAt).getTime()) {
    return finalizeAttempt(attempt._id, { status: 'AutoSubmitted', now: new Date() });
  }
  return null;
}

module.exports = { evaluateAttemptSnapshot, finalizeAttempt, autoSubmitIfExpired };
