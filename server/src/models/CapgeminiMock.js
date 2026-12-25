const mongoose = require('mongoose');

const mcqItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    topic: { type: String, required: true },
    questionText: { type: String, required: true },
    options: [{ id: String, text: String, _id: false }],
    correctAnswer: { type: String, required: true, select: false },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const codeItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    title: { type: String, required: true },
    topic: { type: String, required: true },
    prompt: { type: String, required: true },
    functionName: { type: String, required: true },
    starterCode: { type: String, required: true },
    sampleInput: { type: String, default: '' },
    sampleOutput: { type: String, default: '' },
    testCases: [
      {
        input: String,
        expectedOutput: String,
        isHidden: { type: Boolean, default: false },
        _id: false,
      },
    ],
  },
  { _id: false }
);

const cognitiveGameItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    gameType: {
      type: String,
      enum: ['motion', 'grid', 'switch', 'digit', 'deductive', 'inductive'],
      required: true,
    },
    title: { type: String, required: true },
    instructions: { type: String, required: true },
    promptData: { type: mongoose.Schema.Types.Mixed, required: true },
    options: [{ id: String, text: String, _id: false }],
    correctAnswer: { type: String, required: true, select: false },
    parSeconds: { type: Number, default: 180 },
  },
  { _id: false }
);

const behaviouralItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    trait: { type: String, required: true },
    statement: { type: String, required: true },
    options: [{ id: String, text: String, _id: false }],
  },
  { _id: false }
);

const capgeminiMockSchema = new mongoose.Schema(
  {
    mockNumber: { type: Number, required: true, unique: true, enum: [1, 2, 3, 4, 5, 6] },
    title: { type: String, required: true },
    description: { type: String, default: 'Six-section practice exam in full-screen mode.' },
    focusSummary: { type: String, required: true },
    disclaimer: {
      type: String,
      default: 'Capgemini Exceller-style practice mock. Not an official Capgemini exam paper.',
    },
    accessType: { type: String, enum: ['Free', 'Premium'], default: 'Free' },
    attemptLimit: { type: Number, default: 3, min: 0 },
    totalItems: { type: Number, default: 107 },
    totalMarks: { type: Number, default: 185 },
    totalMinutes: { type: Number, default: 174 },
    sections: {
      english: {
        durationMinutes: { type: Number, default: 25 },
        items: { type: [mcqItemSchema], default: [] },
      },
      technical: {
        durationMinutes: { type: Number, default: 40 },
        items: { type: [mcqItemSchema], default: [] },
      },
      debugging: {
        durationMinutes: { type: Number, default: 20 },
        items: { type: [codeItemSchema], default: [] },
      },
      coding: {
        durationMinutes: { type: Number, default: 45 },
        items: { type: [codeItemSchema], default: [] },
      },
      cognitive: {
        durationMinutes: { type: Number, default: 24 },
        items: { type: [cognitiveGameItemSchema], default: [] },
      },
      behavioural: {
        durationMinutes: { type: Number, default: 20 },
        items: { type: [behaviouralItemSchema], default: [] },
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CapgeminiMock', capgeminiMockSchema);
