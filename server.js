import dotenv from 'dotenv';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { closeDb, initDb, query, withTransaction } from './db/index.js';
import { hashPin, verifyPin } from './auth.js';

dotenv.config({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const LOG_DIR = path.join(__dirname, 'logs');
const ERROR_LOG = path.join(LOG_DIR, 'server-error.log');

function logError(context, err) {
  const detail = err?.stack || String(err);
  const line = `[${new Date().toISOString()}] ${context}\n${detail}\n\n`;
  console.error(`[server] ${context}:`, err?.message || err);
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(ERROR_LOG, line, 'utf-8');
  } catch {
    // abaikan kegagalan menulis log
  }
}

const DB_CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  '08000',
  '08001',
  '08003',
  '08006',
  '28P01',
  '3D000',
  '42P01',
  '57P01',
  '57P02',
  '57P03',
]);
const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_DAYS = Number(process.env.SESSION_TTL_DAYS || 30);
const MAX_BODY_BYTES = Number(process.env.MAX_BODY_BYTES || 8 * 1024 * 1024);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const HABIT_IDS = new Set([
  'bangun_pagi',
  'beribadah',
  'berolahraga',
  'makan_sehat',
  'gemar_belajar',
  'bermasyarakat',
  'tidur_cepat',
]);

const MAX_NOTE_LENGTH = 2000;
const MAX_TEACHER_NOTE_LENGTH = 4000;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_PHOTO_CHARS = 6_000_000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Helper validasi & konversi
// ---------------------------------------------------------------------------

function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function cleanPhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidPhone(value) {
  return /^\d{8,15}$/.test(value);
}

function isValidPin(value) {
  return typeof value === 'string' && /^\d{6}$/.test(value.trim());
}

function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function assertString(value, field, { max = 500, allowEmpty = true } = {}) {
  if (value === undefined || value === null) {
    if (allowEmpty) return '';
    throw new HttpError(400, `${field} wajib diisi.`);
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} tidak valid.`);
  if (!allowEmpty && !value.trim()) throw new HttpError(400, `${field} wajib diisi.`);
  if (value.length > max) throw new HttpError(400, `${field} terlalu panjang (maks ${max} karakter).`);
  return value;
}

function toSafeStudent(row) {
  return {
    id: row.id,
    name: row.name,
    initials: row.initials,
    classGroup: row.class_group,
    parentName: row.parent_name,
    phone: row.phone,
    abg: row.abg,
    afg: row.afg,
    photo: row.photo || '',
    attention: Boolean(row.attention),
    reminderTime: row.reminder_time,
    reminderEnabled: Boolean(row.reminder_enabled),
  };
}

function toMessage(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    text: row.text,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
  };
}

function makeInitials(name) {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

// ---------------------------------------------------------------------------
// HTTP helper
// ---------------------------------------------------------------------------

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(),
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let finished = false;

    const fail = (status, message) => {
      if (finished) return;
      finished = true;
      reject(new HttpError(status, message));
    };

    req.on('data', (chunk) => {
      if (finished) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        fail(413, `Payload terlalu besar (maks ${Math.round(MAX_BODY_BYTES / 1024 / 1024)} MB).`);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (finished) return;
      finished = true;
      if (chunks.length === 0) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(new HttpError(400, 'Format JSON tidak valid.'));
      }
    });
    req.on('error', (err) => fail(400, err.message || 'Gagal membaca permintaan.'));
  });
}

// ---------------------------------------------------------------------------
// Rate limit login sederhana (in-memory, per IP + role + nomor HP)
// ---------------------------------------------------------------------------

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const loginAttempts = new Map();

function getAttemptKey(req, role, phone) {
  const ip = req.socket?.remoteAddress || 'unknown';
  return `${ip}|${role}|${phone}`;
}

function isLoginBlocked(key) {
  const rec = loginAttempts.get(key);
  if (!rec) return false;
  if (Date.now() > rec.resetAt) {
    loginAttempts.delete(key);
    return false;
  }
  return rec.count >= LOGIN_MAX_FAILURES;
}

function recordLoginFailure(key) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || now > rec.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    rec.count += 1;
  }
  if (loginAttempts.size > 5000) {
    for (const [k, v] of loginAttempts) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }
}

// ---------------------------------------------------------------------------
// Sesi (tersimpan di PostgreSQL)
// ---------------------------------------------------------------------------

async function createSession(role, userId, classGroup) {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await query(
    `INSERT INTO sessions (token, role, user_id, class_group, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [token, role, userId, classGroup || null, expiresAt]
  );
  return token;
}

