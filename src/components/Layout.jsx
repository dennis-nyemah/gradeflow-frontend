import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout({ children, links }) {
  const { user, logoutUser } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef();

  // Close sidebar when route changes (mobile nav tap)
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [open]);

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const handleLogout = () => {
    logoutUser();
    navigate('/login');
  };

  const roleLabel = () => {
    if (user?.role === 'TEACHER') return `${user.subject || ''} Teacher`;
    if (user?.role === 'SPONSOR') return `${user.gradeLevel || ''} Sponsor`;
    if (user?.role === 'IT')      return 'IT Administrator';
    return '';
  };

  return (
    <div className="app-shell">

      {/* ── Mobile overlay backdrop ── */}
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      {/* ── Sidebar ── */}
      <aside className={`sidebar${open ? ' sidebar-open' : ''}`} ref={sidebarRef}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-title">Grading Assistant</div>
          <span>{user?.fullName}</span>
          <span style={{ fontSize: 10, marginTop: 2, opacity: 0.7 }}>{roleLabel()}</span>
        </div>

        <nav className="sidebar-nav">
          {links.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => isActive ? 'active' : ''}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-logout">
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleLogout}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="main-wrapper">

        {/* ── Mobile top bar ── */}
        <header className="mobile-topbar">
          <button
            className="hamburger"
            onClick={() => setOpen(o => !o)}
            aria-label="Toggle menu"
          >
            <span className={`ham-line${open ? ' open' : ''}`} />
            <span className={`ham-line${open ? ' open' : ''}`} />
            <span className={`ham-line${open ? ' open' : ''}`} />
          </button>
          <span className="mobile-topbar-title">Grading Assistant</span>
          <span className="mobile-topbar-role">{roleLabel()}</span>
        </header>

        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}