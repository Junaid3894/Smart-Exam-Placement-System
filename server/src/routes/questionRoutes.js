const express = require('express');
const { z } = require('zod');

const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const { Bookmark, QuestionReport } = require('../models/Extras');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const optionSchema = z.object({
  id: z.string().min(1).max(4),
  text: z.string().min(1),
});

const questionSchema = z.object({
  categoryId: z.string().min(1),
  topicId: z.string().min(1),
  companyId: z.string().nullable().optional(),
  questionText: z.string().trim().min(5),
  questionType: z.enum(['MCQ', 'Descriptive', 'Coding']).default('MCQ'),
  options: z.array(optionSchema).min(2).max(6).optional(),
  correctAnswer: z.string().min(1),
  explanation: z.string().optional(),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Easy'),
  marks: z.coerce.number().min(0).default(1),
  negativeMarks: z.coerce.number().min(0).default(0),
  source: z.string().optional(),
  year: z.coerce.number().int().min(1990).max(2035).nullable().optional(),
  isPYQ: z.boolean().optional(),
  isPremium: z.boolean().optional(),
  status: z.enum(['Draft', 'Published']).default('Published'),
});

function normalizeQuestionText(text) {
  return String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateMcqCompleteness(data) {
  if ((data.questionType || 'MCQ') !== 'MCQ') return null;
  if (!Array.isArray(data.options) || data.options.length !== 4) {
    return 'Each MCQ must have exactly 4 options (FR-175).';
  }
  const optIds = new Set(data.options.map((o) => String(o.id).toUpperCase()));
  if (!optIds.has(String(data.correctAnswer || '').toUpperCase())) {
    return 'Correct answer must match one of the four options (FR-175).';
  }
  if (data.status === 'Published' && !String(data.explanation || '').trim()) {
    return 'Published MCQs must include an explanation (FR-175).';
  }
  return null;
}

const reportSchema = z.object({
  reason: z.string().trim().min(5, 'Please describe the issue (at least 5 characters)').max(500),
});

// GET /api/questions - list questions (Students NEVER receive correctAnswer! BR-04, TC-015)
router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const {
      categoryId,
      topicId,
      companyId,
      difficulty,
      isPYQ,
      year,
      status,
      search,
      page = 1,
      limit = 25,
    } = req.query;

    const isStaff = req.user.role === 'Admin' || req.user.role === 'Teacher';
    const filter = {};
    if (categoryId) filter.categoryId = categoryId;
    if (topicId) filter.topicId = topicId;
    if (companyId) filter.companyId = companyId;
    if (difficulty) filter.difficulty = difficulty;
    if (isPYQ === 'true') filter.isPYQ = true;
    if (year) filter.year = Number(year);
    if (search) filter.questionText = new RegExp(search.trim(), 'i');

    if (isStaff) {
      if (status) filter.status = status;
    } else {
      filter.status = 'Published';
    }

    const lim = Math.min(100, Math.max(1, Number(limit)));
    const skip = (Math.max(1, Number(page)) - 1) * lim;

    let query = Question.find(filter)
      .populate('categoryId', 'name section')
      .populate('topicId', 'name')
      .populate('companyId', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(lim);

    if (isStaff) {
      query = query.select('+correctAnswer');
    }

    const [questions, total] = await Promise.all([query.lean(), Question.countDocuments(filter)]);

    // Attach bookmark status for student
    let bookmarkedSet = new Set();
    if (!isStaff) {
      const bms = await Bookmark.find({
        studentId: req.user._id,
        questionId: { $in: questions.map((q) => q._id) },
      })
        .select('questionId')
        .lean();
      bookmarkedSet = new Set(bms.map((b) => String(b.questionId)));
    }

    const enriched = questions.map((q) => ({
      ...q,
      isBookmarked: bookmarkedSet.has(String(q._id)),
    }));

    res.json({
      success: true,
      questions: enriched,
      pagination: { total, page: Number(page), limit: lim, pages: Math.ceil(total / lim) },
    });
  })
);

