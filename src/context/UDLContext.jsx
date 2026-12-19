import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../data/i18n';

const UDL_STORAGE_KEY = 'erapor_udl_settings_v1';
const CLIENT_TTS_CACHE_MAX = 60;

export const DEFAULT_UDL = {
  fontScale: 100,
  autoRead: false,
  theme: 'light', // 'light' | 'dark' | 'contrast'
  dyslexiaFont: false,
  reduceMotion: false,
  simpleMode: false,
  language: 'id', // 'id' | 'su'
  voiceStyle: 'ceria', // 'ceria' (anak laki-laki 5 tahun) | 'lembut' (ramah lembut) | 'alami' (standar)
  mascotHidden: false,
};

function playMascotChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25]; // C5 -> E5 lembut
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.17);
    });
    setTimeout(() => {
      ctx.close?.().catch?.(() => {});
    }, 420);
  } catch {
    // abaikan jika AudioContext tidak tersedia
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
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [lastSpokenText, setLastSpokenText] = useState('');
  const [ttsSource, setTtsSource] = useState(''); // 'gemini' | 'browser' | ''
  const [ttsError, setTtsError] = useState('');

  const voicesRef = useRef([]);
  const audioRef = useRef(null);
  const abortRef = useRef(null);
  const reqIdRef = useRef(0);
  const cacheRef = useRef(new Map()); // key -> blobUrl
  const hideBubbleTimer = useRef(null);
  const geminiDisabledRef = useRef(false); // jika server 503 (GEMINI_API_KEY belum diset), langsung fallback tanpa spam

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
    reqIdRef.current += 1;
    if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsLoadingAudio(false);
    setIsSpeaking(false);
    setSpokenText('');
  }, []);

  const speakBrowserFallback = useCallback(
    (clean, reqId) => {
      if (reqId !== reqIdRef.current) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsLoadingAudio(false);
        setIsSpeaking(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'id-ID';
        const style = settings.voiceStyle || 'ceria';
        // Pitch lebih lembut agar tidak terdengar kaku/chipmunk pada fallback browser
        utter.pitch = style === 'ceria' ? 1.14 : style === 'lembut' ? 1.06 : 1.0;
        utter.rate = settings.dyslexiaFont ? 0.88 : 0.96;

        const available =
          voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
        const bestVoice = pickBestIndonesianVoice(available);
        if (bestVoice) utter.voice = bestVoice;

        utter.onstart = () => {
          if (reqId !== reqIdRef.current) return;
          setIsLoadingAudio(false);
          setIsSpeaking(true);
          setSpokenText(clean);
        };
        utter.onend = () => {
          if (reqId !== reqIdRef.current) return;
          setIsSpeaking(false);
          hideBubbleTimer.current = setTimeout(() => setSpokenText(''), 1400);
        };
        utter.onerror = () => {
          if (reqId !== reqIdRef.current) return;
          setIsLoadingAudio(false);
          setIsSpeaking(false);
          setSpokenText('');
        };
        setIsLoadingAudio(false);
        setIsSpeaking(true);
        setTtsSource('browser');
        window.speechSynthesis.speak(utter);
      } catch {
        setIsLoadingAudio(false);
        setIsSpeaking(false);
      }
    },
    [settings.dyslexiaFont, settings.voiceStyle]
  );

  const playBlobUrl = useCallback(
    (blobUrl, clean, reqId) => {
      if (reqId !== reqIdRef.current) return;
      try {
        const audio = new Audio(blobUrl);
        audio.playbackRate = settings.dyslexiaFont ? 0.92 : 1.0;
        audioRef.current = audio;

        audio.onplay = () => {
          if (reqId !== reqIdRef.current) return;
          setIsLoadingAudio(false);
          setIsSpeaking(true);
          setTtsSource('gemini');
          setTtsError('');
          setSpokenText(clean);
        };
        audio.onended = () => {
          if (reqId !== reqIdRef.current) return;
          audioRef.current = null;
          setIsSpeaking(false);
          hideBubbleTimer.current = setTimeout(() => setSpokenText(''), 1400);
        };
        audio.onerror = () => {
          if (reqId !== reqIdRef.current) return;
          audioRef.current = null;
          speakBrowserFallback(clean, reqId);
        };

        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (reqId !== reqIdRef.current) return;
            audioRef.current = null;
            speakBrowserFallback(clean, reqId);
          });
        }
      } catch {
        speakBrowserFallback(clean, reqId);
      }
    },
    [settings.dyslexiaFont, speakBrowserFallback]
  );

  const speak = useCallback(
    (text) => {
      const clean = String(text || '').trim();
      if (!clean || typeof window === 'undefined') return;

      // Hentikan audio sebelumnya
      if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        } catch {
          // ignore
        }
        audioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      const reqId = reqIdRef.current + 1;
      reqIdRef.current = reqId;
      const style = settings.voiceStyle || 'ceria';
      const cacheKey = `${style}|${clean.slice(0, 450)}`;

      setLastSpokenText(clean);
      setSpokenText(clean);
      if (!settings.reduceMotion) playMascotChime();

      // 1. Cek cache lokal browser dulu (instan, 0 ms)
      if (cacheRef.current.has(cacheKey)) {
        playBlobUrl(cacheRef.current.get(cacheKey), clean, reqId);
        return;
      }

      // 2. Jika offline atau server belum mengaktifkan GEMINI_API_KEY, pakai fallback browser
      if (
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        geminiDisabledRef.current
      ) {
        speakBrowserFallback(clean, reqId);
        return;
      }

      // 3. Minta audio natural Gemini TTS dari server (/api/tts)
      setIsLoadingAudio(true);
      setIsSpeaking(false);
      const controller = new AbortController();
      abortRef.current = controller;

      fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean.slice(0, 450), voiceStyle: style }),
        signal: controller.signal,
      })
        .then(async (resp) => {
          if (reqId !== reqIdRef.current) return;
          if (resp.status === 503) {
            geminiDisabledRef.current = true;
            setTtsError('GEMINI_API_KEY belum diatur di server.');
            speakBrowserFallback(clean, reqId);
            return;
          }
          if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            setTtsError(errJson?.error || `Gemini TTS error (${resp.status})`);
            speakBrowserFallback(clean, reqId);
            return;
          }
          const blob = await resp.blob();
          if (reqId !== reqIdRef.current) return;
          if (!blob || blob.size < 100) {
            speakBrowserFallback(clean, reqId);
            return;
          }
          const blobUrl = URL.createObjectURL(blob);
          if (cacheRef.current.size >= CLIENT_TTS_CACHE_MAX) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey) {
              const oldUrl = cacheRef.current.get(oldestKey);
              cacheRef.current.delete(oldestKey);
              try {
                URL.revokeObjectURL(oldUrl);
              } catch {
                // ignore
              }
            }
          }
          cacheRef.current.set(cacheKey, blobUrl);
          playBlobUrl(blobUrl, clean, reqId);
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || reqId !== reqIdRef.current) return;
          speakBrowserFallback(clean, reqId);
        });
    },
    [settings.voiceStyle, settings.reduceMotion, playBlobUrl, speakBrowserFallback]
  );

  useEffect(
    () => () => {
      if (hideBubbleTimer.current) clearTimeout(hideBubbleTimer.current);
      if (abortRef.current) abortRef.current.abort();
      if (audioRef.current) audioRef.current.pause();
      for (const url of cacheRef.current.values()) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      }
      cacheRef.current.clear();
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
      isLoadingAudio,
      spokenText,
      lastSpokenText,
      ttsSource,
      ttsError,
      t,
    }),
    [
      settings,
      updateSetting,
      resetUdl,
      speak,
      stopSpeaking,
      isSpeaking,
      isLoadingAudio,
      spokenText,
      lastSpokenText,
      ttsSource,
      ttsError,
      t,
    ]
  );

  return <UDLContext.Provider value={value}>{children}</UDLContext.Provider>;
}

export function useUDL() {
  const ctx = useContext(UDLContext);
  if (!ctx) throw new Error('useUDL must be used within UDLProvider');
  return ctx;
}
