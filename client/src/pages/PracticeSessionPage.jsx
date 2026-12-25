import { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Flag,
  CheckCircle2,
  XCircle,
  Flame,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function PracticeSessionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const categoryId = searchParams.get('categoryId') || '';
  const topicId = searchParams.get('topicId') || '';
  const companyId = searchParams.get('companyId') || '';
  const difficulty = searchParams.get('difficulty') || '';
  const isPYQ = searchParams.get('isPYQ') || '';

  const [questions, setQuestions] = useState([]);
  const [topics, setTopics] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [streakInfo, setStreakInfo] = useState(null);

  const [reportModal, setReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const startedAtRef = useRef(Date.now());

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryId) params.set('categoryId', categoryId);
      if (topicId) params.set('topicId', topicId);
      if (companyId) params.set('companyId', companyId);
      if (difficulty) params.set('difficulty', difficulty);
      if (isPYQ === 'true') params.set('isPYQ', 'true');

      const [qRes, tRes, cRes] = await Promise.all([
        api.get(`/practice/questions?${params.toString()}`),
        api.get(`/topics${categoryId ? `?categoryId=${categoryId}` : ''}`),
        api.get('/companies'),
      ]);
      setQuestions(qRes.questions || []);
      setTopics(tRes.topics || []);
      setCompanies(cRes.companies || []);
      setIdx(0);
      setSelected('');
      setFeedback(null);
      startedAtRef.current = Date.now();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [categoryId, topicId, companyId, difficulty, isPYQ, showToast]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const currentQ = questions[idx];

  const updateFilter = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    setSearchParams(next);
  };

  const handleSubmit = async () => {
    if (!currentQ || !selected) return;
    setSubmitting(true);
    try {
      const timeSpent = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const res = await api.post('/practice/attempt', {
        questionId: currentQ._id,
        selectedAnswer: selected,
        timeSpent,
      });
      setFeedback(res.attempt);
      setStreakInfo(res.streak);
      setQuestions((prev) =>
        prev.map((q) =>
          q._id === currentQ._id
            ? { ...q, attempted: true, solved: q.solved || res.attempt.isCorrect }
            : q
        )
      );
      if (res.streak?.unlockedMilestones?.length > 0) {
        showToast(`Milestone unlocked: ${res.streak.unlockedMilestones.join(', ')} day streak!`, 'success');
      } else if (res.streak?.streakUpdated) {
        showToast(`Daily goal completed! Streak is now ${res.streak.currentStreak} days.`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookmark = async () => {
    if (!currentQ) return;
    try {
      const res = await api.post(`/questions/${currentQ._id}/bookmark`);
      setQuestions((prev) =>
        prev.map((q) => (q._id === currentQ._id ? { ...q, isBookmarked: res.bookmarked } : q))
      );
      showToast(res.bookmarked ? 'Question bookmarked' : 'Bookmark removed', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/questions/${currentQ._id}/report`, { reason: reportReason });
      showToast('Thank you! Question reported for review.', 'success');
      setReportModal(false);
      setReportReason('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const goTo = (nextIdx) => {
    setIdx(nextIdx);
    setSelected('');
    setFeedback(null);
    startedAtRef.current = Date.now();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link to="/practice" className="btn btn-outline btn-sm">
          <ArrowLeft size={15} /> Back to Categories
        </Link>
        {streakInfo && (
          <div className="badge badge-gold" style={{ padding: '6px 12px', fontSize: '0.82rem' }}>
            <Flame size={14} /> Today: {streakInfo.todayCount}/{streakInfo.dailyGoal} · Streak: {streakInfo.currentStreak}d
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <div className="card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <select
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={difficulty}
          onChange={(e) => updateFilter('difficulty', e.target.value)}
        >
          <option value="">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

        <select
          className="form-select"
          style={{ width: 'auto', minWidth: 180 }}
          value={topicId}
          onChange={(e) => updateFilter('topicId', e.target.value)}
        >
          <option value="">All Topics</option>
          {topics.map((t) => (
            <option key={t._id} value={t._id}>{t.name}</option>
          ))}
        </select>

        <select
          className="form-select"
          style={{ width: 'auto', minWidth: 160 }}
          value={companyId}
          onChange={(e) => updateFilter('companyId', e.target.value)}
        >
          <option value="">All Companies</option>
          {companies.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={isPYQ === 'true'}
            onChange={(e) => updateFilter('isPYQ', e.target.checked ? 'true' : '')}
          />
          PYQs only
        </label>

        <span style={{ marginLeft: 'auto', fontSize: '0.83rem', color: 'var(--text-subtle)' }}>
          {questions.length} question{questions.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="card empty-state">Loading questions…</div>
      ) : questions.length === 0 ? (
        <div className="card empty-state">
          No questions match the selected filters. Try clearing one of the filters above.
        </div>
      ) : (
        <div className="exam-layout">
          <div className="card" style={{ padding: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="badge badge-neutral mono">Q {idx + 1} / {questions.length}</span>
                <span className={`badge badge-${currentQ.difficulty.toLowerCase()}`}>{currentQ.difficulty}</span>
                <span className="badge badge-primary">{currentQ.topicId?.name}</span>
                {currentQ.companyId && (
                  <span className="badge badge-accent">
                    {currentQ.companyId.name}{currentQ.year ? ` · ${currentQ.year}` : ''}
                  </span>
                )}
                {currentQ.solved && <span className="badge badge-easy">Solved</span>}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={handleBookmark}
                  className="btn btn-outline btn-sm"
                  title="Bookmark question"
                >
                  <Bookmark size={14} fill={currentQ.isBookmarked ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => setReportModal(true)}
                  className="btn btn-outline btn-sm"
                  title="Report incorrect question"
                >
                  <Flag size={14} />
                </button>
              </div>
            </div>

            <h2 style={{ margin: '0 0 20px', fontSize: '1.14rem', lineHeight: 1.55, color: 'var(--text)' }}>
              {currentQ.questionText}
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
              {currentQ.options.map((opt) => {
                let stateClass = '';
                if (feedback) {
                  if (opt.id === feedback.correctAnswer) stateClass = 'correct';
                  else if (opt.id === feedback.selectedAnswer && !feedback.isCorrect) stateClass = 'incorrect';
                } else if (selected === opt.id) {
                  stateClass = 'selected';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    className={`option-btn ${stateClass}`}
                    onClick={() => setSelected(opt.id)}
                  >
                    <span className="option-key">{opt.id}</span>
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`alert ${feedback.isCorrect ? 'alert-success' : 'alert-danger'}`}
                style={{ flexDirection: 'column', gap: 6, marginBottom: 18 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  {feedback.isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                  <span>
                    {feedback.isCorrect
                      ? 'Correct answer!'
                      : `Incorrect. The correct answer is Option ${feedback.correctAnswer}.`}
                  </span>
                </div>
                {feedback.explanation && (
                  <div style={{ display: 'flex', gap: 8, fontSize: '0.88rem', lineHeight: 1.55 }}>
                    <Lightbulb size={16} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{feedback.explanation}</span>
                  </div>
                )}
                {currentQ.source && (
                  <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>Source: {currentQ.source}</div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={idx === 0}
                onClick={() => goTo(idx - 1)}
              >
                <ChevronLeft size={16} /> Previous
              </button>

              {!feedback ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!selected || submitting}
                  onClick={handleSubmit}
                >
                  {submitting ? 'Checking…' : 'Check Answer'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={idx === questions.length - 1}
                  onClick={() => goTo(idx + 1)}
                >
                  Next Question <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator */}
          <aside className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: '0.95rem' }}>Questions</h3>
            <div className="palette-grid">
              {questions.map((q, i) => (
                <button
                  key={q._id}
                  type="button"
                  className={`palette-btn ${q.solved ? 'answered' : q.attempted ? 'review' : ''} ${
                    i === idx ? 'current' : ''
                  }`}
                  onClick={() => goTo(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 14, fontSize: '0.76rem', color: 'var(--text-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Green = Solved · Amber = Attempted</span>
            </div>
          </aside>
        </div>
      )}

      {reportModal && (
        <div className="modal-backdrop" onClick={() => setReportModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Report Incorrect Question</h3>
            <form onSubmit={handleReport}>
              <div className="form-group">
                <label className="form-label">Describe the issue</label>
                <textarea
                  className="form-textarea"
                  required
                  minLength={5}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g., Option B has a typo or the answer key seems incorrect."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setReportModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">Submit Report</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
