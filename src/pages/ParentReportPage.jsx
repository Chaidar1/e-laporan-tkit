import React, { useEffect, useMemo, useState } from 'react';
import {
  HABITS,
  LEVELS,
  computeSemesterDailySuggestions,
  evaluateReportCompleteness,
  formatMonthYearId,
  formatShortDateId,
  getHabitSourceEntry,
  getMonthOptions,
  getSemesterInfo,
  getSemesterKeyFromDate,
  getSemesterOptions,
  resolveReportTitimangsaDate,
  resolveSigningTeacherName,
  shiftMonthKey,
  getWeekDates,
  toDateKey,
} from '../data/habits';
import { generateSemesterPdf } from '../utils/semesterPdf';
import { AppIcon, LevelBars } from '../components/Icons';
import { SemesterRecapEditor } from '../components/SemesterRecapEditor';
import { ReportPrintDocument } from '../components/SemesterPrintReport';
import { PrintBlockedAlertModal } from '../components/PrintBlockedAlertModal';
import { PhotoLightboxModal } from '../components/PhotoLightboxModal';
import { useUDL } from '../context/UDLContext';

export function ParentReportPage({
  viewerRole = 'parent', // 'parent' | 'teacher' | 'principal'
  school,
  student: singleStudent,
  students = [],
  selectedStudentId = '',
  onSelectStudent = null,
  teacherName,
  teacherFullName = '',
  principalName = '',
  classTeachers = [],
  driveConfigured = false,
  reports,
  semesterReports = {},
  dateKey,
  onSaveSemesterReport,
  onArchiveSemesterToDrive = null,
  onOpenInAppMessage = null,
  onEnsureDayPhotos = null,
  onEnsureSemesterDetail = null,
}) {
  const { settings, speak, t } = useUDL();
  const isStaff = viewerRole === 'teacher' || viewerRole === 'principal';
  const [classFilter, setClassFilter] = useState('all');
  const [period, setPeriod] = useState('weekly'); // 'daily' | 'weekly' | 'monthly' | 'semester'
  const [reportSource, setReportSource] = useState('teacher'); // 'teacher' | 'parent'
  const [selectedDay, setSelectedDay] = useState(dateKey);
  const [selectedMonth, setSelectedMonth] = useState(() =>
    String(dateKey || toDateKey(new Date())).slice(0, 7)
  );
  const [semesterKey, setSemesterKey] = useState(() => getSemesterKeyFromDate(dateKey));
  const [showSemesterEditor, setShowSemesterEditor] = useState(false);
  const [showPrintBlocked, setShowPrintBlocked] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [pendingAction, setPendingAction] = useState(null); // 'print' | 'download_pdf' | 'drive'
  const [teacherOnlyPrintMode, setTeacherOnlyPrintMode] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [driveNotice, setDriveNotice] = useState('');
  const [driveError, setDriveError] = useState('');

  const availableClasses = useMemo(() => {
    const set = new Set();
    for (const s of students) {
      if (s.classGroup) set.add(s.classGroup);
    }
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (!isStaff) return singleStudent ? [singleStudent] : [];
    if (classFilter === 'all') return students;
    return students.filter((s) => s.classGroup === classFilter);
  }, [isStaff, students, singleStudent, classFilter]);

  const student =
    (isStaff
      ? filteredStudents.find((s) => s.id === selectedStudentId) || filteredStudents[0] || students[0]
      : singleStudent) || null;

  const effectiveTeacherLabel = useMemo(() => {
    if (!isStaff) return teacherName;
    const onlyClass = classTeachers.filter(
      (ct) => ct.role === 'teacher' && ct.classGroup === student?.classGroup
    );
    if (onlyClass.length === 1) return onlyClass[0].name;
    if (onlyClass.length > 1) return student?.classGroup ? `Guru ${student.classGroup}` : 'Tim Guru Kelas';
    return teacherName || 'Guru Kelas';
  }, [isStaff, classTeachers, student?.classGroup, teacherName]);

  const studentReports = (student?.id && reports[student.id]) || {};
  const studentSemMap = (student?.id && semesterReports[student.id]) || {};
  const semesterEntry = studentSemMap[semesterKey] || {
    habits: {},
    teacherNote: '',
    teacherNoteBy: '',
    parentNote: '',
    teacherPhotos: [],
    parentPhotos: [],
    driveArchive: null,
  };
  const semesterTeacherPhotos = Array.isArray(semesterEntry.teacherPhotos)
    ? semesterEntry.teacherPhotos
    : [];
  const semesterParentPhotos = Array.isArray(semesterEntry.parentPhotos)
    ? semesterEntry.parentPhotos
    : [];
  const semesterOptions = useMemo(
    () => getSemesterOptions(dateKey, Object.keys(studentSemMap)),
    [dateKey, studentSemMap]
  );
  const semesterInfo = useMemo(() => getSemesterInfo(semesterKey), [semesterKey]);
  const activeEditorSource = isStaff ? 'teacher' : 'parent';
  const editorDailySuggestions = useMemo(
    () => computeSemesterDailySuggestions(studentReports, semesterKey, activeEditorSource),
    [studentReports, semesterKey, activeEditorSource]
  );
  const todayKey = toDateKey(new Date());
  const currentMonthKey = todayKey.slice(0, 7);
  const weekDays = useMemo(() => getWeekDates(dateKey), [dateKey]);
  const monthKey = selectedMonth || String(dateKey || todayKey).slice(0, 7);

  const monthDataCounts = useMemo(() => {
    const counts = {};
    for (const [dk, rep] of Object.entries(studentReports)) {
      const mk = String(dk).slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(mk)) continue;
      const hasTeacher = HABITS.some((h) => (getHabitSourceEntry(rep?.habits, h.id, 'teacher')?.level || 0) > 0);
      const hasParent = HABITS.some((h) => (getHabitSourceEntry(rep?.habits, h.id, 'parent')?.level || 0) > 0);
      if (!hasTeacher && !hasParent) continue;
      if (!counts[mk]) counts[mk] = { totalDays: 0, teacherDays: 0, parentDays: 0 };
      counts[mk].totalDays += 1;
      if (hasTeacher) counts[mk].teacherDays += 1;
      if (hasParent) counts[mk].parentDays += 1;
    }
    return counts;
  }, [studentReports]);

  const monthOptions = useMemo(
    () =>
      getMonthOptions(dateKey, [
        ...Object.keys(studentReports),
        monthKey,
        currentMonthKey,
      ]),
    [dateKey, studentReports, monthKey, currentMonthKey]
  );

  const activeMonthCounts = monthDataCounts[monthKey] || {
    totalDays: 0,
    teacherDays: 0,
    parentDays: 0,
  };
  const teacherSignName = useMemo(
    () =>
      resolveSigningTeacherName({
        period,
        student,
        studentReports,
        semesterEntry,
        selectedDay,
        weekDays,
        monthKey,
        classTeachers,
        fallbackName: viewerRole === 'teacher' ? teacherFullName || teacherName : effectiveTeacherLabel,
      }),
    [
      period,
      student,
      studentReports,
      semesterEntry,
      selectedDay,
      weekDays,
      monthKey,
      classTeachers,
      viewerRole,
      teacherFullName,
      teacherName,
      effectiveTeacherLabel,
    ]
  );

  const weekRangeLabel = `${weekDays[0].dayNum}–${weekDays[6].dayNum} · ${student?.name || ''}`;
  const latestNoteEntry = useMemo(() => {
    const todayRep = studentReports[dateKey];
    if (typeof todayRep?.teacherNote === 'string' && todayRep.teacherNote.trim()) {
      return { note: todayRep.teacherNote, by: todayRep.teacherNoteBy || '' };
    }
    const sortedKeys = Object.keys(studentReports).sort().reverse();
    for (const dk of sortedKeys) {
      const rep = studentReports[dk];
      if (typeof rep?.teacherNote === 'string' && rep.teacherNote.trim()) {
        return { note: rep.teacherNote, by: rep.teacherNoteBy || '' };
      }
    }
    return { note: '', by: '' };
  }, [studentReports, dateKey]);

  const monthlyNoteEntry = useMemo(() => {
    const sortedKeys = Object.keys(studentReports)
      .filter((dk) => dk.startsWith(`${monthKey}-`))
      .sort()
      .reverse();
    for (const dk of sortedKeys) {
      const rep = studentReports[dk];
      if (typeof rep?.teacherNote === 'string' && rep.teacherNote.trim()) {
        return { note: rep.teacherNote, by: rep.teacherNoteBy || '' };
      }
    }
    return { note: '', by: '' };
  }, [studentReports, monthKey]);

  const dailyEntry = studentReports[selectedDay] || { habits: {}, teacherNote: '', teacherNoteBy: '' };

  // Untuk tab Harian: ikuti tanggal yang sedang dipilih (selectedDay).
  // Untuk tab Bulanan: ikuti catatan terbaru di bulan yang dipilih (monthKey).
  // Untuk tab Pekanan: ambil catatan terbaru dari guru.
  const activeNoteText =
    period === 'daily'
      ? (dailyEntry.teacherNote || '').trim()
      : period === 'monthly'
      ? (monthlyNoteEntry.note || '').trim()
      : (latestNoteEntry.note || '').trim();
  const activeNoteAuthor =
    period === 'daily'
      ? activeNoteText && dailyEntry.teacherNoteBy
        ? dailyEntry.teacherNoteBy
        : effectiveTeacherLabel
      : period === 'monthly'
      ? activeNoteText && monthlyNoteEntry.by
        ? monthlyNoteEntry.by
        : effectiveTeacherLabel
      : activeNoteText && latestNoteEntry.by
      ? latestNoteEntry.by
      : effectiveTeacherLabel;
  const activeNoteDisplay =
    activeNoteText ||
    (period === 'daily'
      ? 'Belum ada catatan dari guru untuk tanggal ini.'
      : period === 'monthly'
      ? `Belum ada catatan dari guru untuk bulan ${formatMonthYearId(monthKey)}.`
      : 'Belum ada catatan dari guru untuk saat ini.');

  const semTeacherNoteText = (semesterEntry.teacherNote || '').trim();
  const semTeacherNoteAuthor =
    semTeacherNoteText && semesterEntry.teacherNoteBy
      ? semesterEntry.teacherNoteBy
      : effectiveTeacherLabel;

  const getDotStyle = (lvl, dk, fg) => {
    const color = settings.theme === 'light' ? fg : 'var(--primary)';
    if (dk > todayKey) {
      return { background: 'transparent', border: '2px dashed #9CA3AF', title: t.habitStatus.future };
    }
    if (lvl >= 3) {
      return { background: color, border: `2px solid ${color}`, title: t.habitStatus.full };
    }
    if (lvl === 1 || lvl === 2) {
      return {
        background: `linear-gradient(90deg, ${color} 50%, #FFFFFF 50%)`,
        border: `2px solid ${color}`,
        title: t.habitStatus.partial,
      };
    }
    return { background: '#FFFFFF', border: `2px solid ${color}`, title: t.habitStatus.empty };
  };

  // Monthly aggregation strictly for the active month per selected source
  const monthlyStats = useMemo(() => {
    const entries = Object.entries(studentReports).filter(([dk]) => dk.startsWith(`${monthKey}-`));
    return HABITS.map((h) => {
      let sum = 0;
      let count = 0;
      let bsbCount = 0;
      for (const [, rep] of entries) {
        const lvl = getHabitSourceEntry(rep?.habits, h.id, reportSource)?.level || 0;
        if (lvl > 0) {
          sum += lvl;
          count += 1;
          if (lvl >= 3) bsbCount += 1;
        }
      }
      const avg = count ? sum / count : 0;
      const pct = Math.round((avg / 4) * 100);
      return { habit: h, count, bsbCount, avg, pct };
    });
  }, [studentReports, reportSource, monthKey]);

  const semParentFilled = HABITS.filter(
    (h) => (getHabitSourceEntry(semesterEntry.habits, h.id, 'parent')?.level || 0) > 0
  ).length;
  const semTeacherFilled = HABITS.filter(
    (h) => (getHabitSourceEntry(semesterEntry.habits, h.id, 'teacher')?.level || 0) > 0
  ).length;

  const completeness = useMemo(
    () =>
      evaluateReportCompleteness({
        period,
        studentReports,
        semesterEntry,
        selectedDay,
        weekDays,
        monthKey,
        semesterKey,
      }),
    [period, studentReports, semesterEntry, selectedDay, weekDays, monthKey, semesterKey]
  );

  useEffect(() => {
    setTeacherOnlyPrintMode(false);
  }, [student?.id, period, selectedDay, monthKey, semesterKey]);

  // Muat foto harian / foto dokumentasi semester on-demand untuk Guru & Kepala Sekolah
  useEffect(() => {
    if (!isStaff || !student?.id) return;
    if (period === 'daily' && selectedDay) {
      onEnsureDayPhotos?.(student.id, selectedDay);
    } else if (period === 'semester' && semesterKey) {
      onEnsureSemesterDetail?.(student.id, semesterKey);
    }
  }, [isStaff, student?.id, period, selectedDay, semesterKey, onEnsureDayPhotos, onEnsureSemesterDetail]);

  useEffect(() => {
    const onAfterPrint = () => setTeacherOnlyPrintMode(false);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  if (!student) {
    return (
      <div className="scroll-content">
        <div className="card-surface" style={{ padding: 16 }}>
          Belum ada data anak yang tersedia untuk ditampilkan pada laporan.
        </div>
      </div>
    );
  }

  const executePrint = ({ teacherOnly = false } = {}) => {
    if (teacherOnly) {
      setTeacherOnlyPrintMode(true);
      setTimeout(() => {
        window.print();
      }, 90);
      return;
    }
    setTeacherOnlyPrintMode(false);
    window.print();
  };

  const executeDownloadSemesterPdf = async ({ teacherOnly = false } = {}) => {
    setDownloadingPdf(true);
    setDriveError('');
    try {
      let latestEntry = semesterEntry;
      if (isStaff && !semesterEntry?.photosLoaded && onEnsureSemesterDetail) {
        const fetched = await onEnsureSemesterDetail(student.id, semesterKey);
        if (fetched) latestEntry = fetched;
      }
      const pdf = await generateSemesterPdf({
        school,
        student,
        semesterKey,
        semesterEntry: latestEntry,
        principalName,
        teacherSignName,
        publishedDate: resolveReportTitimangsaDate({ school, semesterKey }),
        teacherOnly,
      });
      pdf.download();
    } catch (err) {
      setDriveError(err?.message || 'Gagal membuat file PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const executeUploadDrive = async ({ teacherOnly = false } = {}) => {
    if (!onArchiveSemesterToDrive) return;
    setUploadingDrive(true);
    setDriveError('');
    setDriveNotice('');
    try {
      const res = await onArchiveSemesterToDrive({ student, semesterKey, teacherOnly });
      if (res?.ok) {
        setDriveNotice(
          `Tersimpan ke Google Drive${teacherOnly ? ' (Format Guru Saja)' : ''}: ${res.drive?.folderPath}/${res.drive?.fileName}`
        );
      } else if (res?.error) {
        setDriveError(res.error);
      }
    } finally {
      setUploadingDrive(false);
    }
  };

  const handleTryPrint = () => {
    if (!completeness.canPrint) {
      setPendingAction('print');
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    executePrint({ teacherOnly: false });
  };

  const handleDownloadSemesterPdf = async () => {
    if (!completeness.canPrint) {
      setPendingAction('download_pdf');
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    await executeDownloadSemesterPdf({ teacherOnly: false });
  };

  const handleUploadDrive = async () => {
    if (!completeness.canPrint) {
      setPendingAction('drive');
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    await executeUploadDrive({ teacherOnly: false });
  };

  const handleConfirmTeacherOnlyAction = async () => {
    const action = pendingAction || 'print';
    setShowPrintBlocked(false);
    setPendingAction(null);
    if (action === 'drive') {
      await executeUploadDrive({ teacherOnly: true });
    } else if (action === 'download_pdf') {
      await executeDownloadSemesterPdf({ teacherOnly: true });
    } else {
      executePrint({ teacherOnly: true });
    }
  };

  const pendingActionLabel =
    pendingAction === 'drive'
      ? 'arsip ke Google Drive'
      : pendingAction === 'download_pdf'
      ? 'unduh PDF'
      : 'cetak / unduh PDF';

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      {/* Print-only formal PDF document (Harian, Pekanan, Bulanan, Semester) + Print Guard */}
      <ReportPrintDocument
        period={period}
        school={school}
        student={student}
        studentReports={studentReports}
        selectedDay={selectedDay}
        weekDays={weekDays}
        monthKey={monthKey}
        semesterKey={semesterKey}
        semesterEntry={semesterEntry}
        activeNoteText={activeNoteText}
        activeNoteAuthor={activeNoteAuthor}
        principalName={principalName}
        teacherSignName={teacherSignName}
        completeness={completeness}
        teacherOnly={teacherOnlyPrintMode}
      />

      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          className="hero-pastel-card"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 16px' }}
        >
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: '1.4rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
              {period === 'daily'
                ? 'Laporan Harian'
                : period === 'monthly'
                ? 'Laporan Bulanan'
                : period === 'semester'
                ? t.semesterReportTitle
                : t.weeklyReportTitle}
            </h1>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 3 }}>
              {period === 'semester'
                ? `${semesterInfo.shortLabel} · ${student.name}`
                : period === 'monthly'
                ? `${formatMonthYearId(monthKey)} · ${student.name}`
                : period === 'daily'
                ? `${formatShortDateId(selectedDay)} · ${student.name}`
                : weekRangeLabel}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }} className="no-print">
            <button
              type="button"
              onClick={handleTryPrint}
              aria-label="Unduh laporan sebagai PDF"
              style={{
                width: 46,
                height: 46,
                flex: 'none',
                borderRadius: 23,
                border: '2px solid var(--primary)',
                background: 'var(--bg-card)',
                color: 'var(--primary-deep)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <AppIcon name="download" size={22} />
            </button>
            <button
              type="button"
              onClick={() =>
                speak(
                  period === 'semester'
                    ? `Laporan semester ${student.name}, ${semesterInfo.label}. Refleksi ${semTeacherNoteAuthor}: ${semTeacherNoteText || 'Belum ada catatan refleksi semester dari guru.'}`
                    : `Laporan ${student.name}. Catatan ${activeNoteAuthor}: ${activeNoteDisplay}`
                )
              }
              aria-label="Bacakan laporan"
              className="btn-tts"
              style={{ minWidth: 46, minHeight: 46 }}
            >
              <AppIcon name="speaker" size={20} />
            </button>
          </div>
        </div>

        {/* Pemilih Anak (dan Filter Kelas untuk Kepala Sekolah) pada tampilan Guru / Kepsek */}
        {isStaff && students.length > 0 && (
          <div className="card-surface no-print" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {availableClasses.length > 1 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  aria-pressed={classFilter === 'all'}
                  onClick={() => setClassFilter('all')}
                  className="btn-pill-outline"
                  style={{
                    minHeight: 36,
                    padding: '0 12px',
                    fontSize: '0.8rem',
                    background: classFilter === 'all' ? 'var(--primary)' : 'var(--bg-card)',
                    color: classFilter === 'all' ? 'var(--primary-text)' : 'var(--text-main)',
                  }}
                >
                  Semua ({students.length})
                </button>
                {availableClasses.map((cg) => (
                  <button
                    key={cg}
                    type="button"
                    aria-pressed={classFilter === cg}
                    onClick={() => setClassFilter(cg)}
                    className="btn-pill-outline"
                    style={{
                      minHeight: 36,
                      padding: '0 12px',
                      fontSize: '0.8rem',
                      background: classFilter === cg ? 'var(--primary)' : 'var(--bg-card)',
                      color: classFilter === cg ? 'var(--primary-text)' : 'var(--text-main)',
                    }}
                  >
                    {cg}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="staff-report-student-select" style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                Pilih Anak untuk Dilihat Laporannya
              </label>
              <select
                id="staff-report-student-select"
                value={student.id}
                onChange={(e) => {
                  onSelectStudent?.(e.target.value);
                  setDriveNotice('');
                  setDriveError('');
                }}
                style={{
                  height: 46,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 12px',
                  fontSize: '0.9375rem',
                  fontWeight: 700,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                }}
              >
                {filteredStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.classGroup} · Wali: {s.parentName})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div
          className="card-surface no-print responsive-grid-4"
          style={{
            padding: 5,
            borderRadius: 18,
          }}
        >
          {[
            { id: 'daily', label: t.daily },
            { id: 'weekly', label: t.weekly },
            { id: 'monthly', label: t.monthly },
            { id: 'semester', label: t.semester },
          ].map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriod(tab.id)}
                style={{
                  minHeight: 42,
                  padding: '0 4px',
                  borderRadius: 13,
                  border: 0,
                  background: active
                    ? settings.theme === 'contrast'
                      ? '#FFFF00'
                      : 'var(--primary-gradient)'
                    : 'transparent',
                  color: active
                    ? settings.theme === 'contrast'
                      ? '#000000'
                      : '#FFFFFF'
                    : 'var(--text-muted)',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: active ? '0 3px 10px rgba(13, 148, 136, 0.22)' : 'none',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

      {(period === 'weekly' || period === 'monthly') && (
        <div className="no-print responsive-grid-2">
          <button
            type="button"
            aria-pressed={reportSource === 'teacher'}
            onClick={() => setReportSource('teacher')}
            className="btn-pill-outline"
            style={{
              minHeight: 42,
              borderRadius: 12,
              background: reportSource === 'teacher' ? 'var(--bg-mint)' : 'var(--bg-card)',
              borderWidth: reportSource === 'teacher' ? 3 : 2,
              color: reportSource === 'teacher' ? 'var(--primary-deep)' : 'var(--text-main)',
            }}
          >
            <AppIcon name="gradCap" size={18} />
            <span>Dari Sekolah (Guru)</span>
          </button>
          <button
            type="button"
            aria-pressed={reportSource === 'parent'}
            onClick={() => setReportSource('parent')}
            className="btn-pill-outline"
            style={{
              minHeight: 42,
              borderRadius: 12,
              background: reportSource === 'parent' ? 'var(--bg-mint)' : 'var(--bg-card)',
              borderWidth: reportSource === 'parent' ? 3 : 2,
              color: reportSource === 'parent' ? 'var(--primary-deep)' : 'var(--text-main)',
            }}
          >
            <AppIcon name="home" size={18} />
            <span>Catatan Rumah (Wali)</span>
          </button>
        </div>
      )}

      {period === 'weekly' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: '0.8125rem', fontWeight: 700, flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--primary)', border: '2px solid var(--primary)' }} />
              {t.habitStatus.full}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: 'linear-gradient(90deg, var(--primary) 50%, #FFFFFF 50%)',
                  border: '2px solid var(--primary)',
                }}
              />
              {t.habitStatus.partial}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#FFFFFF', border: '2px solid var(--primary)' }} />
              {t.habitStatus.empty}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 16, height: 16, borderRadius: '50%', background: 'transparent', border: '2px dashed #9CA3AF' }} />
              {t.habitStatus.future}
            </span>
          </div>

          <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="weekly-matrix-header">
              <div className="weekly-matrix-spacer" style={{ flex: 1, minWidth: 0 }} />
              <div
                className="weekly-matrix-dots"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  color: 'var(--text-muted)',
                  textAlign: 'center',
                }}
              >
                {weekDays.map((wd) => (
                  <button
                    key={wd.dateKey}
                    type="button"
                    onClick={() => setSelectedDay(wd.dateKey)}
                    title={`Lihat ${formatShortDateId(wd.dateKey)}`}
                    style={{
                      width: 22,
                      padding: 0,
                      border: 0,
                      background: selectedDay === wd.dateKey ? 'var(--bg-amber)' : 'transparent',
                      borderRadius: 6,
                      color: 'inherit',
                      fontWeight: 800,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                    }}
                  >
                    {wd.label}
                  </button>
                ))}
              </div>
            </div>

            {HABITS.map((h) => (
              <div key={h.id} className="weekly-matrix-row">
                <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      background: h.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: 'none',
                    }}
                  >
                    <AppIcon name={h.icon} size={22} color={h.fg} />
                  </div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, lineHeight: 1.2 }}>
                    {settings.language === 'su' ? h.nameSu : h.name}
                  </div>
                </div>
                <div className="weekly-matrix-dots">
                  {weekDays.map((wd) => {
                    const lvl =
                      getHabitSourceEntry(studentReports[wd.dateKey]?.habits, h.id, reportSource)
                        ?.level || 0;
                    const st = getDotStyle(lvl, wd.dateKey, h.fg);
                    const srcLabel = reportSource === 'teacher' ? 'Sekolah' : 'Rumah';
                    return (
                      <button
                        key={wd.dateKey}
                        type="button"
                        onClick={() => {
                          setSelectedDay(wd.dateKey);
                          speak(`${h.name} di ${srcLabel}, ${formatShortDateId(wd.dateKey)}: ${st.title}`);
                        }}
                        aria-label={`${h.name} (${srcLabel}) ${formatShortDateId(wd.dateKey)}: ${st.title}`}
                        title={`${srcLabel} · ${formatShortDateId(wd.dateKey)}: ${st.title}`}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          padding: 0,
                          cursor: 'pointer',
                          background: st.background,
                          border: st.border,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {period === 'daily' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
            {weekDays.map((wd) => {
              const active = selectedDay === wd.dateKey;
              return (
                <button
                  key={wd.dateKey}
                  type="button"
                  onClick={() => setSelectedDay(wd.dateKey)}
                  style={{
                    minWidth: 48,
                    minHeight: 48,
                    borderRadius: 12,
                    border: `2px solid ${active ? 'var(--primary)' : 'var(--border-card)'}`,
                    background: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--primary-text)' : 'var(--text-main)',
                    fontWeight: 800,
                    fontSize: '0.8125rem',
                    cursor: 'pointer',
                  }}
                >
                  <div>{wd.label}</div>
                  <div>{wd.dayNum}</div>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {HABITS.map((h) => {
              const pEntry = getHabitSourceEntry(dailyEntry.habits, h.id, 'parent');
              const tEntry = getHabitSourceEntry(dailyEntry.habits, h.id, 'teacher');
              const pLvl = pEntry?.level || 0;
              const tLvl = tEntry?.level || 0;
              const pObj = LEVELS[pLvl] || LEVELS[0];
              const tObj = LEVELS[tLvl] || LEVELS[0];
              const isDiff = pLvl > 0 && tLvl > 0 && Math.abs(pLvl - tLvl) >= 2;

              return (
                <div
                  key={h.id}
                  className="card-surface"
                  style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
                        {settings.language === 'su' ? h.nameSu : h.name}
                      </div>
                      {isDiff && (
                        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#B45309' }}>
                          Berbeda di rumah & sekolah · yuk diskusikan bersama guru
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="responsive-grid-2">
                    <div
                      style={{
                        background: 'var(--bg-subtle)',
                        borderRadius: 12,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', fontWeight: 800 }}>
                          <AppIcon name="home" size={14} />
                          Rumah
                        </span>
                        <LevelBars level={pLvl} activeColor={h.fg} height={16} width={5} />
                      </div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
                        {pLvl > 0 ? `${pObj.label} (${pObj.code})` : 'Belum diisi'}
                      </div>
                    </div>

                    <div
                      style={{
                        background: 'var(--bg-mint)',
                        borderRadius: 12,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', fontWeight: 800 }}>
                          <AppIcon name="gradCap" size={14} />
                          Sekolah
                        </span>
                        <LevelBars level={tLvl} activeColor={h.fg} height={16} width={5} />
                      </div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
                        {tLvl > 0 ? `${tObj.label} (${tObj.code})` : 'Belum diisi'}
                      </div>
                    </div>
                  </div>

                  {pEntry?.note && (
                    <div style={{ fontSize: '0.8125rem', background: 'var(--bg-subtle)', padding: '6px 10px', borderRadius: 10 }}>
                      <strong>Catatan Rumah:</strong> “{pEntry.note}”
                    </div>
                  )}
                  {tEntry?.note && (
                    <div style={{ fontSize: '0.8125rem', background: 'var(--bg-mint)', padding: '6px 10px', borderRadius: 10 }}>
                      <strong>Catatan Sekolah:</strong> “{tEntry.note}”
                    </div>
                  )}
                  {(pEntry?.photo || tEntry?.photo) && (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {pEntry?.photo && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src: pEntry.photo,
                              badge: 'Foto Rumah',
                              badgeTone: 'parent',
                              title: h.name,
                              caption: pEntry.note || `Dokumentasi rumah · ${formatShortDateId(selectedDay)}`,
                            })
                          }
                          style={{
                            padding: 4,
                            borderRadius: 14,
                            border: '1.5px solid var(--border-card)',
                            background: 'var(--bg-subtle)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            textAlign: 'left',
                          }}
                        >
                          <img
                            src={pEntry.photo}
                            alt={`Foto Rumah ${h.name}`}
                            style={{ width: 132, height: 108, borderRadius: 10, objectFit: 'cover', display: 'block' }}
                          />
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-amber)', padding: '0 4px' }}>
                            Foto Rumah · Ketuk perbesar
                          </span>
                        </button>
                      )}
                      {tEntry?.photo && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src: tEntry.photo,
                              badge: 'Foto Sekolah',
                              badgeTone: 'teacher',
                              title: h.name,
                              caption: tEntry.note || `Dokumentasi sekolah · ${formatShortDateId(selectedDay)}`,
                            })
                          }
                          style={{
                            padding: 4,
                            borderRadius: 14,
                            border: '1.5px solid var(--border-card)',
                            background: 'var(--bg-mint)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            textAlign: 'left',
                          }}
                        >
                          <img
                            src={tEntry.photo}
                            alt={`Foto Sekolah ${h.name}`}
                            style={{ width: 132, height: 108, borderRadius: 10, objectFit: 'cover', display: 'block' }}
                          />
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--primary-deep)', padding: '0 4px' }}>
                            Foto Sekolah · Ketuk perbesar
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {period === 'monthly' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card-surface no-print" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <label
                htmlFor="report-month-select"
                style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}
              >
                Pilih Bulan Laporan
              </label>
              {monthKey !== currentMonthKey && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth(currentMonthKey)}
                  style={{
                    minHeight: 32,
                    padding: '0 10px',
                    borderRadius: 999,
                    border: '1.5px solid var(--primary)',
                    background: 'var(--bg-mint)',
                    color: 'var(--primary-deep)',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Bulan Ini
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                title="Bulan sebelumnya"
                onClick={() => setSelectedMonth((prev) => shiftMonthKey(prev || currentMonthKey, -1))}
                style={{
                  width: 44,
                  height: 46,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  background: 'var(--bg-card)',
                  color: 'var(--primary-deep)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flex: 'none',
                }}
              >
                <AppIcon name="back" size={20} strokeWidth={2.5} />
              </button>

              <select
                id="report-month-select"
                value={monthKey}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: 46,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 12px',
                  fontSize: '0.9375rem',
                  fontWeight: 800,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                }}
              >
                {monthOptions.map((opt) => {
                  const info = monthDataCounts[opt.key];
                  return (
                    <option key={opt.key} value={opt.key}>
                      {info?.totalDays
                        ? `${opt.label} (${info.totalDays} hari tercatat)`
                        : opt.label}
                    </option>
                  );
                })}
              </select>

              <button
                type="button"
                aria-label="Bulan berikutnya"
                title="Bulan berikutnya"
                onClick={() => setSelectedMonth((prev) => shiftMonthKey(prev || currentMonthKey, 1))}
                style={{
                  width: 44,
                  height: 46,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  background: 'var(--bg-card)',
                  color: 'var(--primary-deep)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flex: 'none',
                }}
              >
                <AppIcon name="chevronRight" size={20} strokeWidth={2.5} />
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.75rem', fontWeight: 800 }}>
              <span
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'var(--bg-mint)',
                  color: 'var(--primary-deep)',
                }}
              >
                Sekolah: {activeMonthCounts.teacherDays} hari
              </span>
              <span
                style={{
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'var(--bg-amber)',
                  color: 'var(--text-amber)',
                }}
              >
                Rumah: {activeMonthCounts.parentDays} hari
              </span>
            </div>
          </div>

          <div className="card-surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Ringkasan progresi kebiasaan bulan {formatMonthYearId(monthKey)} ({reportSource === 'teacher' ? 'Dari Sekolah' : 'Catatan Rumah'}) — tanpa peringkat, apresiatif.
            </div>
            {monthlyStats.map(({ habit: h, count, bsbCount, pct }) => (
              <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.875rem', fontWeight: 800 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 28, height: 28, borderRadius: 14, background: h.bg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <AppIcon name={h.icon} size={16} color={h.fg} />
                    </span>
                    {settings.language === 'su' ? h.nameSu : h.name}
                  </span>
                  <span style={{ color: 'var(--primary-link)' }}>
                    {count > 0 ? `${bsbCount} dari ${count} hari konsisten` : 'Belum diisi'}
                  </span>
                </div>
                <div style={{ height: 10, borderRadius: 5, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: h.fg, borderRadius: 5 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {period === 'semester' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Pemilih Semester & Tombol Isi Rekap Rumah */}
          <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="parent-semester-select" style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                Pilih Periode Semester
              </label>
              <select
                id="parent-semester-select"
                value={semesterKey}
                onChange={(e) => setSemesterKey(e.target.value)}
                style={{
                  height: 46,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 12px',
                  fontSize: '0.9375rem',
                  fontWeight: 700,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                }}
              >
                {semesterOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.fullLabel}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Rekap semester bisa diisi <strong>langsung 1 kali per semester</strong> tanpa harus mengisi harian terlebih dahulu.
              {editorDailySuggestions.totalDaysWithData > 0 && (
                <>
                  {' '}
                  Tersedia juga saran otomatis dari <strong>{editorDailySuggestions.totalDaysWithData} hari</strong>{' '}
                  {isStaff ? 'catatan sekolah' : 'catatan rumah'}.
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {onSaveSemesterReport && (
                <button
                  type="button"
                  onClick={() => setShowSemesterEditor(true)}
                  className="btn-primary"
                  style={{ flex: 1.4, minHeight: 48, fontSize: '0.9375rem' }}
                >
                  <AppIcon name={isStaff ? 'gradCap' : 'home'} size={18} />
                  <span>
                    {isStaff
                      ? `${semTeacherFilled > 0 ? 'Ubah Rekap Sekolah' : 'Isi Rekap Sekolah'} (${semTeacherFilled}/7)`
                      : `${semParentFilled > 0 ? 'Ubah Rekap Rumah' : 'Isi Rekap Rumah'} (${semParentFilled}/7)`}
                  </span>
                </button>
              )}
              {isStaff && onArchiveSemesterToDrive && (
                <button
                  type="button"
                  onClick={handleUploadDrive}
                  disabled={uploadingDrive}
                  className="btn-secondary"
                  style={{ flex: 1.1, minHeight: 48, fontSize: '0.875rem' }}
                >
                  <AppIcon name="upload" size={18} />
                  <span>{uploadingDrive ? 'Mengunggah...' : 'Simpan ke Drive'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={isStaff ? handleDownloadSemesterPdf : handleTryPrint}
                disabled={downloadingPdf}
                className="btn-secondary"
                style={{ flex: 1, minHeight: 48, fontSize: '0.875rem' }}
              >
                <AppIcon name="download" size={18} />
                <span>{downloadingPdf ? 'Membuat...' : isStaff ? 'Unduh PDF' : 'Cetak PDF'}</span>
              </button>
            </div>

            {isStaff && !driveConfigured && (
              <div style={{ fontSize: '0.75rem', color: '#92400E', background: '#FEF3C7', padding: '6px 10px', borderRadius: 10, fontWeight: 700 }}>
                Google Drive belum dihubungkan di server (atur GDRIVE_WEBHOOK_URL &amp; GDRIVE_SECRET). Tombol Unduh PDF tetap dapat dipakai.
              </div>
            )}

            {isStaff && semesterEntry.driveArchive?.fileUrl && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  background: '#ECFDF5',
                  border: '1.5px solid #10B981',
                  borderRadius: 10,
                  padding: '8px 10px',
                  fontSize: '0.78rem',
                  color: '#065F46',
                  fontWeight: 700,
                }}
              >
                <span>
                  Tersimpan di Drive: <strong>{semesterEntry.driveArchive.fileName}</strong>
                </span>
                <a
                  href={semesterEntry.driveArchive.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#047857', fontWeight: 800, textDecoration: 'underline' }}
                >
                  Buka di Drive
                </a>
              </div>
            )}

            {driveNotice && (
              <div role="status" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065F46' }}>
                {driveNotice}
              </div>
            )}
            {driveError && (
              <div role="alert" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#991B1B', background: '#FEE2E2', padding: '8px 10px', borderRadius: 10 }}>
                {driveError}
              </div>
            )}

            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Status rekap: <strong>Sekolah {semTeacherFilled}/7</strong> · <strong>Rumah {semParentFilled}/7</strong>
              {principalName ? ` · Tanda tangan PDF: ${principalName} (Kepala Sekolah)` : ''}
            </div>
          </div>

          {/* Daftar Perbandingan 7 Kebiasaan per Semester */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {HABITS.map((h) => {
              const pEntry = getHabitSourceEntry(semesterEntry.habits, h.id, 'parent');
              const tEntry = getHabitSourceEntry(semesterEntry.habits, h.id, 'teacher');
              const pLvl = pEntry?.level || 0;
              const tLvl = tEntry?.level || 0;
              const pObj = LEVELS[pLvl] || LEVELS[0];
              const tObj = LEVELS[tLvl] || LEVELS[0];
              const isDiff = pLvl > 0 && tLvl > 0 && Math.abs(pLvl - tLvl) >= 2;

              return (
                <div
                  key={h.id}
                  className="card-surface"
                  style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
                        {settings.language === 'su' ? h.nameSu : h.name}
                      </div>
                      {isDiff && (
                        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#B45309' }}>
                          Capaian rumah & sekolah berbeda · bahan diskusi saat evaluasi semester
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="responsive-grid-2">
                    <div
                      style={{
                        background: 'var(--bg-subtle)',
                        borderRadius: 12,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', fontWeight: 800 }}>
                          <AppIcon name="home" size={14} />
                          Rumah
                        </span>
                        <LevelBars level={pLvl} activeColor={h.fg} height={16} width={5} />
                      </div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
                        {pLvl > 0 ? `${pObj.label} (${pObj.code})` : 'Belum diisi'}
                      </div>
                    </div>

                    <div
                      style={{
                        background: 'var(--bg-mint)',
                        borderRadius: 12,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', fontWeight: 800 }}>
                          <AppIcon name="gradCap" size={14} />
                          Sekolah
                        </span>
                        <LevelBars level={tLvl} activeColor={h.fg} height={16} width={5} />
                      </div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>
                        {tLvl > 0 ? `${tObj.label} (${tObj.code})` : 'Belum diisi'}
                      </div>
                    </div>
                  </div>

                  {pEntry?.note && (
                    <div style={{ fontSize: '0.8125rem', background: 'var(--bg-subtle)', padding: '6px 10px', borderRadius: 10 }}>
                      <strong>Catatan Rumah:</strong> “{pEntry.note}”
                    </div>
                  )}
                  {tEntry?.note && (
                    <div style={{ fontSize: '0.8125rem', background: 'var(--bg-mint)', padding: '6px 10px', borderRadius: 10 }}>
                      <strong>Catatan Sekolah:</strong> “{tEntry.note}”
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Refleksi Semester Sekolah & Rumah */}
          <div className="card-surface" style={{ borderRadius: 16, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
              <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>Refleksi Semester · {semTeacherNoteAuthor}</div>
              <button
                type="button"
                onClick={() =>
                  speak(
                    `Refleksi semester dari ${semTeacherNoteAuthor}: ${semTeacherNoteText || 'Belum ada catatan refleksi semester dari sekolah.'}`
                  )
                }
                className="btn-pill-outline no-print"
                style={{ background: 'var(--bg-mint)', color: 'var(--primary-deep)' }}
              >
                <AppIcon name="speakerShort" size={20} />
                {t.listen}
              </button>
            </div>
            <div style={{ fontSize: '0.875rem', lineHeight: 1.45 }}>
              {semTeacherNoteText || 'Belum ada catatan refleksi semester dari sekolah.'}
            </div>
          </div>

          <div className="card-surface" style={{ borderRadius: 16, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>Refleksi Semester · Rumah ({student.parentName})</div>
            <div style={{ fontSize: '0.875rem', lineHeight: 1.45 }}>
              {semesterEntry.parentNote ||
                (isStaff
                  ? 'Belum ada catatan refleksi semester dari wali murid.'
                  : 'Belum diisi. Ketuk tombol "Isi Rekap Rumah" di atas untuk menulis refleksi semester.')}
            </div>
          </div>

          {/* Galeri Dokumentasi Kegiatan Semester */}
          {(semesterTeacherPhotos.length > 0 || semesterParentPhotos.length > 0) && (
            <div className="card-surface" style={{ borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                  Dokumentasi Kegiatan Semester
                </div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  Ketuk foto untuk perbesar
                </span>
              </div>
              <div className="responsive-grid-2">
                {semesterTeacherPhotos.map((p, idx) => (
                  <button
                    key={p.id || `t-${idx}`}
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        src: p.dataUrl,
                        badge: 'Dokumentasi Sekolah',
                        badgeTone: 'teacher',
                        title: student.name,
                        caption: p.caption || `Dokumentasi Sekolah #${idx + 1}`,
                      })
                    }
                    style={{
                      padding: 6,
                      borderRadius: 14,
                      border: '1.5px solid var(--border-card)',
                      background: 'var(--bg-mint)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.caption || `Dokumentasi Sekolah ${idx + 1}`}
                      style={{ width: '100%', height: 124, objectFit: 'cover', borderRadius: 10, display: 'block' }}
                    />
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                      Sekolah{p.caption ? ` · ${p.caption}` : ''}
                    </span>
                  </button>
                ))}
                {semesterParentPhotos.map((p, idx) => (
                  <button
                    key={p.id || `p-${idx}`}
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        src: p.dataUrl,
                        badge: 'Dokumentasi Rumah',
                        badgeTone: 'parent',
                        title: student.name,
                        caption: p.caption || `Dokumentasi Rumah #${idx + 1}`,
                      })
                    }
                    style={{
                      padding: 6,
                      borderRadius: 14,
                      border: '1.5px solid var(--border-card)',
                      background: 'var(--bg-subtle)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.caption || `Dokumentasi Rumah ${idx + 1}`}
                      style={{ width: '100%', height: 124, objectFit: 'cover', borderRadius: 10, display: 'block' }}
                    />
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-amber)' }}>
                      Rumah{p.caption ? ` · ${p.caption}` : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {period !== 'semester' && (
        <div className="card-surface" style={{ borderRadius: 16, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
            <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>Catatan {activeNoteAuthor}</div>
            <button
              type="button"
              onClick={() => speak(`Catatan ${activeNoteAuthor}: ${activeNoteDisplay}`)}
              className="btn-pill-outline no-print"
              style={{ background: 'var(--bg-mint)', color: 'var(--primary-deep)' }}
            >
              <AppIcon name="speakerShort" size={20} />
              {t.listen}
            </button>
          </div>
          <div style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>{activeNoteDisplay}</div>
        </div>
      )}
      </div>

      {/* Modal Editor Rekap Semester (Rumah untuk Wali, Sekolah untuk Guru/Kepsek) */}
      {showSemesterEditor && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={isStaff ? 'Isi Rekap Sekolah Semester' : 'Isi Rekap Rumah Semester'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSemesterEditor(false);
          }}
        >
          <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                  {isStaff ? 'Rekap Sekolah' : 'Rekap Rumah'} · {semesterInfo.shortLabel}
                </h2>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                  {student.name} ({student.classGroup})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSemesterEditor(false)}
                aria-label="Tutup"
                className="btn-pill-outline"
                style={{ minHeight: 40, padding: '0 12px' }}
              >
                Tutup
              </button>
            </div>

            <SemesterRecapEditor
              student={student}
              semesterKey={semesterKey}
              source={activeEditorSource}
              semesterEntry={semesterEntry}
              studentDailyReports={studentReports}
              onCancel={() => setShowSemesterEditor(false)}
              onSave={async (payload) => {
                const ok = await onSaveSemesterReport(payload);
                if (ok !== false) setShowSemesterEditor(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Alert Modal saat data Rumah atau Sekolah belum lengkap untuk Unduh PDF / Cetak */}
      {showPrintBlocked && (
        <PrintBlockedAlertModal
          completeness={completeness}
          student={student}
          canTeacherOnlyBypass={isStaff}
          pendingActionLabel={pendingActionLabel}
          onClose={() => {
            setShowPrintBlocked(false);
            setPendingAction(null);
          }}
          onConfirmTeacherOnly={isStaff ? handleConfirmTeacherOnlyAction : null}
          onOpenInAppMessage={isStaff ? onOpenInAppMessage : null}
          actionLabel={
            period === 'semester' &&
            onSaveSemesterReport &&
            ((isStaff && completeness.missingTeacher.length > 0) ||
              (!isStaff && completeness.missingParent.length > 0))
              ? isStaff
                ? 'Isi Rekap Sekolah Sekarang'
                : 'Isi Rekap Rumah Sekarang'
              : ''
          }
          onAction={
            period === 'semester' &&
            onSaveSemesterReport &&
            ((isStaff && completeness.missingTeacher.length > 0) ||
              (!isStaff && completeness.missingParent.length > 0))
              ? () => {
                  setShowPrintBlocked(false);
                  setPendingAction(null);
                  setShowSemesterEditor(true);
                }
              : null
          }
        />
      )}
      <PhotoLightboxModal photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
}
