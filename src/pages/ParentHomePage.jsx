import React, { useState } from 'react';
import { HABITS, LEVELS, PRAISE_TEMPLATES, formatLongDatePill } from '../data/habits';
import { AppIcon, LevelBars } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function ParentHomePage({
  user,
  student,
  teacherName,
  reports,
  dateKey,
  onChangeDate,
  onSaveHabit,
  onUploadStudentPhoto,
  onOpenMessages,
}) {
  const { settings, speak, t } = useUDL();
  const [selectedHabit, setSelectedHabit] = useState(null);
  const [editLevel, setEditLevel] = useState(0);
  const [editNote, setEditNote] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [simpleIndex, setSimpleIndex] = useState(0);
  const [listening, setListening] = useState(false);

  const dayReport = (reports[student.id] && reports[student.id][dateKey]) || { habits: {}, teacherNote: '' };
  const habitsData = dayReport.habits || {};
  const filledCount = HABITS.filter((h) => (habitsData[h.id]?.level || 0) > 0).length;
  const datePill = formatLongDatePill(dateKey);
  const firstName = student.name.split(' ')[0];

  const handleOpenHabit = (habit) => {
    const existing = habitsData[habit.id]?.parent;
    setSelectedHabit(habit);
    setEditLevel(existing?.level || 0);
    setEditNote(existing?.note || '');
    setEditPhoto(existing?.photo || '');
  };

  const handleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      speak('Maaf, fitur suara belum didukung di peramban ini. Silakan ketik catatan.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'id-ID';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      if (text) setEditNote((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.start();
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setEditPhoto(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUploadStudentPhoto(student.id, String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveModal = async () => {
    if (!selectedHabit) return;
    await onSaveHabit({
      studentId: student.id,
      date: dateKey,
      habitId: selectedHabit.id,
      level: editLevel,
      note: editNote,
      photo: editPhoto,
      filledBy: user.name,
    });
    setSelectedHabit(null);
  };

  const readSummary = () => {
    const summaryParts = HABITS.map((h) => {
      const lvl = habitsData[h.id]?.level || 0;
      const lvlInfo = LEVELS[lvl] || LEVELS[0];
      const name = settings.language === 'su' ? h.nameSu : h.name;
      const text = settings.language === 'su' ? lvlInfo.labelSu : lvlInfo.label;
      return `${name}: ${text}`;
    }).join('. ');
    const teacherMsg = dayReport.teacherNote ? `Pesan ${teacherName}: ${dayReport.teacherNote}` : '';
    speak(
      `Assalamu'alaikum ${user.name}. Ringkasan ${student.name} tanggal ${datePill.dateText}. ${filledCount} dari 7 kebiasaan sudah diisi. ${summaryParts}. ${teacherMsg}`
    );
  };

  const visibleHabits = settings.simpleMode ? [HABITS[simpleIndex]] : HABITS;

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <div>
          <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {t.greetingParent}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {user.name}
          </h1>
        </div>
        <button type="button" onClick={readSummary} aria-label="Bacakan ringkasan hari ini" className="btn-tts">
          <AppIcon name="speaker" size={24} />
        </button>
      </div>

      <div
        className="card-surface"
        style={{
          padding: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <label
          title="Ubah foto anak"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            background: student.photo ? 'transparent' : 'var(--bg-mint)',
            color: 'var(--primary-link)',
            fontSize: '0.75rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            overflow: 'hidden',
            cursor: 'pointer',
            border: '2px solid var(--border-card)',
          }}
        >
          {student.photo ? (
            <img src={student.photo} alt={student.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            student.initials || 'Foto'
          )}
          <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
        </label>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '1.125rem', fontWeight: 800, lineHeight: 1.2 }}>{student.name}</div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{student.classGroup}</div>
        </div>

        <label
          style={{
            padding: '6px 12px',
            borderRadius: 14,
            background: 'var(--bg-amber)',
            color: 'var(--text-amber)',
            fontSize: '0.8125rem',
            fontWeight: 800,
            textAlign: 'center',
            cursor: 'pointer',
            position: 'relative',
          }}
        >
          {datePill.dayName}
          <br />
          {datePill.dateText}
          <input
            type="date"
            aria-label="Pilih tanggal"
            value={dateKey}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 0,
              cursor: 'pointer',
            }}
          />
        </label>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 800 }}>{t.today}</h2>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--primary-link)' }}>
            {t.filledCount(filledCount, 7)}
          </div>
        </div>

        {settings.simpleMode && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <button
              type="button"
              onClick={() => setSimpleIndex((i) => Math.max(0, i - 1))}
              disabled={simpleIndex === 0}
              className="btn-pill-outline"
            >
              Sebelumnya
            </button>
            <div style={{ fontSize: '0.875rem', fontWeight: 800 }}>
              {simpleIndex + 1} / 7
            </div>
            <button
              type="button"
              onClick={() => setSimpleIndex((i) => Math.min(6, i + 1))}
              disabled={simpleIndex === 6}
              className="btn-pill-outline"
            >
              Berikutnya
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {visibleHabits.map((h) => {
            const entry = habitsData[h.id];
            const parentEntry = entry?.parent;
            const teacherEntry = entry?.teacher;
            const pLvl = parentEntry?.level || 0;
            const tLvl = teacherEntry?.level || 0;
            const lvl = tLvl || pLvl;
            const pObj = LEVELS[pLvl] || LEVELS[0];
            const tObj = LEVELS[tLvl] || LEVELS[0];
            const isLight = settings.theme === 'light';
            const cardBg = lvl > 0 ? (isLight ? h.bg : 'var(--bg-card)') : 'var(--bg-card)';
            const iconBg = lvl > 0 ? (isLight ? '#FFFFFF' : h.bg) : 'var(--bg-subtle)';
            const borderColor = lvl > 0 ? (isLight ? h.bg : 'var(--primary)') : 'var(--border-input)';

            const statusLine =
              pLvl > 0 && tLvl > 0
                ? `Rumah: ${pObj.code} · Sekolah: ${tObj.code}`
                : pLvl > 0
                ? `Rumah: ${settings.language === 'su' ? pObj.labelSu : pObj.label} (${pObj.code})`
                : tLvl > 0
                ? `Sekolah: ${settings.language === 'su' ? tObj.labelSu : tObj.label} (${tObj.code})`
                : settings.language === 'su'
                ? LEVELS[0].labelSu
                : LEVELS[0].label;

            return (
              <button
                key={h.id}
                type="button"
                onClick={() => handleOpenHabit(h)}
                className="habit-card-row"
                style={{
                  minHeight: 58,
                  width: '100%',
                  borderRadius: 16,
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: cardBg,
                  border: `2px ${lvl > 0 ? 'solid' : 'dashed'} ${borderColor}`,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: lvl > 0 && isLight ? '#1F2937' : 'var(--text-main)',
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    background: iconBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: 'none',
                  }}
                >
                  <AppIcon name={h.icon} size={24} color={h.fg} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.9375rem', fontWeight: 800, lineHeight: 1.2 }}>
                    {settings.language === 'su' ? h.nameSu : h.name}
                  </div>
                  <div
                    style={{
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      color: lvl > 0 && isLight ? '#1F2937' : 'var(--text-muted)',
                    }}
                  >
                    {statusLine}
                  </div>
                </div>
                <LevelBars
                  level={lvl}
                  activeColor={isLight ? h.fg : 'var(--primary)'}
                  offColor={lvl > 0 && isLight ? '#FFFFFF' : '#D1D5DB'}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="card-surface"
        style={{
          borderRadius: 16,
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <button
          type="button"
          onClick={() =>
            speak(
              dayReport.teacherNote
                ? `Pesan ${teacherName}: ${dayReport.teacherNote}`
                : `Belum ada catatan khusus dari ${teacherName} untuk tanggal ini.`
            )
          }
          aria-label={`Dengarkan pesan ${teacherName}`}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            border: '2px solid var(--primary)',
            background: 'var(--bg-mint)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            cursor: 'pointer',
            color: 'var(--primary-deep)',
          }}
        >
          <AppIcon name="speakerShort" size={22} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }} onClick={onOpenMessages} role="button" tabIndex={0}>
          <div style={{ fontSize: '0.875rem', fontWeight: 800 }}>{t.teacherMessage(teacherName)}</div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
            {dayReport.teacherNote || 'Belum ada catatan khusus hari ini. Ketuk untuk kirim pesan ke guru.'}
          </div>
        </div>
      </div>

      {selectedHabit && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={selectedHabit.name}>
          <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    background: selectedHabit.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AppIcon name={selectedHabit.icon} size={24} color={selectedHabit.fg} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 800 }}>
                    {settings.language === 'su' ? selectedHabit.nameSu : selectedHabit.name}
                  </h2>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                    Pantau & catat kebiasaan di rumah
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  speak(
                    settings.language === 'su'
                      ? selectedHabit.questionSu(firstName)
                      : selectedHabit.question(firstName)
                  )
                }
                aria-label="Bacakan pertanyaan"
                className="btn-tts"
              >
                <AppIcon name="speakerShort" size={20} />
              </button>
            </div>

            <div style={{ fontSize: '0.9375rem', fontWeight: 700 }}>
              {settings.language === 'su'
                ? selectedHabit.questionSu(firstName)
                : selectedHabit.question(firstName)}
            </div>

            {habitsData[selectedHabit.id]?.teacher && (
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  border: '2px solid var(--border-card)',
                  borderRadius: 12,
                  padding: '8px 12px',
                  fontSize: '0.8125rem',
                  lineHeight: 1.4,
                }}
              >
                <strong>
                  Penilaian Sekolah ({habitsData[selectedHabit.id].teacher.filledBy || teacherName}):{' '}
                  {LEVELS[habitsData[selectedHabit.id].teacher.level]?.label} (
                  {LEVELS[habitsData[selectedHabit.id].teacher.level]?.code})
                </strong>
                {habitsData[selectedHabit.id].teacher.note && (
                  <div style={{ marginTop: 2 }}>“{habitsData[selectedHabit.id].teacher.note}”</div>
                )}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {LEVELS.slice(1).map((opt) => {
                const active = editLevel === opt.level;
                return (
                  <button
                    key={opt.level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEditLevel(opt.level)}
                    style={{
                      minHeight: 74,
                      borderRadius: 16,
                      padding: 10,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      border: active ? '3px solid var(--primary)' : '2px solid var(--border-input)',
                      background: active ? 'var(--bg-mint)' : 'var(--bg-card)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <LevelBars level={opt.level} activeColor={selectedHabit.fg} />
                      {active && <AppIcon name="check" size={18} color="var(--primary)" strokeWidth={3} />}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
                        {settings.language === 'su' ? opt.labelSu : opt.label}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{opt.code}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="parent-note" style={{ fontSize: '0.875rem', fontWeight: 800 }}>
                Catatan dari rumah (opsional)
              </label>
              <textarea
                id="parent-note"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Contoh: Bangun pukul 05.30 dan langsung sikat gigi."
                style={{
                  height: 64,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '8px 12px',
                  fontSize: '0.9375rem',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  resize: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={handleVoiceInput} className="btn-pill-outline" style={{ flex: 1 }}>
                  <AppIcon name="mic" size={18} />
                  <span>{listening ? 'Mendengarkan...' : t.speakBtn}</span>
                </button>
                <label className="btn-pill-outline" style={{ flex: 1 }}>
                  <AppIcon name="camera" size={18} />
                  <span>{t.photoBtn}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoSelect} style={{ display: 'none' }} />
                </label>
                <button
                  type="button"
                  onClick={() => setEditNote(PRAISE_TEMPLATES[0])}
                  className="btn-pill-outline"
                  style={{ flex: 1 }}
                >
                  <AppIcon name="star" size={18} />
                  <span>{t.praiseBtn}</span>
                </button>
              </div>
              {editPhoto && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                  <img
                    src={editPhoto}
                    alt="Lampiran kebiasaan"
                    style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 12 }}
                  />
                  <button type="button" onClick={() => setEditPhoto('')} className="btn-pill-outline">
                    Hapus foto
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setSelectedHabit(null)} className="btn-secondary" style={{ flex: 1 }}>
                Tutup
              </button>
              <button type="button" onClick={handleSaveModal} className="btn-primary" style={{ flex: 1.4 }}>
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
