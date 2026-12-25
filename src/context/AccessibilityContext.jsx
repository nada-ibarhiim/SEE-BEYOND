import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authFetch, hasActiveSession } from '../lib/firebase';

const AccessibilityContext = createContext(null);

const FEMALE_AI_VOICES = ['Kore', 'Zephyr'];

const FEMALE_VOICE_PATTERNS = [
  'female',
  'woman',
  'zira',
  'aria',
  'jenny',
  'sonia',
  'libby',
  'ava',
  'emma',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'serena',
  'hazel',
  'susan',
  'linda',
  'catherine',
  'allison',
  'kate',
  'sara',
  'sarah',
  'clara',
  'natasha',
  'salma',
  'zariyah',
  'fatima',
  'amina',
  'laila',
  'noura',
  'hoda',
  'mariam',
  'amal',
  'rana',
  'google uk english female',
  'google us english',
];

const MALE_VOICE_PATTERNS = [
  'male',
  'david',
  'mark',
  'george',
  'daniel',
  'richard',
  'james',
  'ryan',
  'guy',
  'christopher',
  'eric',
  'andrew',
  'brian',
  'roger',
  'steffan',
  'alex',
  'ravi',
  'maged',
  'tarik',
  'naayf',
  'hamed',
  'hamdan',
  'shakir',
  'bassel',
  'google uk english male',
];

function isMaleVoice(nameLower) {
  // Check exact word boundaries so "female" doesn't match "male"
  return MALE_VOICE_PATTERNS.some((pat) => {
    if (pat === 'male') {
      return /\bmale\b/.test(nameLower);
    }
    return nameLower.includes(pat);
  });
}

function isFemaleVoice(nameLower) {
  return FEMALE_VOICE_PATTERNS.some((pat) => nameLower.includes(pat));
}

function pickPreferredFemaleVoice(voices, text) {
  if (!Array.isArray(voices) || voices.length === 0) {
    return { voice: null, isArabic: /[\u0600-\u06FF]/.test(String(text || '')) };
  }

  const isArabic = /[\u0600-\u06FF]/.test(String(text || ''));
  const langPrefix = isArabic ? 'ar' : 'en';

  const sameLang = voices.filter((v) =>
    String(v.lang || '').toLowerCase().startsWith(langPrefix),
  );
  const candidates = sameLang.length > 0 ? sameLang : voices;

  // 1. Strongly prefer explicit female-named voice in matching language
  const namedFemale = candidates.find((v) => {
    const n = String(v.name || '').toLowerCase();
    return isFemaleVoice(n) && !isMaleVoice(n);
  });
  if (namedFemale) return { voice: namedFemale, isArabic };

  // 2. Otherwise pick any non-male voice in matching language
  const nonMale = candidates.find(
    (v) => !isMaleVoice(String(v.name || '').toLowerCase()),
  );
  if (nonMale) return { voice: nonMale, isArabic };

  // 3. Fallback: try any female voice regardless of language tag
  const anyFemale = voices.find((v) => {
    const n = String(v.name || '').toLowerCase();
    return isFemaleVoice(n) && !isMaleVoice(n);
  });
  return { voice: anyFemale || null, isArabic };
}

function getInitialFemaleAiVoice() {
  const saved = localStorage.getItem('seebeyond_aiVoice');
  return saved && FEMALE_AI_VOICES.includes(saved) ? saved : 'Kore';
}

export function AccessibilityProvider({ children }) {
  const [fontSize, setFontSize] = useState(
    () => localStorage.getItem('seebeyond_fontSize') || 'normal',
  );
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem('seebeyond_highContrast') === 'true',
  );
  const [speechRate, setSpeechRate] = useState(() => {
    const saved = Number(localStorage.getItem('seebeyond_speechRate'));
    return Number.isFinite(saved) && saved >= 0.6 && saved <= 1.8 ? saved : 0.95;
  });
  const [aiVoice, setAiVoice] = useState(getInitialFemaleAiVoice);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const audioRef = useRef(null);
  const voicesRef = useRef([]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices() || [];
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('font-large', 'font-xlarge');
    if (fontSize === 'large') html.classList.add('font-large');
    if (fontSize === 'xlarge') html.classList.add('font-xlarge');
    localStorage.setItem('seebeyond_fontSize', fontSize);
  }, [fontSize]);

  useEffect(() => {
    document.body.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('seebeyond_highContrast', String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    localStorage.setItem('seebeyond_speechRate', String(speechRate));
  }, [speechRate]);

  useEffect(() => {
    localStorage.setItem('seebeyond_aiVoice', aiVoice);
  }, [aiVoice]);

  const stopSpeaking = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text, customRate) => {
      if (!text || !String(text).trim()) return;
      stopSpeaking();
      if (!('speechSynthesis' in window)) return;

      const availableVoices =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices() || [];
      const { voice, isArabic } = pickPreferredFemaleVoice(availableVoices, text);

      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = voice?.lang || (isArabic ? 'ar-EG' : 'en-US');
      if (voice) {
        utterance.voice = voice;
        utterance.pitch = isMaleVoice(String(voice.name || '').toLowerCase()) ? 1.18 : 1.05;
      } else {
        utterance.pitch = 1.12;
      }
      utterance.rate = typeof customRate === 'number' ? customRate : speechRate;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [speechRate, stopSpeaking],
  );

  const speakWithAi = useCallback(
    async (text) => {
      if (!text || !String(text).trim()) return;
      stopSpeaking();

      if (!hasActiveSession()) {
        speakText(text);
        return;
      }

      setIsGeneratingAudio(true);
      try {
        const res = await authFetch('/api/ai/tts', {
          method: 'POST',
          body: JSON.stringify({ text: String(text), voiceName: aiVoice }),
        });

        const data = await res.json();
        if (!res.ok || !data.base64Audio) {
          throw new Error(data.error || 'AI voice generation failed.');
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.base64Audio}`);
        audio.playbackRate = speechRate;
        audioRef.current = audio;
        audio.onplay = () => setIsSpeaking(true);
        audio.onended = () => {
          setIsSpeaking(false);
          audioRef.current = null;
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          audioRef.current = null;
        };
        await audio.play();
      } catch (err) {
        console.warn('Falling back to browser speech synthesis:', err);
        speakText(text);
      } finally {
        setIsGeneratingAudio(false);
      }
    },
    [aiVoice, speakText, speechRate, stopSpeaking],
  );

  return (
    <AccessibilityContext.Provider
      value={{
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
        drawerOpen,
        setDrawerOpen,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAccessibility() {
  return useContext(AccessibilityContext);
}