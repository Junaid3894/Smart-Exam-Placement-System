const express = require('express');
const { z } = require('zod');

const Company = require('../models/Company');
const PreparationPack = require('../models/PreparationPack');
const MockTest = require('../models/MockTest');
const Question = require('../models/Question');
const ExamAttempt = require('../models/ExamAttempt');
const PracticeAttempt = require('../models/PracticeAttempt');
const Result = require('../models/Result');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { hasPremiumAccess } = require('../services/subscriptionService');
const { finalizeAttempt, autoSubmitIfExpired } = require('../services/evaluationService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const companySchema = z.object({
  name: z.string().trim().min(2).max(100),
  logo: z.string().optional(),
  accentColor: z.string().optional(),
  description: z.string().optional(),
  website: z.string().optional(),
  hiringPattern: z.string().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

const packSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().optional(),
  topics: z.array(z.string()).optional(),
  questionIds: z.array(z.string()).optional(),
  mockTestIds: z.array(z.string()).optional(),
  accessType: z.enum(['Free', 'Premium']).default('Free'),
  status: z.enum(['Active', 'Inactive']).optional(),
});

const mockTestSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().optional(),
  companyId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  duration: z.coerce.number().int().min(1).max(300),
  totalMarks: z.coerce.number().min(1).optional(),
  passingMarks: z.coerce.number().min(0).default(0),
  negativeMarking: z.boolean().default(false),
  negativeMarksPerQuestion: z.coerce.number().min(0).default(0.25),
  sections: z
    .array(
      z.object({
        name: z.string().min(1),
        questionIds: z.array(z.string()).default([]),
        durationMinutes: z.coerce.number().optional(),
      })
    )
    .optional(),
  questionIds: z.array(z.string()).default([]),
  attemptLimit: z.coerce.number().int().min(0).default(3),
  accessType: z.enum(['Free', 'Premium']).default('Free'),
  status: z.enum(['Draft', 'Published']).default('Published'),
});

const saveAnswersSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      selectedAnswer: z.any().nullable(),
      markedForReview: z.boolean().optional(),
      visited: z.boolean().optional(),
      timeSpent: z.coerce.number().min(0).optional(),
    })
  ),
});

function toSlug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function buildSnapshot(questionIds, sections = []) {
  const sectionMap = new Map();
  const orderedIds = [];
  if (sections && sections.length > 0) {
    for (const sec of sections) {
      for (const id of sec.questionIds || []) {
        const sid = String(id);
        if (!sectionMap.has(sid)) {
          sectionMap.set(sid, sec.name);
          orderedIds.push(sid);
        }
      }
    }
  }
  for (const id of questionIds || []) {
    const sid = String(id);
    if (!sectionMap.has(sid)) {
      sectionMap.set(sid, 'General');
      orderedIds.push(sid);
    }
  }

  const questions = await Question.find({ _id: { $in: orderedIds } })
    .select('+correctAnswer')
    .populate('categoryId', 'name')
    .populate('topicId', 'name')
    .lean();

  const qMap = new Map(questions.map((q) => [String(q._id), q]));
  return orderedIds
    .map((id) => qMap.get(id))
    .filter(Boolean)
    .map((q) => ({
      questionId: q._id,
      sectionName: sectionMap.get(String(q._id)) || 'General',
      categoryId: q.categoryId?._id || null,
      categoryName: q.categoryId?.name || '',
      topicId: q.topicId?._id || null,
      topicName: q.topicId?.name || '',
      questionText: q.questionText,
      options: q.options,
      difficulty: q.difficulty,
      marks: q.marks || 1,
      negativeMarks: q.negativeMarks || 0,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    }));
}

