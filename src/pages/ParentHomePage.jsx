import React, { useEffect, useState } from 'react';
import {
  HABITS,
  LEVELS,
  PRAISE_TEMPLATES,
  formatLongDatePill,
  getHabitSourceEntry,
  toDateKey,
} from '../data/habits';
import { AppIcon, LevelBars } from '../components/Icons';
import { useUDL } from '../context/UDLContext';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import {
  AVATAR_COMPRESS_OPTS,
  HABIT_PHOTO_COMPRESS_OPTS,
  compressImageFile,
} from '../utils/imageCompression';
import {
  dismissReminderForToday,
  hasBrowserNotificationSentToday,
  isPastReminderTime,
  isReminderDismissedToday,
  markBrowserNotificationSentToday,
  parseReminderTime,
  showGentleBrowserNotification,
} from '../utils/dailyReminder';

export function ParentHomePage({
  user,
  school,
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
  // 'parent' = Catatan Rumah (bisa diisi wali), 'teacher' = Dari Sekolah (baca-saja)
  const [viewSource, setViewSource] = useState('parent');
  const [selectedHabit, setSelectedHabit] = useState(null);
  const [modalMode, setModalMode] = useState('edit_parent'); // 'edit_parent' | 'view_teacher'
  const [editLevel, setEditLevel] = useState(0);
  const [editNote, setEditNote] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [avatarError, setAvatarError] = useState('');
  const [saving, setSaving] = useState(false);
  const [simpleIndex, setSimpleIndex] = useState(0);
  const todayKey = toDateKey(new Date());
  const [reminderTick, setReminderTick] = useState(() => Date.now());
  const [reminderDismissed, setReminderDismissed] = useState(() =>
    isReminderDismissedToday(student.id, todayKey)
  );

  const schoolReminderFeatureOn = Boolean(school?.dailyReminderEnabled);
  const reminderTimeInfo = parseReminderTime(student?.reminderTime || '19:30');
  const todayHabitsData = reports[student.id]?.[todayKey]?.habits || {};
  const todayParentFilledCount = HABITS.filter(
    (h) => (getHabitSourceEntry(todayHabitsData, h.id, 'parent')?.level || 0) > 0
  ).length;
  const shouldShowGentleReminder = Boolean(
    schoolReminderFeatureOn &&
      student?.reminderEnabled &&
      todayParentFilledCount < 7 &&
      !reminderDismissed &&
      isPastReminderTime(reminderTimeInfo.label, new Date(reminderTick))
  );

  useEffect(() => {
    setReminderDismissed(isReminderDismissedToday(student.id, todayKey));
  }, [student.id, todayKey]);

  // Cek jam pengingat setiap 60 detik ketika fitur pengingat diaktifkan oleh Admin & Wali
  useEffect(() => {
    if (!schoolReminderFeatureOn || !student?.reminderEnabled) return undefined;
    const id = setInterval(() => setReminderTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [schoolReminderFeatureOn, student?.reminderEnabled]);

  // Kirim notifikasi browser lokal maksimal 1x per hari jika sudah lewat jam pengingat & izin diberikan
  useEffect(() => {
    if (!shouldShowGentleReminder) return;
    if (hasBrowserNotificationSentToday(student.id, todayKey)) return;
    showGentleBrowserNotification({
      studentName: student.name,
      reminderTime: reminderTimeInfo.label,
      filledCount: todayParentFilledCount,
    }).then((sent) => {
      if (sent) markBrowserNotificationSentToday(student.id, todayKey);
    });
  }, [
    shouldShowGentleReminder,
    student.id,
    student.name,
    todayKey,
    reminderTimeInfo.label,
    todayParentFilledCount,
  ]);

  const dictation = useSpeechDictation({
    onResult: (text) => setEditNote((prev) => (prev ? `${prev} ${text}` : text)),
  });

  const dayReport = (reports[student.id] && reports[student.id][dateKey]) || { habits: {}, teacherNote: '' };
  const habitsData = dayReport.habits || {};

  const parentFilledCount = HABITS.filter(
    (h) => (getHabitSourceEntry(habitsData, h.id, 'parent')?.level || 0) > 0
  ).length;
  const teacherFilledCount = HABITS.filter(
    (h) => (getHabitSourceEntry(habitsData, h.id, 'teacher')?.level || 0) > 0
  ).length;

  const datePill = formatLongDatePill(dateKey);
  const firstName = student.name.split(' ')[0];

  const openParentEditModal = (habit) => {
    const existing = getHabitSourceEntry(habitsData, habit.id, 'parent');
    dictation.clearError();
    setPhotoStatus('');
    setPhotoError('');
    setSelectedHabit(habit);
    setModalMode('edit_parent');
    setEditLevel(existing?.level || 0);
    setEditNote(existing?.note || '');
    setEditPhoto(existing?.photo || '');
  };

  const openTeacherDetailModal = (habit) => {
    setSelectedHabit(habit);
    setModalMode('view_teacher');
  };

  const handleCardClick = (habit) => {
    if (viewSource === 'parent') {
      openParentEditModal(habit);
    } else {
      openTeacherDetailModal(habit);
    }
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    setPhotoError('');
    setPhotoStatus('');
    try {
      const result = await compressImageFile(file, HABIT_PHOTO_COMPRESS_OPTS);
      setEditPhoto(result.dataUrl);
      setPhotoStatus(`Foto dioptimalkan (${result.originalKB} KB → ${result.compressedKB} KB)`);
    } catch (err) {
      setPhotoError(err?.message || 'Gagal memproses foto. Coba pilih foto lain.');
    } finally {
      setCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    try {
      const result = await compressImageFile(file, AVATAR_COMPRESS_OPTS);
      await onUploadStudentPhoto(student.id, result.dataUrl);
    } catch (err) {
      setAvatarError(err?.message || 'Gagal mengunggah foto profil anak.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveModal = async () => {
    if (!selectedHabit) return;
    setSaving(true);
    try {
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
    } finally {
      setSaving(false);
    }
  };

  const readSummary = () => {
    const sourceLabel = viewSource === 'parent' ? 'Catatan Rumah' : 'Laporan Dari Sekolah';
    const summaryParts = HABITS.map((h) => {
      const entry = getHabitSourceEntry(habitsData, h.id, viewSource);
      const lvl = entry?.level || 0;
      const lvlInfo = LEVELS[lvl] || LEVELS[0];
      const name = settings.language === 'su' ? h.nameSu : h.name;
      const text = settings.language === 'su' ? lvlInfo.labelSu : lvlInfo.label;
      return `${name}: ${text}`;
    }).join('. ');
    const teacherMsg = dayReport.teacherNote ? `Pesan ${teacherName}: ${dayReport.teacherNote}` : '';
    speak(
      `Assalamu'alaikum ${user.name}. ${sourceLabel} untuk ${student.name} tanggal ${datePill.dateText}. Di rumah ${parentFilledCount} dari 7 sudah diisi. Di sekolah ${teacherFilledCount} dari 7 sudah diisi guru. ${summaryParts}. ${teacherMsg}`
    );
  };

  const visibleHabits = settings.simpleMode ? [HABITS[simpleIndex]] : HABITS;
  const activeTeacherEntry = selectedHabit
    ? getHabitSourceEntry(habitsData, selectedHabit.id, 'teacher')
    : null;
  const activeParentEntry = selectedHabit
    ? getHabitSourceEntry(habitsData, selectedHabit.id, 'parent')
    : null;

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
        className="hero-pastel-card"
        style={{
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {avatarError && (
          <div
            role="alert"
            style={{
              padding: '6px 10px',
              borderRadius: 10,
              background: '#FEE2E2',
              border: '1.5px solid #DC2626',
              color: '#991B1B',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            {avatarError}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <label
            title="Ubah foto anak"
            style={{
              width: 54,
              height: 54,
              borderRadius: 20,
              background: student.photo ? 'transparent' : student.abg || 'var(--bg-mint)',
              color: student.afg || 'var(--primary-link)',
              fontSize: '1rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
              overflow: 'hidden',
              cursor: 'pointer',
              border: '3px solid #FFFFFF',
              boxShadow: '0 4px 12px rgba(13, 148, 136, 0.16)',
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
            <div style={{ fontSize: '1.125rem', fontWeight: 800, lineHeight: 1.2, color: 'var(--primary-deep)' }}>
              {student.name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '2px 10px',
                  borderRadius: 999,
                  background: 'var(--bg-card)',
                  border: '1.5px solid var(--border-card)',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  color: 'var(--primary-link)',
                }}
              >
                {student.classGroup}
              </span>
              {parentFilledCount === 7 && teacherFilledCount === 7 && (
                <span
                  style={{
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: '#D1FAE5',
                    color: '#065F46',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <AppIcon name="star" size={12} />
                  Lengkap 7/7!
                </span>
              )}
            </div>
          </div>

          <label
            style={{
              padding: '7px 12px',
              borderRadius: 16,
              background: 'var(--bg-amber)',
              color: 'var(--text-amber)',
              fontSize: '0.78rem',
              fontWeight: 800,
              textAlign: 'center',
              cursor: 'pointer',
              position: 'relative',
              border: '2px solid rgba(255,255,255,0.75)',
              boxShadow: '0 3px 8px rgba(180, 83, 9, 0.12)',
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

        {/* Bilah Progres Ceria Harian */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            <span>Progres 7 Kebiasaan Hari Ini</span>
            <span style={{ color: 'var(--primary-deep)' }}>
              {Math.round(((viewSource === 'parent' ? parentFilledCount : teacherFilledCount) / 7) * 100)}%
            </span>
          </div>
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.75)',
              border: '1px solid var(--border-card)',
              overflow: 'hidden',
            }}
            aria-hidden="true"
          >
            <div
              style={{
                width: `${Math.round(((viewSource === 'parent' ? parentFilledCount : teacherFilledCount) / 7) * 100)}%`,
                height: '100%',
                borderRadius: 999,
                background:
                  settings.theme === 'contrast'
                    ? '#FFFF00'
                    : viewSource === 'parent'
                    ? 'var(--warm-gradient)'
                    : 'var(--primary-gradient)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
        </div>
      </div>

      {/* Banner Pengingat Lembut Harian (muncul hanya jika diaktifkan Admin & Wali, lewat jam pengingat, dan hari ini belum 7/7) */}
      {shouldShowGentleReminder && (
        <div
          role="region"
          aria-label="Pengingat Lembut Harian"
          className="card-surface"
          style={{
            padding: 14,
            background:
              settings.theme === 'contrast'
                ? '#000000'
                : settings.theme === 'dark'
                ? 'var(--bg-card)'
                : 'linear-gradient(135deg, #FFF7E0 0%, #FFEEDB 100%)',
            borderColor: settings.theme === 'contrast' ? '#FFFF00' : '#F59E0B',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <span
              className="paud-icon-badge"
              style={{ background: '#FDE68A', color: '#92400E', width: 42, height: 42, borderRadius: 14 }}
            >
              <AppIcon name="clock" size={22} color="#92400E" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: settings.theme === 'contrast' ? '#FFFF00' : '#92400E' }}>
                Pengingat Lembut · Pukul {reminderTimeInfo.label}
              </div>
              <div style={{ fontSize: '0.84rem', lineHeight: 1.42, color: 'var(--text-main)', marginTop: 2 }}>
                Assalamu&apos;alaikum {user.name}, yuk luangkan 1 menit mencatat kebiasaan <strong>{firstName}</strong> hari ini ({todayParentFilledCount}/7 terisi).
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setViewSource('parent');
                if (dateKey !== todayKey) onChangeDate?.(todayKey);
                const firstUnfilled =
                  HABITS.find(
                    (h) => !(getHabitSourceEntry(todayHabitsData, h.id, 'parent')?.level > 0)
                  ) || HABITS[0];
                const existing = getHabitSourceEntry(todayHabitsData, firstUnfilled.id, 'parent');
                dictation.clearError();
                setPhotoStatus('');
                setPhotoError('');
                setSelectedHabit(firstUnfilled);
                setModalMode('edit_parent');
                setEditLevel(existing?.level || 0);
                setEditNote(existing?.note || '');
                setEditPhoto(existing?.photo || '');
              }}
              className="btn-primary"
              style={{ flex: 1.3, minHeight: 44, fontSize: '0.875rem' }}
            >
              Isi Sekarang
            </button>
            <button
              type="button"
              onClick={() => {
                dismissReminderForToday(student.id, todayKey);
                setReminderDismissed(true);
              }}
              className="btn-secondary"
              style={{ flex: 1, minHeight: 44, fontSize: '0.84rem' }}
            >
              Ingatkan Besok
            </button>
          </div>
        </div>
      )}

      {/* Pemisah Jelas: Catatan Rumah (Wali) vs Dari Sekolah (Guru) */}
      <div
        role="tablist"
        aria-label="Pilih sumber penilaian"
        className="responsive-grid-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewSource === 'parent'}
          onClick={() => setViewSource('parent')}
          style={{
            minHeight: 58,
            borderRadius: 18,
            padding: '8px 12px',
            border:
              viewSource === 'parent'
                ? `2px solid ${settings.theme === 'contrast' ? '#FFFF00' : 'transparent'}`
                : '2px solid var(--border-card)',
            background:
              viewSource === 'parent'
                ? settings.theme === 'contrast'
                  ? '#FFFF00'
                  : 'var(--warm-gradient)'
                : 'var(--bg-card)',
            color:
              viewSource === 'parent'
                ? settings.theme === 'contrast'
                  ? '#000000'
                  : '#FFFFFF'
                : 'var(--text-main)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            cursor: 'pointer',
            textAlign: 'left',
            boxShadow:
              viewSource === 'parent'
                ? '0 6px 16px rgba(234, 88, 12, 0.24)'
                : 'var(--shadow-card)',
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              background: viewSource === 'parent' ? 'rgba(255,255,255,0.22)' : 'var(--bg-amber)',
              color: viewSource === 'parent' ? 'inherit' : 'var(--text-amber)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
            }}
          >
            <AppIcon name="home" size={19} />
          </span>
          <div>
            <div style={{ fontSize: '0.875rem', fontWeight: 800, lineHeight: 1.15 }}>Catatan Rumah</div>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.92 }}>
              Isi wali · {parentFilledCount}/7
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={viewSource === 'teacher'}
          onClick={() => setViewSource('teacher')}
          style={{
            minHeight: 58,
            borderRadius: 18,
            padding: '8px 12px',
            border:
              viewSource === 'teacher'
                ? `2px solid ${settings.theme === 'contrast' ? '#FFFF00' : 'transparent'}`
                : '2px solid var(--border-card)',
            background:
              viewSource === 'teacher'
                ? settings.theme === 'contrast'
                  ? '#FFFF00'
                  : 'var(--primary-gradient)'
                : 'var(--bg-card)',
            color:
              viewSource === 'teacher'
                ? settings.theme === 'contrast'
                  ? '#000000'
                  : '#FFFFFF'
                : 'var(--text-main)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            cursor: 'pointer',
            textAlign: 'left',
            boxShadow:
              viewSource === 'teacher'
                ? '0 6px 16px rgba(13, 148, 136, 0.24)'
                : 'var(--shadow-card)',
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              background: viewSource === 'teacher' ? 'rgba(255,255,255,0.22)' : 'var(--bg-mint)',
              color: viewSource === 'teacher' ? 'inherit' : 'var(--primary-deep)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
            }}
          >
            <AppIcon name="gradCap" size={19} />
          </span>
          <div>
            <div style={{ fontSize: '0.875rem', fontWeight: 800, lineHeight: 1.15 }}>Dari Sekolah</div>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.92 }}>
              Isi guru · {teacherFilledCount}/7
            </div>
          </div>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.0625rem', fontWeight: 800 }}>
            {viewSource === 'parent' ? 'Isian Rumah (Ketuk untuk mengisi)' : 'Hasil Pengamatan Guru di Sekolah'}
          </h2>
          <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-link)' }}>
            {viewSource === 'parent'
              ? `${parentFilledCount} dari 7 diisi`
              : `${teacherFilledCount} dari 7 diisi`}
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
            const pEntry = getHabitSourceEntry(habitsData, h.id, 'parent');
            const tEntry = getHabitSourceEntry(habitsData, h.id, 'teacher');
            const pLvl = pEntry?.level || 0;
            const tLvl = tEntry?.level || 0;

            const activeEntry = viewSource === 'parent' ? pEntry : tEntry;
            const otherEntry = viewSource === 'parent' ? tEntry : pEntry;
            const activeLvl = activeEntry?.level || 0;
            const otherLvl = otherEntry?.level || 0;

            const activeObj = LEVELS[activeLvl] || LEVELS[0];
            const otherObj = LEVELS[otherLvl] || LEVELS[0];
            const isLight = settings.theme === 'light';

            const cardBg = activeLvl > 0 ? (isLight ? h.bg : 'var(--bg-card)') : 'var(--bg-card)';
            const iconBg = activeLvl > 0 ? (isLight ? '#FFFFFF' : h.bg) : h.bg;
            const borderColor = activeLvl > 0 ? (isLight ? h.bg : 'var(--primary)') : isLight ? h.bg : 'var(--border-input)';

            const isDiff = pLvl > 0 && tLvl > 0 && Math.abs(pLvl - tLvl) >= 2;

            return (
              <button
                key={h.id}
                type="button"
                onClick={() => handleCardClick(h)}
                className="habit-card-row"
                style={{
                  minHeight: 68,
                  width: '100%',
                  borderRadius: 20,
                  padding: '10px 13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: cardBg,
                  border: `2px ${activeLvl > 0 ? 'solid' : 'dashed'} ${borderColor}`,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: activeLvl > 0 && isLight ? '#1F2937' : 'var(--text-main)',
                }}
              >
                <div
                  className="paud-icon-badge"
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 17,
                    background: iconBg,
                    border: activeLvl > 0 && isLight ? '2.5px solid rgba(255,255,255,0.95)' : '2px solid rgba(255,255,255,0.75)',
                  }}
                >
                  <AppIcon name={h.icon} size={30} color={h.fg} />
                </div>

                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ fontSize: '0.9375rem', fontWeight: 800, lineHeight: 1.2 }}>
                    {settings.language === 'su' ? h.nameSu : h.name}
                  </div>
                  <div
                    style={{
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      color: activeLvl > 0 && isLight ? '#1F2937' : 'var(--text-muted)',
                    }}
                  >
                    {activeLvl > 0
                      ? `${settings.language === 'su' ? activeObj.labelSu : activeObj.label} (${activeObj.code})`
                      : viewSource === 'parent'
                      ? 'Belum diisi di rumah · Ketuk untuk isi'
                      : 'Belum diisi guru'}
                  </div>

                  {otherLvl > 0 && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        alignSelf: 'flex-start',
                        marginTop: 2,
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        background: isDiff ? '#FEF3C7' : 'rgba(255,255,255,0.78)',
                        color: isDiff ? '#92400E' : '#1F2937',
                        border: isDiff ? '1px solid #F59E0B' : '1px solid rgba(0,0,0,0.12)',
                      }}
                    >
                      <AppIcon name={viewSource === 'parent' ? 'gradCap' : 'home'} size={12} />
                      <span>
                        {viewSource === 'parent' ? 'Sekolah' : 'Rumah'}: {otherObj.label} ({otherObj.code})
                      </span>
                    </div>
                  )}
                </div>

                <LevelBars
                  level={activeLvl}
                  activeColor={isLight ? h.fg : 'var(--primary)'}
                  offColor={activeLvl > 0 && isLight ? '#FFFFFF' : '#D1D5DB'}
                />
              </button>
            );
          })}
        </div>
      </div>

      {(() => {
        const homeNoteText = (dayReport.teacherNote || '').trim();
        const homeNoteAuthor =
          homeNoteText && dayReport.teacherNoteBy ? dayReport.teacherNoteBy : teacherName;
        return (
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
                  homeNoteText
                    ? `Pesan ${homeNoteAuthor}: ${homeNoteText}`
                    : `Belum ada catatan khusus dari ${homeNoteAuthor} untuk tanggal ini.`
                )
              }
              aria-label={`Dengarkan pesan ${homeNoteAuthor}`}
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
            <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={onOpenMessages} role="button" tabIndex={0}>
              <div style={{ fontSize: '0.875rem', fontWeight: 800 }}>{t.teacherMessage(homeNoteAuthor)}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                {homeNoteText || 'Belum ada catatan khusus hari ini. Ketuk untuk kirim pesan ke guru.'}
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL ISI CATATAN RUMAH (WALI) */}
      {selectedHabit && modalMode === 'edit_parent' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Isi catatan rumah ${selectedHabit.name}`}>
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
                  <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-link)' }}>
                    Catatan Rumah (Wali Murid)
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

            <div
              style={{
                background: 'var(--bg-mint)',
                border: '1.5px solid var(--primary)',
                borderRadius: 12,
                padding: '8px 12px',
                fontSize: '0.8125rem',
                fontWeight: 700,
                color: 'var(--primary-deep)',
              }}
            >
              Tersimpan terpisah sebagai <strong>Catatan Rumah</strong> — tidak menimpa hasil pengisian guru di sekolah.
            </div>

            {activeTeacherEntry && activeTeacherEntry.level > 0 && (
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
                  <AppIcon name="gradCap" size={16} />
                  <span>
                    Di Sekolah ({activeTeacherEntry.filledBy || teacherName}):{' '}
                    {LEVELS[activeTeacherEntry.level]?.label} ({LEVELS[activeTeacherEntry.level]?.code})
                  </span>
                </div>
                {activeTeacherEntry.note && (
                  <div style={{ marginTop: 4 }}>“{activeTeacherEntry.note}”</div>
                )}
              </div>
            )}

            <div style={{ fontSize: '0.9375rem', fontWeight: 700 }}>
              {settings.language === 'su'
                ? selectedHabit.questionSu(firstName)
                : selectedHabit.question(firstName)}
            </div>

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
                <button
                  type="button"
                  onClick={dictation.toggle}
                  className="btn-pill-outline"
                  style={{
                    flex: 1,
                    borderColor: dictation.listening ? '#DC2626' : 'var(--primary)',
                    background: dictation.listening ? '#FEE2E2' : 'var(--bg-card)',
                    color: dictation.listening ? '#991B1B' : 'var(--primary-link)',
                  }}
                >
                  <AppIcon name={dictation.listening ? 'stop' : 'mic'} size={18} />
                  <span>{dictation.listening ? 'Stop' : t.speakBtn}</span>
                </button>
                <label className="btn-pill-outline" style={{ flex: 1, opacity: compressingPhoto ? 0.65 : 1 }}>
                  <AppIcon name="camera" size={18} />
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
                  onClick={() => setEditNote(PRAISE_TEMPLATES[0])}
                  className="btn-pill-outline"
                  style={{ flex: 1 }}
                >
                  <AppIcon name="star" size={18} />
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
              {photoStatus && editPhoto && (
                <div role="status" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#065F46' }}>
                  {photoStatus}
                </div>
              )}
              {editPhoto && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                  <img
                    src={editPhoto}
                    alt="Lampiran kebiasaan"
                    style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 12 }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setEditPhoto('');
                      setPhotoStatus('');
                    }}
                    className="btn-pill-outline"
                  >
                    Hapus foto
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setSelectedHabit(null)} className="btn-secondary" style={{ flex: 1 }}>
                Tutup
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveModal}
                className="btn-primary"
                style={{ flex: 1.5 }}
              >
                {saving ? 'Menyimpan...' : 'Simpan Catatan Rumah'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL DARI SEKOLAH (BACA-SAJA UNTUK WALI) */}
      {selectedHabit && modalMode === 'view_teacher' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Detail laporan sekolah ${selectedHabit.name}`}>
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
                  <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-link)' }}>
                    Hasil Pengamatan Sekolah (Guru)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeTeacherEntry && activeTeacherEntry.level > 0) {
                    const lbl = LEVELS[activeTeacherEntry.level]?.label || '';
                    speak(
                      `${selectedHabit.name} di sekolah: ${lbl}. ${activeTeacherEntry.note || ''}`
                    );
                  } else {
                    speak(`${selectedHabit.name} di sekolah belum diisi oleh guru.`);
                  }
                }}
                aria-label="Dengarkan hasil sekolah"
                className="btn-tts"
              >
                <AppIcon name="speakerShort" size={20} />
              </button>
            </div>

            {activeTeacherEntry && activeTeacherEntry.level > 0 ? (
              <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '1.0625rem', fontWeight: 800 }}>
                      {LEVELS[activeTeacherEntry.level]?.label} ({LEVELS[activeTeacherEntry.level]?.code})
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      Diisi oleh {activeTeacherEntry.filledBy || teacherName}
                    </div>
                  </div>
                  <LevelBars level={activeTeacherEntry.level} activeColor={selectedHabit.fg} height={24} width={7} />
                </div>
                {activeTeacherEntry.note && (
                  <div style={{ background: 'var(--bg-mint)', padding: '8px 12px', borderRadius: 10, fontSize: '0.875rem' }}>
                    “{activeTeacherEntry.note}”
                  </div>
                )}
                {activeTeacherEntry.photo && (
                  <img
                    src={activeTeacherEntry.photo}
                    alt={`Foto kegiatan sekolah ${selectedHabit.name}`}
                    style={{ maxHeight: 200, borderRadius: 12, objectFit: 'cover' }}
                  />
                )}
              </div>
            ) : (
              <div className="card-surface" style={{ padding: 14, fontSize: '0.9375rem', color: 'var(--text-muted)' }}>
                Guru belum mengisi kebiasaan ini untuk tanggal {datePill.dateText}.
              </div>
            )}

            <div
              style={{
                background: 'var(--bg-subtle)',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: '0.8125rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div>
                <strong>Catatan Rumah Anda:</strong>{' '}
                {activeParentEntry && activeParentEntry.level > 0
                  ? `${LEVELS[activeParentEntry.level]?.label} (${LEVELS[activeParentEntry.level]?.code})`
                  : 'Belum diisi'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setSelectedHabit(null)} className="btn-secondary" style={{ flex: 1 }}>
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewSource('parent');
                  openParentEditModal(selectedHabit);
                }}
                className="btn-primary"
                style={{ flex: 1.5 }}
              >
                {activeParentEntry?.level > 0 ? 'Ubah Catatan Rumah' : 'Isi Catatan Rumah'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
