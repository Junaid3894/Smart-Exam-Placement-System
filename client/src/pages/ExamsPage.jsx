import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarClock, Clock, Play, ShieldCheck, CheckCircle2, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { enterFullscreen } from '../utils/fullscreen';

export default function ExamsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/exams')
      .then((res) => setExams(res.exams || []))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <div className="empty-state">Loading examinations…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Online Examinations</h1>
          <p className="page-subtitle">
            Scheduled institutional examinations with server-enforced timing, autosave &amp; immutable snapshots.
          </p>
        </div>
        {['Admin', 'Teacher'].includes(user?.role) && (
          <Link to="/teacher" className="btn btn-primary btn-sm">
            Manage in Teacher Studio
          </Link>
        )}
      </div>

      {exams.length === 0 ? (
        <div className="card empty-state">No examinations scheduled at this time.</div>
      ) : (
        <div className="grid grid-2">
          {exams.map((ex) => {
            const myAttempt = ex.myAttempt;
            const canResume = myAttempt?.status === 'InProgress';
            const completed = myAttempt && myAttempt.status !== 'InProgress';

            return (
              <div key={ex._id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                    <span
                      className={`badge ${
                        ex.windowState === 'live'
                          ? 'badge-easy'
                          : ex.windowState === 'upcoming'
                            ? 'badge-medium'
                            : 'badge-neutral'
                      }`}
                    >
                      {ex.windowState === 'live' ? 'Live Window' : ex.windowState === 'upcoming' ? 'Upcoming' : 'Ended'}
                    </span>
                    <span className="badge badge-primary">{ex.resultVisibility}</span>
                    {ex.negativeMarking && (
                      <span className="badge badge-hard">-{ex.negativeMarksPerQuestion} Neg</span>
                    )}
                    {ex.status !== 'Published' && (
                      <span className="badge badge-neutral">{ex.status}</span>
                    )}
                  </div>

                  <h3 style={{ margin: '4px 0 6px', fontSize: '1.14rem' }}>{ex.title}</h3>
                  <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: 'var(--text-subtle)' }}>
                    {ex.description}
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} /> {ex.duration} min · {ex.questionCount} questions · {ex.totalMarks} marks (Pass: {ex.passingMarks})
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <CalendarClock size={14} />
                      {new Date(ex.startTime).toLocaleString()} → {new Date(ex.endTime).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div>
                  {user?.role === 'Student' ? (
                    canResume ? (
                      <button className="btn btn-accent btn-block" onClick={() => navigate(`/attempt/exam/${myAttempt._id}`)}>
                        <RotateCcw size={15} /> Resume Active Exam
                      </button>
                    ) : completed ? (
                      myAttempt.result?.isPublished ? (
                        <Link to={`/results/${myAttempt.result._id}`} className="btn btn-outline btn-block">
                          <CheckCircle2 size={15} color="var(--easy)" /> View Result ({myAttempt.result.percentage}%)
                        </Link>
                      ) : (
                        <button className="btn btn-outline btn-block" disabled>
                          Submitted — Pending Teacher Approval
                        </button>
                      )
                    ) : ex.windowState === 'live' ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-block"
                        onClick={() => {
                          // FR-FS-01, FR-FS-02: call synchronously inside click handler before navigation
                          enterFullscreen();
                          navigate(`/exams/${ex._id}/instructions`);
                        }}
                      >
                        <Play size={15} /> Start Exam
                      </button>
                    ) : (
                      <button className="btn btn-outline btn-block" disabled>
                        {ex.windowState === 'upcoming' ? 'Not Open Yet' : 'Window Closed'}
                      </button>
                    )
                  ) : (
                    <Link to="/teacher" className="btn btn-outline btn-block">
                      <ShieldCheck size={15} /> View &amp; Manage Results
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
