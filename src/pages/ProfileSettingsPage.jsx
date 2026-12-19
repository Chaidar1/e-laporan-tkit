import React, { useState } from 'react';
import logoImg from '../assets/logo.png';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function ProfileSettingsPage({
  user,
  school,
  student,
  onUpdateReminder,
  onOpenUDL,
  onOpenGuide,
  onLogout,
}) {
  const { settings, speak } = useUDL();
  const [remEnabled, setRemEnabled] = useState(student?.reminderEnabled ?? true);
  const [remTime, setRemTime] = useState(student?.reminderTime || '19:30');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveReminder = async (nextEnabled, nextTime) => {
    setRemEnabled(nextEnabled);
    setRemTime(nextTime);
    if (student && onUpdateReminder) {
      await onUpdateReminder(student.id, { reminderEnabled: nextEnabled, reminderTime: nextTime });
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="scroll-content" style={{ gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
          {user.role === 'admin'
            ? 'Pengaturan Admin'
            : user.role === 'principal'
            ? 'Pengaturan Kepala Sekolah'
            : user.role === 'teacher'
            ? 'Pengaturan Guru'
            : 'Profil & Aksesibilitas'}
        </h1>
        <button
          type="button"
          onClick={() =>
            speak(
              `${user.role === 'teacher' ? 'Pengaturan Guru' : 'Profil'} ${user.name}, ${school.name}.`
            )
          }
          aria-label="Bacakan halaman profil"
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      <div className="card-surface" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
        <img src={logoImg} alt="Logo TK IT Ar-Rahman Al-Ikhlas" style={{ width: 60, height: 60, objectFit: 'contain' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>{user.name}</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            {user.role === 'admin'
              ? 'Administrator Sekolah'
              : user.role === 'principal'
              ? 'Kepala Sekolah'
              : user.role === 'teacher'
              ? `Wali Kelas ${user.classGroup}`
              : `Wali dari ${student?.name}`}
          </div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            {school.name} · NPSN {school.npsn}
          </div>
        </div>
      </div>

      <div className="card-surface" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <button
          type="button"
          onClick={onOpenUDL}
          style={{
            padding: '14px 16px',
            minHeight: 64,
            border: 0,
            borderBottom: '2px solid var(--border-divider)',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'left',
            cursor: 'pointer',
            color: 'var(--text-main)',
          }}
        >
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800 }}>Tampilan & Aksesibilitas (UDL)</div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Huruf {settings.fontScale}% · Tema {settings.theme === 'light' ? 'Terang' : settings.theme === 'dark' ? 'Gelap' : 'Kontras Tinggi'} · {settings.language === 'su' ? 'Basa Sunda' : 'Indonesia'}
            </div>
          </div>
          <AppIcon name="chevronRight" size={24} color="var(--text-muted)" />
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          style={{
            padding: '14px 16px',
            minHeight: 64,
            border: 0,
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'left',
            cursor: 'pointer',
            color: 'var(--text-main)',
          }}
        >
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800 }}>Prinsip UDL & 7 Kebiasaan Anak Indonesia Hebat</div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Panduan makna ikon, warna, dan skala BB–BSB
            </div>
          </div>
          <AppIcon name="chevronRight" size={24} color="var(--text-muted)" />
        </button>
      </div>

      {student && (
        <div className="card-surface" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800 }}>Pengingat Lembut Harian</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                Pilih jam pengingat ramah keluarga sendiri
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={remEnabled}
              aria-label="Aktifkan pengingat lembut"
              onClick={() => handleSaveReminder(!remEnabled, remTime)}
              className="udl-switch"
              style={{ color: remEnabled ? 'var(--primary-deep)' : 'var(--text-muted)' }}
            >
              <span>{remEnabled ? 'Aktif' : 'Mati'}</span>
              <span className="udl-switch-track" style={{ background: remEnabled ? 'var(--primary)' : '#6B7280' }}>
                <span className="udl-switch-thumb" style={{ left: remEnabled ? 25 : 3 }} />
              </span>
            </button>
          </div>

          {remEnabled && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label htmlFor="rem-time" style={{ fontSize: '0.875rem', fontWeight: 700 }}>
                Jam pengingat:
              </label>
              <input
                id="rem-time"
                type="time"
                value={remTime}
                onChange={(e) => handleSaveReminder(remEnabled, e.target.value)}
                style={{
                  height: 44,
                  borderRadius: 12,
                  border: '2px solid var(--border-input)',
                  padding: '0 12px',
                  fontSize: '0.9375rem',
                  fontWeight: 800,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                }}
              />
              {savedNotice && (
                <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary)' }}>
                  Tersimpan!
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onLogout}
        style={{
          minHeight: 52,
          borderRadius: 16,
          border: '2px solid #DC2626',
          background: 'var(--bg-card)',
          color: '#DC2626',
          fontSize: '1rem',
          fontWeight: 800,
          cursor: 'pointer',
          marginTop: 'auto',
        }}
      >
        Keluar dari Akun
      </button>
    </div>
  );
}
