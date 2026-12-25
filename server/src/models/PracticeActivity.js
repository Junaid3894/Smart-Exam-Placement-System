const mongoose = require('mongoose');

const practiceActivitySchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true }, // YYYY-MM-DD in IST (BR-17)
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    goalTarget: { type: Number, default: 10 },
    testSubmitted: { type: Boolean, default: false },
    qualified: { type: Boolean, default: false }, // True when distinct questionIds.length >= goalTarget
  },
  { timestamps: true }
);

practiceActivitySchema.index({ studentId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('PracticeActivity', practiceActivitySchema);
