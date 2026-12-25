const mongoose = require('mongoose');

const topicSchema = new mongoose.Schema(
  {
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    difficultyLevels: {
      type: [String],
      default: ['Easy', 'Medium', 'Hard'],
    },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

topicSchema.index({ categoryId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Topic', topicSchema);
