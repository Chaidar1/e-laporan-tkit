import React, { useEffect, useState } from 'react';
import {
  HABITS,
  LEVELS,
  PRAISE_TEMPLATES,
  formatShortDateId,
  getHabitSourceEntry,
} from '../data/habits';
import { AppIcon, LevelBars } from '../components/Icons';
import { useUDL } from '../context/UDLContext';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import { HABIT_PHOTO_COMPRESS_OPTS, compressImageFile } from '../utils/imageCompression';

export function TeacherDailyInputPage({
  user,
  student,
  reports,
  dateKey,
  onBack,
  onSaveHabit,
  onToggleAttention,
  onEnsureDayPhotos,
  isOnline,
}) {
  const { settings, speak, t } = useUDL();
  const [togglingAttention, setTogglingAttention] = useState(false);
  const dayData = reports[student.id]?.[dateKey] || { habits: {}, teacherNote: '' };

  // Start at first unfilled habit by teacher (or step 0 if all filled)
  const [stepIdx, setStepIdx] = useState(() => {
    const firstEmpty = HABITS.findIndex(
      (h) => !(getHabitSourceEntry(dayData.habits, h.id, 'teacher')?.level > 0)
    );
    return firstEmpty >= 0 ? firstEmpty : 0;
  });

  const habit = HABITS[stepIdx];
  const currentEntry = getHabitSourceEntry(dayData.habits, habit.id, 'teacher') || {};
  const parentEntry = getHabitSourceEntry(dayData.habits, habit.id, 'parent');
  const [level, setLevel] = useState(currentEntry.level || 0);
  const [note, setNote] = useState(currentEntry.note || '');
  const [photo, setPhoto] = useState(currentEntry.photo || '');
  const [photoTouched, setPhotoTouched] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [generalNote, setGeneralNote] = useState(dayData.teacherNote || '');
  const [showPraise, setShowPraise] = useState(false);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving'

  // Muat foto harian on-demand jika bootstrap dimuat ringkas tanpa blob foto
  useEffect(() => {
    onEnsureDayPhotos?.(student.id, dateKey);
  }, [student.id, dateKey, onEnsureDayPhotos]);

  useEffect(() => {
    const e = getHabitSourceEntry(dayData.habits, habit.id, 'teacher') || {};
    setLevel(e.level || 0);
    setNote(e.note || '');
    setPhoto(e.photo || '');
    setPhotoTouched(false);
    setPhotoStatus('');
    setPhotoError('');
    setShowPraise(false);
  }, [stepIdx, habit.id, student.id, dateKey]);

  // Sinkronkan foto yang baru datang dari lazy-load bila pengguna belum mengubah/menghapus foto
  useEffect(() => {
    if (!photoTouched && currentEntry.photo && !photo) {
      setPhoto(currentEntry.photo);
    }
  }, [currentEntry.photo, photo, photoTouched]);

  const firstName = student.name.split(' ')[0];
  const habitName = settings.language === 'su' ? habit.nameSu : habit.name;
  const questionText = settings.language === 'su' ? habit.questionSu(firstName) : habit.question(firstName);

  const persistCurrent = async (
    nextLvl = level,
    nextNote = note,
    nextPhoto = photo,
    nextGen = generalNote,
    explicitPhotoChange = false
  ) => {
    setSaveState('saving');
    const shouldOmitPhoto = !explicitPhotoChange && !photoTouched && currentEntry.hasPhoto && !nextPhoto;
    await onSaveHabit({
      studentId: student.id,
      date: dateKey,
      habitId: habit.id,
      level: nextLvl,
      note: nextNote,
      ...(shouldOmitPhoto ? {} : { photo: nextPhoto }),
      teacherNote: nextGen,
      filledBy: user.name,
    });
    setSaveState('saved');
  };

  const handleSelectLevel = async (lvl) => {
    setLevel(lvl);
    await persistCurrent(lvl, note, photo, generalNote);
  };

  const dictation = useSpeechDictation({
    onResult: async (text) => {
      const merged = note ? `${note} ${text}` : text;
      setNote(merged);
      await persistCurrent(level, merged, photo, generalNote);
    },
  });

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    setPhotoError('');
    setPhotoStatus('');
    try {
      const result = await compressImageFile(file, HABIT_PHOTO_COMPRESS_OPTS);
      setPhotoTouched(true);
      setPhoto(result.dataUrl);
      setPhotoStatus(`Foto dioptimalkan (${result.originalKB} KB → ${result.compressedKB} KB)`);
      await persistCurrent(level, note, result.dataUrl, generalNote, true);
    } catch (err) {
      setPhotoError(err?.message || 'Gagal memproses foto. Coba pilih foto lain.');
    } finally {
      setCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const handleNext = async () => {
    await persistCurrent(level, note, photo, generalNote);
    if (stepIdx < 6) {
      setStepIdx((i) => i + 1);
    } else {
      onBack();
    }
  };

  const handlePrev = async () => {
    await persistCurrent(level, note, photo, generalNote);
    if (stepIdx > 0) {
      setStepIdx((i) => i - 1);
    } else {
      onBack();
    }
  };

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      <div
        className="hero-pastel-card"
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke daftar anak"
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            border: '2px solid var(--primary)',
            background: 'var(--bg-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            cursor: 'pointer',
            color: 'var(--primary-deep)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <AppIcon name="back" size={22} strokeWidth={2.5} />
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: '1.2rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {t.dailyReportTitle}
          </h1>
          <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>
            {student.name} · {student.classGroup} · {formatShortDateId(dateKey)}
          </div>
        </div>
        {onToggleAttention && (
          <button
            type="button"
            aria-pressed={Boolean(student.attention)}
            aria-label={
              student.attention
                ? `Hapus tanda perlu perhatian untuk ${student.name}`
                : `Tandai ${student.name} perlu perhatian`
            }
            title={student.attention ? 'Hapus tanda Perlu Perhatian' : 'Tandai Perlu Perhatian'}
            disabled={togglingAttention}
            onClick={async () => {
              setTogglingAttention(true);
              try {
                await onToggleAttention(student.id, !student.attention);
              } finally {
                setTogglingAttention(false);
              }
            }}
            style={{
              minHeight: 44,
              padding: '0 11px',
              borderRadius: 16,
              flex: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: '0.75rem',
              fontWeight: 800,
              cursor: togglingAttention ? 'wait' : 'pointer',
              opacity: togglingAttention ? 0.65 : 1,
              border:
                settings.theme === 'contrast'
                  ? `2px solid ${student.attention ? '#FFFF00' : '#FFFFFF'}`
                  : student.attention
                  ? '2px solid #DC2626'
                  : '1.5px solid var(--border-input)',
              background:
                settings.theme === 'contrast'
                  ? student.attention
                    ? '#FFFF00'
                    : '#000000'
                  : student.attention
                  ? '#FEE2E2'
                  : 'var(--bg-card)',
              color:
                settings.theme === 'contrast'
                  ? student.attention
                    ? '#000000'
                    : '#FFFFFF'
                  : student.attention
                  ? '#991B1B'
                  : 'var(--text-muted)',
            }}
          >
            <AppIcon name="alert" size={17} strokeWidth={2.4} />
            <span>{student.attention ? 'Perhatian' : 'Tandai'}</span>
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 5, alignItems: 'center', height: 20 }}>
          {HABITS.map((h, i) => {
            const isCurrent = i === stepIdx;
            const isDone = (getHabitSourceEntry(dayData.habits, h.id, 'teacher')?.level || 0) > 0;
            return (
              <button
                key={h.id}
                type="button"
                aria-label={`Langkah ${i + 1}: ${h.name}`}
                onClick={() => setStepIdx(i)}
                style={{
                  flex: 1,
                  height: isCurrent ? 16 : 11,
                  padding: 0,
                  borderRadius: 999,
                  cursor: 'pointer',
                  background: isCurrent
                    ? h.bg
                    : isDone
                    ? settings.theme === 'light'
                      ? h.fg
                      : 'var(--primary)'
                    : 'var(--bg-card)',
                  border: isCurrent
                    ? `2.5px solid ${h.fg}`
                    : isDone
                    ? `2px solid ${settings.theme === 'light' ? h.fg : 'var(--primary)'}`
                    : '2px solid var(--border-input)',
                }}
              />
            );
          })}
        </div>
        <div style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
          {t.habitStep(stepIdx + 1, 7, habitName)}
        </div>
      </div>

      <div
        style={{
          background: settings.theme === 'contrast' ? '#000000' : habit.bg,
          border: settings.theme === 'contrast' ? '2px solid #FFFFFF' : '2px solid rgba(255,255,255,0.75)',
          borderRadius: 24,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 66,
              height: 66,
              borderRadius: 22,
              background: '#FFFFFF',
              border: '3px solid rgba(255,255,255,0.9)',
              boxShadow: '0 6px 16px rgba(15, 23, 42, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
            }}
          >
            <AppIcon name={habit.icon} size={42} color={habit.fg} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.375rem',
                lineHeight: 1.2,
                fontWeight: 800,
                color: settings.theme === 'contrast' ? '#FFFF00' : habit.titleColor,
              }}
            >
              {habitName}
            </h2>
            <div
              style={{
                fontSize: '0.9375rem',
                lineHeight: 1.35,
                color: settings.theme === 'contrast' ? '#FFFFFF' : '#1F2937',
              }}
            >
              {questionText}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            alignSelf: 'flex-start',
            padding: '4px 10px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.85)',
            color: habit.titleColor,
            fontSize: '0.75rem',
            fontWeight: 800,
          }}
        >
          <AppIcon name="gradCap" size={14} color={habit.titleColor} />
          <span>Penilaian Sekolah · Tidak menimpa catatan rumah</span>
        </div>

        <button
          type="button"
          onClick={() => speak(`${habitName}. ${questionText}`)}
          style={{
            alignSelf: 'flex-start',
            minHeight: 44,
            padding: '0 14px',
            borderRadius: 22,
            border: `2px solid ${habit.fg}`,
            background: '#FFFFFF',
            color: habit.titleColor,
            fontSize: '0.875rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
          }}
        >
          <AppIcon name="speakerShort" size={20} color={habit.titleColor} />
          {t.readQuestion}
        </button>

        {parentEntry && parentEntry.level > 0 && (
          <div
            style={{
              background: 'rgba(255,255,255,0.9)',
              borderRadius: 12,
              padding: '8px 10px',
              fontSize: '0.8125rem',
              color: '#1F2937',
              lineHeight: 1.4,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
              <AppIcon name="home" size={15} color="#0B4F4A" />
              <span>
                Catatan Rumah ({parentEntry.filledBy || student.parentName}):{' '}
                {LEVELS[parentEntry.level]?.label} ({LEVELS[parentEntry.level]?.code})
              </span>
            </div>
            {parentEntry.note && <div>“{parentEntry.note}”</div>}
            {parentEntry.photo && (
              <img
                src={parentEntry.photo}
                alt={`Foto dari rumah ${habit.name}`}
                style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10, marginTop: 2 }}
              />
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        {LEVELS.slice(1).map((opt) => {
          const sel = level === opt.level;
          return (
            <button
              key={opt.level}
              type="button"
              aria-pressed={sel}
              onClick={() => handleSelectLevel(opt.level)}
              style={{
                minHeight: 92,
                borderRadius: 18,
                padding: 12,
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                cursor: 'pointer',
                color: 'var(--text-main)',
                border: `${sel ? '3px' : '2px'} solid ${sel ? 'var(--primary)' : 'var(--border-input)'}`,
                background: sel ? 'var(--bg-mint)' : 'var(--bg-card)',
              }}
            >
              <div style={{ width: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <LevelBars level={opt.level} activeColor={settings.theme === 'contrast' ? '#FFFF00' : habit.fg} height={22} width={7} />
                {sel && (
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      background: 'var(--primary)',
                      color: 'var(--primary-text)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AppIcon name="check" size={16} strokeWidth={3} />
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800, lineHeight: 1.2 }}>
                  {settings.language === 'su' ? opt.labelSu : opt.label}
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{opt.code}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label htmlFor="catatan" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
          {t.noteForParent} <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{t.optional}</span>
        </label>
        <textarea
          id="catatan"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => persistCurrent(level, note, photo, generalNote)}
          placeholder="Contoh: Afnan bertanya tentang hewan di buku cerita."
          style={{
            height: 64,
            border: '2px solid var(--border-input)',
            borderRadius: 14,
            padding: '10px 12px',
            fontSize: '0.9375rem',
            lineHeight: 1.35,
            resize: 'none',
            background: 'var(--bg-card)',
            color: 'var(--text-main)',
          }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={dictation.toggle}
            className="btn-pill-outline"
            style={{
              flex: 1,
              borderRadius: 14,
              minHeight: 48,
              borderColor: dictation.listening ? '#DC2626' : 'var(--primary)',
              background: dictation.listening ? '#FEE2E2' : 'var(--bg-card)',
              color: dictation.listening ? '#991B1B' : 'var(--primary-link)',
            }}
          >
            <AppIcon name={dictation.listening ? 'stop' : 'mic'} size={20} />
            <span>{dictation.listening ? 'Stop' : t.speakBtn}</span>
          </button>
          <label
            className="btn-pill-outline"
            style={{ flex: 1, borderRadius: 14, minHeight: 48, opacity: compressingPhoto ? 0.65 : 1 }}
          >
            <AppIcon name="camera" size={20} />
            <span>{compressingPhoto ? 'Memproses...' : t.photoBtn}</span>
            <input
              type="file"
              accept="image/*"
              disabled={compressingPhoto}
              onChange={handlePhotoSelect}
              style={{ display: 'none' }}
            />
          </label>
          <button
            type="button"
            onClick={() => setShowPraise((v) => !v)}
            className="btn-pill-outline"
            style={{ flex: 1, borderRadius: 14, minHeight: 48 }}
          >
            <AppIcon name="star" size={20} />
            <span>{t.praiseBtn}</span>
          </button>
        </div>

        {(dictation.error || photoError) && (
          <div
            role="alert"
            style={{
              padding: '8px 10px',
              borderRadius: 10,
              background: '#FEE2E2',
              border: '1.5px solid #DC2626',
              color: '#991B1B',
              fontSize: '0.8125rem',
              fontWeight: 700,
            }}
          >
            {photoError || dictation.error}
          </div>
        )}

        {photoStatus && photo && (
          <div role="status" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#065F46' }}>
            {photoStatus}
          </div>
        )}

        {showPraise && (
          <div className="card-surface" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Pilih kalimat pujian apresiatif:
            </div>
            {PRAISE_TEMPLATES.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={async () => {
                  const next = note ? `${note} ${p}` : p;
                  setNote(next);
                  setShowPraise(false);
                  await persistCurrent(level, next, photo, generalNote);
                }}
                style={{
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: '1px solid var(--border-card)',
                  background: 'var(--bg-mint)',
                  color: 'var(--text-main)',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {photo && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={photo} alt="Foto kegiatan" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }} />
            <button
              type="button"
              onClick={async () => {
                setPhotoTouched(true);
                setPhoto('');
                await persistCurrent(level, note, '', generalNote, true);
              }}
              className="btn-pill-outline"
            >
              Hapus foto
            </button>
          </div>
        )}

        {stepIdx === 6 && (
          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="general-note" style={{ fontSize: '0.875rem', fontWeight: 800 }}>
              Pesan rangkuman hari ini untuk {student.parentName}
            </label>
            <input
              id="general-note"
              type="text"
              value={generalNote}
              onChange={(e) => setGeneralNote(e.target.value)}
              onBlur={() => persistCurrent(level, note, photo, generalNote)}
              placeholder={`Contoh: ${firstName} semangat belajar dan mau berbagi mainan hari ini.`}
              style={{
                height: 48,
                borderRadius: 12,
                border: '2px solid var(--border-input)',
                padding: '0 12px',
                fontSize: '0.9375rem',
                background: 'var(--bg-card)',
                color: 'var(--text-main)',
              }}
            />
          </div>
        )}
      </div>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" onClick={handlePrev} className="btn-secondary" style={{ flex: 1 }}>
            {t.prevBtn}
          </button>
          <button type="button" onClick={handleNext} className="btn-primary" style={{ flex: 1.4 }}>
            {stepIdx < 6 ? t.saveNextBtn : t.saveFinishBtn}
          </button>
        </div>
        <div style={{ textAlign: 'center', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-muted)' }}>
          {saveState === 'saving'
            ? 'Menyimpan...'
            : isOnline
            ? t.autoSaveInfo
            : 'Mode offline · tersimpan di perangkat, akan disinkronkan otomatis'}
        </div>
      </div>
    </div>
  );
}
