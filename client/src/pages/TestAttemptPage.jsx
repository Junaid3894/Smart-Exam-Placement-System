import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  AlertTriangle,
  User as UserIcon,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  MAX_FULLSCREEN_EXITS,
  REQUIRE_FULLSCREEN,
  isFullscreenSupported,
  isFullscreen,
  enterFullscreen,
  exitFullscreen,
  onFullscreenChange,
} from '../utils/fullscreen';

function formatHHMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/**
 * ExamFlow 5-status Palette Symbol (Table 3.1):
 * - not_visited: Grey square
 * - not_answered: Red downward pentagon
 * - answered: Green upward pentagon
 * - marked: Purple circle
 * - answered_marked: Purple circle with small green badge
 */
function getQuestionStatus(qid, savedAnswers, markedMap, visitedMap) {
  const hasSaved = savedAnswers[qid] !== undefined && savedAnswers[qid] !== null && savedAnswers[qid] !== '';
  const isMarked = Boolean(markedMap[qid]);
  const isVisited = Boolean(visitedMap[qid]);

  if (hasSaved && isMarked) return 'answered_marked';
  if (isMarked) return 'marked';
  if (hasSaved) return 'answered';
  if (isVisited) return 'not_answered';
  return 'not_visited';
}

function StatusShape({ status, label }) {
  const cls =
    status === 'answered_marked'
      ? 'ef-sym-answered-marked'
      : status === 'marked'
        ? 'ef-sym-marked'
        : status === 'answered'
          ? 'ef-sym-answered'
          : status === 'not_answered'
            ? 'ef-sym-not-answered'
            : 'ef-sym-not-visited';
  return (
    <span className={`ef-sym ${cls}`}>
      {label}
      {status === 'answered_marked' && <span className="ef-sym-badge" />}
    </span>
  );
}

/**
 * ExamFlow 4-region Exam & Mock Test Runner (SRS Sections 3.6–3.8, 4.1.1, Fig 4.1).
 * Preserves server-controlled timer (BR-07), periodic autosave, refresh recovery (TC-020),
 * exam-deleted handling (FR-EXM-06), fullscreen exit warning (FR-EXI-12),
 * anti-copy/right-click (NFR-04), Question Paper modal (FR-EXI-09),
 * Report Error modal (FR-EXI-10), and draft-vs-saved palette semantics (FR-EXI-08).
 */
