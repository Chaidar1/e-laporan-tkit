import React from 'react';
import logoImg from '../assets/logo.png';
import {
  HABITS,
  LEVELS,
  formatPrintDateId,
  getHabitSourceEntry,
  getSemesterInfo,
} from '../data/habits';

export function resolveClassTeacherSignName({ student, classTeachers = [], fallbackName = '' }) {
  const onlyClassTeachers = classTeachers.filter(
    (ct) => ct.role === 'teacher' && (!ct.classGroup || ct.classGroup === student?.classGroup)
  );
  if (onlyClassTeachers.length === 1) {
    return (onlyClassTeachers[0].fullName || onlyClassTeachers[0].name || '').trim();
  }
  if (fallbackName && !/^guru\s/i.test(fallbackName)) {
    return fallbackName.trim();
  }
  return '';
}

export function SemesterPrintReport({
  school,
  student,
  semesterKey,
  semesterEntry,
  principalName = '',
  teacherSignName = '',
}) {
  const info = getSemesterInfo(semesterKey);
  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const schoolNpsn = school?.npsn || '70062732';
  const habits = semesterEntry?.habits || {};
  const teacherNote = semesterEntry?.teacherNote || '';
  const teacherNoteBy = semesterEntry?.teacherNoteBy || '';
  const parentNote = semesterEntry?.parentNote || '';
  const cleanPrincipal = String(principalName || '').trim();
  const cleanTeacher = String(teacherSignName || '').trim();

  return (
    <div className="print-only semester-print-doc">
      {/* Kop Sekolah */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          borderBottom: '3px double #0F766E',
          paddingBottom: 10,
          marginBottom: 14,
        }}
      >
        <img src={logoImg} alt="Logo Sekolah" style={{ width: 62, height: 62, objectFit: 'contain' }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: '#0B4F4A', textTransform: 'uppercase' }}>
            {schoolName}
          </div>
          <div style={{ fontSize: 12, color: '#374151' }}>
            NPSN {schoolNpsn} · E-Laporan 7 Kebiasaan Anak Indonesia Hebat
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4, color: '#111827' }}>
            LAPORAN REKAP SEMESTER — {info.label.toUpperCase()} · TA {info.academicYear} ({info.periodText})
          </div>
        </div>
      </div>

      {/* Identitas Anak */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '4px 16px',
          marginBottom: 14,
          padding: '8px 12px',
          border: '1px solid #9CA3AF',
          borderRadius: 6,
          fontSize: 12,
        }}
      >
        <div>
          <strong>Nama Anak:</strong> {student?.name || '-'}
        </div>
        <div>
          <strong>Kelompok / Kelas:</strong> {student?.classGroup || '-'}
        </div>
        <div>
          <strong>Orang Tua / Wali Murid:</strong> {student?.parentName || '-'}
        </div>
        <div>
          <strong>Periode:</strong> {info.label} ({info.periodText})
        </div>
      </div>

      {/* Tabel Rekap 7 Kebiasaan */}
      <table style={{ marginBottom: 14 }}>
        <thead>
          <tr>
            <th style={{ width: 32, textAlign: 'center' }}>No</th>
            <th style={{ width: '28%' }}>7 Kebiasaan Anak Indonesia Hebat</th>
            <th style={{ width: '34%' }}>Capaian di Sekolah (Guru)</th>
            <th style={{ width: '34%' }}>Capaian di Rumah (Wali Murid)</th>
          </tr>
        </thead>
        <tbody>
          {HABITS.map((h, idx) => {
            const tEntry = getHabitSourceEntry(habits, h.id, 'teacher');
            const pEntry = getHabitSourceEntry(habits, h.id, 'parent');
            const tObj = LEVELS[tEntry?.level || 0] || LEVELS[0];
            const pObj = LEVELS[pEntry?.level || 0] || LEVELS[0];
            return (
              <tr key={h.id}>
                <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                <td style={{ fontWeight: 700 }}>{h.name}</td>
                <td>
                  <div style={{ fontWeight: 700 }}>
                    {tEntry?.level > 0 ? `${tObj.label} (${tObj.code})` : 'Belum diisi'}
                  </div>
                  {tEntry?.note && (
                    <div style={{ fontSize: 11, color: '#374151', marginTop: 2, fontStyle: 'italic' }}>
                      “{tEntry.note}”
                    </div>
                  )}
                </td>
                <td>
                  <div style={{ fontWeight: 700 }}>
                    {pEntry?.level > 0 ? `${pObj.label} (${pObj.code})` : 'Belum diisi'}
                  </div>
                  {pEntry?.note && (
                    <div style={{ fontSize: 11, color: '#374151', marginTop: 2, fontStyle: 'italic' }}>
                      “{pEntry.note}”
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Keterangan Kode Capaian */}
      <div style={{ fontSize: 11, color: '#374151', marginBottom: 12 }}>
        <strong>Keterangan:</strong> BB = Belum Muncul · MB = Mulai Muncul · BSH = Sering Muncul · BSB = Sudah Terbiasa
      </div>

      {/* Catatan Refleksi Semester */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 22 }}>
        <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px' }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>
            Catatan Refleksi Sekolah{teacherNote && teacherNoteBy ? ` (${teacherNoteBy})` : ''}
          </div>
          <div style={{ minHeight: 42, whiteSpace: 'pre-wrap' }}>
            {teacherNote || 'Belum ada catatan refleksi semester dari guru.'}
          </div>
        </div>
        <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px' }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>Catatan Refleksi Orang Tua / Wali</div>
          <div style={{ minHeight: 42, whiteSpace: 'pre-wrap' }}>
            {parentNote || 'Belum ada catatan refleksi semester dari wali murid.'}
          </div>
        </div>
      </div>

      {/* Blok Tanda Tangan Resmi */}
      <div className="semester-signature-block" style={{ marginTop: 18 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 24,
            textAlign: 'center',
            marginBottom: 26,
          }}
        >
          <div>
            <div style={{ visibility: 'hidden' }}>Sindangkerta, {formatPrintDateId()}</div>
            <div>Orang Tua / Wali Murid</div>
            <div style={{ height: 64 }} />
            <div style={{ fontWeight: 800, textDecoration: 'underline' }}>
              {student?.parentName || '( .................................... )'}
            </div>
          </div>
          <div>
            <div>Sindangkerta, {formatPrintDateId()}</div>
            <div>Guru Kelas {student?.classGroup || ''}</div>
            <div style={{ height: 64 }} />
            <div style={{ fontWeight: 800, textDecoration: cleanTeacher ? 'underline' : 'none' }}>
              {cleanTeacher || '( .................................... )'}
            </div>
          </div>
        </div>

        {/* Tanda Tangan Kepala Sekolah */}
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <div>Mengetahui,</div>
          <div style={{ fontWeight: 700 }}>Kepala Sekolah</div>
          <div style={{ fontWeight: 700 }}>{schoolName}</div>
          <div style={{ height: 68 }} />
          <div style={{ fontWeight: 800, textDecoration: cleanPrincipal ? 'underline' : 'none' }}>
            {cleanPrincipal || '( .................................... )'}
          </div>
        </div>
      </div>
    </div>
  );
}
