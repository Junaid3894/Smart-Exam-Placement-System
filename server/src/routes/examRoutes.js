const express = require('express');
const { z } = require('zod');

const Examination = require('../models/Examination');
const Question = require('../models/Question');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const ExamAttempt = require('../models/ExamAttempt');
const Result = require('../models/Result');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { finalizeAttempt, autoSubmitIfExpired } = require('../services/evaluationService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const examSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().optional(),
  instructions: z.array(z.string()).optional(),
  duration: z.coerce.number().int().min(1).max(300),
  totalMarks: z.coerce.number().min(1).optional(),
  passingMarks: z.coerce.number().min(0),
  negativeMarking: z.boolean().default(false),
  negativeMarksPerQuestion: z.coerce.number().min(0).default(0.25),
  startTime: z.string().or(z.date()),
  endTime: z.string().or(z.date()),
  sections: z
    .array(
      z.object({
        name: z.string().min(1),
        questionIds: z.array(z.string()).default([]),
      })
    )
    .optional(),
  questionIds: z.array(z.string()).default([]),
  assignedStudentIds: z.array(z.string()).optional(),
  assignAllStudents: z.boolean().default(true),
  attemptLimit: z.coerce.number().int().min(1).default(1),
  resultVisibility: z.enum(['Immediate', 'After Approval']).default('Immediate'),
  status: z.enum(['Draft', 'Published', 'Closed']).default('Draft'),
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

const wordExamSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().optional(),
  duration: z.coerce.number().int().min(1).max(300),
  marksPerQuestion: z.coerce.number().min(0.25).default(1),
  negativeMarking: z.coerce.number().min(0).default(0),
  passingMarks: z.coerce.number().min(0).optional(),
  resultVisibility: z.enum(['Immediate', 'After Approval']).default('Immediate'),
  startTime: z.string().or(z.date()).optional(),
  endTime: z.string().or(z.date()).optional(),
  categoryId: z.string().optional(),
  topicId: z.string().optional(),
  questions: z
    .array(
      z.object({
        questionText: z.string().trim().min(1),
        options: z.array(z.string().trim().min(1)).length(4),
        correctAnswer: z.enum(['A', 'B', 'C', 'D']),
        explanation: z.string().optional(),
      })
    )
    .min(1),
});

