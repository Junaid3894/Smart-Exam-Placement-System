const mongoose = require('mongoose');

/**
 * Immutable snapshot of each question at the time an attempt starts (BR-09).
 * Prevents later question edits from changing historical examination results.
 */
const snapshotQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    sectionName: { type: String, default: 'General' },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, default: '' },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic' },
    topicName: { type: String, default: '' },
    questionText: { type: String, required: true },
    options: [
      {
        id: String,
        text: String,
      },
    ],
    difficulty: { type: String, default: 'Easy' },
    marks: { type: Number, default: 1 },
    negativeMarks: { type: Number, default: 0 },
    // Stored server-side inside snapshot only; NEVER returned to students during active test
    correctAnswer: { type: String, required: true, select: false },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const answerEntrySchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedAnswer: { type: mongoose.Schema.Types.Mixed, default: null },
    markedForReview: { type: Boolean, default: false },
    visited: { type: Boolean, default: false },
    timeSpent: { type: Number, default: 0 },
    savedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['exam', 'mock'], required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', default: null, index: true },
    mockTestId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockTest', default: null, index: true },
    title: { type: String, required: true },
    durationMinutes: { type: Number, required: true },
    totalMarks: { type: Number, required: true },
    passingMarks: { type: Number, default: 0 },
    negativeMarking: { type: Boolean, default: false },
    negativeMarksPerQuestion: { type: Number, default: 0 },
    resultVisibility: {
      type: String,
      enum: ['Immediate', 'After Approval'],
      default: 'Immediate',
    },
    questionSnapshot: { type: [snapshotQuestionSchema], default: [] },
    answers: { type: [answerEntrySchema], default: [] },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    submittedAt: { type: Date, default: null },
    obtainedMarks: { type: Number, default: 0 },
    tabSwitchCount: { type: Number, default: 0 },
    fullscreenExits: { type: Number, default: 0 },
    autoSubmittedByViolation: { type: Boolean, default: false },
    violationTimes: { type: [Date], default: [] },
    status: {
      type: String,
      enum: ['InProgress', 'Submitted', 'AutoSubmitted'],
      default: 'InProgress',
      index: true,
    },
  },
  { timestamps: true }
);

examAttemptSchema.index({ studentId: 1, examId: 1 });
examAttemptSchema.index({ studentId: 1, mockTestId: 1 });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema);
