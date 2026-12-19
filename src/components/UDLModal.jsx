import React from 'react';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

function UDLSwitch({ label, description, checked, onChange }) {
  return (
    <div
      style={{
        padding: '12px 14px',
        borderBottom: '2px solid var(--border-divider)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        minHeight: 56,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '1rem', fontWeight: 800 }}>{label}</div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
          {description}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="udl-switch"
        style={{ color: checked ? 'var(--primary-deep)' : 'var(--text-muted)' }}
      >
        <span>{checked ? 'Aktif' : 'Mati'}</span>
        <span
          className="udl-switch-track"
          style={{ background: checked ? 'var(--primary)' : '#6B7280' }}
        >
          <span
            className="udl-switch-thumb"
            style={{
              left: checked ? 25 : 3,
              background: checked && document.documentElement.dataset.theme === 'contrast' ? '#000000' : '#FFFFFF',
            }}
          />
        </span>
      </button>
    </div>
  );
}

export function UDLScreen({ onBack }) {
  const { settings, updateSetting, resetUdl, speak, ttsSource, ttsError, t } = useUDL();

  const fontScales = [
    { val: 100, previewPx: 14, label: 'Huruf 100 persen' },
    { val: 125, previewPx: 17, label: 'Huruf 125 persen' },
    { val: 150, previewPx: 20, label: 'Huruf 150 persen' },
    { val: 200, previewPx: 24, label: 'Huruf 200 persen' },
  ];

  const themes = [
    { id: 'light', label: t.themeLight },
    { id: 'dark', label: t.themeDark },
    { id: 'contrast', label: t.themeContrast },
  ];

  return (
    <div className="scroll-content" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48 }}>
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
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: '1.375rem', lineHeight: 1.2, fontWeight: 800, color: 'var(--primary-deep)' }}>
            {t.udlTitle}
          </h1>
          <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{t.udlSub}</div>
        </div>
        <button
          type="button"
          onClick={() => speak(`${t.udlTitle}. ${t.udlPreviewText}`)}
          aria-label={t.readThisScreen}
          className="btn-tts"
        >
          <AppIcon name="speaker" size={22} />
        </button>
      </div>

      <div
        style={{
          background: 'var(--bg-mint)',
          borderRadius: 18,
          border: '2px solid var(--primary)',
          padding: '12px 14px',
        }}
      >
        <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
          {t.udlPreviewLabel}
        </div>
        <div style={{ fontSize: '1.1875rem', fontWeight: 700, lineHeight: 1.4, marginTop: 2 }}>
          {t.udlPreviewText}
        </div>
      </div>

      <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '2px solid var(--border-divider)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800 }}>{t.fontSize}</div>
            <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--primary-link)' }}>
              {settings.fontScale}%
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {fontScales.map((fs) => {
              const active = settings.fontScale === fs.val;
              return (
                <button
                  key={fs.val}
                  type="button"
                  aria-label={fs.label}
                  aria-pressed={active}
                  onClick={() => updateSetting('fontScale', fs.val)}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    borderRadius: 12,
                    border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                    background: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--primary-text)' : 'var(--text-main)',
                    fontSize: fs.previewPx,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  A
                </button>
              );
            })}
          </div>
        </div>

        <UDLSwitch
          label={t.autoRead}
          description={t.autoReadSub}
          checked={settings.autoRead}
          onChange={(val) => {
            updateSetting('autoRead', val);
            if (val) speak('Baca nyaring otomatis diaktifkan');
          }}
        />

        <div
          style={{
            padding: '12px 14px',
            borderBottom: '2px solid var(--border-divider)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: '1rem', fontWeight: 800 }}>Karakter Suara Pemandu</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { id: 'ceria', label: 'Anak 5 Th (Ringan)' },
              { id: 'lembut', label: 'Anak Laki-laki' },
              { id: 'alami', label: 'Guru Ramah' },
            ].map((vs) => {
              const active = (settings.voiceStyle || 'ceria') === vs.id;
              return (
                <button
                  key={vs.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    updateSetting('voiceStyle', vs.id);
                    setTimeout(() => {
                      speak(`Assalamu'alaikum! Halo, aku pemandu ceria TK IT Ar-Rahman Al-Ikhlas.`);
                    }, 60);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 12,
                    border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                    background: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--primary-text)' : 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: active ? 800 : 700,
                    cursor: 'pointer',
                  }}
                >
                  {vs.label}
                </button>
              );
            })}
          </div>
          {ttsSource === 'gemini' && (
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#065F46', background: '#ECFDF5', padding: '6px 10px', borderRadius: 10 }}>
              ● Suara natural Gemini TTS aktif
            </div>
          )}
          {ttsSource === 'browser' && (
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#92400E', background: '#FEF3C7', padding: '6px 10px', borderRadius: 10 }}>
              ● Sedang memakai suara bawaan perangkat{ttsError ? ` (${ttsError})` : ''}
            </div>
          )}
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderBottom: '2px solid var(--border-divider)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: '1rem', fontWeight: 800 }}>{t.colorTheme}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {themes.map((th) => {
              const active = settings.theme === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSetting('theme', th.id)}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    borderRadius: 12,
                    border: `2px solid ${active ? 'var(--primary)' : 'var(--border-input)'}`,
                    background: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--primary-text)' : 'var(--text-main)',
                    fontSize: '0.875rem',
                    fontWeight: active ? 800 : 700,
                    cursor: 'pointer',
                  }}
                >
                  {th.label}
                </button>
              );
            })}
          </div>
        </div>

        <UDLSwitch
          label={t.dyslexiaFont}
          description={t.dyslexiaFontSub}
          checked={settings.dyslexiaFont}
          onChange={(val) => updateSetting('dyslexiaFont', val)}
        />

        <UDLSwitch
          label={t.reduceMotion}
          description={t.reduceMotionSub}
          checked={settings.reduceMotion}
          onChange={(val) => updateSetting('reduceMotion', val)}
        />

        <UDLSwitch
          label={t.simpleMode}
          description={t.simpleModeSub}
          checked={settings.simpleMode}
          onChange={(val) => updateSetting('simpleMode', val)}
        />

        <div
          style={{
            padding: '12px 14px',
            minHeight: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800 }}>{t.language}</div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              {settings.language === 'su' ? 'Basa Sunda' : 'Bahasa Indonesia'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              aria-pressed={settings.language === 'id'}
              onClick={() => updateSetting('language', 'id')}
              style={{
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 12,
                border: `2px solid ${settings.language === 'id' ? 'var(--primary)' : 'var(--border-input)'}`,
                background: settings.language === 'id' ? 'var(--primary)' : 'var(--bg-card)',
                color: settings.language === 'id' ? 'var(--primary-text)' : 'var(--text-main)',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Indonesia
            </button>
            <button
              type="button"
              aria-pressed={settings.language === 'su'}
              onClick={() => updateSetting('language', 'su')}
              style={{
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 12,
                border: `2px solid ${settings.language === 'su' ? 'var(--primary)' : 'var(--border-input)'}`,
                background: settings.language === 'su' ? 'var(--primary)' : 'var(--bg-card)',
                color: settings.language === 'su' ? 'var(--primary-text)' : 'var(--text-main)',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Sunda
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={resetUdl}
        style={{
          minHeight: 48,
          borderRadius: 14,
          border: '2px solid var(--border-input)',
          background: 'var(--bg-card)',
          color: 'var(--text-main)',
          fontSize: '0.9375rem',
          fontWeight: 800,
          cursor: 'pointer',
        }}
      >
        {t.resetUdl}
      </button>
    </div>
  );
}
