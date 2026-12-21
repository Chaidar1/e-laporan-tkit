import React, { useEffect, useMemo, useState } from 'react';
import {
  HABITS,
  LEVELS,
  PRAISE_TEMPLATES,
  computeSemesterDailySuggestions,
  formatShortDateId,
  getHabitSourceEntry,
  getSemesterInfo,
} from '../data/habits';
import { AppIcon, LevelBars } from './Icons';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { useUDL } from '../context/UDLContext';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import { SEMESTER_DOC_PHOTO_OPTS, compressImageFile } from '../utils/imageCompression';

const MAX_TEACHER_SEMESTER_PHOTOS = 7;
const MAX_PARENT_SEMESTER_PHOTOS = 4;

export function SemesterRecapEditor({
  student,
  semesterKey,
  source, // 'parent' | 'teacher'
  semesterEntry,
  studentDailyReports,
  onSave,
  onCancel,
}) {
  const { settings, speak } = useUDL();
  const info = useMemo(() => getSemesterInfo(semesterKey), [semesterKey]);
  const otherSource = source === 'teacher' ? 'parent' : 'teacher';
  const maxPhotos = source === 'teacher' ? MAX_TEACHER_SEMESTER_PHOTOS : MAX_PARENT_SEMESTER_PHOTOS;

  const suggestions = useMemo(
    () => computeSemesterDailySuggestions(studentDailyReports, semesterKey, source),
    [studentDailyReports, semesterKey, source]
  );

  const buildInitialDraft = () => {
    const map = {};
    for (const h of HABITS) {
      const existing = getHabitSourceEntry(semesterEntry?.habits, h.id, source);
      map[h.id] = {
        level: existing?.level || 0,
        note: existing?.note || '',
      };
    }
    return map;
  };

  const [draft, setDraft] = useState(buildInitialDraft);
  const [overallNote, setOverallNote] = useState(() =>
    source === 'teacher' ? semesterEntry?.teacherNote || '' : semesterEntry?.parentNote || ''
  );
  const [photos, setPhotos] = useState(() => {
    const list = source === 'teacher' ? semesterEntry?.teacherPhotos : semesterEntry?.parentPhotos;
    return Array.isArray(list) ? list.slice(0, maxPhotos) : [];
  });
  const [photosTouched, setPhotosTouched] = useState(false);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoStatus, setPhotoStatus] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [showDailyPhotoPicker, setShowDailyPhotoPicker] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [expandedNotes, setExpandedNotes] = useState(() => {
    const exp = {};
    for (const h of HABITS) {
      const existing = getHabitSourceEntry(semesterEntry?.habits, h.id, source);
      if (existing?.note) exp[h.id] = true;
    }
    return exp;
  });
  const [showPraise, setShowPraise] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoFillInfo, setAutoFillInfo] = useState('');

  // Kumpulkan foto dari catatan harian semester ini untuk fitur "Ambil dari Foto Harian"
  const dailyPhotoPool = useMemo(() => {
    const items = [];
    const entries = Object.entries(studentDailyReports || {})
      .filter(([dk]) => dk >= info.startDate && dk <= info.endDate)
      .sort(([a], [b]) => b.localeCompare(a));
    for (const [dk, rep] of entries) {
      for (const h of HABITS) {
        const entry = getHabitSourceEntry(rep?.habits, h.id, source);
        if (entry?.photo) {
          items.push({
            key: `${dk}-${h.id}`,
            dataUrl: entry.photo,
            defaultCaption: entry.note ? `${h.name}: ${entry.note.slice(0, 80)}` : `${h.name} (${formatShortDateId(dk)})`,
            habitName: h.name,
            dateLabel: formatShortDateId(dk),
          });
        }
      }
    }
    return items;
  }, [studentDailyReports, info.startDate, info.endDate, source]);

  useEffect(() => {
    setDraft(buildInitialDraft());
    setOverallNote(
      source === 'teacher' ? semesterEntry?.teacherNote || '' : semesterEntry?.parentNote || ''
    );
    const list = source === 'teacher' ? semesterEntry?.teacherPhotos : semesterEntry?.parentPhotos;
    setPhotos(Array.isArray(list) ? list.slice(0, maxPhotos) : []);
    setPhotosTouched(false);
    setPhotoStatus('');
    setPhotoError('');
    setShowDailyPhotoPicker(false);
    const exp = {};
    for (const h of HABITS) {
      const existing = getHabitSourceEntry(semesterEntry?.habits, h.id, source);
      if (existing?.note) exp[h.id] = true;
    }
    setExpandedNotes(exp);
    setAutoFillInfo('');
  }, [student?.id, semesterKey, source, semesterEntry?.updatedAt]);

  // Sinkronkan foto dokumentasi ketika lazy-load selesai tanpa mengganggu draft kebiasaan/catatan
  useEffect(() => {
    if (photosTouched || !semesterEntry?.photosLoaded) return;
    const list = source === 'teacher' ? semesterEntry?.teacherPhotos : semesterEntry?.parentPhotos;
    if (Array.isArray(list)) {
      setPhotos(list.slice(0, maxPhotos));
    }
  }, [semesterEntry?.photosLoaded, semesterEntry?.teacherPhotos, semesterEntry?.parentPhotos, source, maxPhotos, photosTouched]);

  const handleUploadPhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const remaining = maxPhotos - photos.length;
    if (remaining <= 0) {
      setPhotoError(`Maksimal ${maxPhotos} foto dokumentasi per semester.`);
      return;
    }

    setCompressingPhoto(true);
    setPhotoError('');
    setPhotoStatus('');
    const chosen = files.slice(0, remaining);
    const added = [];
    try {
      for (const file of chosen) {
        const res = await compressImageFile(file, SEMESTER_DOC_PHOTO_OPTS);
        added.push({
          id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl: res.dataUrl,
          caption: '',
        });
      }
      setPhotosTouched(true);
      setPhotos((prev) => [...prev, ...added].slice(0, maxPhotos));
      setPhotoStatus(
        `${added.length} foto ditambahkan & dioptimalkan otomatis.` +
          (files.length > remaining ? ` (Maksimal ${maxPhotos} foto.)` : '')
      );
    } catch (err) {
      setPhotoError(err?.message || 'Gagal memproses foto. Coba pilih foto lain.');
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handlePickDailyPhoto = async (item) => {
    if (photos.length >= maxPhotos) {
      setPhotoError(`Maksimal ${maxPhotos} foto dokumentasi per semester.`);
      return;
    }
    setPhotoError('');
    setCompressingPhoto(true);
    try {
      let finalDataUrl = item.dataUrl;
      if (finalDataUrl.length > 350_000) {
        const resp = await fetch(finalDataUrl);
        const blob = await resp.blob();
        const file = new File([blob], 'daily.jpg', { type: blob.type || 'image/jpeg' });
        const compressed = await compressImageFile(file, SEMESTER_DOC_PHOTO_OPTS);
        finalDataUrl = compressed.dataUrl;
      }
      setPhotosTouched(true);
      setPhotos((prev) => {
        if (prev.length >= maxPhotos) return prev;
        return [
          ...prev,
          {
            id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            dataUrl: finalDataUrl,
            caption: item.defaultCaption.slice(0, 140),
          },
        ];
      });
      setPhotoStatus('Foto dari catatan harian berhasil ditambahkan.');
    } catch {
      setPhotoError('Gagal menambahkan foto dari catatan harian.');
    } finally {
      setCompressingPhoto(false);
    }
  };

  const dictation = useSpeechDictation({
    onResult: (tr) => setOverallNote((prev) => (prev ? `${prev} ${tr}` : tr)),
  });

  const filledCount = HABITS.filter((h) => (draft[h.id]?.level || 0) > 0).length;

  const handleApplyDailySuggestions = () => {
    let applied = 0;
    setDraft((prev) => {
      const next = { ...prev };
      for (const h of HABITS) {
        const s = suggestions.byHabit[h.id];
        if (s?.suggestedLevel > 0) {
          next[h.id] = { ...next[h.id], level: s.suggestedLevel };
          applied += 1;
        }
      }
      return next;
    });
    setAutoFillInfo(
      applied > 0
        ? `${applied} kebiasaan terisi otomatis dari rata-rata catatan harian. Anda tetap bisa menyesuaikannya sebelum menyimpan.`
        : 'Belum ada data harian yang bisa dirangkum pada semester ini.'
    );
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (dictation.listening) dictation.stop();
    setSaving(true);
    try {
      const habitsPayload = HABITS.map((h) => ({
        habitId: h.id,
        level: draft[h.id]?.level || 0,
        note: (draft[h.id]?.note || '').trim(),
      }));
      const payload = {
        studentId: student.id,
        semesterKey,
        habits: habitsPayload,
      };
      const shouldSendPhotos = semesterEntry?.photosLoaded !== false || photosTouched;
      if (source === 'teacher') {
        payload.teacherNote = overallNote.trim();
        if (shouldSendPhotos) {
          payload.teacherPhotos = photos.map((p) => ({
            id: p.id,
            dataUrl: p.dataUrl,
            caption: (p.caption || '').trim().slice(0, 140),
          }));
        }
      } else {
        payload.parentNote = overallNote.trim();
        if (shouldSendPhotos) {
          payload.parentPhotos = photos.map((p) => ({
            id: p.id,
            dataUrl: p.dataUrl,
            caption: (p.caption || '').trim().slice(0, 140),
          }));
        }
      }
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Banner Rekap Hibrida */}
      {suggestions.totalDaysWithData > 0 ? (
        <div
          style={{
            background: 'var(--bg-mint)',
            border: '2px solid var(--primary)',
            borderRadius: 16,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            Tersedia catatan harian dari {suggestions.totalDaysWithData} hari pada {info.shortLabel}.
          </div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            Anda bisa mengisi otomatis dari rata-rata harian lalu menyesuaikan bila perlu, atau langsung pilih manual di bawah ini.
          </div>
          <button
            type="button"
            onClick={handleApplyDailySuggestions}
            className="btn-secondary"
            style={{ minHeight: 44, fontSize: '0.875rem' }}
          >
            <AppIcon name="check" size={18} />
            <span>Isi Otomatis dari Catatan Harian</span>
          </button>
          {autoFillInfo && (
            <div role="status" style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--primary-deep)' }}>
              {autoFillInfo}
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            background: 'var(--bg-subtle)',
            borderRadius: 14,
            padding: '10px 12px',
            fontSize: '0.8125rem',
            color: 'var(--text-muted)',
            lineHeight: 1.45,
          }}
        >
          <strong>Pengisian langsung 1x per semester:</strong> Tidak perlu mengisi catatan harian/pekanan terlebih dahulu. Cukup pilih capaian 7 kebiasaan anak selama <strong>{info.label}</strong> di bawah ini.
        </div>
      )}

      {/* Progress pill */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
          7 Kebiasaan ({source === 'teacher' ? 'Penilaian Sekolah' : 'Catatan Rumah'})
        </div>
        <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-link)' }}>
          {filledCount} / 7 dipilih
        </div>
      </div>

      {/* Daftar 7 Kebiasaan */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {HABITS.map((h) => {
          const cur = draft[h.id] || { level: 0, note: '' };
          const sug = suggestions.byHabit[h.id];
          const otherEntry = getHabitSourceEntry(semesterEntry?.habits, h.id, otherSource);
          const otherObj = otherEntry?.level ? LEVELS[otherEntry.level] : null;
          const sugObj = sug?.suggestedLevel ? LEVELS[sug.suggestedLevel] : null;
          const noteOpen = Boolean(expandedNotes[h.id] || cur.note);
          const habitTitle = settings.language === 'su' ? h.nameSu : h.name;

          return (
            <div
              key={h.id}
              className="card-surface"
              style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      background: h.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: 'none',
                    }}
                  >
                    <AppIcon name={h.icon} size={22} color={h.fg} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9375rem', fontWeight: 800, lineHeight: 1.2 }}>{habitTitle}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                      {sugObj && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 999,
                            background: 'var(--bg-amber)',
                            color: 'var(--text-amber)',
                          }}
                        >
                          Saran harian ({sug.count} hr): {sugObj.code}
                        </span>
                      )}
                      {otherObj && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 999,
                            background: 'var(--bg-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {otherSource === 'teacher' ? 'Sekolah' : 'Rumah'}: {otherObj.code}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedNotes((prev) => ({ ...prev, [h.id]: !noteOpen }))
                  }
                  style={{
                    minHeight: 36,
                    padding: '4px 10px',
                    borderRadius: 10,
                    border: '1.5px solid var(--border-input)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-muted)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    flex: 'none',
                  }}
                >
                  {noteOpen ? 'Tutup catatan' : '+ Catatan'}
                </button>
              </div>

              <div className="level-grid-4">
                {[1, 2, 3, 4].map((lvl) => {
                  const obj = LEVELS[lvl];
                  const active = cur.level === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          [h.id]: { ...prev[h.id], level: active ? 0 : lvl },
                        }))
                      }
                      style={{
                        minHeight: 58,
                        borderRadius: 12,
                        padding: '6px 4px',
                        border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                        background: active ? 'var(--bg-mint)' : 'var(--bg-card)',
                        color: 'var(--text-main)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                        cursor: 'pointer',
                      }}
                    >
                      <LevelBars level={lvl} activeColor={h.fg} height={14} width={4} />
                      <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: active ? 'var(--primary-deep)' : 'var(--text-main)' }}>
                        {obj.code}
                      </span>
                      <span style={{ fontSize: '0.67rem', fontWeight: 700, lineHeight: 1.1, textAlign: 'center', color: 'var(--text-muted)' }}>
                        {settings.language === 'su' ? obj.labelSu : obj.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {noteOpen && (
                <input
                  type="text"
                  value={cur.note}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [h.id]: { ...prev[h.id], note: e.target.value },
                    }))
                  }
                  placeholder={`Catatan singkat ${habitTitle.toLowerCase()} selama 1 semester (opsional)...`}
                  maxLength={500}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    border: '2px solid var(--border-input)',
                    padding: '0 12px',
                    fontSize: '0.875rem',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Catatan Refleksi Semester */}
      <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <label htmlFor="sem-overall-note" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
              {source === 'teacher' ? 'Catatan Refleksi Semester (Sekolah)' : 'Catatan Refleksi Semester (Rumah)'}
            </label>
            {source === 'teacher' && semesterEntry?.teacherNote && semesterEntry?.teacherNoteBy && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Terakhir ditulis oleh: {semesterEntry.teacherNoteBy}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              speak(
                overallNote
                  ? overallNote
                  : 'Tulis atau ucapkan ringkasan perkembangan anak selama satu semester.'
              )
            }
            aria-label="Bacakan catatan refleksi"
            className="btn-tts"
            style={{ minWidth: 40, minHeight: 40 }}
          >
            <AppIcon name="speakerShort" size={18} />
          </button>
        </div>

        <textarea
          id="sem-overall-note"
          rows={3}
          maxLength={1000}
          value={overallNote}
          onChange={(e) => setOverallNote(e.target.value)}
          placeholder={
            source === 'teacher'
              ? `Contoh: Alhamdulillah selama ${info.label}, ${student.name} menunjukkan perkembangan yang sangat baik dalam kemandirian dan ibadah...`
              : `Contoh: Di rumah, ${student.name} semakin semangat bangun pagi dan berdoa sebelum tidur...`
          }
          style={{
            width: '100%',
            borderRadius: 12,
            border: '2px solid var(--border-input)',
            padding: '10px 12px',
            fontSize: '0.9375rem',
            background: 'var(--bg-card)',
            color: 'var(--text-main)',
            resize: 'vertical',
          }}
        />

        {dictation.error && (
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
            {dictation.error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={dictation.toggle}
            className="btn-pill-outline"
            style={{
              minHeight: 42,
              background: dictation.listening ? 'var(--bg-amber)' : 'var(--bg-card)',
              color: dictation.listening ? 'var(--text-amber)' : 'var(--primary-link)',
            }}
          >
            <AppIcon name={dictation.listening ? 'stop' : 'mic'} size={18} />
            <span>{dictation.listening ? 'Berhenti Dikte' : 'Dikte Suara'}</span>
          </button>
          {source === 'teacher' && (
            <button
              type="button"
              onClick={() => setShowPraise((v) => !v)}
              className="btn-pill-outline"
              style={{ minHeight: 42 }}
            >
              <AppIcon name="star" size={18} />
              <span>Template Apresiasi</span>
            </button>
          )}
        </div>

        {showPraise && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {PRAISE_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => {
                  setOverallNote((prev) => (prev ? `${prev} ${tpl}` : tpl));
                  setShowPraise(false);
                }}
                style={{
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: '1.5px solid var(--border-card)',
                  background: 'var(--bg-subtle)',
                  color: 'var(--text-main)',
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {tpl}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Galeri Foto Dokumentasi Semester (Opsional: Guru maks 7 foto, Wali maks 4 foto) */}
      <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Foto Dokumentasi {source === 'teacher' ? 'Sekolah' : 'Rumah'} (Opsional)
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Maksimal {maxPhotos} foto{source === 'teacher' ? ' (bisa 1 foto per kebiasaan)' : ' momen terbaik'} · muat rapi di Halaman 2 Lampiran PDF
            </div>
          </div>
          <span
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              background: 'var(--bg-mint)',
              color: 'var(--primary-deep)',
              fontSize: '0.78rem',
              fontWeight: 800,
            }}
          >
            {photos.length}/{maxPhotos} foto
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label
            className="btn-pill-outline"
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 12,
              opacity: compressingPhoto || photos.length >= maxPhotos ? 0.55 : 1,
              pointerEvents: compressingPhoto || photos.length >= maxPhotos ? 'none' : 'auto',
            }}
          >
            <AppIcon name="camera" size={18} />
            <span>
              {compressingPhoto
                ? 'Mengoptimalkan foto...'
                : photos.length >= maxPhotos
                ? `Batas ${maxPhotos} foto tercapai`
                : 'Tambah Foto Dokumentasi'}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={compressingPhoto || photos.length >= maxPhotos}
              onChange={handleUploadPhotos}
              style={{ display: 'none' }}
            />
          </label>

          {dailyPhotoPool.length > 0 && photos.length < maxPhotos && (
            <button
              type="button"
              onClick={() => setShowDailyPhotoPicker((v) => !v)}
              className="btn-pill-outline"
              style={{ minHeight: 44, borderRadius: 12 }}
            >
              <AppIcon name="star" size={17} />
              <span>
                {showDailyPhotoPicker
                  ? 'Tutup Foto Harian'
                  : `Ambil dari Foto Harian (${dailyPhotoPool.length})`}
              </span>
            </button>
          )}
        </div>

        {photoError && (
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
            {photoError}
          </div>
        )}

        {photoStatus && (
          <div role="status" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065F46' }}>
            {photoStatus}
          </div>
        )}

        {showDailyPhotoPicker && dailyPhotoPool.length > 0 && (
          <div
            style={{
              padding: 10,
              borderRadius: 12,
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Ketuk foto harian untuk ditambahkan ke dokumentasi semester:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
              {dailyPhotoPool.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={compressingPhoto || photos.length >= maxPhotos}
                  onClick={() => handlePickDailyPhoto(item)}
                  style={{
                    padding: 6,
                    borderRadius: 12,
                    border: '2px solid var(--border-card)',
                    background: 'var(--bg-card)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <img
                    src={item.dataUrl}
                    alt={item.habitName}
                    style={{ width: '100%', height: 74, objectFit: 'cover', borderRadius: 8 }}
                  />
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.2 }}>
                    {item.habitName}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{item.dateLabel}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {photos.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {photos.map((p, idx) => (
              <div
                key={p.id || idx}
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  padding: 8,
                  borderRadius: 14,
                  background: 'var(--bg-subtle)',
                  border: '1.5px solid var(--border-card)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setLightboxPhoto({
                      src: p.dataUrl,
                      badge: source === 'teacher' ? 'Dokumentasi Sekolah' : 'Dokumentasi Rumah',
                      badgeTone: source,
                      caption: p.caption || `Foto Dokumentasi ${idx + 1}`,
                    })
                  }
                  aria-label={`Perbesar foto ${idx + 1}`}
                  style={{
                    padding: 0,
                    border: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                    flex: 'none',
                  }}
                >
                  <img
                    src={p.dataUrl}
                    alt={p.caption || `Foto dokumentasi ${idx + 1}`}
                    style={{
                      width: 76,
                      height: 76,
                      objectFit: 'cover',
                      borderRadius: 10,
                      display: 'block',
                      border: '2px solid #FFFFFF',
                    }}
                  />
                </button>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    type="text"
                    maxLength={140}
                    value={p.caption || ''}
                    onChange={(e) => {
                      setPhotosTouched(true);
                      setPhotos((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item))
                      );
                    }}
                    placeholder="Keterangan singkat (mis. Shalat Dhuha berjamaah)"
                    aria-label={`Keterangan foto ${idx + 1}`}
                    style={{
                      height: 40,
                      borderRadius: 10,
                      border: '1.5px solid var(--border-input)',
                      padding: '0 10px',
                      fontSize: '0.84rem',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Ketuk gambar untuk memperbesar
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotosTouched(true);
                        setPhotos((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="btn-pill-outline"
                      style={{
                        minHeight: 34,
                        padding: '0 10px',
                        fontSize: '0.76rem',
                        borderColor: '#DC2626',
                        color: '#DC2626',
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tombol Simpan / Batal */}
      <div style={{ display: 'flex', gap: 8 }}>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn-secondary"
            style={{ flex: 1 }}
            disabled={saving}
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          className="btn-primary"
          style={{ flex: 1.6 }}
          disabled={saving || compressingPhoto}
        >
          <AppIcon name="check" size={20} />
          <span>{saving ? 'Menyimpan...' : 'Simpan Rekap Semester'}</span>
        </button>
      </div>

      <PhotoLightboxModal photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </form>
  );
}
