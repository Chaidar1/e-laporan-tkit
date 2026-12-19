import React, { useState } from 'react';
import logoImg from '../assets/logo.png';
import { AppIcon } from '../components/Icons';
import { useUDL } from '../context/UDLContext';

export function AdminLoginPage({ onLogin, onOpenUDL }) {
  const { speak, t } = useUDL();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!phone.trim() || !pin.trim()) {
      const msg = 'Mohon isi Nomor HP dan PIN Admin terlebih dahulu.';
      setError(msg);
      speak(msg);
      return;
    }
    setLoading(true);
    try {
      await onLogin({ role: 'admin', phone, pin });
    } catch (err) {
      const msg = err.message || 'Gagal masuk sebagai Admin.';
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
              'Portal Masuk Admin Sekolah TK IT Ar-Rahman Al-Ikhlas Sindangkerta. Masukkan nomor HP dan PIN 6 angka admin.'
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
        <div
          style={{
            marginTop: 4,
            padding: '4px 12px',
            borderRadius: 14,
            background: 'var(--bg-amber)',
            color: 'var(--text-amber)',
            fontSize: '0.8125rem',
            fontWeight: 800,
          }}
        >
          PORTAL ADMIN SEKOLAH · NPSN 70062732
        </div>
        <h1 style={{ margin: '6px 0 0', fontSize: '1.5rem', lineHeight: 1.25, fontWeight: 800, color: 'var(--primary-deep)' }}>
          Masuk Administrator
        </h1>
        <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          {t.schoolName}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="admin-hp" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
            Nomor HP Admin
          </label>
          <input
            id="admin-hp"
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
          <label htmlFor="admin-pin" style={{ fontSize: '0.9375rem', fontWeight: 800 }}>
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
              id="admin-pin"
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

        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Memeriksa...' : 'Masuk sebagai Admin'}
        </button>
      </form>
    </div>
  );
}
