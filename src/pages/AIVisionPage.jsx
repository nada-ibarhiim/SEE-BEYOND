import { useEffect, useRef, useState } from 'react';
import { Camera, Search, Sparkles, Square, Upload, Volume2 } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

export default function AIVisionPage({ user, onLogout, unreadCount = 0 }) {
  const { speakText, speakWithAi, stopSpeaking, isGeneratingAudio } = useAccessibility();

  const [imagePreview, setImagePreview] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMimeType, setImageMimeType] = useState('image/jpeg');
  const [imageName, setImageName] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [description, setDescription] = useState('');
  const [question, setQuestion] = useState('');
  const [qaList, setQaList] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [history, setHistory] = useState([]);

  const imgInputRef = useRef(null);

  const loadHistory = async () => {
    try {
      const res = await authFetch('/api/ai/history?tool=ai_vision');
      if (res.ok) {
        const rows = await res.json();
        setHistory(Array.isArray(rows) ? rows : []);
      }
    } catch {
      // optional history
    }
  };

  useEffect(() => {
    let active = true;
    authFetch('/api/ai/history?tool=ai_vision')
      .then((res) => (res.ok ? res.json() : []))
      .then((rows) => {
        if (active && Array.isArray(rows)) {
          setHistory(rows);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    stopSpeaking();
    setErrorMessage('');
    setImageName(file.name);
    setImageMimeType(file.type || 'image/jpeg');
    setDescription('');
    setQaList([]);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setImagePreview(dataUrl);
      const commaIndex = dataUrl.indexOf(',');
      setImageBase64(commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeImage = async () => {
    if (!imageBase64) return;
    setIsAnalyzing(true);
    setErrorMessage('');
    stopSpeaking();

    try {
      const res = await authFetch('/api/ai/vision', {
        method: 'POST',
        body: JSON.stringify({
          imageName,
          mimeType: imageMimeType,
          base64Data: imageBase64,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze image.');
      }

      setDescription(data.description);
      speakText(data.description);
      loadHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze image.';
      setErrorMessage(msg);
      speakText(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!question.trim() || !imageBase64) return;

    const currentQ = question.trim();
    setQuestion('');
    setIsAsking(true);
    setErrorMessage('');

    try {
      const res = await authFetch('/api/ai/vision', {
        method: 'POST',
        body: JSON.stringify({
          imageName,
          mimeType: imageMimeType,
          base64Data: imageBase64,
          question: currentQ,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to answer your question.');
      }

      const answer = data.answer;
      setQaList((prev) => [...prev, { q: currentQ, a: answer }]);
      speakText(answer);
      loadHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to answer question.';
      setErrorMessage(msg);
      speakText(msg);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">02. IMAGE UNDERSTANDING</span>
            <h1>AI Vision</h1>
            <p className="file-meta">
              Upload any photograph to receive a detailed visual description and ask follow-up questions.
            </p>
          </div>
        </header>

        <div className="service-layout">
          <section className="upload-box" aria-label="Image Upload Area">
            <div className="upload-icon-wrap" aria-hidden="true">
              <Camera size={32} />
            </div>
            <h2>Upload Image to Describe</h2>
            <p>Select a photo from your device to analyze its surroundings, text, and colors.</p>

            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              style={{ display: 'none' }}
            />

            <div className="audio-controls" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="main-button"
                onClick={() => imgInputRef.current?.click()}
              >
                <Upload size={16} aria-hidden="true" />
                <span>Choose Image</span>
              </button>

              <button
                type="button"
                className="a11y-option-btn active"
                disabled={!imageBase64 || isAnalyzing}
                onClick={handleAnalyzeImage}
              >
                <Search size={15} aria-hidden="true" />
                <span>{isAnalyzing ? 'Analyzing...' : 'Analyze Image'}</span>
              </button>
            </div>

            {errorMessage && (
              <p className="error-banner" role="alert" aria-live="assertive">
                {errorMessage}
              </p>
            )}

            {imagePreview && (
              <div style={{ marginTop: '14px', width: '100%', maxWidth: '340px' }}>
                <img
                  src={imagePreview}
                  alt={`Uploaded preview: ${imageName || 'photo'}`}
                  referrerPolicy="no-referrer"
                  style={{
                    width: '100%',
                    maxHeight: '240px',
                    objectFit: 'cover',
                    borderRadius: '14px',
                    border: '1.5px solid var(--border-soft)',
                  }}
                />
                <p className="file-meta" style={{ marginTop: '6px' }}>
                  {imageName}
                </p>
              </div>
            )}
          </section>

          <section className="reader-output-box">
            <h2>AI Description &amp; Follow-up Questions</h2>

            <div className="vision-desc-box" role="status" aria-live="polite">
              {isAnalyzing ? (
                <p className="file-meta">Analyzing visual details with Gemini AI...</p>
              ) : description ? (
                <p style={{ whiteSpace: 'pre-line' }}>{description}</p>
              ) : (
                <p className="file-meta">
                  Upload an image and select &ldquo;Analyze Image&rdquo; to generate a clear visual description.
                </p>
              )}
            </div>

            {description && (
              <div className="audio-controls">
                <button
                  type="button"
                  className="a11y-option-btn active"
                  onClick={() => speakText(description)}
                >
                  <Volume2 size={14} aria-hidden="true" /> Listen
                </button>
                <button
                  type="button"
                  className="a11y-option-btn"
                  disabled={isGeneratingAudio}
                  onClick={() => speakWithAi(description)}
                >
                  <Sparkles size={14} aria-hidden="true" />{' '}
                  {isGeneratingAudio ? 'Preparing...' : 'AI Natural Voice'}
                </button>
                <button
                  type="button"
                  className="a11y-option-btn"
                  onClick={stopSpeaking}
                >
                  <Square size={14} aria-hidden="true" /> Stop Audio
                </button>
              </div>
            )}

            <form onSubmit={handleAskQuestion} className="auth-form" style={{ marginTop: '8px' }}>
              <div className="form-group">
                <label htmlFor="vision-question">Ask a Question About This Image</label>
                <input
                  id="vision-question"
                  type="text"
                  placeholder="e.g., What is on the left side, or what does the label say?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={!imageBase64 || isAsking}
                />
              </div>
              <button
                type="submit"
                className="a11y-option-btn active"
                disabled={!imageBase64 || !question.trim() || isAsking}
              >
                {isAsking ? 'Answering...' : 'Ask AI'}
              </button>
            </form>

            {qaList.length > 0 && (
              <div className="qa-list">
                {qaList.map((item, idx) => (
                  <div key={idx} className="qa-item">
                    <p>
                      <strong>Q:</strong> {item.q}
                    </p>
                    <p style={{ whiteSpace: 'pre-line' }}>
                      <strong>A:</strong> {item.a}
                    </p>
                    <div className="audio-controls" style={{ marginTop: '6px' }}>
                      <button
                        type="button"
                        className="a11y-option-btn"
                        onClick={() => speakText(`Question: ${item.q}. Answer: ${item.a}`)}
                      >
                        <Volume2 size={14} aria-hidden="true" /> Read Answer
                      </button>
                      <button
                        type="button"
                        className="a11y-option-btn"
                        disabled={isGeneratingAudio}
                        onClick={() => speakWithAi(item.a)}
                      >
                        <Sparkles size={14} aria-hidden="true" /> AI Voice
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {history.length > 0 && (
          <section className="reader-output-box" style={{ marginTop: '24px' }} aria-label="Recent Vision Analyses">
            <h2>Recent Vision Analyses</h2>
            <div className="history-grid">
              {history.map((item) => (
                <article key={item.id} className="request-card">
                  <div className="request-card-top">
                    <span className="request-id">{item.fileName}</span>
                    <button
                      type="button"
                      className="a11y-option-btn"
                      onClick={() => speakText(item.outputText)}
                    >
                      <Volume2 size={14} aria-hidden="true" /> Listen
                    </button>
                  </div>
                  <p className="history-preview">
                    {item.outputText.slice(0, 180)}
                    {item.outputText.length > 180 ? '...' : ''}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}