// GET /api/companies
router.get(
  '/companies',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = req.query.all === 'true' ? {} : { status: 'Active' };
    const companies = await Company.find(filter).sort({ name: 1 }).lean();

    const [packCounts, qCounts, mockCounts] = await Promise.all([
      PreparationPack.aggregate([{ $match: { status: 'Active' } }, { $group: { _id: '$companyId', count: { $sum: 1 } } }]),
      Question.aggregate([
        { $match: { status: 'Published', companyId: { $ne: null } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ]),
      MockTest.aggregate([
        { $match: { status: 'Published', companyId: { $ne: null } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ]),
    ]);

    const pMap = new Map(packCounts.map((r) => [String(r._id), r.count]));
    const qMap = new Map(qCounts.map((r) => [String(r._id), r.count]));
    const mMap = new Map(mockCounts.map((r) => [String(r._id), r.count]));

    let solvedMap = new Map();
    if (req.user) {
      const solved = await PracticeAttempt.aggregate([
        { $match: { studentId: req.user._id, isCorrect: true, companyId: { $ne: null } } },
        { $group: { _id: { companyId: '$companyId', questionId: '$questionId' } } },
        { $group: { _id: '$_id.companyId', count: { $sum: 1 } } },
      ]);
      solvedMap = new Map(solved.map((r) => [String(r._id), r.count]));
    }

    res.json({
      success: true,
      companies: companies.map((c) => {
        const id = String(c._id);
        return {
          ...c,
          packCount: pMap.get(id) || 0,
          questionCount: qMap.get(id) || 0,
          mockTestCount: mMap.get(id) || 0,
          solvedCount: solvedMap.get(id) || 0,
        };
      }),
    });
  })
);

// POST /api/companies - Admin
router.post(
  '/companies',
  authenticate,
  authorize('Admin'),
  validate(companySchema),
  asyncHandler(async (req, res) => {
    const company = await Company.create({ ...req.body, slug: toSlug(req.body.name) });
    await logAudit({ req, action: 'COMPANY_CREATE', entityType: 'Company', entityId: company._id });
    res.status(201).json({ success: true, company });
  })
);

// PUT /api/companies/:id - Admin
router.put(
  '/companies/:id',
  authenticate,
  authorize('Admin'),
  validate(companySchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (update.name) update.slug = toSlug(update.name);
    const company = await Company.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');
    res.json({ success: true, company });
  })
);

// GET /api/companies/:id/packs (FR-046–FR-054)
router.get(
  '/companies/:id/packs',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const company = await Company.findById(req.params.id).lean();
    if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

    const packs = await PreparationPack.find({ companyId: company._id, status: 'Active' })
      .populate('mockTestIds', 'title duration totalMarks accessType attemptLimit status')
      .lean();

    const isPremiumUser = await hasPremiumAccess(req.user);

    const companyQuestions = await Question.find({ companyId: company._id, status: 'Published' })
      .select('_id topicId difficulty')
      .populate('topicId', 'name')
      .lean();

    let solvedIds = new Set();
    let weakTopics = [];
    if (req.user) {
      const distinctSolved = await PracticeAttempt.distinct('questionId', {
        studentId: req.user._id,
        companyId: company._id,
        isCorrect: true,
      });
      solvedIds = new Set(distinctSolved.map(String));

      const topicStats = await PracticeAttempt.aggregate([
        { $match: { studentId: req.user._id, companyId: company._id } },
        {
          $group: {
            _id: '$topicId',
            attempted: { $sum: 1 },
            correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          },
        },
        {
          $lookup: { from: 'topics', localField: '_id', foreignField: '_id', as: 'topic' },
        },
        { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            topicName: { $ifNull: ['$topic.name', 'General'] },
            attempted: 1,
            correct: 1,
            accuracy: {
              $round: [{ $multiply: [{ $divide: ['$correct', '$attempted'] }, 100] }, 1],
            },
          },
        },
        { $sort: { accuracy: 1 } },
      ]);
      weakTopics = topicStats.filter((t) => t.accuracy < 70).slice(0, 4);
    }

    const mockTests = await MockTest.find({ companyId: company._id, status: 'Published' })
      .select('-questionIds')
      .lean();

    res.json({
      success: true,
      company,
      isPremiumUser,
      totalCompanyQuestions: companyQuestions.length,
      solvedCompanyQuestions: solvedIds.size,
      weakTopics,
      mockTests: mockTests.map((m) => ({
        ...m,
        locked: m.accessType === 'Premium' && !isPremiumUser,
      })),
      packs: packs.map((p) => {
        const qCount = p.questionIds.length || companyQuestions.length;
        const solvedInPack = p.questionIds.length
          ? p.questionIds.filter((id) => solvedIds.has(String(id))).length
          : solvedIds.size;
        return {
          ...p,
          questionCount: qCount,
          solvedCount: solvedInPack,
          locked: p.accessType === 'Premium' && !isPremiumUser,
        };
      }),
    });
  })
);

