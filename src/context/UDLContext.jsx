import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
};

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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text) => {
      if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = settings.language === 'su' ? 'id-ID' : 'id-ID';
        utter.rate = settings.dyslexiaFont ? 0.9 : 0.98;
        const voices = window.speechSynthesis.getVoices();
        const idVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('id'));
        if (idVoice) utter.voice = idVoice;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [settings.dyslexiaFont, settings.language]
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
      t,
    }),
    [settings, updateSetting, resetUdl, speak, stopSpeaking, isSpeaking, t]
  );

  return <UDLContext.Provider value={value}>{children}</UDLContext.Provider>;
}

export function useUDL() {
  const ctx = useContext(UDLContext);
  if (!ctx) throw new Error('useUDL must be used within UDLProvider');
  return ctx;
}
