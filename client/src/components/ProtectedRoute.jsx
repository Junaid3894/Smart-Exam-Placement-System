import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="empty-state">
        <p>Loading your workspace…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '60px auto', textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>Access Denied</h2>
        <p style={{ color: 'var(--text-subtle)' }}>
          This area requires {roles.join(' or ')} permissions. You are signed in as <strong>{user.role}</strong>.
        </p>
      </div>
    );
  }

  return children;
}
