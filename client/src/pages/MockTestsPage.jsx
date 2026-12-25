import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Lock, Play, RotateCcw, Award, ShieldAlert, Maximize2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import CapgeminiMockCards from '../components/CapgeminiMockCards';
import {
  MAX_FULLSCREEN_EXITS,
  REQUIRE_FULLSCREEN,
  isFullscreenSupported,
  enterFullscreen,
} from '../utils/fullscreen';

export default function MockTestsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('available');
  const [capgeminiMocks, setCapgeminiMocks] = useState([]);
  const [tests, setTests] = useState([]);
  const [history, setHistory] = useState([]);
  const [rulesTest, setRulesTest] = useState(null);
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/capgemini/mocks'), api.get('/mock-tests')])
      .then(([cgRes, mRes]) => {
        setCapgeminiMocks(cgRes.mocks || []);
        setTests(mRes.mockTests || []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (user && tab === 'history') {
      api.get('/mock-attempts/history').then((res) => setHistory(res.attempts || []));
    }
  }, [tab, user]);

  const confirmStartStandard = async () => {
    if (!rulesTest) return;
    if (REQUIRE_FULLSCREEN && !isFullscreenSupported()) {
      showToast('Please use a supported desktop browser (Chrome, Edge, Firefox, or macOS Safari) to start a full-screen mock test.', 'error');
      return;
    }
    setStarting(true);
    enterFullscreen();
    try {
      const res = await api.post(`/mock-tests/${rulesTest._id}/start`);
      setRulesTest(null);
      navigate(`/attempt/mock/${res.attempt._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleResumeStandard = (attemptId) => {
    if (REQUIRE_FULLSCREEN && !isFullscreenSupported()) {
      showToast('Please use a supported desktop browser with full-screen support.', 'error');
      return;
    }
    enterFullscreen();
    navigate(`/attempt/mock/${attemptId}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Mock Tests</h1>
          <p className="page-subtitle">
            Full-screen timed placement mocks including all 6 Capgemini Exceller-style exams (174 min · 107 items · 185 marks).
          </p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'available' ? 'active' : ''}`} onClick={() => setTab('available')}>
          Available Mock Tests
        </button>
        {user && (
          <button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            My Attempt History
          </button>
        )}
      </div>

      {tab === 'available' && (
        loading ? (
          <div className="empty-state">Loading mock tests…</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            {/* SRS v1.7 FR-195–FR-199: 6 Capgemini Mock Test Cards in 2 columns */}
            {capgeminiMocks.length > 0 && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="section-heading" style={{ marginBottom: 0 }}>
                  <span>Capgemini Exceller-Style Mock Tests ({capgeminiMocks.length})</span>
                  <Link to="/capgemini" className="btn btn-ghost btn-sm">
                    Exam pattern &amp; details →
                  </Link>
                </div>
                <CapgeminiMockCards mocks={capgeminiMocks} />
              </section>
            )}

            {/* Other Company / General Mock Tests */}
            {tests.length > 0 && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 className="section-heading" style={{ marginBottom: 0 }}>Company &amp; Core Mock Tests</h2>
                <div className="grid grid-2">
                  {tests.map((t) => {
                    const limitReached = t.attemptLimit > 0 && t.attemptsUsed >= t.attemptLimit && !t.activeAttemptId;
                    return (
                      <div key={t._id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {t.company && <span className="badge badge-primary">{t.company.name}</span>}
                              <span className={`badge ${t.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}>
                                {t.accessType === 'Premium' && <Lock size={11} />}
                                {t.accessType}
                              </span>
                              {t.negativeMarking && (
                                <span className="badge badge-hard">-{t.negativeMarksPerQuestion} Neg</span>
                              )}
                            </div>
                          </div>

                          <h3 style={{ margin: '4px 0 6px', fontSize: '1.15rem' }}>{t.title}</h3>
                          <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--text-subtle)' }}>
                            {t.description}
                          </p>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.83rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Clock size={14} /> {t.duration} min
                            </span>
                            <span>{t.questionCount} Questions</span>
                            <span>{t.totalMarks} Marks</span>
                            {user && (
                              <span>Attempts: {t.attemptsUsed}/{t.attemptLimit || '∞'}</span>
                            )}
                          </div>

                          {t.sections?.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                              {t.sections.map((s) => (
                                <span key={s.name} className="badge badge-neutral">
                                  {s.name} ({s.questionCount})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div>
                          {t.locked ? (
                            <Link to="/plans" className="btn btn-dark btn-block">
                              <Lock size={15} /> Upgrade to Premium
                            </Link>
                          ) : t.activeAttemptId ? (
                            <button className="btn btn-accent btn-block" onClick={() => handleResumeStandard(t.activeAttemptId)}>
                              <RotateCcw size={15} /> Resume In-Progress Test
                            </button>
                          ) : limitReached ? (
                            <button className="btn btn-outline btn-block" disabled>
                              Attempt Limit Reached
                            </button>
                          ) : (
                            <button
                              className="btn btn-primary btn-block"
                              onClick={() => (!user ? navigate('/login') : setRulesTest(t))}
                            >
                              <Play size={15} /> Start Mock Test
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )
      )}

      {tab === 'history' && (
        history.length === 0 ? (
          <div className="card empty-state">You have not attempted any mock tests yet.</div>
        ) : (
          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mock Test</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Result</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr key={a._id}>
                    <td style={{ fontWeight: 600 }}>{a.title}</td>
                    <td>
                      <span className={`badge ${a.status === 'InProgress' ? 'badge-medium' : 'badge-neutral'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="mono">
                      {a.result ? `${a.result.obtainedMarks}/${a.result.totalMarks} (${a.result.percentage}%)` : '—'}
                    </td>
                    <td>
                      {a.result ? (
                        <span className={`badge ${a.result.resultStatus === 'Pass' ? 'badge-easy' : 'badge-hard'}`}>
                          {a.result.resultStatus}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td>
                      {a.status === 'InProgress' ? (
                        <button type="button" onClick={() => handleResumeStandard(a._id)} className="btn btn-accent btn-sm">Resume</button>
                      ) : a.result ? (
                        <Link to={`/results/${a.result._id}`} className="btn btn-outline btn-sm">
                          <Award size={13} /> View Report
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* FR-188: Exam Rules Modal for Standard Mock Tests */}
      {rulesTest && (
        <div className="modal-backdrop" onClick={() => setRulesTest(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2 style={{ marginTop: 0, color: 'var(--primary)' }}>{rulesTest.title}</h2>
            <div className="alert alert-warning" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Full-Screen Mock Test Rules:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.65 }}>
                  <li>Duration: <strong>{rulesTest.duration} min</strong> · Total Marks: <strong>{rulesTest.totalMarks}</strong>.</li>
                  <li>Opens in <strong>full-screen mode</strong> with site header and navigation hidden.</li>
                  <li>Leaving full screen, switching tabs, or minimizing records a violation (1 per action).</li>
                  <li>After <strong>{MAX_FULLSCREEN_EXITS}</strong> violations, the mock submits automatically.</li>
                </ul>
              </div>
            </div>
            {REQUIRE_FULLSCREEN && !isFullscreenSupported() && (
              <div className="alert alert-danger" style={{ marginBottom: 14, fontSize: '0.85rem' }}>
                Your current browser does not support full-screen exam mode. Please use a supported desktop browser (Chrome, Edge, Firefox, or macOS Safari) before starting.
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setRulesTest(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={confirmStartStandard} disabled={starting || (REQUIRE_FULLSCREEN && !isFullscreenSupported())}>
                <Maximize2 size={15} /> {starting ? 'Starting…' : 'Start Test in Full Screen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
