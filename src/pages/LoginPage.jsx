import React, { useState } from 'react';
import logoImg from '../assets/logo.png';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function LoginPage({ onLogin, onOpenUDL }) {
  const { speak, t } = useUDL();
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

  const fillDemo = (demoRole) => {
    setRole(demoRole);
    setError('');
    if (demoRole === 'parent') {
      setPhone('081234567890');
      setPin('123456');
    } else {
      setPhone('081122334455');
      setPin('654321');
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

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
        <img
          src={logoImg}
          alt="Logo TK IT Ar-Rahman Al-Ikhlas Sindangkerta"
          style={{ width: 88, height: 88, objectFit: 'contain' }}
        />
        <h1 style={{ margin: '6px 0 0', fontSize: '1.5rem', lineHeight: 1.25, fontWeight: 800, color: 'var(--primary-deep)', whiteSpace: 'pre-line' }}>
          {t.appTitle}
        </h1>
        <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          {t.schoolName}
        </div>
        <div
          style={{
            marginTop: 2,
            padding: '4px 12px',
            borderRadius: 14,
            background: 'var(--bg-amber)',
            color: 'var(--text-amber)',
            fontSize: '0.8125rem',
            fontWeight: 800,
          }}
        >
          NPSN 70062732
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.9375rem', fontWeight: 800 }}>{t.loginAs}</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              aria-pressed={role === 'parent'}
              onClick={() => {
                setRole('parent');
                setError('');
              }}
              style={{
                flex: 1,
                minHeight: 104,
                borderRadius: 18,
                border: role === 'parent' ? '3px solid var(--primary)' : '2px solid var(--border-input)',
                background: role === 'parent' ? 'var(--bg-mint)' : 'var(--bg-card)',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                textAlign: 'left',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppIcon name="people" size={30} color={role === 'parent' ? 'var(--primary-deep)' : 'var(--text-muted)'} />
                {role === 'parent' && (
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
                <div style={{ fontSize: '1.125rem', fontWeight: 800 }}>{t.parentRole}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{t.parentRoleSub}</div>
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
                minHeight: 104,
                borderRadius: 18,
                border: role === 'teacher' ? '3px solid var(--primary)' : '2px solid var(--border-input)',
                background: role === 'teacher' ? 'var(--bg-mint)' : 'var(--bg-card)',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                textAlign: 'left',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppIcon name="gradCap" size={30} color={role === 'teacher' ? 'var(--primary-deep)' : 'var(--text-muted)'} />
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
                <div style={{ fontSize: '1.125rem', fontWeight: 800 }}>{t.teacherRole}</div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{t.teacherRoleSub}</div>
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
      </form>

      <div
        className="card-surface hide-in-simple"
        style={{
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          Akun Uji Coba Cepat (TK B):
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => fillDemo('parent')}
            className="btn-pill-outline"
            style={{ flex: 1, fontSize: '0.8125rem' }}
          >
            Isi Wali Murid (Bapak Cecep)
          </button>
          <button
            type="button"
            onClick={() => fillDemo('teacher')}
            className="btn-pill-outline"
            style={{ flex: 1, fontSize: '0.8125rem' }}
          >
            Isi Guru (Bu Rina)
          </button>
        </div>
        {showHelp && (
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.45, marginTop: 4 }}>
            • Wali Murid (Bapak Cecep / Afnan): HP <strong>081234567890</strong> · PIN <strong>123456</strong>
            <br />• Guru (Bu Rina): HP <strong>081122334455</strong> · PIN <strong>654321</strong>
            <br />• Admin Sekolah TK IT Ar-Rahman Al-Ikhlas siap membantu reset PIN melalui Wali Kelas.
          </div>
        )}
      </div>
    </div>
  );
}
