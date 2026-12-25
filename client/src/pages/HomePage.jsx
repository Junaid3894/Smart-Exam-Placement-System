import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Flame,
  LineChart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PracticeCategoryCard from '../components/PracticeCategoryCard';
import PracticeDashboardCard from '../components/PracticeDashboardCard';

export default function HomePage() {
  const { user } = useAuth();
  const [sections, setSections] = useState({ Aptitude: [], Technical: [] });
  const [streak, setStreak] = useState(null);
  const [calendar, setCalendar] = useState(null);
  const [doneCount, setDoneCount] = useState(0);

  useEffect(() => {
    api
      .get('/categories/summary')
      .then((res) => setSections(res.sections || { Aptitude: [], Technical: [] }))
      .catch(() => {});

    if (user) {
      Promise.all([
        api.get('/streaks/me'),
        api.get('/streaks/me/calendar'),
        api.get('/practice/progress'),
      ])
        .then(([s, c, p]) => {
          setStreak(s.streak);
          setCalendar(c.calendar);
          setDoneCount(p.progress?.distinctSolvedCount || 0);
        })
        .catch(() => {});
    }
  }, [user]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      {/* Hero Section */}
      <section
        className="card"
        style={{
          background: 'linear-gradient(135deg, #0f2942 0%, #153e63 58%, #0f766e 100%)',
          color: '#fff',
          border: 'none',
          padding: '44px 36px',
          borderRadius: 24,
        }}
      >
        <div style={{ maxWidth: 760 }}>
          <span
            className="badge"
            style={{ background: 'rgba(255,255,255,0.14)', color: '#e2f1f8', marginBottom: 14 }}
          >
            <Sparkles size={13} /> Smart Online Examination &amp; Placement Preparation System
          </span>
          <h1
            style={{
              margin: '0 0 12px',
              fontSize: 'clamp(1.9rem, 3.8vw, 2.85rem)',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1.12,
            }}
          >
            Prepare smarter for campus placements &amp; online exams.
          </h1>
          <p style={{ margin: '0 0 24px', fontSize: '1.03rem', color: 'rgba(241,245,249,0.86)', lineHeight: 1.6 }}>
            Practice Aptitude, Logical Reasoning, Verbal Ability, DSA, DBMS, and AI with real company
            PYQs, timed mock tests, server-timed online examinations, daily streaks, and deep analytics —
            all in one MERN platform.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link
              to={user ? (user.role === 'Student' ? '/dashboard' : user.role === 'Admin' ? '/admin' : '/teacher') : '/register'}
              className="btn btn-lg btn-pill"
              style={{ background: '#facc15', color: '#0f172a' }}
            >
              <span>{user ? 'Open My Dashboard' : 'Start Free Preparation'}</span>
              <ArrowRight size={17} />
            </Link>
            <Link
              to="/practice"
              className="btn btn-lg btn-pill"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
            >
              Explore Question Bank
            </Link>
          </div>
        </div>
      </section>

      {/* Practice Dashboard Card preview (shows live data when signed in, zeroed prompt when logged out — FR-164) */}
      <PracticeDashboardCard
        user={user}
        streak={streak}
        calendar={calendar}
        totalQuestionsDone={doneCount}
      />

      {/* Practice Category Cards (SRS p. 7) */}
      {(sections.Aptitude?.length > 0 || sections.Technical?.length > 0) && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {sections.Aptitude?.length > 0 && (
            <div>
              <div className="section-heading">
                <span>Aptitude</span>
                <Link to="/practice" className="btn btn-ghost btn-sm">
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              <div className="category-grid">
                {sections.Aptitude.map((cat) => (
                  <PracticeCategoryCard key={cat._id} category={cat} />
                ))}
              </div>
            </div>
          )}

          {sections.Technical?.length > 0 && (
            <div>
              <div className="section-heading">
                <span>Technical</span>
              </div>
              <div className="category-grid">
                {sections.Technical.map((cat) => (
                  <PracticeCategoryCard key={cat._id} category={cat} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Platform Highlights */}
      <section>
        <h2 className="section-heading">Everything in one unified platform</h2>
        <div className="grid grid-4">
          {[
            {
              icon: Building2,
              title: 'Company-wise Packs',
              desc: 'Dedicated prep tracks & PYQs for TCS, Infosys, Wipro, Cognizant, Accenture, Capgemini, and Tech Mahindra.',
            },
            {
              icon: ShieldCheck,
              title: 'Server-Timed Exams',
              desc: 'Periodic autosave, refresh recovery, anti-duplicate submission, protected answer keys & snapshot evaluation.',
            },
            {
              icon: LineChart,
              title: 'Performance Analytics',
              desc: 'Track overall & topic-wise accuracy, weak areas, mock comparisons, and rule-based study recommendations.',
            },
            {
              icon: Flame,
              title: 'Daily Streaks & Rewards',
              desc: 'IST midnight-to-midnight daily goal engine with 7/30/100-day milestones, activity heatmap, and leaderboards.',
            },
          ].map((f) => (
            <div key={f.title} className="card card-hover">
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'var(--primary-soft)',
                  color: 'var(--primary)',
                  display: 'grid',
                  placeItems: 'center',
                  marginBottom: 12,
                }}
              >
                <f.icon size={20} />
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1rem' }}>{f.title}</h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-subtle)' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Demo Credentials Banner */}
      <section className="card" style={{ background: '#f8fafc', borderStyle: 'dashed' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ClipboardCheck size={22} color="var(--accent)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Ready for live academic demo</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
                Use seeded accounts for Student, Teacher, or Admin roles right on the Sign-In page.
              </div>
            </div>
          </div>
          <Link to="/login" className="btn btn-primary btn-sm">
            Try Demo Accounts <ArrowRight size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
}
