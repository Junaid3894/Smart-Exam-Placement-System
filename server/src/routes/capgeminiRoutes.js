const express = require('express');
const CapgeminiMock = require('../models/CapgeminiMock');
const CapgeminiAttempt = require('../models/CapgeminiAttempt');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { evaluateCodingSubmission } = require('../services/codeExecutionService');
const { recordActivity } = require('../services/streakService');
const { awardPoints } = require('../services/rewardService');
const { hasPremiumAccess } = require('../services/subscriptionService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

const SECTION_META = [
  { key: 'english', label: 'English Communication', durationMinutes: 25, scored: true },
  { key: 'technical', label: 'Technical MCQs & Pseudocode', durationMinutes: 40, scored: true },
  { key: 'debugging', label: 'Debugging', durationMinutes: 20, scored: true },
  { key: 'coding', label: 'Coding', durationMinutes: 45, scored: true },
  { key: 'cognitive', label: 'Cognitive Games', durationMinutes: 24, scored: true },
  { key: 'behavioural', label: 'Behavioural', durationMinutes: 20, scored: false },
];

async function fetchFullMock(mockIdOrNumber, byNumber = false) {
  const filter = byNumber ? { mockNumber: Number(mockIdOrNumber) } : { _id: mockIdOrNumber };
  return CapgeminiMock.findOne(filter)
    .select('+sections.english.items.correctAnswer +sections.technical.items.correctAnswer +sections.cognitive.items.correctAnswer')
    .lean();
}

function sanitizeSectionItems(key, items) {
  if (key === 'english' || key === 'technical') {
    return (items || []).map(({ itemId, topic, questionText, options }) => ({
      itemId,
      topic,
      questionText,
      options,
    }));
  }
  if (key === 'debugging' || key === 'coding') {
    return (items || []).map((item) => ({
      itemId: item.itemId,
      title: item.title,
      topic: item.topic,
      prompt: item.prompt,
      functionName: item.functionName,
      starterCode: item.starterCode,
      sampleInput: item.sampleInput,
      sampleOutput: item.sampleOutput,
      visibleTestCases: (item.testCases || []).filter((t) => !t.isHidden),
      totalTestCaseCount: (item.testCases || []).length,
    }));
  }
  if (key === 'cognitive') {
    return (items || []).map(({ itemId, gameType, title, instructions, promptData, options, parSeconds }) => ({
      itemId,
      gameType,
      title,
      instructions,
      promptData,
      options,
      parSeconds,
    }));
  }
  // behavioural
  return (items || []).map(({ itemId, trait, statement, options }) => ({
    itemId,
    trait,
    statement,
    options,
  }));
}

async function evaluateSection(secState, mockSection, now = new Date()) {
  const key = secState.key;
  const answers = secState.answers || {};
  const startedMs = secState.startedAt ? new Date(secState.startedAt).getTime() : now.getTime();
  const timeSpentSeconds = Math.max(
    1,
    Math.min(secState.durationMinutes * 60, Math.round((now.getTime() - startedMs) / 1000))
  );

  // 1 & 2: English & Technical MCQs — NO negative marking (FR-183)
  if (key === 'english' || key === 'technical') {
    const items = mockSection.items || [];
    let correct = 0;
    const topicMiss = new Map();
    const topicTotal = new Map();
    for (const item of items) {
      topicTotal.set(item.topic, (topicTotal.get(item.topic) || 0) + 1);
      const chosen = String(answers[item.itemId] || '').toUpperCase();
      if (chosen && chosen === String(item.correctAnswer).toUpperCase()) {
        correct++;
      } else {
        topicMiss.set(item.topic, (topicMiss.get(item.topic) || 0) + 1);
      }
    }
    const weakTopics = [];
    for (const [t, misses] of topicMiss.entries()) {
      if (misses / (topicTotal.get(t) || 1) >= 0.4) weakTopics.push(t);
    }
    return {
      score: correct,
      maxScore: items.length,
      percentage: items.length ? Number(((correct / items.length) * 100).toFixed(1)) : 0,
      timeSpentSeconds,
      weakTopics,
      details: { correct, total: items.length, negativeMarking: 0 },
    };
  }

  // 3 & 4: Debugging & Coding — run against hidden test cases in isolated sandbox (FR-184)
  if (key === 'debugging' || key === 'coding') {
    const items = mockSection.items || [];
    let passedScore = 0;
    const perItem = [];
    const weakTopics = [];
    const maxPerItem = key === 'coding' ? 25 : 5;

    for (const item of items) {
      const code = answers[item.itemId] || item.starterCode;
      const language = String(answers[`__lang_${item.itemId}`] || 'javascript').toLowerCase();
      const outcome = await evaluateCodingSubmission({
        language,
        code,
        functionName: item.functionName,
        testCases: item.testCases || [],
      });
      const ratio = outcome.totalCount > 0 ? outcome.passedCount / outcome.totalCount : 0;
      const earned = Number((ratio * maxPerItem).toFixed(2));
      passedScore += earned;
      if (ratio < 1) weakTopics.push(item.topic);
      perItem.push({
        itemId: item.itemId,
        title: item.title,
        status: outcome.status,
        passedCount: outcome.passedCount,
        totalCount: outcome.totalCount,
        earned,
        max: maxPerItem,
      });
    }
    const maxScore = items.length * maxPerItem;
    return {
      score: Number(passedScore.toFixed(2)),
      maxScore,
      percentage: maxScore ? Number(((passedScore / maxScore) * 100).toFixed(1)) : 0,
      timeSpentSeconds,
      weakTopics: [...new Set(weakTopics)],
      details: { perItem },
    };
  }

  // 5: Cognitive Games — scored on correct answers AND time taken (FR-185)
  if (key === 'cognitive') {
    const items = mockSection.items || [];
    let correct = 0;
    const weakGames = [];
    for (const item of items) {
      const chosen = String(answers[item.itemId] || '').toUpperCase();
      if (chosen && chosen === String(item.correctAnswer).toUpperCase()) {
        correct++;
      } else {
        weakGames.push(`Cognitive: ${item.gameType}`);
      }
    }
    const maxScore = items.length * 10; // 7 pts correctness + up to 3 pts speed bonus per game
    const basePts = correct * 7;
    const maxSeconds = secState.durationMinutes * 60;
    const speedRatio = Math.max(0, 1 - timeSpentSeconds / maxSeconds);
    const speedBonus = correct > 0 ? Number((correct * 3 * speedRatio).toFixed(2)) : 0;
    const score = Number(Math.min(maxScore, basePts + speedBonus).toFixed(2));
    return {
      score,
      maxScore,
      percentage: maxScore ? Number(((score / maxScore) * 100).toFixed(1)) : 0,
      timeSpentSeconds,
      weakTopics: [...new Set(weakGames)],
      details: { correct, total: items.length, basePts, speedBonus },
    };
  }

  // 6: Behavioural — NEVER marked right/wrong or counted in total score (FR-186)
  const items = mockSection.items || [];
  const traitTotals = {};
  const traitWeights = { A: 4, B: 3, C: 2, D: 1 };
  let answeredCount = 0;
  for (const item of items) {
    const chosen = String(answers[item.itemId] || '').toUpperCase();
    if (!chosen || !traitWeights[chosen]) continue;
    answeredCount++;
    if (!traitTotals[item.trait]) traitTotals[item.trait] = { sum: 0, count: 0 };
    traitTotals[item.trait].sum += traitWeights[chosen];
    traitTotals[item.trait].count += 1;
  }
  const profile = {};
  for (const [trait, { sum, count }] of Object.entries(traitTotals)) {
    profile[trait] = count ? Number(((sum / (count * 4)) * 100).toFixed(0)) : 0;
  }
  return {
    score: 0,
    maxScore: 0,
    percentage: 0,
    timeSpentSeconds,
    weakTopics: [],
    details: { answeredCount, total: items.length, profile, unscored: true },
  };
}

async function advanceExpiredSections(attempt, mock, now = new Date()) {
  let changed = false;
  while (attempt.status === 'InProgress') {
    const idx = attempt.currentSectionIndex;
    const sec = attempt.sections[idx];
    if (!sec || sec.status !== 'InProgress') break;
    if (now.getTime() < new Date(sec.expiresAt).getTime()) break;

    const evaluated = await evaluateSection(sec, mock.sections[sec.key], new Date(sec.expiresAt));
    sec.status = 'AutoSubmitted';
    sec.submittedAt = now;
    sec.score = evaluated.score;
    sec.maxScore = evaluated.maxScore;
    sec.percentage = evaluated.percentage;
    sec.timeSpentSeconds = evaluated.timeSpentSeconds;
    sec.weakTopics = evaluated.weakTopics;
    sec.details = evaluated.details;
    if (sec.key === 'behavioural') attempt.behaviouralProfile = evaluated.details.profile || {};

    changed = true;
    if (idx < attempt.sections.length - 1) {
      const next = attempt.sections[idx + 1];
      next.status = 'InProgress';
      next.startedAt = now;
      next.expiresAt = new Date(now.getTime() + next.durationMinutes * 60 * 1000);
      attempt.currentSectionIndex = idx + 1;
    } else {
      finalizeCapgeminiSummary(attempt, now);
    }
  }
  if (changed) {
    attempt.markModified('sections');
    await attempt.save();
  }
}

function finalizeCapgeminiSummary(attempt, now = new Date()) {
  attempt.status = 'Completed';
  attempt.completedAt = now;
  const scoredSections = attempt.sections.filter((s) => s.scored);
  const totalScore = scoredSections.reduce((a, s) => a + (s.score || 0), 0);
  const maxTotalScore = scoredSections.reduce((a, s) => a + (s.maxScore || 0), 0);
  attempt.totalScore = Number(totalScore.toFixed(2));
  attempt.maxTotalScore = Number(maxTotalScore.toFixed(2));
  attempt.overallPercentage = maxTotalScore
    ? Number(((totalScore / maxTotalScore) * 100).toFixed(1))
    : 0;
  attempt.weakTopics = [...new Set(scoredSections.flatMap((s) => s.weakTopics || []))];
}

function buildClientState(attempt, mock) {
  const activeIdx = attempt.currentSectionIndex;
  const activeSec = attempt.sections[activeIdx];
  const remainingSeconds =
    attempt.status === 'InProgress' && activeSec?.expiresAt
      ? Math.max(0, Math.floor((new Date(activeSec.expiresAt).getTime() - Date.now()) / 1000))
      : 0;

  return {
    _id: attempt._id,
    mockNumber: attempt.mockNumber,
    title: attempt.title,
    status: attempt.status,
    currentSectionIndex: activeIdx,
    serverNow: new Date(),
    remainingSeconds,
    fullscreenExits: attempt.fullscreenExits || 0,
    autoSubmittedByViolation: Boolean(attempt.autoSubmittedByViolation),
    sections: attempt.sections.map((s) => ({
      key: s.key,
      label: s.label,
      order: s.order,
      durationMinutes: s.durationMinutes,
      status: s.status,
      scored: s.scored,
      startedAt: s.startedAt,
      expiresAt: s.expiresAt,
      score: s.score,
      maxScore: s.maxScore,
      percentage: s.percentage,
      timeSpentSeconds: s.timeSpentSeconds,
    })),
    activeSection:
      attempt.status === 'InProgress' && activeSec
        ? {
            key: activeSec.key,
            label: activeSec.label,
            durationMinutes: activeSec.durationMinutes,
            expiresAt: activeSec.expiresAt,
            answers: activeSec.answers || {},
            items: sanitizeSectionItems(activeSec.key, mock.sections[activeSec.key]?.items || []),
          }
        : null,
  };
}

// GET /api/capgemini/mocks - List Mock 1–6 (FR-179, FR-195–FR-199)
router.get(
  '/mocks',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const mocks = await CapgeminiMock.find().sort({ mockNumber: 1 }).lean();
    const attempts = req.user
      ? await CapgeminiAttempt.find({ studentId: req.user._id }).sort({ createdAt: -1 }).lean()
      : [];
    const isPremiumUser = req.user ? await hasPremiumAccess(req.user) : false;

    res.json({
      success: true,
      mocks: mocks.map((m) => {
        const myAttempts = attempts.filter((a) => a.mockNumber === m.mockNumber);
        const active = myAttempts.find((a) => a.status === 'InProgress');
        const completed = myAttempts.filter((a) => a.status === 'Completed');
        const accessType = m.accessType || 'Free';
        const attemptLimit = m.attemptLimit ?? 3;
        return {
          _id: m._id,
          mockNumber: m.mockNumber,
          title: m.title,
          description: m.description || 'Six-section practice exam in full-screen mode.',
          focusSummary: m.focusSummary,
          disclaimer: m.disclaimer,
          accessType,
          locked: accessType === 'Premium' && !isPremiumUser,
          attemptLimit,
          attemptsUsed: myAttempts.length,
          totalItems: m.totalItems || 107,
          totalMarks: m.totalMarks || 185,
          totalMinutes: m.totalMinutes || 174,
          sectionSummary: SECTION_META.map((meta) => ({
            ...meta,
            itemCount: m.sections[meta.key]?.items?.length || 0,
          })),
          activeAttemptId: active?._id || null,
          attemptsCount: completed.length,
          bestPercentage: completed.reduce((best, a) => Math.max(best, a.overallPercentage || 0), 0),
          latestCompletedAttemptId: completed[0]?._id || null,
        };
      }),
    });
  })
);

