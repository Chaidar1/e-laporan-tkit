export const HABITS = [
  {
    id: 'bangun_pagi',
    name: 'Bangun Pagi',
    nameSu: 'Hudang Isuk',
    icon: 'sun',
    bg: '#FFE7B0',
    fg: '#8A4B00',
    titleColor: '#5C3300',
    question: (firstName) => `Apakah ${firstName} bangun pagi dengan ceria hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} hudang isuk kalayan gumbira dinten ayeuna?`,
  },
  {
    id: 'beribadah',
    name: 'Beribadah',
    nameSu: 'Ibadah',
    icon: 'dome',
    bg: '#CDEBD6',
    fg: '#0B5D3B',
    titleColor: '#074028',
    question: (firstName) => `Apakah ${firstName} mengikuti doa dan ibadah dengan tenang hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} ngiringan ngadoa sareng ibadah kalayan tenang dinten ayeuna?`,
  },
  {
    id: 'berolahraga',
    name: 'Berolahraga',
    nameSu: 'Olahraga',
    icon: 'ball',
    bg: '#CFE2FF',
    fg: '#124A9C',
    titleColor: '#0A2E66',
    question: (firstName) => `Apakah ${firstName} aktif bergerak atau senam pagi hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} aktif gerak atanapi senam isuk dinten ayeuna?`,
  },
  {
    id: 'makan_sehat',
    name: 'Makan Sehat dan Bergizi',
    nameSu: 'Tuang Sehat & Bergizi',
    icon: 'apple',
    bg: '#FFD8C6',
    fg: '#9A3412',
    titleColor: '#662009',
    question: (firstName) => `Apakah ${firstName} mau makan bekal sehat dan minum air putih hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} kersa tuang bekel sehat sareng ngaleueut cai herang dinten ayeuna?`,
  },
  {
    id: 'gemar_belajar',
    name: 'Gemar Belajar',
    nameSu: 'Resep Diajar',
    icon: 'book',
    bg: '#E3D8FF',
    fg: '#5B2FB5',
    titleColor: '#2E1A66',
    question: (firstName) => `Apakah ${firstName} mau belajar dan bertanya hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} kersa diajar sareng naros dinten ayeuna?`,
  },
  {
    id: 'bermasyarakat',
    name: 'Bermasyarakat',
    nameSu: 'Sosialisasi',
    icon: 'people',
    bg: '#BDE9E7',
    fg: '#0B5F63',
    titleColor: '#063F42',
    question: (firstName) => `Apakah ${firstName} mau berbagi dan bermain rukun dengan teman hari ini?`,
    questionSu: (firstName) => `Naha ${firstName} kersa babagi sareng ulin rukun sareng rerencangan dinten ayeuna?`,
  },
  {
    id: 'tidur_cepat',
    name: 'Tidur Cepat',
    nameSu: 'Kulem Gancang',
    icon: 'moon',
    bg: '#D3D8F8',
    fg: '#2F3A9E',
    titleColor: '#1E256B',
    question: (firstName) => `Apakah ${firstName} tidur lebih cepat dan tidak larut malam?`,
    questionSu: (firstName) => `Naha ${firstName} kulem langkung gancang sareng henteu peuting teuing?`,
  },
];

export const LEVELS = [
  { level: 0, code: '-', label: 'Belum diisi', labelSu: 'Teu acan dieusi' },
  { level: 1, code: 'BB', label: 'Belum muncul', labelSu: 'Teu acan mucunghul' },
  { level: 2, code: 'MB', label: 'Mulai muncul', labelSu: 'Mimiti mucunghul' },
  { level: 3, code: 'BSH', label: 'Sering muncul', labelSu: 'Sering mucunghul' },
  { level: 4, code: 'BSB', label: 'Sudah terbiasa', labelSu: 'Parantos biasa' },
];

export const PRAISE_TEMPLATES = [
  'MasyaAllah, semangat sekali hari ini!',
  'Mau berbagi dan menolong teman dengan ramah.',
  'Mandiri dan tenang saat berdoa bersama.',
  'Berani bertanya dan bercerita di depan teman.',
  'Melangkah maju dengan ceria, terus dilanjutkan di rumah ya!',
];

