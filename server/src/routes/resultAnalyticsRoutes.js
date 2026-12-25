const express = require('express');
const mongoose = require('mongoose');

const Result = require('../models/Result');
const Examination = require('../models/Examination');
const PracticeAttempt = require('../models/PracticeAttempt');
const PracticeActivity = require('../models/PracticeActivity');
const Question = require('../models/Question');
const User = require('../models/User');
const Company = require('../models/Company');
const MockTest = require('../models/MockTest');
const { QuestionReport } = require('../models/Extras');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// GET /api/results (BR-14, BR-15)
router.get(
  '/results',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.user.role === 'Student') {
      filter.studentId = req.user._id;
    } else if (req.user.role === 'Teacher') {
      // Teacher sees results only for exams they created (BR-15)
      const myExamIds = await Examination.find({ createdBy: req.user._id }).distinct('_id');
      if (req.query.examId) {
        if (!myExamIds.some((id) => String(id) === String(req.query.examId))) {
          throw new AppError('Access denied to results for this examination', 403, 'FORBIDDEN');
        }
        filter.examId = req.query.examId;
      } else {
        filter.examId = { $in: myExamIds };
      }
    } else if (req.query.examId) {
      filter.examId = req.query.examId;
    }
    if (req.query.kind) filter.kind = req.query.kind;

    const results = await Result.find(filter)
      .select('-questionReview')
      .populate('studentId', 'name email profile')
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = results.map((r) => {
      if (req.user.role === 'Student' && !r.isPublished) {
        return {
          _id: r._id,
          title: r.title,
          kind: r.kind,
          examId: r.examId,
          isPublished: false,
          createdAt: r.createdAt,
        };
      }
      return r;
    });

    res.json({ success: true, results: sanitized });
  })
);

// GET /api/results/:id (BR-14, BR-15, TC-013, TC-014)
router.get(
  '/results/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await Result.findById(req.params.id)
      .populate('studentId', 'name email profile')
      .populate('examId', 'createdBy title resultVisibility')
      .lean();
    if (!result) throw new AppError('Result not found', 404, 'NOT_FOUND');

    if (req.user.role === 'Student') {
      if (String(result.studentId._id) !== String(req.user._id)) {
        throw new AppError('Access denied: you can only view your own results', 403, 'FORBIDDEN');
      }
      if (!result.isPublished) {
        throw new AppError('This result has not been published yet', 403, 'RESULT_PENDING');
      }
    } else if (req.user.role === 'Teacher') {
      if (result.kind === 'exam' && String(result.examId?.createdBy) !== String(req.user._id)) {
        throw new AppError('Access denied to this examination result', 403, 'FORBIDDEN');
      }
    }

    res.json({ success: true, result });
  })
);

// POST /api/results/:id/publish (FR-104)
router.post(
  '/results/:id/publish',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const result = await Result.findById(req.params.id).populate('examId', 'createdBy');
    if (!result) throw new AppError('Result not found', 404, 'NOT_FOUND');
    if (req.user.role === 'Teacher' && String(result.examId?.createdBy) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    result.isPublished = true;
    result.publishedAt = new Date();
    await result.save();
    await logAudit({ req, action: 'RESULT_PUBLISH', entityType: 'Result', entityId: result._id });
    res.json({ success: true, result });
  })
);

