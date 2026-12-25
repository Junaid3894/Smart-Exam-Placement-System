const express = require('express');
const { Notification, AuditLog } = require('../models/Extras');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

// GET /api/notifications
router.get(
  '/notifications',
  authenticate,
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, notifications, unreadCount });
  })
);

// PATCH /api/notifications/:id/read
router.patch(
  '/notifications/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true }
    );
    res.json({ success: true });
  })
);

// POST /api/notifications/read-all
router.post(
  '/notifications/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true });
  })
);

// GET /api/audit-logs - Admin only (NFR-014)
router.get(
  '/audit-logs',
  authenticate,
  authorize('Admin'),
  asyncHandler(async (req, res) => {
    const logs = await AuditLog.find()
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, logs });
  })
);

module.exports = router;