async function buildExamSnapshot(questionIds, sections = []) {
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

function isStudentEligible(exam, userId) {
  if (exam.assignAllStudents) return true;
  return (exam.assignedStudentIds || []).some((id) => String(id) === String(userId));
}

function sanitizeExamAttempt(attempt) {
  const remainingSeconds = Math.max(
    0,
    Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
  );
  return {
    _id: attempt._id,
    examId: attempt.examId,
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
    tabSwitchCount: attempt.tabSwitchCount || 0,
    fullscreenExits: attempt.fullscreenExits || 0,
    autoSubmittedByViolation: Boolean(attempt.autoSubmittedByViolation),
    violationTimes: attempt.violationTimes || [],
    status: attempt.status,
    // NEVER return correctAnswer or explanation during an active exam (BR-04, TC-015)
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

// GET /api/exams (FR-076)
router.get(
  '/exams',
  authenticate,
  asyncHandler(async (req, res) => {
    const isStaff = ['Admin', 'Teacher'].includes(req.user.role);
    const filter = {};
    if (req.user.role === 'Teacher') {
      filter.createdBy = req.user._id;
    } else if (req.user.role === 'Student') {
      filter.status = { $in: ['Published', 'Closed'] };
      filter.$or = [{ assignAllStudents: true }, { assignedStudentIds: req.user._id }];
    }

    const exams = await Examination.find(filter)
      .populate('createdBy', 'name email')
      .sort({ startTime: -1 })
      .lean();

    const now = Date.now();

    // Submission counts per exam (for Teacher Dashboard stats & Delete modal — FR-EXM-01, FR-EXM-04)
    let submissionCountByExam = new Map();
    if (isStaff && exams.length > 0) {
      const subCounts = await ExamAttempt.aggregate([
        { $match: { kind: 'exam', examId: { $in: exams.map((e) => e._id) }, status: { $in: ['Submitted', 'AutoSubmitted'] } } },
        { $group: { _id: '$examId', count: { $sum: 1 } } },
      ]);
      submissionCountByExam = new Map(subCounts.map((s) => [String(s._id), s.count]));
    }

    let attemptByExam = new Map();
    if (!isStaff) {
      const attempts = await ExamAttempt.find({
        studentId: req.user._id,
        kind: 'exam',
        examId: { $in: exams.map((e) => e._id) },
      })
        .select('examId status obtainedMarks submittedAt')
        .sort({ createdAt: -1 })
        .lean();

      const results = await Result.find({ attemptId: { $in: attempts.map((a) => a._id) } })
        .select('attemptId isPublished percentage resultStatus')
        .lean();
      const rMap = new Map(results.map((r) => [String(r.attemptId), r]));

      for (const a of attempts) {
        const key = String(a.examId);
        if (!attemptByExam.has(key)) {
          attemptByExam.set(key, {
            _id: a._id,
            status: a.status,
            obtainedMarks: a.obtainedMarks,
            submittedAt: a.submittedAt,
            result: rMap.get(String(a._id)) || null,
          });
        }
      }
    }

    res.json({
      success: true,
      serverNow: new Date(),
      exams: exams.map((e) => {
        const starts = new Date(e.startTime).getTime();
        const ends = new Date(e.endTime).getTime();
        const windowState = now < starts ? 'upcoming' : now > ends ? 'ended' : 'live';
        return {
          ...e,
          questionCount: e.questionIds?.length || 0,
          submissionCount: submissionCountByExam.get(String(e._id)) || 0,
          windowState,
          myAttempt: attemptByExam.get(String(e._id)) || null,
        };
      }),
    });
  })
);

// GET /api/exams/stats - Teacher/Admin exam dashboard statistics (FR-EXM-01)
router.get(
  '/exams/stats',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const examFilter = req.user.role === 'Teacher' ? { createdBy: req.user._id } : {};
    const myExamIds = await Examination.find(examFilter).distinct('_id');
    const [studentsParticipated, submissionsReceived] = myExamIds.length
      ? await Promise.all([
          ExamAttempt.distinct('studentId', { kind: 'exam', examId: { $in: myExamIds } }),
          ExamAttempt.countDocuments({
            kind: 'exam',
            examId: { $in: myExamIds },
            status: { $in: ['Submitted', 'AutoSubmitted'] },
          }),
        ])
      : [[], 0];

    res.json({
      success: true,
      stats: {
        totalExams: myExamIds.length,
        studentsParticipated: studentsParticipated.length,
        submissionsReceived,
      },
    });
  })
);

// GET /api/exams/template.docx - Downloadable Word template following Appendix A (FR-EXC-10)
router.get(
  '/exams/template.docx',
  asyncHandler(async (_req, res) => {
    const sampleLines = [
      'Q1. Find the average of 65, 85, 70, 90, and 105.',
      'A) 75',
      'B) 83',
      'C) 80',
      'D) 87',
      'Answer: B',
      'Explanation: The sum is 415. Dividing by 5 gives 83.',
      '',
      'Q2. Which data structure follows the Last-In, First-Out (LIFO) principle?',
      'A) Queue',
      'B) Stack',
      'C) Linked List',
      'D) Heap',
      'Answer: B',
      'Explanation: A stack inserts and removes elements from the same end (top), following LIFO.',
      '',
      'Q3. What is the time complexity of Binary Search on a sorted array of size n?',
      'A) O(n)',
      'B) O(n log n)',
      'C) O(log n)',
      'D) O(1)',
      'Answer: C',
      'Explanation: Binary search halves the search interval on each comparison, yielding O(log n).',
    ];

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: sampleLines.map(
            (text) =>
              new Paragraph({
                children: [new TextRun({ text, size: 22 })],
              })
          ),
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="ExamFlow-Sample-Template.docx"');
    res.send(buffer);
  })
);

// GET /api/exams/:id - Single examination details (for Instructions page — FR-INS-01)
router.get(
  '/exams/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id)
      .populate('createdBy', 'name email')
      .lean();
    if (!exam) {
      throw new AppError('This exam is no longer available.', 404, 'EXAM_DELETED');
    }
    if (req.user.role === 'Student' && exam.status !== 'Published') {
      throw new AppError('This exam is no longer available.', 404, 'EXAM_DELETED');
    }
    const now = Date.now();
    const starts = new Date(exam.startTime).getTime();
    const ends = new Date(exam.endTime).getTime();
    const windowState = now < starts ? 'upcoming' : now > ends ? 'ended' : 'live';
    res.json({
      success: true,
      exam: {
        ...exam,
        questionCount: exam.questionIds?.length || 0,
        windowState,
      },
    });
  })
);