// GET /api/analytics/overview (FR-107–FR-115)
router.get(
  '/analytics/overview',
  authenticate,
  asyncHandler(async (req, res) => {
    const studentId = req.user._id;
    const [practiceAgg, recentResults, allResults, distinctSolved] = await Promise.all([
      PracticeAttempt.aggregate([
        { $match: { studentId } },
        {
          $group: {
            _id: null,
            totalAttempts: { $sum: 1 },
            correctAttempts: { $sum: { $cond: ['$isCorrect', 1, 0] } },
            avgTime: { $avg: '$timeSpent' },
          },
        },
      ]),
      Result.find({ studentId, isPublished: true })
        .select('title kind obtainedMarks totalMarks percentage resultStatus createdAt')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Result.find({ studentId, isPublished: true })
        .select('title kind percentage createdAt')
        .sort({ createdAt: 1 })
        .lean(),
      PracticeAttempt.distinct('questionId', { studentId, isCorrect: true }),
    ]);

    const p = practiceAgg[0] || { totalAttempts: 0, correctAttempts: 0, avgTime: 0 };
    const accuracy = p.totalAttempts > 0 ? Number(((p.correctAttempts / p.totalAttempts) * 100).toFixed(1)) : 0;

    // Subject/category accuracy
    const categoryStats = await PracticeAttempt.aggregate([
      { $match: { studentId } },
      {
        $group: {
          _id: '$categoryId',
          attempted: { $sum: 1 },
          correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
        },
      },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'cat' } },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          name: { $ifNull: ['$cat.name', 'Other'] },
          attempted: 1,
          correct: 1,
          incorrect: { $subtract: ['$attempted', '$correct'] },
          accuracy: {
            $cond: [
              { $gt: ['$attempted', 0] },
              { $round: [{ $multiply: [{ $divide: ['$correct', '$attempted'] }, 100] }, 1] },
              0,
            ],
          },
        },
      },
      { $sort: { accuracy: -1 } },
    ]);

    // Weak & strong topics + rule-based recommendations (FR-109, FR-110, FR-115)
    const topicStats = await PracticeAttempt.aggregate([
      { $match: { studentId } },
      {
        $group: {
          _id: '$topicId',
          attempted: { $sum: 1 },
          correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          avgTime: { $avg: '$timeSpent' },
        },
      },
      { $lookup: { from: 'topics', localField: '_id', foreignField: '_id', as: 'topic' } },
      { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          topicId: '$_id',
          topicName: { $ifNull: ['$topic.name', 'General'] },
          categoryId: '$topic.categoryId',
          attempted: 1,
          correct: 1,
          incorrect: { $subtract: ['$attempted', '$correct'] },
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
    ]);

    const weakTopics = topicStats.filter((t) => t.accuracy < 60).sort((a, b) => a.accuracy - b.accuracy).slice(0, 5);
    const strongTopics = topicStats.filter((t) => t.accuracy >= 75).sort((a, b) => b.accuracy - a.accuracy).slice(0, 5);
    const totalPublishedQuestions = await Question.countDocuments({ status: 'Published', questionType: 'MCQ' });

    const recommendations = weakTopics.map((t) => ({
      topicId: t.topicId,
      topicName: t.topicName,
      categoryId: t.categoryId,
      reason: `Accuracy is ${t.accuracy}% across ${t.attempted} attempts. Practice 5 Easy/Medium questions to reinforce fundamentals.`,
    }));

    const mockComparison = allResults
      .filter((r) => r.kind === 'mock')
      .slice(-8)
      .map((r) => ({
        name: r.title.length > 22 ? r.title.slice(0, 20) + '…' : r.title,
        percentage: r.percentage,
        date: r.createdAt,
      }));

    res.json({
      success: true,
      overview: {
        totalAttempts: p.totalAttempts,
        correctAttempts: p.correctAttempts,
        incorrectAttempts: p.totalAttempts - p.correctAttempts,
        distinctSolvedCount: distinctSolved.length,
        totalPublishedQuestions,
        overallAccuracy: accuracy,
        avgTimeSeconds: Number((p.avgTime || 0).toFixed(1)),
        testsCompleted: allResults.length,
        avgTestScore:
          allResults.length > 0
            ? Number((allResults.reduce((s, r) => s + r.percentage, 0) / allResults.length).toFixed(1))
            : 0,
      },
      categoryStats,
      topicStats,
      weakTopics,
      strongTopics,
      recentResults,
      mockComparison,
      recommendations,
    });
  })
);

