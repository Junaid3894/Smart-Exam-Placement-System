const mongoose = require('mongoose');

const SECTION_KEYS = ['english', 'technical', 'debugging', 'coding', 'cognitive', 'behavioural'];

const sectionStateSchema = new mongoose.Schema(
  {
    key: { type: String, enum: SECTION_KEYS, required: true },
    label: { type: String, required: true },
    order: { type: Number, required: true },
    durationMinutes: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Locked', 'InProgress', 'Submitted', 'AutoSubmitted'],
      default: 'Locked',
    },
    startedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    timeSpentSeconds: { type: Number, default: 0 },
    answers: { type: mongoose.Schema.Types.Mixed, default: {} },
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    scored: { type: Boolean, default: true },
    weakTopics: { type: [String], default: [] },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const capgeminiAttemptSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    mockId: { type: mongoose.Schema.Types.ObjectId, ref: 'CapgeminiMock', required: true },
    mockNumber: { type: Number, required: true, enum: [1, 2, 3, 4, 5, 6] },
    title: { type: String, required: true },
    currentSectionIndex: { type: Number, default: 0, min: 0, max: 5 },
    sections: { type: [sectionStateSchema], default: [] },
    status: {
      type: String,
      enum: ['InProgress', 'Completed'],
      default: 'InProgress',
      index: true,
    },
    totalScore: { type: Number, default: 0 },
    maxTotalScore: { type: Number, default: 0 },
    overallPercentage: { type: Number, default: 0 },
    weakTopics: { type: [String], default: [] },
    behaviouralProfile: { type: mongoose.Schema.Types.Mixed, default: {} },
    fullscreenExits: { type: Number, default: 0 },
    autoSubmittedByViolation: { type: Boolean, default: false },
    violationTimes: { type: [Date], default: [] },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

capgeminiAttemptSchema.index({ studentId: 1, mockNumber: 1, createdAt: -1 });

module.exports = mongoose.model('CapgeminiAttempt', capgeminiAttemptSchema);
