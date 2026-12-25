const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const User = require('../models/User');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['Admin', 'Teacher', 'Student']).optional(),
  profile: z
    .object({
      avatarUrl: z.string().max(500).optional(),
      college: z.string().max(160).optional(),
      branch: z.string().max(100).optional(),
      graduationYear: z.coerce.number().int().min(2000).max(2040).optional(),
      phone: z.string().max(30).optional(),
      bio: z.string().max(400).optional(),
    })
    .optional(),
});

const statusSchema = z.object({
  status: z.enum(['Active', 'Inactive']),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
  role: z.enum(['Admin', 'Teacher', 'Student']),
  college: z.string().optional(),
  branch: z.string().optional(),
});

// GET /api/users - Admin (or Teachers listing students for exam assignment)
router.get(
  '/',
  authenticate,
  authorize('Admin', 'Teacher'),
  asyncHandler(async (req, res) => {
    const { role, status, search, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (req.user.role === 'Teacher') {
      filter.role = 'Student';
    } else if (role) {
      filter.role = role;
    }
    if (status) filter.status = status;
    if (search) {
      const re = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: re }, { email: re }];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const [users, total] = await Promise.all([
      User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(Math.min(100, Number(limit))),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      users: users.map((u) => u.toSafeObject()),
      pagination: { total, page: Number(page), limit: Number(limit) },
    });
  })
);

// POST /api/users - Admin creates Teacher/Admin/Student (BR-02)
router.post(
  '/',
  authenticate,
  authorize('Admin'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, college, branch } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('Email already exists', 409, 'EMAIL_EXISTS');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      profile: { college: college || '', branch: branch || '' },
    });
    await logAudit({
      req,
      action: 'USER_CREATE',
      entityType: 'User',
      entityId: user._id,
      details: { role, email },
    });
    res.status(201).json({ success: true, user: user.toSafeObject() });
  })
);

// GET /api/users/:id - Owner or Admin
router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const isOwner = req.user._id.toString() === req.params.id;
    if (!isOwner && req.user.role !== 'Admin') {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
    res.json({ success: true, user: user.toSafeObject() });
  })
);

// PUT /api/users/:id - Update owner profile or Admin edit (BR-02)
router.put(
  '/:id',
  authenticate,
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const isOwner = req.user._id.toString() === req.params.id;
    if (!isOwner && req.user.role !== 'Admin') {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

    if (req.body.name) user.name = req.body.name;
    // Only Admins can change roles (BR-02)
    if (req.body.role) {
      if (req.user.role !== 'Admin') {
        throw new AppError('Only administrators can assign roles', 403, 'FORBIDDEN');
      }
      user.role = req.body.role;
    }
    if (req.body.profile) {
      user.profile = { ...user.profile.toObject(), ...req.body.profile };
    }

    await user.save();
    await logAudit({
      req,
      action: 'USER_UPDATE',
      entityType: 'User',
      entityId: user._id,
      details: { updatedFields: Object.keys(req.body) },
    });
    res.json({ success: true, user: user.toSafeObject() });
  })
);

// PATCH /api/users/:id/status - Admin activate/deactivate (FR-012)
router.patch(
  '/:id/status',
  authenticate,
  authorize('Admin'),
  validate(statusSchema),
  asyncHandler(async (req, res) => {
    if (req.user._id.toString() === req.params.id && req.body.status === 'Inactive') {
      throw new AppError('You cannot deactivate your own admin account', 400, 'SELF_DEACTIVATE');
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    ).select('-passwordHash');
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
    await logAudit({
      req,
      action: 'USER_STATUS_CHANGE',
      entityType: 'User',
      entityId: user._id,
      details: { status: req.body.status },
    });
    res.json({ success: true, user: user.toSafeObject() });
  })
);

module.exports = router;
