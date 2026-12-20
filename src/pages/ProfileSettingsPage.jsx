import React, { useState } from 'react';
import logoImg from '../assets/logo.png';
import { AppIcon } from '../components/Icons';
import { PWAInstallCard } from '../components/PWAInstallCard';
import { useUDL } from '../context/UDLContext';

export function ProfileSettingsPage({
  user,
  school,
  student,
  onUpdateReminder,
  onChangePin,
  onOpenUDL,
  onOpenGuide,
  onLogout,
}) {
  const { settings, speak } = useUDL();
  const [remEnabled, setRemEnabled] = useState(student?.reminderEnabled ?? true);
  const [remTime, setRemTime] = useState(student?.reminderTime || '19:30');
  const [savedNotice, setSavedNotice] = useState(false);

  const [pinOpen, setPinOpen] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(false);
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');

  const handleSaveReminder = async (nextEnabled, nextTime) => {
    setRemEnabled(nextEnabled);
    setRemTime(nextTime);
    if (student && onUpdateReminder) {
      await onUpdateReminder(student.id, { reminderEnabled: nextEnabled, reminderTime: nextTime });
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const resetPinForm = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinError('');
  };

  const handleSubmitPin = async (e) => {
    e.preventDefault();
    if (!onChangePin || pinSaving) return;
    setPinError('');
    setPinSuccess('');

    if (!/^\d{6}$/.test(currentPin)) {
      setPinError('PIN lama harus terdiri dari 6 angka.');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setPinError('PIN baru harus terdiri dari 6 angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Konfirmasi PIN baru tidak sama dengan PIN baru.');
      return;
    }
    if (newPin === currentPin) {
      setPinError('PIN baru harus berbeda dari PIN lama.');
      return;
    }

    setPinSaving(true);
    try {
      await onChangePin({ currentPin, newPin });
      resetPinForm();
      setPinSuccess('PIN berhasil diperbarui! Gunakan PIN baru untuk masuk berikutnya.');
      setPinOpen(false);
    } catch (err) {
      setPinError(err?.message || 'Gagal memperbarui PIN.');
    } finally {
      setPinSaving(false);
    }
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

      <div className="hero-pastel-card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: 22,
            background: '#FFFFFF',
            border: '3px solid rgba(255,255,255,0.9)',
            boxShadow: '0 6px 16px rgba(13, 148, 136, 0.16)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 5,
            flex: 'none',
          }}
        >
          <img src={logoImg} alt="Logo TK IT Ar-Rahman Al-Ikhlas" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>{user.name}</div>
          <div style={{ marginTop: 3 }}>
            <span
              style={{
                display: 'inline-block',
                padding: '2px 10px',
                borderRadius: 999,
                fontSize: '0.75rem',
                fontWeight: 800,
                background:
                  user.role === 'principal'
                    ? 'var(--bg-amber)'
                    : user.role === 'admin'
                    ? 'var(--bg-lavender)'
                    : user.role === 'teacher'
                    ? 'var(--bg-sky)'
                    : 'var(--bg-peach)',
                color:
                  user.role === 'principal'
                    ? 'var(--text-amber)'
                    : user.role === 'admin'
                    ? 'var(--text-lavender)'
                    : user.role === 'teacher'
                    ? 'var(--text-sky)'
                    : 'var(--text-peach)',
              }}
            >
              {user.role === 'admin'
                ? 'Administrator Sekolah'
                : user.role === 'principal'
                ? 'Kepala Sekolah'
                : user.role === 'teacher'
                ? `Wali Kelas ${user.classGroup}`
                : `Wali dari ${student?.name}`}
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: 4 }}>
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
            minHeight: 70,
            border: 0,
            borderBottom: '2px solid var(--border-divider)',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            textAlign: 'left',
            cursor: 'pointer',
            color: 'var(--text-main)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <span
              className="paud-icon-badge"
              style={{ background: 'var(--bg-lavender)', color: 'var(--text-lavender)', fontWeight: 900, fontSize: '1rem' }}
            >
              Aa
            </span>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800 }}>Tampilan & Aksesibilitas (UDL)</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                Huruf {settings.fontScale}% · Tema {settings.theme === 'light' ? 'Terang' : settings.theme === 'dark' ? 'Gelap' : 'Kontras Tinggi'} · {settings.language === 'su' ? 'Basa Sunda' : 'Indonesia'}
              </div>
            </div>
          </div>
          <AppIcon name="chevronRight" size={22} color="var(--text-muted)" />
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          style={{
            padding: '14px 16px',
            minHeight: 70,
            border: 0,
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            textAlign: 'left',
            cursor: 'pointer',
            color: 'var(--text-main)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <span
              className="paud-icon-badge"
              style={{ background: 'var(--bg-amber)', color: 'var(--text-amber)' }}
            >
              <AppIcon name="bookOpen" size={22} />
            </span>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800 }}>Prinsip UDL & 7 Kebiasaan Anak Indonesia Hebat</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                Panduan makna ikon, warna, dan skala BB–BSB
              </div>
            </div>
          </div>
          <AppIcon name="chevronRight" size={22} color="var(--text-muted)" />
        </button>
      </div>

      {onChangePin && (
        <div className="card-surface" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <button
            type="button"
            aria-expanded={pinOpen}
            onClick={() => {
              setPinOpen((v) => !v);
              setPinError('');
              if (!pinOpen) setPinSuccess('');
            }}
            style={{
              padding: '14px 16px',
              minHeight: 70,
              border: 0,
              borderBottom: pinOpen ? '2px solid var(--border-divider)' : 0,
              background: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              textAlign: 'left',
              cursor: 'pointer',
              color: 'var(--text-main)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <span
                className="paud-icon-badge"
                style={{
                  background: 'var(--bg-mint)',
                  color: 'var(--primary-deep)',
                  fontWeight: 900,
                  fontSize: '0.85rem',
                }}
              >
                PIN
              </span>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800 }}>Ubah PIN Masuk (6 Angka)</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                  {user.role === 'admin'
                    ? 'Ganti PIN akun Anda sendiri (untuk reset PIN peran lain, gunakan tab Kelola Akun)'
                    : 'Ganti PIN akun Anda sendiri. Jika lupa PIN lama, hubungi Admin sekolah.'}
                </div>
              </div>
            </div>
            <AppIcon
              name="chevronRight"
              size={22}
              color="var(--text-muted)"
            />
          </button>

          {pinSuccess && !pinOpen && (
            <div
              role="status"
              style={{
                margin: '0 14px 14px',
                padding: '10px 12px',
                borderRadius: 12,
                background: '#ECFDF5',
                border: '1.5px solid #059669',
                color: '#065F46',
                fontSize: '0.84rem',
                fontWeight: 700,
              }}
            >
              {pinSuccess}
            </div>
          )}

          {pinOpen && (
            <form
              onSubmit={handleSubmitPin}
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor="pin-current" style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                  PIN Lama (6 angka)
                </label>
                <input
                  id="pin-current"
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  maxLength={6}
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Masukkan 6 angka PIN saat ini"
                  style={{
                    height: 46,
                    borderRadius: 12,
                    border: '2px solid var(--border-input)',
                    padding: '0 12px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    letterSpacing: '0.18em',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor="pin-new" style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                  PIN Baru (6 angka)
                </label>
                <input
                  id="pin-new"
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={6}
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Masukkan 6 angka PIN baru"
                  style={{
                    height: 46,
                    borderRadius: 12,
                    border: '2px solid var(--border-input)',
                    padding: '0 12px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    letterSpacing: '0.18em',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label htmlFor="pin-confirm" style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                  Ulangi PIN Baru (6 angka)
                </label>
                <input
                  id="pin-confirm"
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={6}
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Ketik ulang 6 angka PIN baru"
                  style={{
                    height: 46,
                    borderRadius: 12,
                    border: '2px solid var(--border-input)',
                    padding: '0 12px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    letterSpacing: '0.18em',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                  }}
                />
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 40,
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={showPinDigits}
                  onChange={(e) => setShowPinDigits(e.target.checked)}
                  style={{ width: 20, height: 20 }}
                />
                <span>Tampilkan angka PIN</span>
              </label>

              {pinError && (
                <div
                  role="alert"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: '#FEE2E2',
                    border: '1.5px solid #DC2626',
                    color: '#991B1B',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                  }}
                >
                  {pinError}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 2 }}>
                <button
                  type="button"
                  onClick={() => {
                    resetPinForm();
                    setPinOpen(false);
                  }}
                  className="btn-secondary"
                  style={{ flex: 1, minHeight: 48 }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pinSaving}
                  className="btn-primary"
                  style={{ flex: 1.4, minHeight: 48 }}
                >
                  {pinSaving ? 'Menyimpan...' : 'Simpan PIN Baru'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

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

      <PWAInstallCard variant="settings" />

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
