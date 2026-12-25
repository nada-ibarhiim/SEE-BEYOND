import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, Square, Volume2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

export default function NotificationsPage({
  user,
  onLogout,
  unreadCount = 0,
  onNotificationsChanged,
}) {
  const { speakText, stopSpeaking } = useAccessibility();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/notifications');
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load notifications.');
        }
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load notifications.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const handleMarkRead = async (id) => {
    try {
      const res = await authFetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
        if (onNotificationsChanged) onNotificationsChanged();
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await authFetch('/api/notifications/read-all', {
        method: 'PATCH',
      });
      if (res.ok) {
        const updated = await res.json();
        setItems(Array.isArray(updated) ? updated : []);
        if (onNotificationsChanged) onNotificationsChanged();
        speakText('All notifications marked as read.');
      }
    } catch {
      // ignore
    }
  };

  const visibleItems =
    filter === 'unread' ? items.filter((n) => !n.isRead) : items;

  const handleReadAllAloud = () => {
    if (visibleItems.length === 0) {
      speakText('You have no notifications in this view.');
      return;
    }
    const summary = visibleItems
      .slice(0, 6)
      .map((n) => `${n.title}. ${n.message}`)
      .join(' ');
    speakText(summary);
  };

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">05. COMMUNICATION &amp; UPDATES</span>
            <h1>Notifications</h1>
            <p className="file-meta tabular-nums">
              {unreadCount} unread updates across your account and help requests
            </p>
          </div>
        </header>

        <section className="reader-output-box" aria-label="Notifications List">
          <div className="section-header-row">
            <div className="segmented-tabs" role="tablist" aria-label="Filter notifications">
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                className={`segmented-tab ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'unread'}
                className={`segmented-tab ${filter === 'unread' ? 'active' : ''}`}
                onClick={() => setFilter('unread')}
              >
                Unread ({items.filter((i) => !i.isRead).length})
              </button>
            </div>

            <div className="audio-controls">
              <button
                type="button"
                className="a11y-option-btn active"
                onClick={handleReadAllAloud}
              >
                <Volume2 size={14} aria-hidden="true" /> Read Updates Aloud
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                onClick={stopSpeaking}
              >
                <Square size={14} aria-hidden="true" /> Stop
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={items.every((n) => n.isRead)}
                onClick={handleMarkAllRead}
              >
                <CheckCheck size={14} aria-hidden="true" /> Mark All Read
              </button>
            </div>
          </div>

          {errorMessage && (
            <div className="error-banner" role="alert">
              {errorMessage}
            </div>
          )}

          {loading ? (
            <p className="file-meta">Loading notifications...</p>
          ) : visibleItems.length === 0 ? (
            <div className="empty-state">
              <Bell size={28} aria-hidden="true" />
              <p>You are all caught up. No notifications to display.</p>
            </div>
          ) : (
            <div className="qa-list">
              {visibleItems.map((notif) => (
                <article
                  key={notif.id}
                  className={`request-card ${notif.isRead ? 'is-read' : 'is-unread'}`}
                >
                  <div className="request-card-top">
                    <span className="request-id">
                      {notif.category} ·{' '}
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                    <span
                      className={`status-badge ${
                        notif.isRead ? 'status-completed' : 'status-pending'
                      }`}
                    >
                      {notif.isRead ? 'Read' : 'Unread'}
                    </span>
                  </div>

                  <h3>{notif.title}</h3>
                  <p>{notif.message}</p>

                  <div className="audio-controls" style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      className="a11y-option-btn"
                      onClick={() => speakText(`${notif.title}. ${notif.message}`)}
                    >
                      <Volume2 size={14} aria-hidden="true" /> Listen
                    </button>
                    {!notif.isRead && (
                      <button
                        type="button"
                        className="a11y-option-btn active"
                        onClick={() => handleMarkRead(notif.id)}
                      >
                        <Check size={14} aria-hidden="true" /> Mark as Read
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
