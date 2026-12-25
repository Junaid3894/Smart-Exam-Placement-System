import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, History, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PracticeCategoryCard from '../components/PracticeCategoryCard';

export default function PracticePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('categories');
  const [sections, setSections] = useState({ Aptitude: [], Technical: [] });
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/categories/summary')
      .then((res) => setSections(res.sections || { Aptitude: [], Technical: [] }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    if (tab === 'bookmarks') {
      api.get('/questions/bookmarks').then((res) => setBookmarks(res.bookmarks || []));
    } else if (tab === 'history') {
      api.get('/practice/history?limit=40').then((res) => setHistory(res.attempts || []));
    }
  }, [tab, user]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Practice Question Bank</h1>
          <p className="page-subtitle">
            Topic-wise MCQs grouped by Aptitude &amp; Technical with Easy, Medium, and Hard progress rings.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/practice/session?isPYQ=true" className="btn btn-outline btn-sm">
            <Sparkles size={15} /> Previous-Year Questions (PYQs)
          </Link>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>
          Categories
        </button>
        {user && (
          <>
            <button className={`tab-btn ${tab === 'bookmarks' ? 'active' : ''}`} onClick={() => setTab('bookmarks')}>
              <Bookmark size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} /> Bookmarks
            </button>
            <button className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
              <History size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} /> Practice History
            </button>
          </>
        )}
      </div>

      {tab === 'categories' && (
        loading ? (
          <div className="empty-state">Loading categories…</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            <div>
              <h2 className="section-heading">Aptitude</h2>
              <div className="category-grid">
                {sections.Aptitude.map((cat) => (
                  <PracticeCategoryCard key={cat._id} category={cat} />
                ))}
              </div>
            </div>
            <div>
              <h2 className="section-heading">Technical</h2>
              <div className="category-grid">
                {sections.Technical.map((cat) => (
                  <PracticeCategoryCard key={cat._id} category={cat} />
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {tab === 'bookmarks' && (
        bookmarks.length === 0 ? (
          <div className="card empty-state">No bookmarked questions yet. Save tough MCQs during practice to revise them here!</div>
        ) : (
          <div className="grid" style={{ gap: 12 }}>
            {bookmarks.map((b) => (
              <div key={b._id} className="card">
                <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span className={`badge badge-${b.question.difficulty.toLowerCase()}`}>{b.question.difficulty}</span>
                  <span className="badge badge-neutral">{b.question.categoryId?.name}</span>
                  <span className="badge badge-primary">{b.question.topicId?.name}</span>
                  {b.question.companyId && <span className="badge badge-accent">{b.question.companyId.name}</span>}
                </div>
                <p style={{ margin: '0 0 10px', fontWeight: 600 }}>{b.question.questionText}</p>
                <Link
                  to={`/practice/session?categoryId=${b.question.categoryId?._id || ''}&topicId=${b.question.topicId?._id || ''}`}
                  className="btn btn-outline btn-sm"
                >
                  Practice this topic →
                </Link>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'history' && (
        history.length === 0 ? (
          <div className="card empty-state">You haven&apos;t attempted any practice questions yet.</div>
        ) : (
          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th>Your Answer</th>
                  <th>Result</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr key={a._id}>
                    <td style={{ maxWidth: 360 }}>{a.questionId?.questionText || 'Deleted question'}</td>
                    <td>{a.topicId?.name || '—'}</td>
                    <td>
                      <span className={`badge badge-${(a.difficulty || 'easy').toLowerCase()}`}>{a.difficulty}</span>
                    </td>
                    <td className="mono">{a.selectedAnswer}</td>
                    <td>
                      <span className={`badge ${a.isCorrect ? 'badge-easy' : 'badge-hard'}`}>
                        {a.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
                      {new Date(a.attemptedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