// PUT /api/capgemini/mocks/:mockNumber - Admin updates Free/Premium & attemptLimit (FR-197)
router.put(
  '/mocks/:mockNumber',
  authenticate,
  authorize('Admin'),
  asyncHandler(async (req, res) => {
    const update = {};
    if (req.body.accessType && ['Free', 'Premium'].includes(req.body.accessType)) {
      update.accessType = req.body.accessType;
    }
    if (req.body.attemptLimit !== undefined) {
      const lim = Number(req.body.attemptLimit);
      if (!Number.isInteger(lim) || lim < 0) {
        throw new AppError('attemptLimit must be a non-negative integer', 400, 'INVALID_LIMIT');
      }
      update.attemptLimit = lim;
    }
    const mock = await CapgeminiMock.findOneAndUpdate(
      { mockNumber: Number(req.params.mockNumber) },
      { $set: update },
      { new: true }
    ).select('mockNumber title accessType attemptLimit totalMarks totalItems totalMinutes');
    if (!mock) throw new AppError('Capgemini mock not found', 404, 'NOT_FOUND');
    await logAudit({
      req,
      action: 'CAPGEMINI_MOCK_UPDATE',
      entityType: 'CapgeminiMock',
      entityId: mock._id,
      details: update,
    });
    res.json({ success: true, mock });
  })
);