// POST /api/companies/:id/packs - Admin/Teacher
router.post(
  '/companies/:id/packs',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(packSchema),
  asyncHandler(async (req, res) => {
    const pack = await PreparationPack.create({ ...req.body, companyId: req.params.id });
    res.status(201).json({ success: true, pack });
  })
);

// GET /api/mock-tests (FR-055)
router.get(
  '/mock-tests',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user && ['Admin', 'Teacher'].includes(req.user.role);
    const filter = isStaff ? {} : { status: 'Published' };
    if (req.query.companyId) filter.companyId = req.query.companyId;
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;

    const tests = await MockTest.find(filter)
      .populate('companyId', 'name slug accentColor')
      .populate('categoryId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const isPremiumUser = await hasPremiumAccess(req.user);

    let attemptCounts = new Map();
    let activeAttemptByTest = new Map();
    if (req.user) {
      const attempts = await ExamAttempt.find({
        studentId: req.user._id,
        kind: 'mock',
        mockTestId: { $in: tests.map((t) => t._id) },
      })
        .select('mockTestId status expiresAt')
        .lean();

      for (const a of attempts) {
        const key = String(a.mockTestId);
        attemptCounts.set(key, (attemptCounts.get(key) || 0) + 1);
        if (a.status === 'InProgress') activeAttemptByTest.set(key, a._id);
      }
    }

    res.json({
      success: true,
      mockTests: tests.map((t) => ({
        _id: t._id,
        title: t.title,
        description: t.description,
        company: t.companyId,
        category: t.categoryId,
        duration: t.duration,
        totalMarks: t.totalMarks,
        passingMarks: t.passingMarks,
        negativeMarking: t.negativeMarking,
        negativeMarksPerQuestion: t.negativeMarksPerQuestion,
        sections: (t.sections || []).map((s) => ({
          name: s.name,
          questionCount: s.questionIds?.length || 0,
        })),
        questionCount: t.questionIds?.length || 0,
        attemptLimit: t.attemptLimit,
        attemptsUsed: attemptCounts.get(String(t._id)) || 0,
        activeAttemptId: activeAttemptByTest.get(String(t._id)) || null,
        accessType: t.accessType,
        locked: t.accessType === 'Premium' && !isPremiumUser,
        status: t.status,
      })),
    });
  })
);

// POST /api/mock-tests - Teacher/Admin
router.post(
  '/mock-tests',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(mockTestSchema),
  asyncHandler(async (req, res) => {
    const qIds = req.body.questionIds.length
      ? req.body.questionIds
      : (req.body.sections || []).flatMap((s) => s.questionIds || []);
    if (qIds.length === 0) {
      throw new AppError('Select at least one question for the mock test', 400, 'NO_QUESTIONS');
    }

    const qs = await Question.find({ _id: { $in: qIds } }).select('marks').lean();
    const computedMarks = qs.reduce((acc, q) => acc + (Number(q.marks) || 1), 0);

    const mockTest = await MockTest.create({
      ...req.body,
      companyId: req.body.companyId || null,
      categoryId: req.body.categoryId || null,
      questionIds: qIds,
      totalMarks: req.body.totalMarks || computedMarks || qIds.length,
      createdBy: req.user._id,
    });
    await logAudit({ req, action: 'MOCK_TEST_CREATE', entityType: 'MockTest', entityId: mockTest._id });
    res.status(201).json({ success: true, mockTest });
  })
);

// PUT /api/mock-tests/:id - Teacher/Admin
router.put(
  '/mock-tests/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(mockTestSchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (Array.isArray(update.questionIds) && update.questionIds.length > 0) {
      const qs = await Question.find({ _id: { $in: update.questionIds } }).select('marks').lean();
      update.totalMarks = update.totalMarks || qs.reduce((acc, q) => acc + (Number(q.marks) || 1), 0) || update.questionIds.length;
    }
    const mockTest = await MockTest.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!mockTest) throw new AppError('Mock test not found', 404, 'NOT_FOUND');
    res.json({ success: true, mockTest });
  })
);

