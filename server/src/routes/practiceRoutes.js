const express = require('express');
const { z } = require('zod');

const Question = require('../models/Question');
const PracticeAttempt = require('../models/PracticeAttempt');
const { Bookmark } = require('../models/Extras');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { recordActivity } = require('../services/streakService');
const { awardPoints } = require('../services/rewardService');
const { hasPremiumAccess } = require('../services/subscriptionService');

const router = express.Router();

const attemptSchema = z.object({
  questionId: z.string().min(1),
  selectedAnswer: z.string().min(1),
  timeSpent: z.coerce.number().min(0).max(3600).default(0),
});

// GET /api/practice/questions (FR-024–FR-028, BR-04: never exposes correctAnswer)
router.get(
  '/questions',
  authenticate,
  asyncHandler(async (req, res) => {
    const { categoryId, topicId, companyId, difficulty, isPYQ, year, statusFilter, limit = 50 } = req.query;
    const filter = { status: 'Published', questionType: 'MCQ' };
    if (categoryId) filter.categoryId = categoryId;
    if (topicId) filter.topicId = topicId;
    if (companyId) filter.companyId = companyId;
    if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) filter.difficulty = difficulty;
    if (isPYQ === 'true') filter.isPYQ = true;
    if (year) filter.year = Number(year);

    const questions = await Question.find(filter)
      .populate('categoryId', 'name section slug')
      .populate('topicId', 'name')
      .populate('companyId', 'name slug')
      .sort({ difficulty: 1, createdAt: 1 })
      .limit(Math.min(100, Number(limit)))
      .lean();

    // BR-11: Filter or lock premium questions for non-premium students
    const isPremiumUser = await hasPremiumAccess(req.user);
    const visibleQuestions = isPremiumUser
      ? questions
      : questions.filter((q) => !q.isPremium);

    const qIds = visibleQuestions.map((q) => q._id);
    const [attempts, bookmarks] = await Promise.all([
      PracticeAttempt.find({ studentId: req.user._id, questionId: { $in: qIds } })
        .sort({ attemptedAt: -1 })
        .lean(),
      Bookmark.find({ studentId: req.user._id, questionId: { $in: qIds } }).select('questionId').lean(),
    ]);

    const latestByQ = new Map();
    const solvedSet = new Set();
    for (const a of attempts) {
      const id = String(a.questionId);
      if (!latestByQ.has(id)) latestByQ.set(id, a);
      if (a.isCorrect) solvedSet.add(id);
    }
    const bookmarkSet = new Set(bookmarks.map((b) => String(b.questionId)));

    let result = visibleQuestions.map((q) => {
      const id = String(q._id);
      const last = latestByQ.get(id);
      return {
        ...q,
        isBookmarked: bookmarkSet.has(id),
        attempted: Boolean(last),
        solved: solvedSet.has(id),
        lastAttempt: last
          ? {
              selectedAnswer: last.selectedAnswer,
              isCorrect: last.isCorrect,
              attemptedAt: last.attemptedAt,
            }
          : null,
        // Only reveal explanation after the student has attempted the question (FR-030, FR-031)
        explanation: last ? q.explanation : undefined,
      };
    });

    if (statusFilter === 'solved') result = result.filter((q) => q.solved);
    if (statusFilter === 'unsolved') result = result.filter((q) => !q.solved);
    if (statusFilter === 'attempted') result = result.filter((q) => q.attempted);

    res.json({ success: true, questions: result });
  })
);

