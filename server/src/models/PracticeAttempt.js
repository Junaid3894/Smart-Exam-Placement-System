const mongoose = require('mongoose');

const practiceAttemptSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy' },
    selectedAnswer: { type: mongoose.Schema.Types.Mixed, required: true },
    isCorrect: { type: Boolean, required: true, index: true },
    timeSpent: { type: Number, default: 0, min: 0 }, // seconds
    attemptedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

practiceAttemptSchema.index({ studentId: 1, questionId: 1, attemptedAt: -1 });
practiceAttemptSchema.index({ studentId: 1, categoryId: 1, isCorrect: 1 });

module.exports = mongoose.model('PracticeAttempt', practiceAttemptSchema);
