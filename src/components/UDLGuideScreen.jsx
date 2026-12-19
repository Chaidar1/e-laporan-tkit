import React from 'react';
import { HABITS, UDL_PRINCIPLES } from '../data/habits';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

export function UDLGuideScreen({ onBack }) {
  const { settings, speak } = useUDL();

  return (
    <div className="scroll-content" style={{ gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            border: '2px solid var(--primary)',
            background: 'var(--bg-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            cursor: 'pointer',
            color: 'var(--primary-deep)',
          }}
        >
          <AppIcon name="back" size={24} strokeWidth={2.5} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            Prinsip UDL pada E-Laporan
          </h1>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Satu aplikasi, banyak jalan masuk: untuk guru dan wali murid TK IT Ar-Rahman Al-Ikhlas Sindangkerta.
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            speak(
              'Prinsip UDL pada E-Laporan: Representasi, Aksi dan Ekspresi, serta Keterlibatan untuk mendukung 7 Kebiasaan Anak Indonesia Hebat.'
            )
          }
          aria-label="Bacakan panduan UDL"
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 14,
        }}
      >
        {UDL_PRINCIPLES.map((p) => (
          <section
            key={p.no}
            className="card-surface"
            style={{
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  background: p.bg,
                  color: p.fg,
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 'none',
                }}
              >
                {p.no}
              </div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>{p.title}</h2>
            </div>
            <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: settings.theme === 'light' ? p.fg : 'var(--primary-deep)' }}>
              {p.sub}
            </div>
            <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9375rem', lineHeight: 1.45 }}>
              {p.items.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
          7 Kebiasaan Anak Indonesia Hebat · ikon, teks, dan warna selalu berpasangan
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: 10,
          }}
        >
          {HABITS.map((h) => (
            <div
              key={h.id}
              style={{
                background: h.bg,
                borderRadius: 18,
                padding: '14px 10px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                textAlign: 'center',
                border: '2px solid rgba(0,0,0,0.06)',
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  background: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppIcon name={h.icon} size={28} color={h.fg} />
              </div>
              <div style={{ fontSize: '0.9375rem', fontWeight: 800, lineHeight: 1.2, color: '#1F2937' }}>
                {settings.language === 'su' ? h.nameSu : h.name}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          fontSize: '0.8125rem',
          color: 'var(--text-muted)',
          paddingTop: 4,
        }}
      >
        <div>Skala penilaian BB, MB, BSH, BSB disesuaikan dengan format rapor TK IT Ar-Rahman Al-Ikhlas.</div>
        <div style={{ fontWeight: 800, color: 'var(--primary-link)' }}>NPSN 70062732</div>
      </div>
    </div>
  );
}
