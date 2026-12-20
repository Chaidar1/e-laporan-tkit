import React, { useState } from 'react';
import logoImg from '../assets/logo.png';
import { HABITS } from '../data/habits';
import { AppIcon } from '../components/Icons';
import { PWAInstallCard } from '../components/PWAInstallCard';
import { useUDL } from '../context/UDLContext';

export function LoginPage({ onLogin, onOpenUDL }) {
  const { settings, speak, t } = useUDL();
  const isLight = settings.theme === 'light';
  const [role, setRole] = useState('parent'); // 'parent' | 'teacher'
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!phone.trim() || !pin.trim()) {
      const msg = 'Mohon isi Nomor HP dan PIN 6 angka terlebih dahulu.';
      setError(msg);
      speak(msg);
      return;
    }
    setLoading(true);
    try {
      await onLogin({ role, phone, pin });
    } catch (err) {
      const msg = err.message || 'Gagal masuk. Periksa kembali Nomor HP dan PIN.';
      setError(msg);
      speak(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scroll-content" style={{ gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" onClick={onOpenUDL} className="btn-pill-outline">
          <span style={{ fontSize: '1.125rem', fontWeight: 800 }}>Aa</span>
          <span>{t.displayAndSound}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            speak(
              'Selamat datang di E-Laporan 7 Kebiasaan Anak Indonesia Hebat, TK IT Ar-Rahman Al-Ikhlas Sindangkerta. Pilih masuk sebagai Wali Murid atau Guru, lalu masukkan nomor HP dan PIN 6 angka.'
            )
          }
          aria-label={t.readThisScreen}
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      <div
        className="hero-pastel-card"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', padding: '18px 16px' }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            background: '#FFFFFF',
            border: '4px solid rgba(255,255,255,0.9)',
            boxShadow: '0 8px 22px rgba(13, 148, 136, 0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 6,
          }}
        >
          <img
            src={logoImg}
            alt="Logo TK IT Ar-Rahman Al-Ikhlas Sindangkerta"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        </div>
        <h1 style={{ margin: '4px 0 0', fontSize: '1.45rem', lineHeight: 1.22, fontWeight: 800, color: 'var(--primary-deep)', whiteSpace: 'pre-line' }}>
          {t.appTitle}
        </h1>
        <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--text-main)' }}>
          {t.schoolName}
        </div>
        <div
          style={{
            padding: '4px 14px',
            borderRadius: 999,
            background: 'var(--bg-amber)',
            color: 'var(--text-amber)',
            fontSize: '0.8125rem',
            fontWeight: 800,
            boxShadow: '0 2px 6px rgba(180, 83, 9, 0.12)',
          }}
        >
          NPSN 70062732
        </div>

        {/* Pita 7 Ikon Kebiasaan Ceria */}
        <div className="rainbow-dots-row paud-decor" style={{ marginTop: 4 }} aria-hidden="true">
          {HABITS.map((h) => (
            <span
              key={h.id}
              title={h.name}
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: h.bg,
                border: '2px solid #FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 3px 8px rgba(0,0,0,0.09)',
              }}
            >
              <AppIcon name={h.icon} size={22} color={h.fg} />
            </span>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="card-surface"
        style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--primary-deep)' }}>{t.loginAs}</div>
          <div className="responsive-grid-2">
            <button
              type="button"
              aria-pressed={role === 'parent'}
              onClick={() => {
                setRole('parent');
                setError('');
              }}
              style={{
                flex: 1,
                minHeight: 110,
                borderRadius: 20,
                border:
                  role === 'parent'
                    ? `3px solid ${isLight ? '#EA580C' : 'var(--primary)'}`
                    : '2px solid var(--border-card)',
                background:
                  role === 'parent'
                    ? isLight
                      ? 'linear-gradient(135deg, #FFF7E0 0%, #FFE8D6 100%)'
                      : 'var(--bg-mint)'
                    : 'var(--bg-card)',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                textAlign: 'left',
                color: 'var(--text-main)',
                cursor: 'pointer',
                boxShadow: role === 'parent' ? '0 6px 16px rgba(234, 88, 12, 0.14)' : 'var(--shadow-card)',
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="paud-icon-badge"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    background: isLight ? '#FFE7B0' : 'var(--bg-amber)',
                  }}
                >
                  <AppIcon name="people" size={24} color={isLight ? '#9A3412' : 'var(--text-amber)'} />
                </span>
                {role === 'parent' && (
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      background: isLight ? '#EA580C' : 'var(--primary)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AppIcon name="check" size={16} strokeWidth={3} />
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: '1.0625rem', fontWeight: 800 }}>{t.parentRole}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t.parentRoleSub}</div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={role === 'teacher'}
              onClick={() => {
                setRole('teacher');
                setError('');
              }}
              style={{
                flex: 1,
                minHeight: 110,
                borderRadius: 20,
                border: role === 'teacher' ? '3px solid var(--primary)' : '2px solid var(--border-card)',
                background:
                  role === 'teacher'
                    ? isLight
                      ? 'linear-gradient(135deg, #E2F8F3 0%, #DFF0FF 100%)'
                      : 'var(--bg-mint)'
                    : 'var(--bg-card)',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                textAlign: 'left',
                color: 'var(--text-main)',
                cursor: 'pointer',
                boxShadow: role === 'teacher' ? '0 6px 16px rgba(13, 148, 136, 0.16)' : 'var(--shadow-card)',
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="paud-icon-badge"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    background: isLight ? '#CFE2FF' : 'var(--bg-sky)',
                  }}
                >
                  <AppIcon name="gradCap" size={24} color={isLight ? '#124A9C' : 'var(--text-sky)'} />
                </span>
                {role === 'teacher' && (
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      background: 'var(--primary)',
                      color: 'var(--primary-text)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AppIcon name="check" size={16} strokeWidth={3} />
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: '1.0625rem', fontWeight: 800 }}>{t.teacherRole}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t.teacherRoleSub}</div>
              </div>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="hp" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
            {t.phoneLabel}
          </label>
          <input
            id="hp"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="08xx xxxx xxxx"
            style={{
              height: 52,
              border: '2px solid var(--border-input)',
              borderRadius: 14,
              padding: '0 14px',
              fontSize: '1.0625rem',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="pin" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
            {t.pinLabel}
          </label>
          <div
            style={{
              height: 52,
              border: '2px solid var(--border-input)',
              borderRadius: 14,
              background: 'var(--bg-card)',
              display: 'flex',
              alignItems: 'center',
              padding: '0 4px 0 14px',
              gap: 8,
            }}
          >
            <input
              id="pin"
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              style={{
                flex: 1,
                minWidth: 0,
                border: 0,
                outline: 0,
                fontSize: '1.0625rem',
                background: 'transparent',
                color: 'var(--text-main)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              style={{
                minHeight: 44,
                padding: '0 12px',
                border: 0,
                background: 'transparent',
                color: 'var(--primary-link)',
                fontSize: '0.875rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {showPin ? t.hidePin : t.showPin}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: '#FEE2E2',
              border: '2px solid #DC2626',
              color: '#991B1B',
              fontSize: '0.875rem',
              fontWeight: 700,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Memeriksa...' : t.loginBtn}
          </button>
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            style={{
              minHeight: 44,
              border: 0,
              background: 'transparent',
              color: 'var(--primary-link)',
              fontSize: '0.9375rem',
              fontWeight: 700,
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            {t.forgotPin}
          </button>
        </div>

        {showHelp && (
          <div
            role="status"
            className="card-surface"
            style={{
              padding: 12,
              fontSize: '0.875rem',
              color: 'var(--text-muted)',
              lineHeight: 1.45,
            }}
          >
            Silakan hubungi <strong>Admin Sekolah TK IT Ar-Rahman Al-Ikhlas</strong> atau Wali Kelas Anda untuk melakukan reset PIN akun.
          </div>
        )}
      </form>

      <PWAInstallCard variant="login" />
    </div>
  );
}
