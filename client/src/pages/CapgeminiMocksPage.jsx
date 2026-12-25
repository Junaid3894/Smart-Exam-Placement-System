import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';
import CapgeminiMockCards from '../components/CapgeminiMockCards';

export default function CapgeminiMocksPage() {
  const { showToast } = useToast();
  const [mocks, setMocks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/capgemini/mocks')
      .then((res) => setMocks(res.mocks || []))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <div className="empty-state">Loading Capgemini Mock Exams…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Capgemini Exceller-Style Mock Exams</h1>
          <p className="page-subtitle">
            Six full-length sequential assessments (174 min · 107 items · 185 marks each) with zero repeated questions across Mocks 1–6.
          </p>
        </div>
        <Link to="/mock-tests" className="btn btn-outline btn-sm">
          ← All Mock Tests
        </Link>
      </div>

      <div className="alert alert-info">
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Note:</strong> These are Capgemini Exceller-style practice exams (not official Capgemini papers). Sections 1 → 6 run in strict full-screen order with individual server timers; completed sections cannot be reopened.
        </span>
      </div>

      <div className="card table-wrap">
        <h3 className="section-heading">Standard 6-Section Structure (174 min · 107 items · 185 marks)</h3>
        <table className="data-table">
          <thead>
            <tr><th>#</th><th>Section</th><th>Items &amp; Timer</th><th>Marks</th><th>Scoring Rule</th></tr>
          </thead>
          <tbody>
            <tr><td className="mono">1</td><td><strong>English Communication</strong></td><td>25 MCQs · 25 min</td><td className="mono">25</td><td>Auto MCQ · No negative marking</td></tr>
            <tr><td className="mono">2</td><td><strong>Technical MCQs &amp; Pseudocode</strong></td><td>40 MCQs · 40 min</td><td className="mono">40</td><td>Auto MCQ · No negative marking</td></tr>
            <tr><td className="mono">3</td><td><strong>Debugging</strong></td><td>6 code fixes · 20 min</td><td className="mono">30</td><td>Isolated sandbox + hidden test cases</td></tr>
            <tr><td className="mono">4</td><td><strong>Coding</strong></td><td>2 problems · 45 min</td><td className="mono">50</td><td>Isolated sandbox + hidden test cases</td></tr>
            <tr><td className="mono">5</td><td><strong>Cognitive Games</strong></td><td>4 games · 24 min</td><td className="mono">40</td><td>Correctness + time taken</td></tr>
            <tr><td className="mono">6</td><td><strong>Behavioural</strong></td><td>30 scenarios · 20 min</td><td className="mono">—</td><td>Trait profile only (unscored)</td></tr>
          </tbody>
        </table>
      </div>

      <CapgeminiMockCards mocks={mocks} />
    </div>
  );
}
