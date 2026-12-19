import React, { useMemo, useState } from 'react';
import {
  HABITS,
  LEVELS,
  computeSemesterDailySuggestions,
  evaluateReportCompleteness,
  formatMonthYearId,
  formatShortDateId,
  getHabitSourceEntry,
  getSemesterInfo,
  getSemesterKeyFromDate,
  getSemesterOptions,
  getWeekDates,
  resolveSigningTeacherName,
  toDateKey,
} from '../data/habits';
import { AppIcon, LevelBars } from '../components/Icons';
import { SemesterRecapEditor } from '../components/SemesterRecapEditor';
import { ReportPrintDocument } from '../components/SemesterPrintReport';
import { PrintBlockedAlertModal } from '../components/PrintBlockedAlertModal';
import { useUDL } from '../context/UDLContext';

export function ParentReportPage({
  school,
  student,
  teacherName,
  principalName = '',
  classTeachers = [],
  reports,
  semesterReports = {},
  dateKey,
  onSaveSemesterReport,
}) {
  const { settings, speak, t } = useUDL();
  const [period, setPeriod] = useState('weekly'); // 'daily' | 'weekly' | 'monthly' | 'semester'
  const [reportSource, setReportSource] = useState('teacher'); // 'teacher' | 'parent'
  const [selectedDay, setSelectedDay] = useState(dateKey);
  const [semesterKey, setSemesterKey] = useState(() => getSemesterKeyFromDate(dateKey));
  const [showSemesterEditor, setShowSemesterEditor] = useState(false);
  const [showPrintBlocked, setShowPrintBlocked] = useState(false);

  const studentReports = reports[student.id] || {};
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
  const semesterInfo = useMemo(() => getSemesterInfo(semesterKey), [semesterKey]);
  const parentDailySuggestions = useMemo(
    () => computeSemesterDailySuggestions(studentReports, semesterKey, 'parent'),
    [studentReports, semesterKey]
  );
  const todayKey = toDateKey(new Date());
  const weekDays = useMemo(() => getWeekDates(dateKey), [dateKey]);
  const monthKey = useMemo(() => String(selectedDay || dateKey).slice(0, 7), [selectedDay, dateKey]);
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
        fallbackName: teacherName,
      }),
    [period, student, studentReports, semesterEntry, selectedDay, weekDays, monthKey, classTeachers, teacherName]
  );

  const weekRangeLabel = `${weekDays[0].dayNum}–${weekDays[6].dayNum} · ${student.name}`;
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

  const dailyEntry = studentReports[selectedDay] || { habits: {}, teacherNote: '', teacherNoteBy: '' };

  // Untuk tab Harian: ikuti tanggal yang sedang dipilih (selectedDay).
  // Untuk tab Pekanan & Bulanan: ambil catatan terbaru dari guru.
  const activeNoteText =
    period === 'daily'
      ? (dailyEntry.teacherNote || '').trim()
      : (latestNoteEntry.note || '').trim();
  const activeNoteAuthor =
    period === 'daily'
      ? activeNoteText && dailyEntry.teacherNoteBy
        ? dailyEntry.teacherNoteBy
        : teacherName
      : activeNoteText && latestNoteEntry.by
      ? latestNoteEntry.by
      : teacherName;
  const activeNoteDisplay =
    activeNoteText ||
    (period === 'daily'
      ? 'Belum ada catatan dari guru untuk tanggal ini.'
      : 'Belum ada catatan dari guru untuk saat ini.');

  const semTeacherNoteText = (semesterEntry.teacherNote || '').trim();
  const semTeacherNoteAuthor =
    semTeacherNoteText && semesterEntry.teacherNoteBy
      ? semesterEntry.teacherNoteBy
      : teacherName;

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

  const handleTryPrint = () => {
    if (!completeness.canPrint) {
      setShowPrintBlocked(true);
      if (settings.autoRead) speak(completeness.message);
      return;
    }
    window.print();
  };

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

        <div
          className="card-surface no-print"
          style={{
            padding: 5,
            borderRadius: 18,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 5,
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
        <div
          className="no-print"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}
        >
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }} />
              <div
                style={{
                  display: 'flex',
                  gap: 4,
                  width: 164,
                  flex: 'none',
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
                      width: 20,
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
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      background: h.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: 'none',
                    }}
                  >
                    <AppIcon name={h.icon} size={20} color={h.fg} />
                  </div>
                  <div style={{ fontSize: '0.8125rem', fontWeight: 800, lineHeight: 1.2 }}>
                    {settings.language === 'su' ? h.nameSu : h.name}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, width: 164, flex: 'none' }}>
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

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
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
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {pEntry?.photo && (
                        <img
                          src={pEntry.photo}
                          alt={`Foto Rumah ${h.name}`}
                          style={{ maxHeight: 140, borderRadius: 12, objectFit: 'cover' }}
                        />
                      )}
                      {tEntry?.photo && (
                        <img
                          src={tEntry.photo}
                          alt={`Foto Sekolah ${h.name}`}
                          style={{ maxHeight: 140, borderRadius: 12, objectFit: 'cover' }}
                        />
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
              {parentDailySuggestions.totalDaysWithData > 0 && (
                <> Tersedia juga saran otomatis dari <strong>{parentDailySuggestions.totalDaysWithData} hari</strong> catatan rumah.</>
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
                  <AppIcon name="home" size={18} />
                  <span>
                    {semParentFilled > 0 ? 'Ubah Rekap Rumah' : 'Isi Rekap Rumah'} ({semParentFilled}/7)
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleTryPrint}
                className="btn-secondary"
                style={{ flex: 1, minHeight: 48, fontSize: '0.875rem' }}
              >
                <AppIcon name="download" size={18} />
                <span>Cetak PDF</span>
              </button>
            </div>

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

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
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
              {semesterEntry.parentNote || 'Belum diisi. Ketuk tombol "Isi Rekap Rumah" di atas untuk menulis refleksi semester.'}
            </div>
          </div>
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

      {/* Modal Editor Rekap Rumah Semester */}
      {showSemesterEditor && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Isi Rekap Rumah Semester"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSemesterEditor(false);
          }}
        >
          <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                  Rekap Rumah · {semesterInfo.shortLabel}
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
              source="parent"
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
          onClose={() => setShowPrintBlocked(false)}
          actionLabel={
            period === 'semester' && completeness.missingParent.length > 0 && onSaveSemesterReport
              ? 'Isi Rekap Rumah Sekarang'
              : ''
          }
          onAction={
            period === 'semester' && completeness.missingParent.length > 0 && onSaveSemesterReport
              ? () => {
                  setShowPrintBlocked(false);
                  setShowSemesterEditor(true);
                }
              : null
          }
        />
      )}
    </div>
  );
}