export const UDL_PRINCIPLES = [
  {
    no: '1',
    title: 'Representasi',
    sub: 'Banyak cara menyajikan informasi',
    bg: '#CFE2FF',
    fg: '#124A9C',
    items: [
      'Ikon, teks, dan warna selalu berpasangan, tidak mengandalkan warna saja.',
      'Baca nyaring pada setiap layar dan catatan guru.',
      'Huruf bisa diperbesar sampai 200%, tersedia huruf ramah disleksia.',
      'Bahasa sederhana, dengan pilihan bahasa daerah (Basa Sunda).',
    ],
  },
  {
    no: '2',
    title: 'Aksi & Ekspresi',
    sub: 'Banyak cara mengisi dan menjawab',
    bg: '#CDEBD6',
    fg: '#0B5D3B',
    items: [
      'Mengisi dengan ketukan, suara, foto, atau tulisan.',
      'Satu kebiasaan per layar, tombol besar minimal 48 px.',
      'Bisa dipakai dengan pembaca layar dan papan ketik.',
      'Tersimpan otomatis dan tetap bisa diisi saat sinyal lemah.',
    ],
  },
  {
    no: '3',
    title: 'Keterlibatan',
    sub: 'Banyak cara tetap termotivasi',
    bg: '#FFE7B0',
    fg: '#7A3F00',
    items: [
      'Bahasa apresiatif dan tanpa peringkat antar anak.',
      'Capaian pekanan yang sederhana, dibahas bersama keluarga.',
      'Pengingat lembut pada jam yang dipilih sendiri.',
      'Wali murid hanya melihat data anaknya, guru hanya kelompoknya.',
    ],
  },
];

export function getHabitSourceEntry(habitMap, habitId, source) {
  const entry = habitMap?.[habitId];
  if (!entry) return null;
  if (entry.parent !== undefined || entry.teacher !== undefined) {
    return entry[source] || null;
  }
  // Fallback kompatibilitas format lama
  if (source === 'teacher' && entry.level > 0) return entry;
  return null;
}

