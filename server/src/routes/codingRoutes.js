const express = require('express');
const { z } = require('zod');

const CodingProblem = require('../models/CodingProblem');
const CodingSubmission = require('../models/CodingSubmission');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { evaluateCodingSubmission } = require('../services/codeExecutionService');
const { recordActivity } = require('../services/streakService');
const { awardPoints } = require('../services/rewardService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const problemSchema = z.object({
  title: z.string().trim().min(3).max(160),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Easy'),
  companyId: z.string().nullable().optional(),
  topic: z.string().trim().max(80).default('Arrays'),
  description: z.string().trim().min(10),
  constraints: z.array(z.string()).default([]),
  sampleInput: z.string().default(''),
  sampleOutput: z.string().default(''),
  explanation: z.string().default(''),
  functionName: z.string().trim().regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, 'Valid identifier required'),
  starterCode: z
    .object({
      javascript: z.string().default(''),
      python: z.string().default(''),
      cpp: z.string().default(''),
      java: z.string().default(''),
    })
    .optional(),
  testCases: z
    .array(
      z.object({
        input: z.string().min(1),
        expectedOutput: z.string().min(1),
        isHidden: z.boolean().default(false),
      })
    )
    .min(1),
  marks: z.coerce.number().min(1).default(10),
  status: z.enum(['Draft', 'Published']).default('Published'),
});

const runSchema = z.object({
  language: z.enum(['javascript', 'python', 'cpp', 'java']).default('javascript'),
  code: z.string().min(1, 'Code cannot be empty').max(20000),
});

function toSlug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// GET /api/coding/problems (FR-086)
router.get(
  '/problems',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user && ['Admin', 'Teacher'].includes(req.user.role);
    const filter = isStaff ? {} : { status: 'Published' };
    if (req.query.difficulty && ['Easy', 'Medium', 'Hard'].includes(req.query.difficulty)) {
      filter.difficulty = req.query.difficulty;
    }
    if (req.query.companyId) filter.companyId = req.query.companyId;
    if (req.query.topic) filter.topic = req.query.topic;

    const problems = await CodingProblem.find(filter)
      .select('-testCases')
      .populate('companyId', 'name slug accentColor')
      .sort({ difficulty: 1, createdAt: 1 })
      .lean();

    let solvedSet = new Set();
    if (req.user) {
      const solvedIds = await CodingSubmission.distinct('problemId', {
        studentId: req.user._id,
        status: 'Accepted',
      });
      solvedSet = new Set(solvedIds.map(String));
    }

    res.json({
      success: true,
      problems: problems.map((p) => ({
        ...p,
        solved: solvedSet.has(String(p._id)),
      })),
    });
  })
);

// GET /api/coding/problems/:id (FR-087, FR-088 — hides hidden test cases from students)
router.get(
  '/problems/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const problem = await CodingProblem.findById(req.params.id)
      .populate('companyId', 'name slug accentColor')
      .lean();
    if (!problem) throw new AppError('Coding problem not found', 404, 'NOT_FOUND');

    const isStaff = req.user && ['Admin', 'Teacher'].includes(req.user.role);
    if (!isStaff && problem.status !== 'Published') {
      throw new AppError('Coding problem not found', 404, 'NOT_FOUND');
    }

    const visibleTestCases = isStaff
      ? problem.testCases
      : (problem.testCases || []).filter((t) => !t.isHidden);

    let submissions = [];
    if (req.user) {
      submissions = await CodingSubmission.find({
        studentId: req.user._id,
        problemId: problem._id,
      })
        .sort({ submittedAt: -1 })
        .limit(10)
        .lean();
    }

    res.json({
      success: true,
      problem: {
        ...problem,
        testCases: visibleTestCases,
        totalTestCaseCount: problem.testCases?.length || 0,
      },
      submissions,
    });
  })
);