// POST /api/capgemini/mocks/:mockNumber/start - Start or resume a Capgemini mock (FR-179–FR-181, FR-197, FR-198)
router.post(
  '/mocks/:mockNumber/start',
  authenticate,
  asyncHandler(async (req, res) => {
    const mock = await fetchFullMock(req.params.mockNumber, true);
    if (!mock) throw new AppError('Capgemini mock not found', 404, 'NOT_FOUND');

    if ((mock.accessType || 'Free') === 'Premium' && !(await hasPremiumAccess(req.user))) {
      throw new AppError('This mock test requires a Premium subscription', 403, 'PREMIUM_REQUIRED');
    }

    const existing = await CapgeminiAttempt.findOne({
      studentId: req.user._id,
      mockNumber: mock.mockNumber,
      status: 'InProgress',
    });
    if (existing) {
      await advanceExpiredSections(existing, mock);
      if (existing.status === 'InProgress') {
        return res.json({ success: true, resumed: true, attempt: buildClientState(existing, mock) });
      }
    }

    const attemptLimit = mock.attemptLimit ?? 3;
    if (attemptLimit > 0) {
      const used = await CapgeminiAttempt.countDocuments({
        studentId: req.user._id,
        mockNumber: mock.mockNumber,
      });
      if (used >= attemptLimit) {
        throw new AppError(`Attempt limit reached (${attemptLimit}/${attemptLimit})`, 403, 'ATTEMPT_LIMIT_REACHED');
      }
    }

    const now = new Date();
    const sections = SECTION_META.map((meta, idx) => ({
      key: meta.key,
      label: meta.label,
      order: idx + 1,
      durationMinutes: meta.durationMinutes,
      status: idx === 0 ? 'InProgress' : 'Locked',
      startedAt: idx === 0 ? now : null,
      expiresAt: idx === 0 ? new Date(now.getTime() + meta.durationMinutes * 60 * 1000) : null,
      scored: meta.scored,
      answers: {},
    }));

    const attempt = await CapgeminiAttempt.create({
      studentId: req.user._id,
      mockId: mock._id,
      mockNumber: mock.mockNumber,
      title: mock.title,
      currentSectionIndex: 0,
      sections,
      status: 'InProgress',
      startedAt: now,
    });

    res.status(201).json({ success: true, resumed: false, attempt: buildClientState(attempt, mock) });
  })
);