export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDateId(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[dt.getDay()]}, ${d} ${months[m - 1]}`;
}

export function formatLongDatePill(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return {
    dayName: days[dt.getDay()],
    dateText: `${d} ${months[m - 1]} ${y}`,
  };
}

export function getWeekDates(baseDateKey) {
  const [y, m, d] = baseDateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(dt);
  mon.setDate(dt.getDate() + diff);
  const labels = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
  return labels.map((lbl, idx) => {
    const cur = new Date(mon);
    cur.setDate(mon.getDate() + idx);
    return { label: lbl, dateKey: toDateKey(cur), dayNum: cur.getDate(), month: cur.getMonth() };
  });
}

export function getSemesterKeyFromDate(dateKey = toDateKey(new Date())) {
  const [y, m] = String(dateKey || toDateKey(new Date())).split('-').map(Number);
  if (m >= 7) return `${y}/${y + 1}-S1`;
  return `${y - 1}/${y}-S2`;
}

export function getSemesterInfo(semesterKey) {
  const m = /^(\d{4})\/(\d{4})-S([12])$/.exec(String(semesterKey || ''));
  if (!m) {
    const fallback = getSemesterKeyFromDate();
    return getSemesterInfo(fallback);
  }
  const y1 = Number(m[1]);
  const y2 = Number(m[2]);
  const semNum = Number(m[3]);
  const academicYear = `${y1}/${y2}`;
  if (semNum === 1) {
    return {
      key: `${academicYear}-S1`,
      semNum: 1,
      academicYear,
      startDate: `${y1}-07-01`,
      endDate: `${y1}-12-31`,
      label: 'Semester 1 (Ganjil)',
      shortLabel: `Sem 1 · ${academicYear}`,
      periodText: `Jul–Des ${y1}`,
      fullLabel: `Semester 1 (Ganjil) · TA ${academicYear} (Jul–Des ${y1})`,
    };
  }
  return {
    key: `${academicYear}-S2`,
    semNum: 2,
    academicYear,
    startDate: `${y2}-01-01`,
    endDate: `${y2}-06-30`,
    label: 'Semester 2 (Genap)',
    shortLabel: `Sem 2 · ${academicYear}`,
    periodText: `Jan–Jun ${y2}`,
    fullLabel: `Semester 2 (Genap) · TA ${academicYear} (Jan–Jun ${y2})`,
  };
}

export function getSemesterOptions(baseDateKey = toDateKey(new Date()), extraKeys = []) {
  const curKey = getSemesterKeyFromDate(baseDateKey);
  const cur = getSemesterInfo(curKey);
  const keys = new Set([cur.key]);

  // Tambah 2 semester sebelumnya agar riwayat mudah dilihat
  let y1 = Number(cur.academicYear.split('/')[0]);
  let s = cur.semNum;
  for (let i = 0; i < 2; i += 1) {
    if (s === 2) {
      s = 1;
    } else {
      s = 2;
      y1 -= 1;
    }
    keys.add(`${y1}/${y1 + 1}-S${s}`);
  }

  for (const k of extraKeys) {
    if (/^\d{4}\/\d{4}-S[12]$/.test(String(k || ''))) keys.add(k);
  }

  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((k) => getSemesterInfo(k));
}

export function computeSemesterDailySuggestions(studentDailyReports, semesterKey, source) {
  const info = getSemesterInfo(semesterKey);
  const entries = Object.entries(studentDailyReports || {}).filter(
    ([dk]) => dk >= info.startDate && dk <= info.endDate
  );

  let totalDaysWithData = 0;
  for (const [, rep] of entries) {
    const hasAny = HABITS.some((h) => (getHabitSourceEntry(rep?.habits, h.id, source)?.level || 0) > 0);
    if (hasAny) totalDaysWithData += 1;
  }

  const byHabit = {};
  for (const h of HABITS) {
    let sum = 0;
    let count = 0;
    let bsbCount = 0;
    for (const [, rep] of entries) {
      const lvl = getHabitSourceEntry(rep?.habits, h.id, source)?.level || 0;
      if (lvl > 0) {
        sum += lvl;
        count += 1;
        if (lvl >= 3) bsbCount += 1;
      }
    }
    const avg = count > 0 ? sum / count : 0;
    const suggestedLevel = count > 0 ? Math.min(4, Math.max(1, Math.round(avg))) : 0;
    byHabit[h.id] = { count, avg, suggestedLevel, bsbCount };
  }

  return { info, totalDaysWithData, byHabit };
}

export function formatPrintDateId(date = new Date()) {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function parseDateKeyLocal(dateKey) {
  const [y, m, d] = String(dateKey || '').split('-').map(Number);
  if (y && m && d) return new Date(y, m - 1, d);
  return new Date();
}

/**
 * Menentukan tanggal titimangsa resmi untuk dokumen PDF rapor:
 * 1. Jika Admin mengisi tanggal titimangsa khusus (school.reportDate), gunakan tanggal tersebut.
 * 2. Jika kosong (mode otomatis), gunakan tanggal 23 sesuai semester aktif:
 *    - Semester 1 (Ganjil) TA YYYY/(YYYY+1) -> YYYY-12-23 (23 Desember)
 *    - Semester 2 (Genap)  TA YYYY/(YYYY+1) -> (YYYY+1)-06-23 (23 Juni)
 */
export function resolveReportTitimangsaDate({
  school = null,
  semesterKey = '',
  referenceDateKey = toDateKey(new Date()),
} = {}) {
  const custom = typeof school?.reportDate === 'string' ? school.reportDate.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(custom)) {
    return custom;
  }
  const effectiveSemKey =
    /^\d{4}\/\d{4}-S[12]$/.test(String(semesterKey || ''))
      ? semesterKey
      : getSemesterKeyFromDate(referenceDateKey);
  const info = getSemesterInfo(effectiveSemKey);
  const [y1, y2] = info.academicYear.split('/').map(Number);
  if (info.semNum === 2) {
    return `${y2}-06-23`;
  }
  return `${y1}-12-23`;
}

export function formatMonthYearId(monthKey) {
  const [y, m] = String(monthKey || '').split('-').map(Number);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  if (!y || !m || m < 1 || m > 12) return monthKey || '';
  return `${months[m - 1]} ${y}`;
}

export function shiftMonthKey(monthKey, deltaMonths = 0) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
  const base = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date();
  const next = new Date(base.getFullYear(), base.getMonth() + deltaMonths, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthOptions(baseDateKey = toDateKey(new Date()), extraMonthKeys = []) {
  const baseMonth = String(baseDateKey || toDateKey(new Date())).slice(0, 7);
  const keys = new Set();
  // Tampilkan 12 bulan terakhir secara default agar mudah dipilih
  for (let i = 0; i < 12; i += 1) {
    keys.add(shiftMonthKey(baseMonth, -i));
  }
  for (const raw of extraMonthKeys) {
    const mk = String(raw || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk)) keys.add(mk);
  }
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => ({ key, label: formatMonthYearId(key) }));
}

export function evaluateReportCompleteness({
  period, // 'daily' | 'weekly' | 'monthly' | 'semester'
  studentReports = {},
  semesterEntry = null,
  selectedDay,
  weekDays = [],
  monthKey,
  semesterKey,
}) {
  const missingParent = [];
  const missingTeacher = [];
  let periodTitle = '';

  if (period === 'daily') {
    periodTitle = `Laporan Harian (${formatShortDateId(selectedDay)})`;
    const habits = studentReports[selectedDay]?.habits || {};
    for (const h of HABITS) {
      if (!(getHabitSourceEntry(habits, h.id, 'parent')?.level > 0)) missingParent.push(h.name);
      if (!(getHabitSourceEntry(habits, h.id, 'teacher')?.level > 0)) missingTeacher.push(h.name);
    }
  } else if (period === 'weekly') {
    const startLbl = weekDays[0]?.dateKey ? formatShortDateId(weekDays[0].dateKey) : '';
    const endLbl = weekDays[6]?.dateKey ? formatShortDateId(weekDays[6].dateKey) : '';
    periodTitle = `Laporan Pekanan (${startLbl} – ${endLbl})`;
    for (const h of HABITS) {
      const hasParent = weekDays.some(
        (wd) => (getHabitSourceEntry(studentReports[wd.dateKey]?.habits, h.id, 'parent')?.level || 0) > 0
      );
      const hasTeacher = weekDays.some(
        (wd) => (getHabitSourceEntry(studentReports[wd.dateKey]?.habits, h.id, 'teacher')?.level || 0) > 0
      );
      if (!hasParent) missingParent.push(h.name);
      if (!hasTeacher) missingTeacher.push(h.name);
    }
  } else if (period === 'monthly') {
    const mk = monthKey || String(selectedDay || toDateKey(new Date())).slice(0, 7);
    periodTitle = `Laporan Bulanan (${formatMonthYearId(mk)})`;
    const monthEntries = Object.entries(studentReports).filter(([dk]) => dk.startsWith(`${mk}-`));
    for (const h of HABITS) {
      const hasParent = monthEntries.some(
        ([, rep]) => (getHabitSourceEntry(rep?.habits, h.id, 'parent')?.level || 0) > 0
      );
      const hasTeacher = monthEntries.some(
        ([, rep]) => (getHabitSourceEntry(rep?.habits, h.id, 'teacher')?.level || 0) > 0
      );
      if (!hasParent) missingParent.push(h.name);
      if (!hasTeacher) missingTeacher.push(h.name);
    }
  } else {
    const info = getSemesterInfo(semesterKey);
    periodTitle = `Laporan Semester (${info.shortLabel})`;
    const habits = semesterEntry?.habits || {};
    for (const h of HABITS) {
      if (!(getHabitSourceEntry(habits, h.id, 'parent')?.level > 0)) missingParent.push(h.name);
      if (!(getHabitSourceEntry(habits, h.id, 'teacher')?.level > 0)) missingTeacher.push(h.name);
    }
  }

  const parentFilled = HABITS.length - missingParent.length;
  const teacherFilled = HABITS.length - missingTeacher.length;
  const canPrint = missingParent.length === 0 && missingTeacher.length === 0;

  let message = '';
  if (!canPrint) {
    const parts = [];
    if (missingParent.length > 0) {
      parts.push(`Catatan Rumah oleh Wali Murid (${parentFilled}/7 terisi)`);
    }
    if (missingTeacher.length > 0) {
      parts.push(`Penilaian Sekolah oleh Guru (${teacherFilled}/7 terisi)`);
    }
    message = `${periodTitle} belum dapat diunduh ke PDF atau dicetak karena ${parts.join(' dan ')} belum lengkap. Harap lengkapi 7 kebiasaan baik di rumah (oleh wali murid) maupun di sekolah (oleh guru) terlebih dahulu.`;
  }

  return {
    canPrint,
    periodTitle,
    parentFilled,
    teacherFilled,
    missingParent,
    missingTeacher,
    message,
  };
}

export function resolveSigningTeacherName({
  period, // 'daily' | 'weekly' | 'monthly' | 'semester'
  student,
  studentReports = {},
  semesterEntry = null,
  selectedDay,
  weekDays = [],
  monthKey,
  classTeachers = [],
  fallbackName = '',
}) {
  const counts = new Map();
  let noteAuthor = '';

  const addFiller = (name, updatedAt) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    const ts = updatedAt ? new Date(updatedAt).getTime() || 0 : 0;
    const prev = counts.get(clean);
    if (!prev) {
      counts.set(clean, { count: 1, lastTs: ts });
    } else {
      counts.set(clean, { count: prev.count + 1, lastTs: Math.max(prev.lastTs, ts) });
    }
  };

  if (period === 'semester') {
    const habits = semesterEntry?.habits || {};
    for (const h of HABITS) {
      const tEntry = getHabitSourceEntry(habits, h.id, 'teacher');
      if (tEntry?.level > 0) addFiller(tEntry.filledBy, tEntry.updatedAt);
    }
    if (semesterEntry?.teacherNote?.trim() && semesterEntry?.teacherNoteBy?.trim()) {
      noteAuthor = semesterEntry.teacherNoteBy.trim();
    }
  } else if (period === 'daily') {
    const rep = studentReports[selectedDay];
    const habits = rep?.habits || {};
    for (const h of HABITS) {
      const tEntry = getHabitSourceEntry(habits, h.id, 'teacher');
      if (tEntry?.level > 0) addFiller(tEntry.filledBy, tEntry.updatedAt);
    }
    if (rep?.teacherNote?.trim() && rep?.teacherNoteBy?.trim()) {
      noteAuthor = rep.teacherNoteBy.trim();
    }
  } else if (period === 'weekly') {
    for (const wd of weekDays) {
      const rep = studentReports[wd.dateKey];
      if (!rep) continue;
      for (const h of HABITS) {
        const tEntry = getHabitSourceEntry(rep.habits, h.id, 'teacher');
        if (tEntry?.level > 0) addFiller(tEntry.filledBy, tEntry.updatedAt);
      }
      if (rep.teacherNote?.trim() && rep.teacherNoteBy?.trim()) {
        noteAuthor = rep.teacherNoteBy.trim();
      }
    }
  } else if (period === 'monthly') {
    const mk = monthKey || String(selectedDay || '').slice(0, 7);
    const monthEntries = Object.entries(studentReports)
      .filter(([dk]) => dk.startsWith(`${mk}-`))
      .sort(([a], [b]) => a.localeCompare(b));
    for (const [, rep] of monthEntries) {
      for (const h of HABITS) {
        const tEntry = getHabitSourceEntry(rep?.habits, h.id, 'teacher');
        if (tEntry?.level > 0) addFiller(tEntry.filledBy, tEntry.updatedAt);
      }
      if (rep?.teacherNote?.trim() && rep?.teacherNoteBy?.trim()) {
        noteAuthor = rep.teacherNoteBy.trim();
      }
    }
  }

  let chosen = '';
  if (counts.size > 0) {
    const ranked = Array.from(counts.entries()).sort(([nameA, a], [nameB, b]) => {
      if (b.count !== a.count) return b.count - a.count;
      const aIsNote = nameA === noteAuthor ? 1 : 0;
      const bIsNote = nameB === noteAuthor ? 1 : 0;
      if (bIsNote !== aIsNote) return bIsNote - aIsNote;
      return b.lastTs - a.lastTs;
    });
    chosen = ranked[0][0];
  } else if (noteAuthor) {
    chosen = noteAuthor;
  }

  const resolveFormalName = (rawName) => {
    const needle = String(rawName || '').trim().toLowerCase();
    if (!needle) return '';
    const match = classTeachers.find(
      (ct) =>
        String(ct.name || '').trim().toLowerCase() === needle ||
        String(ct.fullName || '').trim().toLowerCase() === needle
    );
    if (match) return String(match.fullName || match.name || '').trim();
    return String(rawName || '').trim();
  };

  if (chosen) {
    return resolveFormalName(chosen);
  }

  const onlyClassTeachers = classTeachers.filter(
    (ct) => ct.role === 'teacher' && (!ct.classGroup || ct.classGroup === student?.classGroup)
  );
  if (onlyClassTeachers.length === 1) {
    return String(onlyClassTeachers[0].fullName || onlyClassTeachers[0].name || '').trim();
  }
  if (fallbackName && !/^guru\s/i.test(fallbackName)) {
    return String(fallbackName).trim();
  }
  return '';
}

export function getDriveFolderStructure(semesterKey, classGroup) {
  const info = getSemesterInfo(semesterKey);
  const semWord = info.semNum === 2 ? 'Genap' : 'Ganjil';
  const semesterFolder = `Data 7 Kebiasaan Anak Indonesia Hebat Semester ${semWord} Tahun Ajaran ${info.academicYear}`;
  const classSuffix =
    String(classGroup || '')
      .replace(/^(tk|kelas)\s*/i, '')
      .trim() || 'Umum';
  const classFolder = `Data Anak Kelas ${classSuffix}`;
  return {
    semesterFolder,
    classFolder,
    folderPath: `${semesterFolder}/${classFolder}`,
  };
}

export function formatDrivePdfFilename(studentName, publishedDate = toDateKey(new Date())) {
  const safeName =
    String(studentName || 'Anak')
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9]/g, '') || 'Anak';
  return `${safeName}_${publishedDate}.pdf`;
}
