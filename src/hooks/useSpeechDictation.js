import { useCallback, useEffect, useRef, useState } from 'react';

function mapSpeechError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser Anda.';
    case 'no-speech':
      return 'Suara tidak terdengar. Coba bicara lebih dekat ke mikrofon.';
    case 'audio-capture':
      return 'Mikrofon tidak ditemukan pada perangkat ini.';
    case 'network':
      return 'Koneksi internet diperlukan agar dikte suara berjalan.';
    case 'aborted':
      return '';
    default:
      return 'Dikte suara gagal dimulai. Silakan coba lagi atau ketik manual.';
  }
}

export function useSpeechDictation({ onResult, lang = 'id-ID' } = {}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // abaikan jika sudah berhenti
    }
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    setError('');
    if (listening && recRef.current) {
      stop();
      return;
    }

    const SpeechRec =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      setError('Dikte suara belum didukung di browser ini. Gunakan Chrome/Edge atau ketik manual.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = lang;
      rec.interimResults = false;
      rec.continuous = false;

      rec.onstart = () => {
        setListening(true);
        setError('');
      };
      rec.onend = () => {
        setListening(false);
        recRef.current = null;
      };
      rec.onerror = (e) => {
        setListening(false);
        recRef.current = null;
        const msg = mapSpeechError(e?.error);
        if (msg) setError(msg);
      };
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript && onResultRef.current) {
          onResultRef.current(transcript);
        }
      };

      recRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      recRef.current = null;
      setError('Tidak dapat membuka mikrofon. Periksa izin mikrofon di browser Anda.');
    }
  }, [listening, lang, stop]);

  useEffect(
    () => () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
      recRef.current = null;
    },
    []
  );

  return {
    listening,
    error,
    clearError: () => setError(''),
    toggle,
    stop,
  };
}