// GET /api/questions/bookmarks - Student bookmarked questions
router.get(
  '/bookmarks',
  authenticate,
  asyncHandler(async (req, res) => {
    const bookmarks = await Bookmark.find({ studentId: req.user._id })
      .populate({
        path: 'questionId',
        populate: [
          { path: 'categoryId', select: 'name section' },
          { path: 'topicId', select: 'name' },
          { path: 'companyId', select: 'name slug' },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      bookmarks: bookmarks.filter((b) => b.questionId).map((b) => ({
        _id: b._id,
        createdAt: b.createdAt,
        question: { ...b.questionId, isBookmarked: true },
      })),
    });
  })
);

// GET /api/questions/reports - Admin/Teacher queue (FR-148)
router.get(
  '/reports',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {};
    const reports = await QuestionReport.find(filter)
      .populate('questionId', 'questionText difficulty status')
      .populate('reportedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, reports });
  })
);

// PATCH /api/questions/reports/:reportId - Admin/Teacher resolve report
router.patch(
  '/reports/:reportId',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const { status, adminNote } = req.body;
    if (!['Open', 'Resolved', 'Dismissed'].includes(status)) {
      throw new AppError('Invalid report status', 400, 'INVALID_STATUS');
    }
    const report = await QuestionReport.findByIdAndUpdate(
      req.params.reportId,
      { status, adminNote: adminNote || '' },
      { new: true }
    );
    if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');
    res.json({ success: true, report });
  })
);

// GET /api/questions/topic-coverage - SRS v1.4 FR-173/FR-174/TC-029 compliance report
router.get(
  '/topic-coverage',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (_req, res) => {
    const [categories, topics, counts] = await Promise.all([
      Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
      Topic.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
      Question.aggregate([
        { $match: { status: 'Published', questionType: 'MCQ' } },
        {
          $group: {
            _id: { topicId: '$topicId', difficulty: '$difficulty' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const byTopic = new Map();
    for (const row of counts) {
      const tid = String(row._id.topicId);
      if (!byTopic.has(tid)) byTopic.set(tid, { Easy: 0, Medium: 0, Hard: 0, total: 0 });
      const b = byTopic.get(tid);
      b[row._id.difficulty] = row.count;
      b.total += row.count;
    }

    const catName = new Map(categories.map((c) => [String(c._id), c.name]));
    const rows = topics
      .filter((t) => catName.has(String(t.categoryId)))
      .map((t) => {
        const b = byTopic.get(String(t._id)) || { Easy: 0, Medium: 0, Hard: 0, total: 0 };
        const meetsSrsV14 = b.total >= 50 && b.Easy >= 20 && b.Medium >= 20 && b.Hard >= 10;
        return {
          topicId: t._id,
          topicName: t.name,
          categoryId: t.categoryId,
          categoryName: catName.get(String(t.categoryId)),
          Easy: b.Easy,
          Medium: b.Medium,
          Hard: b.Hard,
          total: b.total,
          meetsSrsV14,
        };
      });

    res.json({
      success: true,
      summary: {
        totalTopics: rows.length,
        compliantTopics: rows.filter((r) => r.meetsSrsV14).length,
        totalPublishedMCQs: rows.reduce((s, r) => s + r.total, 0),
        allMeetSrsV14: rows.length > 0 && rows.every((r) => r.meetsSrsV14),
      },
      topics: rows,
    });
  })
);

// POST /api/questions - Teacher/Admin creates question (BR-03, FR-175, FR-176)
router.post(
  '/',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(questionSchema),
  asyncHandler(async (req, res) => {
    const mcqErr = validateMcqCompleteness(req.body);
    if (mcqErr) throw new AppError(mcqErr, 400, 'INVALID_MCQ');

    // FR-176: Reject duplicate question within the same topic
    const dup = await Question.exists({
      topicId: req.body.topicId,
      questionText: new RegExp(`^\\s*${escapeRegex(req.body.questionText.trim())}\\s*$`, 'i'),
    });
    if (dup) {
      throw new AppError('A duplicate question already exists in this topic (FR-176).', 409, 'DUPLICATE_QUESTION');
    }

    const payload = {
      ...req.body,
      companyId: req.body.companyId || null,
      createdBy: req.user._id,
    };
    const question = await Question.create(payload);
    await logAudit({
      req,
      action: 'QUESTION_CREATE',
      entityType: 'Question',
      entityId: question._id,
    });
    res.status(201).json({ success: true, question });
  })
);

// POST /api/questions/import - Admin bulk JSON import with validation & duplicate rejection (FR-044, FR-176, FR-177)
router.post(
  '/import',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new AppError('Provide a non-empty questions array', 400, 'INVALID_IMPORT');
    }
    if (questions.length > 500) {
      throw new AppError('Maximum 500 questions per import batch', 400, 'BATCH_TOO_LARGE');
    }

    // Load existing question texts grouped by topicId for fast duplicate checking
    const topicIds = [...new Set(questions.map((q) => String(q?.topicId || '')).filter(Boolean))];
    const existingRows = topicIds.length
      ? await Question.find({ topicId: { $in: topicIds } }).select('topicId questionText').lean()
      : [];
    const seen = new Set(existingRows.map((r) => `${r.topicId}::${normalizeQuestionText(r.questionText)}`));

    const docs = [];
    const errors = [];
    questions.forEach((item, idx) => {
      const parsed = questionSchema.safeParse(item);
      if (!parsed.success) {
        errors.push({ index: idx, message: parsed.error.issues[0]?.message || 'Invalid question' });
        return;
      }
      const mcqErr = validateMcqCompleteness(parsed.data);
      if (mcqErr) {
        errors.push({ index: idx, message: mcqErr });
        return;
      }
      const key = `${parsed.data.topicId}::${normalizeQuestionText(parsed.data.questionText)}`;
      if (seen.has(key)) {
        errors.push({ index: idx, message: 'Duplicate question in this topic (FR-176)' });
        return;
      }
      seen.add(key);
      docs.push({
        ...parsed.data,
        companyId: parsed.data.companyId || null,
        createdBy: req.user._id,
      });
    });

    const inserted = docs.length ? await Question.insertMany(docs) : [];
    await logAudit({
      req,
      action: 'QUESTION_BULK_IMPORT',
      entityType: 'Question',
      details: { inserted: inserted.length, errors: errors.length },
    });

    res.status(201).json({
      success: true,
      insertedCount: inserted.length,
      errorCount: errors.length,
      errors,
    });
  })
);

// PUT /api/questions/:id - Teacher/Admin updates question (FR-175, FR-176)
router.put(
  '/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(questionSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await Question.findById(req.params.id).select('+correctAnswer');
    if (!existing) throw new AppError('Question not found', 404, 'NOT_FOUND');

    const merged = {
      ...existing.toObject(),
      ...req.body,
    };
    const mcqErr = validateMcqCompleteness(merged);
    if (mcqErr) throw new AppError(mcqErr, 400, 'INVALID_MCQ');

    if (req.body.questionText || req.body.topicId) {
      const dup = await Question.exists({
        _id: { $ne: existing._id },
        topicId: merged.topicId,
        questionText: new RegExp(`^\\s*${escapeRegex(merged.questionText.trim())}\\s*$`, 'i'),
      });
      if (dup) {
        throw new AppError('A duplicate question already exists in this topic (FR-176).', 409, 'DUPLICATE_QUESTION');
      }
    }

    const question = await Question.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).select('+correctAnswer');
    await logAudit({
      req,
      action: 'QUESTION_UPDATE',
      entityType: 'Question',
      entityId: question._id,
    });
    res.json({ success: true, question });
  })
);

