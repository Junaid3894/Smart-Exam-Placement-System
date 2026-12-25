const mongoose = require('mongoose');

// Bookmarks (questions)
const bookmarkSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  },
  { timestamps: true }
);
bookmarkSchema.index({ studentId: 1, questionId: 1 }, { unique: true });

// Rewards Transactions (BR-12: duplicate claim prevention via unique referenceKey)
const rewardTransactionSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    points: { type: Number, required: true },
    type: {
      type: String,
      enum: ['daily_activity', 'practice_correct', 'mock_complete', 'exam_complete', 'streak_milestone', 'admin_bonus'],
      required: true,
    },
    description: { type: String, required: true },
    referenceKey: { type: String, required: true }, // e.g., daily:2026-12-23 or milestone:7
  },
  { timestamps: true }
);
rewardTransactionSchema.index({ studentId: 1, referenceKey: 1 }, { unique: true });

// Subscription Plans
const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    price: { type: Number, required: true, min: 0 }, // INR
    currency: { type: String, default: 'INR' },
    durationDays: { type: Number, required: true, min: 1 },
    features: [{ type: String }],
    isPremium: { type: Boolean, default: false },
    badge: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// User Subscriptions
const userSubscriptionSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    planName: { type: String, required: true },
    isPremium: { type: Boolean, default: false },
    status: { type: String, enum: ['Active', 'Expired', 'Cancelled'], default: 'Active', index: true },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Payment Transactions
const paymentTransactionSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    provider: { type: String, default: 'demo_sandbox' },
    orderId: { type: String, required: true, unique: true },
    paymentId: { type: String, default: '' },
    status: { type: String, enum: ['Pending', 'Verified', 'Failed'], default: 'Pending', index: true },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Audit Logs (NFR-014)
const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    entityType: { type: String, default: '' },
    entityId: { type: String, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: true }
);

// Question Reports (FR-148)
const questionReportSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true, index: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: ['Open', 'Resolved', 'Dismissed'], default: 'Open', index: true },
    adminNote: { type: String, default: '' },
  },
  { timestamps: true }
);

// Notifications
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['info', 'streak', 'exam', 'result', 'reward'], default: 'info' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = {
  Bookmark: mongoose.model('Bookmark', bookmarkSchema),
  RewardTransaction: mongoose.model('RewardTransaction', rewardTransactionSchema),
  SubscriptionPlan: mongoose.model('SubscriptionPlan', subscriptionPlanSchema),
  UserSubscription: mongoose.model('UserSubscription', userSubscriptionSchema),
  PaymentTransaction: mongoose.model('PaymentTransaction', paymentTransactionSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  QuestionReport: mongoose.model('QuestionReport', questionReportSchema),
  Notification: mongoose.model('Notification', notificationSchema),
};
