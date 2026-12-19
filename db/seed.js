import { hashPin } from '../auth.js';

const HABIT_IDS = [
  'bangun_pagi',
  'beribadah',
  'berolahraga',
  'makan_sehat',
  'gemar_belajar',
  'bermasyarakat',
  'tidur_cepat',
];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base, delta) {
  const d = new Date(base);
  d.setDate(d.getDate() + delta);
  return d;
}

function getWeekMonday(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function buildInitialData() {
  const today = new Date();
  const todayKey = toDateKey(today);
  const monday = getWeekMonday(today);

  const teacherPin = process.env.SEED_TEACHER_PIN || '654321';
  const parentPin = process.env.SEED_PARENT_PIN || '123456';

  const teacher = {
    id: 'teacher-rina',
    name: 'Bu Rina',
    fullName: 'Rina Marlina, S.Pd.',
    classGroup: 'TK B',
    phone: '081122334455',
  };

  const studentDefs = [
    { id: 'stu-01', name: 'Afnan Zeki Maulana', initials: 'AZ', parentName: 'Bapak Cecep', phone: '081234567890', abg: '#CFE2FF', afg: '#124A9C', mode: 'afnan' },
    { id: 'stu-02', name: 'Airin Kirana Aryanto', initials: 'AK', parentName: 'Ibu Dewi', phone: '081234567891', abg: '#FFD8C6', afg: '#9A3412', mode: 'complete' },
    { id: 'stu-03', name: 'Amanda Safitri', initials: 'AS', parentName: 'Bapak Hendra', phone: '081234567892', abg: '#E3D8FF', afg: '#5B2FB5', mode: 'partial4' },
    { id: 'stu-04', name: 'Bilqis Putri Widyustama', initials: 'BP', parentName: 'Ibu Sari', phone: '081234567893', abg: '#BDE9E7', afg: '#0B5F63', mode: 'attention' },
    { id: 'stu-05', name: 'Ceysa Salsabila Mecca', initials: 'CS', parentName: 'Ibu Maya', phone: '081234567894', abg: '#FFE7B0', afg: '#8A4B00', mode: 'complete' },
    { id: 'stu-06', name: 'Daffa Pratama Putra', initials: 'DP', parentName: 'Bapak Rudi', phone: '081234567895', abg: '#CDEBD6', afg: '#0B5D3B', mode: 'complete' },
    { id: 'stu-07', name: 'Farel Alif Ramadhan', initials: 'FA', parentName: 'Ibu Ningsih', phone: '081234567896', abg: '#D3D8F8', afg: '#2F3A9E', mode: 'complete' },
    { id: 'stu-08', name: 'Gendis Ayu Lestari', initials: 'GA', parentName: 'Bapak Agus', phone: '081234567897', abg: '#CFE2FF', afg: '#124A9C', mode: 'complete' },
    { id: 'stu-09', name: 'Hafizul Karim', initials: 'HK', parentName: 'Ibu Lina', phone: '081234567898', abg: '#FFE7B0', afg: '#8A4B00', mode: 'complete' },
    { id: 'stu-10', name: 'Intan Nurul Aini', initials: 'IN', parentName: 'Ibu Fitria', phone: '081234567899', abg: '#FFD8C6', afg: '#9A3412', mode: 'complete' },
    { id: 'stu-11', name: 'Kanza Azahra', initials: 'KA', parentName: 'Bapak Yanto', phone: '081234567800', abg: '#E3D8FF', afg: '#5B2FB5', mode: 'complete' },
    { id: 'stu-12', name: 'Luthfi Hakim', initials: 'LH', parentName: 'Ibu Ratna', phone: '081234567801', abg: '#BDE9E7', afg: '#0B5F63', mode: 'complete' },
    { id: 'stu-13', name: 'Nadia Khairunnisa', initials: 'NK', parentName: 'Bapak Dedi', phone: '081234567802', abg: '#CDEBD6', afg: '#0B5D3B', mode: 'complete' },
    { id: 'stu-14', name: 'Rafa Aditya Nugraha', initials: 'RA', parentName: 'Ibu Wulan', phone: '081234567803', abg: '#D3D8F8', afg: '#2F3A9E', mode: 'partial3' },
    { id: 'stu-15', name: 'Syifa Aulia Rahma', initials: 'SA', parentName: 'Bapak Iman', phone: '081234567804', abg: '#CFE2FF', afg: '#124A9C', mode: 'complete' },
    { id: 'stu-16', name: 'Zakiya Mutiara', initials: 'ZM', parentName: 'Ibu Santi', phone: '081234567805', abg: '#FFD8C6', afg: '#9A3412', mode: 'attention' },
  ];

  const reports = {};

  function setDayReport(studentId, dateKey, levelsObj, teacherNote = '', filledBy = teacher.name) {
    if (!reports[studentId]) reports[studentId] = {};
    const habits = {};
    for (const hid of HABIT_IDS) {
      if (levelsObj[hid] && levelsObj[hid] > 0) {
        habits[hid] = {
          level: levelsObj[hid],
          note: levelsObj[`${hid}_note`] || '',
          photo: '',
          filledBy: levelsObj[`${hid}_by`] || filledBy,
        };
      }
    }
    reports[studentId][dateKey] = {
      habits,
      teacherNote,
    };
  }

  // Seed 14 hari terakhir untuk semua siswa
  for (const s of studentDefs) {
    for (let offset = -13; offset <= 0; offset++) {
      const d = addDays(today, offset);
      const dk = toDateKey(d);
      if (dk === todayKey) {
        if (s.mode === 'afnan') {
          setDayReport(
            s.id,
            dk,
            {
              bangun_pagi: 4,
              bangun_pagi_by: 'Bapak Cecep',
              beribadah: 3,
              berolahraga: 4,
              makan_sehat: 3,
              gemar_belajar: 2,
              gemar_belajar_note: 'Afnan bertanya tentang hewan di buku cerita.',
            },
            'Afnan semangat belajar dan mau berbagi mainan hari ini.'
          );
        } else if (s.mode === 'complete') {
          setDayReport(
            s.id,
            dk,
            {
              bangun_pagi: 4,
              beribadah: 4,
              berolahraga: 3,
              makan_sehat: 4,
              gemar_belajar: 3,
              bermasyarakat: 4,
              tidur_cepat: 3,
            },
            `${s.name.split(' ')[0]} ceria dan aktif mengikuti kegiatan hari ini.`
          );
        } else if (s.mode === 'partial4') {
          setDayReport(
            s.id,
            dk,
            {
              bangun_pagi: 3,
              beribadah: 3,
              berolahraga: 2,
              makan_sehat: 3,
            },
            'Amanda sudah mulai percaya diri saat senam pagi.'
          );
        } else if (s.mode === 'partial3') {
          setDayReport(
            s.id,
            dk,
            {
              bangun_pagi: 3,
              beribadah: 2,
              berolahraga: 3,
            },
            'Rafa senang bermain balok bersama teman.'
          );
        } else if (s.mode === 'attention') {
          setDayReport(s.id, dk, {}, '');
        }
      } else {
        const dayIndex = (d.getDay() + 6) % 7; // 0=Mon..6=Sun
        const baseLevel = s.mode === 'attention' ? 2 : 3;
        setDayReport(
          s.id,
          dk,
          {
            bangun_pagi: dayIndex % 3 === 2 ? 3 : 4,
            beribadah: dayIndex % 4 === 1 ? 2 : 4,
            berolahraga: dayIndex % 5 === 0 ? 2 : 4,
            makan_sehat: dayIndex % 4 === 3 ? 2 : baseLevel,
            gemar_belajar: dayIndex % 3 === 0 ? 2 : 3,
            bermasyarakat: dayIndex % 4 === 2 ? 2 : baseLevel,
            tidur_cepat: s.mode === 'afnan' ? (dayIndex % 2 === 0 ? 2 : 3) : baseLevel,
          },
          s.id === 'stu-01'
            ? 'Afnan makin berani bercerita di depan teman. Yuk, biasakan tidur lebih cepat di rumah.'
            : `${s.name.split(' ')[0]} mengikuti kegiatan dengan penuh semangat.`
        );
      }
    }
  }

  // Lengkapi Senin..Sabtu minggu berjalan untuk Afnan
  for (let i = 0; i < 6; i++) {
    const d = addDays(monday, i);
    const dk = toDateKey(d);
    if (dk < todayKey && (!reports['stu-01'] || !reports['stu-01'][dk])) {
      setDayReport('stu-01', dk, {
        bangun_pagi: 4,
        beribadah: 3,
        berolahraga: 4,
        makan_sehat: 3,
        gemar_belajar: 3,
        bermasyarakat: 3,
        tidur_cepat: 2,
      });
    }
  }

  const messages = [
    {
      id: 'msg-1',
      studentId: 'stu-01',
      senderRole: 'teacher',
      senderName: 'Bu Rina',
      text: "Assalamu'alaikum Bapak Cecep, Afnan hari ini sangat antusias saat membaca buku cerita bergambar dan mau berbagi mainan dengan teman.",
      createdAt: addDays(today, -1).toISOString(),
    },
    {
      id: 'msg-2',
      studentId: 'stu-01',
      senderRole: 'parent',
      senderName: 'Bapak Cecep',
      text: "Wa'alaikumussalam Bu Rina, alhamdulillah terima kasih kabarnya. Di rumah Afnan juga sudah bangun pagi sendiri tanpa dibangunkan.",
      createdAt: new Date(today.getTime() - 3600 * 1000 * 3).toISOString(),
    },
    {
      id: 'msg-3',
      studentId: 'stu-04',
      senderRole: 'teacher',
      senderName: 'Bu Rina',
      text: "Assalamu'alaikum Ibu Sari, hari ini Bilqis agak pendiam di kelas. Mohon info bagaimana tidurnya semalam di rumah ya Bu.",
      createdAt: new Date(today.getTime() - 3600 * 1000 * 2).toISOString(),
    },
  ];

  return {
    school: {
      name: 'TK IT Ar-Rahman Al-Ikhlas Sindangkerta',
      npsn: '70062732',
      classGroup: 'TK B',
    },
    teacher,
    teacherPin,
    parentPin,
    studentDefs,
    reports,
    messages,
  };
}

/**
 * Mengisi data awal. Wajib dipanggil dengan client yang sudah berada dalam transaksi.
 */
export async function seedDatabase(client) {
  const data = buildInitialData();
  const { school, teacher, teacherPin, parentPin, studentDefs, reports, messages } = data;
  const teacherPinHash = hashPin(teacherPin);
  const parentPinHash = hashPin(parentPin);

  const adminPin = process.env.SEED_ADMIN_PIN || '111005';
  const adminPinHash = hashPin(adminPin);

  const schoolRes = await client.query(
      'INSERT INTO schools (name, npsn) VALUES ($1, $2) RETURNING id',
      [school.name, school.npsn]
    );
    const schoolId = schoolRes.rows[0].id;

    await client.query(
      `INSERT INTO admins (id, school_id, name, full_name, role, phone, pin_hash, is_active)
       VALUES ($1, $2, $3, $4, 'admin', $5, $6, TRUE)`,
      ['admin-1', schoolId, 'Admin Sekolah', 'Administrator TK IT Ar-Rahman Al-Ikhlas', '089629673856', adminPinHash]
    );

    await client.query(
      `INSERT INTO teachers (id, school_id, name, full_name, role, class_group, phone, pin_hash)
       VALUES ($1, $2, $3, $4, 'teacher', $5, $6, $7)`,
      [teacher.id, schoolId, teacher.name, teacher.fullName, teacher.classGroup, teacher.phone, teacherPinHash]
    );

    for (const s of studentDefs) {
      await client.query(
        `INSERT INTO students
          (id, school_id, name, initials, class_group, parent_name, phone, pin_hash, abg, afg, attention)
         VALUES ($1, $2, $3, $4, $10, $5, $6, $7, $8, $9, $11)`,
        [
          s.id,
          schoolId,
          s.name,
          s.initials,
          s.parentName,
          s.phone,
          parentPinHash,
          s.abg,
          s.afg,
          school.classGroup,
          s.mode === 'attention',
        ]
      );
    }

    for (const [studentId, days] of Object.entries(reports)) {
      for (const [dateKey, day] of Object.entries(days)) {
        await client.query(
          'INSERT INTO day_reports (student_id, date, teacher_note) VALUES ($1, $2::date, $3)',
          [studentId, dateKey, day.teacherNote || '']
        );
        for (const [habitId, h] of Object.entries(day.habits)) {
          const filledBy = h.filledBy || teacher.name;
          const isParent = studentDefs.some((st) => st.id === studentId && st.parentName === filledBy);
          await client.query(
            `INSERT INTO report_habits (student_id, date, habit_id, source, level, note, photo, filled_by)
             VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8)`,
            [studentId, dateKey, habitId, isParent ? 'parent' : 'teacher', h.level, h.note || '', h.photo || '', filledBy]
          );
        }
      }
    }

    for (const m of messages) {
      await client.query(
        `INSERT INTO messages (id, student_id, sender_role, sender_name, text, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [m.id, m.studentId, m.senderRole, m.senderName, m.text, m.createdAt]
      );
    }
  return { schoolId: true };
}

export async function seedDefaultAdmin(client) {
  const { rows } = await client.query('SELECT id FROM schools ORDER BY id ASC LIMIT 1');
  if (rows.length === 0) return;
  const schoolId = rows[0].id;
  const adminPin = process.env.SEED_ADMIN_PIN || '111005';
  await client.query(
    `INSERT INTO admins (id, school_id, name, full_name, role, phone, pin_hash, is_active)
     VALUES ($1, $2, $3, $4, 'admin', $5, $6, TRUE)
     ON CONFLICT (id) DO NOTHING`,
    ['admin-1', schoolId, 'Admin Sekolah', 'Administrator TK IT Ar-Rahman Al-Ikhlas', '089629673856', hashPin(adminPin)]
  );
}
