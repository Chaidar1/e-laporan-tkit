import React, { useState } from 'react';
import { AppIcon } from './Icons';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallCard({ variant = 'settings' }) {
  const { isInstalled, canPromptInstall, isIOS, triggerInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Di halaman Login, sembunyikan jika sudah dibuka sebagai aplikasi terpasang
  if (variant === 'login' && isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    setStatusMsg('');
    if (canPromptInstall) {
      const res = await triggerInstall();
      if (res?.outcome === 'accepted') {
        setStatusMsg('Aplikasi sedang dipasang ke layar utama perangkat Anda.');
        setShowGuide(false);
      }
      return;
    }
    setShowGuide((v) => !v);
  };

  return (
    <div
      className="card-surface"
      style={{
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          className="paud-icon-badge"
          style={{
            background: isInstalled ? '#D1FAE5' : 'var(--bg-sky)',
            color: isInstalled ? '#065F46' : 'var(--text-sky)',
          }}
        >
          <AppIcon name={isInstalled ? 'check' : 'download'} size={22} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
            {isInstalled ? 'Aplikasi Sudah Terpasang' : 'Pasang Aplikasi ke Layar Utama HP'}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
            {isInstalled
              ? 'E-Laporan TK IT sudah terbuka dalam mode aplikasi layar penuh.'
              : 'Buka lebih cepat dari layar utama HP seperti aplikasi biasa, tanpa perlu download APK.'}
          </div>
        </div>
      </div>

      {!isInstalled && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={canPromptInstall ? 'btn-primary' : 'btn-secondary'}
          style={{ minHeight: 46, fontSize: '0.9rem' }}
        >
          <AppIcon name="download" size={18} />
          <span>
            {canPromptInstall
              ? 'Pasang ke Layar Utama'
              : isIOS
              ? showGuide
                ? 'Tutup Panduan iPhone / iPad'
                : 'Cara Pasang di iPhone / iPad'
              : showGuide
              ? 'Tutup Panduan Pemasangan'
              : 'Cara Pasang ke Layar Utama'}
          </span>
        </button>
      )}

      {statusMsg && (
        <div
          role="status"
          style={{
            padding: '8px 12px',
            borderRadius: 12,
            background: '#ECFDF5',
            color: '#065F46',
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          {statusMsg}
        </div>
      )}

      {!isInstalled && showGuide && (
        <div
          role="status"
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--bg-subtle)',
            fontSize: '0.82rem',
            lineHeight: 1.5,
            color: 'var(--text-main)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {isIOS ? (
            <>
              <div style={{ fontWeight: 800, color: 'var(--primary-deep)' }}>
                Langkah pasang di iPhone / iPad (Safari):
              </div>
              <div>1. Ketuk tombol <strong>Bagikan (Share ⬆️)</strong> di bagian bawah browser Safari.</div>
              <div>2. Gulir ke bawah lalu pilih <strong>&ldquo;Tambahkan ke Layar Utama&rdquo;</strong> → ketuk <strong>Tambah</strong>.</div>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 800, color: 'var(--primary-deep)' }}>
                Langkah pasang di HP Android / Laptop (Chrome / Edge):
              </div>
              <div>1. Ketuk menu titik tiga <strong>(⋮)</strong> di pojok kanan atas browser.</div>
              <div>2. Pilih <strong>&ldquo;Tambahkan ke layar utama&rdquo;</strong> atau <strong>&ldquo;Install app&rdquo;</strong>, lalu ketuk <strong>Pasang</strong>.</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
