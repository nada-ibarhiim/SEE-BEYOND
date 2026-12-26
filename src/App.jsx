import { useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import './App.css';
import {
  AccessibilityProvider,
  useAccessibility,
} from './context/AccessibilityContext';
import AccessibilityDrawer from './components/AccessibilityDrawer';
import {
  ROLE_PROFILES,
  authFetch,
  getActiveRole,
  hasActiveSession,
  logOut,
  readJsonResponse,
} from './lib/firebase';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import SmartReaderPage from './pages/SmartReaderPage';
import AIVisionPage from './pages/AIVisionPage';
import HumanAssistancePage from './pages/HumanAssistancePage';
import LearningHubPage from './pages/LearningHubPage';
import NotificationsPage from './pages/NotificationsPage';
import AdminPage from './pages/AdminPage';

function EyeIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 120 65" fill="none" aria-hidden="true">
      <path
        d="M5 32.5C20 12 40 4 60 4s40 8 55 28.5C100 53 80 61 60 61S20 53 5 32.5Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="60" cy="32.5" r="19" stroke="currentColor" strokeWidth="2" />
      <circle cx="60" cy="32.5" r="9" fill="currentColor" />
    </svg>
  );
}

function LandingPage({ user }) {
  const navigate = useNavigate();
  const { drawerOpen, setDrawerOpen, speakText } = useAccessibility();

  return (
    <main className="website page-enter">
      <div className="depth-orb depth-orb-1" aria-hidden="true"></div>
      <div className="depth-orb depth-orb-2" aria-hidden="true"></div>

      {/* NAVBAR */}
      <header className="navbar">
        <a href="#home" className="logo">
          <span className="logo-eye pulse-slow" aria-hidden="true">◎</span>
          SEE BEYOND
        </a>

        <nav className="nav-menu" aria-label="Primary Navigation">
          <a href="#home" className="active">Home</a>
          <a href="#about">About</a>
          <a href="#services">Services</a>
          <a href="#how">How It Works</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="accessibility-btn"
            onClick={() => navigate(user ? '/dashboard' : '/auth')}
          >
            {user ? 'Dashboard' : 'Choose Role'}
          </button>

          <button
            type="button"
            className="accessibility-btn"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
          >
            Accessibility <span aria-hidden="true">♿</span>
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-image float-gentle">
          <img
            src={`${import.meta.env.BASE_URL}hero-art.png`}
            alt="A magical forest revealed through a book"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="hero-content hero-stagger">
          <div className="eyebrow">
            MORE THAN SIGHT · SEE BEYOND
          </div>

          <h1>
            The World Is Not
            <br />
            Limited to <em>What We See.</em>
          </h1>

          <div className="hero-description">
            <p>
              There is a world beyond vision.
              A world of sounds, emotions, knowledge,
              and connections.
            </p>

            <p>
              SEE BEYOND brings technology and humanity
              together to make that world accessible
              to everyone.
            </p>
          </div>

          <button
            type="button"
            className="main-button"
            onClick={() => navigate(user ? '/dashboard' : '/auth')}
          >
            Discover What&apos;s Possible
            <span aria-hidden="true">→</span>
          </button>
        </div>

        <div className="hero-features">
          <div className="feature">
            <span aria-hidden="true">♧</span>
            INDEPENDENCE
          </div>

          <div className="feature-divider"></div>

          <div className="feature">
            <span aria-hidden="true">♧</span>
            CONNECTION
          </div>

          <div className="feature-divider"></div>

          <div className="feature">
            <span aria-hidden="true">∞</span>
            POSSIBILITIES
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="about" id="about">
        <div className="about-eye">
          <div className="eye-rings float-gentle">
            <EyeIcon />
          </div>
        </div>

        <div className="about-content">
          <span className="section-label">OUR VISION</span>

          <h2>
            A World Beyond Vision.
            <br />
            A Future Without Limits.
          </h2>

          <p>
            SEE BEYOND is built on the belief that everyone
            deserves independence, accessibility, and the
            freedom to experience the world in their own way.
          </p>
        </div>

        <a href="#services" className="learn-button">
          Learn More <span aria-hidden="true">→</span>
        </a>

        <div className="about-eye-outline float-gentle">
          <EyeIcon />
        </div>
      </section>

      {/* SERVICES */}
      <section className="services" id="services">
        <span className="section-label">
          DISCOVER THE POSSIBILITIES
        </span>

        <h2>Explore Our Services</h2>

        <div className="service-cards">
          <button
            type="button"
            className="service-card"
            onClick={() => navigate(user ? '/smart-reader' : '/auth')}
          >
            <div className="service-icon" aria-hidden="true">♧</div>
            <div>
              <h3>Smart Reader</h3>
              <p>
                Technology designed to make everyday
                life easier and more independent.
              </p>
            </div>
            <span className="card-arrow" aria-hidden="true">→</span>
          </button>

          <button
            type="button"
            className="service-card"
            onClick={() => navigate(user ? '/ai-vision' : '/auth')}
          >
            <div className="service-icon" aria-hidden="true">◎</div>
            <div>
              <h3>AI Vision</h3>
              <p>
                Making information and experiences
                accessible to everyone.
              </p>
            </div>
            <span className="card-arrow" aria-hidden="true">→</span>
          </button>

          <button
            type="button"
            className="service-card"
            onClick={() => navigate(user ? '/human-assistance' : '/auth')}
          >
            <div className="service-icon" aria-hidden="true">♧</div>
            <div>
              <h3>Human Connection</h3>
              <p>
                Creating meaningful connections
                through innovative technology.
              </p>
            </div>
            <span className="card-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how" id="how">
        <div className="journey">
          <div className="journey-item">
            <span aria-hidden="true">◎</span>
            Discover
          </div>

          <div className="journey-line"></div>

          <div className="journey-item">
            <span aria-hidden="true">✧</span>
            Understand
          </div>

          <div className="journey-line"></div>

          <div className="journey-item">
            <span aria-hidden="true">♡</span>
            Connect
          </div>
        </div>

        <div className="how-content">
          <span className="section-label">THE EXPERIENCE</span>

          <h2>Technology Meets Humanity.</h2>

          <p>
            A new way to explore, understand,
            and experience the world around us.
          </p>
        </div>

        <button
          type="button"
          className="how-button"
          onClick={() => navigate(user ? '/learning-hub' : '/auth')}
        >
          Start Learning →
        </button>
      </section>

      {/* FOOTER */}
      <footer id="contact">
        <div className="footer-brand">
          <span aria-hidden="true">◎</span> SEE BEYOND
        </div>

        <div className="footer-line"></div>

        <p>Technology with a human touch.</p>

        <div className="social-links">
          <button
            type="button"
            className="social-btn"
            aria-label="Hear SEE BEYOND mission statement"
            onClick={() =>
              speakText(
                'SEE BEYOND brings technology and humanity together with Smart Reader, AI Vision, Human Assistance, and the Learning Hub.',
              )
            }
          >
            ▶
          </button>
          <a href="#services" aria-label="Jump to Services">◎</a>
          <a href="#about" aria-label="Jump to Vision">✧</a>
        </div>

        <small>
          © 2026 SEE BEYOND. All rights reserved.
        </small>
      </footer>
    </main>
  );
}