// POST /api/coding/problems/:id/run (runs visible sample test cases only — FR-091, FR-093)
router.post(
  '/problems/:id/run',
  authenticate,
  validate(runSchema),
  asyncHandler(async (req, res) => {
    const problem = await CodingProblem.findById(req.params.id).lean();
    if (!problem || problem.status !== 'Published') {
      throw new AppError('Coding problem not found', 404, 'NOT_FOUND');
    }

    const sampleCases = (problem.testCases || []).filter((t) => !t.isHidden);
    const outcome = await evaluateCodingSubmission({
      language: req.body.language,
      code: req.body.code,
      functionName: problem.functionName,
      testCases: sampleCases.length ? sampleCases : (problem.testCases || []).slice(0, 1),
    });

    res.json({ success: true, runOnly: true, ...outcome });
  })
);

// POST /api/coding/problems/:id/submit (evaluates ALL test cases including hidden — FR-092, FR-094)
router.post(
  '/problems/:id/submit',
  authenticate,
  validate(runSchema),
  asyncHandler(async (req, res) => {
    const problem = await CodingProblem.findById(req.params.id).lean();
    if (!problem || problem.status !== 'Published') {
      throw new AppError('Coding problem not found', 404, 'NOT_FOUND');
    }

    const outcome = await evaluateCodingSubmission({
      language: req.body.language,
      code: req.body.code,
      functionName: problem.functionName,
      testCases: problem.testCases || [],
    });

    const submission = await CodingSubmission.create({
      studentId: req.user._id,
      problemId: problem._id,
      language: req.body.language,
      code: req.body.code,
      status: outcome.status,
      passedCount: outcome.passedCount,
      totalCount: outcome.totalCount,
      executionTimeMs: outcome.executionTimeMs,
      errorMessage: outcome.errorMessage || '',
      submittedAt: new Date(),
    });

    let rewardAwarded = false;
    let streak = null;
    if (outcome.status === 'Accepted') {
      streak = await recordActivity(req.user._id, [problem._id]);
      const pts = problem.difficulty === 'Hard' ? 20 : problem.difficulty === 'Medium' ? 12 : 8;
      const rw = await awardPoints({
        studentId: req.user._id,
        points: pts,
        type: 'practice_correct',
        description: `Solved coding problem: ${problem.title}`,
        referenceKey: `coding_solved:${problem._id}`,
      });
      rewardAwarded = rw.awarded;
    }

    res.status(201).json({
      success: true,
      submission,
      results: outcome.results,
      rewardAwarded,
      streak,
    });
  })
);

// GET /api/coding/submissions (FR-094)
router.get(
  '/submissions',
  authenticate,
  asyncHandler(async (req, res) => {
    const filter = { studentId: req.user._id };
    if (req.query.problemId) filter.problemId = req.query.problemId;
    const submissions = await CodingSubmission.find(filter)
      .populate('problemId', 'title difficulty topic')
      .sort({ submittedAt: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, submissions });
  })
);

// POST /api/coding/problems - Admin/Teacher creates coding problem
router.post(
  '/problems',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(problemSchema),
  asyncHandler(async (req, res) => {
    const slug = `${toSlug(req.body.title)}-${Date.now().toString(36).slice(-4)}`;
    const problem = await CodingProblem.create({
      ...req.body,
      companyId: req.body.companyId || null,
      slug,
      createdBy: req.user._id,
    });
    await logAudit({ req, action: 'CODING_PROBLEM_CREATE', entityType: 'CodingProblem', entityId: problem._id });
    res.status(201).json({ success: true, problem });
  })
);

// PUT /api/coding/problems/:id - Admin/Teacher updates coding problem
router.put(
  '/problems/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(problemSchema.partial()),
  asyncHandler(async (req, res) => {
    const problem = await CodingProblem.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!problem) throw new AppError('Coding problem not found', 404, 'NOT_FOUND');
    res.json({ success: true, problem });
  })
);

// DELETE /api/coding/problems/:id - Admin/Teacher deletes coding problem
router.delete(
  '/problems/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const deleted = await CodingProblem.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Coding problem not found', 404, 'NOT_FOUND');
    await CodingSubmission.deleteMany({ problemId: req.params.id });
    res.json({ success: true, message: 'Coding problem deleted' });
  })
);

module.exports = router;
