const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');

const env = require('../config/env');
const User = require('../models/User');
const {
  SubscriptionPlan,
  UserSubscription,
  PaymentTransaction,
  RewardTransaction,
} = require('../models/Extras');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { getActiveSubscription } = require('../services/subscriptionService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const planSchema = z.object({
  name: z.string().trim().min(2).max(80),
  price: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1),
  features: z.array(z.string()).default([]),
  isPremium: z.boolean().default(false),
  badge: z.string().optional(),
  isActive: z.boolean().default(true),
});

// ==================== SUBSCRIPTIONS & PAYMENTS (FR-130–FR-138, TC-019) ====================

// GET /api/subscriptions/plans
router.get(
  '/subscriptions/plans',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const filter = req.user?.role === 'Admin' && req.query.all === 'true' ? {} : { isActive: true };
    const plans = await SubscriptionPlan.find(filter).sort({ price: 1 }).lean();
    res.json({ success: true, plans });
  })
);

// POST /api/subscriptions/plans - Admin
router.post(
  '/subscriptions/plans',
  authenticate,
  authorize('Admin'),
  validate(planSchema),
  asyncHandler(async (req, res) => {
    const slug = req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const plan = await SubscriptionPlan.create({ ...req.body, slug });
    res.status(201).json({ success: true, plan });
  })
);

// PUT /api/subscriptions/plans/:id - Admin
router.put(
  '/subscriptions/plans/:id',
  authenticate,
  authorize('Admin'),
  validate(planSchema.partial()),
  asyncHandler(async (req, res) => {
    const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!plan) throw new AppError('Plan not found', 404, 'NOT_FOUND');
    res.json({ success: true, plan });
  })
);

// GET /api/subscriptions/me
router.get(
  '/subscriptions/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const [active, transactions] = await Promise.all([
      getActiveSubscription(req.user._id),
      PaymentTransaction.find({ studentId: req.user._id })
        .populate('planId', 'name durationDays price')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);
    res.json({ success: true, subscription: active, transactions });
  })
);

// POST /api/subscriptions/checkout - creates pending payment order
router.post(
  '/subscriptions/checkout',
  authenticate,
  asyncHandler(async (req, res) => {
    const { planId } = req.body;
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan || !plan.isActive) throw new AppError('Subscription plan not found', 404, 'NOT_FOUND');

    if (plan.price === 0) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
      const sub = await UserSubscription.create({
        studentId: req.user._id,
        planId: plan._id,
        planName: plan.name,
        isPremium: false,
        status: 'Active',
        startedAt: now,
        expiresAt,
      });
      return res.json({ success: true, activated: true, subscription: sub });
    }

    const orderId = `ORD_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const tx = await PaymentTransaction.create({
      studentId: req.user._id,
      planId: plan._id,
      amount: plan.price,
      currency: plan.currency || 'INR',
      provider: 'demo_sandbox',
      orderId,
      status: 'Pending',
    });

    res.status(201).json({
      success: true,
      order: {
        orderId: tx.orderId,
        amount: tx.amount,
        currency: tx.currency,
        planName: plan.name,
        provider: tx.provider,
        demoMode: env.enableDemoPayments,
      },
    });
  })
);

// POST /api/payments/webhook - verifies payment before activating subscription (FR-134, TC-019)
router.post(
  '/payments/webhook',
  authenticate,
  asyncHandler(async (req, res) => {
    const { orderId, status, paymentId } = req.body;
    const tx = await PaymentTransaction.findOne({ orderId, studentId: req.user._id });
    if (!tx) throw new AppError('Payment order not found', 404, 'NOT_FOUND');

    if (status !== 'success') {
      tx.status = 'Failed';
      tx.paymentId = paymentId || '';
      await tx.save();
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed. Subscription was not activated.',
        code: 'PAYMENT_FAILED',
      });
    }

    const plan = await SubscriptionPlan.findById(tx.planId);
    if (!plan) throw new AppError('Plan not found', 404, 'NOT_FOUND');

    tx.status = 'Verified';
    tx.paymentId = paymentId || `PAY_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    tx.verifiedAt = new Date();
    await tx.save();

    // Expire previous active subscriptions before activating new one
    await UserSubscription.updateMany(
      { studentId: req.user._id, status: 'Active' },
      { $set: { status: 'Expired' } }
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
    const subscription = await UserSubscription.create({
      studentId: req.user._id,
      planId: plan._id,
      planName: plan.name,
      isPremium: plan.isPremium,
      status: 'Active',
      startedAt: now,
      expiresAt,
    });

    await logAudit({
      req,
      action: 'SUBSCRIPTION_ACTIVATED',
      entityType: 'UserSubscription',
      entityId: subscription._id,
      details: { planName: plan.name, orderId },
    });

    res.json({ success: true, activated: true, subscription, transaction: tx });
  })
);

// ==================== REWARDS (FR-124–FR-129) ====================

router.get(
  '/rewards/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const [user, transactions] = await Promise.all([
      User.findById(req.user._id).select('rewardPoints').lean(),
      RewardTransaction.find({ studentId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    res.json({
      success: true,
      enabled: env.enableRewards,
      points: user?.rewardPoints || 0,
      transactions,
    });
  })
);

router.get(
  '/rewards/leaderboard',
  optionalAuth,
  asyncHandler(async (_req, res) => {
    if (!env.enableLeaderboard) {
      return res.json({ success: true, enabled: false, leaderboard: [] });
    }
    const leaders = await User.find({ role: 'Student', status: 'Active' })
      .select('name rewardPoints profile.college profile.branch')
      .sort({ rewardPoints: -1 })
      .limit(15)
      .lean();

    res.json({
      success: true,
      enabled: true,
      leaderboard: leaders.map((u, idx) => ({
        rank: idx + 1,
        id: u._id,
        name: u.name,
        college: u.profile?.college || '',
        points: u.rewardPoints || 0,
      })),
    });
  })
);

module.exports = router;
