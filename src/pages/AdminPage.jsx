import { useEffect, useState } from 'react';
import { Shield, Volume2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

export default function AdminPage({ user, onLogout, unreadCount = 0 }) {
  const { speakText } = useAccessibility();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(user?.role === 'admin');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/admin/overview');
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load admin overview.');
        }
        setOverview(data);
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Access denied.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  const handleUserRoleChange = async (targetUser, nextRole) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await authFetch(`/api/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update user role.');
      }

      setOverview((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === data.user.id ? data.user : u,
              ),
            }
          : prev,
      );
      const msg = `Updated ${targetUser.name}'s role to ${nextRole}.`;
      setStatusMessage(msg);
      speakText(msg);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">06. ADMINISTRATION</span>
            <h1>Admin Control Center</h1>
            <p className="file-meta">
              Manage platform members, role permissions, and community support activity.
            </p>
          </div>
        </header>

        {user?.role !== 'admin' ? (
          <section className="reader-output-box">
            <div className="empty-state">
              <Shield size={30} aria-hidden="true" />
              <p>Administrator privileges are required to view this page.</p>
            </div>
          </section>
        ) : (
          <>
            {errorMessage && (
              <div className="error-banner" role="alert" style={{ marginBottom: '18px' }}>
                {errorMessage}
              </div>
            )}
            {statusMessage && (
              <div className="status-banner" role="status" style={{ marginBottom: '18px' }}>
                {statusMessage}
              </div>
            )}

            {loading ? (
              <section className="reader-output-box">
                <p className="file-meta">Loading platform overview...</p>
              </section>
            ) : (
              overview && (
                <>
                  <section className="stats-strip" aria-label="Platform Totals">
                    <article className="stat-card">
                      <span className="stat-label">Registered Members</span>
                      <strong className="stat-value tabular-nums">
                        {overview.stats.totalUsers}
                      </strong>
                    </article>
                    <article className="stat-card">
                      <span className="stat-label">Total Help Requests</span>
                      <strong className="stat-value tabular-nums">
                        {overview.stats.totalRequests}
                      </strong>
                    </article>
                    <article className="stat-card">
                      <span className="stat-label">Pending Requests</span>
                      <strong className="stat-value tabular-nums">
                        {overview.stats.pendingRequests}
                      </strong>
                    </article>
                    <article className="stat-card">
                      <span className="stat-label">Published Lessons</span>
                      <strong className="stat-value tabular-nums">
                        {overview.stats.totalLessons}
                      </strong>
                    </article>
                  </section>

                  <section className="reader-output-box" style={{ marginTop: '24px' }}>
                    <div className="section-header-row">
                      <h2>User Accounts &amp; Roles</h2>
                      <button
                        type="button"
                        className="a11y-option-btn"
                        onClick={() =>
                          speakText(
                            `Admin summary: ${overview.stats.totalUsers} members, ${overview.stats.totalRequests} help requests with ${overview.stats.pendingRequests} pending, and ${overview.stats.totalLessons} lessons.`,
                          )
                        }
                      >
                        <Volume2 size={14} aria-hidden="true" /> Read Summary
                      </button>
                    </div>

                    <div className="table-scroll">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Joined</th>
                            <th>Role</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overview.users.map((member) => (
                            <tr key={member.id}>
                              <td>{member.name}</td>
                              <td>{member.email}</td>
                              <td className="tabular-nums">
                                {new Date(member.createdAt).toLocaleDateString()}
                              </td>
                              <td>
                                <select
                                  aria-label={`Role for ${member.name}`}
                                  className="a11y-select"
                                  value={member.role}
                                  onChange={(e) =>
                                    handleUserRoleChange(member, e.target.value)
                                  }
                                >
                                  <option value="user">user</option>
                                  <option value="volunteer">volunteer</option>
                                  <option value="trainer">trainer</option>
                                  <option value="admin">admin</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )
            )}
          </>
        )}
      </main>
    </div>
  );
}