// DELETE /api/questions/:id - Teacher/Admin deletes question
router.delete(
  '/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) throw new AppError('Question not found', 404, 'NOT_FOUND');
    await Bookmark.deleteMany({ questionId: req.params.id });
    await logAudit({
      req,
      action: 'QUESTION_DELETE',
      entityType: 'Question',
      entityId: req.params.id,
    });
    res.json({ success: true, message: 'Question deleted' });
  })
);

// POST /api/questions/:id/report - Student reports incorrect question
router.post(
  '/:id/report',
  authenticate,
  validate(reportSchema),
  asyncHandler(async (req, res) => {
    const q = await Question.findById(req.params.id);
    if (!q) throw new AppError('Question not found', 404, 'NOT_FOUND');
    const report = await QuestionReport.create({
      questionId: q._id,
      reportedBy: req.user._id,
      reason: req.body.reason,
    });
    res.status(201).json({ success: true, report, message: 'Report submitted for review' });
  })
);

// POST /api/questions/:id/bookmark - Toggle bookmark (FR-036, FR-043)
router.post(
  '/:id/bookmark',
  authenticate,
  asyncHandler(async (req, res) => {
    const existing = await Bookmark.findOne({
      studentId: req.user._id,
      questionId: req.params.id,
    });
    if (existing) {
      await existing.deleteOne();
      return res.json({ success: true, bookmarked: false });
    }
    const q = await Question.findById(req.params.id);
    if (!q) throw new AppError('Question not found', 404, 'NOT_FOUND');
    await Bookmark.create({ studentId: req.user._id, questionId: req.params.id });
    res.json({ success: true, bookmarked: true });
  })
);

module.exports = router;