// GET /api/capgemini/attempts/:id - Restore active section, timer, and saved answers (TC-031)
router.get(
  '/attempts/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await CapgeminiAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    const mock = await fetchFullMock(attempt.mockId, false);
    if (!mock) throw new AppError('Mock not found', 404, 'NOT_FOUND');

    await advanceExpiredSections(attempt, mock);
    res.json({ success: true, attempt: buildClientState(attempt, mock) });
  })
);

// PUT /api/capgemini/attempts/:id/save - Autosave current section answers only (FR-180, FR-181)
router.put(
  '/attempts/:id/save',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await CapgeminiAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    const mock = await fetchFullMock(attempt.mockId, false);
    await advanceExpiredSections(attempt, mock);

    if (attempt.status !== 'InProgress') {
      throw new AppError('This mock exam is already completed.', 409, 'ALREADY_COMPLETED');
    }

    const sec = attempt.sections[attempt.currentSectionIndex];
    if (req.body.sectionKey && req.body.sectionKey !== sec.key) {
      throw new AppError('Cannot modify a locked or completed section (FR-180).', 409, 'SECTION_LOCKED');
    }

    sec.answers = { ...(sec.answers || {}), ...(req.body.answers || {}) };
    attempt.markModified('sections');
    await attempt.save();

    res.json({
      success: true,
      remainingSeconds: Math.max(0, Math.floor((new Date(sec.expiresAt).getTime() - Date.now()) / 1000)),
      savedAt: new Date(),
    });
  })
);