// GET /api/analytics/topics
router.get(
  '/analytics/topics',
  authenticate,
  asyncHandler(async (req, res) => {
    const stats = await PracticeAttempt.aggregate([
      { $match: { studentId: new mongoose.Types.ObjectId(req.user._id) } },
      {
        $group: {
          _id: '$topicId',
          attempted: { $sum: 1 },
          correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          avgTime: { $avg: '$timeSpent' },
        },
      },
      { $lookup: { from: 'topics', localField: '_id', foreignField: '_id', as: 'topic' } },
      { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          topicName: { $ifNull: ['$topic.name', 'General'] },
          attempted: 1,
          correct: 1,
          accuracy: {
            $round: [{ $multiply: [{ $divide: ['$correct', '$attempted'] }, 100] }, 1],
          },
          avgTime: { $round: ['$avgTime', 1] },
        },
      },
      { $sort: { accuracy: 1 } },
    ]);
    res.json({ success: true, topics: stats });
  })
);

// GET /api/analytics/activity - last 14 days trend
router.get(
  '/analytics/activity',
  authenticate,
  asyncHandler(async (req, res) => {
    const activities = await PracticeActivity.find({ studentId: req.user._id })
      .sort({ date: -1 })
      .limit(30)
      .lean();

    res.json({
      success: true,
      activity: activities
        .reverse()
        .map((a) => ({
          date: a.date,
          questionsSolved: a.questionIds.length,
          goalTarget: a.goalTarget,
          qualified: a.qualified,
        })),
    });
  })
);

// GET /api/analytics/companies
router.get(
  '/analytics/companies',
  authenticate,
  asyncHandler(async (req, res) => {
    const companies = await Company.find({ status: 'Active' }).lean();
    const [totals, solved] = await Promise.all([
      Question.aggregate([
        { $match: { status: 'Published', companyId: { $ne: null } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ]),
      PracticeAttempt.aggregate([
        { $match: { studentId: req.user._id, isCorrect: true, companyId: { $ne: null } } },
        { $group: { _id: { companyId: '$companyId', qId: '$questionId' } } },
        { $group: { _id: '$_id.companyId', count: { $sum: 1 } } },
      ]),
    ]);
    const tMap = new Map(totals.map((r) => [String(r._id), r.count]));
    const sMap = new Map(solved.map((r) => [String(r._id), r.count]));

    res.json({
      success: true,
      companies: companies.map((c) => {
        const total = tMap.get(String(c._id)) || 0;
        const done = sMap.get(String(c._id)) || 0;
        return {
          companyId: c._id,
          name: c.name,
          totalQuestions: total,
          solvedQuestions: done,
          progressPercent: total > 0 ? Math.round((done / total) * 100) : 0,
        };
      }),
    });
  })
);

// GET /api/analytics/admin-summary - Admin platform overview (FR-147)
router.get(
  '/analytics/admin-summary',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const [
      totalUsers,
      totalStudents,
      totalTeachers,
      totalQuestions,
      publishedQuestions,
      totalExams,
      totalMockTests,
      totalAttempts,
      openReports,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'Student' }),
      User.countDocuments({ role: 'Teacher' }),
      Question.countDocuments(),
      Question.countDocuments({ status: 'Published' }),
      Examination.countDocuments(),
      MockTest.countDocuments(),
      Result.countDocuments(),
      QuestionReport.countDocuments({ status: 'Open' }),
      User.find().select('name email role status createdAt').sort({ createdAt: -1 }).limit(6).lean(),
    ]);

    res.json({
      success: true,
      summary: {
        totalUsers,
        totalStudents,
        totalTeachers,
        totalQuestions,
        publishedQuestions,
        totalExams,
        totalMockTests,
        totalResults: totalAttempts,
        openReports,
        recentUsers,
      },
    });
  })
);

module.exports = router;