function ProtectedRoute({ user, authLoading, children }) {
  if (authLoading) {
    return (
      <main className="auth-container">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <p className="file-meta">Loading your SEE BEYOND workspace...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return children;
}

function AnimatedRoutes({
  user,
  authLoading,
  setUser,
  onProfileSynced,
  onLogout,
  unreadCount,
  refreshNotifications,
}) {
  const location = useLocation();

  return (
    <div key={location.pathname} className="route-transition">
      <Routes location={location}>
        <Route path="/" element={<LandingPage user={user} />} />
        <Route
          path="/auth"
          element={<AuthPage user={user} onProfileSynced={onProfileSynced} />}
        />
        <Route
          path="/roles"
          element={<AuthPage user={user} onProfileSynced={onProfileSynced} />}
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <DashboardPage
                user={user}
                onLogout={onLogout}
                onUserUpdated={setUser}
                onNotificationsChanged={refreshNotifications}
                unreadCount={unreadCount}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/smart-reader"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <SmartReaderPage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-vision"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <AIVisionPage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/human-assistance"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <HumanAssistancePage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
                onNotificationsChanged={refreshNotifications}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/learning-hub"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <LearningHubPage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <NotificationsPage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
                onNotificationsChanged={refreshNotifications}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute user={user} authLoading={authLoading}>
              <AdminPage
                user={user}
                onLogout={onLogout}
                unreadCount={unreadCount}
              />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<LandingPage user={user} />} />
      </Routes>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(getActiveRole()));
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    if (!hasActiveSession()) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await authFetch('/api/notifications');
      const list = await readJsonResponse(res);
      if (res.ok && Array.isArray(list)) {
        setUnreadCount(list.filter((item) => !item.isRead).length);
      } else {
        setUnreadCount(0);
      }
    } catch {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const savedRole = getActiveRole();

    if (!savedRole) {
      return;
    }

    (async () => {
      try {
        const res = await authFetch('/api/auth/sync', {
          method: 'POST',
          body: JSON.stringify({ requestedRole: savedRole }),
        });
        if (!active) return;
        const data = await readJsonResponse(res);
        if (res.ok && data?.user) {
          setUser(data.user);
          refreshNotifications();
        } else {
          setUser(ROLE_PROFILES[savedRole]);
        }
      } catch {
        if (active) setUser(ROLE_PROFILES[savedRole]);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshNotifications]);

  const handleProfileSynced = useCallback(
    (syncedUser) => {
      setUser(syncedUser);
      refreshNotifications();
    },
    [refreshNotifications],
  );

  const handleLogout = async () => {
    await logOut();
    setUser(null);
    setUnreadCount(0);
  };

  return (
    <AccessibilityProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AccessibilityDrawer />
        <AnimatedRoutes
          user={user}
          authLoading={authLoading}
          setUser={setUser}
          onProfileSynced={handleProfileSynced}
          onLogout={handleLogout}
          unreadCount={unreadCount}
          refreshNotifications={refreshNotifications}
        />
      </BrowserRouter>
    </AccessibilityProvider>
  );
}