function getBearerToken(req) {
  const auth = req.headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

async function getSession(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  const { rows } = await query(
    `SELECT token, role, user_id, class_group
     FROM sessions
     WHERE token = $1 AND expires_at > now()`,
    [token]
  );
  if (rows.length === 0) return null;
  const s = rows[0];
  return { token: s.token, role: s.role, userId: s.user_id, classGroup: s.class_group };
}

async function requireSession(req) {
  const session = await getSession(req);
  if (!session) throw new HttpError(401, 'Sesi berakhir. Silakan masuk kembali.');
  return session;
}

// ---------------------------------------------------------------------------
// Otorisasi siswa
// ---------------------------------------------------------------------------

async function getAuthorizedStudent(session, studentId) {
  if (typeof studentId !== 'string' || !studentId) throw new HttpError(400, 'Data anak tidak valid.');
  const { rows } = await query(
    `SELECT s.*, sc.name AS school_name, sc.npsn AS school_npsn
     FROM students s
     JOIN schools sc ON sc.id = s.school_id
     WHERE s.id = $1`,
    [studentId]
  );
  const student = rows[0];
  if (!student) throw new HttpError(404, 'Data anak tidak ditemukan.');

  if (session.role === 'parent') {
    if (session.userId !== student.id) throw new HttpError(403, 'Akses ditolak.');
    return student;
  }

  const teacher = await getTeacher(session.userId);
  if (!teacher) throw new HttpError(403, 'Akses ditolak.');
  if (teacher.school_id !== student.school_id || teacher.class_group !== student.class_group) {
    throw new HttpError(403, 'Akses ditolak.');
  }
  return student;
}

async function getTeacher(teacherId) {
  const { rows } = await query(
    `SELECT t.*, sc.name AS school_name, sc.npsn AS school_npsn
     FROM teachers t
     JOIN schools sc ON sc.id = t.school_id
     WHERE t.id = $1`,
    [teacherId]
  );
  return rows[0] || null;
}

async function getAllowedStudents(session) {
  if (session.role === 'parent') {
    const { rows } = await query('SELECT * FROM students WHERE id = $1', [session.userId]);
    return new Map(rows.map((r) => [r.id, r]));
  }
  const teacher = await getTeacher(session.userId);
  if (!teacher) return new Map();
  const { rows } = await query(
    'SELECT * FROM students WHERE school_id = $1 AND class_group = $2',
    [teacher.school_id, teacher.class_group]
  );
  return new Map(rows.map((r) => [r.id, r]));
}

// ---------------------------------------------------------------------------
// Laporan
// ---------------------------------------------------------------------------

async function getDayEntry(client, studentId, dateKey) {
  const dayRes = await client.query(
    `SELECT teacher_note, updated_at
     FROM day_reports
     WHERE student_id = $1 AND date = $2::date`,
    [studentId, dateKey]
  );

  if (dayRes.rows.length === 0) {
    return { habits: {}, teacherNote: '', updatedAt: new Date().toISOString() };
  }

  const habitRes = await client.query(
    `SELECT habit_id, level, note, photo, filled_by, updated_at
     FROM report_habits
     WHERE student_id = $1 AND date = $2::date`,
    [studentId, dateKey]
  );

  const habits = {};
  for (const row of habitRes.rows) {
    habits[row.habit_id] = {
      level: Number(row.level),
      note: row.note || '',
      photo: row.photo || '',
      filledBy: row.filled_by || '',
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : new Date(row.updated_at).toISOString(),
    };
  }

  const day = dayRes.rows[0];
  return {
    habits,
    teacherNote: day.teacher_note || '',
    updatedAt: day.updated_at instanceof Date ? day.updated_at.toISOString() : new Date(day.updated_at).toISOString(),
  };
}

async function buildReports(studentIds) {
  const reports = {};
  for (const sid of studentIds) reports[sid] = {};
  if (studentIds.length === 0) return reports;

  const { rows } = await query(
    `SELECT dr.student_id,
            to_char(dr.date, 'YYYY-MM-DD') AS date_key,
            dr.teacher_note,
            dr.updated_at AS day_updated_at,
            rh.habit_id,
            rh.level,
            rh.note,
            rh.photo,
            rh.filled_by,
            rh.updated_at AS habit_updated_at
     FROM day_reports dr
     LEFT JOIN report_habits rh
       ON rh.student_id = dr.student_id AND rh.date = dr.date
     WHERE dr.student_id = ANY($1::text[])
     ORDER BY dr.student_id, dr.date`,
    [studentIds]
  );

  for (const row of rows) {
    if (!reports[row.student_id]) reports[row.student_id] = {};
    if (!reports[row.student_id][row.date_key]) {
      reports[row.student_id][row.date_key] = {
        habits: {},
        teacherNote: row.teacher_note || '',
        updatedAt:
          row.day_updated_at instanceof Date
            ? row.day_updated_at.toISOString()
            : new Date(row.day_updated_at).toISOString(),
      };
    }
    if (row.habit_id) {
      reports[row.student_id][row.date_key].habits[row.habit_id] = {
        level: Number(row.level),
        note: row.note || '',
        photo: row.photo || '',
        filledBy: row.filled_by || '',
        updatedAt:
          row.habit_updated_at instanceof Date
            ? row.habit_updated_at.toISOString()
            : new Date(row.habit_updated_at).toISOString(),
      };
    }
  }

  return reports;
}

function validateReportFields(payload, { requireHabit = false } = {}) {
  const { studentId, date, habitId } = payload;
  if (typeof studentId !== 'string' || !studentId) throw new HttpError(400, 'Data anak wajib diisi.');
  if (!isValidDateKey(date)) throw new HttpError(400, 'Format tanggal tidak valid (YYYY-MM-DD).');

  const hasHabit = habitId !== undefined && habitId !== null && habitId !== '';
  if (hasHabit) {
    if (!HABIT_IDS.has(habitId)) throw new HttpError(400, 'Kebiasaan tidak dikenal.');
  } else if (requireHabit) {
    throw new HttpError(400, 'Kebiasaan wajib diisi.');
  }

  let level = 0;
  let note = '';
  let photo = '';
  if (hasHabit) {
    level = Number(payload.level);
    if (!Number.isInteger(level) || level < 0 || level > 4) {
      throw new HttpError(400, 'Level harus berupa angka bulat 0 sampai 4.');
    }
    note = assertString(payload.note, 'Catatan', { max: MAX_NOTE_LENGTH });
    photo = assertString(payload.photo, 'Foto', { max: MAX_PHOTO_CHARS });
  }

  const hasTeacherNote = payload.teacherNote !== undefined && payload.teacherNote !== null;
  const teacherNote = hasTeacherNote
    ? assertString(payload.teacherNote, 'Catatan guru', { max: MAX_TEACHER_NOTE_LENGTH })
    : undefined;

  return { studentId, date, habitId: hasHabit ? habitId : null, level, note, photo, teacherNote, hasTeacherNote };
}

async function applyReportEntry(client, { session, student, fields }) {
  const { studentId, date, habitId, level, note, photo, teacherNote, hasTeacherNote } = fields;

  await client.query(
    `INSERT INTO day_reports (student_id, date, teacher_note)
     VALUES ($1, $2::date, '')
     ON CONFLICT (student_id, date) DO NOTHING`,
    [studentId, date]
  );

  // Catatan guru hanya boleh diubah oleh guru; wali murid tidak bisa menimpanya lewat API.
  if (session.role === 'teacher' && hasTeacherNote) {
    await client.query(
      `UPDATE day_reports SET teacher_note = $3, updated_at = now()
       WHERE student_id = $1 AND date = $2::date`,
      [studentId, date, teacherNote]
    );
  }

  if (habitId) {
    if (level > 0) {
      const filledBy = session.role === 'teacher' ? session.actorName : student.parent_name || 'Wali Murid';
      await client.query(
        `INSERT INTO report_habits (student_id, date, habit_id, level, note, photo, filled_by, updated_at)
         VALUES ($1, $2::date, $3, $4, $5, $6, $7, now())
         ON CONFLICT (student_id, date, habit_id)
         DO UPDATE SET
           level = EXCLUDED.level,
           note = EXCLUDED.note,
           photo = EXCLUDED.photo,
           filled_by = EXCLUDED.filled_by,
           updated_at = now()`,
        [studentId, date, habitId, level, note, photo, filledBy]
      );
    } else {
      await client.query(
        'DELETE FROM report_habits WHERE student_id = $1 AND date = $2::date AND habit_id = $3',
        [studentId, date, habitId]
      );
    }
  }

  await client.query(
    'UPDATE day_reports SET updated_at = now() WHERE student_id = $1 AND date = $2::date',
    [studentId, date]
  );
}

// ---------------------------------------------------------------------------
// Static file serving (dist/)
// ---------------------------------------------------------------------------

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('API E-Laporan TK IT Ar-Rahman Al-Ikhlas aktif. Jalankan npm run build atau npm run dev.');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad Request');
  }

  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '');
  let filePath = path.resolve(DIST_DIR, rel);

  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // Jangan fallback ke index.html untuk aset yang hilang (mis. .js/.css/.png)
    if (path.extname(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    filePath = path.join(DIST_DIR, 'index.html');
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(filePath).pipe(res);
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

async function handleLogin(req, res) {
  const body = await readJsonBody(req);
  const role = body.role;
  const phone = cleanPhone(body.phone);
  const pin = String(body.pin ?? '').trim();

  if (role !== 'teacher' && role !== 'parent') {
    throw new HttpError(400, 'Peran masuk tidak valid.');
  }
  if (!phone || !pin) {
    throw new HttpError(400, 'Nomor HP dan PIN wajib diisi.');
  }

  const attemptKey = getAttemptKey(req, role, phone);
  if (isLoginBlocked(attemptKey)) {
    throw new HttpError(429, 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.');
  }

  if (role === 'teacher') {
    const { rows } = await query(
      `SELECT t.*, sc.name AS school_name, sc.npsn AS school_npsn
       FROM teachers t
       JOIN schools sc ON sc.id = t.school_id
       WHERE t.phone = $1`,
      [phone]
    );
    const teacher = rows[0];
    if (!teacher || !verifyPin(pin, teacher.pin_hash)) {
      recordLoginFailure(attemptKey);
      throw new HttpError(401, 'Nomor HP atau PIN guru tidak cocok.');
    }
    loginAttempts.delete(attemptKey);
    const token = await createSession('teacher', teacher.id, teacher.class_group);
    return sendJson(res, 200, {
      token,
      user: {
        id: teacher.id,
        role: 'teacher',
        name: teacher.name,
        fullName: teacher.full_name,
        classGroup: teacher.class_group,
        phone: teacher.phone,
      },
      school: { name: teacher.school_name, npsn: teacher.school_npsn, classGroup: teacher.class_group },
    });
  }

  const { rows } = await query(
    `SELECT s.*, sc.name AS school_name, sc.npsn AS school_npsn
     FROM students s
     JOIN schools sc ON sc.id = s.school_id
     WHERE s.phone = $1`,
    [phone]
  );
  const student = rows[0];
  if (!student || !verifyPin(pin, student.pin_hash)) {
    recordLoginFailure(attemptKey);
    throw new HttpError(401, 'Nomor HP atau PIN wali murid tidak cocok.');
  }
  loginAttempts.delete(attemptKey);
  const token = await createSession('parent', student.id, student.class_group);
  return sendJson(res, 200, {
    token,
    user: {
      id: student.id,
      role: 'parent',
      name: student.parent_name,
      studentId: student.id,
      classGroup: student.class_group,
      phone: student.phone,
    },
    school: { name: student.school_name, npsn: student.school_npsn, classGroup: student.class_group },
  });
}

async function handleBootstrap(req, res) {
  const session = await requireSession(req);

  if (session.role === 'parent') {
    const { rows } = await query(
      `SELECT s.*, sc.name AS school_name, sc.npsn AS school_npsn
       FROM students s
       JOIN schools sc ON sc.id = s.school_id
       WHERE s.id = $1`,
      [session.userId]
    );
    const student = rows[0];
    if (!student) throw new HttpError(404, 'Data anak tidak ditemukan.');

    const teacherRes = await query(
      `SELECT name FROM teachers
       WHERE school_id = $1 AND class_group = $2
       ORDER BY created_at ASC LIMIT 1`,
      [student.school_id, student.class_group]
    );
    const teacherName = teacherRes.rows[0]?.name || 'Guru';
    const safeStudent = toSafeStudent(student);
    const reports = await buildReports([student.id]);
    const messagesRes = await query(
      'SELECT * FROM messages WHERE student_id = $1 ORDER BY created_at ASC',
      [student.id]
    );

    return sendJson(res, 200, {
      school: {
        name: student.school_name,
        npsn: student.school_npsn,
        classGroup: student.class_group,
      },
      teacherName,
      students: [safeStudent],
      reports,
      messages: messagesRes.rows.map(toMessage),
    });
  }

  const teacher = await getTeacher(session.userId);
  if (!teacher) throw new HttpError(404, 'Data guru tidak ditemukan.');

  const studentsRes = await query(
    `SELECT * FROM students
     WHERE school_id = $1 AND class_group = $2
     ORDER BY name ASC`,
    [teacher.school_id, teacher.class_group]
  );
  const students = studentsRes.rows.map(toSafeStudent);
  const studentIds = students.map((s) => s.id);
  const reports = await buildReports(studentIds);

  let messages = [];
  if (studentIds.length > 0) {
    const messagesRes = await query(
      'SELECT * FROM messages WHERE student_id = ANY($1::text[]) ORDER BY created_at ASC',
      [studentIds]
    );
    messages = messagesRes.rows.map(toMessage);
  }

  return sendJson(res, 200, {
    school: {
      name: teacher.school_name,
      npsn: teacher.school_npsn,
      classGroup: teacher.class_group,
    },
    teacherName: teacher.name,
    students,
    reports,
    messages,
  });
}

async function handleSaveReport(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const fields = validateReportFields(body);
  if (!fields.habitId && !fields.hasTeacherNote) {
    throw new HttpError(400, 'Tidak ada data yang dikirim.');
  }

  const student = await getAuthorizedStudent(session, fields.studentId);
  if (session.role === 'teacher') {
    const teacher = await getTeacher(session.userId);
    session.actorName = teacher?.name || 'Guru';
  }

  const dayEntry = await withTransaction(async (client) => {
    await applyReportEntry(client, { session, student, fields });
    return getDayEntry(client, fields.studentId, fields.date);
  });

  return sendJson(res, 200, { ok: true, dayEntry });
}

async function handleBatchReports(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const items = Array.isArray(body.items) ? body.items : null;
  if (!items) throw new HttpError(400, 'Format sinkronisasi tidak valid.');
  if (items.length > 500) throw new HttpError(400, 'Terlalu banyak item dalam satu sinkronisasi (maks 500).');

  const allowed = await getAllowedStudents(session);
  if (session.role === 'teacher') {
    const teacher = await getTeacher(session.userId);
    session.actorName = teacher?.name || 'Guru';
  }

  const normalized = [];
  for (const raw of items) {
    const item = raw && typeof raw === 'object' ? raw : {};
    const fields = validateReportFields(item, { requireHabit: true });
    if (!allowed.has(fields.studentId)) continue; // lewati item yang bukan hak sesi ini
    normalized.push({ fields, student: allowed.get(fields.studentId) });
  }

  if (normalized.length > 0) {
    await withTransaction(async (client) => {
      for (const { fields, student } of normalized) {
        await applyReportEntry(client, { session, student, fields });
      }
    });
  }

  return sendJson(res, 200, { ok: true, synced: normalized.length, skipped: items.length - normalized.length });
}

async function handleSendMessage(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const studentId = body.studentId;
  const text = assertString(body.text, 'Pesan', { max: MAX_MESSAGE_LENGTH, allowEmpty: false }).trim();
  if (!text) throw new HttpError(400, 'Pesan tidak boleh kosong.');

  const student = await getAuthorizedStudent(session, studentId);
  let senderName;
  if (session.role === 'teacher') {
    const teacher = await getTeacher(session.userId);
    senderName = teacher?.name || 'Guru';
  } else {
    senderName = student.parent_name || 'Wali Murid';
  }

  const id = `msg-${crypto.randomUUID()}`;
  const { rows } = await query(
    `INSERT INTO messages (id, student_id, sender_role, sender_name, text)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [id, studentId, session.role, senderName, text]
  );

  return sendJson(res, 200, { ok: true, message: toMessage(rows[0]) });
}

async function handleAddStudent(req, res) {
  const session = await requireSession(req);
  if (session.role !== 'teacher') throw new HttpError(403, 'Hanya guru yang dapat menambah data anak.');

  const body = await readJsonBody(req);
  const name = assertString(body.name, 'Nama anak', { max: 120, allowEmpty: false }).trim();
  const parentName = assertString(body.parentName, 'Nama wali', { max: 120, allowEmpty: false }).trim();
  const phone = cleanPhone(body.phone);
  const pin = String(body.pin ?? '').trim();

  if (!isValidPhone(phone)) throw new HttpError(400, 'Nomor HP wali tidak valid (8-15 digit angka).');
  if (!isValidPin(pin)) throw new HttpError(400, 'PIN harus 6 angka.');

  const teacher = await getTeacher(session.userId);
  if (!teacher) throw new HttpError(403, 'Akses ditolak.');

  const dup = await query(
    `SELECT 1 FROM students WHERE phone = $1
     UNION ALL
     SELECT 1 FROM teachers WHERE phone = $1
     LIMIT 1`,
    [phone]
  );
  if (dup.rows.length > 0) throw new HttpError(409, 'Nomor HP sudah terdaftar.');

  const palettes = [
    ['#CFE2FF', '#124A9C'],
    ['#FFD8C6', '#9A3412'],
    ['#E3D8FF', '#5B2FB5'],
    ['#BDE9E7', '#0B5F63'],
    ['#FFE7B0', '#8A4B00'],
    ['#CDEBD6', '#0B5D3B'],
  ];
  const countRes = await query('SELECT count(*)::int AS n FROM students WHERE school_id = $1', [teacher.school_id]);
  const pal = palettes[countRes.rows[0].n % palettes.length];

  const newStudent = {
    id: `stu-${crypto.randomUUID()}`,
    school_id: teacher.school_id,
    name,
    initials: makeInitials(name),
    class_group: teacher.class_group,
    parent_name: parentName,
    phone,
    pin_hash: hashPin(pin),
    abg: pal[0],
    afg: pal[1],
  };

  try {
    const { rows } = await query(
      `INSERT INTO students
        (id, school_id, name, initials, class_group, parent_name, phone, pin_hash, abg, afg)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        newStudent.id,
        newStudent.school_id,
        newStudent.name,
        newStudent.initials,
        newStudent.class_group,
        newStudent.parent_name,
        newStudent.phone,
        newStudent.pin_hash,
        newStudent.abg,
        newStudent.afg,
      ]
    );
    return sendJson(res, 200, { ok: true, student: toSafeStudent(rows[0]) });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Nomor HP sudah terdaftar.');
    throw err;
  }
}

async function handleUpdateStudent(req, res, studentId) {
  const session = await requireSession(req);
  if (!studentId) throw new HttpError(400, 'Data anak tidak valid.');
  const student = await getAuthorizedStudent(session, studentId);
  const patch = await readJsonBody(req);

  const updates = [];
  const params = [];
  const setField = (column, value) => {
    params.push(value);
    updates.push(`${column} = $${params.length}`);
  };

  const allowedCommon = ['photo', 'reminderTime', 'reminderEnabled'];
  const allowedTeacher = ['attention', 'pin', 'parentName', 'phone', 'name'];

  for (const field of Object.keys(patch)) {
    const value = patch[field];
    const isTeacherOnly = allowedTeacher.includes(field);
    if (!allowedCommon.includes(field) && !(session.role === 'teacher' && isTeacherOnly)) {
      continue;
    }
    if (value === undefined) continue;

    switch (field) {
      case 'photo': {
        const photo = assertString(value, 'Foto', { max: MAX_PHOTO_CHARS });
        setField('photo', photo);
        break;
      }
      case 'reminderTime': {
        if (!isValidTime(value)) throw new HttpError(400, 'Format jam pengingat tidak valid (HH:MM).');
        setField('reminder_time', value);
        break;
      }
      case 'reminderEnabled': {
        if (typeof value !== 'boolean') throw new HttpError(400, 'Nilai pengingat tidak valid.');
        setField('reminder_enabled', value);
        break;
      }
      case 'attention': {
        if (typeof value !== 'boolean') throw new HttpError(400, 'Nilai perhatian tidak valid.');
        setField('attention', value);
        break;
      }
      case 'pin': {
        const pin = String(value ?? '').trim();
        if (!isValidPin(pin)) throw new HttpError(400, 'PIN harus 6 angka.');
        setField('pin_hash', hashPin(pin));
        break;
      }
      case 'parentName': {
        const v = assertString(value, 'Nama wali', { max: 120, allowEmpty: false }).trim();
        setField('parent_name', v);
        break;
      }
      case 'phone': {
        const phone = cleanPhone(value);
        if (!isValidPhone(phone)) throw new HttpError(400, 'Nomor HP tidak valid (8-15 digit angka).');
        setField('phone', phone);
        break;
      }
      case 'name': {
        const v = assertString(value, 'Nama anak', { max: 120, allowEmpty: false }).trim();
        setField('name', v);
        setField('initials', makeInitials(v));
        break;
      }
      default:
        break;
    }
  }

  if (updates.length === 0) throw new HttpError(400, 'Tidak ada perubahan yang dikirim.');

  params.push(student.id);
  const sql = `UPDATE students SET ${updates.join(', ')}, updated_at = now()
               WHERE id = $${params.length} RETURNING *`;

  try {
    const { rows } = await query(sql, params);
    return sendJson(res, 200, { ok: true, student: toSafeStudent(rows[0]) });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Nomor HP sudah terdaftar.');
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

// Dipakai oleh server lokal (server.js) maupun Serverless Function Vercel (api/[...path].js).
// Inisialisasi DB (skema + seed) dilakukan sekali secara lazy dan aman untuk cold start.
let dbReadyPromise = null;
export function ensureDb() {
  if (!dbReadyPromise) {
    dbReadyPromise = initDb({ seed: true }).catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

export async function handleRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    if (pathname.startsWith('/api/')) {
      await ensureDb();

      if (pathname === '/api/health' && req.method === 'GET') {
        await query('SELECT 1');
        return sendJson(res, 200, { ok: true, db: 'connected', time: new Date().toISOString() });
      }

      if (pathname === '/api/login' && req.method === 'POST') {
        return await handleLogin(req, res);
      }

      if (pathname === '/api/logout' && req.method === 'POST') {
        const session = await getSession(req);
        if (session) {
          await query('DELETE FROM sessions WHERE token = $1', [session.token]);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/bootstrap' && req.method === 'GET') {
        return await handleBootstrap(req, res);
      }

      if (pathname === '/api/reports' && req.method === 'POST') {
        return await handleSaveReport(req, res);
      }

      if (pathname === '/api/reports/batch' && req.method === 'POST') {
        return await handleBatchReports(req, res);
      }

      if (pathname === '/api/messages' && req.method === 'POST') {
        return await handleSendMessage(req, res);
      }

      if (pathname === '/api/students' && req.method === 'POST') {
        return await handleAddStudent(req, res);
      }

      if (pathname.startsWith('/api/students/') && req.method === 'PATCH') {
        const studentId = decodeURIComponent(pathname.split('/').pop() || '');
        return await handleUpdateStudent(req, res, studentId);
      }

      throw new HttpError(404, 'Endpoint tidak ditemukan.');
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }

    throw new HttpError(404, 'Endpoint tidak ditemukan.');
  } catch (err) {
    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message });
    }
    logError(`${req.method} ${pathname}`, err);
    if (DB_CONNECTION_ERROR_CODES.has(err.code)) {
      return sendJson(res, 503, {
        error: 'Database tidak dapat dihubungi. Pastikan layanan PostgreSQL berjalan dan konfigurasi .env benar.',
      });
    }
    return sendJson(res, 500, { error: 'Terjadi kesalahan pada server. Detail tercatat di logs/server-error.log.' });
  }
}

const server = http.createServer(handleRequest);
let cleanupTimer = null;

async function start() {
  await ensureDb();

  cleanupTimer = setInterval(() => {
    query('DELETE FROM sessions WHERE expires_at < now()').catch((err) => {
      console.error('[db] Gagal membersihkan sesi kedaluwarsa:', err.message);
    });
  }, 60 * 60 * 1000);
  cleanupTimer.unref?.();

  await new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      console.log(`Server E-Laporan berjalan di http://localhost:${PORT}`);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(PORT);
  });
}

