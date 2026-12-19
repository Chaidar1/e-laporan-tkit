import React, { useMemo, useState } from 'react';
import { evaluateReportCompleteness, getSemesterInfo, getSemesterOptions } from '../data/habits';
import { AppIcon } from '../components/Icons';
import { SemesterRecapEditor } from '../components/SemesterRecapEditor';
import { SemesterPrintReport, resolveClassTeacherSignName } from '../components/SemesterPrintReport';
import { PrintBlockedAlertModal } from '../components/PrintBlockedAlertModal';
import { useUDL } from '../context/UDLContext';

export function TeacherSemesterInputPage({
  user,
  school,
  student,
  reports,
  semesterReports,
  semesterKey,
  onChangeSemesterKey,
  principalName,
  teacherFullName,
  classTeachers,
  dateKey,
  onBack,
  onSaveSemesterReport,
}) {
  const { settings, speak } = useUDL();
  const [showPrintBlocked, setShowPrintBlocked] = useState(false);

  const studentSemMap = semesterReports[student.id] || {};
  const semesterEntry = studentSemMap[semesterKey] || {
    habits: {},
    teacherNote: '',
    parentNote: '',
  };
  const semesterOptions = useMemo(
    () => getSemesterOptions(dateKey, Object.keys(studentSemMap)),
    [dateKey, studentSemMap]
  );
  const info = useMemo(() => getSemesterInfo(semesterKey), [semesterKey]);

  const completeness = useMemo(
    () =>
      evaluateReportCompleteness({
        period: 'semester',
        semesterEntry,
        semesterKey,
      }),
    [semesterEntry, semesterKey]
  );

  const handleTryPrint = () => {
    if (!completeness.canPrint) {
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    window.print();
  };

  const teacherSignName = useMemo(
    () =>
      resolveClassTeacherSignName({
        student,
        classTeachers,
        fallbackName: user.role === 'teacher' ? teacherFullName || user.name : '',
      }),
    [student, classTeachers, user.role, user.name, teacherFullName]
  );

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      {/* Versi Cetak PDF Resmi dengan Tanda Tangan Kepala Sekolah + Guard Kelengkapan */}
      <SemesterPrintReport
        school={school}
        student={student}
        semesterKey={semesterKey}
        semesterEntry={semesterEntry}
        principalName={principalName}
        teacherSignName={teacherSignName}
        completeness={completeness}
      />

      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 48 }}>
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
              color: 'var(--primary-deep)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flex: 'none',
            }}
          >
            <AppIcon name="back" size={22} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Rekap Semester · {student.classGroup}
            </div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              {student.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={handleTryPrint}
            aria-label="Unduh atau cetak PDF rapor semester"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              border: '2px solid var(--primary)',
              background: 'var(--bg-card)',
              color: 'var(--primary-deep)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flex: 'none',
            }}
          >
            <AppIcon name="download" size={22} />
          </button>
          <button
            type="button"
            onClick={() =>
              speak(
                `Rekap semester ${student.name}, ${info.label}, tahun ajaran ${info.academicYear}. Pilih capaian 7 kebiasaan anak selama satu semester.`
              )
            }
            aria-label="Bacakan halaman"
            className="btn-tts"
            style={{ minWidth: 44, minHeight: 44 }}
          >
            <AppIcon name="speaker" size={20} />
          </button>
        </div>

        {/* Pilih Semester */}
        <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="teacher-semester-select" style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            Periode Semester
          </label>
          <select
            id="teacher-semester-select"
            value={semesterKey}
            onChange={(e) => onChangeSemesterKey(e.target.value)}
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
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Wali Murid: <strong>{student.parentName}</strong> · Kepala Sekolah di PDF:{' '}
            <strong>{principalName || 'Belum ada akun Kepala Sekolah aktif'}</strong>
          </div>
        </div>

        {/* Catatan refleksi rumah jika wali sudah mengisi */}
        {semesterEntry.parentNote && (
          <div
            className="card-surface"
            style={{
              padding: 12,
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Catatan Refleksi Rumah dari {student.parentName}
            </div>
            <div style={{ fontSize: '0.875rem', lineHeight: 1.45 }}>“{semesterEntry.parentNote}”</div>
          </div>
        )}

        {/* Editor Rekap Semester Hibrida */}
        <SemesterRecapEditor
          student={student}
          semesterKey={semesterKey}
          source="teacher"
          semesterEntry={semesterEntry}
          studentDailyReports={reports[student.id]}
          onSave={onSaveSemesterReport}
        />
      </div>

      {showPrintBlocked && (
        <PrintBlockedAlertModal
          completeness={completeness}
          onClose={() => setShowPrintBlocked(false)}
        />
      )}
    </div>
  );
}
