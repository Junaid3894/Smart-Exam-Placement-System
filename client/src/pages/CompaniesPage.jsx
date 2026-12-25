import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Lock, ArrowRight, ExternalLink, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function CompaniesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [companies, setCompanies] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const activeId = searchParams.get('id');

  useEffect(() => {
    api
      .get('/companies')
      .then((res) => {
        const list = res.companies || [];
        setCompanies(list);
        if (!activeId && list.length > 0) {
          setSearchParams({ id: list[0]._id }, { replace: true });
        }
      })
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeId) return;
    api
      .get(`/companies/${activeId}/packs`)
      .then((res) => setSelected(res))
      .catch((err) => showToast(err.message, 'error'));
  }, [activeId, showToast]);

  const startMock = async (mockTestId) => {
    if (!user) return navigate('/login');
    try {
      const res = await api.post(`/mock-tests/${mockTestId}/start`);
      navigate(`/attempt/mock/${res.attempt._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="empty-state">Loading company packs…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Company-wise Preparation</h1>
          <p className="page-subtitle">
            Curated preparation packs, hiring patterns, PYQs &amp; mock tests for top campus recruiters.
          </p>
        </div>
      </div>

      {/* Company selector pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {companies.map((c) => {
          const isActive = c._id === activeId;
          return (
            <button
              key={c._id}
              type="button"
              onClick={() => setSearchParams({ id: c._id })}
              className={`btn ${isActive ? 'btn-primary' : 'btn-outline'}`}
              style={{ borderRadius: 12 }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: isActive ? '#facc15' : c.accentColor || '#0f4c81',
                }}
              />
              <span>{c.name}</span>
              <span className="badge" style={{ background: isActive ? 'rgba(255,255,255,0.2)' : 'var(--surface-alt)', color: isActive ? '#fff' : 'var(--text-muted)' }}>
                {c.questionCount}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ borderLeft: `5px solid ${selected.company.accentColor || '#0f4c81'}` }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ maxWidth: 680 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <Building2 size={22} color={selected.company.accentColor || '#0f4c81'} />
                  <h2 style={{ margin: 0, fontSize: '1.45rem' }}>{selected.company.name} Preparation</h2>
                </div>
                <p style={{ margin: '0 0 10px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                  {selected.company.description}
                </p>
                {selected.company.hiringPattern && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
                    <strong>Exam Pattern:</strong> {selected.company.hiringPattern}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 190 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                  Solved: {selected.solvedCompanyQuestions} / {selected.totalCompanyQuestions} MCQs
                </div>
                <Link
                  to={`/practice/session?companyId=${selected.company._id}`}
                  className="btn btn-primary btn-sm"
                >
                  Practice {selected.company.name} Qs <ArrowRight size={14} />
                </Link>
                {selected.company.slug === 'capgemini' && (
                  <Link to="/capgemini" className="btn btn-accent btn-sm">
                    Capgemini 6-Section Mocks <ArrowRight size={14} />
                  </Link>
                )}
                {selected.company.website && (
                  <a
                    href={selected.company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm"
                  >
                    Careers Portal <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Weak areas for this company */}
          {selected.weakTopics?.length > 0 && (
            <div className="alert alert-warning">
              <AlertCircle size={18} />
              <div>
                <strong>Weak areas in {selected.company.name}:</strong>{' '}
                {selected.weakTopics.map((t) => `${t.topicName} (${t.accuracy}%)`).join(', ')}
              </div>
            </div>
          )}

          {/* Prep Packs */}
          <div className="grid grid-2">
            {selected.packs.map((pack) => (
              <div key={pack._id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{pack.title}</h3>
                    <span className={`badge ${pack.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}>
                      {pack.accessType === 'Premium' && <Lock size={11} />}
                      {pack.accessType}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--text-subtle)' }}>
                    {pack.description}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(pack.topics || []).map((t) => (
                      <span key={t} className="badge badge-neutral">{t}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    Progress: {pack.solvedCount} / {pack.questionCount}
                  </span>
                  {pack.locked ? (
                    <Link to="/plans" className="btn btn-dark btn-sm">
                      <Lock size={13} /> Unlock Premium
                    </Link>
                  ) : (
                    <Link to={`/practice/session?companyId=${selected.company._id}`} className="btn btn-accent btn-sm">
                      Open Pack <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Company Mock Tests */}
          <div>
            <h3 className="section-heading">{selected.company.name} Mock Tests</h3>
            {selected.mockTests?.length === 0 ? (
              <div className="card empty-state" style={{ padding: 28 }}>
                No mock tests linked to {selected.company.name} yet.
              </div>
            ) : (
              <div className="grid grid-2">
                {selected.mockTests.map((m) => (
                  <div key={m._id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <h4 style={{ margin: '0 0 6px' }}>{m.title}</h4>
                      <span className={`badge ${m.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}>
                        {m.accessType}
                      </span>
                    </div>
                    <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
                      {m.duration} min · {m.totalMarks} marks {m.negativeMarking ? '· Negative marking' : ''}
                    </p>
                    {m.locked ? (
                      <Link to="/plans" className="btn btn-dark btn-sm">
                        <Lock size={13} /> Upgrade to Unlock
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => startMock(m._id)}>
                        Start Mock Test <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
