const mongoose = require('mongoose');

const examSectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  },
  { _id: false }
);

const examinationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    instructions: {
      type: [String],
      default: [
        'Ensure a stable internet connection before starting.',
        'The countdown timer is controlled by the server and cannot be paused.',
        'Your answers are automatically saved periodically.',
        'The exam will automatically submit when the timer expires.',
        'Do not refresh unnecessarily or switch tabs during the examination.',
      ],
    },
    duration: { type: Number, required: true, min: 1 }, // minutes
    totalMarks: { type: Number, required: true, min: 1 },
    passingMarks: { type: Number, required: true, min: 0 },
    negativeMarking: { type: Boolean, default: false },
    negativeMarksPerQuestion: { type: Number, default: 0.25, min: 0 },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true, index: true },
    sections: { type: [examSectionSchema], default: [] },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    assignedStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    assignAllStudents: { type: Boolean, default: true },
    attemptLimit: { type: Number, default: 1, min: 1 },
    shuffleQuestions: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['Draft', 'Published', 'Closed'],
      default: 'Draft',
      index: true,
    },
    resultVisibility: {
      type: String,
      enum: ['Immediate', 'After Approval'],
      default: 'Immediate',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Examination', examinationSchema);
