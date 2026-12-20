import React, { useState } from 'react';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

function buildWhatsAppUrl(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith('8')) {
    normalized = `62${normalized}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function PrintBlockedAlertModal({
  completeness,
  student = null,
  canTeacherOnlyBypass = false,
  pendingActionLabel = '',
  onClose,
  onConfirmTeacherOnly = null,
  onOpenInAppMessage = null,
  actionLabel = '',
  onAction = null,
}) {
  const { speak } = useUDL();
  const [showReconfirmOptions, setShowReconfirmOptions] = useState(false);

  if (!completeness) return null;

  const {
    periodTitle,
    parentFilled,
    teacherFilled,
    missingParent,
    missingTeacher,
    message,
  } = completeness;

  const isBypassAvailable = Boolean(
    canTeacherOnlyBypass &&
      onConfirmTeacherOnly &&
      missingTeacher.length === 0 &&
      missingParent.length > 0
  );

  const parentLabel = student?.parentName || 'Bapak/Ibu Wali Murid';
  const childLabel = student?.name || 'ananda';
  const reminderDraft = `Assalamu'alaikum ${parentLabel}, mohon berkenan mengisi catatan 7 Kebiasaan Anak Indonesia Hebat di rumah untuk ${childLabel} pada ${periodTitle} di aplikasi E-Laporan TK IT Ar-Rahman Al-Ikhlas. Bila terkendala gawai/aplikasi, silakan kabari kami ya. Terima kasih.`;
  const waUrl = buildWhatsAppUrl(student?.phone, reminderDraft);

  const spokenText = isBypassAvailable
    ? `Catatan rumah oleh wali murid untuk ${periodTitle} belum lengkap, baru ${parentFilled} dari 7 kebiasaan. Penilaian sekolah sudah lengkap. Anda dapat memilih Batal, Konfirmasi Ulang untuk menghubungi wali murid, atau Sudah Konfirmasi untuk tetap melanjutkan dokumen format khusus penilaian guru saja.`
    : message;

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
                background: isBypassAvailable ? '#FEF3C7' : '#FEE2E2',
                border: `2px solid ${isBypassAvailable ? '#D97706' : '#DC2626'}`,
                color: isBypassAvailable ? '#92400E' : '#991B1B',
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
                style={{
                  margin: 0,
                  fontSize: '1.0625rem',
                  fontWeight: 800,
                  color: isBypassAvailable ? '#92400E' : '#991B1B',
                  lineHeight: 1.25,
                }}
              >
                {isBypassAvailable
                  ? 'Orang Tua / Wali Murid Belum Mengisi'
                  : 'Laporan Belum Bisa Diunduh / Dicetak'}
              </h2>
              <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {student?.name ? `${student.name} · ` : ''}
                {periodTitle}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
            <button
              type="button"
              onClick={() => speak(spokenText)}
              aria-label="Bacakan peringatan"
              className="btn-tts"
              style={{ minWidth: 44, minHeight: 44 }}
            >
              <AppIcon name="speakerShort" size={20} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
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
                lineHeight: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        <div
          id="print-blocked-desc"
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: isBypassAvailable ? '#FFFBEB' : '#FEF2F2',
            border: `1.5px solid ${isBypassAvailable ? '#F59E0B' : '#FCA5A5'}`,
            color: isBypassAvailable ? '#78350F' : '#7F1D1D',
            fontSize: '0.86rem',
            lineHeight: 1.48,
            fontWeight: 600,
          }}
        >
          {isBypassAvailable ? (
            <>
              Penilaian <strong>Sekolah (Guru)</strong> sudah lengkap 7/7, namun{' '}
              <strong>Catatan Rumah oleh Wali Murid</strong> belum lengkap ({parentFilled}/7). Jika orang tua
              terkendala gawai/aplikasi dan sudah dikonfirmasi secara langsung, pilih{' '}
              <strong>Sudah Konfirmasi</strong> untuk melanjutkan{' '}
              {pendingActionLabel ? <strong>{pendingActionLabel}</strong> : 'dokumen'} dalam format{' '}
              <strong>khusus tabel penilaian Guru saja</strong> (tanpa tabel &amp; tanda tangan orang tua).
            </>
          ) : (
            <>
              Laporan tidak dapat diunduh ke PDF atau dicetak sebelum <strong>7 kebiasaan</strong> diisi lengkap
              baik oleh <strong>Wali Murid (di rumah)</strong> maupun oleh <strong>Guru (di sekolah)</strong>.
            </>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* Status Rumah (Wali) */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 14,
              background: missingParent.length === 0 ? '#ECFDF5' : 'var(--bg-subtle)',
              border: `2px solid ${
                missingParent.length === 0 ? '#10B981' : isBypassAvailable ? '#D97706' : '#DC2626'
              }`,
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
                  color:
                    missingParent.length === 0
                      ? '#065F46'
                      : isBypassAvailable
                      ? '#B45309'
                      : '#991B1B',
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

        {/* Pilihan saluran saat guru klik "Konfirmasi Ulang" */}
        {isBypassAvailable && showReconfirmOptions && (
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'var(--bg-mint)',
              border: '2px solid var(--primary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
              Pilih cara konfirmasi ulang ke {parentLabel}:
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onClose()}
                  style={{
                    flex: 1,
                    minWidth: 160,
                    minHeight: 46,
                    padding: '0 14px',
                    borderRadius: 14,
                    border: '2px solid #15803D',
                    background: '#16A34A',
                    color: '#FFFFFF',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <AppIcon name="message" size={18} color="#FFFFFF" />
                  <span>Hubungi via WhatsApp</span>
                </a>
              ) : (
                <div
                  style={{
                    flex: 1,
                    minWidth: 160,
                    padding: '8px 10px',
                    borderRadius: 12,
                    background: 'var(--bg-card)',
                    color: 'var(--text-muted)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  Nomor WhatsApp wali murid belum tercatat.
                </div>
              )}

              {onOpenInAppMessage && student?.id && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInAppMessage({ studentId: student.id, draftText: reminderDraft });
                  }}
                  className="btn-secondary"
                  style={{
                    flex: 1,
                    minWidth: 160,
                    minHeight: 46,
                    fontSize: '0.86rem',
                  }}
                >
                  <AppIcon name="message" size={18} />
                  <span>Kirim Pesan di Aplikasi</span>
                </button>
              )}
            </div>
          </div>
        )}

        {isBypassAvailable ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              aria-expanded={showReconfirmOptions}
              onClick={() => setShowReconfirmOptions((v) => !v)}
              className="btn-secondary"
              style={{ flex: 1, minWidth: 165, minHeight: 48, fontSize: '0.875rem' }}
            >
              <AppIcon name="message" size={17} />
              <span>{showReconfirmOptions ? 'Tutup Pilihan' : 'Batal, Konfirmasi Ulang'}</span>
            </button>
            <button
              type="button"
              onClick={() => onConfirmTeacherOnly()}
              className="btn-primary"
              style={{ flex: 1, minWidth: 165, minHeight: 48, fontSize: '0.9rem' }}
            >
              Sudah Konfirmasi
            </button>
          </div>
        ) : (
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
        )}
      </div>
    </div>
  );
}