// POST /api/exams/from-questions - Create & publish exam directly from parsed Word (.docx) questions (FR-EXC-12)
router.post(
  '/exams/from-questions',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(wordExamSchema),
  asyncHandler(async (req, res) => {
    const {
      title,
      description = '',
      duration,
      marksPerQuestion = 1,
      negativeMarking = 0,
      passingMarks,
      resultVisibility = 'Immediate',
      startTime,
      endTime,
      categoryId,
      topicId,
      questions,
    } = req.body;

    let resolvedCategoryId = categoryId;
    let resolvedTopicId = topicId;

    if (!resolvedCategoryId) {
      let cat = await Category.findOne({ slug: 'examflow-imports' });
      if (!cat) {
        cat = await Category.create({
          name: 'ExamFlow Imports',
          slug: 'examflow-imports',
          type: 'Technical',
          section: 'Technical',
          description: 'Questions imported from Word (.docx) examination files.',
          displayOrder: 99,
          isActive: false,
        });
      }
      resolvedCategoryId = cat._id;
    }

    if (!resolvedTopicId) {
      let topic = await Topic.findOne({ categoryId: resolvedCategoryId, name: 'General' });
      if (!topic) {
        topic = await Topic.create({
          categoryId: resolvedCategoryId,
          name: 'General',
          description: 'Imported MCQ questions',
          displayOrder: 1,
        });
      }
      resolvedTopicId = topic._id;
    }

    const letters = ['A', 'B', 'C', 'D'];
    const qDocs = questions.map((q) => ({
      categoryId: resolvedCategoryId,
      topicId: resolvedTopicId,
      questionText: q.questionText,
      questionType: 'MCQ',
      options: q.options.map((text, idx) => ({ id: letters[idx], text })),
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
      difficulty: 'Medium',
      marks: marksPerQuestion,
      negativeMarks: negativeMarking,
      source: `Word Import: ${title}`,
      createdBy: req.user._id,
      status: 'Published',
    }));

    const insertedQuestions = await Question.insertMany(qDocs);
    const totalMarks = Number((insertedQuestions.length * marksPerQuestion).toFixed(2));
    const effectivePassing = passingMarks !== undefined ? passingMarks : Number((totalMarks * 0.4).toFixed(2));

    const start = startTime ? new Date(startTime) : new Date(Date.now() - 5 * 60 * 1000);
    const end = endTime ? new Date(endTime) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const exam = await Examination.create({
      title,
      description,
      duration,
      totalMarks,
      passingMarks: Math.min(effectivePassing, totalMarks),
      negativeMarking: negativeMarking > 0,
      negativeMarksPerQuestion: negativeMarking,
      startTime: start,
      endTime: end,
      questionIds: insertedQuestions.map((q) => q._id),
      assignAllStudents: true,
      attemptLimit: 1,
      resultVisibility,
      createdBy: req.user._id,
      status: 'Published',
    });

    await logAudit({
      req,
      action: 'EXAM_CREATE_DOCX',
      entityType: 'Examination',
      entityId: exam._id,
      details: { title, questionCount: insertedQuestions.length },
    });

    res.status(201).json({
      success: true,
      message: 'Exam published successfully!',
      exam,
      questionCount: insertedQuestions.length,
    });
  })
);

