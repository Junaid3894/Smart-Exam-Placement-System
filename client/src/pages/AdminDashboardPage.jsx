import { useEffect, useState, useCallback } from 'react';
import { Users, BookOpen, ShieldCheck, AlertTriangle, Plus } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [topics, setTopics] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [plans, setPlans] = useState([]);
  const [capgeminiMocks, setCapgeminiMocks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'Teacher' });
  const [newCat, setNewCat] = useState({ name: '', section: 'Technical', type: 'Technical', description: '' });
  const [newTopic, setNewTopic] = useState({ categoryId: '', name: '', description: '' });
  const [newCompany, setNewCompany] = useState({ name: '', accentColor: '#0f4c81', description: '', hiringPattern: '', website: '' });
  const [newPack, setNewPack] = useState({ companyId: '', title: '', description: '', accessType: 'Free' });
  const [newPlan, setNewPlan] = useState({ name: '', price: 499, durationDays: 90, isPremium: true, badge: '', featuresText: '' });

  const loadAll = useCallback(async () => {
    try {
      const [sRes, uRes, cRes, tRes, compRes, pRes, cgRes, lRes] = await Promise.all([
        api.get('/analytics/admin-summary'),
        api.get('/users?limit=100'),
        api.get('/categories?all=true'),
        api.get('/topics?all=true'),
        api.get('/companies?all=true'),
        api.get('/subscriptions/plans?all=true'),
        api.get('/capgemini/mocks'),
        api.get('/audit-logs'),
      ]);
      setSummary(sRes.summary);
      setUsers(uRes.users || []);
      setCategories(cRes.categories || []);
      setTopics(tRes.topics || []);
      setCompanies(compRes.companies || []);
      setPlans(pRes.plans || []);
      setCapgeminiMocks(cgRes.mocks || []);
      setLogs(lRes.logs || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleUserStatus = async (u) => {
    try {
      const next = u.status === 'Active' ? 'Inactive' : 'Active';
      await api.patch(`/users/${u.id}/status`, { status: next });
      showToast(`${u.name} is now ${next}`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', newUser);
      showToast('Account created!', 'success');
      setNewUser({ name: '', email: '', password: '', role: 'Teacher' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/categories', newCat);
      showToast('Category added!', 'success');
      setNewCat({ name: '', section: 'Technical', type: 'Technical', description: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createTopic = async (e) => {
    e.preventDefault();
    try {
      await api.post('/topics', newTopic);
      showToast('Topic added!', 'success');
      setNewTopic({ categoryId: newTopic.categoryId, name: '', description: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createCompany = async (e) => {
    e.preventDefault();
    try {
      await api.post('/companies', newCompany);
      showToast('Company created!', 'success');
      setNewCompany({ name: '', accentColor: '#0f4c81', description: '', hiringPattern: '', website: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createPack = async (e) => {
    e.preventDefault();
    if (!newPack.companyId) return showToast('Select a company first', 'error');
    try {
      await api.post(`/companies/${newPack.companyId}/packs`, {
        title: newPack.title,
        description: newPack.description,
        accessType: newPack.accessType,
      });
      showToast('Preparation pack added!', 'success');
      setNewPack({ ...newPack, title: '', description: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createPlan = async (e) => {
    e.preventDefault();
    try {
      await api.post('/subscriptions/plans', {
        name: newPlan.name,
        price: Number(newPlan.price),
        durationDays: Number(newPlan.durationDays),
        isPremium: newPlan.isPremium,
        badge: newPlan.badge,
        features: newPlan.featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      showToast('Subscription plan created!', 'success');
      setNewPlan({ name: '', price: 499, durationDays: 90, isPremium: true, badge: '', featuresText: '' });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateCapgeminiMock = async (mockNumber, payload) => {
    try {
      await api.put(`/capgemini/mocks/${mockNumber}`, payload);
      showToast(`Updated Capgemini Mock ${mockNumber}`, 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const togglePlanActive = async (plan) => {
    try {
      await api.put(`/subscriptions/plans/${plan._id}`, { isActive: !plan.isActive });
      showToast(`Plan ${plan.isActive ? 'hidden' : 'activated'}`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="empty-state">Loading Admin Console…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Admin Console</h1>
          <p className="page-subtitle">Platform governance, users, categories, companies, plans &amp; audit logs.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>Overview</button>
        <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>Users ({users.length})</button>
        <button className={`tab-btn ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>Categories &amp; Topics</button>
        <button className={`tab-btn ${tab === 'companies' ? 'active' : ''}`} onClick={() => setTab('companies')}>Companies ({companies.length})</button>
        <button className={`tab-btn ${tab === 'plans' ? 'active' : ''}`} onClick={() => setTab('plans')}>Plans ({plans.length})</button>
        <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>Audit Logs</button>
      </div>

      {tab === 'overview' && summary && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="grid grid-4">
            <div className="card kpi-card">
              <span className="kpi-label">Total Users <Users size={15} /></span>
              <span className="kpi-value">{summary.totalUsers}</span>
              <span className="kpi-meta">{summary.totalStudents} Students · {summary.totalTeachers} Teachers</span>
            </div>
            <div className="card kpi-card">
              <span className="kpi-label">Question Bank <BookOpen size={15} /></span>
              <span className="kpi-value">{summary.publishedQuestions}</span>
              <span className="kpi-meta">{summary.totalQuestions} total entries</span>
            </div>
            <div className="card kpi-card">
              <span className="kpi-label">Exams &amp; Mocks <ShieldCheck size={15} /></span>
              <span className="kpi-value">{summary.totalExams + summary.totalMockTests}</span>
              <span className="kpi-meta">{summary.totalExams} exams · {summary.totalMockTests} mocks</span>
            </div>
            <div className="card kpi-card">
              <span className="kpi-label">Results Recorded <AlertTriangle size={15} /></span>
              <span className="kpi-value">{summary.totalResults}</span>
              <span className="kpi-meta">
                {summary.openReports > 0 ? (
                  <span style={{ color: 'var(--hard)' }}><AlertTriangle size={12} /> {summary.openReports} open reports</span>
                ) : '0 open question reports'}
              </span>
            </div>
          </div>

          <div className="card table-wrap">
            <h3 className="section-heading">Recently Registered Users</h3>
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
              <tbody>
                {summary.recentUsers.map((u) => (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className="badge badge-primary">{u.role}</span></td>
                    <td><span className={`badge ${u.status === 'Active' ? 'badge-easy' : 'badge-hard'}`}>{u.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <form onSubmit={createUser} className="card">
            <h3 className="section-heading">Add Teacher / Admin / Student</h3>
            <div className="grid grid-4">
              <input className="form-input" placeholder="Full Name" required value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
              <input type="email" className="form-input" placeholder="Email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
              <input type="password" className="form-input" placeholder="Password (min 6)" required minLength={6} value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="form-select" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                  <option>Teacher</option><option>Student</option><option>Admin</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /></button>
              </div>
            </div>
          </form>

          <div className="card table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className="badge badge-primary">{u.role}</span></td>
                    <td><span className={`badge ${u.status === 'Active' ? 'badge-easy' : 'badge-hard'}`}>{u.status}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => toggleUserStatus(u)}>
                        {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <form onSubmit={createCategory} className="card">
            <h3 className="section-heading">Create Category</h3>
            <div className="grid grid-4">
              <input className="form-input" placeholder="Category name" required value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
              <select className="form-select" value={newCat.section} onChange={(e) => setNewCat({ ...newCat, section: e.target.value })}>
                <option>Aptitude</option><option>Technical</option>
              </select>
              <select className="form-select" value={newCat.type} onChange={(e) => setNewCat({ ...newCat, type: e.target.value })}>
                <option>Aptitude</option><option>Technical</option><option>Verbal</option><option>Reasoning</option>
              </select>
              <button type="submit" className="btn btn-primary"><Plus size={15} /> Add Category</button>
            </div>
          </form>

          <form onSubmit={createTopic} className="card">
            <h3 className="section-heading">Add Topic Under Category</h3>
            <div className="grid grid-3">
              <select className="form-select" required value={newTopic.categoryId} onChange={(e) => setNewTopic({ ...newTopic, categoryId: e.target.value })}>
                <option value="">Select parent category</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <input className="form-input" placeholder="Topic name *" required value={newTopic.name} onChange={(e) => setNewTopic({ ...newTopic, name: e.target.value })} />
              <button type="submit" className="btn btn-accent"><Plus size={15} /> Add Topic</button>
            </div>
          </form>

          <div className="card table-wrap">
            <table className="data-table">
              <thead><tr><th>Category</th><th>Section</th><th>Type</th><th>Topics</th><th>Active</th></tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td><span className="badge badge-primary">{c.section}</span></td>
                    <td>{c.type}</td>
                    <td>{topics.filter((t) => String(t.categoryId?._id || t.categoryId) === String(c._id)).length}</td>
                    <td>{c.isActive ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'companies' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <form onSubmit={createCompany} className="card">
            <h3 className="section-heading">Add Company (FR-141)</h3>
            <div className="grid grid-3">
              <input className="form-input" placeholder="Company Name *" required value={newCompany.name} onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })} />
              <input className="form-input" placeholder="Careers Website URL" value={newCompany.website} onChange={(e) => setNewCompany({ ...newCompany, website: e.target.value })} />
              <input className="form-input" placeholder="Accent Color (#0f4c81)" value={newCompany.accentColor} onChange={(e) => setNewCompany({ ...newCompany, accentColor: e.target.value })} />
              <input className="form-input" placeholder="Hiring Pattern" value={newCompany.hiringPattern} onChange={(e) => setNewCompany({ ...newCompany, hiringPattern: e.target.value })} />
              <input className="form-input" placeholder="Short description" value={newCompany.description} onChange={(e) => setNewCompany({ ...newCompany, description: e.target.value })} />
              <button type="submit" className="btn btn-primary"><Plus size={15} /> Add Company</button>
            </div>
          </form>

          <form onSubmit={createPack} className="card">
            <h3 className="section-heading">Add Preparation Pack (FR-142)</h3>
            <div className="grid grid-4">
              <select className="form-select" required value={newPack.companyId} onChange={(e) => setNewPack({ ...newPack, companyId: e.target.value })}>
                <option value="">Select company</option>
                {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
              <input className="form-input" placeholder="Pack Title *" required value={newPack.title} onChange={(e) => setNewPack({ ...newPack, title: e.target.value })} />
              <select className="form-select" value={newPack.accessType} onChange={(e) => setNewPack({ ...newPack, accessType: e.target.value })}>
                <option>Free</option><option>Premium</option>
              </select>
              <button type="submit" className="btn btn-accent"><Plus size={15} /> Add Pack</button>
            </div>
          </form>

          <div className="card table-wrap">
            <table className="data-table">
              <thead><tr><th>Company</th><th>Packs</th><th>Questions</th><th>Mock Tests</th><th>Status</th></tr></thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.packCount}</td>
                    <td>{c.questionCount}</td>
                    <td>{c.mockTestCount}</td>
                    <td><span className={`badge ${c.status === 'Active' ? 'badge-easy' : 'badge-neutral'}`}>{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <form onSubmit={createPlan} className="card">
            <h3 className="section-heading">Create Subscription Plan (FR-138, FR-146)</h3>
            <div className="grid grid-4">
              <input className="form-input" placeholder="Plan Name *" required value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} />
              <input type="number" min={0} className="form-input" placeholder="Price (INR)" required value={newPlan.price} onChange={(e) => setNewPlan({ ...newPlan, price: e.target.value })} />
              <input type="number" min={1} className="form-input" placeholder="Duration (days)" required value={newPlan.durationDays} onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })} />
              <input className="form-input" placeholder="Badge (e.g., Popular)" value={newPlan.badge} onChange={(e) => setNewPlan({ ...newPlan, badge: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginTop: 10 }}>
              <label className="form-label">Features (one per line)</label>
              <textarea className="form-textarea" value={newPlan.featuresText} onChange={(e) => setNewPlan({ ...newPlan, featuresText: e.target.value })} placeholder="All company packs&#10;Priority mock tests" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
                <input type="checkbox" checked={newPlan.isPremium} onChange={(e) => setNewPlan({ ...newPlan, isPremium: e.target.checked })} />
                Grants Premium Entitlement
              </label>
              <button type="submit" className="btn btn-primary"><Plus size={15} /> Create Plan</button>
            </div>
          </form>

          <div className="card table-wrap">
            <h3 className="section-heading">Capgemini Mocks Access &amp; Attempt Limits (FR-197)</h3>
            <table className="data-table">
              <thead><tr><th>Mock</th><th>Items / Marks</th><th>Access</th><th>Attempt Limit</th></tr></thead>
              <tbody>
                {capgeminiMocks.map((m) => (
                  <tr key={m._id}>
                    <td style={{ fontWeight: 600 }}>{m.title}</td>
                    <td className="mono">{m.totalItems} / {m.totalMarks}</td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${m.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => updateCapgeminiMock(m.mockNumber, { accessType: m.accessType === 'Free' ? 'Premium' : 'Free' })}
                      >
                        {m.accessType} (Toggle)
                      </button>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        className="form-input"
                        style={{ width: 78, padding: '4px 8px' }}
                        defaultValue={m.attemptLimit}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val !== m.attemptLimit && Number.isInteger(val) && val >= 0) {
                            updateCapgeminiMock(m.mockNumber, { attemptLimit: val });
                          }
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card table-wrap">
            <table className="data-table">
              <thead><tr><th>Plan</th><th>Price</th><th>Duration</th><th>Tier</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p._id}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td className="mono">{p.price === 0 ? 'Free' : `₹${p.price}`}</td>
                    <td>{p.durationDays} days</td>
                    <td><span className={`badge ${p.isPremium ? 'badge-gold' : 'badge-neutral'}`}>{p.isPremium ? 'Premium' : 'Free'}</span></td>
                    <td><span className={`badge ${p.isActive ? 'badge-easy' : 'badge-hard'}`}>{p.isActive ? 'Active' : 'Hidden'}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => togglePlanActive(p)}>
                        {p.isActive ? 'Hide' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card table-wrap">
          <h3 className="section-heading">System Audit Logs (NFR-014)</h3>
          <table className="data-table">
            <thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Entity</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="mono" style={{ fontSize: '0.8rem', fontWeight: 600 }}>{l.action}</td>
                  <td>{l.actorId?.name || 'System'} ({l.actorRole || '—'})</td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>{l.entityType} {l.entityId?.slice(-6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
