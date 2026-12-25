const mongoose = require('mongoose');

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, required: true }, // JSON array of arguments or raw input string
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const starterCodeSchema = new mongoose.Schema(
  {
    javascript: { type: String, default: '' },
    python: { type: String, default: '' },
    cpp: { type: String, default: '' },
    java: { type: String, default: '' },
  },
  { _id: false }
);

const codingProblemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Easy',
      index: true,
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    topic: { type: String, default: 'Arrays' },
    description: { type: String, required: true },
    constraints: [{ type: String }],
    sampleInput: { type: String, default: '' },
    sampleOutput: { type: String, default: '' },
    explanation: { type: String, default: '' },
    functionName: { type: String, required: true, trim: true },
    starterCode: { type: starterCodeSchema, default: () => ({}) },
    supportedLanguages: {
      type: [String],
      default: ['javascript', 'python', 'cpp', 'java'],
    },
    testCases: { type: [testCaseSchema], default: [] },
    marks: { type: Number, default: 10 },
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

module.exports = mongoose.model('CodingProblem', codingProblemSchema);
