import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Target,
  Trophy,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Building2,
  Settings2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import PracticeDashboardCard from '../components/PracticeDashboardCard';
import PracticeCategoryCard from '../components/PracticeCategoryCard';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [streak, setStreak] = useState(null);
  const [calendar, setCalendar] = useState(null);
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState({ Aptitude: [], Technical: [] });
  const [companies, setCompanies] = useState([]);
  const [exams, setExams] = useState([]);
  const [goalInput, setGoalInput] = useState(10);
  const [editingGoal, setEditingGoal] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [st, cal, an, cat, comp, ex] = await Promise.all([
        api.get('/streaks/me'),
        api.get('/streaks/me/calendar'),
        api.get('/analytics/overview'),
        api.get('/categories/summary'),
        api.get('/companies'),
        api.get('/exams'),
      ]);
      setStreak(st.streak);
      setGoalInput(st.streak?.pendingDailyGoal || st.streak?.dailyGoal || 10);
      setCalendar(cal.calendar);
      setOverview(an);
      setCategories(cat.sections || { Aptitude: [], Technical: [] });
      setCompanies(comp.companies || []);
      setExams((ex.exams || []).filter((e) => e.windowState !== 'ended').slice(0, 4));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/streaks/me/goal', { dailyGoal: Number(goalInput) });
      setStreak(res.streak);
      setEditingGoal(false);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="empty-state">Loading your dashboard…</div>;

  const ov = overview?.overview || {};
  const goalPct = streak
    ? Math.min(100, Math.round((streak.todayCount / Math.max(streak.todayGoalTarget || 10, 1)) * 100))
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="page-subtitle">
            {user.profile?.college || 'Placement Preparation Workspace'} · {user.profile?.branch || 'MCA'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/rewards" className="btn btn-outline btn-sm">
            <Trophy size={15} color="#d97706" />
            <span>{user.rewardPoints || 0} pts</span>
          </Link>
          <button className="btn btn-outline btn-sm" onClick={() => setEditingGoal((v) => !v)}>
            <Settings2 size={15} />
            <span>Daily Goal: {streak?.dailyGoal || 10}/day</span>
          </button>
          <Link to="/practice" className="btn btn-primary btn-sm">
            Start Practicing <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* BR-20 Daily Goal Editor */}
      {editingGoal && (
        <form onSubmit={handleSaveGoal} className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0, width: 200 }}>
            <label className="form-label">New daily goal (questions)</label>
            <input
              type="number"
              min={1}
              max={100}
              className="form-input"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-accent">Save Goal</button>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
            Per BR-20, changes take effect tomorrow (midnight IST).
            {streak?.pendingDailyGoal && (
              <> Pending: <strong>{streak.pendingDailyGoal}</strong> from {streak.pendingGoalEffectiveDate}.</>
            )}
          </span>
        </form>
      )}

      {/* FR-157: Streak-at-risk reminder */}
      {streak?.streakAtRisk && (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Your {streak.currentStreak}-day streak is at risk!</strong> Solve{' '}
            {Math.max(1, streak.todayGoalTarget - streak.todayCount)} more unique question(s) before midnight IST
            to keep it alive.{' '}
            <Link to="/practice" style={{ fontWeight: 700, textDecoration: 'underline' }}>
              Practice now →
            </Link>
          </div>
        </div>
      )}

      {/* Practice Dashboard Card (SRS p. 11) */}
      <PracticeDashboardCard
        user={user}
        streak={streak}
        calendar={calendar}
        totalQuestionsDone={ov.distinctSolvedCount || 0}
      />

      {/* KPI Summary Row */}
      <div className="grid grid-4">
        <div className="card kpi-card">
          <span className="kpi-label">Today&apos;s Goal <Target size={15} /></span>
          <span className="kpi-value">
            {streak?.todayCount || 0} / {streak?.todayGoalTarget || 10}
          </span>
          <div style={{ height: 6, background: 'var(--surface-alt)', borderRadius: 99, overflow: 'hidden' }}>
            <div
              style={{
                width: `${goalPct}%`,
                height: '100%',
                background: streak?.goalMetToday ? '#facc15' : '#16a34a',
              }}
            />
          </div>
          <span className="kpi-meta">{streak?.goalMetToday ? 'Daily goal completed!' : `${goalPct}% complete`}</span>
        </div>

        <div className="card kpi-card">
          <span className="kpi-label">Longest Streak <Flame size={15} color="#ea580c" /></span>
          <span className="kpi-value">{streak?.longestStreak || 0} days</span>
          <span className="kpi-meta">Current: {streak?.currentStreak || 0} days</span>
        </div>

        <div className="card kpi-card">
          <span className="kpi-label">Overall Accuracy <CheckCircle2 size={15} color="#16a34a" /></span>
          <span className="kpi-value">{ov.overallAccuracy || 0}%</span>
          <span className="kpi-meta">{ov.totalAttempts || 0} total attempts</span>
        </div>

        <div className="card kpi-card">
          <span className="kpi-label">Avg Test Score <Trophy size={15} color="#0f4c81" /></span>
          <span className="kpi-value">{ov.avgTestScore || 0}%</span>
          <span className="kpi-meta">{ov.testsCompleted || 0} tests completed</span>
        </div>
      </div>

      {/* Category Cards Preview */}
      <div>
        <div className="section-heading">
          <span>Aptitude Practice</span>
          <Link to="/practice" className="btn btn-ghost btn-sm">All categories <ArrowRight size={14} /></Link>
        </div>
        <div className="category-grid">
          {categories.Aptitude.map((c) => (
            <PracticeCategoryCard key={c._id} category={c} />
          ))}
        </div>
      </div>

      {/* Weak vs Strong Topics + Upcoming Exams */}
      <div className="grid grid-2">
        <div className="card">
          <h3 className="section-heading">
            <span>Weak &amp; Strong Topics</span>
            <Link to="/analytics" className="btn btn-ghost btn-sm">Analytics <ArrowRight size={14} /></Link>
          </h3>
          {overview?.weakTopics?.length === 0 && overview?.strongTopics?.length === 0 ? (
            <p style={{ color: 'var(--text-subtle)', fontSize: '0.88rem' }}>
              Practice a few topics to reveal your strengths and weak areas.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--hard)', marginBottom: 6, textTransform: 'uppercase' }}>
                  Needs Attention
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {overview?.weakTopics?.length > 0 ? (
                    overview.weakTopics.map((t) => (
                      <span key={t.topicId || t.topicName} className="badge badge-hard">
                        {t.topicName} · {t.accuracy}%
                      </span>
                    ))
                  ) : (
                    <span className="badge badge-easy">No weak topics yet!</span>
                  )}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--easy)', marginBottom: 6, textTransform: 'uppercase' }}>
                  Strong Areas
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {overview?.strongTopics?.length > 0 ? (
                    overview.strongTopics.map((t) => (
                      <span key={t.topicId || t.topicName} className="badge badge-easy">
                        {t.topicName} · {t.accuracy}%
                      </span>
                    ))
                  ) : (
                    <span className="badge badge-neutral">Keep solving to build strengths</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="section-heading">
            <span><CalendarClock size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Upcoming &amp; Live Exams</span>
            <Link to="/exams" className="btn btn-ghost btn-sm">View all <ArrowRight size={14} /></Link>
          </h3>
          {exams.length === 0 ? (
            <p style={{ color: 'var(--text-subtle)', fontSize: '0.88rem' }}>No upcoming examinations right now.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {exams.map((ex) => (
                <div
                  key={ex._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{ex.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                      {ex.duration} min · {ex.questionCount} Qs ·{' '}
                      {new Date(ex.startTime).toLocaleDateString()}
                    </div>
                  </div>
                  <span className={`badge ${ex.windowState === 'live' ? 'badge-easy' : 'badge-medium'}`}>
                    {ex.windowState === 'live' ? 'Live Now' : 'Upcoming'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Results & Company Packs */}
      <div className="grid grid-2">
        <div className="card">
          <h3 className="section-heading">Recent Test Results</h3>
          {!overview?.recentResults?.length ? (
            <p style={{ color: 'var(--text-subtle)', fontSize: '0.88rem' }}>
              No mock test or exam results yet. <Link to="/mock-tests" style={{ color: 'var(--accent)', fontWeight: 600 }}>Take a mock test →</Link>
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Score</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.recentResults.slice(0, 5).map((r) => (
                    <tr key={r._id}>
                      <td>
                        <Link to={`/results/${r._id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                          {r.title}
                        </Link>
                      </td>
                      <td className="mono">{r.percentage}%</td>
                      <td>
                        <span className={`badge ${r.resultStatus === 'Pass' ? 'badge-easy' : 'badge-hard'}`}>
                          {r.resultStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="section-heading">
            <span><Building2 size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Company Prep Packs</span>
            <Link to="/companies" className="btn btn-ghost btn-sm">Explore <ArrowRight size={14} /></Link>
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {companies.map((c) => (
              <Link
                key={c._id}
                to={`/companies?id=${c._id}`}
                className="btn btn-outline btn-sm"
                style={{ borderRadius: 12, padding: '8px 14px' }}
              >
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: c.accentColor || '#0f4c81' }} />
                <span>{c.name}</span>
                <span className="badge badge-neutral">{c.questionCount} Qs</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
