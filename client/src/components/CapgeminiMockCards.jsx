import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, RotateCcw, Lock, Award, ShieldAlert, Maximize2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import {
  MAX_FULLSCREEN_EXITS,
  REQUIRE_FULLSCREEN,
  isFullscreenSupported,
  enterFullscreen,
} from '../utils/fullscreen';

/**
 * Renders the 6 Capgemini mock test cards in a 2-column grid (1 col on mobile)
 * matching SRS v1.7 Page 11 (FR-195–FR-199, TC-035, TC-036).
 * Includes exam rules modal & unsupported-browser check (FR-188, FR-194).
 */
export default function CapgeminiMockCards({ mocks = [] }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [rulesMock, setRulesMock] = useState(null);
  const [starting, setStarting] = useState(false);

  const openRules = (mock) => {
    if (!user) return navigate('/login');
    setRulesMock(mock);
  };

  const handleConfirmStart = async () => {
    if (!rulesMock) return;
    // FR-194: Prompt student to use a supported desktop browser if fullscreen is unavailable
    if (REQUIRE_FULLSCREEN && !isFullscreenSupported()) {
      showToast('Please open this mock test in a supported desktop browser (Chrome, Edge, Firefox, or macOS Safari) that supports full-screen mode.', 'error');
      return;
    }

    setStarting(true);
    // FR-188: Synchronously enter full screen inside click gesture
    enterFullscreen();
    try {
      const res = await api.post(`/capgemini/mocks/${rulesMock.mockNumber}/start`);
      setRulesMock(null);
      navigate(`/capgemini/attempt/${res.attempt._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleResume = (mock) => {
    if (!user) return navigate('/login');
    if (REQUIRE_FULLSCREEN && !isFullscreenSupported()) {
      showToast('Please use a supported desktop browser with full-screen support to resume.', 'error');
      return;
    }
    enterFullscreen();
    navigate(`/capgemini/attempt/${mock.activeAttemptId}`);
  };

  if (!mocks.length) return null;

  return (
    <>
      <div className="grid grid-2" style={{ gap: 18 }}>
        {mocks.map((m) => {
          const attemptsUsed = m.attemptsUsed ?? 0;
          const attemptLimit = m.attemptLimit ?? 3;
          const limitReached = attemptLimit > 0 && attemptsUsed >= attemptLimit && !m.activeAttemptId;
          const sectionMap = Object.fromEntries((m.sectionSummary || []).map((s) => [s.key, s.itemCount]));

          return (
            <article
              key={m._id}
              className="card card-hover"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                padding: 20,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  <span className="badge badge-primary">Capgemini</span>
                  <span className={`badge ${m.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}>
                    {m.accessType === 'Premium' && <Lock size={11} />}
                    {m.accessType || 'Free'}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 4px', fontSize: '1.12rem', color: 'var(--text)' }}>{m.title}</h3>
                <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
                  {m.description || 'Six-section practice exam in full-screen mode.'}
                </p>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px 14px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    marginBottom: 12,
                  }}
                >
                  <span>{m.totalMinutes || 174} min</span>
                  <span>{m.totalItems || 107} Items</span>
                  <span>{m.totalMarks || 185} Marks</span>
                  <span>
                    Attempts: {attemptsUsed}/{attemptLimit || '∞'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <span className="badge badge-neutral">English ({sectionMap.english ?? 25})</span>
                  <span className="badge badge-neutral">Technical ({sectionMap.technical ?? 40})</span>
                  <span className="badge badge-neutral">Debugging ({sectionMap.debugging ?? 6})</span>
                  <span className="badge badge-neutral">Coding ({sectionMap.coding ?? 2})</span>
                  <span className="badge badge-neutral">Games ({sectionMap.cognitive ?? 4})</span>
                  <span className="badge badge-neutral">Behavioural ({sectionMap.behavioural ?? 30})</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {m.locked ? (
                  <Link to="/plans" className="btn btn-dark btn-block">
                    <Lock size={15} /> Upgrade to Premium
                  </Link>
                ) : m.activeAttemptId ? (
                  <button
                    type="button"
                    className="btn btn-accent btn-block"
                    onClick={() => handleResume(m)}
                  >
                    <RotateCcw size={15} /> Resume In-Progress Test
                  </button>
                ) : limitReached ? (
                  <button type="button" className="btn btn-outline btn-block" disabled>
                    Attempt Limit Reached
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-block"
                    style={{ background: '#0f2942', color: '#fff' }}
                    onClick={() => openRules(m)}
                  >
                    <Play size={14} /> Start Mock Test
                  </button>
                )}

                {m.latestCompletedAttemptId && (
                  <Link
                    to={`/capgemini/result/${m.latestCompletedAttemptId}`}
                    className="btn btn-outline btn-sm btn-block"
                  >
                    <Award size={14} /> View Result ({m.bestPercentage}%)
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* FR-188: Exam Rules Modal before entering Full-Screen Mode */}
      {rulesMock && (
        <div className="modal-backdrop" onClick={() => setRulesMock(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2 style={{ marginTop: 0, color: 'var(--primary)' }}>{rulesMock.title}</h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-subtle)', marginTop: -6 }}>
              174 min · 107 items · 185 marks (English 25, Technical 40, Debugging 30, Coding 50, Cognitive 40, Behavioural unscored)
            </p>
            <div className="alert alert-warning" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Full-Screen Exam Rules:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.65 }}>
                  <li>The test opens in <strong>full-screen mode</strong> with site navigation hidden.</li>
                  <li>Sections 1 → 6 run sequentially with separate server timers; submitted sections cannot be reopened.</li>
                  <li>Leaving full screen, switching tabs, or minimizing the window counts as <strong>one violation</strong> per action.</li>
                  <li>You receive warnings on violations 1 and 2; on violation <strong>{MAX_FULLSCREEN_EXITS}</strong>, the test submits automatically.</li>
                </ul>
              </div>
            </div>
            {REQUIRE_FULLSCREEN && !isFullscreenSupported() && (
              <div className="alert alert-danger" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
                Your current browser does not support full-screen exam mode. Please open this mock test in a supported desktop browser (Chrome, Edge, Firefox, or macOS Safari) before starting.
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setRulesMock(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmStart}
                disabled={starting || (REQUIRE_FULLSCREEN && !isFullscreenSupported())}
              >
                <Maximize2 size={15} /> {starting ? 'Starting…' : 'Start Test in Full Screen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
