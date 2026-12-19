import React from 'react';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

export function PrintBlockedAlertModal({
  completeness,
  onClose,
  actionLabel = '',
  onAction = null,
}) {
  const { speak } = useUDL();
  if (!completeness) return null;

  const {
    periodTitle,
    parentFilled,
    teacherFilled,
    missingParent,
    missingTeacher,
    message,
  } = completeness;

  return (
    <div
      className="modal-backdrop no-print"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="print-blocked-title"
      aria-describedby="print-blocked-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                background: '#FEE2E2',
                border: '2px solid #DC2626',
                color: '#991B1B',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none',
                fontSize: '1.25rem',
                fontWeight: 900,
              }}
              aria-hidden="true"
            >
              !
            </div>
            <div>
              <h2
                id="print-blocked-title"
                style={{ margin: 0, fontSize: '1.0625rem', fontWeight: 800, color: '#991B1B', lineHeight: 1.25 }}
              >
                Laporan Belum Bisa Diunduh / Dicetak
              </h2>
              <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {periodTitle}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speak(message)}
            aria-label="Bacakan peringatan"
            className="btn-tts"
            style={{ minWidth: 44, minHeight: 44 }}
          >
            <AppIcon name="speakerShort" size={20} />
          </button>
        </div>

        <div
          id="print-blocked-desc"
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: '#FEF2F2',
            border: '1.5px solid #FCA5A5',
            color: '#7F1D1D',
            fontSize: '0.875rem',
            lineHeight: 1.45,
            fontWeight: 600,
          }}
        >
          Laporan tidak dapat diunduh ke PDF atau dicetak sebelum <strong>7 kebiasaan</strong> diisi lengkap baik oleh <strong>Wali Murid (di rumah)</strong> maupun oleh <strong>Guru (di sekolah)</strong>.
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* Status Rumah (Wali) */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 14,
              background: missingParent.length === 0 ? '#ECFDF5' : 'var(--bg-subtle)',
              border: `2px solid ${missingParent.length === 0 ? '#10B981' : '#DC2626'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', fontWeight: 800 }}>
                <AppIcon name="home" size={16} />
                Catatan Rumah (Wali Murid)
              </span>
              <span
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 800,
                  color: missingParent.length === 0 ? '#065F46' : '#991B1B',
                }}
              >
                {parentFilled}/7 {missingParent.length === 0 ? 'Lengkap' : 'Belum lengkap'}
              </span>
            </div>
            {missingParent.length > 0 && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                <strong>Belum diisi:</strong> {missingParent.join(', ')}
              </div>
            )}
          </div>

          {/* Status Sekolah (Guru) */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 14,
              background: missingTeacher.length === 0 ? '#ECFDF5' : 'var(--bg-subtle)',
              border: `2px solid ${missingTeacher.length === 0 ? '#10B981' : '#DC2626'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', fontWeight: 800 }}>
                <AppIcon name="gradCap" size={16} />
                Penilaian Sekolah (Guru)
              </span>
              <span
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 800,
                  color: missingTeacher.length === 0 ? '#065F46' : '#991B1B',
                }}
              >
                {teacherFilled}/7 {missingTeacher.length === 0 ? 'Lengkap' : 'Belum lengkap'}
              </span>
            </div>
            {missingTeacher.length > 0 && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                <strong>Belum diisi:</strong> {missingTeacher.join(', ')}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="btn-primary"
              style={{ flex: 1.4, minHeight: 48, fontSize: '0.9375rem' }}
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={actionLabel && onAction ? 'btn-secondary' : 'btn-primary'}
            style={{ flex: 1, minHeight: 48 }}
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
