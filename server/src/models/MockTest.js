const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    durationMinutes: { type: Number, default: 0 },
  },
  { _id: false }
);

const mockTestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    duration: { type: Number, required: true, min: 1 }, // minutes
    totalMarks: { type: Number, required: true, min: 1 },
    passingMarks: { type: Number, default: 0, min: 0 },
    negativeMarking: { type: Boolean, default: false },
    negativeMarksPerQuestion: { type: Number, default: 0.25, min: 0 },
    sections: { type: [sectionSchema], default: [] },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    attemptLimit: { type: Number, default: 3, min: 0 }, // 0 = unlimited
    accessType: { type: String, enum: ['Free', 'Premium'], default: 'Free' },
    shuffleQuestions: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['Draft', 'Published'], default: 'Published', index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MockTest', mockTestSchema);