// DELETE /api/mock-tests/:id - Admin/Teacher
router.delete(
  '/mock-tests/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const deleted = await MockTest.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Mock test not found', 404, 'NOT_FOUND');
    res.json({ success: true, message: 'Mock test deleted' });
  })
);

// POST /api/mock-tests/:id/start (FR-058, BR-06, BR-09, BR-11)
router.post(
  '/mock-tests/:id/start',
  authenticate,
  asyncHandler(async (req, res) => {
    const mockTest = await MockTest.findById(req.params.id).lean();
    if (!mockTest || mockTest.status !== 'Published') {
      throw new AppError('Mock test not found or unavailable', 404, 'NOT_FOUND');
    }

    if (mockTest.accessType === 'Premium' && !(await hasPremiumAccess(req.user))) {
      throw new AppError('This mock test requires a Premium subscription', 403, 'PREMIUM_REQUIRED');
    }

    // Resume existing in-progress attempt if not expired
    const existing = await ExamAttempt.findOne({
      studentId: req.user._id,
      kind: 'mock',
      mockTestId: mockTest._id,
      status: 'InProgress',
    });
    if (existing) {
      const auto = await autoSubmitIfExpired(existing);
      if (!auto) {
        return res.json({
          success: true,
          resumed: true,
          attempt: sanitizeAttempt(existing),
        });
      }
    }

    // Enforce server-side attempt limit (BR-06)
    if (mockTest.attemptLimit > 0) {
      const used = await ExamAttempt.countDocuments({
        studentId: req.user._id,
        kind: 'mock',
        mockTestId: mockTest._id,
      });
      if (used >= mockTest.attemptLimit) {
        throw new AppError(
          `Attempt limit reached (${mockTest.attemptLimit}/${mockTest.attemptLimit})`,
          403,
          'ATTEMPT_LIMIT_REACHED'
        );
      }
    }

    const snapshot = await buildSnapshot(mockTest.questionIds, mockTest.sections);
    if (snapshot.length === 0) {
      throw new AppError('Mock test has no available questions', 400, 'NO_QUESTIONS');
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + mockTest.duration * 60 * 1000);
    const totalMarks = snapshot.reduce((acc, q) => acc + (q.marks || 1), 0);

    const attempt = await ExamAttempt.create({
      studentId: req.user._id,
      kind: 'mock',
      mockTestId: mockTest._id,
      title: mockTest.title,
      durationMinutes: mockTest.duration,
      totalMarks,
      passingMarks: mockTest.passingMarks || Math.round(totalMarks * 0.4),
      negativeMarking: mockTest.negativeMarking,
      negativeMarksPerQuestion: mockTest.negativeMarksPerQuestion,
      resultVisibility: 'Immediate',
      questionSnapshot: snapshot,
      answers: [],
      startedAt: now,
      expiresAt,
      status: 'InProgress',
    });

    res.status(201).json({
      success: true,
      resumed: false,
      attempt: sanitizeAttempt(attempt),
    });
  })
);

function sanitizeAttempt(attempt) {
  const remainingSeconds = Math.max(
    0,
    Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
  );
  return {
    _id: attempt._id,
    kind: attempt.kind,
    title: attempt.title,
    durationMinutes: attempt.durationMinutes,
    totalMarks: attempt.totalMarks,
    passingMarks: attempt.passingMarks,
    negativeMarking: attempt.negativeMarking,
    negativeMarksPerQuestion: attempt.negativeMarksPerQuestion,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverNow: new Date(),
    remainingSeconds,
    fullscreenExits: attempt.fullscreenExits || 0,
    tabSwitchCount: attempt.tabSwitchCount || 0,
    status: attempt.status,
    // NEVER return correctAnswer or explanation during an active attempt (BR-04, TC-015)
    questions: attempt.questionSnapshot.map((q) => ({
      questionId: q.questionId,
      sectionName: q.sectionName,
      categoryName: q.categoryName,
      topicName: q.topicName,
      questionText: q.questionText,
      options: q.options,
      difficulty: q.difficulty,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
    })),
    answers: attempt.answers,
  };
}

