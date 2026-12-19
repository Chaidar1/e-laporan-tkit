import React, { useEffect, useState } from 'react';
import mascotIdleImg from '../assets/mascot-idle.webp';
import mascotSpeakingImg from '../assets/mascot-speaking.webp';
import mascotSpeaking2Img from '../assets/mascot-speaking-2.webp';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

const TALK_SEQUENCE = [1, 2, 1, 0, 2, 1];
const FRAMES = [mascotIdleImg, mascotSpeakingImg, mascotSpeaking2Img];

export function MascotGuide({
  hasBottomNav = false,
  onMessages = false,
  onSettings = false,
  userName = '',
  role = '',
}) {
  const { settings, speak, stopSpeaking, isSpeaking, isLoadingAudio, spokenText, lastSpokenText } = useUDL();
  const [minimized, setMinimized] = useState(false);
  const [talkStep, setTalkStep] = useState(0);

  const isBusy = isSpeaking || isLoadingAudio;
  const showFull = isBusy || !minimized;

  // Animasi multi-frame mulut & gestur tangan saat berbicara (menghormati reduceMotion UDL)
  useEffect(() => {
    if (!isSpeaking || settings.reduceMotion) {
      setTalkStep(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setTalkStep((s) => (s + 1) % TALK_SEQUENCE.length);
    }, 230);
    return () => clearInterval(timer);
  }, [isSpeaking, settings.reduceMotion]);

  const activeFrameIdx = isSpeaking
    ? settings.reduceMotion
      ? 1
      : TALK_SEQUENCE[talkStep]
    : isLoadingAudio
    ? 2
    : 0;

  const handleMascotClick = () => {
    if (isBusy) {
      stopSpeaking();
      return;
    }
    if (lastSpokenText) {
      speak(lastSpokenText);
      return;
    }
    const greetingTarget = userName ? ` ${userName}` : '';
    const roleHint =
      role === 'teacher' || role === 'principal'
        ? 'Ketuk ikon speaker di setiap halaman agar aku bacakan ringkasan atau pertanyaan untuk ananda.'
        : 'Ketuk ikon speaker di setiap halaman agar aku bacakan laporan 7 kebiasaan ananda dengan ceria.';
    speak(`Assalamu'alaikum${greetingTarget}! Aku pemandu ceria TK IT Ar-Rahman Al-Ikhlas. ${roleHint}`);
  };

  return (
    <div
      className={`mascot-dock no-print${hasBottomNav ? ' has-bottom-nav' : ''}${onMessages ? ' on-messages' : ''}${onSettings ? ' on-settings' : ''}`}
      aria-live="polite"
    >
      {/* Balon ucapan saat maskot sedang menyiapkan atau membacakan audio */}
      {showFull && (isBusy || spokenText) && (
        <div className="mascot-bubble" role="status">
          <div className="mascot-bubble-header">
            <span className="mascot-bubble-label">
              <span className={`mascot-wave${isSpeaking ? ' active' : ''}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {isLoadingAudio
                ? 'Menyiapkan suara...'
                : isSpeaking
                ? 'Sedang membacakan...'
                : 'Selesai dibacakan'}
            </span>
            {isBusy && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="mascot-stop-btn"
                aria-label="Hentikan suara pemandu"
              >
                <AppIcon name="stop" size={11} />
                <span>Stop</span>
              </button>
            )}
          </div>
          <div className="mascot-bubble-text">{spokenText}</div>
        </div>
      )}

      {showFull ? (
        <div className="mascot-stage">
          {!isBusy && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="mascot-min-btn"
              title="Kecilkan pemandu"
              aria-label="Kecilkan karakter pemandu"
            >
              –
            </button>
          )}

          <button
            type="button"
            onClick={handleMascotClick}
            className={`mascot-figure-btn${isSpeaking ? ' speaking' : isLoadingAudio ? ' loading' : ''}`}
            aria-label={
              isSpeaking
                ? 'Karakter pemandu sedang berbicara. Ketuk untuk menghentikan suara.'
                : 'Karakter pemandu TK IT Ar-Rahman Al-Ikhlas. Ketuk untuk mendengarkan sapaan atau ulangi bacaan.'
            }
            title={isSpeaking ? 'Ketuk untuk hentikan suara' : 'Ketuk untuk dengarkan pemandu'}
          >
            {/* Aura lembut & percikan bintang ceria saat berbicara */}
            {isSpeaking && (
              <>
                <span className="mascot-aura paud-decor" aria-hidden="true" />
                <span className="mascot-sparkle sp-1 paud-decor" aria-hidden="true">✦</span>
                <span className="mascot-sparkle sp-2 paud-decor" aria-hidden="true">♪</span>
                <span className="mascot-sparkle sp-3 paud-decor" aria-hidden="true">✦</span>
                <span className="mascot-speak-badge" aria-hidden="true">
                  <AppIcon name="speakerShort" size={14} color="#FFFFFF" />
                </span>
              </>
            )}

            {/* 3 frame HD WebP bertumpuk rata pada alas sepatu agar transisi nol-kedip */}
            <span className={`mascot-frame-box${isSpeaking ? ' talking' : isLoadingAudio ? ' loading' : ' idle'}`}>
              {FRAMES.map((src, idx) => (
                <img
                  key={idx}
                  src={src}
                  alt={idx === 0 ? 'Karakter Pemandu TK IT Ar-Rahman Al-Ikhlas' : ''}
                  aria-hidden={idx !== 0 ? 'true' : undefined}
                  className={`mascot-frame-img${activeFrameIdx === idx ? ' active' : ''}`}
                  decoding="async"
                  draggable={false}
                />
              ))}
            </span>
            <span className="mascot-shadow" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="mascot-mini-pill"
          aria-label="Tampilkan karakter pemandu"
          title="Tampilkan karakter pemandu"
        >
          <img
            src={mascotIdleImg}
            alt=""
            aria-hidden="true"
            style={{ width: 26, height: 38, objectFit: 'contain' }}
          />
          <span>Pemandu</span>
        </button>
      )}
    </div>
  );
}
