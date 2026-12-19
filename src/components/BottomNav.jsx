import React from 'react';
import { AppIcon } from './Icons';
import { useUDL } from '../context/UDLContext';

export function BottomNav({ role, activeTab, onChangeTab, unreadCount = 0 }) {
  const { t } = useUDL();

  const items =
    role === 'admin'
      ? [
          { id: 'home', label: 'Ringkasan', icon: 'home' },
          { id: 'accounts', label: 'Akun', icon: 'profile' },
          { id: 'students', label: 'Siswa', icon: 'people' },
          { id: 'settings', label: t.nav.settings, icon: 'settings' },
        ]
      : role === 'teacher' || role === 'principal'
      ? [
          { id: 'home', label: t.nav.home, icon: 'home' },
          { id: 'report', label: t.nav.report, icon: 'report' },
          { id: 'messages', label: t.nav.messages, icon: 'message', badge: unreadCount },
          { id: 'settings', label: t.nav.settings, icon: 'settings' },
        ]
      : [
          { id: 'home', label: t.nav.home, icon: 'home' },
          { id: 'report', label: t.nav.report, icon: 'report' },
          { id: 'messages', label: t.nav.messages, icon: 'message', badge: unreadCount },
          { id: 'profile', label: t.nav.profile, icon: 'profile' },
        ];

  return (
    <nav aria-label="Menu utama" className="bottom-nav no-print">
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeTab(item.id)}
            aria-current={active ? 'page' : 'false'}
            className={`nav-item ${active ? 'active' : ''}`}
            style={{ position: 'relative' }}
          >
            {active && (
              <span
                aria-hidden="true"
                className="paud-decor"
                style={{
                  position: 'absolute',
                  top: 4,
                  width: 22,
                  height: 3.5,
                  borderRadius: 999,
                  background: 'var(--primary)',
                }}
              />
            )}
            <AppIcon name={item.icon} size={23} />
            <span>{item.label}</span>
            {item.badge > 0 && (
              <span
                aria-label={`${item.badge} pesan`}
                style={{
                  position: 'absolute',
                  top: 6,
                  right: '20%',
                  minWidth: 18,
                  height: 18,
                  borderRadius: 9,
                  background: '#B91C1C',
                  color: '#FFFFFF',
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                }}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
