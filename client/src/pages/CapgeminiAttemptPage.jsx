import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, Lock, CheckCircle2, Play, Send, Brain, Code2, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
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

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function CapgeminiAttemptPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [state, setState] = useState(null);
  const [answers, setAnswers] = useState({});
  const [itemIdx, setItemIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [codeOutput, setCodeOutput] = useState(null);
  const [runningCode, setRunningCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showFsOverlay, setShowFsOverlay] = useState(false);
  const [fsViolations, setFsViolations] = useState(0);
  const [loading, setLoading] = useState(true);

  const answersRef = useRef({});
  const offsetRef = useRef(0);
  const submittingRef = useRef(false);
  const lastViolationClientRef = useRef(0);
  const wasFsRef = useRef(false);
  const returnBtnRef = useRef(null);
  answersRef.current = answers;

  const enforceFullscreen = REQUIRE_FULLSCREEN && isFullscreenSupported();

  const hydrateState = useCallback(
    (attempt) => {
      if (attempt.status === 'Completed') {
        exitFullscreen();
        navigate(`/capgemini/result/${attempt._id}`, { replace: true });
        return;
      }
      setState(attempt);
      if (attempt.serverNow) {
        offsetRef.current = new Date(attempt.serverNow).getTime() - Date.now();
      }
      setRemainingSec(attempt.remainingSeconds || 0);
      setAnswers(attempt.activeSection?.answers || {});
      setFsViolations(Number(attempt.fullscreenExits || 0));
      if (enforceFullscreen && !isFullscreen()) {
        wasFsRef.current = false;
        setShowFsOverlay(true);
      } else if (isFullscreen()) {
        wasFsRef.current = true;
      }
      setItemIdx(0);
      setCodeOutput(null);
    },
    [navigate, enforceFullscreen]
  );

  // Restore attempt on mount / browser refresh (TC-031)
  useEffect(() => {
    api
      .get(`/capgemini/attempts/${attemptId}`)
      .then((res) => hydrateState(res.attempt))
      .catch((err) => {
        showToast(err.message, 'error');
        navigate('/capgemini', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [attemptId, hydrateState, navigate, showToast]);

  const persistCurrent = useCallback(async () => {
    if (!state?.activeSection || submittingRef.current) return;
    try {
      const res = await api.put(`/capgemini/attempts/${attemptId}/save`, {
        sectionKey: state.activeSection.key,
        answers: answersRef.current,
      });
      if (typeof res.remainingSeconds === 'number') {
        setRemainingSec(res.remainingSeconds);
      }
    } catch {
      // ignore transient save errors; retry on next tick
    }
  }, [attemptId, state?.activeSection]);

  const handleSubmitSection = useCallback(
    async (auto = false) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setConfirmOpen(false);
      try {
        const res = await api.post(`/capgemini/attempts/${attemptId}/submit-section`, {
          answers: answersRef.current,
        });
        if (res.completed) {
          setShowFsOverlay(false);
          await exitFullscreen();
          showToast('All 6 sections completed! Opening results…', 'success');
          navigate(`/capgemini/result/${attemptId}`, { replace: true });
        } else {
          showToast(
            auto
              ? 'Section timer expired — moved to the next section automatically.'
              : 'Section submitted & locked. Starting next section!',
            auto ? 'info' : 'success'
          );
          hydrateState(res.attempt);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [attemptId, hydrateState, navigate, showToast]
  );

  // Per-section server-anchored countdown timer (FR-180, TC-030)
  useEffect(() => {
    if (!state?.activeSection?.expiresAt) return;
    const expiryMs = new Date(state.activeSection.expiresAt).getTime();
    const timer = setInterval(() => {
      const serverNow = Date.now() + offsetRef.current;
      const left = Math.max(0, Math.floor((expiryMs - serverNow) / 1000));
      setRemainingSec(left);
      if (left === 0 && !submittingRef.current) {
        handleSubmitSection(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [state?.activeSection?.key, state?.activeSection?.expiresAt, handleSubmitSection]);

  // Automatic periodic answer saving (FR-181)
  useEffect(() => {
    if (!state?.activeSection) return;
    const saver = setInterval(() => persistCurrent(), 12000);
    return () => clearInterval(saver);
  }, [state?.activeSection, persistCurrent]);

  // FR-190–FR-193: Deduplicated full-screen exit / tab switch / minimize violation handler
  const recordViolation = useCallback(async () => {
    if (submittingRef.current) return;
    const nowMs = Date.now();
    // Deduplicate simultaneous fullscreenchange + visibilitychange + blur within 1.5s
    if (nowMs - lastViolationClientRef.current < 1500) return;
    lastViolationClientRef.current = nowMs;

    setShowFsOverlay(true);
    try {
      const res = await api.post(`/capgemini/attempts/${attemptId}/violation`, {
        maxExits: MAX_FULLSCREEN_EXITS,
        answers: answersRef.current,
      });
      setFsViolations(res.fullscreenExits || 0);
      if (res.completed) {
        submittingRef.current = true;
        setShowFsOverlay(false);
        await exitFullscreen();
        showToast(
          `Mock auto-submitted after reaching ${MAX_FULLSCREEN_EXITS} full-screen/tab violations.`,
          'error'
        );
        navigate(`/capgemini/result/${attemptId}`, { replace: true });
      }
    } catch {
      // ignore transient error
    }
  }, [attemptId, navigate, showToast]);

  useEffect(() => {
    if (!state?.activeSection || !enforceFullscreen) return;

    const unsubFs = onFullscreenChange(() => {
      if (submittingRef.current) return;
      if (isFullscreen()) {
        wasFsRef.current = true;
        setShowFsOverlay(false);
      } else if (wasFsRef.current) {
        wasFsRef.current = false;
        recordViolation();
      }
    });

    const onVisibility = () => {
      if (document.hidden && !submittingRef.current) {
        recordViolation();
      }
    };
    const onBlur = () => {
      if (!submittingRef.current && wasFsRef.current) {
        recordViolation();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      unsubFs();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [state?.activeSection, enforceFullscreen, recordViolation]);

  useEffect(() => {
    if (showFsOverlay && returnBtnRef.current) {
      returnBtnRef.current.focus();
    }
  }, [showFsOverlay]);

  const handleReturnFullscreen = () => {
    enterFullscreen().then((ok) => {
      if (ok || isFullscreen()) {
        wasFsRef.current = true;
        setShowFsOverlay(false);
      }
    });
  };

  const setAnswer = (itemId, val) => {
    setAnswers((prev) => ({ ...prev, [itemId]: val }));
  };

  const getLang = (itemId) => answers[`__lang_${itemId}`] || 'javascript';

  const setLang = (item, nextLang) => {
    const langKey = `__lang_${item.itemId}`;
    const templates = {
      javascript: item.starterCode,
      python: `def ${item.functionName}(*args):\n    # Write your Python solution here\n    pass\n`,
      c: `// Write your C solution for ${item.functionName}\n#include <stdio.h>\n\nint main() {\n    return 0;\n}\n`,
      cpp: `// Write your C++ solution for ${item.functionName}\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n`,
      java: `// Write your Java solution for ${item.functionName}\nclass Solution {\n    // implement ${item.functionName}\n}\n`,
    };
    setAnswers((prev) => ({
      ...prev,
      [langKey]: nextLang,
      [item.itemId]: prev[item.itemId] && prev[langKey] === nextLang ? prev[item.itemId] : (templates[nextLang] || item.starterCode),
    }));
    setCodeOutput(null);
  };

  const runSampleCode = async (item) => {
    setRunningCode(true);
    setCodeOutput(null);
    const code = answers[item.itemId] ?? item.starterCode;
    const language = getLang(item.itemId);
    try {
      const res = await api.post(`/capgemini/attempts/${attemptId}/code-check`, {
        itemId: item.itemId,
        language,
        code,
      });
      setCodeOutput(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunningCode(false);
    }
  };

  if (loading) return <div className="empty-state">Restoring your Capgemini mock exam…</div>;
  if (!state || !state.activeSection) return null;

  const sec = state.activeSection;
  const items = sec.items || [];
  const current = items[itemIdx];
  const isCodeSection = sec.key === 'debugging' || sec.key === 'coding';
  const isCognitive = sec.key === 'cognitive';
  const isBehavioural = sec.key === 'behavioural';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 95, background: '#f1f5f9', overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Status & Locked 6-Section Progress Strip */}
      <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.22rem', color: 'var(--primary)' }}>
              {state.title} — Section {state.currentSectionIndex + 1}/6: {sec.label}
            </h1>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
              {isBehavioural
                ? 'Unscored trait profile section (FR-186)'
                : isCodeSection
                  ? 'Evaluated against hidden test cases in isolated sandbox on submit (FR-184)'
                  : isCognitive
                    ? 'Scored on correctness + time taken (FR-185)'
                    : 'No negative marking (FR-183)'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className={`exam-timer ${remainingSec <= 60 ? 'urgent' : ''}`}>
              <Clock size={16} />
              <span>{formatClock(remainingSec)}</span>
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmOpen(true)} disabled={submitting}>
              <Send size={14} /> {state.currentSectionIndex === 5 ? 'Finish Mock' : 'Submit Section'}
            </button>
          </div>
        </div>

        {/* Non-clickable strict sequential section pills (FR-180, FR-181) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
          {state.sections.map((s) => {
            const done = s.status === 'Submitted' || s.status === 'AutoSubmitted';
            const active = s.status === 'InProgress';
            return (
              <div
                key={s.key}
                style={{
                  padding: '7px 8px',
                  borderRadius: 8,
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  textAlign: 'center',
                  border: `1px solid ${active ? '#0f4c81' : done ? '#16a34a' : '#cbd5e1'}`,
                  background: active ? '#e0f2fe' : done ? '#dcfce7' : '#f8fafc',
                  color: active ? '#0f4c81' : done ? '#166534' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                {done ? <CheckCircle2 size={12} /> : !active ? <Lock size={11} /> : null}
                <span>{s.order}. {s.label.split(' ')[0]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content + Item Navigator */}
      <div className="exam-layout">
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-neutral mono">Item {itemIdx + 1} / {items.length}</span>
              {current?.topic && <span className="badge badge-primary">{current.topic}</span>}
              {current?.gameType && <span className="badge badge-accent"><Brain size={11} /> {current.gameType.toUpperCase()}</span>}
              {current?.trait && <span className="badge badge-neutral"><ShieldCheck size={11} /> {current.trait}</span>}
            </div>
          </div>

          {/* Debugging / Coding UI */}
          {isCodeSection && current && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: '1.16rem', color: 'var(--primary)' }}>
                  <Code2 size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {current.title}
                </h2>
                <select
                  aria-label="Programming language"
                  className="form-select"
                  style={{ width: 'auto', minWidth: 190, padding: '6px 10px', fontSize: '0.84rem' }}
                  value={getLang(current.itemId)}
                  onChange={(e) => setLang(current, e.target.value)}
                >
                  <option value="javascript">JavaScript (Built-in Sandbox)</option>
                  <option value="python">Python (External Sandbox)</option>
                  <option value="c">C (External Sandbox)</option>
                  <option value="cpp">C++ (External Sandbox)</option>
                  <option value="java">Java (External Sandbox)</option>
                </select>
              </div>
              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6 }}>{current.prompt}</p>
              <div style={{ background: 'var(--surface-alt)', borderRadius: 10, padding: 10, fontSize: '0.82rem' }} className="mono">
                Sample Input: {current.sampleInput} → Expected Output: {current.sampleOutput}
              </div>
              <textarea
                aria-label="Section code editor"
                className="mono"
                spellCheck={false}
                value={answers[current.itemId] ?? current.starterCode}
                onChange={(e) => setAnswer(current.itemId, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const curVal = answers[current.itemId] ?? current.starterCode;
                    const { selectionStart, selectionEnd } = e.target;
                    setAnswer(current.itemId, curVal.slice(0, selectionStart) + '  ' + curVal.slice(selectionEnd));
                  }
                }}
                style={{
                  width: '100%',
                  minHeight: 230,
                  background: '#0f172a',
                  color: '#e2e8f0',
                  borderRadius: 10,
                  padding: 12,
                  fontSize: '0.86rem',
                  lineHeight: 1.55,
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => runSampleCode(current)} disabled={runningCode}>
                  <Play size={14} /> {runningCode ? 'Running…' : 'Run Sample Cases'}
                </button>
              </div>
              {codeOutput && (
                <div className={`alert ${codeOutput.status === 'Accepted' ? 'alert-success' : 'alert-danger'}`} style={{ flexDirection: 'column', gap: 4 }}>
                  <strong>{codeOutput.status} — {codeOutput.passedCount}/{codeOutput.totalCount} sample passed ({codeOutput.executionTimeMs}ms)</strong>
                  {codeOutput.errorMessage && <span className="mono" style={{ fontSize: '0.8rem' }}>{codeOutput.errorMessage}</span>}
                </div>
              )}
            </div>
          )}

          {/* Cognitive Game UI */}
          {isCognitive && current && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: '1.16rem', color: 'var(--primary)' }}>{current.title}</h2>
              <p style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.6 }}>{current.instructions}</p>
              <div style={{ background: '#0f172a', color: '#f8fafc', borderRadius: 12, padding: 14, fontSize: '0.86rem' }} className="mono">
                Challenge Data: {JSON.stringify(current.promptData)}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(current.options || []).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`option-btn ${answers[current.itemId] === opt.id ? 'selected' : ''}`}
                    onClick={() => setAnswer(current.itemId, opt.id)}
                  >
                    <span className="option-key">{opt.id}</span>
                    <span>{opt.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* English / Technical / Behavioural MCQ UI */}
          {!isCodeSection && !isCognitive && current && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: '1.08rem', lineHeight: 1.55 }}>
                {current.questionText || current.statement}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {(current.options || []).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`option-btn ${answers[current.itemId] === opt.id ? 'selected' : ''}`}
                    onClick={() => setAnswer(current.itemId, opt.id)}
                  >
                    <span className="option-key">{opt.id}</span>
                    <span>{opt.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22 }}>
            <button type="button" className="btn btn-outline btn-sm" disabled={itemIdx === 0} onClick={() => { setItemIdx((i) => i - 1); setCodeOutput(null); }}>
              ← Previous
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={itemIdx >= items.length - 1}
              onClick={() => { persistCurrent(); setItemIdx((i) => i + 1); setCodeOutput(null); }}
            >
              Next →
            </button>
          </div>
        </div>

        {/* Palette */}
        <aside className="card">
          <h3 style={{ margin: '0 0 10px', fontSize: '0.92rem' }}>Section Items</h3>
          <div className="palette-grid">
            {items.map((it, idx) => {
              const hasAns = Boolean(answers[it.itemId]);
              return (
                <button
                  key={it.itemId}
                  type="button"
                  className={`palette-btn ${hasAns ? 'answered' : ''} ${idx === itemIdx ? 'current' : ''}`}
                  onClick={() => { persistCurrent(); setItemIdx(idx); setCodeOutput(null); }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {confirmOpen && (
        <div className="modal-backdrop" onClick={() => setConfirmOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>
              {state.currentSectionIndex === 5 ? 'Finish Capgemini Mock Exam?' : `Submit ${sec.label}?`}
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Once submitted, this section is permanently locked and cannot be reopened (FR-180).
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmOpen(false)}>Continue Section</button>
              <button type="button" className="btn btn-danger" onClick={() => handleSubmitSection(false)} disabled={submitting}>
                {submitting ? 'Evaluating…' : 'Submit & Lock Section'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Screen / Tab / Minimize Warning Overlay (FR-190–FR-192) */}
      {showFsOverlay && !submittingRef.current && (
        <div className="ef-fs-overlay" role="dialog" aria-modal="true" aria-label="Full screen exited warning">
          <div className="ef-fs-card">
            <h2 className="ef-fs-heading">Return to Full Screen</h2>
            <p className="ef-fs-msg">
              Your mock test content is hidden while outside full-screen mode. The section timer is still running.
            </p>
            {fsViolations > 0 && (
              <div className={`ef-fs-counter ${fsViolations >= MAX_FULLSCREEN_EXITS - 1 ? 'last-warning' : ''}`}>
                Warning {fsViolations} of {MAX_FULLSCREEN_EXITS}
              </div>
            )}
            <button ref={returnBtnRef} type="button" className="ef-fs-return-btn" onClick={handleReturnFullscreen}>
              Return to Full Screen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
