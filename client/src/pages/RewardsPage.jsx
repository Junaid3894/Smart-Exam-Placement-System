import { useEffect, useState } from 'react';
import { Trophy, Coins, Medal, Flame } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function RewardsPage() {
  const { user } = useAuth();
  const [rewards, setRewards] = useState({ points: 0, transactions: [] });
  const [leaderboard, setLeaderboard] = useState([]);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/rewards/me'),
      api.get('/rewards/leaderboard'),
      api.get('/streaks/me'),
    ])
      .then(([rw, lb, st]) => {
        setRewards(rw);
        setLeaderboard(lb.leaderboard || []);
        setStreak(st.streak);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="empty-state">Loading rewards…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Rewards &amp; Leaderboard</h1>
          <p className="page-subtitle">Earn points automatically through daily practice, mock tests, and streak milestones.</p>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card kpi-card">
          <span className="kpi-label">Your Points <Coins size={16} color="#d97706" /></span>
          <span className="kpi-value" style={{ color: '#b45309' }}>{rewards.points}</span>
          <span className="kpi-meta">Server-verified balance</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Current Streak <Flame size={16} color="#ea580c" /></span>
          <span className="kpi-value">{streak?.currentStreak || 0} days</span>
          <span className="kpi-meta">Longest: {streak?.longestStreak || 0} days</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Milestones Unlocked <Medal size={16} color="var(--accent)" /></span>
          <span className="kpi-value">{streak?.milestonesAwarded?.length || 0} / 3</span>
          <span className="kpi-meta">7d (+50) · 30d (+200) · 100d (+750)</span>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card table-wrap">
          <h3 className="section-heading">
            <span><Trophy size={18} color="#d97706" style={{ verticalAlign: 'middle', marginRight: 6 }} />Student Leaderboard</span>
          </h3>
          <table className="data-table">
            <thead>
              <tr><th>Rank</th><th>Student</th><th>Points</th></tr>
            </thead>
            <tbody>
              {leaderboard.map((row) => (
                <tr key={row.id} style={row.id === user?.id ? { background: 'var(--primary-soft)' } : undefined}>
                  <td className="mono" style={{ fontWeight: 700 }}>#{row.rank}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{row.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>{row.college || 'MCA Student'}</div>
                  </td>
                  <td className="mono" style={{ fontWeight: 700, color: '#b45309' }}>{row.points} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card table-wrap">
          <h3 className="section-heading">Reward Transaction History</h3>
          {rewards.transactions.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>Start practicing to earn your first reward points!</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th>Activity</th><th>Points</th><th>Date</th></tr>
              </thead>
              <tbody>
                {rewards.transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td style={{ fontSize: '0.86rem' }}>{tx.description}</td>
                    <td><span className="badge badge-gold">+{tx.points}</span></td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
