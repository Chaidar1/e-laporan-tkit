import React, { useState } from 'react';
import mascotIdleImg from '../assets/mascot-idle.png';
import mascotSpeakingImg from '../assets/mascot-speaking.png';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

export function MascotGuide({ hasBottomNav = false, userName = '', role = '' }) {
  const { speak, stopSpeaking, isSpeaking, isLoadingAudio, spokenText, lastSpokenText } = useUDL();
  const [minimized, setMinimized] = useState(false);

  const isBusy = isSpeaking || isLoadingAudio;
  const showFull = isBusy || !minimized;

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
      className={`mascot-dock no-print${hasBottomNav ? ' has-bottom-nav' : ''}`}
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
          {/* Tombol kecil untuk melipat maskot sementara jika dibutuhkan */}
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
            className={`mascot-figure-btn${isSpeaking ? ' speaking' : ''}`}
            aria-label={
              isSpeaking
                ? 'Karakter pemandu sedang berbicara. Ketuk untuk menghentikan suara.'
                : 'Karakter pemandu TK IT Ar-Rahman Al-Ikhlas. Ketuk untuk mendengarkan sapaan atau ulangi bacaan.'
            }
            title={isSpeaking ? 'Ketuk untuk hentikan suara' : 'Ketuk untuk dengarkan pemandu'}
          >
            {isSpeaking && (
              <span className="mascot-speak-badge" aria-hidden="true">
                <AppIcon name="speakerShort" size={13} color="#FFFFFF" />
              </span>
            )}
            <img
              src={isSpeaking ? mascotSpeakingImg : mascotIdleImg}
              alt="Karakter Pemandu TK IT Ar-Rahman Al-Ikhlas"
              className={`mascot-img${isSpeaking ? ' talking' : ' idle'}`}
              draggable={false}
            />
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
            style={{ width: 22, height: 34, objectFit: 'contain' }}
          />
          <span>Pemandu</span>
        </button>
      )}
    </div>
  );
}