// POST /api/capgemini/attempts/:id/code-check - Run sample test cases in isolated sandbox (FR-184)
router.post(
  '/attempts/:id/code-check',
  authenticate,
  asyncHandler(async (req, res) => {
    const { itemId, code, language = 'javascript' } = req.body;
    const allowedLanguages = ['javascript', 'python', 'c', 'cpp', 'java'];
    const safeLang = allowedLanguages.includes(String(language).toLowerCase())
      ? String(language).toLowerCase()
      : 'javascript';
    const attempt = await CapgeminiAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    const sec = attempt.sections[attempt.currentSectionIndex];
    if (!['debugging', 'coding'].includes(sec.key)) {
      throw new AppError('Code runner is only available in Debugging & Coding sections.', 400, 'INVALID_SECTION');
    }
    const mock = await fetchFullMock(attempt.mockId, false);
    const item = (mock.sections[sec.key]?.items || []).find((i) => i.itemId === itemId);
    if (!item) throw new AppError('Problem not found', 404, 'NOT_FOUND');

    const visibleCases = (item.testCases || []).filter((t) => !t.isHidden);
    const outcome = await evaluateCodingSubmission({
      language: safeLang,
      code: String(code || ''),
      functionName: item.functionName,
      testCases: visibleCases.length ? visibleCases : (item.testCases || []).slice(0, 1),
    });

    res.json({ success: true, ...outcome });
  })
);

