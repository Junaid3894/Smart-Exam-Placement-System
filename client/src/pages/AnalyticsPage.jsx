import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Lightbulb, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/analytics/overview'), api.get('/analytics/activity')])
      .then(([ov, act]) => {
        setData(ov);
        setActivity(act.activity || []);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <div className="empty-state">Generating analytics…</div>;

  const ov = data?.overview || {};
  const pieData = [
    { name: 'Correct', value: ov.correctAttempts || 0, color: '#16a34a' },
    { name: 'Incorrect', value: ov.incorrectAttempts || 0, color: '#ef4444' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Performance Analytics</h1>
          <p className="page-subtitle">
            Visual insights into your accuracy, speed, mock test progression, and topic recommendations.
          </p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-4">
        <div className="card kpi-card">
          <span className="kpi-label">Overall Accuracy</span>
          <span className="kpi-value">{ov.overallAccuracy || 0}%</span>
          <span className="kpi-meta">{ov.correctAttempts || 0} / {ov.totalAttempts || 0} correct</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Unique MCQs Solved</span>
          <span className="kpi-value">{ov.distinctSolvedCount || 0}</span>
          <span className="kpi-meta">out of {ov.totalPublishedQuestions || 0} published</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Avg Time / Question</span>
          <span className="kpi-value">{ov.avgTimeSeconds || 0}s</span>
          <span className="kpi-meta">Practice sessions</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Avg Test Score</span>
          <span className="kpi-value">{ov.avgTestScore || 0}%</span>
          <span className="kpi-meta">{ov.testsCompleted || 0} test(s) completed</span>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-2">
        <div className="card">
          <h3 className="section-heading">Category-wise Accuracy (%)</h3>
          {data?.categoryStats?.length ? (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <BarChart data={data.categoryStats} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#0f766e" radius={[6, 6, 0, 0]} name="Accuracy %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">No practice data yet.</div>
          )}
        </div>

        <div className="card">
          <h3 className="section-heading">Correct vs Incorrect Breakdown</h3>
          {ov.totalAttempts > 0 ? (
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={64} outerRadius={96} paddingAngle={3}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">No attempts recorded yet.</div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-2">
        <div className="card">
          <h3 className="section-heading">Daily Practice Activity</h3>
          {activity.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <LineChart data={activity} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="questionsSolved" stroke="#0f2942" strokeWidth={2.5} dot={{ r: 3 }} name="Questions" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">Practice regularly to see your daily trend line.</div>
          )}
        </div>

        <div className="card">
          <h3 className="section-heading">Mock Test Comparison (%)</h3>
          {data?.mockComparison?.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <BarChart data={data.mockComparison} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="percentage" fill="#0f4c81" radius={[6, 6, 0, 0]} name="Score %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">Complete mock tests to compare your scores over time.</div>
          )}
        </div>
      </div>

      {/* Rule-based Recommendations (FR-115) */}
      <div className="card">
        <h3 className="section-heading">
          <span><Lightbulb size={18} color="#d97706" style={{ verticalAlign: 'middle', marginRight: 6 }} />Recommended Focus Topics</span>
        </h3>
        {!data?.recommendations?.length ? (
          <p style={{ color: 'var(--text-subtle)', margin: 0, fontSize: '0.9rem' }}>
            Great job! No critical weak topics detected yet. Keep practicing Medium and Hard questions to maintain momentum.
          </p>
        ) : (
          <div className="grid grid-2">
            {data.recommendations.map((rec) => (
              <div
                key={rec.topicId || rec.topicName}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 14,
                  padding: 14,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{rec.topicName}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>{rec.reason}</div>
                </div>
                <Link
                  to={`/practice/session?categoryId=${rec.categoryId || ''}&topicId=${rec.topicId || ''}`}
                  className="btn btn-outline btn-sm"
                >
                  Practice <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
