/**
 * Utilitas Pengingat Lembut Harian (tanpa server push berbayar):
 * 1. Pengecekan jam pengingat lokal & status "Ingatkan Besok".
 * 2. Notifikasi Browser/PWA lokal (Notification API) saat aplikasi terbuka.
 * 3. Ekspor jadwal harian ke Kalender HP (.ics) agar HP berbunyi tiap hari meski aplikasi ditutup.
 */

const DISMISS_KEY_PREFIX = 'erapor_rem_dismiss_';
const NOTIF_SENT_KEY_PREFIX = 'erapor_rem_notif_';

export function parseReminderTime(timeStr = '19:30') {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(timeStr || '').trim());
  if (!m) return { hours: 19, minutes: 30, label: '19:30' };
  return { hours: Number(m[1]), minutes: Number(m[2]), label: `${m[1]}:${m[2]}` };
}

export function isPastReminderTime(timeStr = '19:30', now = new Date()) {
  const { hours, minutes } = parseReminderTime(timeStr);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= hours * 60 + minutes;
}

export function isReminderDismissedToday(studentId, todayKey) {
  if (!studentId || !todayKey) return false;
  try {
    return localStorage.getItem(`${DISMISS_KEY_PREFIX}${studentId}`) === todayKey;
  } catch {
    return false;
  }
}

export function dismissReminderForToday(studentId, todayKey) {
  if (!studentId || !todayKey) return;
  try {
    localStorage.setItem(`${DISMISS_KEY_PREFIX}${studentId}`, todayKey);
  } catch {
    // abaikan
  }
}

export function hasBrowserNotificationSentToday(studentId, todayKey) {
  if (!studentId || !todayKey) return false;
  try {
    return localStorage.getItem(`${NOTIF_SENT_KEY_PREFIX}${studentId}`) === todayKey;
  } catch {
    return false;
  }
}

export function markBrowserNotificationSentToday(studentId, todayKey) {
  if (!studentId || !todayKey) return;
  try {
    localStorage.setItem(`${NOTIF_SENT_KEY_PREFIX}${studentId}`, todayKey);
  } catch {
    // abaikan
  }
}

export function getNotificationPermissionState() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission || 'default';
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result || 'default';
  } catch {
    return 'denied';
  }
}

export async function showGentleBrowserNotification({
  studentName = 'ananda',
  reminderTime = '19:30',
  filledCount = 0,
}) {
  if (getNotificationPermissionState() !== 'granted') return false;
  const title = 'Pengingat Lembut · E-Laporan TK IT';
  const body = `Assalamu'alaikum, sudah pukul ${reminderTime}. Yuk luangkan 1 menit mencatat 7 kebiasaan ${studentName} hari ini (${filledCount}/7 terisi).`;
  const options = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'erapor-daily-reminder',
    renotify: false,
  };
  try {
    if (navigator.serviceWorker?.getRegistration) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.showNotification) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildReminderCalendarIcs({
  studentName = 'Ananda',
  reminderTime = '19:30',
  schoolName = 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta',
  appUrl = 'https://e-laporan-anak.vercel.app',
  baseDate = new Date(),
}) {
  const { hours, minutes } = parseReminderTime(reminderTime);
  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hours,
    minutes,
    0
  );
  // Jika jam pengingat hari ini sudah lewat, jadwalkan mulai besok
  if (start.getTime() < baseDate.getTime()) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 15 * 60 * 1000);

  const fmtLocal = (d) =>
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(
      d.getMinutes()
    )}00`;
  const fmtUtc = (d) =>
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(
      d.getUTCHours()
    )}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;

  const summary = escapeIcsText(`Catat 7 Kebiasaan ${studentName} (E-Laporan TK IT)`);
  const description = escapeIcsText(
    `Assalamu'alaikum Ayah/Bunda, yuk luangkan 1 menit mencatat 7 Kebiasaan Anak Indonesia Hebat untuk ${studentName} di aplikasi ${schoolName}.\nBuka aplikasi: ${appUrl}`
  );
  const uid = `erapor-reminder-${Date.now()}@e-laporan-anak.vercel.app`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TK IT Ar-Rahman Al-Ikhlas//E-Laporan 7 Kebiasaan//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${fmtUtc(new Date())}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    `DESCRIPTION:${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadReminderCalendarIcs({
  studentName = 'Ananda',
  reminderTime = '19:30',
  schoolName = 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta',
}) {
  const ics = buildReminderCalendarIcs({ studentName, reminderTime, schoolName });
  const safeName = String(studentName || 'Ananda')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'Ananda';
  const fileName = `Pengingat_7Kebiasaan_${safeName}.ics`;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}
