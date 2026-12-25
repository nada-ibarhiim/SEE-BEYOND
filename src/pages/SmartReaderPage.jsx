import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';
import { authFetch } from '../lib/firebase';
import AppTopbar from '../components/AppTopbar';

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export default function SmartReaderPage({ user, onLogout, unreadCount = 0 }) {
  const {
    speakText,
    speakWithAi,
    stopSpeaking,
    speechRate,
    setSpeechRate,
    isGeneratingAudio,
  } = useAccessibility();

  const [fileName, setFileName] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [history, setHistory] = useState([]);

  const fileInputRef = useRef(null);

  const loadHistory = async () => {
    try {
      const res = await authFetch('/api/ai/history?tool=smart_reader');
      if (res.ok) {
        const rows = await res.json();
        setHistory(Array.isArray(rows) ? rows : []);
      }
    } catch {
      // history is optional
    }
  };

  useEffect(() => {
    let active = true;
    authFetch('/api/ai/history?tool=smart_reader')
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

  const processFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    setIsProcessing(true);
    setErrorMessage('');
    setStatusMessage(`Processing "${file.name}"...`);

    try {
      if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
        const text = await file.text();
        const clean = text.trim() || 'No readable text found in this text file.';
        setExtractedText(clean);
        setStatusMessage('Text file loaded and ready to read aloud.');
        speakText('Document loaded. Press Play or AI Voice to listen.');
      } else {
        const base64Data = await readFileAsBase64(file);
        const mimeType =
          file.type ||
          (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png');

        const res = await authFetch('/api/ai/ocr', {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType,
            base64Data,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to extract text from document.');
        }

        setExtractedText(data.text);
        setStatusMessage('OCR extraction completed.');
        speakText('Text extraction completed. Press Play or AI Voice to listen.');
        loadHistory();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process file.';
      setErrorMessage(msg);
      setStatusMessage('');
      speakText(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    processFile(file);
  };

  const handlePlay = () => {
    if (!extractedText.trim()) return;
    speakText(extractedText, speechRate);
    setStatusMessage('Playing extracted text aloud.');
  };

  const handlePause = () => {
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setStatusMessage('Audio paused.');
    }
  };

  const handleResume = () => {
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setStatusMessage('Audio resumed.');
    }
  };

  const handleReplay = () => {
    stopSpeaking();
    setTimeout(() => handlePlay(), 80);
  };

  const handleStop = () => {
    stopSpeaking();
    setStatusMessage('Audio stopped.');
  };

  const handleCopyText = async () => {
    if (!extractedText.trim()) return;
    await navigator.clipboard.writeText(extractedText);
    setStatusMessage('Extracted text copied to clipboard.');
  };

  const handleDownloadText = () => {
    if (!extractedText.trim()) return;
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(fileName || 'extracted-text').replace(/\.[^.]+$/, '')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Text downloaded as .txt file.');
  };

  return (
    <div className="service-page">
      <AppTopbar user={user} onLogout={onLogout} unreadCount={unreadCount} />

      <main className="workspace-main">
        <header className="service-topbar">
          <div>
            <span className="section-label">01. OCR &amp; TEXT-TO-SPEECH</span>
            <h1>Smart Reader</h1>
            <p className="file-meta">
              Extract clean text from PDF documents, printed photos, or text files and listen at your pace.
            </p>
          </div>
        </header>

        <div className="service-layout">
          <section
            className="upload-box"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            aria-label="Document Upload Area"
          >
            <div className="upload-icon-wrap" aria-hidden="true">
              <FileText size={32} />
            </div>
            <h2>Upload Document or Image</h2>
            <p>
              Drag and drop a PDF, PNG, JPG, WEBP, or TXT file here, or browse from your device.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              id="smart-reader-input"
            />

            <button
              type="button"
              className="main-button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              <span>{isProcessing ? 'Extracting Text...' : 'Browse Files'}</span>
            </button>

            {fileName && (
              <p className="file-meta">
                Selected file: <strong>{fileName}</strong>
              </p>
            )}
            {statusMessage && (
              <p className="status-banner" role="status" aria-live="polite">
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p className="error-banner" role="alert" aria-live="assertive">
                {errorMessage}
              </p>
            )}
          </section>

          <section className="reader-output-box">
            <h2>Extracted Text &amp; Audio Controls</h2>

            <textarea
              className="extracted-textarea"
              rows={10}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder="Extracted text will appear here after uploading a PDF, image, or text file..."
              aria-label="Extracted Text"
            />

            <div className="audio-controls">
              <button
                type="button"
                className="a11y-option-btn active"
                disabled={!extractedText.trim()}
                onClick={handlePlay}
              >
                <Play size={14} aria-hidden="true" /> Play
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim()}
                onClick={handlePause}
              >
                <Pause size={14} aria-hidden="true" /> Pause
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim()}
                onClick={handleResume}
              >
                Resume
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim()}
                onClick={handleReplay}
              >
                <RotateCcw size={14} aria-hidden="true" /> Replay
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                onClick={handleStop}
              >
                <Square size={14} aria-hidden="true" /> Stop
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim() || isGeneratingAudio}
                onClick={() => speakWithAi(extractedText)}
              >
                <Sparkles size={14} aria-hidden="true" />{' '}
                {isGeneratingAudio ? 'Generating AI Voice...' : 'AI Natural Voice'}
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim()}
                onClick={handleCopyText}
              >
                <Copy size={14} aria-hidden="true" /> Copy
              </button>
              <button
                type="button"
                className="a11y-option-btn"
                disabled={!extractedText.trim()}
                onClick={handleDownloadText}
              >
                <Download size={14} aria-hidden="true" /> Save .txt
              </button>
            </div>

            <div className="speed-control">
              <label htmlFor="reading-speed">
                Reading Speed: <strong className="tabular-nums">{speechRate.toFixed(2)}x</strong>
              </label>
              <input
                id="reading-speed"
                type="range"
                min="0.6"
                max="1.8"
                step="0.05"
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
              />
            </div>
          </section>
        </div>

        {history.length > 0 && (
          <section className="reader-output-box" style={{ marginTop: '24px' }} aria-label="Recent OCR Scans">
            <h2>Recent Document Scans</h2>
            <div className="history-grid">
              {history.map((item) => (
                <article key={item.id} className="request-card">
                  <div className="request-card-top">
                    <span className="request-id">{item.fileName}</span>
                    <button
                      type="button"
                      className="a11y-option-btn"
                      onClick={() => {
                        setFileName(item.fileName);
                        setExtractedText(item.outputText);
                        setStatusMessage(`Loaded "${item.fileName}" from scan history.`);
                      }}
                    >
                      Load Text
                    </button>
                  </div>
                  <p className="history-preview">
                    {item.outputText.slice(0, 160)}
                    {item.outputText.length > 160 ? '...' : ''}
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