async function shutdown(signal) {
  console.log(`\n[server] Menerima ${signal}, menutup koneksi...`);
  if (cleanupTimer) clearInterval(cleanupTimer);
  server.close(async () => {
    try {
      await closeDb();
    } catch {
      // ignore
    }
    process.exit(0);
  });
  // Paksa keluar jika koneksi tidak tertutup dalam 10 detik
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('unhandledRejection', (reason) => {
  logError('Unhandled rejection', reason instanceof Error ? reason : new Error(String(reason)));
});
process.on('uncaughtException', (err) => {
  logError('Uncaught exception', err);
});

const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch(async (err) => {
  if (cleanupTimer) clearInterval(cleanupTimer);

  if (err.code === 'EADDRINUSE') {
    console.error(`\n[server] Port ${PORT} sudah dipakai proses lain (mungkin server ini sudah berjalan).`);
    console.error('Solusi:');
    console.error(`  1. Gunakan server yang sudah berjalan, atau`);
    console.error(`  2. Hentikan proses di port ${PORT}, misalnya di PowerShell:`);
    console.error(`     Get-NetTCPConnection -LocalPort ${PORT} -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`);
    console.error(`  3. Atau jalankan dengan port lain: $env:PORT=3001; npm run server (lalu sesuaikan proxy di vite.config.js)\n`);
  } else if (DB_CONNECTION_ERROR_CODES.has(err.code)) {
    logError('Gagal terhubung ke PostgreSQL saat memulai server', err);
    console.error('Periksa PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE di file .env, dan pastikan layanan PostgreSQL berjalan.\n');
  } else {
    logError('Gagal memulai server', err);
  }

  try {
    await closeDb();
  } catch {
    // ignore
  }
  process.exit(1);
});
}
