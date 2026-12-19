import React, { useMemo, useState } from 'react';
import logoImg from '../assets/logo.png';
import {
  HABITS,
  LEVELS,
  formatShortDateId,
  getHabitSourceEntry,
  getWeekDates,
  toDateKey,
} from '../data/habits';
import { AppIcon, LevelBars } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function ParentReportPage({ student, teacherName, reports, dateKey }) {
  const { settings, speak, t } = useUDL();
  const [period, setPeriod] = useState('weekly'); // 'daily' | 'weekly' | 'monthly'
  const [reportSource, setReportSource] = useState('teacher'); // 'teacher' | 'parent'
  const [selectedDay, setSelectedDay] = useState(dateKey);

  const studentReports = reports[student.id] || {};
  const todayKey = toDateKey(new Date());
  const weekDays = useMemo(() => getWeekDates(dateKey), [dateKey]);

  const weekRangeLabel = `${weekDays[0].dayNum}–${weekDays[6].dayNum} · ${student.name}`;
  const latestNoteFromData = Object.keys(studentReports)
    .sort()
    .reverse()
    .map((dk) => studentReports[dk]?.teacherNote)
    .find((note) => typeof note === 'string' && note.trim());
  const latestNote =
    studentReports[dateKey]?.teacherNote || latestNoteFromData || 'Belum ada catatan dari guru untuk saat ini.';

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

  // Monthly / 30-day aggregation per selected source
  const monthlyStats = useMemo(() => {
    const entries = Object.entries(studentReports);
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
  }, [studentReports, reportSource]);

  const dailyEntry = studentReports[selectedDay] || { habits: {}, teacherNote: '' };

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      {/* Print-only school header */}
      <div className="print-only" style={{ borderBottom: '2px solid #0F766E', paddingBottom: 12, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src={logoImg} alt="Logo Sekolah" style={{ width: 56, height: 56 }} />
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>TK IT Ar-Rahman Al-Ikhlas Sindangkerta</div>
            <div style={{ fontSize: 13 }}>NPSN 70062732 · E-Laporan 7 Kebiasaan Anak Indonesia Hebat</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Nama Anak: {student.name} ({student.classGroup}) · Wali Murid: {student.parentName}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {period === 'daily' ? 'Laporan Harian' : period === 'monthly' ? 'Laporan Bulanan' : t.weeklyReportTitle}
          </h1>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{weekRangeLabel}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }} className="no-print">
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Unduh laporan sebagai PDF"
            style={{
              width: 48,
              height: 48,
              flex: 'none',
              borderRadius: 24,
              border: '2px solid var(--primary)',
              background: 'var(--bg-card)',
              color: 'var(--primary-deep)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <AppIcon name="download" size={24} />
          </button>
          <button
            type="button"
            onClick={() => speak(`Laporan ${student.name}. ${latestNote}`)}
            aria-label="Bacakan laporan"
            className="btn-tts"
          >
            <AppIcon name="speaker" size={22} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6 }} className="no-print">
        {[
          { id: 'daily', label: t.daily },
          { id: 'weekly', label: t.weekly },
          { id: 'monthly', label: t.monthly },
        ].map((tab) => {
          const active = period === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setPeriod(tab.id)}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                background: active ? 'var(--primary)' : 'var(--bg-card)',
                color: active ? 'var(--primary-text)' : 'var(--text-main)',
                fontSize: '0.9375rem',
                fontWeight: active ? 800 : 700,
                cursor: 'pointer',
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
            Ringkasan progresi kebiasaan ({reportSource === 'teacher' ? 'Dari Sekolah' : 'Catatan Rumah'}) — tanpa peringkat, apresiatif.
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
                  {bsbCount} dari {count || 1} hari konsisten
                </span>
              </div>
              <div style={{ height: 10, borderRadius: 5, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: h.fg, borderRadius: 5 }} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card-surface" style={{ borderRadius: 16, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>Catatan {teacherName}</div>
          <button
            type="button"
            onClick={() => speak(`Catatan ${teacherName}: ${latestNote}`)}
            className="btn-pill-outline no-print"
            style={{ background: 'var(--bg-mint)', color: 'var(--primary-deep)' }}
          >
            <AppIcon name="speakerShort" size={20} />
            {t.listen}
          </button>
        </div>
        <div style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>{latestNote}</div>
      </div>
    </div>
  );
}