// POST /api/exams - Teacher/Admin creates exam (FR-069–FR-074)
router.post(
  '/exams',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(examSchema),
  asyncHandler(async (req, res) => {
    const startTime = new Date(req.body.startTime);
    const endTime = new Date(req.body.endTime);
    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime()) || endTime <= startTime) {
      throw new AppError('End time must be after start time', 400, 'INVALID_WINDOW');
    }

    const qIds = req.body.questionIds.length
      ? req.body.questionIds
      : (req.body.sections || []).flatMap((s) => s.questionIds || []);
    if (qIds.length === 0) {
      throw new AppError('Select at least one question for the examination', 400, 'NO_QUESTIONS');
    }

    const qs = await Question.find({ _id: { $in: qIds } }).select('marks').lean();
    const computedMarks = qs.reduce((acc, q) => acc + (Number(q.marks) || 1), 0);
    const totalMarks = req.body.totalMarks || computedMarks;

    if (req.body.passingMarks > totalMarks) {
      throw new AppError('Passing marks cannot exceed total marks', 400, 'INVALID_PASSING_MARKS');
    }

    const exam = await Examination.create({
      ...req.body,
      startTime,
      endTime,
      questionIds: qIds,
      totalMarks,
      createdBy: req.user._id,
    });
    await logAudit({ req, action: 'EXAM_CREATE', entityType: 'Examination', entityId: exam._id });
    res.status(201).json({ success: true, exam });
  })
);

// PUT /api/exams/:id - Teacher/Admin updates exam
router.put(
  '/exams/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  validate(examSchema.partial()),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id);
    if (!exam) throw new AppError('Examination not found', 404, 'NOT_FOUND');
    if (req.user.role === 'Teacher' && String(exam.createdBy) !== String(req.user._id)) {
      throw new AppError('You can only edit examinations you created', 403, 'FORBIDDEN');
    }

    const update = { ...req.body };
    if (update.startTime) update.startTime = new Date(update.startTime);
    if (update.endTime) update.endTime = new Date(update.endTime);

    const effectiveStart = update.startTime || exam.startTime;
    const effectiveEnd = update.endTime || exam.endTime;
    if (isNaN(new Date(effectiveStart).getTime()) || isNaN(new Date(effectiveEnd).getTime()) || new Date(effectiveEnd) <= new Date(effectiveStart)) {
      throw new AppError('End time must be after start time', 400, 'INVALID_WINDOW');
    }

    if (Array.isArray(update.questionIds) && update.questionIds.length > 0) {
      const qs = await Question.find({ _id: { $in: update.questionIds } }).select('marks').lean();
      update.totalMarks = qs.reduce((acc, q) => acc + (Number(q.marks) || 1), 0);
    }

    const effectiveTotal = update.totalMarks ?? exam.totalMarks;
    const effectivePassing = update.passingMarks ?? exam.passingMarks;
    if (effectivePassing > effectiveTotal) {
      throw new AppError('Passing marks cannot exceed total marks', 400, 'INVALID_PASSING_MARKS');
    }

    Object.assign(exam, update);
    await exam.save();
    await logAudit({ req, action: 'EXAM_UPDATE', entityType: 'Examination', entityId: exam._id });
    res.json({ success: true, exam });
  })
);

// DELETE /api/exams/:id - Admin/Owner Teacher with cascade delete of submissions (FR-EXM-05)
router.delete(
  '/exams/:id',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id);
    if (!exam) throw new AppError('Examination not found', 404, 'NOT_FOUND');
    if (req.user.role === 'Teacher' && String(exam.createdBy) !== String(req.user._id)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const [delAttempts, delResults] = await Promise.all([
      ExamAttempt.deleteMany({ kind: 'exam', examId: exam._id }),
      Result.deleteMany({ kind: 'exam', examId: exam._id }),
    ]);
    await exam.deleteOne();

    await logAudit({
      req,
      action: 'EXAM_DELETE',
      entityType: 'Examination',
      entityId: req.params.id,
      details: { deletedAttempts: delAttempts.deletedCount, deletedResults: delResults.deletedCount },
    });
    res.json({
      success: true,
      message: 'Exam deleted successfully',
      deletedSubmissions: delAttempts.deletedCount,
    });
  })
);

// POST /api/exams/:id/publish (FR-075)
router.post(
  '/exams/:id/publish',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id);
    if (!exam) throw new AppError('Examination not found', 404, 'NOT_FOUND');
    if (req.user.role === 'Teacher' && String(exam.createdBy) !== String(req.user._id)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    exam.status = exam.status === 'Published' ? 'Draft' : 'Published';
    await exam.save();
    await logAudit({
      req,
      action: exam.status === 'Published' ? 'EXAM_PUBLISH' : 'EXAM_UNPUBLISH',
      entityType: 'Examination',
      entityId: exam._id,
    });
    res.json({ success: true, exam });
  })
);

