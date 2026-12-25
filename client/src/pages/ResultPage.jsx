import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Printer, Download, ArrowLeft, CheckCircle2, XCircle, MinusCircle, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function ResultPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [result, setResult] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'correct' | 'wrong' | 'skipped'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/results/${id}`)
      .then((res) => setResult(res.result))
      .catch((err) => {
        setError(err.message);
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  }, [id, showToast]);

  if (loading) return <div className="empty-state">Loading result report…</div>;
  if (error) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '48px auto', textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>Result Unavailable</h2>
        <p style={{ color: 'var(--text-subtle)' }}>{error}</p>
        <Link to="/dashboard" className="btn btn-primary btn-sm">Back to Dashboard</Link>
      </div>
    );
  }

  const downloadCsv = () => {
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['#', 'Section', 'Topic', 'Question', 'Your Answer', 'Correct Answer', 'Marks Awarded', 'Max Marks'];
    const rows = (result.questionReview || []).map((q, idx) => [
      idx + 1,
      q.sectionName,
      q.topicName,
      q.questionText,
      q.selectedAnswer ?? 'Unattempted',
      q.correctAnswer,
      q.marksAwarded,
      q.maxMarks,
    ]);
    const summaryRows = [
      [],
      ['Student', result.studentId?.name],
      ['Assessment', result.title],
      ['Score', `${result.obtainedMarks}/${result.totalMarks} (${result.percentage}%)`],
      ['Status', result.resultStatus],
    ];
    const csv = [header, ...rows, ...summaryRows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(result.title || 'result').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header no-print" style={{ marginBottom: 0 }}>
        <Link to={result.kind === 'exam' ? '/exams' : '/mock-tests'} className="btn btn-outline btn-sm">
          <ArrowLeft size={14} /> Back
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={downloadCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Download / Print PDF Report
          </button>
        </div>
      </div>

      {/* Report Header */}
      <div className="card" style={{ borderTop: `5px solid ${result.resultStatus === 'Pass' ? 'var(--easy)' : 'var(--hard)'}` }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <span className="badge badge-primary">{result.kind === 'exam' ? 'Examination Report' : 'Mock Test Report'}</span>
              <span className={`badge ${result.resultStatus === 'Pass' ? 'badge-easy' : 'badge-hard'}`}>
                {result.resultStatus}
              </span>
            </div>
            <h1 style={{ margin: '0 0 6px', fontSize: '1.6rem', color: 'var(--primary)' }}>{result.title}</h1>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-subtle)' }}>
              Student: <strong>{result.studentId?.name}</strong> ({result.studentId?.email}) ·{' '}
              Evaluated on {new Date(result.createdAt).toLocaleString()}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '2.4rem', fontWeight: 800, color: result.resultStatus === 'Pass' ? 'var(--easy)' : 'var(--hard)', lineHeight: 1 }}>
              {result.percentage}%
            </div>
            <div className="mono" style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {result.obtainedMarks} / {result.totalMarks} marks (Pass: {result.passingMarks})
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown KPIs */}
      <div className="grid grid-4">
        <div className="card kpi-card">
          <span className="kpi-label">Correct <CheckCircle2 size={15} color="var(--easy)" /></span>
          <span className="kpi-value" style={{ color: 'var(--easy)' }}>{result.correctCount}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Incorrect <XCircle size={15} color="var(--hard)" /></span>
          <span className="kpi-value" style={{ color: 'var(--hard)' }}>{result.incorrectCount}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Unattempted <MinusCircle size={15} /></span>
          <span className="kpi-value">{result.unattemptedCount}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Time Spent <Clock size={15} /></span>
          <span className="kpi-value">{Math.floor((result.timeSpentSeconds || 0) / 60)}m {(result.timeSpentSeconds || 0) % 60}s</span>
        </div>
      </div>

      {/* Section & Topic Analysis */}
      <div className="grid grid-2">
        <div className="card table-wrap">
          <h3 className="section-heading">Section-wise Performance</h3>
          <table className="data-table">
            <thead>
              <tr><th>Section</th><th>Correct</th><th>Marks</th></tr>
            </thead>
            <tbody>
              {(result.sectionAnalysis || []).map((s) => (
                <tr key={s.sectionName}>
                  <td style={{ fontWeight: 600 }}>{s.sectionName}</td>
                  <td>{s.correct} / {s.total}</td>
                  <td className="mono">{s.obtainedMarks} / {s.maxMarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card table-wrap">
          <h3 className="section-heading">Topic-wise Accuracy</h3>
          <table className="data-table">
            <thead>
              <tr><th>Topic</th><th>Correct</th><th>Accuracy</th></tr>
            </thead>
            <tbody>
              {(result.topicAnalysis || []).map((t) => (
                <tr key={t.topicName}>
                  <td style={{ fontWeight: 600 }}>{t.topicName}</td>
                  <td>{t.correct} / {t.total}</td>
                  <td>
                    <span className={`badge ${t.accuracy >= 70 ? 'badge-easy' : t.accuracy >= 45 ? 'badge-medium' : 'badge-hard'}`}>
                      {t.accuracy}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Answer Review with Filter Tabs (FR-RES-02, FR-RES-03, FR-RES-04, FR-RES-05) */}
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <h3 className="section-heading" style={{ margin: 0 }}>Detailed Question Review</h3>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {[
              { id: 'all', label: `All (${(result.questionReview || []).length})` },
              { id: 'correct', label: `Correct (${result.correctCount})` },
              { id: 'wrong', label: `Wrong (${result.incorrectCount})` },
              { id: 'skipped', label: `Skipped (${result.unattemptedCount})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tab-btn ${filterTab === t.id ? 'active' : ''}`}
                onClick={() => setFilterTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {(result.questionReview || [])
            .map((q, originalIdx) => ({ q, originalIdx }))
            .filter(({ q }) => {
              const isSkipped = q.selectedAnswer === null || q.selectedAnswer === undefined || q.selectedAnswer === '';
              if (filterTab === 'correct') return !isSkipped && q.isCorrect;
              if (filterTab === 'wrong') return !isSkipped && !q.isCorrect;
              if (filterTab === 'skipped') return isSkipped;
              return true;
            })
            .map(({ q, originalIdx }) => {
              const isSkipped = q.selectedAnswer === null || q.selectedAnswer === undefined || q.selectedAnswer === '';
              const statusLabel = isSkipped ? 'Skipped' : q.isCorrect ? 'Correct' : 'Wrong';
              const statusBadge = isSkipped ? 'badge-neutral' : q.isCorrect ? 'badge-easy' : 'badge-hard';

              return (
                <div
                  key={`${q.questionId}-${originalIdx}`}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    padding: 16,
                    borderLeft: `4px solid ${
                      isSkipped ? '#94a3b8' : q.isCorrect ? 'var(--easy)' : 'var(--hard)'
                    }`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className="badge badge-neutral">Q{originalIdx + 1}</span>
                      <span className={`badge ${statusBadge}`}>{statusLabel}</span>
                      {q.topicName && <span className="badge badge-primary">{q.topicName}</span>}
                    </div>
                    <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      {q.marksAwarded > 0 ? `+${q.marksAwarded}` : q.marksAwarded} / {q.maxMarks} mark(s)
                    </span>
                  </div>
                  <p style={{ margin: '0 0 10px', fontWeight: 600 }}>{q.questionText}</p>

                  {Array.isArray(q.options) && q.options.length > 0 ? (
                    <div className="grid grid-2" style={{ gap: 8, marginBottom: 10 }}>
                      {q.options.map((opt) => {
                        const isCorrectOpt = String(opt.id).toUpperCase() === String(q.correctAnswer).toUpperCase();
                        const isChosenWrong =
                          !isSkipped &&
                          String(opt.id).toUpperCase() === String(q.selectedAnswer).toUpperCase() &&
                          !isCorrectOpt;
                        return (
                          <div
                            key={opt.id}
                            style={{
                              padding: '8px 12px',
                              borderRadius: 10,
                              border: `1px solid ${isCorrectOpt ? '#16a34a' : isChosenWrong ? '#dc2626' : 'var(--border)'}`,
                              background: isCorrectOpt ? '#dcfce7' : isChosenWrong ? '#fee2e2' : '#fff',
                              color: isCorrectOpt ? '#14532d' : isChosenWrong ? '#7f1d1d' : 'var(--text)',
                              fontSize: '0.86rem',
                              fontWeight: isCorrectOpt || isChosenWrong ? 700 : 400,
                            }}
                          >
                            <strong>{opt.id})</strong> {opt.text}
                            {isCorrectOpt && <span style={{ marginLeft: 6, fontSize: '0.75rem' }}>(Correct)</span>}
                            {isChosenWrong && <span style={{ marginLeft: 6, fontSize: '0.75rem' }}>(Your answer)</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 8 }}>
                      <span>Your answer: <strong>{q.selectedAnswer || 'Unattempted'}</strong></span>
                      <span style={{ color: 'var(--easy)' }}>Correct answer: <strong>{q.correctAnswer}</strong></span>
                    </div>
                  )}

                  <div style={{ fontSize: '0.83rem', color: 'var(--text-subtle)', background: 'var(--surface-alt)', padding: '8px 10px', borderRadius: 8 }}>
                    <strong>Explanation:</strong>{' '}
                    {q.explanation ? q.explanation : 'No explanation provided by the teacher.'}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