// GET /api/mock-attempts/history
router.get(
  '/mock-attempts/history',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempts = await ExamAttempt.find({ studentId: req.user._id, kind: 'mock' })
      .select('-questionSnapshot')
      .sort({ createdAt: -1 })
      .lean();
    const results = await Result.find({ attemptId: { $in: attempts.map((a) => a._id) } })
      .select('attemptId obtainedMarks totalMarks percentage resultStatus isPublished')
      .lean();
    const rMap = new Map(results.map((r) => [String(r.attemptId), r]));

    res.json({
      success: true,
      attempts: attempts.map((a) => ({
        ...a,
        result: rMap.get(String(a._id)) || null,
      })),
    });
  })
);

// GET /api/mock-attempts/:id - load/restore attempt on refresh (TC-020!)
router.get(
  '/mock-attempts/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    if (String(attempt.studentId) !== String(req.user._id) && req.user.role === 'Student') {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    const auto = await autoSubmitIfExpired(attempt);
    if (auto) {
      return res.json({
        success: true,
        autoSubmitted: true,
        status: 'AutoSubmitted',
        resultId: auto.result?._id,
      });
    }

    if (attempt.status !== 'InProgress') {
      const result = await Result.findOne({ attemptId: attempt._id }).select('_id').lean();
      return res.json({
        success: true,
        status: attempt.status,
        resultId: result?._id,
      });
    }

    res.json({ success: true, attempt: sanitizeAttempt(attempt) });
  })
);

// PUT /api/mock-attempts/:id/answers - periodic autosave
router.put(
  '/mock-attempts/:id/answers',
  authenticate,
  validate(saveAnswersSchema),
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    if (String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    const auto = await autoSubmitIfExpired(attempt);
    if (auto) {
      return res.status(409).json({
        success: false,
        message: 'Time expired. Attempt has been automatically submitted.',
        code: 'TIME_EXPIRED',
        resultId: auto.result?._id,
      });
    }
    if (attempt.status !== 'InProgress') {
      throw new AppError('Cannot modify answers after submission', 409, 'ALREADY_SUBMITTED');
    }

    const validQIds = new Set(attempt.questionSnapshot.map((q) => String(q.questionId)));
    const map = new Map(attempt.answers.map((a) => [String(a.questionId), a.toObject()]));
    for (const incoming of req.body.answers) {
      if (!validQIds.has(incoming.questionId)) continue;
      map.set(incoming.questionId, {
        questionId: incoming.questionId,
        selectedAnswer: incoming.selectedAnswer,
        markedForReview: Boolean(incoming.markedForReview),
        visited: Boolean(incoming.visited),
        timeSpent: incoming.timeSpent || 0,
        savedAt: new Date(),
      });
    }
    attempt.answers = Array.from(map.values());
    await attempt.save();

    res.json({
      success: true,
      savedCount: attempt.answers.length,
      remainingSeconds: Math.max(0, Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000)),
      savedAt: new Date(),
    });
  })
);

// POST /api/mock-attempts/:id/submit
router.post(
  '/mock-attempts/:id/submit',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    if (String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    // Save optional final answers batch sent with submit
    if (Array.isArray(req.body?.answers) && attempt.status === 'InProgress') {
      const validQIds = new Set(attempt.questionSnapshot.map((q) => String(q.questionId)));
      const map = new Map(attempt.answers.map((a) => [String(a.questionId), a.toObject()]));
      for (const incoming of req.body.answers) {
        if (validQIds.has(String(incoming.questionId))) {
          map.set(String(incoming.questionId), {
            questionId: incoming.questionId,
            selectedAnswer: incoming.selectedAnswer,
            markedForReview: Boolean(incoming.markedForReview),
            timeSpent: incoming.timeSpent || 0,
            savedAt: new Date(),
          });
        }
      }
      attempt.answers = Array.from(map.values());
      await attempt.save();
    }

    const isExpired = Date.now() >= attempt.expiresAt.getTime();
    const byViolation = Boolean(req.body?.autoSubmittedByViolation);
    const outcome = await finalizeAttempt(attempt._id, {
      status: isExpired || byViolation ? 'AutoSubmitted' : 'Submitted',
      autoSubmittedByViolation: byViolation,
    });

    if (outcome.alreadySubmitted) {
      throw new AppError('This mock test has already been submitted', 409, 'ALREADY_SUBMITTED');
    }

    res.json({
      success: true,
      status: outcome.attempt.status,
      result: outcome.result,
    });
  })
);

module.exports = router;
