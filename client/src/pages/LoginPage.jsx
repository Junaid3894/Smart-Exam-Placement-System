import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GraduationCap, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectForRole = (role) => {
    const from = location.state?.from?.pathname;
    if (from && from !== '/login') return from;
    if (role === 'Admin') return '/admin';
    if (role === 'Teacher') return '/teacher';
    return '/dashboard';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      navigate(redirectForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (e, p) => {
    setEmail(e);
    setPassword(p);
    setError('');
  };

  return (
    <div style={{ maxWidth: 460, margin: '28px auto' }}>
      <div className="card" style={{ padding: 30, borderRadius: 20 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <span className="brand-icon" style={{ margin: '0 auto 12px', width: 44, height: 44 }}>
            <GraduationCap size={24} />
          </span>
          <h1 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--primary)' }}>Sign in to PrepPulse</h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-subtle)' }}>
            Access your dashboard, practice streak, and examinations
          </p>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@preppulse.edu"
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label" htmlFor="login-password">Password</label>
              <Link to="/forgot-password" style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              className="form-input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
            <LogIn size={17} />
            <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-subtle)', marginBottom: 8, textTransform: 'uppercase' }}>
            Quick fill demo accounts
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('student@preppulse.edu', 'Student@123')}>
              Student
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('teacher@preppulse.edu', 'Teacher@123')}>
              Teacher
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('admin@preppulse.edu', 'Admin@123')}>
              Admin
            </button>
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-subtle)', margin: '20px 0 0' }}>
          New student?{' '}
          <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700 }}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