// POST /api/exams/:id/start (FR-078, FR-079, BR-05, BR-06, BR-07, TC-009!)
router.post(
  '/exams/:id/start',
  authenticate,
  asyncHandler(async (req, res) => {
    const exam = await Examination.findById(req.params.id).lean();
    if (!exam || exam.status !== 'Published') {
      throw new AppError('Examination is not available', 404, 'NOT_FOUND');
    }
    if (!isStudentEligible(exam, req.user._id) && req.user.role === 'Student') {
      throw new AppError('You are not eligible for this examination', 403, 'NOT_ELIGIBLE');
    }

    const now = new Date();
    const startMs = new Date(exam.startTime).getTime();
    const endMs = new Date(exam.endTime).getTime();

    // Resume an active attempt if one exists
    const existingActive = await ExamAttempt.findOne({
      studentId: req.user._id,
      kind: 'exam',
      examId: exam._id,
      status: 'InProgress',
    });
    if (existingActive) {
      const auto = await autoSubmitIfExpired(existingActive);
      if (!auto) {
        return res.json({ success: true, resumed: true, attempt: sanitizeExamAttempt(existingActive) });
      }
    }

    // BR-05, TC-009: Enforce availability window on server time
    if (now.getTime() < startMs) {
      throw new AppError('Examination has not started yet', 403, 'EXAM_NOT_STARTED');
    }
    if (now.getTime() > endMs) {
      throw new AppError('Examination window has ended', 403, 'EXAM_ENDED');
    }

    // BR-06: Enforce attempt limit on server
    const attemptCount = await ExamAttempt.countDocuments({
      studentId: req.user._id,
      kind: 'exam',
      examId: exam._id,
    });
    if (attemptCount >= exam.attemptLimit) {
      throw new AppError('You have already used your allowed attempt for this examination', 403, 'ATTEMPT_LIMIT_REACHED');
    }

    const snapshot = await buildExamSnapshot(exam.questionIds, exam.sections);
    if (snapshot.length === 0) {
      throw new AppError('Examination has no questions configured', 400, 'NO_QUESTIONS');
    }

    // Server controls expiry time: whichever comes first — duration or exam window endTime (BR-07)
    const durationEnd = now.getTime() + exam.duration * 60 * 1000;
    const expiresAt = new Date(Math.min(durationEnd, endMs));
    const totalMarks = snapshot.reduce((acc, q) => acc + (q.marks || 1), 0);

    const attempt = await ExamAttempt.create({
      studentId: req.user._id,
      kind: 'exam',
      examId: exam._id,
      title: exam.title,
      durationMinutes: exam.duration,
      totalMarks,
      passingMarks: exam.passingMarks,
      negativeMarking: exam.negativeMarking,
      negativeMarksPerQuestion: exam.negativeMarksPerQuestion,
      resultVisibility: exam.resultVisibility,
      questionSnapshot: snapshot,
      answers: [],
      startedAt: now,
      expiresAt,
      status: 'InProgress',
    });

    await logAudit({
      req,
      action: 'EXAM_START',
      entityType: 'ExamAttempt',
      entityId: attempt._id,
      details: { examId: exam._id },
    });

    res.status(201).json({ success: true, resumed: false, attempt: sanitizeExamAttempt(attempt) });
  })
);

// GET /api/exam-attempts/:id/questions (TC-020: restores saved answers + server remaining time)
router.get(
  '/exam-attempts/:id/questions',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
    if (String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    if (attempt.kind === 'exam' && attempt.examId) {
      const stillExists = await Examination.exists({ _id: attempt.examId });
      if (!stillExists) {
        throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
      }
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
      const result = await Result.findOne({ attemptId: attempt._id }).select('_id isPublished').lean();
      return res.json({ success: true, status: attempt.status, resultId: result?._id, isPublished: result?.isPublished });
    }

    res.json({ success: true, attempt: sanitizeExamAttempt(attempt) });
  })
);

