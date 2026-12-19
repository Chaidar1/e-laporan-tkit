import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';

const UDL_STORAGE_KEY = 'erapor_udl_settings_v1';

export const DEFAULT_UDL = {
  fontScale: 100,
  autoRead: false,
  theme: 'light', // 'light' | 'dark' | 'contrast'
  dyslexiaFont: false,
  reduceMotion: false,
  simpleMode: false,
  language: 'id', // 'id' | 'su'
  voiceStyle: 'ceria', // 'ceria' (suara maskot anak ceria) | 'lembut' (ramah lembut) | 'alami' (standar)
  mascotHidden: false,
};

function playMascotChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25]; // C5 -> E5 ceria lembut
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.065, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.18);
    });
    setTimeout(() => {
      ctx.close?.().catch?.(() => {});
    }, 450);
  } catch {
    // abaikan jika audio context tidak tersedia
  }
}

function pickBestIndonesianVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const idVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
  if (idVoices.length === 0) return null;

  const preferredPatterns = [
    /gadis/i,
    /google bahasa indonesia/i,
    /damayanti/i,
    /natural/i,
    /google/i,
    /female|perempuan/i,
  ];
  for (const pat of preferredPatterns) {
    const found = idVoices.find((v) => pat.test(v.name || ''));
    if (found) return found;
  }
  return idVoices[0];
}

const UDLContext = createContext(null);

export function UDLProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(UDL_STORAGE_KEY);
      if (saved) return { ...DEFAULT_UDL, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_UDL;
  });

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [lastSpokenText, setLastSpokenText] = useState('');
  const voicesRef = useRef([]);
  const hideBubbleTimer = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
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
    try {
      localStorage.setItem(UDL_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.dyslexia = settings.dyslexiaFont ? 'true' : 'false';
    root.dataset.reduceMotion = settings.reduceMotion ? 'true' : 'false';
    root.dataset.simpleMode = settings.simpleMode ? 'true' : 'false';
    root.style.setProperty('--udl-scale', String(settings.fontScale / 100));
  }, [settings]);

  const stopSpeaking = useCallback(() => {
    if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpokenText('');
  }, []);

  const speak = useCallback(
    (text) => {
      const clean = String(text || '').trim();
      if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
        window.speechSynthesis.cancel();
        if (!settings.reduceMotion) playMascotChime();

        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'id-ID';

        // Profil suara maskot karakter TK IT yang ceria, hangat, dan jelas
        const style = settings.voiceStyle || 'ceria';
        if (style === 'ceria') {
          utter.pitch = 1.32;
          utter.rate = settings.dyslexiaFont ? 0.88 : 0.96;
        } else if (style === 'lembut') {
          utter.pitch = 1.12;
          utter.rate = settings.dyslexiaFont ? 0.86 : 0.93;
        } else {
          utter.pitch = 1.0;
          utter.rate = settings.dyslexiaFont ? 0.9 : 0.98;
        }

        const available = voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
        const bestVoice = pickBestIndonesianVoice(available);
        if (bestVoice) utter.voice = bestVoice;

        setSpokenText(clean);
        setLastSpokenText(clean);
        setIsSpeaking(true);

        utter.onstart = () => {
          setIsSpeaking(true);
          setSpokenText(clean);
        };
        utter.onend = () => {
          setIsSpeaking(false);
          hideBubbleTimer.current = setTimeout(() => setSpokenText(''), 1400);
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          setSpokenText('');
        };

        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
        setSpokenText('');
      }
    },
    [settings.dyslexiaFont, settings.voiceStyle, settings.reduceMotion]
  );

  useEffect(
    () => () => {
      if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
    },
    []
  );

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetUdl = useCallback(() => {
    setSettings(DEFAULT_UDL);
  }, []);

  const t = useMemo(() => TRANSLATIONS[settings.language] || TRANSLATIONS.id, [settings.language]);

  const value = useMemo(
    () => ({
      settings,
      updateSetting,
      resetUdl,
      speak,
      stopSpeaking,
      isSpeaking,
      spokenText,
      lastSpokenText,
      t,
    }),
    [settings, updateSetting, resetUdl, speak, stopSpeaking, isSpeaking, spokenText, lastSpokenText, t]
  );

  return <UDLContext.Provider value={value}>{children}</UDLContext.Provider>;
}

export function useUDL() {
  const ctx = useContext(UDLContext);
  if (!ctx) throw new Error('useUDL must be used within UDLProvider');
  return ctx;
}
