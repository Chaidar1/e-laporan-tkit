import React, { useState } from 'react';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function MessagesPage({ user, students, messages, selectedStudentId, onSelectStudent, onSendMessage }) {
  const { speak, t } = useUDL();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);

  const activeStudent = students.find((s) => s.id === selectedStudentId) || students[0];
  const thread = messages.filter((m) => m.studentId === activeStudent?.id);

  const handleVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      speak('Maaf, fitur suara belum didukung di peramban ini.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'id-ID';
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e) => {
      const tr = e.results?.[0]?.[0]?.transcript || '';
      if (tr) setText((prev) => (prev ? `${prev} ${tr}` : tr));
    };
    rec.start();
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeStudent) return;
    setSending(true);
    try {
      const ok = await onSendMessage({
        studentId: activeStudent.id,
        text: text.trim(),
        senderName: user.name,
      });
      if (ok !== false) setText('');
    } finally {
      setSending(false);
    }
  };

  const quickReplies = [
    'Alhamdulillah, terima kasih infonya Bu Guru.',
    'Di rumah ananda sudah mulai terbiasa bangun pagi.',
    'InsyaAllah kami dampingi tidur lebih cepat malam ini.',
  ];

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            {t.nav.messages}
          </h1>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Komunikasi hangat Guru & Wali Murid · {activeStudent?.name}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const last = thread[thread.length - 1];
            speak(last ? `Pesan terakhir dari ${last.senderName}: ${last.text}` : 'Belum ada pesan.');
          }}
          aria-label="Bacakan pesan terakhir"
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      {(user.role === 'teacher' || user.role === 'principal') && students.length > 1 && (
        <select
          aria-label="Pilih anak"
          value={activeStudent?.id || ''}
          onChange={(e) => onSelectStudent(e.target.value)}
          style={{
            height: 48,
            borderRadius: 14,
            border: '2px solid var(--border-input)',
            padding: '0 12px',
            fontSize: '0.9375rem',
            fontWeight: 700,
            background: 'var(--bg-card)',
            color: 'var(--text-main)',
          }}
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.parentName})
            </option>
          ))}
        </select>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {thread.length === 0 && (
          <div className="card-surface" style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)' }}>
            Belum ada pesan. Mulai sapa {user.role === 'teacher' || user.role === 'principal' ? activeStudent?.parentName : 'Bu Rina'} di bawah ini.
          </div>
        )}
        {thread.map((m) => {
          const isMine =
            m.senderRole === user.role ||
            (user.role === 'principal' && m.senderRole === 'teacher');
          return (
            <div
              key={m.id}
              style={{
                alignSelf: isMine ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                background: isMine ? 'var(--bg-mint)' : 'var(--bg-card)',
                border: `2px solid ${isMine ? 'var(--primary)' : 'var(--border-card)'}`,
                borderRadius: 18,
                padding: '10px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                  {m.senderName}
                </span>
                <button
                  type="button"
                  onClick={() => speak(`${m.senderName} berkata: ${m.text}`)}
                  aria-label={`Dengarkan pesan ${m.senderName}`}
                  style={{
                    minWidth: 36,
                    minHeight: 36,
                    borderRadius: 18,
                    border: '1px solid var(--primary)',
                    background: 'var(--bg-card)',
                    color: 'var(--primary-deep)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <AppIcon name="speakerShort" size={16} />
                </button>
              </div>
              <div style={{ fontSize: '0.9375rem', lineHeight: 1.4 }}>{m.text}</div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }} className="hide-in-simple">
        {quickReplies.map((qr, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setText(qr)}
            className="btn-pill-outline"
            style={{ whiteSpace: 'nowrap', fontSize: '0.8125rem', padding: '6px 12px' }}
          >
            {qr}
          </button>
        ))}
      </div>

      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button
          type="button"
          onClick={handleVoice}
          aria-label="Dikte pesan dengan suara"
          className="btn-pill-outline"
          style={{ width: 48, height: 48, padding: 0, borderRadius: 24, flex: 'none' }}
        >
          <AppIcon name="mic" size={20} color={listening ? '#DC2626' : 'currentColor'} />
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tulis pesan singkat..."
          style={{
            flex: 1,
            minWidth: 0,
            height: 48,
            borderRadius: 14,
            border: '2px solid var(--border-input)',
            padding: '0 14px',
            fontSize: '0.9375rem',
            background: 'var(--bg-card)',
            color: 'var(--text-main)',
          }}
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="btn-primary"
          style={{ minHeight: 48, padding: '0 16px', fontSize: '0.9375rem' }}
        >
          Kirim
        </button>
      </form>
    </div>
  );
}
