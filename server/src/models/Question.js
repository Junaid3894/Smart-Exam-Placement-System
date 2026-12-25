const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true }, // 'A', 'B', 'C', 'D'
    text: { type: String, required: true },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    questionText: { type: String, required: true, trim: true },
    questionType: {
      type: String,
      enum: ['MCQ', 'Descriptive', 'Coding'],
      default: 'MCQ',
    },
    options: { type: [optionSchema], default: [] },
    // Protected answer key: NEVER returned in default queries (BR-04, TC-015)
    correctAnswer: { type: String, required: true, select: false },
    explanation: { type: String, default: '' },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Easy',
      index: true,
    },
    marks: { type: Number, default: 1, min: 0 },
    negativeMarks: { type: Number, default: 0, min: 0 },
    source: { type: String, default: '' },
    year: { type: Number, default: null, index: true },
    isPYQ: { type: Boolean, default: false, index: true },
    isPremium: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: {
      type: String,
      enum: ['Draft', 'Published'],
      default: 'Published',
      index: true,
    },
  },
  { timestamps: true }
);

questionSchema.index({ categoryId: 1, status: 1, difficulty: 1 });
questionSchema.index({ topicId: 1, status: 1 });
questionSchema.index({ companyId: 1, isPYQ: 1, year: -1 });

module.exports = mongoose.model('Question', questionSchema);
