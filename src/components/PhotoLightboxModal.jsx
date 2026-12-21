import React, { useEffect } from 'react';

export function PhotoLightboxModal({ photo, onClose }) {
  useEffect(() => {
    if (!photo) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photo, onClose]);

  if (!photo?.src) return null;

  return (
    <div
      className="modal-backdrop no-print"
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption || photo.badge || 'Pratinjau foto dokumentasi'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        zIndex: 120,
        background: 'rgba(15, 23, 42, 0.84)',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '90vh',
          background: 'var(--bg-card)',
          borderRadius: 22,
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.4)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
            {photo.badge && (
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: photo.badgeTone === 'parent' ? 'var(--bg-amber)' : 'var(--bg-mint)',
                  color: photo.badgeTone === 'parent' ? 'var(--text-amber)' : 'var(--primary-deep)',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                }}
              >
                {photo.badge}
              </span>
            )}
            {photo.title && (
              <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)' }}>
                {photo.title}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau foto"
            title="Tutup"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              border: '2px solid var(--border-input)',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
              fontSize: '1.125rem',
              fontWeight: 900,
              cursor: 'pointer',
              flex: 'none',
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0F172A',
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <img
            src={photo.src}
            alt={photo.caption || photo.title || 'Foto dokumentasi'}
            style={{
              maxWidth: '100%',
              maxHeight: '68vh',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>

        {photo.caption && (
          <div
            style={{
              fontSize: '0.9rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              textAlign: 'center',
              lineHeight: 1.4,
            }}
          >
            {photo.caption}
          </div>
        )}
      </div>
    </div>
  );
}
