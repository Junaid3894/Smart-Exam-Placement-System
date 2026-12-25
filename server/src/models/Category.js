const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    description: { type: String, default: '' },
    type: {
      type: String,
      enum: ['Aptitude', 'Technical', 'Verbal', 'Reasoning'],
      default: 'Aptitude',
    },
    // Grouping used by Practice Category Cards (FR-166)
    section: {
      type: String,
      enum: ['Aptitude', 'Technical'],
      default: 'Aptitude',
      index: true,
    },
    icon: { type: String, default: 'grid' },
    supportedCompanies: [{ type: String, trim: true }],
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
