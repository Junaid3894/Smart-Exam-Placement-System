import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  Play,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  AlertTriangle,
  History,
  RotateCcw,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const LANG_LABELS = {
  javascript: 'JavaScript (Sandbox Ready)',
  python: 'Python 3 (External Sandbox)',
  cpp: 'C++17 (External Sandbox)',
  java: 'Java 17 (External Sandbox)',
};

export default function CodingPracticePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [problems, setProblems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [problem, setProblem] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState('');
  const [runResult, setRunResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activePane, setActivePane] = useState('description');
  const [loading, setLoading] = useState(true);

  const loadProblems = useCallback(async () => {
    try {
      const q = difficultyFilter ? `?difficulty=${difficultyFilter}` : '';
      const res = await api.get(`/coding/problems${q}`);
      const list = res.problems || [];
      setProblems(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0]._id);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [difficultyFilter, selectedId, showToast]);

  useEffect(() => {
    loadProblems();
  }, [loadProblems]);

  const loadProblemDetail = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await api.get(`/coding/problems/${id}`);
      setProblem(res.problem);
      setSubmissions(res.submissions || []);
      setRunResult(null);
      setCode(res.problem.starterCode?.[language] || res.problem.starterCode?.javascript || '');
      setActivePane('description');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [language, showToast]);

  useEffect(() => {
    if (selectedId) loadProblemDetail(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (problem?.starterCode?.[nextLang]) {
      setCode(problem.starterCode[nextLang]);
    }
  };

  const handleReset = () => {
    if (problem?.starterCode?.[language]) {
      setCode(problem.starterCode[language]);
      setRunResult(null);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart, selectionEnd } = e.target;
      const next = code.substring(0, selectionStart) + '  ' + code.substring(selectionEnd);
      setCode(next);
      requestAnimationFrame(() => {
        e.target.selectionStart = e.target.selectionEnd = selectionStart + 2;
      });
    }
  };

  const handleRun = async () => {
    if (!user) return showToast('Please log in to execute code.', 'info');
    setRunning(true);
    setRunResult(null);
    try {
      const res = await api.post(`/coding/problems/${problem._id}/run`, { language, code });
      setRunResult(res);
      if (res.status === 'Accepted') showToast('All sample test cases passed!', 'success');
      else if (res.status === 'External Sandbox Required') showToast(res.errorMessage, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!user) return showToast('Please log in to submit your solution.', 'info');
    setSubmitting(true);
    setRunResult(null);
    try {
      const res = await api.post(`/coding/problems/${problem._id}/submit`, { language, code });
      setRunResult({
        status: res.submission.status,
        passedCount: res.submission.passedCount,
        totalCount: res.submission.totalCount,
        executionTimeMs: res.submission.executionTimeMs,
        errorMessage: res.submission.errorMessage,
        results: res.results || [],
        runOnly: false,
      });
      setSubmissions((prev) => [res.submission, ...prev.slice(0, 9)]);
      if (res.submission.status === 'Accepted') {
        showToast(
          res.rewardAwarded
            ? `Accepted! All ${res.submission.totalCount} test cases passed (+bonus pts).`
            : `Accepted! All ${res.submission.totalCount} test cases passed.`,
          'success'
        );
        setProblems((prev) => prev.map((p) => (p._id === problem._id ? { ...p, solved: true } : p)));
      } else {
        showToast(`Submission status: ${res.submission.status}`, 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="empty-state">Loading coding workspace…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">
            <Code2 size={26} style={{ verticalAlign: 'middle', marginRight: 8, color: 'var(--primary)' }} />
            Coding Practice Lab
          </h1>
          <p className="page-subtitle">
            Solve placement coding problems in an isolated sandbox subprocess with hidden test-case grading.
          </p>
        </div>
        <select
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
        >
          <option value="">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      {/* Problem Selector Strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {problems.length === 0 ? (
          <div className="card empty-state" style={{ width: '100%' }}>No coding problems available yet.</div>
        ) : (
          problems.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => setSelectedId(p._id)}
              className={`btn btn-sm ${selectedId === p._id ? 'btn-primary' : 'btn-outline'}`}
              style={{ borderRadius: 12 }}
            >
              {p.solved && <CheckCircle2 size={14} color={selectedId === p._id ? '#4ade80' : '#16a34a'} />}
              <span>{p.title}</span>
              <span
                className={`badge badge-${p.difficulty.toLowerCase()}`}
                style={selectedId === p._id ? { background: 'rgba(255,255,255,0.2)', color: '#fff' } : undefined}
              >
                {p.difficulty}
              </span>
            </button>
          ))
        )}
      </div>

      {problem && (
        <div className="grid grid-2" style={{ alignItems: 'start', gap: 18 }}>
          {/* Left Pane: Problem Description & Submissions */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`tab-btn ${activePane === 'description' ? 'active' : ''}`}
                onClick={() => setActivePane('description')}
              >
                Problem
              </button>
              <button
                type="button"
                className={`tab-btn ${activePane === 'submissions' ? 'active' : ''}`}
                onClick={() => setActivePane('submissions')}
              >
                <History size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Submissions ({submissions.length})
              </button>
            </div>

            {activePane === 'description' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span className={`badge badge-${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
                  <span className="badge badge-primary">{problem.topic}</span>
                  {problem.companyId && <span className="badge badge-accent">{problem.companyId.name}</span>}
                  <span className="badge badge-neutral">{problem.marks} marks</span>
                </div>

                <h2 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--primary)' }}>{problem.title}</h2>
                <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.65, color: 'var(--text)' }}>
                  {problem.description}
                </p>

                <div style={{ background: 'var(--surface-alt)', borderRadius: 12, padding: 14, fontSize: '0.84rem' }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>Sample Example</div>
                  <div className="mono" style={{ marginBottom: 4 }}><strong>Input:</strong> {problem.sampleInput}</div>
                  <div className="mono" style={{ marginBottom: problem.explanation ? 6 : 0 }}>
                    <strong>Output:</strong> {problem.sampleOutput}
                  </div>
                  {problem.explanation && (
                    <div style={{ color: 'var(--text-subtle)', marginTop: 4 }}>{problem.explanation}</div>
                  )}
                </div>

                {problem.constraints?.length > 0 && (
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 6 }}>Constraints</div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                      {problem.constraints.map((c, idx) => (
                        <li key={idx} className="mono">{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                  Grading: {problem.testCases?.length || 0} visible sample case(s) +{' '}
                  {Math.max(0, (problem.totalTestCaseCount || 0) - (problem.testCases?.length || 0))} hidden case(s).
                  Signature: <code className="mono">{problem.functionName}(...)</code>
                </div>
              </div>
            ) : (
              <div>
                {!user ? (
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-subtle)' }}>
                    <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Sign in</Link> to view your submission history.
                  </p>
                ) : submissions.length === 0 ? (
                  <div className="empty-state" style={{ padding: 24 }}>No submissions yet for this problem.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Status</th><th>Lang</th><th>Passed</th><th>Time</th><th>When</th></tr>
                      </thead>
                      <tbody>
                        {submissions.map((s) => (
                          <tr key={s._id}>
                            <td>
                              <span className={`badge ${s.status === 'Accepted' ? 'badge-easy' : s.status === 'External Sandbox Required' ? 'badge-medium' : 'badge-hard'}`}>
                                {s.status}
                              </span>
                            </td>
                            <td className="mono" style={{ fontSize: '0.78rem' }}>{s.language}</td>
                            <td className="mono">{s.passedCount}/{s.totalCount}</td>
                            <td className="mono" style={{ fontSize: '0.78rem' }}>{s.executionTimeMs}ms</td>
                            <td style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>
                              {new Date(s.submittedAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Pane: Code Editor + Output Console */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <select
                  className="form-select"
                  style={{ width: 'auto', minWidth: 220 }}
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                >
                  {(problem.supportedLanguages || ['javascript', 'python', 'cpp', 'java']).map((lang) => (
                    <option key={lang} value={lang}>{LANG_LABELS[lang] || lang}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset} title="Reset starter code">
                  <RotateCcw size={14} /> Reset
                </button>
              </div>

              {language !== 'javascript' && (
                <div className="alert alert-info" style={{ fontSize: '0.8rem', padding: '8px 12px' }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  <span>
                    {language.toUpperCase()} runs through an optional external judge (<code>CODE_EXECUTION_URL</code>). Switch to <strong>JavaScript</strong> to execute immediately in the isolated sandbox.
                  </span>
                </div>
              )}

              <textarea
                aria-label="Code editor"
                className="mono"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: 280,
                  background: '#0f172a',
                  color: '#e2e8f0',
                  border: '1px solid #334155',
                  borderRadius: 12,
                  padding: 14,
                  fontSize: '0.87rem',
                  lineHeight: 1.55,
                  resize: 'vertical',
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={running || submitting}
                  onClick={handleRun}
                >
                  <Play size={15} /> {running ? 'Running…' : 'Run Sample Cases'}
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={running || submitting}
                  onClick={handleSubmit}
                >
                  <Send size={15} /> {submitting ? 'Evaluating…' : 'Submit Solution'}
                </button>
              </div>
            </div>

            {/* Execution Output Console */}
            {runResult && (
              <div className="card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <Terminal size={16} />
                    <span>{runResult.runOnly ? 'Sample Run Result' : 'Submission Evaluation'}</span>
                    <span
                      className={`badge ${
                        runResult.status === 'Accepted'
                          ? 'badge-easy'
                          : runResult.status === 'External Sandbox Required'
                            ? 'badge-medium'
                            : 'badge-hard'
                      }`}
                    >
                      {runResult.status}
                    </span>
                  </div>
                  <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-subtle)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={12} /> {runResult.executionTimeMs || 0}ms · {runResult.passedCount}/{runResult.totalCount} passed
                  </span>
                </div>

                {runResult.errorMessage && (
                  <div className={`alert ${runResult.status === 'External Sandbox Required' ? 'alert-warning' : 'alert-danger'}`} style={{ marginBottom: 10, fontSize: '0.84rem' }}>
                    <span className="mono">{runResult.errorMessage}</span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(runResult.results || []).map((tc) => (
                    <div
                      key={tc.index}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: '9px 12px',
                        borderLeft: `4px solid ${tc.passed ? 'var(--easy)' : 'var(--hard)'}`,
                        fontSize: '0.82rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {tc.passed ? <CheckCircle2 size={14} color="var(--easy)" /> : <XCircle size={14} color="var(--hard)" />}
                          Test Case {tc.index} {tc.isHidden ? '(Hidden)' : ''}
                        </span>
                        <span className="mono" style={{ color: 'var(--text-subtle)' }}>{tc.timeMs}ms</span>
                      </div>
                      {!tc.isHidden && (
                        <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Input: {tc.input} · Expected: {tc.expectedOutput} · Actual: {tc.actualOutput || tc.error}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
