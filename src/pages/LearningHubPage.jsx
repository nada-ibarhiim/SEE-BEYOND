import { useEffect, useState } from 'react';
import { CheckCircle, PlusCircle, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

export default function LearningHubPage({ user, onLogout, unreadCount = 0 }) {
  const { speakText, speakWithAi, stopSpeaking, isGeneratingAudio } = useAccessibility();

  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [chosenOption, setChosenOption] = useState(null);
  const [quizResult, setQuizResult] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newLevel, setNewLevel] = useState('Beginner · Audio Guide');
  const [newDuration, setNewDuration] = useState('5 min listen');
  const [newSummary, setNewSummary] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [correctIndex, setCorrectIndex] = useState(0);
  const [createdMsg, setCreatedMsg] = useState('');
  const [publishing, setPublishing] = useState(false);

  const canManageCourses = user?.role === 'trainer' || user?.role === 'admin';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/lessons');
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load lessons.');
        }
        const list = Array.isArray(data) ? data : [];
        setLessons(list);
        if (list.length > 0) {
          setSelectedId((prev) =>
            prev && list.some((l) => l.id === prev) ? prev : list[0].id,
          );
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to load lessons.');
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

  const activeLesson = lessons.find((item) => item.id === selectedId) || lessons[0] || null;
  const completedCount = lessons.filter((l) => l.completed).length;

  const handleSelectLesson = (lesson) => {
    setSelectedId(lesson.id);
    setChosenOption(lesson.selectedOption ?? null);
    setQuizResult('');
    speakText(`${lesson.title}. ${lesson.summary}`);
  };

  const handleCheckAnswer = async (idx) => {
    if (!activeLesson) return;
    setChosenOption(idx);
    const isCorrect = idx === activeLesson.correctIndex;
    const msg = isCorrect
      ? 'Great job! That answer is correct and your progress has been saved.'
      : 'Not quite. Listen to the lesson summary and try again.';
    setQuizResult(msg);
    speakText(msg);

    try {
      const res = await authFetch(`/api/lessons/${activeLesson.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ selectedOption: idx, isCorrect }),
      });
      if (res.ok) {
        setLessons((prev) =>
          prev.map((l) =>
            l.id === activeLesson.id
              ? { ...l, completed: isCorrect || l.completed, selectedOption: idx }
              : l,
          ),
        );
      }
    } catch {
      // non-fatal
    }
  };

  const handleAddLesson = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;
    setPublishing(true);
    setErrorMessage('');
    setCreatedMsg('');

    const customOptions = [optionA, optionB, optionC].map((s) => s.trim()).filter(Boolean);

    try {
      const res = await authFetch('/api/lessons', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle.trim(),
          level: newLevel.trim() || 'Beginner · Audio Guide',
          duration: newDuration.trim() || '5 min listen',
          summary: newSummary.trim(),
          question: newQuestion.trim() || undefined,
          options: customOptions.length >= 2 ? customOptions : undefined,
          correctIndex,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish lesson.');
      }

      setLessons((prev) => [...prev, data]);
      setSelectedId(data.id);
      setChosenOption(null);
      setQuizResult('');
      setNewTitle('');
      setNewSummary('');
      setNewQuestion('');
      setOptionA('');
      setOptionB('');
      setOptionC('');
      setCorrectIndex(0);

      const msg = `Lesson "${data.title}" published to Learning Hub.`;
      setCreatedMsg(msg);
      speakText(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to publish lesson.';
      setErrorMessage(msg);
      speakText(msg);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteLesson = async (lessonId) => {
    setErrorMessage('');
    try {
      const res = await authFetch(`/api/lessons/${lessonId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to delete lesson.');
      }
      const nextLessons = lessons.filter((l) => l.id !== lessonId);
      setLessons(nextLessons);
      if (selectedId === lessonId) {
        setSelectedId(nextLessons[0]?.id ?? null);
      }
      speakText('Lesson deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">04. AUDIO COURSES &amp; QUIZZES</span>
            <h1>Learning Hub</h1>
            <p className="file-meta tabular-nums">
              Progress: {completedCount} of {lessons.length} lessons completed
            </p>
          </div>
        </header>

        {errorMessage && (
          <div className="error-banner" role="alert" aria-live="assertive" style={{ marginBottom: '20px' }}>
            {errorMessage}
          </div>
        )}

        <div className="service-layout">
          <section className="reader-output-box" aria-label="Lessons and Quiz">
            <div className="section-header-row">
              <h2>
                Audio Lessons (<span className="tabular-nums">{lessons.length}</span>)
              </h2>
              <button type="button" className="a11y-option-btn" onClick={stopSpeaking}>
                <Square size={14} aria-hidden="true" /> Stop Audio
              </button>
            </div>

            {loading ? (
              <p className="file-meta">Loading lessons...</p>
            ) : lessons.length === 0 ? (
              <div className="empty-state">
                <p>No lessons have been published yet.</p>
              </div>
            ) : (
              <>
                <div className="audio-controls">
                  {lessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      className={`a11y-option-btn ${lesson.id === activeLesson?.id ? 'active' : ''}`}
                      onClick={() => handleSelectLesson(lesson)}
                    >
                      {lesson.completed && (
                        <CheckCircle size={14} aria-label="Completed" />
                      )}
                      <span>{lesson.title}</span>
                    </button>
                  ))}
                </div>

                {activeLesson && (
                  <>
                    <article className="request-card" style={{ marginTop: '6px' }}>
                      <div className="request-card-top">
                        <span className="request-id">{activeLesson.level}</span>
                        <span className="status-badge status-accepted tabular-nums">
                          {activeLesson.duration}
                        </span>
                      </div>
                      <h3>{activeLesson.title}</h3>
                      <p>{activeLesson.summary}</p>

                      <div className="audio-controls" style={{ marginTop: '6px' }}>
                        <button
                          type="button"
                          className="a11y-option-btn active"
                          onClick={() =>
                            speakText(`${activeLesson.title}. ${activeLesson.summary}`)
                          }
                        >
                          <Volume2 size={14} aria-hidden="true" /> Listen
                        </button>
                        <button
                          type="button"
                          className="a11y-option-btn"
                          disabled={isGeneratingAudio}
                          onClick={() =>
                            speakWithAi(`${activeLesson.title}. ${activeLesson.summary}`)
                          }
                        >
                          <Sparkles size={14} aria-hidden="true" />{' '}
                          {isGeneratingAudio ? 'Preparing...' : 'AI Natural Voice'}
                        </button>
                        {canManageCourses && (
                          <button
                            type="button"
                            className="a11y-option-btn"
                            onClick={() => handleDeleteLesson(activeLesson.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" /> Delete
                          </button>
                        )}
                      </div>
                    </article>

                    <div className="quiz-box">
                      <h3>Quick Comprehension Check</h3>
                      <p>{activeLesson.question}</p>
                      <div className="audio-controls">
                        {activeLesson.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            className={`a11y-option-btn ${chosenOption === idx ? 'active' : ''}`}
                            onClick={() => handleCheckAnswer(idx)}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {quizResult && (
                        <p className="status-banner" role="status" aria-live="polite">
                          {quizResult}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          <section className="reader-output-box" aria-label="Course Management">
            <h2>{canManageCourses ? 'Publish a New Lesson' : 'Trainer Course Authoring'}</h2>
            {!canManageCourses ? (
              <div className="empty-state">
                <p>
                  Course publishing is reserved for <strong>Trainer</strong> and{' '}
                  <strong>Administrator</strong> roles. You can switch your role from the Dashboard
                  to author and publish accessible lessons.
                </p>
              </div>
            ) : (
              <>
                <p className="file-meta">
                  Create an accessible audio lesson with a comprehension check for learners.
                </p>

                <form onSubmit={handleAddLesson} className="auth-form">
                  <div className="form-group">
                    <label htmlFor="lesson-title">Lesson Title</label>
                    <input
                      id="lesson-title"
                      type="text"
                      required
                      placeholder="e.g., Audio Navigation in Public Spaces"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                    />
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label htmlFor="lesson-level">Track / Level</label>
                      <input
                        id="lesson-level"
                        type="text"
                        value={newLevel}
                        onChange={(e) => setNewLevel(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="lesson-duration">Duration</label>
                      <input
                        id="lesson-duration"
                        type="text"
                        value={newDuration}
                        onChange={(e) => setNewDuration(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="lesson-summary">Lesson Content (Read Aloud)</label>
                    <textarea
                      id="lesson-summary"
                      className="extracted-textarea"
                      rows={4}
                      required
                      placeholder="Write the lesson explanation that will be spoken aloud..."
                      value={newSummary}
                      onChange={(e) => setNewSummary(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="lesson-question">Quiz Question (Optional)</label>
                    <input
                      id="lesson-question"
                      type="text"
                      placeholder="What is the key takeaway from this lesson?"
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="opt-a">Quiz Choices (Optional)</label>
                    <input
                      id="opt-a"
                      type="text"
                      placeholder="Choice 1"
                      value={optionA}
                      onChange={(e) => setOptionA(e.target.value)}
                    />
                    <input
                      id="opt-b"
                      type="text"
                      placeholder="Choice 2"
                      value={optionB}
                      onChange={(e) => setOptionB(e.target.value)}
                    />
                    <input
                      id="opt-c"
                      type="text"
                      placeholder="Choice 3"
                      value={optionC}
                      onChange={(e) => setOptionC(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="correct-idx">Correct Choice</label>
                    <select
                      id="correct-idx"
                      value={correctIndex}
                      onChange={(e) => setCorrectIndex(Number(e.target.value))}
                    >
                      <option value={0}>Choice 1</option>
                      <option value={1}>Choice 2</option>
                      <option value={2}>Choice 3</option>
                    </select>
                  </div>

                  <button type="submit" className="main-button" disabled={publishing}>
                    <PlusCircle size={16} aria-hidden="true" />
                    <span>{publishing ? 'Publishing...' : 'Publish Lesson'}</span>
                  </button>
                </form>

                {createdMsg && (
                  <p className="status-banner" role="status" aria-live="polite">
                    {createdMsg}
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}