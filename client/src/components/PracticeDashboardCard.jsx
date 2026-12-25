import { CalendarCheck2, Layers, Flame, User as UserIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * Generates an empty calendar grid for guests (FR-164).
 */
function buildEmptyYearDays(year) {
  const days = [];
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  for (let ms = start; ms < end; ms += 86400000) {
    const dt = new Date(ms);
    days.push({
      date: `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`,
      count: 0,
      status: 'none',
      isToday: false,
    });
  }
  return days;
}

/**
 * Practice Dashboard Card matching SRS v1.3 p. 11 (FR-159 – FR-165).
 * Shows avatar, active days, total questions done, day streak, Sun-Sat weekly chart,
 * and full-year activity heatmap (green = practiced, yellow = daily goal met).
 */
export default function PracticeDashboardCard({ user, streak, calendar, totalQuestionsDone = 0 }) {
  const year = calendar?.year || new Date().getFullYear();
  const days = calendar?.days?.length ? calendar.days : buildEmptyYearDays(year);

  // Align Jan 1 to its day-of-week row (Sunday = 0)
  const firstDow = new Date(`${year}-01-01T00:00:00Z`).getUTCDay();
  const paddedCells = [...Array(firstDow).fill(null), ...days];

  const activeDays = user ? streak?.activeDaysTotal || calendar?.totalActiveDays || 0 : 0;
  const currentStreak = user ? streak?.currentStreak || 0 : 0;
  const questionsDone = user ? totalQuestionsDone : 0;
  const weeklyActiveDays = user ? streak?.weeklyActiveDays || 0 : 0;
  const weekly = user && streak?.weekly?.length
    ? streak.weekly
    : DAY_LABELS.map((label, idx) => ({
        date: `guest-${idx}`,
        label,
        count: 0,
        qualified: false,
        active: false,
        isToday: false,
        goalTarget: 10,
      }));

  const maxWeekly = Math.max(10, ...weekly.map((w) => Math.max(w.count, w.goalTarget || 10)));

  return (
    <section className="streak-banner" aria-label="Your practice streak dashboard">
      <div className="streak-banner-top">
        <div className="streak-identity">
          <div className="streak-avatar">
            {user?.profile?.avatarUrl ? (
              <img src={user.profile.avatarUrl} alt={user.name} />
            ) : user ? (
              <span>{user.name.slice(0, 1).toUpperCase()}</span>
            ) : (
              <UserIcon size={24} />
            )}
          </div>
          <div>
            <h2 className="streak-heading">Your practice</h2>
            <p className="streak-sub">
              {user ? (
                <>Keep it going, {user.name.split(' ')[0]}.</>
              ) : (
                <>
                  <Link to="/login" style={{ color: '#facc15', fontWeight: 700, textDecoration: 'underline' }}>
                    Sign in
                  </Link>{' '}
                  to track your daily streak and activity calendar.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="streak-stats">
          <div className="streak-stat">
            <span className="streak-stat-icon">
              <CalendarCheck2 size={18} color="#22c55e" />
            </span>
            <div>
              <div className="streak-stat-val">{activeDays}</div>
              <div className="streak-stat-label">Active days</div>
            </div>
          </div>

          <div className="streak-stat">
            <span className="streak-stat-icon">
              <Layers size={18} color="#4ade80" />
            </span>
            <div>
              <div className="streak-stat-val">{questionsDone}</div>
              <div className="streak-stat-label">Questions done</div>
            </div>
          </div>

          <div className="streak-stat">
            <span className="streak-stat-icon">
              <Flame size={18} color="#fb923c" />
            </span>
            <div>
              <div className="streak-stat-val">{currentStreak}</div>
              <div className="streak-stat-label">Day streak</div>
            </div>
          </div>
        </div>

        <div className="streak-weekly-box">
          <div className="streak-weekly-title">This week</div>
          <div className="streak-weekly-sub">{weeklyActiveDays} / 7 days</div>
          <div className="streak-bars">
            {weekly.map((day) => {
              const pct = day.count > 0 ? Math.max(16, Math.min(100, Math.round((day.count / maxWeekly) * 100))) : 0;
              const fillColor = day.qualified ? '#facc15' : '#22c55e';
              return (
                <div key={day.date} className="streak-bar-col" title={`${day.date}: ${day.count} question(s)`}>
                  <div className={`streak-bar-track ${day.isToday ? 'today' : ''}`}>
                    {pct > 0 && (
                      <div
                        className="streak-bar-fill"
                        style={{ height: `${pct}%`, background: fillColor }}
                      />
                    )}
                  </div>
                  <span className={`streak-bar-label ${day.isToday ? 'today' : ''}`}>{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="heatmap-wrap">
        <div className="heatmap-months">
          {MONTHS.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
        <div className="heatmap-grid" role="img" aria-label={`Activity calendar for ${year}`}>
          {paddedCells.map((cell, idx) =>
            cell ? (
              <div
                key={cell.date}
                className={`heatmap-cell ${cell.status} ${cell.isToday ? 'today' : ''}`}
                title={`${cell.date}: ${cell.count} question${cell.count === 1 ? '' : 's'}${
                  cell.status === 'goal_met' ? ' (Daily goal completed!)' : ''
                }`}
              />
            ) : (
              <div key={`pad-${idx}`} style={{ width: 11, height: 11 }} />
            )
          )}
        </div>
      </div>

      <div className="heatmap-legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ background: 'rgba(255,255,255,0.12)' }} /> No practice
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#22c55e' }} /> Questions practiced
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#facc15' }} /> Daily goal done
        </span>
      </div>
    </section>
  );
}
