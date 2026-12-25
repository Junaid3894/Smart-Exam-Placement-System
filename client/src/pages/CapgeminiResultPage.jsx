import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { ArrowLeft, AlertTriangle, ShieldCheck, Printer } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function CapgeminiResultPage() {
  const { attemptId } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/capgemini/attempts/${attemptId}/result`)
      .then((res) => setData(res))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [attemptId, showToast]);

  if (loading) return <div className="empty-state">Loading Capgemini mock report…</div>;
  if (!data?.result) return <div className="card empty-state">Result not found.</div>;

  const { result, comparison = [] } = data;
  const profileEntries = Object.entries(result.behaviouralProfile || {});

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header no-print" style={{ marginBottom: 0 }}>
        <Link to="/capgemini" className="btn btn-outline btn-sm">
          <ArrowLeft size={14} /> Back to Capgemini Mocks
        </Link>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
          <Printer size={15} /> Print Report
        </button>
      </div>

      {/* Header */}
      <div className="card" style={{ borderTop: '5px solid #0070AD' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div>
            <span className="badge badge-primary" style={{ marginBottom: 6 }}>Capgemini Exceller-Style Report</span>
            <h1 style={{ margin: '0 0 4px', fontSize: '1.55rem', color: 'var(--primary)' }}>{result.title}</h1>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
              Completed: {result.completedAt ? new Date(result.completedAt).toLocaleString() : 'In Progress'}
            </div>
            {(result.autoSubmittedByViolation || result.fullscreenExits > 0) && (
              <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {result.autoSubmittedByViolation && (
                  <span className="badge badge-hard">Auto-submitted: Full-screen / tab violation limit reached</span>
                )}
                {result.fullscreenExits > 0 && (
                  <span className="badge badge-medium">Violations recorded: {result.fullscreenExits}</span>
                )}
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '2.3rem', fontWeight: 800, color: '#0070AD', lineHeight: 1 }}>
              {result.overallPercentage}%
            </div>
            <div className="mono" style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {result.totalScore} / {result.maxTotalScore} scored points (Behavioural excluded)
            </div>
          </div>
        </div>
      </div>

      {/* Section-wise Breakdown (FR-187) */}
      <div className="card table-wrap">
        <h3 className="section-heading">Section-wise Scores</h3>
        <table className="data-table">
          <thead>
            <tr><th>#</th><th>Section</th><th>Status</th><th>Time Spent</th><th>Score</th><th>%</th></tr>
          </thead>
          <tbody>
            {(result.sections || []).map((s) => (
              <tr key={s.key}>
                <td className="mono">{s.order}</td>
                <td style={{ fontWeight: 600 }}>{s.label}</td>
                <td><span className={`badge ${s.status === 'Locked' ? 'badge-neutral' : 'badge-easy'}`}>{s.status}</span></td>
                <td className="mono">{Math.floor((s.timeSpentSeconds || 0) / 60)}m {(s.timeSpentSeconds || 0) % 60}s</td>
                <td className="mono">{s.scored ? `${s.score} / ${s.maxScore}` : 'Unscored'}</td>
                <td>
                  {s.scored ? (
                    <span className={`badge ${s.percentage >= 70 ? 'badge-easy' : s.percentage >= 45 ? 'badge-medium' : 'badge-hard'}`}>
                      {s.percentage}%
                    </span>
                  ) : (
                    <span className="badge badge-neutral">Profile</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Weak Topics + Behavioural Trait Profile (FR-186) */}
      <div className="grid grid-2">
        <div className="card">
          <h3 className="section-heading">
            <span><AlertTriangle size={16} color="#d97706" style={{ verticalAlign: 'middle', marginRight: 6 }} />Weak Topics Identified</span>
          </h3>
          {!result.weakTopics?.length ? (
            <p style={{ color: 'var(--easy)', margin: 0, fontSize: '0.9rem' }}>No critical weak topics detected across scored sections!</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {result.weakTopics.map((t) => (
                <span key={t} className="badge badge-hard">{t}</span>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="section-heading">
            <span><ShieldCheck size={16} color="#0070AD" style={{ verticalAlign: 'middle', marginRight: 6 }} />Behavioural Trait Profile (Unscored)</span>
          </h3>
          {profileEntries.length === 0 ? (
            <p style={{ color: 'var(--text-subtle)', margin: 0, fontSize: '0.88rem' }}>No behavioural responses recorded.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {profileEntries.map(([trait, pct]) => (
                <div key={trait}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                    <strong>{trait}</strong>
                    <span className="mono">{pct}% alignment</span>
                  </div>
                  <div style={{ height: 8, background: 'var(--surface-alt)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: '#0070AD' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Attempt Comparison Chart (FR-187) */}
      <div className="card">
        <h3 className="section-heading">Compare Your Capgemini Attempts (%)</h3>
        {comparison.length === 0 ? (
          <div className="empty-state" style={{ padding: 20 }}>Complete more mocks to compare scores over time.</div>
        ) : (
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={comparison} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="overallPercentage" fill="#0070AD" radius={[6, 6, 0, 0]} name="Overall %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
