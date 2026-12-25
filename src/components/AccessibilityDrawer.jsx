import { Volume2, Square, Sparkles, X } from 'lucide-react';
import { useAccessibility } from '../context/AccessibilityContext';

export default function AccessibilityDrawer({ isOpen, onClose }) {
  const ctx = useAccessibility();
  const open = typeof isOpen === 'boolean' ? isOpen : ctx.drawerOpen;
  const handleClose = onClose || (() => ctx.setDrawerOpen(false));

  const {
    fontSize,
    setFontSize,
    highContrast,
    setHighContrast,
    speechRate,
    setSpeechRate,
    aiVoice,
    setAiVoice,
    isSpeaking,
    isGeneratingAudio,
    speakText,
    speakWithAi,
    stopSpeaking,
  } = ctx;

  if (!open) return null;

  const getMainText = () => {
    const mainEl = document.querySelector('main') || document.querySelector('.website, .dash-page, .service-page');
    return (mainEl?.innerText || document.body.innerText || '').slice(0, 2500);
  };

  const handleReadPage = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speakText(getMainText());
  };

  const handleReadPageWithAi = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speakWithAi(getMainText());
  };

  return (
    <aside className="a11y-drawer" role="dialog" aria-label="Accessibility Settings">
      <div className="a11y-drawer-header">
        <h3>Accessibility Settings</h3>
        <button
          type="button"
          className="a11y-option-btn"
          aria-label="Close accessibility settings"
          onClick={handleClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="a11y-control">
        <span>Text Size</span>
        <div className="a11y-btn-group" role="group" aria-label="Text size">
          <button
            type="button"
            className={`a11y-option-btn ${fontSize === 'normal' ? 'active' : ''}`}
            onClick={() => setFontSize('normal')}
          >
            A
          </button>
          <button
            type="button"
            className={`a11y-option-btn ${fontSize === 'large' ? 'active' : ''}`}
            onClick={() => setFontSize('large')}
          >
            A+
          </button>
          <button
            type="button"
            className={`a11y-option-btn ${fontSize === 'xlarge' ? 'active' : ''}`}
            onClick={() => setFontSize('xlarge')}
          >
            A++
          </button>
        </div>
      </div>

      <div className="a11y-control">
        <span>High Contrast</span>
        <button
          type="button"
          className={`a11y-option-btn ${highContrast ? 'active' : ''}`}
          aria-pressed={highContrast}
          onClick={() => setHighContrast(!highContrast)}
        >
          {highContrast ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="a11y-control-stack">
        <div className="a11y-control">
          <label htmlFor="global-speech-rate">Speech Speed</label>
          <strong className="tabular-nums">{speechRate.toFixed(2)}x</strong>
        </div>
        <input
          id="global-speech-rate"
          type="range"
          min="0.6"
          max="1.8"
          step="0.05"
          value={speechRate}
          onChange={(e) => setSpeechRate(Number(e.target.value))}
        />
      </div>

      <div className="a11y-control">
        <label htmlFor="global-ai-voice">AI Voice</label>
        <select
          id="global-ai-voice"
          className="a11y-select"
          value={aiVoice}
          onChange={(e) => setAiVoice(e.target.value)}
        >
          <option value="Kore">Kore (Female · Warm)</option>
          <option value="Zephyr">Zephyr (Female · Gentle)</option>
        </select>
      </div>

      <div className="a11y-control-stack">
        <span>Voice Reader</span>
        <div className="a11y-btn-group" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`a11y-option-btn ${isSpeaking ? 'active' : ''}`}
            onClick={handleReadPage}
          >
            {isSpeaking ? (
              <>
                <Square size={14} aria-hidden="true" /> Stop
              </>
            ) : (
              <>
                <Volume2 size={14} aria-hidden="true" /> Read Page
              </>
            )}
          </button>
          <button
            type="button"
            className="a11y-option-btn"
            disabled={isGeneratingAudio}
            onClick={handleReadPageWithAi}
          >
            <Sparkles size={14} aria-hidden="true" />{' '}
            {isGeneratingAudio ? 'Preparing...' : 'AI Narrator'}
          </button>
        </div>
      </div>
    </aside>
  );
}