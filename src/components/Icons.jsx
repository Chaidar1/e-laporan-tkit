import React from 'react';

const ICON_PATHS = {
  sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  dome: 'M5 20v-7a7 7 0 0 1 14 0v7 M3 20h18 M12 6V3 M10 20v-3a2 2 0 0 1 4 0v3',
  ball: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
  apple: 'M12 8c-2-2-6-1-6 4 0 4 2 8 4 8 1 0 1-1 2-1s1 1 2 1c2 0 4-4 4-8 0-5-4-6-6-4z M12 8c0-2 1-4 3-5',
  book: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2a2 2 0 0 0 2 2h13 M9 7h6',
  people: 'M6 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M3 20a6 6 0 0 1 12 0 M14.5 9a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0 M16 14.5a5 5 0 0 1 6 5',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  speaker: 'M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11',
  speakerShort: 'M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6',
  check: 'M5 12l5 5L20 7',
  half: 'M6 12h12',
  clock: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0 M12 8v4l3 2',
  home: 'M4 11l8-7 8 7v9H4z',
  report: 'M6 3h9l4 4v14H6z M9 12h7 M9 16h7',
  message: 'M4 5h16v11H9l-5 4z',
  profile: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M4 21a8 8 0 0 1 16 0',
  settings: 'M4 7h10 M18 7h2 M4 17h2 M10 17h10 M14 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M6 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  download: 'M12 4v11 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 16V5 M7 10l5-5 5 5 M5 20h14',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4z M8.5 13.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  back: 'M15 5l-7 7 7 7',
  chevronRight: 'M9 5l7 7-7 7',
  gradCap: 'M12 4l9 4-9 4-9-4z M7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5',
  plus: 'M12 5v14 M5 12h14',
  search: 'M10 10m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0 M15 15l5 5',
  alert: 'M12 9v4 M12 17h.01 M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  bookOpen: 'M3 6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2z M21 6a2 2 0 0 0-2-2h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5a2 2 0 0 0 2-2z',
  stop: 'M6 6h12v12H6z',
  waveform: 'M4 10v4 M8 7v10 M12 4v16 M16 7v10 M20 10v4',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12 M9 7V4h6v3',
};

export function AppIcon({ name, size = 24, color = 'currentColor', strokeWidth = 2 }) {
  const path = ICON_PATHS[name] || ICON_PATHS.sun;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export function LevelBars({ level = 0, activeColor, offColor, height = 20, width = 6 }) {
  const off = offColor || (level > 0 ? '#FFFFFF' : '#D1D5DB');
  const heights = [0.4, 0.6, 0.8, 1];
  return (
    <div
      style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height, flex: 'none' }}
      aria-hidden="true"
    >
      {heights.map((ratio, idx) => (
        <span
          key={idx}
          style={{
            width,
            height: Math.round(height * ratio),
            borderRadius: 2,
            background: level >= idx + 1 ? activeColor : off,
          }}
        />
      ))}
    </div>
  );
}