// POST /api/practice/attempt (FR-029–FR-033, TC-007, TC-025, TC-028)
router.post(
  '/attempt',
  authenticate,
  validate(attemptSchema),
  asyncHandler(async (req, res) => {
    const { questionId, selectedAnswer, timeSpent } = req.body;
    const question = await Question.findById(questionId).select('+correctAnswer');
    if (!question || question.status !== 'Published') {
      throw new AppError('Question not found or unavailable', 404, 'NOT_FOUND');
    }
    if (question.isPremium && !(await hasPremiumAccess(req.user))) {
      throw new AppError('This question requires a Premium subscription', 403, 'PREMIUM_REQUIRED');
    }

    const isCorrect =
      String(selectedAnswer).trim().toLowerCase() === String(question.correctAnswer).trim().toLowerCase();

    const attempt = await PracticeAttempt.create({
      studentId: req.user._id,
      questionId: question._id,
      categoryId: question.categoryId,
      topicId: question.topicId,
      companyId: question.companyId,
      difficulty: question.difficulty,
      selectedAnswer,
      isCorrect,
      timeSpent,
      attemptedAt: new Date(),
    });

    // Update daily streak server-side (distinct questionIds deduplicated for today!)
    const streakInfo = await recordActivity(req.user._id, [question._id]);

    // Award points for first time solving a question correctly (idempotent)
    let rewardAwarded = false;
    if (isCorrect) {
      const pts = question.difficulty === 'Hard' ? 6 : question.difficulty === 'Medium' ? 4 : 2;
      const rw = await awardPoints({
        studentId: req.user._id,
        points: pts,
        type: 'practice_correct',
        description: `Solved ${question.difficulty} question`,
        referenceKey: `solved_q:${question._id}`,
      });
      rewardAwarded = rw.awarded;
    }

    res.status(201).json({
      success: true,
      attempt: {
        _id: attempt._id,
        questionId: attempt.questionId,
        selectedAnswer,
        isCorrect,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        timeSpent,
        attemptedAt: attempt.attemptedAt,
      },
      rewardAwarded,
      streak: streakInfo,
    });
  })
);

// GET /api/practice/history (FR-033, FR-034)
router.get(
  '/history',
  authenticate,
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Number(req.query.limit) || 30);
    const attempts = await PracticeAttempt.find({ studentId: req.user._id })
      .populate('questionId', 'questionText difficulty options source year')
      .populate('categoryId', 'name')
      .populate('topicId', 'name')
      .sort({ attemptedAt: -1 })
      .limit(limit)
      .lean();
    res.json({ success: true, attempts });
  })
);

// GET /api/practice/progress (FR-035)
router.get(
  '/progress',
  authenticate,
  asyncHandler(async (req, res) => {
    const [totalAttempts, correctAttempts, distinctSolved, byTopic] = await Promise.all([
      PracticeAttempt.countDocuments({ studentId: req.user._id }),
      PracticeAttempt.countDocuments({ studentId: req.user._id, isCorrect: true }),
      PracticeAttempt.distinct('questionId', { studentId: req.user._id, isCorrect: true }),
      PracticeAttempt.aggregate([
        { $match: { studentId: req.user._id } },
        {
          $group: {
            _id: '$topicId',
            attempted: { $sum: 1 },
            correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
            avgTime: { $avg: '$timeSpent' },
          },
        },
        {
          $lookup: {
            from: 'topics',
            localField: '_id',
            foreignField: '_id',
            as: 'topic',
          },
        },
        { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            topicId: '$_id',
            topicName: { $ifNull: ['$topic.name', 'General'] },
            attempted: 1,
            correct: 1,
            accuracy: {
              $cond: [
                { $gt: ['$attempted', 0] },
                { $round: [{ $multiply: [{ $divide: ['$correct', '$attempted'] }, 100] }, 1] },
                0,
              ],
            },
            avgTime: { $round: ['$avgTime', 1] },
          },
        },
        { $sort: { accuracy: 1 } },
      ]),
    ]);

    res.json({
      success: true,
      progress: {
        totalAttempts,
        correctAttempts,
        incorrectAttempts: totalAttempts - correctAttempts,
        distinctSolvedCount: distinctSolved.length,
        accuracy: totalAttempts > 0 ? Number(((correctAttempts / totalAttempts) * 100).toFixed(1)) : 0,
        topicProgress: byTopic,
      },
    });
  })
);

module.exports = router;