// POST /api/capgemini/attempts/:id/submit-section - Lock active section & advance to next (FR-180, FR-181, TC-030)
router.post(
  '/attempts/:id/submit-section',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await CapgeminiAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    const mock = await fetchFullMock(attempt.mockId, false);
    await advanceExpiredSections(attempt, mock);

    if (attempt.status !== 'InProgress') {
      return res.json({ success: true, completed: true, attempt: buildClientState(attempt, mock) });
    }

    const idx = attempt.currentSectionIndex;
    const sec = attempt.sections[idx];
    if (req.body.answers && typeof req.body.answers === 'object') {
      sec.answers = { ...(sec.answers || {}), ...req.body.answers };
    }

    const now = new Date();
    const expired = now.getTime() >= new Date(sec.expiresAt).getTime();
    const evaluated = await evaluateSection(sec, mock.sections[sec.key], now);

    sec.status = expired ? 'AutoSubmitted' : 'Submitted';
    sec.submittedAt = now;
    sec.score = evaluated.score;
    sec.maxScore = evaluated.maxScore;
    sec.percentage = evaluated.percentage;
    sec.timeSpentSeconds = evaluated.timeSpentSeconds;
    sec.weakTopics = evaluated.weakTopics;
    sec.details = evaluated.details;

    if (sec.key === 'behavioural') {
      attempt.behaviouralProfile = evaluated.details.profile || {};
    }

    if (idx < attempt.sections.length - 1) {
      const next = attempt.sections[idx + 1];
      next.status = 'InProgress';
      next.startedAt = now;
      next.expiresAt = new Date(now.getTime() + next.durationMinutes * 60 * 1000);
      attempt.currentSectionIndex = idx + 1;
    } else {
      finalizeCapgeminiSummary(attempt, now);
      await recordActivity(req.user._id, [attempt._id], { testSubmitted: true, now });
      await awardPoints({
        studentId: req.user._id,
        points: 50,
        type: 'mock_complete',
        description: `Completed ${attempt.title}`,
        referenceKey: `capgemini:${attempt._id}`,
      });
    }

    attempt.markModified('sections');
    await attempt.save();

    res.json({
      success: true,
      completed: attempt.status === 'Completed',
      attempt: buildClientState(attempt, mock),
    });
  })
);

