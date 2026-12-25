const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const env = require('../config/env');
const User = require('../models/User');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAudit } = require('../services/auditService');
const { getOrCreateStreak } = require('../services/streakService');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  college: z.string().trim().max(160).optional(),
  branch: z.string().trim().max(100).optional(),
  graduationYear: z.coerce.number().int().min(2000).max(2040).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

// POST /api/auth/register (FR-001, FR-002, FR-004, BR-01, BR-02)
router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, college, branch, graduationYear } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // BR-02: Public registration always creates a Student account
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'Student',
      profile: {
        college: college || '',
        branch: branch || 'MCA',
        graduationYear: graduationYear || 2027,
      },
    });

    await getOrCreateStreak(user._id);
    await logAudit({ req, actor: user, action: 'USER_REGISTER', entityType: 'User', entityId: user._id });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      token,
      user: user.toSafeObject(),
    });
  })
);

// POST /api/auth/login (FR-003, FR-005)
router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'Active') {
      throw new AppError('Your account has been deactivated. Contact the administrator.', 403, 'ACCOUNT_INACTIVE');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: user.toSafeObject(),
    });
  })
);

// POST /api/auth/logout (FR-007)
router.post('/logout', (_req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

// POST /api/auth/forgot-password (FR-009)
router.post(
  '/forgot-password',
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });
    // Always return success message to avoid account enumeration
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account matches that email, a password reset link has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordToken = tokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const response = {
      success: true,
      message: 'Password reset instructions have been generated.',
    };
    // Provide reset token in non-production for easy academic demo without SMTP
    if (env.nodeEnv !== 'production') {
      response.devResetToken = rawToken;
    }
    res.json(response);
  })
);

// POST /api/auth/reset-password (FR-009)
router.post(
  '/reset-password',
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      throw new AppError('Invalid or expired password reset token', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await logAudit({ req, actor: user, action: 'PASSWORD_RESET', entityType: 'User', entityId: user._id });
    res.json({ success: true, message: 'Password updated successfully. Please log in.' });
  })
);

// POST /api/auth/change-password (FR-008)
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await logAudit({ req, action: 'PASSWORD_CHANGE', entityType: 'User', entityId: user._id });
    res.json({ success: true, message: 'Password changed successfully' });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user.toSafeObject() });
  })
);

module.exports = router;
