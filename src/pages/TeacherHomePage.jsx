import React, { useEffect, useMemo, useState } from 'react';
import {
  HABITS,
  formatShortDateId,
  getHabitSourceEntry,
  getSemesterInfo,
  getSemesterOptions,
} from '../data/habits';
import {
  buildSemesterTrackingData,
  buildSemesterTrackingWhatsAppText,
  downloadSemesterTrackingCsv,
  generateSemesterTrackingPdf,
} from '../utils/semesterTrackingExport';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function TeacherHomePage({
  user,
  school,
  students,
  reports,
  semesterReports = {},
  driveConfigured = false,
  mode = 'daily', // 'daily' | 'semester'
  onChangeMode,
  dateKey,
  onChangeDate,
  semesterKey,
  onChangeSemesterKey,
  onSelectStudentForInput,
  onSelectStudentForSemester,
  onArchiveSemesterToDrive,
  onToggleAttention,
  onOpenInAppMessage = null,
}) {
  const { settings, speak, t } = useUDL();
  const [filter, setFilter] = useState('all'); // 'all' | 'incomplete' | 'attention'
  const [classFilter, setClassFilter] = useState('all'); // 'all' | 'TK A' | 'TK B' | ...
  const [togglingAttentionId, setTogglingAttentionId] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null); // { done, total, currentName }
  const [batchResult, setBatchResult] = useState(null); // { okCount, teacherOnlyCount, skippedCount, failMsg }
  const [showBatchConfirm, setShowBatchConfirm] = useState(false);
  const [showBatchReconfirmList, setShowBatchReconfirmList] = useState(false);
  const [exportingTrackingPdf, setExportingTrackingPdf] = useState(false);
  const [trackingFeedback, setTrackingFeedback] = useState('');

  useEffect(() => {
    if (mode !== 'semester' && (filter === 'parent_incomplete' || filter === 'teacher_incomplete')) {
      setFilter('all');
    }
  }, [mode, filter]);

  const availableClasses = useMemo(() => {
    const set = new Set();
    for (const s of students) {
      if (s.classGroup) set.add(s.classGroup);
    }
    return Array.from(set).sort();
  }, [students]);

  const scopedStudents = useMemo(() => {
    if (classFilter === 'all') return students;
    return students.filter((s) => s.classGroup === classFilter);
  }, [students, classFilter]);

  const semesterOptions = useMemo(() => {
    const existingKeys = [];
    for (const sid of Object.keys(semesterReports)) {
      existingKeys.push(...Object.keys(semesterReports[sid] || {}));
    }
    return getSemesterOptions(dateKey, existingKeys);
  }, [dateKey, semesterReports]);
  const semesterInfo = useMemo(() => getSemesterInfo(semesterKey), [semesterKey]);

  const studentSummaries = useMemo(() => {
    return scopedStudents.map((s) => {
      const habitsMap =
        mode === 'semester'
          ? semesterReports[s.id]?.[semesterKey]?.habits || {}
          : reports[s.id]?.[dateKey]?.habits || {};
      const teacherFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(habitsMap, h.id, 'teacher')?.level || 0) > 0
      ).length;
      const parentFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(habitsMap, h.id, 'parent')?.level || 0) > 0
      ).length;
      const statusType = teacherFilled === 7 ? 'complete' : teacherFilled > 0 ? 'partial' : 'none';
      const driveArchive =
        mode === 'semester' ? semesterReports[s.id]?.[semesterKey]?.driveArchive || null : null;
      return {
        student: s,
        teacherFilled,
        parentFilled,
        statusType,
        bothComplete: teacherFilled === 7 && parentFilled === 7,
        driveArchive,
      };
    });
  }, [scopedStudents, reports, semesterReports, mode, dateKey, semesterKey]);

  const readyForDriveList = useMemo(
    () => studentSummaries.filter((x) => x.bothComplete),
    [studentSummaries]
  );

  const teacherOnlyDriveList = useMemo(
    () => studentSummaries.filter((x) => x.teacherFilled === 7 && x.parentFilled < 7),
    [studentSummaries]
  );

  const buildBatchWhatsAppUrl = (student) => {
    const digits = String(student?.phone || '').replace(/\D/g, '');
    if (digits.length < 8) return '';
    let norm = digits;
    if (norm.startsWith('0')) norm = `62${norm.slice(1)}`;
    else if (norm.startsWith('8')) norm = `62${norm}`;
    const msg = `Assalamu'alaikum ${student?.parentName || 'Bapak/Ibu'}, mohon berkenan mengisi rekap 7 Kebiasaan Anak Indonesia Hebat di rumah untuk ${student?.name || 'ananda'} pada ${semesterInfo.label} TA ${semesterInfo.academicYear}. Bila terkendala gawai/aplikasi, silakan kabari kami ya. Terima kasih.`;
    return `https://wa.me/${norm}?text=${encodeURIComponent(msg)}`;
  };

  const runBatchArchive = async ({ includeTeacherOnly = false } = {}) => {
    if (!onArchiveSemesterToDrive || batchProgress) return;
    setShowBatchConfirm(false);
    setShowBatchReconfirmList(false);
    setBatchResult(null);

    const queue = [
      ...readyForDriveList.map((item) => ({ item, teacherOnly: false })),
      ...(includeTeacherOnly
        ? teacherOnlyDriveList.map((item) => ({ item, teacherOnly: true }))
        : []),
    ];

    if (queue.length === 0) {
      setBatchResult({
        okCount: 0,
        teacherOnlyCount: 0,
        skippedCount: studentSummaries.length,
        failMsg:
          'Belum ada anak yang selesai diisi Penilaian Sekolah (7/7) untuk semester ini. Lengkapi penilaian guru terlebih dahulu.',
      });
      return;
    }

    let okCount = 0;
    let teacherOnlyCount = 0;
    let failMsg = '';
    const total = queue.length;
    for (let i = 0; i < total; i += 1) {
      const { item, teacherOnly } = queue[i];
      setBatchProgress({ done: i, total, currentName: item.student.name });
      const res = await onArchiveSemesterToDrive({
        student: item.student,
        semesterKey,
        silent: true,
        teacherOnly,
      });
      if (res?.ok) {
        okCount += 1;
        if (teacherOnly) teacherOnlyCount += 1;
      } else {
        failMsg = res?.error || 'Gagal mengunggah ke Google Drive.';
        break;
      }
    }
    setBatchProgress(null);
    setBatchResult({
      okCount,
      teacherOnlyCount,
      skippedCount: studentSummaries.length - total,
      failMsg,
    });
  };

  const handleBatchArchiveDrive = async () => {
    if (!onArchiveSemesterToDrive || batchProgress) return;
    setBatchResult(null);
    if (readyForDriveList.length === 0 && teacherOnlyDriveList.length === 0) {
      setBatchResult({
        okCount: 0,
        teacherOnlyCount: 0,
        skippedCount: studentSummaries.length,
        failMsg:
          'Belum ada anak yang selesai diisi Penilaian Sekolah (7/7) untuk semester ini. Lengkapi penilaian guru terlebih dahulu sebelum mengarsipkan ke Google Drive.',
      });
      return;
    }

    if (teacherOnlyDriveList.length > 0) {
      setShowBatchReconfirmList(false);
      setShowBatchConfirm(true);
      return;
    }

    await runBatchArchive({ includeTeacherOnly: false });
  };

  const trackingData = useMemo(
    () =>
      buildSemesterTrackingData({
        students: scopedStudents,
        semesterReports,
        semesterKey,
      }),
    [scopedStudents, semesterReports, semesterKey]
  );

  const trackingScopeLabel =
    availableClasses.length > 1
      ? classFilter === 'all'
        ? 'Semua Kelas'
        : classFilter
      : user.classGroup || scopedStudents[0]?.classGroup || 'Semua Kelas';

  const handleDownloadTrackingPdf = async () => {
    if (exportingTrackingPdf) return;
    setExportingTrackingPdf(true);
    setTrackingFeedback('');
    try {
      const res = await generateSemesterTrackingPdf({
        school,
        students: scopedStudents,
        semesterReports,
        semesterKey,
        scopeLabel: trackingScopeLabel,
      });
      res.download();
      setTrackingFeedback(`PDF rekap tracking (${res.fileName}) berhasil diunduh.`);
    } catch (err) {
      setTrackingFeedback(err?.message || 'Gagal membuat PDF rekap tracking.');
    } finally {
      setExportingTrackingPdf(false);
    }
  };

  const handleDownloadTrackingCsv = () => {
    const res = downloadSemesterTrackingCsv({
      students: scopedStudents,
      semesterReports,
      semesterKey,
      scopeLabel: trackingScopeLabel,
    });
    setTrackingFeedback(`File Excel/CSV (${res.fileName}) berhasil diunduh.`);
  };

  const handleCopyTrackingWhatsApp = async () => {
    const text = buildSemesterTrackingWhatsAppText({
      school,
      students: scopedStudents,
      semesterReports,
      semesterKey,
      scopeLabel: trackingScopeLabel,
    });
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setTrackingFeedback('Teks rekap tracking siap kirim WhatsApp berhasil disalin!');
    } catch {
      setTrackingFeedback('Gagal menyalin otomatis. Silakan gunakan tombol Unduh PDF atau CSV.');
    }
  };

  const totalCount = scopedStudents.length;
  const completeCount = studentSummaries.filter((x) => x.statusType === 'complete').length;
  const incompleteCount = totalCount - completeCount;
  const attentionCount = studentSummaries.filter((x) => x.student.attention).length;
  const pct = totalCount ? Math.round((completeCount / totalCount) * 100) : 0;

  const filteredList = useMemo(() => {
    if (filter === 'incomplete') return studentSummaries.filter((x) => x.statusType !== 'complete');
    if (filter === 'teacher_incomplete') return studentSummaries.filter((x) => x.teacherFilled < 7);
    if (filter === 'parent_incomplete') return studentSummaries.filter((x) => x.parentFilled < 7);
    if (filter === 'attention') return studentSummaries.filter((x) => x.student.attention);
    return studentSummaries;
  }, [studentSummaries, filter]);

  const shortDate = formatShortDateId(dateKey);

  const roleSubtitle = user.role === 'principal' ? 'Kepala Sekolah' : `Guru ${user.classGroup}`;

  const readTeacherSummary = () => {
    if (mode === 'semester') {
      speak(
        `Selamat bertugas ${user.name}, ${roleSubtitle}. Rekap ${semesterInfo.label} tahun ajaran ${semesterInfo.academicYear}: ${completeCount} dari ${totalCount} anak sudah lengkap. Sisa ${incompleteCount} anak belum lengkap.`
      );
      return;
    }
    speak(
      `Selamat bertugas ${user.name}, ${roleSubtitle}. Laporan hari ini ${shortDate}: ${completeCount} dari ${totalCount} anak sudah lengkap. Sisa ${incompleteCount} anak belum lengkap, dan ${attentionCount} anak perlu perhatian.`
    );
  };

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <div>
          <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {roleSubtitle}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {user.name}
          </h1>
        </div>
        <button type="button" onClick={readTeacherSummary} aria-label="Bacakan ringkasan" className="btn-tts">
          <AppIcon name="speaker" size={24} />
        </button>
      </div>

      {/* Saklar Mode Harian vs Rekap Semester */}
      {onChangeMode && (
        <div className="responsive-grid-2">
          <button
            type="button"
            aria-pressed={mode === 'daily'}
            onClick={() => onChangeMode('daily')}
            style={{
              minHeight: 48,
              borderRadius: 16,
              border: mode === 'daily' ? '2px solid transparent' : '2px solid var(--border-card)',
              background:
                mode === 'daily'
                  ? settings.theme === 'contrast'
                    ? '#FFFF00'
                    : 'var(--warm-gradient)'
                  : 'var(--bg-card)',
              color:
                mode === 'daily'
                  ? settings.theme === 'contrast'
                    ? '#000000'
                    : '#FFFFFF'
                  : 'var(--text-main)',
              fontSize: '0.875rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              boxShadow: mode === 'daily' ? '0 6px 14px rgba(234, 88, 12, 0.22)' : 'var(--shadow-card)',
            }}
          >
            <AppIcon name="sun" size={18} />
            <span>Input Harian</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'semester'}
            onClick={() => onChangeMode('semester')}
            style={{
              minHeight: 48,
              borderRadius: 16,
              border: mode === 'semester' ? '2px solid transparent' : '2px solid var(--border-card)',
              background:
                mode === 'semester'
                  ? settings.theme === 'contrast'
                    ? '#FFFF00'
                    : 'var(--primary-gradient)'
                  : 'var(--bg-card)',
              color:
                mode === 'semester'
                  ? settings.theme === 'contrast'
                    ? '#000000'
                    : '#FFFFFF'
                  : 'var(--text-main)',
              fontSize: '0.875rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              boxShadow: mode === 'semester' ? '0 6px 14px rgba(13, 148, 136, 0.22)' : 'var(--shadow-card)',
            }}
          >
            <AppIcon name="star" size={18} />
            <span>Rekap Semester</span>
          </button>
        </div>
      )}

      <div
        className="hero-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {mode === 'semester' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 700 }}>
              Rekap Semester (isi 1x per semester)
            </div>
            <select
              aria-label="Pilih periode semester"
              value={semesterKey}
              onChange={(e) => onChangeSemesterKey?.(e.target.value)}
              style={{
                height: 40,
                borderRadius: 10,
                border: '1.5px solid rgba(255,255,255,0.45)',
                background: 'rgba(255,255,255,0.18)',
                color: settings.theme === 'dark' ? '#062825' : '#FFFFFF',
                padding: '0 10px',
                fontSize: '0.875rem',
                fontWeight: 800,
              }}
            >
              {semesterOptions.map((opt) => (
                <option key={opt.key} value={opt.key} style={{ color: '#1F2937' }}>
                  {opt.fullLabel}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: '0.9375rem', fontWeight: 700 }}>
              Laporan hari ini · {shortDate}
            </div>
            <label
              style={{
                padding: '4px 10px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.2)',
                fontSize: '0.75rem',
                fontWeight: 800,
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              Ubah tanggal
              <input
                type="date"
                aria-label="Ubah tanggal laporan"
                value={dateKey}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
              />
            </label>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: '2.25rem', fontWeight: 800, lineHeight: 1 }}>{completeCount}</span>
          <span style={{ fontSize: '1rem', fontWeight: 700 }}>{t.teacherSummary(completeCount, totalCount)}</span>
        </div>

        <div style={{ height: 12, borderRadius: 6, background: 'rgba(0,0,0,0.25)', overflow: 'hidden' }} aria-hidden="true">
          <div style={{ width: `${pct}%`, height: '100%', background: settings.theme === 'contrast' ? '#FFFF00' : '#FFFFFF', borderRadius: 6 }} />
        </div>

        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>{t.remainingChildren(incompleteCount)}</div>
      </div>

      {/* Kartu Rekap & Tracking Pengisian Semester (PDF, Excel/CSV, Salin Teks WA) */}
      {mode === 'semester' && (
        <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Rekap &amp; Tracking Pengisian ({semesterInfo.shortLabel} · {trackingScopeLabel})
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Pantau siapa saja yang belum mengisi bagian Sekolah atau Rumah, lalu unduh atau bagikan tanpa perlu screenshot.
            </div>
          </div>

          <div className="responsive-grid-3" style={{ gap: 8 }}>
            <div
              style={{
                borderRadius: 12,
                padding: '8px 10px',
                background: '#ECFDF5',
                border: '1.5px solid #A7F3D0',
                color: '#065F46',
              }}
            >
              <div style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.1 }}>
                {trackingData.bothCompleteCount}/{trackingData.total}
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, marginTop: 2 }}>Lengkap Semua</div>
            </div>
            <div
              style={{
                borderRadius: 12,
                padding: '8px 10px',
                background: trackingData.parentIncompleteCount > 0 ? '#FEF2F2' : '#ECFDF5',
                border: `1.5px solid ${trackingData.parentIncompleteCount > 0 ? '#FECACA' : '#A7F3D0'}`,
                color: trackingData.parentIncompleteCount > 0 ? '#991B1B' : '#065F46',
              }}
            >
              <div style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.1 }}>
                {trackingData.parentIncompleteCount} anak
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, marginTop: 2 }}>Belum Rumah</div>
            </div>
            <div
              style={{
                borderRadius: 12,
                padding: '8px 10px',
                background: trackingData.teacherIncompleteCount > 0 ? '#FFFBEB' : '#ECFDF5',
                border: `1.5px solid ${trackingData.teacherIncompleteCount > 0 ? '#FDE68A' : '#A7F3D0'}`,
                color: trackingData.teacherIncompleteCount > 0 ? '#92400E' : '#065F46',
              }}
            >
              <div style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.1 }}>
                {trackingData.teacherIncompleteCount} anak
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, marginTop: 2 }}>Belum Sekolah</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadTrackingPdf}
              disabled={exportingTrackingPdf}
              className="btn-primary"
              style={{ flex: '1 1 130px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
            >
              <AppIcon name="download" size={16} />
              <span>{exportingTrackingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF Rekap'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTrackingCsv}
              className="btn-secondary"
              style={{ flex: '1 1 115px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
            >
              <AppIcon name="report" size={16} />
              <span>Excel (CSV)</span>
            </button>
            <button
              type="button"
              onClick={handleCopyTrackingWhatsApp}
              className="btn-secondary"
              style={{ flex: '1 1 120px', minHeight: 44, padding: '0 12px', fontSize: '0.82rem' }}
            >
              <AppIcon name="messages" size={16} />
              <span>Salin Teks WA</span>
            </button>
          </div>

          {trackingFeedback && (
            <div
              role="status"
              style={{
                fontSize: '0.79rem',
                fontWeight: 700,
                padding: '7px 10px',
                borderRadius: 10,
                background: '#ECFDF5',
                color: '#065F46',
                border: '1px solid #A7F3D0',
              }}
            >
              {trackingFeedback}
            </div>
          )}
        </div>
      )}

      {/* Tombol Arsip Massal ke Google Drive saat mode Rekap Semester */}
      {mode === 'semester' && onArchiveSemesterToDrive && (
        <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                Arsip Google Drive ({semesterInfo.shortLabel})
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Lengkap Rumah &amp; Sekolah: <strong>{readyForDriveList.length}/{totalCount}</strong>
                {teacherOnlyDriveList.length > 0 && (
                  <>
                    {' '}· Sekolah 7/7 (wali belum isi): <strong>{teacherOnlyDriveList.length} anak</strong>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleBatchArchiveDrive}
              disabled={Boolean(batchProgress)}
              className="btn-secondary"
              style={{ minHeight: 44, padding: '0 14px', fontSize: '0.8125rem' }}
            >
              <AppIcon name="upload" size={16} />
              <span>
                {batchProgress
                  ? `Mengarsipkan ${batchProgress.done + 1}/${batchProgress.total}...`
                  : 'Arsipkan Semua ke Drive'}
              </span>
            </button>
          </div>

          {!driveConfigured && (
            <div style={{ fontSize: '0.75rem', color: '#92400E', background: '#FEF3C7', padding: '6px 10px', borderRadius: 10, fontWeight: 700 }}>
              Integrasi Google Drive belum dihubungkan (admin perlu mengisi GDRIVE_WEBHOOK_URL &amp; GDRIVE_SECRET).
            </div>
          )}

          {batchProgress && (
            <div role="status" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary-deep)' }}>
              Sedang membuat &amp; mengunggah PDF {batchProgress.currentName}...
            </div>
          )}

          {batchResult && (
            <div
              role={batchResult.failMsg ? 'alert' : 'status'}
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                padding: '8px 10px',
                borderRadius: 10,
                background: batchResult.failMsg ? '#FEE2E2' : '#ECFDF5',
                color: batchResult.failMsg ? '#991B1B' : '#065F46',
              }}
            >
              {batchResult.okCount > 0 && (
                <div>
                  Berhasil mengarsipkan {batchResult.okCount} anak ke Google Drive
                  {batchResult.teacherOnlyCount > 0
                    ? ` (${batchResult.teacherOnlyCount} anak menggunakan format khusus Guru saja)`
                    : ''}
                  .
                  {batchResult.skippedCount > 0
                    ? ` (${batchResult.skippedCount} anak dilewati karena penilaian belum lengkap.)`
                    : ''}
                </div>
              )}
              {batchResult.failMsg && <div>{batchResult.failMsg}</div>}
            </div>
          )}
        </div>
      )}

      {/* Filter Kelas khusus Kepala Sekolah (saat terdapat > 1 kelas) */}
      {availableClasses.length > 1 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            aria-pressed={classFilter === 'all'}
            onClick={() => setClassFilter('all')}
            className="btn-pill-outline"
            style={{
              minHeight: 38,
              padding: '0 14px',
              fontSize: '0.8125rem',
              background: classFilter === 'all' ? 'var(--primary)' : 'var(--bg-card)',
              color: classFilter === 'all' ? 'var(--primary-text)' : 'var(--text-main)',
            }}
          >
            Semua Kelas ({students.length})
          </button>
          {availableClasses.map((cg) => {
            const countInClass = students.filter((s) => s.classGroup === cg).length;
            const active = classFilter === cg;
            return (
              <button
                key={cg}
                type="button"
                aria-pressed={active}
                onClick={() => setClassFilter(cg)}
                className="btn-pill-outline"
                style={{
                  minHeight: 38,
                  padding: '0 14px',
                  fontSize: '0.8125rem',
                  background: active ? 'var(--primary)' : 'var(--bg-card)',
                  color: active ? 'var(--primary-text)' : 'var(--text-main)',
                }}
              >
                {cg} ({countInClass})
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(mode === 'semester'
          ? [
              { id: 'all', label: `${t.filterAll} ${totalCount}` },
              { id: 'parent_incomplete', label: `Belum Rumah ${trackingData.parentIncompleteCount}` },
              { id: 'teacher_incomplete', label: `Belum Sekolah ${trackingData.teacherIncompleteCount}` },
              { id: 'attention', label: `${t.filterAttention} ${attentionCount}` },
            ]
          : [
              { id: 'all', label: `${t.filterAll} ${totalCount}` },
              { id: 'incomplete', label: `${t.filterIncomplete} ${incompleteCount}` },
              { id: 'attention', label: `${t.filterAttention} ${attentionCount}` },
            ]
        ).map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(pill.id)}
              style={{
                flex: '1 1 auto',
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 22,
                border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                background: active ? 'var(--primary)' : 'var(--bg-card)',
                color: active ? 'var(--primary-text)' : 'var(--text-main)',
                fontSize: '0.83rem',
                fontWeight: active ? 800 : 700,
                cursor: 'pointer',
              }}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filteredList.length === 0 && (
          <div
            className="card-surface"
            style={{
              padding: 16,
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '0.875rem',
              fontWeight: 700,
              lineHeight: 1.45,
            }}
          >
            {filter === 'attention'
              ? 'Belum ada anak yang ditandai "Perlu Perhatian". Ketuk ikon tanda seru pada kartu anak untuk menandai.'
              : filter === 'parent_incomplete'
              ? 'Alhamdulillah, semua Wali Murid pada kelompok ini sudah melengkapi pengisian Rumah (7/7).'
              : filter === 'teacher_incomplete'
              ? 'Alhamdulillah, seluruh penilaian Sekolah (Guru) pada kelompok ini sudah lengkap (7/7).'
              : filter === 'incomplete'
              ? 'Alhamdulillah, semua anak pada daftar ini sudah lengkap.'
              : 'Belum ada data siswa aktif pada pilihan kelas ini.'}
          </div>
        )}
        {filteredList.map(({ student: s, teacherFilled, parentFilled, statusType, driveArchive }) => {
          const badge =
            statusType === 'complete'
              ? { label: t.statusComplete, icon: 'check', bg: '#CDEBD6', fg: '#0B4F2F' }
              : statusType === 'partial'
              ? { label: t.statusPartial, icon: 'half', bg: '#FFE7B0', fg: '#6B3A00' }
              : { label: t.statusNone, icon: 'clock', bg: '#E5E7EB', fg: '#1F2937' };

          const isAttention = Boolean(s.attention);
          const isToggling = togglingAttentionId === s.id;

          return (
            <div
              key={s.id}
              className="card-surface habit-card-row"
              style={{
                minHeight: 74,
                width: '100%',
                borderRadius: 20,
                padding: '6px 8px 6px 6px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                borderColor:
                  isAttention && settings.theme !== 'contrast' ? '#FCA5A5' : undefined,
              }}
            >
              <button
                type="button"
                onClick={() =>
                  mode === 'semester'
                    ? onSelectStudentForSemester?.(s.id)
                    : onSelectStudentForInput(s.id)
                }
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 62,
                  border: 'none',
                  background: 'transparent',
                  padding: '4px 6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  textAlign: 'left',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                  borderRadius: 14,
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 16,
                    background: s.abg,
                    color: s.afg,
                    fontSize: '1rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: 'none',
                    overflow: 'hidden',
                    border: '2px solid #FFFFFF',
                    boxShadow: '0 3px 8px rgba(0,0,0,0.08)',
                  }}
                >
                  {s.photo ? (
                    <img src={s.photo} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    s.initials
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1rem', fontWeight: 800, lineHeight: 1.2 }}>{s.name}</span>
                    {(user.role === 'principal' || availableClasses.length > 1) && s.classGroup && (
                      <span
                        style={{
                          padding: '1px 8px',
                          borderRadius: 999,
                          background: 'var(--bg-sky)',
                          color: 'var(--text-sky)',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                        }}
                      >
                        {s.classGroup}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: 'var(--bg-mint)',
                        color: 'var(--primary-deep)',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                      }}
                    >
                      Sekolah {teacherFilled}/7
                    </span>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: 'var(--bg-amber)',
                        color: 'var(--text-amber)',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                      }}
                    >
                      Rumah {parentFilled}/7
                    </span>
                    {driveArchive && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#D1FAE5',
                          color: '#065F46',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                        }}
                      >
                        Drive ✓
                      </span>
                    )}
                    {isAttention && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: '#FEE2E2',
                          color: '#991B1B',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                        }}
                      >
                        Perhatian
                      </span>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    flex: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 9px',
                    borderRadius: 14,
                    background: badge.bg,
                    color: badge.fg,
                    fontSize: '0.78rem',
                    fontWeight: 800,
                  }}
                >
                  <AppIcon name={badge.icon} size={15} strokeWidth={2.5} />
                  <span>{badge.label}</span>
                </div>
              </button>

              {onToggleAttention && (
                <button
                  type="button"
                  aria-pressed={isAttention}
                  aria-label={
                    isAttention
                      ? `Hapus tanda perlu perhatian untuk ${s.name}`
                      : `Tandai ${s.name} perlu perhatian`
                  }
                  title={isAttention ? 'Hapus tanda Perlu Perhatian' : 'Tandai Perlu Perhatian'}
                  disabled={isToggling}
                  onClick={async () => {
                    setTogglingAttentionId(s.id);
                    try {
                      await onToggleAttention(s.id, !isAttention);
                    } finally {
                      setTogglingAttentionId(null);
                    }
                  }}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    flex: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isToggling ? 'wait' : 'pointer',
                    opacity: isToggling ? 0.6 : 1,
                    border:
                      settings.theme === 'contrast'
                        ? `2px solid ${isAttention ? '#FFFF00' : '#FFFFFF'}`
                        : isAttention
                        ? '2px solid #DC2626'
                        : '1.5px solid var(--border-input)',
                    background:
                      settings.theme === 'contrast'
                        ? isAttention
                          ? '#FFFF00'
                          : '#000000'
                        : isAttention
                        ? '#FEE2E2'
                        : 'var(--bg-page)',
                    color:
                      settings.theme === 'contrast'
                        ? isAttention
                          ? '#000000'
                          : '#FFFFFF'
                        : isAttention
                        ? '#B91C1C'
                        : 'var(--text-muted)',
                  }}
                >
                  <AppIcon name="alert" size={20} strokeWidth={2.3} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Konfirmasi Arsip Massal Drive saat ada wali murid yang belum mengisi */}
      {showBatchConfirm && (
        <div
          className="modal-backdrop no-print"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="batch-drive-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBatchConfirm(false);
          }}
        >
          <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    background: '#FEF3C7',
                    border: '2px solid #D97706',
                    color: '#92400E',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                    fontWeight: 900,
                    flex: 'none',
                  }}
                >
                  !
                </div>
                <div>
                  <h2
                    id="batch-drive-confirm-title"
                    style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#92400E' }}
                  >
                    Ada {teacherOnlyDriveList.length} Orang Tua Belum Mengisi
                  </h2>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    Arsip Massal Google Drive · {semesterInfo.shortLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchConfirm(false)}
                aria-label="Tutup dialog"
                title="Tutup"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  border: '2px solid var(--border-input)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  fontSize: '1.125rem',
                  fontWeight: 900,
                  lineHeight: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flex: 'none',
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#FFFBEB',
                border: '1.5px solid #F59E0B',
                color: '#78350F',
                fontSize: '0.84rem',
                lineHeight: 1.45,
                fontWeight: 600,
              }}
            >
              Penilaian Sekolah (Guru) sudah 7/7 untuk <strong>{readyForDriveList.length + teacherOnlyDriveList.length} anak</strong>, namun wali murid dari{' '}
              <strong>{teacherOnlyDriveList.length} anak</strong> berikut belum melengkapi Catatan Rumah:{' '}
              <strong>{teacherOnlyDriveList.map((x) => x.student.name).join(', ')}</strong>.
            </div>

            {showBatchReconfirmList && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'var(--bg-mint)',
                  border: '2px solid var(--primary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxHeight: 220,
                  overflowY: 'auto',
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                  Konfirmasi ulang ke wali murid:
                </div>
                {teacherOnlyDriveList.map(({ student: st, parentFilled }) => {
                  const waHref = buildBatchWhatsAppUrl(st);
                  const draftMsg = `Assalamu'alaikum ${st.parentName || 'Bapak/Ibu'}, mohon berkenan mengisi rekap 7 Kebiasaan Anak Indonesia Hebat di rumah untuk ${st.name} pada ${semesterInfo.label} TA ${semesterInfo.academicYear}. Bila terkendala gawai/aplikasi, silakan kabari kami ya. Terima kasih.`;
                  return (
                    <div
                      key={st.id}
                      style={{
                        background: 'var(--bg-card)',
                        borderRadius: 10,
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                        {st.name} · <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Wali: {st.parentName} (Rumah {parentFilled}/7)</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              flex: 1,
                              minHeight: 38,
                              padding: '0 10px',
                              borderRadius: 10,
                              background: '#16A34A',
                              color: '#FFFFFF',
                              fontSize: '0.78rem',
                              fontWeight: 800,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            WhatsApp
                          </a>
                        )}
                        {onOpenInAppMessage && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowBatchConfirm(false);
                              onOpenInAppMessage({ studentId: st.id, draftText: draftMsg });
                            }}
                            className="btn-secondary"
                            style={{ flex: 1, minHeight: 38, fontSize: '0.78rem', padding: '0 10px' }}
                          >
                            Pesan Aplikasi
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  aria-expanded={showBatchReconfirmList}
                  onClick={() => setShowBatchReconfirmList((v) => !v)}
                  className="btn-secondary"
                  style={{ flex: 1, minWidth: 165, minHeight: 48, fontSize: '0.86rem' }}
                >
                  <AppIcon name="message" size={17} />
                  <span>{showBatchReconfirmList ? 'Tutup Daftar Wali' : 'Batal, Konfirmasi Ulang'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => runBatchArchive({ includeTeacherOnly: true })}
                  className="btn-primary"
                  style={{ flex: 1, minWidth: 165, minHeight: 48, fontSize: '0.9rem' }}
                >
                  Sudah Konfirmasi
                </button>
              </div>
              {readyForDriveList.length > 0 && (
                <button
                  type="button"
                  onClick={() => runBatchArchive({ includeTeacherOnly: false })}
                  style={{
                    minHeight: 38,
                    border: 0,
                    background: 'transparent',
                    color: 'var(--primary-link)',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                  }}
                >
                  Atau arsipkan yang lengkap keduanya saja ({readyForDriveList.length} anak)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
