import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Eye,
  GraduationCap,
  Handshake,
  Shield,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { resolveApiUrl, setActiveRole } from '../lib/firebase';

const ROLES = [
  {
    id: 'user',
    title: 'Visually Impaired User',
    badge: 'Explore & Assist',
    desc: 'Use Smart Reader OCR, AI Vision scene descriptions, Audio Learning Hub, and submit live help requests.',
    icon: Eye,
  },
  {
    id: 'volunteer',
    title: 'Volunteer',
    badge: 'Support Community',
    desc: 'View open assistance requests, accept tasks from users, and mark requests as completed.',
    icon: Handshake,
  },
  {
    id: 'trainer',
    title: 'Trainer / Content Creator',
    badge: 'Teach & Publish',
    desc: 'Create new accessible audio courses, write comprehension quizzes, and manage Learning Hub content.',
    icon: GraduationCap,
  },
  {
    id: 'admin',
    title: 'Administrator',
    badge: 'Full Access',
    desc: 'Open the Admin Control Center, review platform activity metrics, and manage user roles.',
    icon: Shield,
  },
];

export default function AuthPage({ user, onProfileSynced }) {
  const [selectedRole, setSelectedRole] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { speakText, drawerOpen, setDrawerOpen } = useAccessibility();

  const handleEnterWithRole = async (roleId) => {
    setError('');
    setSelectedRole(roleId);

    try {
      setActiveRole(roleId);
      const res = await fetch(resolveApiUrl('/api/auth/sync'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SeeBeyond-Role': roleId,
        },
        body: JSON.stringify({ requestedRole: roleId }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Backend API server is not reachable from this static host. Configure VITE_API_BASE_URL pointing to your hosted server.ts backend.',
        );
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not enter workspace. Please try again.');
      }

      if (onProfileSynced) {
        onProfileSynced(data.user);
      }

      const roleMeta = ROLES.find((r) => r.id === roleId);
      speakText(
        `Entering SEE BEYOND as ${roleMeta?.title || data.user.name}. Redirecting to your dashboard.`,
      );
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to enter workspace right now.';
      setError(msg);
      speakText(msg);
      setSelectedRole('');
    }
  };

  return (
    <main className="auth-container">
      <div className="auth-card role-picker-card">
        <div className="auth-card-top">
          <button
            type="button"
            className="back-link"
            onClick={() => navigate('/')}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            className={`a11y-option-btn ${drawerOpen ? 'active' : ''}`}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
          >
            <Accessibility size={15} aria-hidden="true" />
            <span>Accessibility</span>
          </button>
        </div>

        <span className="section-label">SEE BEYOND · NO LOGIN REQUIRED</span>
        <h1 className="auth-heading">Choose Your Role to Start</h1>
        <p className="auth-subtitle">
          Select any role below to explore SEE BEYOND right away—no sign-in or password
          required. You can switch between roles at any time from your dashboard.
        </p>

        {error && (
          <div className="error-banner" role="alert" aria-live="assertive">
            {error}
          </div>
        )}

        <div className="role-cards-grid" role="list" aria-label="Available account roles">
          {ROLES.map((roleItem) => {
            const Icon = roleItem.icon;
            const isEntering = selectedRole === roleItem.id;
            const isCurrent = user?.role === roleItem.id;

            return (
              <button
                key={roleItem.id}
                type="button"
                role="listitem"
                className={`role-card-item ${isCurrent ? 'is-current' : ''}`}
                disabled={Boolean(selectedRole)}
                onClick={() => handleEnterWithRole(roleItem.id)}
              >
                <div className="role-card-top">
                  <div className="role-card-icon" aria-hidden="true">
                    <Icon size={22} />
                  </div>
                  <span className="role-card-badge">
                    {isCurrent ? 'Active Role' : roleItem.badge}
                  </span>
                </div>
                <h2 className="role-card-title">{roleItem.title}</h2>
                <p className="role-card-desc">{roleItem.desc}</p>
                <span className="role-card-cta">
                  <span>
                    {isEntering ? 'Entering workspace...' : `Enter as ${roleItem.title}`}
                  </span>
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}