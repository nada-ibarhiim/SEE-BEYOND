import { useNavigate, useLocation } from 'react-router-dom';
import {
  Accessibility,
  ArrowLeft,
  Bell,
  Home,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

export default function AppTopbar({
  user,
  onLogout,
  unreadCount = 0,
  backTo = '/dashboard',
  backLabel = 'Dashboard',
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { drawerOpen, setDrawerOpen } = useAccessibility();

  const isDashboard = location.pathname === '/dashboard';

  return (
    <header className="app-topbar" aria-label="Workspace Navigation">
      <div className="app-topbar-left">
        <button
          type="button"
          className="logo-btn"
          onClick={() => navigate('/')}
          aria-label="SEE BEYOND Home"
        >
          <span className="logo-eye" aria-hidden="true">◎</span>
          <span>SEE BEYOND</span>
        </button>

        {!isDashboard && (
          <button
            type="button"
            className="a11y-option-btn"
            onClick={() => navigate(backTo)}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        )}
      </div>

      <nav className="app-topbar-links" aria-label="Service Quick Links">
        <button
          type="button"
          className={`topbar-link ${location.pathname === '/smart-reader' ? 'active' : ''}`}
          onClick={() => navigate('/smart-reader')}
        >
          Smart Reader
        </button>
        <button
          type="button"
          className={`topbar-link ${location.pathname === '/ai-vision' ? 'active' : ''}`}
          onClick={() => navigate('/ai-vision')}
        >
          AI Vision
        </button>
        <button
          type="button"
          className={`topbar-link ${location.pathname === '/human-assistance' ? 'active' : ''}`}
          onClick={() => navigate('/human-assistance')}
        >
          Assistance
        </button>
        <button
          type="button"
          className={`topbar-link ${location.pathname === '/learning-hub' ? 'active' : ''}`}
          onClick={() => navigate('/learning-hub')}
        >
          Learning Hub
        </button>
      </nav>

      <div className="app-topbar-actions">
        {user && (
          <>
            <button
              type="button"
              className={`a11y-option-btn ${location.pathname === '/notifications' ? 'active' : ''}`}
              onClick={() => navigate('/notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell size={15} aria-hidden="true" />
              <span className="tabular-nums">{unreadCount}</span>
            </button>

            {user.role === 'admin' && (
              <button
                type="button"
                className={`a11y-option-btn ${location.pathname === '/admin' ? 'active' : ''}`}
                onClick={() => navigate('/admin')}
              >
                <Shield size={15} aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          className={`a11y-option-btn ${drawerOpen ? 'active' : ''}`}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          <Accessibility size={15} aria-hidden="true" />
          <span>Accessibility</span>
        </button>

        {user ? (
          <button
            type="button"
            className="a11y-option-btn"
            onClick={async () => {
              if (onLogout) await onLogout();
              navigate('/auth');
            }}
            aria-label="Switch role"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Switch Role</span>
          </button>
        ) : (
          <button
            type="button"
            className="a11y-option-btn active"
            onClick={() => navigate('/')}
          >
            <Home size={15} aria-hidden="true" />
            <span>Home</span>
          </button>
        )}
      </div>
    </header>
  );
}