// PUT /api/exam-attempts/:id/answers (FR-081, TC-010)
router.put(
  '/exam-attempts/:id/answers',
  authenticate,
  validate(saveAnswersSchema),
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
    if (String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    if (attempt.kind === 'exam' && attempt.examId) {
      const stillExists = await Examination.exists({ _id: attempt.examId });
      if (!stillExists) {
        throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
      }
    }

    const auto = await autoSubmitIfExpired(attempt);
    if (auto) {
      return res.status(409).json({
        success: false,
        message: 'Examination time expired and your attempt was auto-submitted.',
        code: 'TIME_EXPIRED',
        resultId: auto.result?._id,
      });
    }
    if (attempt.status !== 'InProgress') {
      throw new AppError('Examination already submitted', 409, 'ALREADY_SUBMITTED');
    }

    const validQIds = new Set(attempt.questionSnapshot.map((q) => String(q.questionId)));
    const map = new Map(attempt.answers.map((a) => [String(a.questionId), a.toObject()]));
    for (const incoming of req.body.answers) {
      if (!validQIds.has(incoming.questionId)) continue;
      map.set(incoming.questionId, {
        questionId: incoming.questionId,
        selectedAnswer: incoming.selectedAnswer,
        markedForReview: Boolean(incoming.markedForReview),
        visited: Boolean(incoming.visited || incoming.selectedAnswer !== null || incoming.markedForReview),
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

// POST /api/exam-attempts/:id/event - log tab-switch & fullscreen exit violations (FR-FS-15, FR-FS-19, Section 13.1)
router.post(
  '/exam-attempts/:id/event',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    if (attempt.status === 'InProgress') {
      const now = new Date();
      const times = attempt.violationTimes || [];
      const lastMs = times.length ? new Date(times[times.length - 1]).getTime() : 0;
      const isDuplicate = now.getTime() - lastMs < 1500;

      if (req.body.type === 'tab_switch') {
        if (!isDuplicate) {
          attempt.tabSwitchCount = (attempt.tabSwitchCount || 0) + 1;
          attempt.fullscreenExits = (attempt.fullscreenExits || 0) + 1;
          attempt.violationTimes = [...times, now];
          await attempt.save();
        }
      } else if (req.body.type === 'fullscreen_exit') {
        if (!isDuplicate) {
          attempt.fullscreenExits = (attempt.fullscreenExits || 0) + 1;
          attempt.violationTimes = [...times, now];
          await attempt.save();
        }
      }
    }
    res.json({
      success: true,
      tabSwitchCount: attempt.tabSwitchCount || 0,
      fullscreenExits: attempt.fullscreenExits || 0,
      violationTimes: attempt.violationTimes || [],
    });
  })
);

// POST /api/exam-attempts/:id/submit (FR-082–FR-084, BR-08, TC-012!)
router.post(
  '/exam-attempts/:id/submit',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id);
    if (!attempt) throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
    if (String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    if (attempt.kind === 'exam' && attempt.examId) {
      const stillExists = await Examination.exists({ _id: attempt.examId });
      if (!stillExists) {
        throw new AppError('This exam is no longer available.', 410, 'EXAM_DELETED');
      }
    }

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
      throw new AppError('Duplicate submission rejected: examination already finalized', 409, 'ALREADY_SUBMITTED');
    }

    await logAudit({
      req,
      action: isExpired ? 'EXAM_AUTO_SUBMIT' : 'EXAM_SUBMIT',
      entityType: 'ExamAttempt',
      entityId: attempt._id,
    });

    res.json({
      success: true,
      status: outcome.attempt.status,
      resultPublished: outcome.result.isPublished,
      result: outcome.result.isPublished
        ? outcome.result
        : {
            _id: outcome.result._id,
            title: outcome.result.title,
            isPublished: false,
            message: 'Submitted successfully. Results will be visible once published by your teacher.',
          },
    });
  })
);

// GET /api/exam-attempts/:id/status
router.get(
  '/exam-attempts/:id/status',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await ExamAttempt.findById(req.params.id).select('-questionSnapshot');
    if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    if (String(attempt.studentId) !== String(req.user._id) && req.user.role === 'Student') {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    const auto = await autoSubmitIfExpired(attempt);
    res.json({
      success: true,
      status: auto ? 'AutoSubmitted' : attempt.status,
      expiresAt: attempt.expiresAt,
      remainingSeconds: Math.max(0, Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000)),
      savedAnswerCount: attempt.answers.length,
    });
  })
);

module.exports = router;
