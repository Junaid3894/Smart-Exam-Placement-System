const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema(
  {
    attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamAttempt', required: true, unique: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['exam', 'mock'], required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', default: null, index: true },
    mockTestId: { type: mongoose.Schema.Types.ObjectId, ref: 'MockTest', default: null, index: true },
    title: { type: String, required: true },
    obtainedMarks: { type: Number, required: true },
    totalMarks: { type: Number, required: true },
    passingMarks: { type: Number, default: 0 },
    percentage: { type: Number, required: true },
    resultStatus: { type: String, enum: ['Pass', 'Fail'], required: true },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    unattemptedCount: { type: Number, default: 0 },
    timeSpentSeconds: { type: Number, default: 0 },
    fullscreenExits: { type: Number, default: 0 },
    autoSubmittedByViolation: { type: Boolean, default: false },
    sectionAnalysis: [
      {
        sectionName: String,
        total: Number,
        attempted: Number,
        correct: Number,
        incorrect: Number,
        obtainedMarks: Number,
        maxMarks: Number,
      },
    ],
    topicAnalysis: [
      {
        topicName: String,
        total: Number,
        correct: Number,
        incorrect: Number,
        accuracy: Number,
      },
    ],
    questionReview: [
      {
        questionId: mongoose.Schema.Types.ObjectId,
        questionText: String,
        sectionName: String,
        topicName: String,
        difficulty: String,
        options: [{ id: String, text: String }],
        selectedAnswer: mongoose.Schema.Types.Mixed,
        correctAnswer: String,
        isCorrect: Boolean,
        explanation: String,
        marksAwarded: Number,
        maxMarks: Number,
      },
    ],
    isPublished: { type: Boolean, default: true, index: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

resultSchema.index({ studentId: 1, createdAt: -1 });
resultSchema.index({ examId: 1, isPublished: 1 });

module.exports = mongoose.model('Result', resultSchema);
