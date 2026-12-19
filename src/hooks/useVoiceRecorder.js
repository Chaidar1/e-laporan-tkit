import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_RECORD_SECONDS = 60;

function pickAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  // Urutan ini memprioritaskan audio/mp4 agar rekaman bisa diputar baik di iOS Safari maupun Android Chrome
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [voiceDraft, setVoiceDraft] = useState(null); // { dataUrl, duration }
  const [error, setError] = useState('');

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    cancelledRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cleanupMedia();
        setRecording(false);
      }
    } else {
      cleanupMedia();
      setRecording(false);
    }
  }, [cleanupMedia]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    chunksRef.current = [];
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    cleanupMedia();
    setRecording(false);
    setSeconds(0);
  }, [cleanupMedia]);

  const startRecording = useCallback(async () => {
    setError('');
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Rekam pesan suara belum didukung di browser ini.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;
      setVoiceDraft(null);

      const mimeType = pickAudioMimeType();
      const options = {};
      if (mimeType) options.mimeType = mimeType;
      options.audioBitsPerSecond = 32000;

      let recorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onerror = () => {
        cleanupMedia();
        setRecording(false);
        setError('Gagal merekam audio. Silakan coba lagi.');
      };

      recorder.onstop = () => {
        const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const wasCancelled = cancelledRef.current;
        cleanupMedia();
        setRecording(false);

        if (wasCancelled || blob.size === 0) return;

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl.startsWith('data:audio/')) {
            setVoiceDraft({ dataUrl, duration: Math.min(MAX_RECORD_SECONDS, elapsed) });
          } else {
            setError('Format rekaman tidak dikenali oleh perangkat.');
          }
        };
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setSeconds(0);
      setRecording(true);
      recorder.start(250);

      timerRef.current = setInterval(() => {
        const s = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSeconds(s);
        if (s >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 300);
    } catch (err) {
      cleanupMedia();
      setRecording(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setError('Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser Anda.');
      } else if (err?.name === 'NotFoundError') {
        setError('Mikrofon tidak ditemukan pada perangkat ini.');
      } else {
        setError('Tidak dapat mengakses mikrofon. Pastikan halaman dibuka lewat HTTPS.');
      }
    }
  }, [cleanupMedia, stopRecording]);

  const clearDraft = useCallback(() => {
    setVoiceDraft(null);
    setSeconds(0);
    setError('');
  }, []);

  useEffect(() => () => cancelRecording(), [cancelRecording]);

  return {
    recording,
    seconds,
    maxSeconds: MAX_RECORD_SECONDS,
    voiceDraft,
    error,
    clearError: () => setError(''),
    startRecording,
    stopRecording,
    cancelRecording,
    clearDraft,
  };
}
