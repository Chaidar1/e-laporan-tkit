import React, { useMemo, useState } from 'react';
import {
  evaluateReportCompleteness,
  formatDrivePdfFilename,
  getDriveFolderStructure,
  getSemesterInfo,
  getSemesterOptions,
  resolveSigningTeacherName,
  toDateKey,
} from '../data/habits';
import { generateSemesterPdf } from '../utils/semesterPdf';
import { AppIcon } from '../components/Icons';
import { SemesterRecapEditor } from '../components/SemesterRecapEditor';
import { SemesterPrintReport } from '../components/SemesterPrintReport';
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
  driveConfigured = false,
  dateKey,
  onBack,
  onSaveSemesterReport,
  onArchiveSemesterToDrive,
  onToggleAttention,
}) {
  const { settings, speak } = useUDL();
  const [togglingAttention, setTogglingAttention] = useState(false);
  const [showPrintBlocked, setShowPrintBlocked] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [driveStatusMsg, setDriveStatusMsg] = useState('');
  const [driveErrorMsg, setDriveErrorMsg] = useState('');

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

  const driveFolder = useMemo(
    () => getDriveFolderStructure(semesterKey, student.classGroup),
    [semesterKey, student.classGroup]
  );
  const todayStr = toDateKey(new Date());
  const previewFileName = formatDrivePdfFilename(student.name, todayStr);

  const handleTryPrint = () => {
    if (!completeness.canPrint) {
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!completeness.canPrint) {
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    setDownloadingPdf(true);
    setDriveErrorMsg('');
    try {
      const pdf = await generateSemesterPdf({
        school,
        student,
        semesterKey,
        semesterEntry,
        principalName,
        teacherSignName,
        publishedDate: todayStr,
      });
      pdf.download();
    } catch (err) {
      setDriveErrorMsg(err?.message || 'Gagal membuat file PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleUploadDrive = async () => {
    if (!completeness.canPrint) {
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    if (!onArchiveSemesterToDrive) return;
    setUploadingDrive(true);
    setDriveErrorMsg('');
    setDriveStatusMsg('');
    try {
      const res = await onArchiveSemesterToDrive({ student, semesterKey });
      if (res?.ok) {
        setDriveStatusMsg(`Tersimpan ke Google Drive: ${res.drive?.folderPath}/${res.drive?.fileName}`);
      } else if (res?.error) {
        setDriveErrorMsg(res.error);
      }
    } finally {
      setUploadingDrive(false);
    }
  };

  const teacherSignName = useMemo(
    () =>
      resolveSigningTeacherName({
        period: 'semester',
        student,
        semesterEntry,
        classTeachers,
        fallbackName: user.role === 'teacher' ? teacherFullName || user.name : '',
      }),
    [student, semesterEntry, classTeachers, user.role, user.name, teacherFullName]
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
                width: 44,
                height: 44,
                borderRadius: 22,
                border:
                  settings.theme === 'contrast'
                    ? `2px solid ${student.attention ? '#FFFF00' : '#FFFFFF'}`
                    : student.attention
                    ? '2px solid #DC2626'
                    : '2px solid var(--border-input)',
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
                    ? '#B91C1C'
                    : 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: togglingAttention ? 'wait' : 'pointer',
                opacity: togglingAttention ? 0.65 : 1,
                flex: 'none',
              }}
            >
              <AppIcon name="alert" size={20} strokeWidth={2.3} />
            </button>
          )}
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

        {/* Kartu Arsip PDF & Google Drive */}
        <div className="card-surface" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            Arsip PDF &amp; Google Drive
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
            <div>
              <strong>Folder:</strong> {driveFolder.semesterFolder} / {driveFolder.classFolder}
            </div>
            <div>
              <strong>Nama file:</strong> {previewFileName}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleUploadDrive}
              disabled={uploadingDrive}
              className="btn-primary"
              style={{ flex: 1.4, minHeight: 46, fontSize: '0.875rem' }}
            >
              <AppIcon name="upload" size={18} />
              <span>{uploadingDrive ? 'Mengunggah...' : 'Simpan ke Google Drive'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="btn-secondary"
              style={{ flex: 1, minHeight: 46, fontSize: '0.875rem' }}
            >
              <AppIcon name="download" size={18} />
              <span>{downloadingPdf ? 'Membuat...' : 'Unduh PDF'}</span>
            </button>
          </div>

          {!driveConfigured && (
            <div style={{ fontSize: '0.75rem', color: '#92400E', background: '#FEF3C7', padding: '6px 10px', borderRadius: 10, fontWeight: 700 }}>
              Google Drive belum dihubungkan di server (atur GDRIVE_WEBHOOK_URL &amp; GDRIVE_SECRET). Tombol Unduh PDF tetap dapat dipakai.
            </div>
          )}

          {semesterEntry.driveArchive?.fileUrl && (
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

          {driveStatusMsg && (
            <div role="status" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065F46' }}>
              {driveStatusMsg}
            </div>
          )}
          {driveErrorMsg && (
            <div role="alert" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#991B1B', background: '#FEE2E2', padding: '8px 10px', borderRadius: 10 }}>
              {driveErrorMsg}
            </div>
          )}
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
