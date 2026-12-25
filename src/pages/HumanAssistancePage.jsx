import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Handshake, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

export default function HumanAssistancePage({
  user,
  onLogout,
  unreadCount = 0,
  onNotificationsChanged,
}) {
  const { speakText, stopSpeaking } = useAccessibility();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [category, setCategory] = useState('Document & Labels');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/requests');
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load help requests.');
        }
        setRequests(Array.isArray(data) ? data : []);
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to load requests.');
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

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!title.trim() || !details.trim()) return;
    setSubmitting(true);
    setErrorMessage('');
    setFeedback('');

    try {
      const res = await authFetch('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title: title.trim(),
          details: details.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit help request.');
      }

      setRequests((prev) => [data, ...prev]);
      setTitle('');
      setDetails('');
      const msg = `Help request "${data.title}" submitted to volunteers.`;
      setFeedback(msg);
      speakText(msg);
      if (onNotificationsChanged) onNotificationsChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create request.';
      setErrorMessage(msg);
      speakText(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (reqItem, nextStatus) => {
    setErrorMessage('');
    setFeedback('');
    try {
      const res = await authFetch(`/api/requests/${reqItem.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to update request status.');
      }

      setRequests((prev) =>
        prev.map((item) => (item.id === data.id ? data : item)),
      );
      const msg = `Request ${data.code} updated to ${nextStatus}.`;
      setFeedback(msg);
      speakText(msg);
      if (onNotificationsChanged) onNotificationsChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update status.';
      setErrorMessage(msg);
      speakText(msg);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const matchesStatus = statusFilter === 'All' || req.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        req.title.toLowerCase().includes(q) ||
        req.details.toLowerCase().includes(q) ||
        req.category.toLowerCase().includes(q) ||
        req.code.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [requests, statusFilter, searchQuery]);

  const canAccept = user?.role === 'volunteer' || user?.role === 'admin';

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">03. VOLUNTEER SUPPORT</span>
            <h1>Human Assistance</h1>
            <p className="file-meta">
              {canAccept
                ? 'Volunteer / Admin mode active: you can claim open requests and guide sessions to completion.'
                : 'Submit real-time help requests so an available volunteer can assist you.'}
            </p>
          </div>
        </header>

        <div className="service-layout">
          <section className="reader-output-box" aria-label="Create Help Request">
            <h2>Request Real-Time Assistance</h2>
            <p className="file-meta">
              Describe what you need help reading, verifying, or navigating.
            </p>

            <form onSubmit={handleCreateRequest} className="auth-form">
              <div className="form-group">
                <label htmlFor="help-category">Assistance Category</label>
                <select
                  id="help-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Document & Labels">Document &amp; Labels</option>
                  <option value="Navigation & Surroundings">Navigation &amp; Surroundings</option>
                  <option value="Daily Tasks">Daily Tasks</option>
                  <option value="Learning & Study">Learning &amp; Study</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="help-title">Request Title</label>
                <input
                  id="help-title"
                  type="text"
                  required
                  placeholder="e.g., Check medicine dosage or bus platform"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="help-details">Details</label>
                <textarea
                  id="help-details"
                  className="extracted-textarea"
                  rows={4}
                  required
                  placeholder="Describe the support you need right now..."
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />
              </div>

              <button type="submit" className="main-button" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Send Help Request'}{' '}
                <span aria-hidden="true">→</span>
              </button>
            </form>

            {feedback && (
              <p className="status-banner" role="status" aria-live="polite">
                {feedback}
              </p>
            )}
            {errorMessage && (
              <p className="error-banner" role="alert" aria-live="assertive">
                {errorMessage}
              </p>
            )}
          </section>

          <section className="reader-output-box" aria-label="Active Help Requests">
            <div className="section-header-row">
              <h2>
                Requests Queue (<span className="tabular-nums">{filteredRequests.length}</span>)
              </h2>
              <button
                type="button"
                className="a11y-option-btn"
                onClick={stopSpeaking}
              >
                <Square size={14} aria-hidden="true" /> Stop Audio
              </button>
            </div>

            <div className="filter-toolbar">
              <div className="segmented-tabs" role="tablist" aria-label="Filter requests by status">
                {['All', 'Pending', 'Accepted', 'Completed'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === tab}
                    className={`segmented-tab ${statusFilter === tab ? 'active' : ''}`}
                    onClick={() => setStatusFilter(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <input
                type="search"
                className="search-input"
                aria-label="Search help requests"
                placeholder="Search requests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {loading ? (
              <p className="file-meta">Loading help requests...</p>
            ) : filteredRequests.length === 0 ? (
              <div className="empty-state">
                <p>No help requests match the current filter.</p>
              </div>
            ) : (
              <div className="qa-list">
                {filteredRequests.map((req) => {
                  const isRequester = req.requesterId === user?.id;
                  const isAssignedVolunteer = req.volunteerId === user?.id;
                  const canComplete =
                    req.status !== 'Completed' &&
                    (user?.role === 'admin' ||
                      user?.role === 'volunteer' ||
                      isRequester ||
                      isAssignedVolunteer);
                  const canReopen =
                    req.status !== 'Pending' &&
                    (user?.role === 'admin' || isRequester);

                  return (
                    <article key={req.id} className="request-card">
                      <div className="request-card-top">
                        <span className="request-id tabular-nums">
                          {req.code} · {req.category}
                        </span>
                        <span
                          className={`status-badge status-${req.status.toLowerCase()}`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <h3>{req.title}</h3>
                      <p>{req.details}</p>
                      <p className="file-meta">
                        <strong>Requester:</strong> {req.requesterName} ·{' '}
                        <strong>Volunteer:</strong> {req.volunteerName || 'Unassigned'}
                      </p>
                      {req.note && <p className="file-meta">{req.note}</p>}

                      <div className="audio-controls" style={{ marginTop: '6px' }}>
                        <button
                          type="button"
                          className="a11y-option-btn"
                          onClick={() =>
                            speakText(
                              `Request ${req.code}: ${req.title}. Status is ${req.status}. ${req.details}`,
                            )
                          }
                        >
                          <Volume2 size={14} aria-hidden="true" /> Listen
                        </button>

                        {req.status === 'Pending' && canAccept && (
                          <button
                            type="button"
                            className="a11y-option-btn active"
                            onClick={() => handleStatusChange(req, 'Accepted')}
                          >
                            <Handshake size={14} aria-hidden="true" /> Accept Request
                          </button>
                        )}

                        {canComplete && (
                          <button
                            type="button"
                            className="a11y-option-btn"
                            onClick={() => handleStatusChange(req, 'Completed')}
                          >
                            <CheckCircle size={14} aria-hidden="true" /> Mark Completed
                          </button>
                        )}

                        {canReopen && (
                          <button
                            type="button"
                            className="a11y-option-btn"
                            onClick={() => handleStatusChange(req, 'Pending')}
                          >
                            <RotateCcw size={14} aria-hidden="true" /> Reopen
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}