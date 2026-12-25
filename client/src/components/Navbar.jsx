import { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  Code2,
  Building2,
  ClipboardList,
  ShieldCheck,
  BarChart3,
  Crown,
  Bell,
  Menu,
  X,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    api
      .get('/notifications')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  const navItems = user
    ? user.role === 'Admin'
      ? [
          { to: '/admin', label: 'Admin Console', icon: ShieldCheck },
          { to: '/teacher', label: 'Question & Exams', icon: ClipboardList },
          { to: '/practice', label: 'Practice', icon: BookOpen },
          { to: '/coding', label: 'Coding', icon: Code2 },
          { to: '/plans', label: 'Plans', icon: Crown },
        ]
      : user.role === 'Teacher'
        ? [
            { to: '/teacher', label: 'Teacher Studio', icon: ShieldCheck },
            { to: '/exams', label: 'Examinations', icon: ClipboardList },
            { to: '/practice', label: 'Question Bank', icon: BookOpen },
            { to: '/coding', label: 'Coding', icon: Code2 },
            { to: '/companies', label: 'Companies', icon: Building2 },
          ]
        : [
            { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { to: '/practice', label: 'Practice', icon: BookOpen },
            { to: '/coding', label: 'Coding', icon: Code2 },
            { to: '/companies', label: 'Companies', icon: Building2 },
            { to: '/mock-tests', label: 'Mocks', icon: ClipboardList },
            { to: '/exams', label: 'Exams', icon: ShieldCheck },
            { to: '/analytics', label: 'Analytics', icon: BarChart3 },
          ]
    : [
        { to: '/practice', label: 'Practice', icon: BookOpen },
        { to: '/coding', label: 'Coding', icon: Code2 },
        { to: '/companies', label: 'Companies', icon: Building2 },
        { to: '/mock-tests', label: 'Mock Tests', icon: ClipboardList },
        { to: '/plans', label: 'Plans', icon: Crown },
      ];

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <GraduationCap size={19} />
          </span>
          <span>PrepPulse</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <item.icon size={15} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <div ref={notifRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setNotifOpen((o) => !o)}
                  title="Notifications"
                  style={{ position: 'relative' }}
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 2,
                        right: 2,
                        minWidth: 15,
                        height: 15,
                        borderRadius: 99,
                        background: '#ef4444',
                        color: '#fff',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        display: 'grid',
                        placeItems: 'center',
                        padding: '0 3px',
                      }}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div
                    className="card"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '110%',
                      width: 310,
                      maxHeight: 360,
                      overflowY: 'auto',
                      padding: 12,
                      zIndex: 60,
                      boxShadow: '0 12px 32px rgba(15,23,42,0.16)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: '0.86rem' }}>Notifications</strong>
                      {unreadCount > 0 && (
                        <button type="button" className="btn btn-ghost btn-sm" style={{ fontSize: '0.74rem', padding: '2px 6px' }} onClick={markAllRead}>
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)', padding: '12px 4px' }}>
                        You&apos;re all caught up!
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {notifications.slice(0, 8).map((n) => (
                          <div
                            key={n._id}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: n.isRead ? 'transparent' : 'var(--primary-soft)',
                              border: '1px solid var(--border)',
                              fontSize: '0.8rem',
                            }}
                          >
                            <div style={{ fontWeight: 700, marginBottom: 2 }}>{n.title}</div>
                            <div style={{ color: 'var(--text-muted)' }}>{n.message}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link to="/profile" className="btn btn-outline btn-sm desktop-only">
                <UserIcon size={14} />
                <span>{user.name.split(' ')[0]}</span>
                <span className="badge badge-primary">{user.role}</span>
              </Link>
              <button onClick={handleLogout} className="btn btn-ghost btn-sm desktop-only" title="Logout">
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm desktop-only">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm desktop-only">
                Get Started
              </Link>
            </>
          )}

          <button
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <item.icon size={16} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 10, display: 'flex', gap: 8 }}>
          {user ? (
            <>
              <Link to="/profile" onClick={() => setMenuOpen(false)} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                Profile ({user.role})
              </Link>
              <button onClick={handleLogout} className="btn btn-danger btn-sm">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                Log in
              </Link>
              <Link to="/register" onClick={() => setMenuOpen(false)} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
