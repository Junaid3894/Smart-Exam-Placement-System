const mongoose = require('mongoose');

const preparationPackSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    topics: [{ type: String, trim: true }],
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    mockTestIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MockTest' }],
    accessType: { type: String, enum: ['Free', 'Premium'], default: 'Free' },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PreparationPack', preparationPackSchema);
