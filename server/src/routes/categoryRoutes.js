const express = require('express');
const { z } = require('zod');

const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const PracticeAttempt = require('../models/PracticeAttempt');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().max(400).optional(),
  type: z.enum(['Aptitude', 'Technical', 'Verbal', 'Reasoning']).default('Aptitude'),
  section: z.enum(['Aptitude', 'Technical']).default('Aptitude'),
  icon: z.string().max(50).optional(),
  supportedCompanies: z.array(z.string()).optional(),
  displayOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

const topicSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(400).optional(),
  difficultyLevels: z.array(z.enum(['Easy', 'Medium', 'Hard'])).optional(),
  displayOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

function toSlug(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// GET /api/categories/summary (FR-166–FR-172: Aptitude/Technical cards with distinct solved counts by difficulty!)
router.get(
  '/categories/summary',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean();
    const topics = await Topic.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean();

    // Published MCQ counts grouped by category & difficulty
    const publishedCounts = await Question.aggregate([
      { $match: { status: 'Published', questionType: 'MCQ' } },
      { $group: { _id: { categoryId: '$categoryId', difficulty: '$difficulty' }, count: { $sum: 1 } } },
    ]);

    const totalByCat = new Map();
    const totalByCatDiff = new Map();
    for (const row of publishedCounts) {
      const cid = String(row._id.categoryId);
      const diff = row._id.difficulty;
      totalByCat.set(cid, (totalByCat.get(cid) || 0) + row.count);
      if (!totalByCatDiff.has(cid)) totalByCatDiff.set(cid, { Easy: 0, Medium: 0, Hard: 0 });
      totalByCatDiff.get(cid)[diff] = row.count;
    }

    // Distinct solved MCQs per category & difficulty for logged-in student (FR-172, TC-028!)
    const solvedByCat = new Map();
    if (req.user) {
      const publishedIds = await Question.find({ status: 'Published', questionType: 'MCQ' })
        .select('_id categoryId difficulty')
        .lean();
      const publishedMap = new Map(publishedIds.map((q) => [String(q._id), q]));

      const distinctCorrectQIds = await PracticeAttempt.distinct('questionId', {
        studentId: req.user._id,
        isCorrect: true,
      });

      for (const qId of distinctCorrectQIds) {
        const meta = publishedMap.get(String(qId));
        if (!meta) continue;
        const cid = String(meta.categoryId);
        if (!solvedByCat.has(cid)) solvedByCat.set(cid, { Easy: 0, Medium: 0, Hard: 0, total: 0 });
        const bucket = solvedByCat.get(cid);
        bucket[meta.difficulty] = (bucket[meta.difficulty] || 0) + 1;
        bucket.total += 1;
      }
    }

    // Topics per category
    const topicsByCat = new Map();
    for (const t of topics) {
      const cid = String(t.categoryId);
      if (!topicsByCat.has(cid)) topicsByCat.set(cid, []);
      topicsByCat.get(cid).push(t);
    }

    const cards = categories.map((c) => {
      const cid = String(c._id);
      const catTopics = topicsByCat.get(cid) || [];
      const solved = solvedByCat.get(cid) || { Easy: 0, Medium: 0, Hard: 0, total: 0 };
      const diffTotals = totalByCatDiff.get(cid) || { Easy: 0, Medium: 0, Hard: 0 };
      return {
        _id: c._id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        type: c.type,
        section: c.section,
        icon: c.icon,
        supportedCompanies: c.supportedCompanies || [],
        totalQuestions: totalByCat.get(cid) || 0,
        totalByDifficulty: diffTotals,
        solvedTotal: solved.total,
        solvedByDifficulty: {
          Easy: solved.Easy,
          Medium: solved.Medium,
          Hard: solved.Hard,
        },
        topics: catTopics.map((t) => ({ _id: t._id, name: t.name })),
        topicCount: catTopics.length,
      };
    });

    res.json({
      success: true,
      sections: {
        Aptitude: cards.filter((c) => c.section === 'Aptitude'),
        Technical: cards.filter((c) => c.section === 'Technical'),
      },
      categories: cards,
    });
  })
);

// GET /api/categories
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const includeInactive = req.query.all === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const categories = await Category.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
    res.json({ success: true, categories });
  })
);

// POST /api/categories - Admin
router.post(
  '/categories',
  authenticate,
  authorize('Admin'),
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    const slug = toSlug(req.body.name);
    const category = await Category.create({ ...req.body, slug });
    await logAudit({ req, action: 'CATEGORY_CREATE', entityType: 'Category', entityId: category._id });
    res.status(201).json({ success: true, category });
  })
);

// PUT /api/categories/:id - Admin
router.put(
  '/categories/:id',
  authenticate,
  authorize('Admin'),
  validate(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (update.name) update.slug = toSlug(update.name);
    const category = await Category.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');
    await logAudit({ req, action: 'CATEGORY_UPDATE', entityType: 'Category', entityId: category._id });
    res.json({ success: true, category });
  })
);

// GET /api/topics
router.get(
  '/topics',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.categoryId) filter.categoryId = req.query.categoryId;
    if (req.query.all !== 'true') filter.isActive = true;
    const topics = await Topic.find(filter)
      .populate('categoryId', 'name section slug')
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    res.json({ success: true, topics });
  })
);

// POST /api/topics - Admin/Teacher
router.post(
  '/topics',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(topicSchema),
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.body.categoryId);
    if (!category) throw new AppError('Parent category not found', 404, 'NOT_FOUND');
    const topic = await Topic.create(req.body);
    await logAudit({ req, action: 'TOPIC_CREATE', entityType: 'Topic', entityId: topic._id });
    res.status(201).json({ success: true, topic });
  })
);

// PUT /api/topics/:id - Admin/Teacher
router.put(
  '/topics/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(topicSchema.partial()),
  asyncHandler(async (req, res) => {
    const topic = await Topic.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!topic) throw new AppError('Topic not found', 404, 'NOT_FOUND');
    res.json({ success: true, topic });
  })
);

// GET /api/topics/:id/questions - safe questions (never returns correctAnswer for students!)
router.get(
  '/topics/:id/questions',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = { topicId: req.params.id, status: 'Published' };
    if (req.query.difficulty) filter.difficulty = req.query.difficulty;
    const questions = await Question.find(filter)
      .populate('categoryId', 'name section')
      .populate('topicId', 'name')
      .populate('companyId', 'name slug')
      .sort({ difficulty: 1, createdAt: 1 })
      .lean();
    res.json({ success: true, questions });
  })
);

module.exports = router;
