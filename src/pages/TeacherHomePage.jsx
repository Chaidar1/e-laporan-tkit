import React, { useMemo, useState } from 'react';
import { HABITS, formatShortDateId, getHabitSourceEntry } from '../data/habits';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function TeacherHomePage({ user, students, reports, dateKey, onChangeDate, onSelectStudentForInput }) {
  const { settings, speak, t } = useUDL();
  const [filter, setFilter] = useState('all'); // 'all' | 'incomplete' | 'attention'

  const studentSummaries = useMemo(() => {
    return students.map((s) => {
      const dayData = reports[s.id]?.[dateKey]?.habits || {};
      const teacherFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(dayData, h.id, 'teacher')?.level || 0) > 0
      ).length;
      const parentFilled = HABITS.filter(
        (h) => (getHabitSourceEntry(dayData, h.id, 'parent')?.level || 0) > 0
      ).length;
      const statusType = teacherFilled === 7 ? 'complete' : teacherFilled > 0 ? 'partial' : 'none';
      return { student: s, teacherFilled, parentFilled, statusType };
    });
  }, [students, reports, dateKey]);

  const totalCount = students.length;
  const completeCount = studentSummaries.filter((x) => x.statusType === 'complete').length;
  const incompleteCount = totalCount - completeCount;
  const attentionCount = studentSummaries.filter((x) => x.student.attention).length;
  const pct = totalCount ? Math.round((completeCount / totalCount) * 100) : 0;

  const filteredList = useMemo(() => {
    if (filter === 'incomplete') return studentSummaries.filter((x) => x.statusType !== 'complete');
    if (filter === 'attention') return studentSummaries.filter((x) => x.student.attention);
    return studentSummaries;
  }, [studentSummaries, filter]);

  const shortDate = formatShortDateId(dateKey);

  const roleSubtitle = user.role === 'principal' ? 'Kepala Sekolah' : `Guru ${user.classGroup}`;

  const readTeacherSummary = () => {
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
        <button type="button" onClick={readTeacherSummary} aria-label="Bacakan ringkasan hari ini" className="btn-tts">
          <AppIcon name="speaker" size={24} />
        </button>
      </div>

      <div
        style={{
          background: settings.theme === 'contrast' ? '#000000' : 'var(--primary)',
          border: settings.theme === 'contrast' ? '2px solid #FFFF00' : '0',
          borderRadius: 20,
          padding: 16,
          color: settings.theme === 'dark' ? '#062825' : '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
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

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: '2.25rem', fontWeight: 800, lineHeight: 1 }}>{completeCount}</span>
          <span style={{ fontSize: '1rem', fontWeight: 700 }}>{t.teacherSummary(completeCount, totalCount)}</span>
        </div>

        <div style={{ height: 12, borderRadius: 6, background: 'rgba(0,0,0,0.25)', overflow: 'hidden' }} aria-hidden="true">
          <div style={{ width: `${pct}%`, height: '100%', background: settings.theme === 'contrast' ? '#FFFF00' : '#FFFFFF', borderRadius: 6 }} />
        </div>

        <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>{t.remainingChildren(incompleteCount)}</div>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        {[
          { id: 'all', label: `${t.filterAll} ${totalCount}` },
          { id: 'incomplete', label: `${t.filterIncomplete} ${incompleteCount}` },
          { id: 'attention', label: `${t.filterAttention} ${attentionCount}` },
        ].map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(pill.id)}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 22,
                border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                background: active ? 'var(--primary)' : 'var(--bg-card)',
                color: active ? 'var(--primary-text)' : 'var(--text-main)',
                fontSize: '0.875rem',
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
        {filteredList.map(({ student: s, teacherFilled, parentFilled, statusType }) => {
          const badge =
            statusType === 'complete'
              ? { label: t.statusComplete, icon: 'check', bg: '#CDEBD6', fg: '#0B4F2F' }
              : statusType === 'partial'
              ? { label: t.statusPartial, icon: 'half', bg: '#FFE7B0', fg: '#6B3A00' }
              : { label: t.statusNone, icon: 'clock', bg: '#E5E7EB', fg: '#1F2937' };

          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectStudentForInput(s.id)}
              className="card-surface"
              style={{
                minHeight: 68,
                width: '100%',
                borderRadius: 18,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                textAlign: 'left',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  background: s.abg,
                  color: s.afg,
                  fontSize: '1rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 'none',
                  overflow: 'hidden',
                }}
              >
                {s.photo ? (
                  <img src={s.photo} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  s.initials
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '1rem', fontWeight: 800, lineHeight: 1.2 }}>{s.name}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Sekolah: {teacherFilled}/7 · Rumah: {parentFilled}/7
                  {s.attention ? ' · Perlu perhatian' : ''}
                </div>
              </div>
              <div
                style={{
                  flex: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 10px',
                  borderRadius: 14,
                  background: badge.bg,
                  color: badge.fg,
                  fontSize: '0.8125rem',
                  fontWeight: 800,
                }}
              >
                <AppIcon name={badge.icon} size={16} strokeWidth={2.5} />
                <span>{badge.label}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
