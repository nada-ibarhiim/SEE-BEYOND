import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Eye,
  GraduationCap,
  Handshake,
  Shield,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import {
  ROLE_PROFILES,
  authFetch,
  readJsonResponse,
  setActiveRole,
} from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

const ROLE_LABELS = {
  user: 'Visually Impaired User',
  volunteer: 'Volunteer',
  trainer: 'Trainer / Content Creator',
  admin: 'Administrator',
};

export default function DashboardPage({
  user,
  onLogout,
  onUserUpdated,
  onNotificationsChanged,
  unreadCount = 0,
}) {
  const navigate = useNavigate();
  const { speakText } = useAccessibility();
  const [roleLoading, setRoleLoading] = useState(false);
  const [roleMessage, setRoleMessage] = useState('');
  const [roleError, setRoleError] = useState('');

  const services = [
    {
      id: 'smart-reader',
      title: 'Smart Reader',
      desc: 'Upload PDFs, images, or text files to extract clear text with Gemini OCR and listen aloud.',
      icon: BookOpen,
      path: '/smart-reader',
      meta: 'OCR · PDF & Image · Audio',
    },
    {
      id: 'ai-vision',
      title: 'AI Vision',
      desc: 'Upload any photo to hear a detailed scene description and ask follow-up questions.',
      icon: Eye,
      path: '/ai-vision',
      meta: 'Scene Analysis · Q&A',
    },
    {
      id: 'human-assistance',
      title: 'Human Assistance',
      desc: 'Create help requests for everyday tasks or accept open requests as a volunteer.',
      icon: Handshake,
      path: '/human-assistance',
      meta: user?.role === 'volunteer' ? 'Volunteer Queue Active' : 'Live Support Queue',
    },
    {
      id: 'learning-hub',
      title: 'Learning Hub',
      desc: 'Listen to accessible audio courses, pass comprehension quizzes, and track progress.',
      icon: GraduationCap,
      path: '/learning-hub',
      meta:
        user?.role === 'trainer' || user?.role === 'admin'
          ? 'Course Publishing Enabled'
          : 'Audio Courses & Quizzes',
    },
    {
      id: 'notifications',
      title: 'Communication & Notifications',
      desc: 'Review updates on your help requests and account activity, and listen aloud.',
      icon: Bell,
      path: '/notifications',
      meta: `${unreadCount} unread`,
    },
  ];

  const allServices =
    user?.role === 'admin'
      ? [
          ...services,
          {
            id: 'admin-overview',
            title: 'Admin Control Center',
            desc: 'Monitor platform totals, review user accounts, and assign user roles.',
            icon: Shield,
            path: '/admin',
            meta: 'Users · Roles · Overview',
          },
        ]
      : services;

  const handleRoleSwitch = async (nextRole) => {
    if (!user || nextRole === user.role) return;
    setRoleLoading(true);
    setRoleMessage('');
    setRoleError('');
    try {
      setActiveRole(nextRole);
      let activeUser = ROLE_PROFILES[nextRole];

      try {
        const res = await authFetch('/api/auth/role', {
          method: 'PATCH',
          body: JSON.stringify({ role: nextRole }),
        });
        const data = await readJsonResponse(res);
        if (res.ok && data?.user) {
          activeUser = data.user;
        }
      } catch {
        // Static host without reachable backend
      }

      if (onUserUpdated) {
        onUserUpdated(activeUser);
      }
      if (onNotificationsChanged) {
        onNotificationsChanged();
      }
      const msg = `Active role switched to ${ROLE_LABELS[activeUser.role] || activeUser.role}.`;
      setRoleMessage(msg);
      speakText(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to switch role.';
      setRoleError(msg);
      speakText(msg);
    } finally {
      setRoleLoading(false);
    }
  };

  return (
    <div className="dash-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="dash-header">
          <div>
            <span className="section-label">SEE BEYOND DASHBOARD</span>
            <h1>Welcome, {user?.name || 'Member'}</h1>
            <p className="dash-meta-line">
              <span className="dash-role-text">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
              <span aria-hidden="true">·</span>
              <span>No login required</span>
            </p>
          </div>

          <div className="dash-actions">
            <button
              type="button"
              className="a11y-option-btn"
              onClick={() =>
                speakText(
                  `Welcome ${user?.name || 'Member'}. Your active role is ${
                    ROLE_LABELS[user?.role] || user?.role
                  }. You have ${allServices.length} services available and ${unreadCount} unread notifications.`,
                )
              }
            >
              <Volume2 size={15} aria-hidden="true" />
              <span>Read Summary</span>
            </button>

            <div className="role-switch-group">
              <label htmlFor="dashboard-role-select" className="role-switch-label">
                Active Role:
              </label>
              <select
                id="dashboard-role-select"
                className="a11y-select"
                value={user?.role || 'user'}
                disabled={roleLoading}
                onChange={(e) => handleRoleSwitch(e.target.value)}
              >
                <option value="user">Visually Impaired User</option>
                <option value="volunteer">Volunteer</option>
                <option value="trainer">Trainer</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>
        </header>

        {user?.offlineMode && (
          <div className="auth-inline-notice" role="status">
            <strong>Static Frontend Preview Mode</strong>
            <p>
              You are viewing the static frontend hosted without the Node.js backend.
              Role switching, Accessibility settings, and browser voice narration work right here.
              For database persistence, Help Requests, Learning Hub syncing, and Gemini AI OCR/Vision/TTS,
              connect a hosted <code>server.ts</code> backend via <code>VITE_API_BASE_URL</code> or open the published full-stack app.
            </p>
          </div>
        )}

        {roleMessage && (
          <div className="status-banner" role="status" aria-live="polite">
            {roleMessage}
          </div>
        )}
        {roleError && (
          <div className="error-banner" role="alert" aria-live="assertive">
            {roleError}
          </div>
        )}

        <section className="dash-grid" aria-label="Available Services">
          {allServices.map((service) => {
            const Icon = service.icon;
            return (
              <article key={service.id} className="dash-card">
                <div className="dash-card-top">
                  <div className="dash-card-icon" aria-hidden="true">
                    <Icon size={24} />
                  </div>
                  <span className="dash-card-meta tabular-nums">{service.meta}</span>
                </div>
                <h2>{service.title}</h2>
                <p>{service.desc}</p>
                <button
                  type="button"
                  className="main-button"
                  onClick={() => navigate(service.path)}
                >
                  Open Service <span aria-hidden="true">→</span>
                </button>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}