export default function TestAttemptPage() {
  const { kind, attemptId } = useParams(); // 'mock' | 'exam'
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const isExam = kind === 'exam';
  const loadPath = isExam ? `/exam-attempts/${attemptId}/questions` : `/mock-attempts/${attemptId}`;
  const savePath = isExam ? `/exam-attempts/${attemptId}/answers` : `/mock-attempts/${attemptId}/answers`;
  const submitPath = isExam ? `/exam-attempts/${attemptId}/submit` : `/mock-attempts/${attemptId}/submit`;

  const [attempt, setAttempt] = useState(null);
  const [savedAnswers, setSavedAnswers] = useState({});
  const [markedMap, setMarkedMap] = useState({});
  const [visitedMap, setVisitedMap] = useState({});
  const [draftSelection, setDraftSelection] = useState(null); // unsaved selection on CURRENT question only!
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [fsActive, setFsActive] = useState(() => isFullscreen());
  const [showFsOverlay, setShowFsOverlay] = useState(false);
  const [fsViolations, setFsViolations] = useState(0);
  const [showQuestionPaper, setShowQuestionPaper] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const savedRef = useRef({});
  const markedRef = useRef({});
  const visitedRef = useRef({});
  const submittedRef = useRef(false);
  const clockOffsetRef = useRef(0);
  const wasFsRef = useRef(false);
  const violationsRef = useRef(0);
  const lastViolationClientRef = useRef(0);
  const returnBtnRef = useRef(null);

  // FR-188: Enforce full-screen mode on BOTH online exams AND mock tests
  const enforceFullscreen = REQUIRE_FULLSCREEN && isFullscreenSupported();

  savedRef.current = savedAnswers;
  markedRef.current = markedMap;
  visitedRef.current = visitedMap;

  const buildPayload = useCallback((overrideSaved, overrideMarked, overrideVisited) => {
    const s = overrideSaved || savedRef.current;
    const m = overrideMarked || markedRef.current;
    const v = overrideVisited || visitedRef.current;
    const qIds = new Set([...Object.keys(s), ...Object.keys(m), ...Object.keys(v)]);
    return Array.from(qIds).map((questionId) => ({
      questionId,
      selectedAnswer: s[questionId] ?? null,
      markedForReview: Boolean(m[questionId]),
      visited: Boolean(v[questionId]),
    }));
  }, []);

  const handleExamDeleted = useCallback(() => {
    submittedRef.current = true;
    setShowFsOverlay(false);
    exitFullscreen();
    showToast('This exam is no longer available.', 'error');
    navigate('/dashboard', { replace: true });
  }, [navigate, showToast]);

  const persistAnswers = useCallback(
    async (overrideSaved, overrideMarked, overrideVisited) => {
      if (submittedRef.current) return;
      const payload = buildPayload(overrideSaved, overrideMarked, overrideVisited);
      if (payload.length === 0) return;
      try {
        const res = await api.put(savePath, { answers: payload });
        if (typeof res.remainingSeconds === 'number') {
          setRemainingSec(res.remainingSeconds);
        }
      } catch (err) {
        if (err.code === 'EXAM_DELETED' || err.status === 410) {
          handleExamDeleted();
        } else if (err.code === 'TIME_EXPIRED') {
          submittedRef.current = true;
          setShowFsOverlay(false);
          exitFullscreen();
          showToast('Time expired! Exam auto-submitted.', 'info');
          navigate(err.data?.resultId ? `/results/${err.data.resultId}` : '/dashboard', { replace: true });
        }
      }
    },
    [buildPayload, savePath, handleExamDeleted, showToast, navigate]
  );

  const handleFinalSubmit = useCallback(
    async (auto = false, byViolation = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setShowFsOverlay(false);
      setSubmitting(true);
      setConfirmSubmit(false);
      try {
        // Count saved answers AND answered+marked-for-review answers (FR-TMR-04)
        const res = await api.post(submitPath, {
          answers: buildPayload(),
          autoSubmittedByViolation: byViolation,
        });
        await exitFullscreen();
        showToast(
          byViolation
            ? `Exam auto-submitted after reaching the full-screen exit limit (${MAX_FULLSCREEN_EXITS}).`
            : auto
              ? 'Time expired — exam submitted automatically.'
              : 'Exam submitted successfully!',
          byViolation ? 'error' : 'success'
        );
        if (res.result && res.result._id && res.resultPublished !== false) {
          navigate(`/results/${res.result._id}`, { replace: true });
        } else {
          navigate('/exams', { replace: true });
        }
      } catch (err) {
        if (err.code === 'EXAM_DELETED' || err.status === 410) {
          handleExamDeleted();
          return;
        }
        submittedRef.current = false;
        showToast(err.message, 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [submitPath, buildPayload, handleExamDeleted, showToast, navigate]
  );

  // Load & restore attempt (TC-020, NFR-03)
  useEffect(() => {
    api
      .get(loadPath)
      .then((res) => {
        if (!res.attempt) {
          if (res.resultId && res.isPublished !== false) {
            navigate(`/results/${res.resultId}`, { replace: true });
          } else {
            showToast('This attempt has already been submitted.', 'info');
            navigate(isExam ? '/exams' : '/mock-tests', { replace: true });
          }
          return;
        }
        setAttempt(res.attempt);
        if (res.attempt.serverNow) {
          clockOffsetRef.current = new Date(res.attempt.serverNow).getTime() - Date.now();
        }
        setRemainingSec(res.attempt.remainingSeconds);

        // Restore persisted violation count (FR-FS-19, TC-FS-06)
        const initialViolations = Number(res.attempt.fullscreenExits || 0);
        setFsViolations(initialViolations);
        violationsRef.current = initialViolations;

        // FR-FS-07, TC-FS-06: Opening or refreshing outside full screen shows overlay WITHOUT adding a violation
        if (enforceFullscreen) {
          const currentlyFs = isFullscreen();
          setFsActive(currentlyFs);
          wasFsRef.current = currentlyFs;
          if (!currentlyFs) {
            setShowFsOverlay(true);
          }
        }

        const sInit = {};
        const mInit = {};
        const vInit = {};
        for (const a of res.attempt.answers || []) {
          const id = String(a.questionId);
          if (a.selectedAnswer !== null && a.selectedAnswer !== undefined && a.selectedAnswer !== '') {
            sInit[id] = a.selectedAnswer;
          }
          if (a.markedForReview) mInit[id] = true;
          if (a.visited || sInit[id] !== undefined || mInit[id]) vInit[id] = true;
        }
        // Mark Q1 visited upon opening (FR-PAL-06)
        if (res.attempt.questions?.[0]) {
          const firstId = String(res.attempt.questions[0].questionId);
          vInit[firstId] = true;
          setDraftSelection(sInit[firstId] ?? null);
        }
        setSavedAnswers(sInit);
        setMarkedMap(mInit);
        setVisitedMap(vInit);
      })
      .catch((err) => {
        if (err.code === 'EXAM_DELETED' || err.status === 410) {
          handleExamDeleted();
          return;
        }
        showToast(err.message, 'error');
        navigate(isExam ? '/exams' : '/mock-tests', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [loadPath, isExam, navigate, showToast, handleExamDeleted]);

  // Server-anchored countdown timer HH:MM:SS (FR-TMR-01, FR-TMR-02, BR-07)
  useEffect(() => {
    if (!attempt) return;
    const expiryMs = new Date(attempt.expiresAt).getTime();
    const timer = setInterval(() => {
      const serverNowMs = Date.now() + clockOffsetRef.current;
      const left = Math.max(0, Math.floor((expiryMs - serverNowMs) / 1000));
      setRemainingSec(left);
      if (left === 0 && !submittedRef.current) {
        handleFinalSubmit(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, handleFinalSubmit]);

  // Periodic autosave & exam-existence heartbeat every 15s (FR-EXM-06, NFR-03)
  useEffect(() => {
    if (!attempt) return;
    const saver = setInterval(() => {
      persistAnswers();
    }, 15000);
    return () => clearInterval(saver);
  }, [attempt, persistAnswers]);

  // Full-Screen Exam Mode listener & deduplicated violation counter (FR-188–FR-193)
  useEffect(() => {
    if (!attempt || !enforceFullscreen) return;

    const triggerViolation = (eventType = 'fullscreen_exit') => {
      if (submittedRef.current) return;
      const nowMs = Date.now();
      // FR-191: One action (e.g. minimize firing fullscreenchange + visibilitychange + blur) counts ONLY ONCE
      if (nowMs - lastViolationClientRef.current < 1500) return;
      lastViolationClientRef.current = nowMs;

      const nextCount = violationsRef.current + 1;
      violationsRef.current = nextCount;
      setFsViolations(nextCount);

      api.post(`/exam-attempts/${attemptId}/event`, { type: eventType }).catch(() => {});

      if (nextCount >= MAX_FULLSCREEN_EXITS) {
        // FR-192, TC-034: Auto-submit on 3rd violation
        handleFinalSubmit(true, true);
      } else {
        setShowFsOverlay(true);
      }
    };

    const unsubscribeFs = onFullscreenChange(() => {
      if (submittedRef.current) return;
      const nowFs = isFullscreen();
      setFsActive(nowFs);

      if (nowFs) {
        wasFsRef.current = true;
        setShowFsOverlay(false);
      } else if (wasFsRef.current) {
        wasFsRef.current = false;
        triggerViolation('fullscreen_exit');
      }
    });

    const onVisibility = () => {
      if (document.hidden && !submittedRef.current) {
        triggerViolation('tab_switch');
      }
    };
    const onBlur = () => {
      if (!submittedRef.current && wasFsRef.current) {
        triggerViolation('tab_switch');
      }
    };
    const onContext = (e) => e.preventDefault();
    const onCopy = (e) => e.preventDefault();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('copy', onCopy);

    return () => {
      unsubscribeFs();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('copy', onCopy);
    };
  }, [attempt, enforceFullscreen, attemptId, handleFinalSubmit]);

  // Focus Return to full screen button when overlay appears (NFR-FS-07)
  useEffect(() => {
    if (showFsOverlay && returnBtnRef.current) {
      returnBtnRef.current.focus();
    }
  }, [showFsOverlay]);

  const counts = useMemo(() => {
    const out = { answered: 0, not_answered: 0, not_visited: 0, marked: 0, answered_marked: 0 };
    if (!attempt) return out;
    for (const q of attempt.questions) {
      const st = getQuestionStatus(String(q.questionId), savedAnswers, markedMap, visitedMap);
      out[st] += 1;
    }
    return out;
  }, [attempt, savedAnswers, markedMap, visitedMap]);

  if (loading) return <div className="empty-state">Loading examination environment…</div>;
  if (!attempt) return null;

  const currentQ = attempt.questions[currentIdx];
  const currentQId = String(currentQ.questionId);
  const negativePenalty = attempt.negativeMarking
    ? (Number(currentQ.negativeMarks) > 0 ? Number(currentQ.negativeMarks) : Number(attempt.negativeMarksPerQuestion || 0))
    : 0;

  // FR-EXI-08: Jumping via palette discards unsaved draftSelection on previous question!
  const goToQuestion = (nextIdx) => {
    const nextQId = String(attempt.questions[nextIdx].questionId);
    const nextVisited = { ...visitedMap, [nextQId]: true };
    setVisitedMap(nextVisited);
    setCurrentIdx(nextIdx);
    setDraftSelection(savedAnswers[nextQId] ?? null);
    persistAnswers(savedAnswers, markedMap, nextVisited);
  };

  // FR-EXI-07: Clicking selected option again deselects it
  const toggleOption = (optId) => {
    setDraftSelection((prev) => (prev === optId ? null : optId));
  };

  // FR-EXI-07: Clear Response removes selection on current question
  const handleClearResponse = () => {
    setDraftSelection(null);
    const nextSaved = { ...savedAnswers };
    delete nextSaved[currentQId];
    setSavedAnswers(nextSaved);
    const nextVisited = { ...visitedMap, [currentQId]: true };
    setVisitedMap(nextVisited);
    persistAnswers(nextSaved, markedMap, nextVisited);
  };

  // FR-EXI-05: Save & Next saves draftSelection and moves to next question
  const handleSaveAndNext = () => {
    const nextSaved = { ...savedAnswers };
    const nextMarked = { ...markedMap };
    if (draftSelection !== null && draftSelection !== undefined && draftSelection !== '') {
      nextSaved[currentQId] = draftSelection;
    } else {
      delete nextSaved[currentQId];
    }
    delete nextMarked[currentQId];

    const nextIdx = currentIdx < attempt.questions.length - 1 ? currentIdx + 1 : currentIdx;
    const nextQId = String(attempt.questions[nextIdx].questionId);
    const nextVisited = { ...visitedMap, [currentQId]: true, [nextQId]: true };

    setSavedAnswers(nextSaved);
    setMarkedMap(nextMarked);
    setVisitedMap(nextVisited);
    setCurrentIdx(nextIdx);
    setDraftSelection(nextSaved[nextQId] ?? null);
    persistAnswers(nextSaved, nextMarked, nextVisited);
  };

  // FR-EXI-06: Mark for Review & Next saves draftSelection (if any), marks for review, and advances
  const handleMarkAndNext = () => {
    const nextSaved = { ...savedAnswers };
    const nextMarked = { ...markedMap, [currentQId]: true };
    if (draftSelection !== null && draftSelection !== undefined && draftSelection !== '') {
      nextSaved[currentQId] = draftSelection;
    } else {
      delete nextSaved[currentQId];
    }

    const nextIdx = currentIdx < attempt.questions.length - 1 ? currentIdx + 1 : currentIdx;
    const nextQId = String(attempt.questions[nextIdx].questionId);
    const nextVisited = { ...visitedMap, [currentQId]: true, [nextQId]: true };

    setSavedAnswers(nextSaved);
    setMarkedMap(nextMarked);
    setVisitedMap(nextVisited);
    setCurrentIdx(nextIdx);
    setDraftSelection(nextSaved[nextQId] ?? null);
    persistAnswers(nextSaved, nextMarked, nextVisited);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/questions/${currentQId}/report`, { reason: reportReason });
      showToast('Error reported. Thank you for letting us know.', 'success');
      setShowReportModal(false);
      setReportReason('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReturnToFullscreen = () => {
    // Synchronous call inside click handler (FR-FS-02, FR-FS-10)
    enterFullscreen().then((ok) => {
      if (ok || isFullscreen()) {
        wasFsRef.current = true;
        setFsActive(true);
        setShowFsOverlay(false);
      }
    });
  };

  return (
    <div className="ef-exam-shell">
      {/* Region 1: Dark Top Bar (FR-EXI-01) */}
      <header className="ef-topbar">
        <span className="ef-topbar-title">{attempt.title}</span>
        <div className="ef-topbar-actions">
          <button type="button" className="ef-topbar-btn" onClick={() => setShowQuestionPaper(true)}>
            <FileText size={14} /> Question Paper
          </button>
          <button type="button" className="ef-topbar-btn" onClick={() => setShowReportModal(true)}>
            <AlertTriangle size={14} color="#facc15" /> Report Error
          </button>
        </div>
      </header>

      {/* Fallback hint only when not showing overlay */}
      {enforceFullscreen && !fsActive && !showFsOverlay && (
        <div className="ef-fs-banner">
          <span>Please stay in full-screen mode while attempting this examination.</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleReturnToFullscreen} style={{ padding: '3px 10px', fontSize: '0.75rem' }}>
            <Maximize2 size={12} /> Re-enter Full Screen
          </button>
        </div>
      )}

      {/* Middle body: Main Area + Collapsible Right Panel */}
      <div className="ef-exam-body">
        {/* Region 2: Main Question Area */}
        <div className="ef-main-col">
          <div className="ef-meta-strip">
            <span className={`ef-timer-text ${remainingSec <= 60 ? 'urgent' : ''}`}>
              Time left &nbsp;{formatHHMMSS(remainingSec)}
            </span>
            <div className="ef-marks-info">
              <span>Marks for correct response: <strong style={{ color: '#16a34a' }}>{Number(currentQ.marks || 1).toFixed(2)}</strong></span>
              <span>|</span>
              <span>Negative marking: <strong style={{ color: '#dc2626' }}>{negativePenalty.toFixed(2)}</strong></span>
            </div>
          </div>

          <div className="ef-question-scroll">
            <div className="ef-q-heading">Question No. {currentIdx + 1}</div>
            <p className="ef-q-text">{currentQ.questionText}</p>

            <div className="ef-radio-list" role="radiogroup" aria-label={`Options for Question ${currentIdx + 1}`}>
              {(currentQ.options || []).map((opt) => {
                const isSelected = draftSelection === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`ef-radio-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleOption(opt.id)}
                  >
                    <span className="ef-radio-dot" aria-hidden="true" />
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Region 4: Bottom Action Bar */}
          <div className="ef-bottom-bar">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ef-btn-neutral" onClick={handleMarkAndNext}>
                Mark for Review &amp; Next
              </button>
              <button type="button" className="ef-btn-neutral" onClick={handleClearResponse}>
                Clear Response
              </button>
            </div>
            <button type="button" className="ef-btn-save" onClick={handleSaveAndNext}>
              Save &amp; Next
            </button>
          </div>
        </div>

        {/* Region 3: Collapsible Right Panel (FR-EXI-11, FR-PAL-01–06) */}
        <aside className={`ef-right-panel ${panelCollapsed ? 'collapsed' : ''}`}>
          <button
            type="button"
            className="ef-collapse-toggle"
            onClick={() => setPanelCollapsed((c) => !c)}
            aria-label={panelCollapsed ? 'Expand question palette' : 'Collapse question palette'}
            title={panelCollapsed ? 'Expand palette' : 'Collapse palette'}
          >
            {panelCollapsed ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
          </button>

          <div className="ef-right-scroll">
            <div className="ef-student-chip">
              <UserIcon size={18} color="#475569" />
              <span>{user?.name || 'Student'}</span>
            </div>

            {/* Live 5-Status Legend (FR-PAL-02) */}
            <div className="ef-legend-grid">
              <div className="ef-legend-item">
                <StatusShape status="answered" label={counts.answered} />
                <span>Answered</span>
              </div>
              <div className="ef-legend-item">
                <StatusShape status="not_answered" label={counts.not_answered} />
                <span>Not Answered</span>
              </div>
              <div className="ef-legend-item">
                <StatusShape status="not_visited" label={counts.not_visited} />
                <span>Not Visited</span>
              </div>
              <div className="ef-legend-item">
                <StatusShape status="marked" label={counts.marked} />
                <span>Marked for Review</span>
              </div>
              <div className="ef-legend-item full">
                <StatusShape status="answered_marked" label={counts.answered_marked} />
                <span>Answered &amp; Marked for Review (will be considered for evaluation)</span>
              </div>
            </div>

            <div className="ef-palette-title">Choose a Question</div>
            <div className="ef-palette-4">
              {attempt.questions.map((q, i) => {
                const st = getQuestionStatus(String(q.questionId), savedAnswers, markedMap, visitedMap);
                return (
                  <button
                    key={String(q.questionId)}
                    type="button"
                    className={`ef-pal-btn ${i === currentIdx ? 'current' : ''}`}
                    onClick={() => goToQuestion(i)}
                    aria-label={`Go to Question ${i + 1}`}
                  >
                    <StatusShape status={st} label={i + 1} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ef-submit-wrap">
            <button
              type="button"
              className="ef-submit-btn"
              onClick={() => setConfirmSubmit(true)}
              disabled={submitting}
            >
              Submit
            </button>
          </div>
        </aside>
      </div>

      {/* Question Paper Modal — ALL questions WITHOUT options (FR-EXI-09) */}
      {showQuestionPaper && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => setShowQuestionPaper(false)}>
          <div className="modal-panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Question Paper</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-subtle)', marginTop: -8 }}>
              Overview of all questions (options are hidden here).
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {attempt.questions.map((q, idx) => (
                <div key={String(q.questionId)} style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: '0.9rem' }}>
                  <strong>Q{idx + 1}.</strong> {q.questionText}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowQuestionPaper(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Error Modal (FR-EXI-10) */}
      {showReportModal && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => setShowReportModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Report Error in Question {currentIdx + 1}</h3>
            <form onSubmit={handleReportSubmit}>
              <div className="form-group">
                <label className="form-label">Describe the issue</label>
                <textarea
                  className="form-textarea"
                  required
                  minLength={5}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g., typo in question statement or missing unit."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowReportModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">Submit Report</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Final Submit Confirmation Modal (FR-TMR-03) */}
      {confirmSubmit && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => setConfirmSubmit(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Submit Examination?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Summary before final submission:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.86rem', marginBottom: 16 }}>
              <div>Answered: <strong>{counts.answered}</strong></div>
              <div>Answered &amp; Marked for Review: <strong>{counts.answered_marked}</strong></div>
              <div>Not Answered: <strong>{counts.not_answered}</strong></div>
              <div>Marked for Review (no answer): <strong>{counts.marked}</strong></div>
              <div>Not Visited: <strong>{counts.not_visited}</strong></div>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
              Both <strong>Answered</strong> and <strong>Answered &amp; Marked for Review</strong> questions will be evaluated.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmSubmit(false)}>
                Resume Exam
              </button>
              <button type="button" className="btn btn-danger" onClick={() => handleFinalSubmit(false)} disabled={submitting}>
                {submitting ? 'Submitting…' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Page Exit Warning Overlay (FR-FS-09–FR-FS-16, Section 4.1.2, NFR-FS-07) */}
      {showFsOverlay && !submittedRef.current && (
        <div
          className="ef-fs-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Full screen exited warning"
        >
          <div className="ef-fs-card">
            <h2 className="ef-fs-heading">You have exited full screen mode</h2>
            <p className="ef-fs-msg">
              This exam must be taken in full screen mode. Your timer is still running.
            </p>
            {fsViolations > 0 && (
              <div
                className={`ef-fs-counter ${fsViolations >= MAX_FULLSCREEN_EXITS - 1 ? 'last-warning' : ''}`}
              >
                Warning {fsViolations} of {MAX_FULLSCREEN_EXITS}
              </div>
            )}
            <button
              ref={returnBtnRef}
              type="button"
              className="ef-fs-return-btn"
              onClick={handleReturnToFullscreen}
            >
              Return to full screen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
