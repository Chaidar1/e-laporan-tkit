import React from 'react';
import logoImg from '../assets/logo.png';
import {
  HABITS,
  LEVELS,
  formatMonthYearId,
  formatPrintDateId,
  formatShortDateId,
  getHabitSourceEntry,
  getSemesterInfo,
  parseDateKeyLocal,
  resolveReportTitimangsaDate,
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

function summarizeRangeForHabit(entries, habitId, source) {
  let sum = 0;
  let count = 0;
  let consistent = 0;
  for (const [, rep] of entries) {
    const lvl = getHabitSourceEntry(rep?.habits, habitId, source)?.level || 0;
    if (lvl > 0) {
      sum += lvl;
      count += 1;
      if (lvl >= 3) consistent += 1;
    }
  }
  const avg = count > 0 ? sum / count : 0;
  const rounded = count > 0 ? Math.min(4, Math.max(1, Math.round(avg))) : 0;
  return { count, consistent, avg, levelObj: LEVELS[rounded] || LEVELS[0] };
}

function PrintHeader({ schoolName, schoolNpsn, docTitle, student, periodDesc }) {
  return (
    <>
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
            {docTitle}
          </div>
        </div>
      </div>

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
          <strong>Periode:</strong> {periodDesc}
        </div>
      </div>
    </>
  );
}

function PrintSignatures({
  schoolName,
  student,
  teacherSignName,
  principalName,
  printDateText = formatPrintDateId(),
  includePrincipal = true,
  hideParentSignature = false,
}) {
  const cleanPrincipal = String(principalName || '').trim();
  const cleanTeacher = String(teacherSignName || '').trim();

  if (hideParentSignature) {
    return (
      <div className="semester-signature-block" style={{ marginTop: 18 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: includePrincipal ? '1fr 1fr' : '1fr',
            gap: 24,
            textAlign: 'center',
            alignItems: 'stretch',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ visibility: 'hidden' }}>Sindangkerta, {printDateText}</div>
              <div>Guru Kelas {student?.classGroup || ''}</div>
            </div>
            <div>
              <div style={{ height: 64 }} />
              <div style={{ fontWeight: 800, textDecoration: cleanTeacher ? 'underline' : 'none' }}>
                {cleanTeacher || '( .................................... )'}
              </div>
            </div>
          </div>
          {includePrincipal && (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div>Sindangkerta, {printDateText}</div>
                <div>Mengetahui,</div>
                <div style={{ fontWeight: 700 }}>Kepala Sekolah</div>
                <div style={{ fontWeight: 700 }}>{schoolName}</div>
              </div>
              <div>
                <div style={{ height: 58 }} />
                <div style={{ fontWeight: 800, textDecoration: cleanPrincipal ? 'underline' : 'none' }}>
                  {cleanPrincipal || '( .................................... )'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="semester-signature-block" style={{ marginTop: 18 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 24,
          textAlign: 'center',
          marginBottom: includePrincipal ? 26 : 8,
        }}
      >
        <div>
          <div style={{ visibility: 'hidden' }}>Sindangkerta, {printDateText}</div>
          <div>Orang Tua / Wali Murid</div>
          <div style={{ height: 64 }} />
          <div style={{ fontWeight: 800, textDecoration: 'underline' }}>
            {student?.parentName || '( .................................... )'}
          </div>
        </div>
        <div>
          <div>Sindangkerta, {printDateText}</div>
          <div>Guru Kelas {student?.classGroup || ''}</div>
          <div style={{ height: 64 }} />
          <div style={{ fontWeight: 800, textDecoration: cleanTeacher ? 'underline' : 'none' }}>
            {cleanTeacher || '( .................................... )'}
          </div>
        </div>
      </div>

      {includePrincipal && (
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <div>Mengetahui,</div>
          <div style={{ fontWeight: 700 }}>Kepala Sekolah</div>
          <div style={{ fontWeight: 700 }}>{schoolName}</div>
          <div style={{ height: 68 }} />
          <div style={{ fontWeight: 800, textDecoration: cleanPrincipal ? 'underline' : 'none' }}>
            {cleanPrincipal || '( .................................... )'}
          </div>
        </div>
      )}
    </div>
  );
}

function TeacherOnlyFootnote() {
  return (
    <div style={{ fontSize: 10.5, fontStyle: 'italic', color: '#4B5563', marginBottom: 12 }}>
      Catatan: Laporan ini memuat hasil pemantauan kebiasaan ananda di sekolah oleh Guru. Konfirmasi bersama orang tua/wali murid dilakukan secara langsung.
    </div>
  );
}

export function ReportPrintDocument({
  period, // 'daily' | 'weekly' | 'monthly' | 'semester'
  school,
  student,
  studentReports = {},
  selectedDay,
  weekDays = [],
  monthKey,
  semesterKey,
  semesterEntry,
  activeNoteText = '',
  activeNoteAuthor = '',
  principalName = '',
  teacherSignName = '',
  completeness = null,
  teacherOnly = false,
}) {
  const schoolName = school?.name || 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta';
  const schoolNpsn = school?.npsn || '70062732';
  const titimangsaKey = resolveReportTitimangsaDate({
    school,
    semesterKey: period === 'semester' ? semesterKey : '',
    referenceDateKey:
      period === 'monthly' && monthKey ? `${monthKey}-01` : selectedDay || undefined,
  });
  const titimangsaText = formatPrintDateId(parseDateKeyLocal(titimangsaKey));

  // Blokir cetak bila pengguna menekan Ctrl+P / menu Cetak browser saat data belum lengkap
  // (kecuali mode khusus Guru telah dikonfirmasi dan penilaian Guru lengkap 7/7)
  const isBlocked =
    completeness && !completeness.canPrint && !(teacherOnly && completeness.teacherFilled === 7);

  if (isBlocked) {
    return (
      <div className="print-only semester-print-doc">
        <div
          style={{
            border: '2px solid #DC2626',
            borderRadius: 8,
            padding: 18,
            color: '#991B1B',
            background: '#FEF2F2',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>
            Laporan Tidak Dapat Dicetak / Diunduh ke PDF
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 10 }}>
            {completeness.message}
          </div>
          <div style={{ fontSize: 12, color: '#111827' }}>
            <div>
              <strong>Catatan Rumah (Wali Murid):</strong> {completeness.parentFilled}/7 terisi
              {completeness.missingParent.length > 0
                ? ` — Belum diisi: ${completeness.missingParent.join(', ')}`
                : ' (Lengkap)'}
            </div>
            <div style={{ marginTop: 4 }}>
              <strong>Penilaian Sekolah (Guru):</strong> {completeness.teacherFilled}/7 terisi
              {completeness.missingTeacher.length > 0
                ? ` — Belum diisi: ${completeness.missingTeacher.join(', ')}`
                : ' (Lengkap)'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (period === 'semester') {
    const info = getSemesterInfo(semesterKey);
    const habits = semesterEntry?.habits || {};
    const teacherNote = semesterEntry?.teacherNote || '';
    const teacherNoteBy = semesterEntry?.teacherNoteBy || '';
    const parentNote = semesterEntry?.parentNote || '';

    return (
      <div className="print-only semester-print-doc">
        <PrintHeader
          schoolName={schoolName}
          schoolNpsn={schoolNpsn}
          docTitle={`LAPORAN REKAP SEMESTER — ${info.label.toUpperCase()} · TA ${info.academicYear} (${info.periodText})`}
          student={student}
          periodDesc={`${info.label} (${info.periodText})`}
        />

        <table style={{ marginBottom: 14 }}>
          <thead>
            <tr>
              <th style={{ width: 32, textAlign: 'center' }}>No</th>
              <th style={{ width: teacherOnly ? '34%' : '28%' }}>7 Kebiasaan Anak Indonesia Hebat</th>
              <th style={{ width: teacherOnly ? '60%' : '34%' }}>Capaian di Sekolah (Guru)</th>
              {!teacherOnly && <th style={{ width: '34%' }}>Capaian di Rumah (Wali Murid)</th>}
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
                  {!teacherOnly && (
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
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ fontSize: 11, color: '#374151', marginBottom: teacherOnly ? 6 : 12 }}>
          <strong>Keterangan:</strong> BB = Belum Muncul · MB = Mulai Muncul · BSH = Sering Muncul · BSB = Sudah Terbiasa
        </div>
        {teacherOnly && <TeacherOnlyFootnote />}

        <div className="report-closing-group">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: teacherOnly ? '1fr' : '1fr 1fr',
              gap: 12,
              marginBottom: 22,
            }}
          >
            <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px' }}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>
                Catatan Refleksi Sekolah{teacherNote && teacherNoteBy ? ` (${teacherNoteBy})` : ''}
              </div>
              <div style={{ minHeight: 42, whiteSpace: 'pre-wrap' }}>
                {teacherNote || 'Belum ada catatan refleksi semester dari guru.'}
              </div>
            </div>
            {!teacherOnly && (
              <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px' }}>
                <div style={{ fontWeight: 800, marginBottom: 4 }}>Catatan Refleksi Orang Tua / Wali</div>
                <div style={{ minHeight: 42, whiteSpace: 'pre-wrap' }}>
                  {parentNote || 'Belum ada catatan refleksi semester dari wali murid.'}
                </div>
              </div>
            )}
          </div>

          <PrintSignatures
            schoolName={schoolName}
            student={student}
            teacherSignName={teacherSignName}
            principalName={principalName}
            printDateText={titimangsaText}
            includePrincipal
            hideParentSignature={teacherOnly}
          />
        </div>

        {(() => {
          const teacherPhotos = (Array.isArray(semesterEntry?.teacherPhotos)
            ? semesterEntry.teacherPhotos
            : []
          )
            .filter((p) => p?.dataUrl)
            .map((p) => ({ ...p, sourceLabel: 'Dokumentasi Sekolah', isParent: false }));
          const parentPhotos = (
            !teacherOnly && Array.isArray(semesterEntry?.parentPhotos)
              ? semesterEntry.parentPhotos
              : []
          )
            .filter((p) => p?.dataUrl)
            .map((p) => ({ ...p, sourceLabel: 'Dokumentasi Rumah', isParent: true }));

          const total = teacherPhotos.length + parentPhotos.length;
          if (total === 0) return null;

          const sections =
            total <= 8
              ? [
                  {
                    key: 'all',
                    title: `LAMPIRAN DOKUMENTASI KEGIATAN — ${info.label.toUpperCase()} · TA ${info.academicYear}`,
                    photos: [...teacherPhotos, ...parentPhotos],
                  },
                ]
              : [
                  ...(teacherPhotos.length > 0
                    ? [
                        {
                          key: 'teacher',
                          title: `LAMPIRAN DOKUMENTASI SEKOLAH — ${info.label.toUpperCase()} · TA ${info.academicYear}`,
                          photos: teacherPhotos,
                        },
                      ]
                    : []),
                  ...(parentPhotos.length > 0
                    ? [
                        {
                          key: 'parent',
                          title: `LAMPIRAN DOKUMENTASI RUMAH — ${info.label.toUpperCase()} · TA ${info.academicYear}`,
                          photos: parentPhotos,
                        },
                      ]
                    : []),
                ];

          return sections.map((sec) => {
            const count = sec.photos.length;
            const imgH = count <= 4 ? 215 : count <= 6 ? 175 : 142;
            const gapPx = count <= 6 ? 12 : 9;
            return (
              <div key={sec.key} style={{ pageBreakBefore: 'always', breakBefore: 'page', paddingTop: 2 }}>
                <div
                  style={{
                    borderBottom: '2px solid #0F766E',
                    paddingBottom: 5,
                    marginBottom: 11,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0B4F4A', textTransform: 'uppercase' }}>
                    {sec.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>
                    {schoolName} · Nama Anak: <strong>{student?.name || '-'}</strong> ({student?.classGroup || '-'})
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: gapPx,
                  }}
                >
                  {sec.photos.map((p, idx) => {
                    const isLoneLast = count % 2 === 1 && idx === count - 1;
                    return (
                      <div
                        key={p.id || idx}
                        style={{
                          gridColumn: isLoneLast ? '1 / -1' : undefined,
                          width: isLoneLast ? '50%' : undefined,
                          margin: isLoneLast ? '0 auto' : undefined,
                          border: '1px solid #9CA3AF',
                          borderRadius: 8,
                          padding: count > 6 ? 6 : 8,
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: imgH,
                            background: '#F8FAFC',
                            borderRadius: 6,
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <img
                            src={p.dataUrl}
                            alt={p.caption || `${p.sourceLabel} ${idx + 1}`}
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                          />
                        </div>
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: p.isParent ? '#9A3412' : '#0B4F4A' }}>
                          {p.sourceLabel}
                        </div>
                        {p.caption && (
                          <div style={{ fontSize: 10.5, color: '#1F2937', lineHeight: 1.3 }}>{p.caption}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          });
        })()}
      </div>
    );
  }

  if (period === 'daily') {
    const dailyEntry = studentReports[selectedDay] || { habits: {}, teacherNote: '', teacherNoteBy: '' };
    const dateDesc = formatShortDateId(selectedDay);
    const noteText = (dailyEntry.teacherNote || '').trim();
    const noteBy = dailyEntry.teacherNoteBy || activeNoteAuthor || '';

    return (
      <div className="print-only semester-print-doc">
        <PrintHeader
          schoolName={schoolName}
          schoolNpsn={schoolNpsn}
          docTitle={`LAPORAN HARIAN — ${dateDesc.toUpperCase()}`}
          student={student}
          periodDesc={dateDesc}
        />

        <table style={{ marginBottom: 14 }}>
          <thead>
            <tr>
              <th style={{ width: 32, textAlign: 'center' }}>No</th>
              <th style={{ width: teacherOnly ? '34%' : '28%' }}>7 Kebiasaan Anak Indonesia Hebat</th>
              <th style={{ width: teacherOnly ? '60%' : '34%' }}>Capaian di Sekolah (Guru)</th>
              {!teacherOnly && <th style={{ width: '34%' }}>Capaian di Rumah (Wali Murid)</th>}
            </tr>
          </thead>
          <tbody>
            {HABITS.map((h, idx) => {
              const tEntry = getHabitSourceEntry(dailyEntry.habits, h.id, 'teacher');
              const pEntry = getHabitSourceEntry(dailyEntry.habits, h.id, 'parent');
              const tObj = LEVELS[tEntry?.level || 0] || LEVELS[0];
              const pObj = LEVELS[pEntry?.level || 0] || LEVELS[0];
              return (
                <tr key={h.id}>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                  <td style={{ fontWeight: 700 }}>{h.name}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{tObj.label} ({tObj.code})</div>
                    {tEntry?.note && (
                      <div style={{ fontSize: 11, color: '#374151', marginTop: 2, fontStyle: 'italic' }}>
                        “{tEntry.note}”
                      </div>
                    )}
                  </td>
                  {!teacherOnly && (
                    <td>
                      <div style={{ fontWeight: 700 }}>{pObj.label} ({pObj.code})</div>
                      {pEntry?.note && (
                        <div style={{ fontSize: 11, color: '#374151', marginTop: 2, fontStyle: 'italic' }}>
                          “{pEntry.note}”
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ fontSize: 11, color: '#374151', marginBottom: teacherOnly ? 6 : 12 }}>
          <strong>Keterangan:</strong> BB = Belum Muncul · MB = Mulai Muncul · BSH = Sering Muncul · BSB = Sudah Terbiasa
        </div>
        {teacherOnly && <TeacherOnlyFootnote />}

        <div className="report-closing-group">
          <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px', marginBottom: 20 }}>
            <div style={{ fontWeight: 800, marginBottom: 4 }}>
              Catatan {noteText && noteBy ? noteBy : 'Sekolah'}
            </div>
            <div style={{ minHeight: 34, whiteSpace: 'pre-wrap' }}>
              {noteText || 'Belum ada catatan khusus dari guru untuk tanggal ini.'}
            </div>
          </div>

          <PrintSignatures
            schoolName={schoolName}
            student={student}
            teacherSignName={teacherSignName}
            principalName={principalName}
            printDateText={titimangsaText}
            includePrincipal
            hideParentSignature={teacherOnly}
          />
        </div>
      </div>
    );
  }

  if (period === 'weekly') {
    const startLbl = weekDays[0]?.dateKey ? formatShortDateId(weekDays[0].dateKey) : '';
    const endLbl = weekDays[6]?.dateKey ? formatShortDateId(weekDays[6].dateKey) : '';
    const rangeEntries = weekDays.map((wd) => [wd.dateKey, studentReports[wd.dateKey]]);

    return (
      <div className="print-only semester-print-doc">
        <PrintHeader
          schoolName={schoolName}
          schoolNpsn={schoolNpsn}
          docTitle={`LAPORAN PEKANAN — ${startLbl.toUpperCase()} S.D. ${endLbl.toUpperCase()}`}
          student={student}
          periodDesc={`${startLbl} – ${endLbl}`}
        />

        <table style={{ marginBottom: 14 }}>
          <thead>
            <tr>
              <th style={{ width: 32, textAlign: 'center' }}>No</th>
              <th style={{ width: teacherOnly ? '32%' : '26%' }}>7 Kebiasaan Anak Indonesia Hebat</th>
              <th style={{ width: teacherOnly ? '62%' : '35%' }}>Rekap Sekolah (Guru)</th>
              {!teacherOnly && <th style={{ width: '35%' }}>Rekap Rumah (Wali Murid)</th>}
            </tr>
          </thead>
          <tbody>
            {HABITS.map((h, idx) => {
              const tSum = summarizeRangeForHabit(rangeEntries, h.id, 'teacher');
              const pSum = summarizeRangeForHabit(rangeEntries, h.id, 'parent');
              const tDailyCodes = weekDays
                .map((wd) => {
                  const lvl = getHabitSourceEntry(studentReports[wd.dateKey]?.habits, h.id, 'teacher')?.level || 0;
                  return lvl > 0 ? `${wd.label}:${LEVELS[lvl].code}` : null;
                })
                .filter(Boolean)
                .join(' · ');
              const pDailyCodes = teacherOnly
                ? ''
                : weekDays
                    .map((wd) => {
                      const lvl = getHabitSourceEntry(studentReports[wd.dateKey]?.habits, h.id, 'parent')?.level || 0;
                      return lvl > 0 ? `${wd.label}:${LEVELS[lvl].code}` : null;
                    })
                    .filter(Boolean)
                    .join(' · ');

              return (
                <tr key={h.id}>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                  <td style={{ fontWeight: 700 }}>{h.name}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>
                      {tSum.levelObj.label} ({tSum.levelObj.code}) · {tSum.consistent}/{tSum.count} hr konsisten
                    </div>
                    {tDailyCodes && (
                      <div style={{ fontSize: 10.5, color: '#374151', marginTop: 2 }}>{tDailyCodes}</div>
                    )}
                  </td>
                  {!teacherOnly && (
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {pSum.levelObj.label} ({pSum.levelObj.code}) · {pSum.consistent}/{pSum.count} hr konsisten
                      </div>
                      {pDailyCodes && (
                        <div style={{ fontSize: 10.5, color: '#374151', marginTop: 2 }}>{pDailyCodes}</div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ fontSize: 11, color: '#374151', marginBottom: teacherOnly ? 6 : 12 }}>
          <strong>Keterangan:</strong> BB = Belum Muncul · MB = Mulai Muncul · BSH = Sering Muncul · BSB = Sudah Terbiasa
        </div>
        {teacherOnly && <TeacherOnlyFootnote />}

        <div className="report-closing-group">
          <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px', marginBottom: 20 }}>
            <div style={{ fontWeight: 800, marginBottom: 4 }}>
              Catatan {activeNoteText && activeNoteAuthor ? activeNoteAuthor : 'Sekolah'}
            </div>
            <div style={{ minHeight: 34, whiteSpace: 'pre-wrap' }}>
              {activeNoteText || 'Belum ada catatan dari guru untuk saat ini.'}
            </div>
          </div>

          <PrintSignatures
            schoolName={schoolName}
            student={student}
            teacherSignName={teacherSignName}
            principalName={principalName}
            printDateText={titimangsaText}
            includePrincipal
            hideParentSignature={teacherOnly}
          />
        </div>
      </div>
    );
  }

  // Monthly
  const mk = monthKey || String(selectedDay || '').slice(0, 7);
  const monthDesc = formatMonthYearId(mk);
  const monthEntries = Object.entries(studentReports).filter(([dk]) => dk.startsWith(`${mk}-`));

  return (
    <div className="print-only semester-print-doc">
      <PrintHeader
        schoolName={schoolName}
        schoolNpsn={schoolNpsn}
        docTitle={`LAPORAN BULANAN — ${monthDesc.toUpperCase()}`}
        student={student}
        periodDesc={monthDesc}
      />

      <table style={{ marginBottom: 14 }}>
        <thead>
          <tr>
            <th style={{ width: 32, textAlign: 'center' }}>No</th>
            <th style={{ width: teacherOnly ? '34%' : '28%' }}>7 Kebiasaan Anak Indonesia Hebat</th>
            <th style={{ width: teacherOnly ? '60%' : '34%' }}>Rekap Sekolah (Guru)</th>
            {!teacherOnly && <th style={{ width: '34%' }}>Rekap Rumah (Wali Murid)</th>}
          </tr>
        </thead>
        <tbody>
          {HABITS.map((h, idx) => {
            const tSum = summarizeRangeForHabit(monthEntries, h.id, 'teacher');
            const pSum = summarizeRangeForHabit(monthEntries, h.id, 'parent');
            return (
              <tr key={h.id}>
                <td style={{ textAlign: 'center', fontWeight: 700 }}>{idx + 1}</td>
                <td style={{ fontWeight: 700 }}>{h.name}</td>
                <td>
                  <div style={{ fontWeight: 700 }}>
                    {tSum.levelObj.label} ({tSum.levelObj.code})
                  </div>
                  <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>
                    {tSum.consistent} dari {tSum.count} hari konsisten ({Math.round((tSum.avg / 4) * 100)}%)
                  </div>
                </td>
                {!teacherOnly && (
                  <td>
                    <div style={{ fontWeight: 700 }}>
                      {pSum.levelObj.label} ({pSum.levelObj.code})
                    </div>
                    <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>
                      {pSum.consistent} dari {pSum.count} hari konsisten ({Math.round((pSum.avg / 4) * 100)}%)
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={{ fontSize: 11, color: '#374151', marginBottom: teacherOnly ? 6 : 12 }}>
        <strong>Keterangan:</strong> BB = Belum Muncul · MB = Mulai Muncul · BSH = Sering Muncul · BSB = Sudah Terbiasa
      </div>
      {teacherOnly && <TeacherOnlyFootnote />}

      <div className="report-closing-group">
        <div style={{ border: '1px solid #374151', borderRadius: 6, padding: '8px 10px', marginBottom: 20 }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>
            Catatan {activeNoteText && activeNoteAuthor ? activeNoteAuthor : 'Sekolah'}
          </div>
          <div style={{ minHeight: 34, whiteSpace: 'pre-wrap' }}>
            {activeNoteText || 'Belum ada catatan dari guru untuk saat ini.'}
          </div>
        </div>

        <PrintSignatures
          schoolName={schoolName}
          student={student}
          teacherSignName={teacherSignName}
          principalName={principalName}
          printDateText={titimangsaText}
          includePrincipal
          hideParentSignature={teacherOnly}
        />
      </div>
    </div>
  );
}

export function SemesterPrintReport(props) {
  return <ReportPrintDocument period="semester" {...props} />;
}
