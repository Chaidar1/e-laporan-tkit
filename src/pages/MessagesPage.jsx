import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import { formatDuration, useVoiceRecorder } from '../hooks/useVoiceRecorder';

function formatMessageTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  if (sameDay) return `Hari ini, ${hh}:${mm}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${dt.getDate()} ${months[dt.getMonth()]}, ${hh}:${mm}`;
}

function getRoleBadgeLabel(senderRole) {
  if (senderRole === 'principal') return 'Kepala Sekolah';
  if (senderRole === 'teacher') return 'Guru';
  return 'Wali Murid';
}

export function MessagesPage({
  user,
  teacherName,
  classTeachers = [],
  students,
  messages,
  selectedStudentId,
  onSelectStudent,
  onSendMessage,
  onRefreshMessages,
  initialDraft = null,
  onConsumeDraft = null,
}) {
  const { speak, t } = useUDL();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [classFilter, setClassFilter] = useState('all');
  const [onlyWithMessages, setOnlyWithMessages] = useState(false);
  const bottomRef = useRef(null);

  const dictation = useSpeechDictation({
    onResult: (tr) => setText((prev) => (prev ? `${prev} ${tr}` : tr)),
  });
  const recorder = useVoiceRecorder();

  const isStaff = user.role === 'teacher' || user.role === 'principal';
  const displayTeacherName = teacherName || 'Guru Kelas';

  const availableClasses = useMemo(() => {
    if (!isStaff) return [];
    const set = new Set();
    for (const s of students) {
      if (s.classGroup) set.add(s.classGroup);
    }
    return Array.from(set).sort();
  }, [isStaff, students]);

  // Ringkasan pesan per seluruh siswa (dipakai untuk indikator pesan menunggu balasan per kelas)
  const allStudentThreads = useMemo(() => {
    const map = new Map();
    for (const s of students) {
      map.set(s.id, { student: s, count: 0, lastMsg: null, awaitingReply: false });
    }
    for (const m of messages) {
      const rec = map.get(m.studentId);
      if (!rec) continue;
      rec.count += 1;
      if (!rec.lastMsg || new Date(m.createdAt) > new Date(rec.lastMsg.createdAt)) {
        rec.lastMsg = m;
      }
    }
    const list = Array.from(map.values()).map((rec) => ({
      ...rec,
      awaitingReply: rec.lastMsg?.senderRole === 'parent',
    }));
    list.sort((a, b) => {
      if (a.awaitingReply !== b.awaitingReply) return a.awaitingReply ? -1 : 1;
      const ta = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
      const tb = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
      if (ta !== tb) return tb - ta;
      return a.student.name.localeCompare(b.student.name);
    });
    return list;
  }, [students, messages]);

  const studentThreads = useMemo(() => {
    if (!isStaff || classFilter === 'all') return allStudentThreads;
    return allStudentThreads.filter((x) => x.student.classGroup === classFilter);
  }, [isStaff, allStudentThreads, classFilter]);

  const selectableThreads = useMemo(() => {
    if (!onlyWithMessages) return studentThreads;
    const withMsg = studentThreads.filter((x) => x.count > 0);
    return withMsg.length > 0 ? withMsg : studentThreads;
  }, [studentThreads, onlyWithMessages]);

  const activeStudent =
    selectableThreads.find((x) => x.student.id === selectedStudentId)?.student ||
    studentThreads.find((x) => x.student.id === selectedStudentId)?.student ||
    selectableThreads[0]?.student ||
    studentThreads[0]?.student ||
    students[0];

  const thread = useMemo(
    () => messages.filter((m) => m.studentId === activeStudent?.id),
    [messages, activeStudent?.id]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [thread.length, activeStudent?.id]);

  useEffect(() => {
    if (initialDraft?.text && activeStudent?.id && initialDraft.studentId === activeStudent.id) {
      setText(initialDraft.text);
      onConsumeDraft?.();
    }
  }, [initialDraft, activeStudent?.id, onConsumeDraft]);

  const handleRefresh = async () => {
    if (!onRefreshMessages) return;
    setRefreshing(true);
    try {
      await onRefreshMessages();
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleDictation = () => {
    if (recorder.recording) recorder.cancelRecording();
    dictation.toggle();
  };

  const handleStartVoiceNote = () => {
    if (dictation.listening) dictation.stop();
    dictation.clearError();
    recorder.startRecording();
  };

  const handleSend = async (e) => {
    e?.preventDefault?.();
    const trimmed = text.trim();
    const hasAudio = Boolean(recorder.voiceDraft?.dataUrl);
    if ((!trimmed && !hasAudio) || !activeStudent) return;
    if (dictation.listening) dictation.stop();

    setSending(true);
    try {
      const ok = await onSendMessage({
        studentId: activeStudent.id,
        text: trimmed,
        audio: hasAudio ? recorder.voiceDraft.dataUrl : '',
        audioDuration: hasAudio ? recorder.voiceDraft.duration : 0,
        senderName: user.name,
      });
      if (ok !== false) {
        setText('');
        recorder.clearDraft();
      }
    } finally {
      setSending(false);
    }
  };

  const quickReplies = isStaff
    ? [
        `Assalamu'alaikum ${activeStudent?.parentName || 'Bapak/Ibu'}, hari ini ananda semangat mengikuti kegiatan di sekolah.`,
        'Alhamdulillah, ananda mau berbagi dan bermain rukun bersama teman.',
        'Yuk, kita bantu ananda membiasakan tidur lebih cepat di rumah.',
      ]
    : [
        `Alhamdulillah, terima kasih infonya ${displayTeacherName}.`,
        'Di rumah ananda sudah mulai terbiasa bangun pagi.',
        'InsyaAllah kami dampingi tidur lebih cepat malam ini.',
      ];

  const awaitingCount = studentThreads.filter((x) => x.awaitingReply).length;
  const withMsgCount = studentThreads.filter((x) => x.count > 0).length;
  const voiceError = recorder.error || dictation.error;
  const canSend = Boolean(text.trim() || recorder.voiceDraft?.dataUrl) && !sending && !recorder.recording;

  return (
    <div className="scroll-content messages-layout" style={{ gap: 12 }}>
      <div
        className="hero-pastel-card"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '14px 16px' }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            {t.nav.messages}
          </h1>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>
            {isStaff
              ? `${activeStudent?.name || ''} · Wali: ${activeStudent?.parentName || ''}`
              : `Komunikasi dengan ${displayTeacherName} · ${activeStudent?.name || ''}`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
          {onRefreshMessages && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn-pill-outline"
              style={{ minHeight: 44, padding: '0 12px', fontSize: '0.8125rem' }}
            >
              {refreshing ? 'Memuat...' : 'Perbarui'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const last = thread[thread.length - 1];
              if (!last) {
                speak(`Belum ada pesan. Silakan mulai sapa ${isStaff ? activeStudent?.parentName : displayTeacherName}.`);
              } else if (last.text) {
                speak(`Pesan terakhir dari ${last.senderName}: ${last.text}`);
              } else {
                speak(`Pesan suara terakhir dari ${last.senderName}. Silakan tekan tombol putar pada pesan.`);
              }
            }}
            aria-label="Bacakan pesan terakhir"
            className="btn-tts"
          >
            <AppIcon name="speaker" size={22} />
          </button>
        </div>
      </div>

      {!isStaff && classTeachers.length > 1 && (
        <div
          className="card-surface"
          style={{
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            background: 'var(--bg-subtle)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            Buku Penghubung {activeStudent?.classGroup || 'Kelas'} · Dapat dibaca &amp; dibalas oleh:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {classTeachers.map((ct) => (
              <span
                key={ct.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  background: ct.role === 'principal' ? 'var(--bg-amber)' : 'var(--bg-card)',
                  color: ct.role === 'principal' ? 'var(--text-amber)' : 'var(--text-main)',
                  border: '1px solid var(--border-card)',
                }}
              >
                <span>{ct.name}</span>
                {ct.role === 'principal' && (
                  <span style={{ fontSize: '0.6875rem', opacity: 0.9 }}>(Kepala Sekolah)</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {isStaff && students.length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {availableClasses.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                aria-pressed={classFilter === 'all'}
                onClick={() => setClassFilter('all')}
                className="btn-pill-outline"
                style={{
                  minHeight: 38,
                  padding: '0 12px',
                  fontSize: '0.8125rem',
                  background: classFilter === 'all' ? 'var(--primary)' : 'var(--bg-card)',
                  color: classFilter === 'all' ? 'var(--primary-text)' : 'var(--text-main)',
                }}
              >
                Semua Kelas ({students.length})
              </button>
              {availableClasses.map((cg) => {
                const classThreads = allStudentThreads.filter((x) => x.student.classGroup === cg);
                const awaitingInClass = classThreads.filter((x) => x.awaitingReply).length;
                const active = classFilter === cg;
                return (
                  <button
                    key={cg}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setClassFilter(cg);
                      const firstInClass = classThreads[0]?.student;
                      if (firstInClass && onSelectStudent) {
                        onSelectStudent(firstInClass.id);
                      }
                    }}
                    className="btn-pill-outline"
                    style={{
                      minHeight: 38,
                      padding: '0 12px',
                      fontSize: '0.8125rem',
                      background: active ? 'var(--primary)' : 'var(--bg-card)',
                      color: active ? 'var(--primary-text)' : 'var(--text-main)',
                    }}
                  >
                    {cg} ({classThreads.length}){awaitingInClass > 0 ? ` · ${awaitingInClass} ●` : ''}
                  </button>
                );
              })}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-pressed={!onlyWithMessages}
              onClick={() => setOnlyWithMessages(false)}
              className="btn-pill-outline"
              style={{
                minHeight: 36,
                padding: '0 12px',
                fontSize: '0.8125rem',
                background: !onlyWithMessages ? 'var(--primary)' : 'var(--bg-card)',
                color: !onlyWithMessages ? 'var(--primary-text)' : 'var(--text-main)',
              }}
            >
              Semua Anak ({studentThreads.length})
            </button>
            <button
              type="button"
              aria-pressed={onlyWithMessages}
              onClick={() => setOnlyWithMessages(true)}
              className="btn-pill-outline"
              style={{
                minHeight: 36,
                padding: '0 12px',
                fontSize: '0.8125rem',
                background: onlyWithMessages ? 'var(--primary)' : 'var(--bg-card)',
                color: onlyWithMessages ? 'var(--primary-text)' : 'var(--text-main)',
              }}
            >
              Ada Pesan ({withMsgCount}){awaitingCount > 0 ? ` · ${awaitingCount} perlu dibalas` : ''}
            </button>
          </div>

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
            {selectableThreads.map(({ student: s, count, awaitingReply }) => (
              <option key={s.id} value={s.id}>
                {awaitingReply ? '● ' : ''}
                {s.name} ({s.classGroup} · {s.parentName})
                {count > 0 ? ` — ${count} pesan` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {thread.length === 0 && (
          <div className="card-surface" style={{ padding: 16, textAlign: 'center', color: 'var(--text-muted)' }}>
            Belum ada pesan. Mulai sapa{' '}
            <strong>{isStaff ? activeStudent?.parentName || 'Wali Murid' : displayTeacherName}</strong> dengan teks atau pesan suara di bawah ini.
          </div>
        )}
        {thread.map((m) => {
          const isMine = isStaff ? m.senderRole !== 'parent' : m.senderRole === 'parent';
          const roleLabel = getRoleBadgeLabel(m.senderRole);
          const timeText = formatMessageTime(m.createdAt);
          return (
            <div
              key={m.id}
              style={{
                alignSelf: isMine ? 'flex-end' : 'flex-start',
                width: m.audio ? '88%' : undefined,
                maxWidth: '88%',
                background: isMine ? 'var(--bg-mint)' : 'var(--bg-card)',
                border: `2px solid ${isMine ? 'var(--primary)' : 'var(--border-card)'}`,
                borderRadius: isMine ? '20px 20px 6px 20px' : '20px 20px 20px 6px',
                padding: '11px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                    {m.senderName}
                  </span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: m.senderRole === 'principal' ? 'var(--bg-amber)' : 'var(--bg-subtle)',
                      color: m.senderRole === 'principal' ? 'var(--text-amber)' : 'var(--text-muted)',
                    }}
                  >
                    {roleLabel}
                  </span>
                </div>
                {m.text && (
                  <button
                    type="button"
                    onClick={() => speak(`${m.senderName}, ${roleLabel}, berkata: ${m.text}`)}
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
                      flex: 'none',
                    }}
                  >
                    <AppIcon name="speakerShort" size={16} />
                  </button>
                )}
              </div>

              {m.audio && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    background: 'var(--bg-card)',
                    borderRadius: 12,
                    padding: '6px 8px',
                    border: '1px solid var(--border-card)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary-link)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <AppIcon name="waveform" size={14} />
                      Pesan Suara
                    </span>
                    {m.audioDuration > 0 && <span>{formatDuration(m.audioDuration)}</span>}
                  </div>
                  <audio
                    controls
                    preload="metadata"
                    src={m.audio}
                    style={{ width: '100%', height: 38 }}
                  />
                </div>
              )}

              {m.text && <div style={{ fontSize: '0.9375rem', lineHeight: 1.4 }}>{m.text}</div>}

              {timeText && (
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'right', fontWeight: 600 }}>
                  {timeText}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Notifikasi error / status mikrofon */}
      {voiceError && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: '#FEE2E2',
            border: '2px solid #DC2626',
            color: '#991B1B',
            fontSize: '0.8125rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span>{voiceError}</span>
          <button
            type="button"
            onClick={() => {
              recorder.clearError();
              dictation.clearError();
            }}
            style={{
              border: 0,
              background: 'transparent',
              color: '#991B1B',
              fontWeight: 800,
              cursor: 'pointer',
              padding: '4px 6px',
            }}
          >
            Tutup
          </button>
        </div>
      )}

      {dictation.listening && (
        <div
          role="status"
          style={{
            padding: '8px 12px',
            borderRadius: 12,
            background: 'var(--bg-amber)',
            color: 'var(--text-amber)',
            fontSize: '0.8125rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>Mendengarkan dikte suara... silakan berbicara.</span>
          <button
            type="button"
            onClick={dictation.stop}
            style={{
              border: '1.5px solid currentColor',
              borderRadius: 10,
              background: 'transparent',
              color: 'inherit',
              fontWeight: 800,
              padding: '4px 10px',
              cursor: 'pointer',
            }}
          >
            Berhenti
          </button>
        </div>
      )}

      {/* Bar Sedang Merekam Pesan Suara */}
      {recorder.recording && (
        <div
          role="status"
          style={{
            padding: '12px 14px',
            borderRadius: 16,
            background: '#FEF2F2',
            border: '2px solid #DC2626',
            color: '#991B1B',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 800 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 12, height: 12, borderRadius: 6, background: '#DC2626', display: 'inline-block' }} />
              Merekam Pesan Suara...
            </span>
            <span>
              {formatDuration(recorder.seconds)} / {formatDuration(recorder.maxSeconds)}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={recorder.cancelRecording}
              className="btn-secondary"
              style={{ flex: 1, minHeight: 44, borderColor: '#DC2626', color: '#991B1B' }}
            >
              Batal
            </button>
            <button
              type="button"
              onClick={recorder.stopRecording}
              className="btn-primary"
              style={{ flex: 1.4, minHeight: 44, background: '#DC2626', color: '#FFFFFF' }}
            >
              <AppIcon name="stop" size={18} />
              <span>Selesai Rekam</span>
            </button>
          </div>
        </div>
      )}

      {/* Pratinjau Pesan Suara sebelum dikirim */}
      {recorder.voiceDraft && !recorder.recording && (
        <div
          className="card-surface"
          style={{
            padding: 12,
            borderColor: 'var(--primary)',
            background: 'var(--bg-mint)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AppIcon name="waveform" size={16} />
              Pratinjau Pesan Suara ({formatDuration(recorder.voiceDraft.duration)})
            </span>
            <button
              type="button"
              onClick={recorder.clearDraft}
              aria-label="Hapus rekaman suara"
              style={{
                border: 0,
                background: 'transparent',
                color: '#DC2626',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
                padding: '4px 6px',
              }}
            >
              <AppIcon name="trash" size={16} />
              Hapus
            </button>
          </div>
          <audio controls preload="metadata" src={recorder.voiceDraft.dataUrl} style={{ width: '100%', height: 40 }} />
        </div>
      )}

      <div className="quick-replies-row hide-in-simple">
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

      {/* Bar input + 2 tombol suara jelas: Rekam Suara (Voice Note) & Dikte Teks */}
      <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={recorder.voiceDraft ? 'Tambah keterangan (opsional)...' : 'Tulis pesan singkat...'}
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
            disabled={!canSend}
            className="btn-primary"
            style={{ minHeight: 48, padding: '0 16px', fontSize: '0.9375rem', opacity: canSend ? 1 : 0.6 }}
          >
            {sending ? '...' : recorder.voiceDraft ? 'Kirim Suara' : 'Kirim'}
          </button>
        </div>

        <div className="responsive-grid-2">
          <button
            type="button"
            onClick={recorder.recording ? recorder.stopRecording : handleStartVoiceNote}
            className="btn-pill-outline"
            style={{
              minHeight: 44,
              borderRadius: 14,
              borderColor: recorder.recording ? '#DC2626' : 'var(--primary)',
              background: recorder.recording ? '#FEE2E2' : 'var(--bg-card)',
              color: recorder.recording ? '#991B1B' : 'var(--primary-deep)',
            }}
          >
            <AppIcon name={recorder.recording ? 'stop' : 'waveform'} size={18} />
            <span>{recorder.recording ? 'Stop Rekam' : 'Pesan Suara'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDictation}
            className="btn-pill-outline"
            style={{
              minHeight: 44,
              borderRadius: 14,
              borderColor: dictation.listening ? '#DC2626' : 'var(--primary)',
              background: dictation.listening ? '#FEE2E2' : 'var(--bg-card)',
              color: dictation.listening ? '#991B1B' : 'var(--primary-deep)',
            }}
          >
            <AppIcon name={dictation.listening ? 'stop' : 'mic'} size={18} />
            <span>{dictation.listening ? 'Stop Dikte' : 'Dikte ke Teks'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