// POST /api/capgemini/attempts/:id/violation - Deduplicated full-screen/tab/minimize violation (FR-191, FR-192)
router.post(
  '/attempts/:id/violation',
  authenticate,
  asyncHandler(async (req, res) => {
    const maxExits = Number(req.body?.maxExits) || 3;
    const attempt = await CapgeminiAttempt.findById(req.params.id);
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Attempt not found', 404, 'NOT_FOUND');
    }
    if (attempt.status !== 'InProgress') {
      return res.json({
        success: true,
        deduplicated: false,
        completed: true,
        fullscreenExits: attempt.fullscreenExits || 0,
        autoSubmittedByViolation: Boolean(attempt.autoSubmittedByViolation),
      });
    }

    const now = new Date();
    const times = attempt.violationTimes || [];
    const lastTime = times.length ? new Date(times[times.length - 1]).getTime() : 0;
    // FR-191: simultaneous fullscreenchange + visibilitychange + blur count ONLY once
    if (now.getTime() - lastTime < 1500) {
      return res.json({
        success: true,
        deduplicated: true,
        completed: false,
        fullscreenExits: attempt.fullscreenExits || 0,
      });
    }

    attempt.fullscreenExits = (attempt.fullscreenExits || 0) + 1;
    attempt.violationTimes = [...times, now];

    if (attempt.fullscreenExits >= maxExits) {
      const mock = await fetchFullMock(attempt.mockId, false);
      if (req.body.answers && typeof req.body.answers === 'object') {
        const cur = attempt.sections[attempt.currentSectionIndex];
        if (cur) cur.answers = { ...(cur.answers || {}), ...req.body.answers };
      }

      // Evaluate & lock current active section + mark remaining sections AutoSubmitted
      for (let i = attempt.currentSectionIndex; i < attempt.sections.length; i++) {
        const sec = attempt.sections[i];
        if (sec.status === 'InProgress' || sec.status === 'Locked') {
          if (i === attempt.currentSectionIndex && mock) {
            const evaluated = await evaluateSection(sec, mock.sections[sec.key], now);
            sec.score = evaluated.score;
            sec.maxScore = evaluated.maxScore;
            sec.percentage = evaluated.percentage;
            sec.timeSpentSeconds = evaluated.timeSpentSeconds;
            sec.weakTopics = evaluated.weakTopics;
            sec.details = evaluated.details;
            if (sec.key === 'behavioural') attempt.behaviouralProfile = evaluated.details.profile || {};
          } else {
            sec.score = 0;
            sec.maxScore = sec.key === 'behavioural' ? 0 : sec.key === 'english' ? 25 : sec.key === 'technical' ? 40 : sec.key === 'debugging' ? 30 : sec.key === 'coding' ? 50 : 40;
            sec.percentage = 0;
          }
          sec.status = 'AutoSubmitted';
          sec.submittedAt = now;
        }
      }
      attempt.autoSubmittedByViolation = true;
      finalizeCapgeminiSummary(attempt, now);
      attempt.markModified('sections');
      await attempt.save();
      await recordActivity(req.user._id, [attempt._id], { testSubmitted: true, now });

      return res.json({
        success: true,
        deduplicated: false,
        completed: true,
        autoSubmittedByViolation: true,
        fullscreenExits: attempt.fullscreenExits,
      });
    }

    await attempt.save();
    res.json({
      success: true,
      deduplicated: false,
      completed: false,
      fullscreenExits: attempt.fullscreenExits,
    });
  })
);

// GET /api/capgemini/attempts/:id/result - Section scores, weak topics, behavioural profile, & comparison (FR-187)
router.get(
  '/attempts/:id/result',
  authenticate,
  asyncHandler(async (req, res) => {
    const attempt = await CapgeminiAttempt.findById(req.params.id).lean();
    if (!attempt || String(attempt.studentId) !== String(req.user._id)) {
      throw new AppError('Result not found', 404, 'NOT_FOUND');
    }

    const allCompleted = await CapgeminiAttempt.find({
      studentId: req.user._id,
      status: 'Completed',
    })
      .select('mockNumber title overallPercentage totalScore maxTotalScore completedAt sections')
      .sort({ completedAt: 1 })
      .lean();

    res.json({
      success: true,
      result: attempt,
      comparison: allCompleted.map((a, i) => ({
        label: `Mock ${a.mockNumber} (#${i + 1})`,
        mockNumber: a.mockNumber,
        overallPercentage: a.overallPercentage,
        totalScore: a.totalScore,
        maxTotalScore: a.maxTotalScore,
        completedAt: a.completedAt,
      })),
    });
  })
);

module.exports = router;
