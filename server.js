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
const IS_PROD_ENV = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
const RAW_CORS_ORIGIN = String(process.env.CORS_ORIGIN || '').trim();
const DEFAULT_PROD_ORIGINS = [
  'https://e-laporan-anak.vercel.app',
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
].filter(Boolean);
const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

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
const MAX_TEACHER_SEMESTER_PHOTOS = 7;
const MAX_PARENT_SEMESTER_PHOTOS = 4;
const MAX_SEMESTER_PHOTO_CHARS = 450_000;
const MAX_SEMESTER_PHOTO_CAPTION = 140;
const MAX_AUDIO_CHARS = 3_500_000;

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

function isValidSemesterKey(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})\/(\d{4})-S([12])$/.exec(value.trim());
  if (!match) return false;
  const y1 = Number(match[1]);
  const y2 = Number(match[2]);
  return y1 >= 2020 && y1 <= 2100 && y2 === y1 + 1;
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
    isActive: row.is_active !== false,
    reminderTime: row.reminder_time,
    reminderEnabled: Boolean(row.reminder_enabled),
  };
}

function toSafeTeacher(row) {
  return {
    id: row.id,
    name: row.name,
    fullName: row.full_name,
    role: row.role || 'teacher',
    classGroup: row.class_group || '',
    phone: row.phone,
    isActive: row.is_active !== false,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

function toSafeAdmin(row) {
  return {
    id: row.id,
    name: row.name,
    fullName: row.full_name,
    role: 'admin',
    phone: row.phone,
    isActive: row.is_active !== false,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

function toMessage(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    text: row.text || '',
    audio: row.audio || '',
    audioDuration: Number(row.audio_duration || 0),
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

function resolveAllowedOrigin(req) {
  const reqOrigin = typeof req?.headers?.origin === 'string' ? req.headers.origin.trim() : '';

  // Wildcard '*' hanya diizinkan pada lingkungan lokal (non-produksi)
  if (RAW_CORS_ORIGIN === '*' && !IS_PROD_ENV) {
    return '*';
  }

  // Izinkan daftar domain yang dikonfigurasi (pisahkan dengan koma bila lebih dari satu)
  const configuredList =
    RAW_CORS_ORIGIN && RAW_CORS_ORIGIN !== '*'
      ? RAW_CORS_ORIGIN.split(',')
          .map((s) => s.trim().replace(/\/+$/, ''))
          .filter(Boolean)
      : IS_PROD_ENV
      ? DEFAULT_PROD_ORIGINS
      : [...DEFAULT_DEV_ORIGINS, ...DEFAULT_PROD_ORIGINS];

  const allowSet = new Set(configuredList);

  // Izinkan same-origin berdasarkan header Host saat berjalan di domain sendiri / preview Vercel
  const host = typeof req?.headers?.host === 'string' ? req.headers.host.trim() : '';
  if (host) {
    allowSet.add(`https://${host}`);
    if (!IS_PROD_ENV) allowSet.add(`http://${host}`);
  }

  if (!reqOrigin) {
    return configuredList[0] || '';
  }

  const normalizedReqOrigin = reqOrigin.replace(/\/+$/, '');
  return allowSet.has(normalizedReqOrigin) ? normalizedReqOrigin : '';
}

function corsHeaders(req = null) {
  const allowedOrigin = resolveAllowedOrigin(req);
  const headers = {
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    if (allowedOrigin !== '*') {
      headers.Vary = 'Origin';
    }
  }
  return headers;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(res._req || null),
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
  if (student.is_active === false) throw new HttpError(403, 'Akun anak tidak aktif.');

  if (session.role === 'parent') {
    if (session.userId !== student.id) throw new HttpError(403, 'Akses ditolak.');
    return student;
  }

  const teacher = await getTeacher(session.userId);
  if (!teacher || teacher.is_active === false) throw new HttpError(403, 'Akses ditolak.');
  if (teacher.school_id !== student.school_id) {
    throw new HttpError(403, 'Akses ditolak.');
  }
  if (teacher.role !== 'principal' && teacher.class_group !== student.class_group) {
    throw new HttpError(403, 'Akses ditolak.');
  }
  return student;
}

async function getTeacher(teacherId) {
  const { rows } = await query(
    `SELECT t.*, sc.name AS school_name, sc.npsn AS school_npsn,
            sc.daily_reminder_enabled AS school_daily_reminder_enabled,
            sc.report_date AS school_report_date
     FROM teachers t
     JOIN schools sc ON sc.id = t.school_id
     WHERE t.id = $1`,
    [teacherId]
  );
  return rows[0] || null;
}

async function getAdmin(adminId) {
  const { rows } = await query(
    `SELECT a.*, sc.name AS school_name, sc.npsn AS school_npsn,
            sc.daily_reminder_enabled AS school_daily_reminder_enabled,
            sc.report_date AS school_report_date
     FROM admins a
     JOIN schools sc ON sc.id = a.school_id
     WHERE a.id = $1`,
    [adminId]
  );
  return rows[0] || null;
}

async function requireAdmin(req) {
  const session = await requireSession(req);
  if (session.role !== 'admin') throw new HttpError(403, 'Akses khusus admin.');
  const admin = await getAdmin(session.userId);
  if (!admin || admin.is_active === false) {
    throw new HttpError(403, 'Akun admin tidak aktif.');
  }
  return { session, admin };
}

async function assertPhoneAvailable(phone, excludeId = null) {
  const dup = await query(
    `SELECT id FROM students WHERE phone = $1
     UNION ALL
     SELECT id FROM teachers WHERE phone = $1
     UNION ALL
     SELECT id FROM admins WHERE phone = $1`,
    [phone]
  );
  const conflict = dup.rows.find((r) => r.id !== excludeId);
  if (conflict) throw new HttpError(409, 'Nomor HP sudah terdaftar pada akun lain.');
}

async function getAllowedStudents(session) {
  if (session.role === 'parent') {
    const { rows } = await query('SELECT * FROM students WHERE id = $1 AND is_active = TRUE', [session.userId]);
    return new Map(rows.map((r) => [r.id, r]));
  }
  const teacher = await getTeacher(session.userId);
  if (!teacher || teacher.is_active === false) return new Map();
  const { rows } =
    teacher.role === 'principal'
      ? await query('SELECT * FROM students WHERE school_id = $1 AND is_active = TRUE', [teacher.school_id])
      : await query(
          'SELECT * FROM students WHERE school_id = $1 AND class_group = $2 AND is_active = TRUE',
          [teacher.school_id, teacher.class_group]
        );
  return new Map(rows.map((r) => [r.id, r]));
}

// ---------------------------------------------------------------------------
// Laporan
// ---------------------------------------------------------------------------

async function getDayEntry(client, studentId, dateKey) {
  const dayRes = await client.query(
    `SELECT teacher_note, teacher_note_by, updated_at
     FROM day_reports
     WHERE student_id = $1 AND date = $2::date`,
    [studentId, dateKey]
  );

  if (dayRes.rows.length === 0) {
    return { habits: {}, teacherNote: '', teacherNoteBy: '', updatedAt: new Date().toISOString() };
  }

  const habitRes = await client.query(
    `SELECT habit_id, source, level, note, photo, filled_by, updated_at
     FROM report_habits
     WHERE student_id = $1 AND date = $2::date`,
    [studentId, dateKey]
  );

  const habits = {};
  for (const row of habitRes.rows) {
    const src = row.source === 'parent' ? 'parent' : 'teacher';
    if (!habits[row.habit_id]) {
      habits[row.habit_id] = { parent: null, teacher: null, level: 0 };
    }
    habits[row.habit_id][src] = {
      level: Number(row.level),
      note: row.note || '',
      photo: row.photo || '',
      hasPhoto: Boolean(row.photo),
      filledBy: row.filled_by || '',
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : new Date(row.updated_at).toISOString(),
    };
    habits[row.habit_id].level =
      habits[row.habit_id].teacher?.level || habits[row.habit_id].parent?.level || 0;
  }

  const day = dayRes.rows[0];
  return {
    habits,
    teacherNote: day.teacher_note || '',
    teacherNoteBy: day.teacher_note_by || '',
    photosLoaded: true,
    updatedAt: day.updated_at instanceof Date ? day.updated_at.toISOString() : new Date(day.updated_at).toISOString(),
  };
}

async function buildReports(studentIds, { includePhotos = true } = {}) {
  const reports = {};
  for (const sid of studentIds) reports[sid] = {};
  if (studentIds.length === 0) return reports;

  const photoSelect = includePhotos
    ? "rh.photo, COALESCE(rh.photo <> '', FALSE) AS has_photo,"
    : "'' AS photo, COALESCE(rh.photo <> '', FALSE) AS has_photo,";
  const { rows } = await query(
    `SELECT dr.student_id,
            to_char(dr.date, 'YYYY-MM-DD') AS date_key,
            dr.teacher_note,
            dr.teacher_note_by,
            dr.updated_at AS day_updated_at,
            rh.habit_id,
            rh.source,
            rh.level,
            rh.note,
            ${photoSelect}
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
        teacherNoteBy: row.teacher_note_by || '',
        photosLoaded: includePhotos,
        updatedAt:
          row.day_updated_at instanceof Date
            ? row.day_updated_at.toISOString()
            : new Date(row.day_updated_at).toISOString(),
      };
    }
    if (row.habit_id) {
      const src = row.source === 'parent' ? 'parent' : 'teacher';
      const habitsMap = reports[row.student_id][row.date_key].habits;
      if (!habitsMap[row.habit_id]) {
        habitsMap[row.habit_id] = { parent: null, teacher: null, level: 0 };
      }
      habitsMap[row.habit_id][src] = {
        level: Number(row.level),
        note: row.note || '',
        photo: row.photo || '',
        hasPhoto: Boolean(row.has_photo),
        filledBy: row.filled_by || '',
        updatedAt:
          row.habit_updated_at instanceof Date
            ? row.habit_updated_at.toISOString()
            : new Date(row.habit_updated_at).toISOString(),
      };
      habitsMap[row.habit_id].level =
        habitsMap[row.habit_id].teacher?.level || habitsMap[row.habit_id].parent?.level || 0;
    }
  }

  return reports;
}

async function getActivePrincipalName(schoolId) {
  const { rows } = await query(
    `SELECT name, full_name
     FROM teachers
     WHERE school_id = $1 AND role = 'principal' AND is_active = TRUE
     ORDER BY created_at ASC
     LIMIT 1`,
    [schoolId]
  );
  if (!rows[0]) return '';
  return String(rows[0].full_name || rows[0].name || '').trim();
}

function toDriveArchive(row) {
  if (!row?.drive_file_id && !row?.drive_file_url) return null;
  return {
    fileId: row.drive_file_id || '',
    fileUrl: row.drive_file_url || '',
    fileName: row.drive_file_name || '',
    uploadedAt: row.drive_uploaded_at
      ? row.drive_uploaded_at instanceof Date
        ? row.drive_uploaded_at.toISOString()
        : new Date(row.drive_uploaded_at).toISOString()
      : '',
    uploadedBy: row.drive_uploaded_by || '',
  };
}

function buildDriveArchivePaths(semesterKey, classGroup, studentName, publishedDate) {
  const m = /^(\d{4})\/(\d{4})-S([12])$/.exec(String(semesterKey || ''));
  const academicYear = m ? `${m[1]}/${m[2]}` : String(semesterKey || '');
  const semWord = m && m[3] === '2' ? 'Genap' : 'Ganjil';
  const semesterFolder = `Data 7 Kebiasaan Anak Indonesia Hebat Semester ${semWord} Tahun Ajaran ${academicYear}`;
  const classSuffix =
    String(classGroup || '')
      .replace(/^(tk|kelas)\s*/i, '')
      .trim() || 'Umum';
  const classFolder = `Data Anak Kelas ${classSuffix}`;
  const safeStudentName =
    String(studentName || 'Anak')
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9]/g, '') || 'Anak';
  const fileName = `${safeStudentName}_${publishedDate}.pdf`;
  return { semesterFolder, classFolder, fileName, folderPath: `${semesterFolder}/${classFolder}` };
}

function parseStoredSemesterPhotos(raw, maxCount = MAX_TEACHER_SEMESTER_PHOTOS) {
  let arr = raw;
  if (typeof raw === 'string') {
    try {
      arr = JSON.parse(raw);
    } catch {
      arr = [];
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => item && typeof item === 'object' && typeof item.dataUrl === 'string' && item.dataUrl)
    .slice(0, maxCount)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `sp-${idx + 1}`,
      dataUrl: item.dataUrl,
      caption: typeof item.caption === 'string' ? item.caption : '',
    }));
}

function validateSemesterPhotosInput(raw, label, maxCount = MAX_TEACHER_SEMESTER_PHOTOS) {
  if (!Array.isArray(raw)) {
    throw new HttpError(400, `${label} harus berupa daftar foto.`);
  }
  if (raw.length > maxCount) {
    throw new HttpError(400, `${label} maksimal ${maxCount} foto.`);
  }
  const out = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      throw new HttpError(400, `Format item ${label} tidak valid.`);
    }
    const dataUrl = assertString(item.dataUrl, label, {
      max: MAX_SEMESTER_PHOTO_CHARS,
      allowEmpty: false,
    }).trim();
    if (!/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(dataUrl)) {
      throw new HttpError(400, `Format gambar pada ${label} tidak valid.`);
    }
    const caption = assertString(item.caption ?? '', 'Keterangan foto', {
      max: MAX_SEMESTER_PHOTO_CAPTION,
      allowEmpty: true,
    }).trim();
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 64)
        : `sp-${crypto.randomUUID().slice(0, 8)}`;
    out.push({ id, dataUrl, caption });
  }
  return out;
}

async function buildSemesterReports(studentIds, { includePhotos = true } = {}) {
  const reports = {};
  for (const sid of studentIds) reports[sid] = {};
  if (studentIds.length === 0) return reports;

  const photosSelect = includePhotos
    ? `sr.teacher_photos,
       sr.parent_photos,
       jsonb_array_length(COALESCE(sr.teacher_photos, '[]'::jsonb))::int AS teacher_photo_count,
       jsonb_array_length(COALESCE(sr.parent_photos, '[]'::jsonb))::int AS parent_photo_count,`
    : `'[]'::jsonb AS teacher_photos,
       '[]'::jsonb AS parent_photos,
       jsonb_array_length(COALESCE(sr.teacher_photos, '[]'::jsonb))::int AS teacher_photo_count,
       jsonb_array_length(COALESCE(sr.parent_photos, '[]'::jsonb))::int AS parent_photo_count,`;

  const { rows } = await query(
    `SELECT sr.student_id,
            sr.semester_key,
            sr.teacher_note,
            sr.teacher_note_by,
            sr.parent_note,
            ${photosSelect}
            sr.drive_file_id,
            sr.drive_file_url,
            sr.drive_file_name,
            sr.drive_uploaded_at,
            sr.drive_uploaded_by,
            sr.updated_at AS sem_updated_at,
            sh.habit_id,
            sh.source,
            sh.level,
            sh.note,
            sh.filled_by,
            sh.updated_at AS habit_updated_at
     FROM semester_reports sr
     LEFT JOIN semester_habits sh
       ON sh.student_id = sr.student_id AND sh.semester_key = sr.semester_key
     WHERE sr.student_id = ANY($1::text[])
     ORDER BY sr.student_id, sr.semester_key`,
    [studentIds]
  );

  for (const row of rows) {
    if (!reports[row.student_id]) reports[row.student_id] = {};
    if (!reports[row.student_id][row.semester_key]) {
      const tPhotos = includePhotos
        ? parseStoredSemesterPhotos(row.teacher_photos, MAX_TEACHER_SEMESTER_PHOTOS)
        : [];
      const pPhotos = includePhotos
        ? parseStoredSemesterPhotos(row.parent_photos, MAX_PARENT_SEMESTER_PHOTOS)
        : [];
      reports[row.student_id][row.semester_key] = {
        habits: {},
        teacherNote: row.teacher_note || '',
        teacherNoteBy: row.teacher_note_by || '',
        parentNote: row.parent_note || '',
        teacherPhotos: tPhotos,
        parentPhotos: pPhotos,
        teacherPhotoCount: includePhotos ? tPhotos.length : Number(row.teacher_photo_count || 0),
        parentPhotoCount: includePhotos ? pPhotos.length : Number(row.parent_photo_count || 0),
        photosLoaded: includePhotos,
        driveArchive: toDriveArchive(row),
        updatedAt:
          row.sem_updated_at instanceof Date
            ? row.sem_updated_at.toISOString()
            : new Date(row.sem_updated_at).toISOString(),
      };
    }
    if (row.habit_id) {
      const src = row.source === 'parent' ? 'parent' : 'teacher';
      const habitsMap = reports[row.student_id][row.semester_key].habits;
      if (!habitsMap[row.habit_id]) {
        habitsMap[row.habit_id] = { parent: null, teacher: null, level: 0 };
      }
      habitsMap[row.habit_id][src] = {
        level: Number(row.level),
        note: row.note || '',
        filledBy: row.filled_by || '',
        updatedAt:
          row.habit_updated_at instanceof Date
            ? row.habit_updated_at.toISOString()
            : new Date(row.habit_updated_at).toISOString(),
      };
      habitsMap[row.habit_id].level =
        habitsMap[row.habit_id].teacher?.level || habitsMap[row.habit_id].parent?.level || 0;
    }
  }

  return reports;
}

async function getSemesterEntry(client, studentId, semesterKey) {
  const { rows } = await client.query(
    `SELECT sr.teacher_note,
            sr.teacher_note_by,
            sr.parent_note,
            sr.teacher_photos,
            sr.parent_photos,
            sr.drive_file_id,
            sr.drive_file_url,
            sr.drive_file_name,
            sr.drive_uploaded_at,
            sr.drive_uploaded_by,
            sr.updated_at AS sem_updated_at,
            sh.habit_id,
            sh.source,
            sh.level,
            sh.note,
            sh.filled_by,
            sh.updated_at AS habit_updated_at
     FROM semester_reports sr
     LEFT JOIN semester_habits sh
       ON sh.student_id = sr.student_id AND sh.semester_key = sr.semester_key
     WHERE sr.student_id = $1 AND sr.semester_key = $2`,
    [studentId, semesterKey]
  );

  if (rows.length === 0) {
    return {
      habits: {},
      teacherNote: '',
      teacherNoteBy: '',
      parentNote: '',
      teacherPhotos: [],
      parentPhotos: [],
      teacherPhotoCount: 0,
      parentPhotoCount: 0,
      photosLoaded: true,
      driveArchive: null,
      updatedAt: new Date().toISOString(),
    };
  }

  const tPhotos = parseStoredSemesterPhotos(rows[0].teacher_photos, MAX_TEACHER_SEMESTER_PHOTOS);
  const pPhotos = parseStoredSemesterPhotos(rows[0].parent_photos, MAX_PARENT_SEMESTER_PHOTOS);
  const entry = {
    habits: {},
    teacherNote: rows[0].teacher_note || '',
    teacherNoteBy: rows[0].teacher_note_by || '',
    parentNote: rows[0].parent_note || '',
    teacherPhotos: tPhotos,
    parentPhotos: pPhotos,
    teacherPhotoCount: tPhotos.length,
    parentPhotoCount: pPhotos.length,
    photosLoaded: true,
    driveArchive: toDriveArchive(rows[0]),
    updatedAt:
      rows[0].sem_updated_at instanceof Date
        ? rows[0].sem_updated_at.toISOString()
        : new Date(rows[0].sem_updated_at).toISOString(),
  };

  for (const row of rows) {
    if (!row.habit_id) continue;
    const src = row.source === 'parent' ? 'parent' : 'teacher';
    if (!entry.habits[row.habit_id]) {
      entry.habits[row.habit_id] = { parent: null, teacher: null, level: 0 };
    }
    entry.habits[row.habit_id][src] = {
      level: Number(row.level),
      note: row.note || '',
      filledBy: row.filled_by || '',
      updatedAt:
        row.habit_updated_at instanceof Date
          ? row.habit_updated_at.toISOString()
          : new Date(row.habit_updated_at).toISOString(),
    };
    entry.habits[row.habit_id].level =
      entry.habits[row.habit_id].teacher?.level || entry.habits[row.habit_id].parent?.level || 0;
  }

  return entry;
}

function validateSemesterReportPayload(payload) {
  const studentId = payload.studentId;
  const semesterKey = typeof payload.semesterKey === 'string' ? payload.semesterKey.trim() : '';
  if (typeof studentId !== 'string' || !studentId) throw new HttpError(400, 'Data anak wajib diisi.');
  if (!isValidSemesterKey(semesterKey)) {
    throw new HttpError(400, 'Format semester tidak valid (contoh: 2026/2027-S1).');
  }

  const habits = [];
  if (Array.isArray(payload.habits)) {
    if (payload.habits.length > 7) throw new HttpError(400, 'Jumlah kebiasaan maksimal 7.');
    for (const item of payload.habits) {
      if (!item || typeof item !== 'object') throw new HttpError(400, 'Format kebiasaan tidak valid.');
      if (!HABIT_IDS.has(item.habitId)) throw new HttpError(400, 'Kebiasaan tidak dikenal.');
      const level = Number(item.level);
      if (!Number.isInteger(level) || level < 0 || level > 4) {
        throw new HttpError(400, 'Level harus berupa angka bulat 0 sampai 4.');
      }
      const note = assertString(item.note, 'Catatan kebiasaan', { max: MAX_NOTE_LENGTH });
      habits.push({ habitId: item.habitId, level, note });
    }
  } else if (payload.habitId !== undefined && payload.habitId !== null && payload.habitId !== '') {
    if (!HABIT_IDS.has(payload.habitId)) throw new HttpError(400, 'Kebiasaan tidak dikenal.');
    const level = Number(payload.level);
    if (!Number.isInteger(level) || level < 0 || level > 4) {
      throw new HttpError(400, 'Level harus berupa angka bulat 0 sampai 4.');
    }
    const note = assertString(payload.note, 'Catatan kebiasaan', { max: MAX_NOTE_LENGTH });
    habits.push({ habitId: payload.habitId, level, note });
  }

  const hasTeacherNote = payload.teacherNote !== undefined && payload.teacherNote !== null;
  const teacherNote = hasTeacherNote
    ? assertString(payload.teacherNote, 'Catatan refleksi sekolah', { max: MAX_TEACHER_NOTE_LENGTH })
    : undefined;

  const hasParentNote = payload.parentNote !== undefined && payload.parentNote !== null;
  const parentNote = hasParentNote
    ? assertString(payload.parentNote, 'Catatan refleksi rumah', { max: MAX_TEACHER_NOTE_LENGTH })
    : undefined;

  const hasTeacherPhotos = payload.teacherPhotos !== undefined && payload.teacherPhotos !== null;
  const teacherPhotos = hasTeacherPhotos
    ? validateSemesterPhotosInput(
        payload.teacherPhotos,
        'Foto dokumentasi sekolah',
        MAX_TEACHER_SEMESTER_PHOTOS
      )
    : undefined;

  const hasParentPhotos = payload.parentPhotos !== undefined && payload.parentPhotos !== null;
  const parentPhotos = hasParentPhotos
    ? validateSemesterPhotosInput(
        payload.parentPhotos,
        'Foto dokumentasi rumah',
        MAX_PARENT_SEMESTER_PHOTOS
      )
    : undefined;

  if (habits.length === 0 && !hasTeacherNote && !hasParentNote && !hasTeacherPhotos && !hasParentPhotos) {
    throw new HttpError(400, 'Tidak ada data rekap semester yang dikirim.');
  }

  return {
    studentId,
    semesterKey,
    habits,
    teacherNote,
    hasTeacherNote,
    parentNote,
    hasParentNote,
    teacherPhotos,
    hasTeacherPhotos,
    parentPhotos,
    hasParentPhotos,
  };
}

async function applySemesterEntry(client, { session, student, fields }) {
  const {
    studentId,
    semesterKey,
    habits,
    teacherNote,
    hasTeacherNote,
    parentNote,
    hasParentNote,
    teacherPhotos,
    hasTeacherPhotos,
    parentPhotos,
    hasParentPhotos,
  } = fields;
  const isStaff = session.role === 'teacher' || session.role === 'principal';
  const source = isStaff ? 'teacher' : 'parent';

  await client.query(
    `INSERT INTO semester_reports (student_id, semester_key, teacher_note, parent_note)
     VALUES ($1, $2, '', '')
     ON CONFLICT (student_id, semester_key) DO NOTHING`,
    [studentId, semesterKey]
  );

  if (isStaff && hasTeacherNote) {
    const noteBy = teacherNote.trim() ? session.actorName || '' : '';
    await client.query(
      `UPDATE semester_reports SET teacher_note = $3, teacher_note_by = $4, updated_at = now()
       WHERE student_id = $1 AND semester_key = $2`,
      [studentId, semesterKey, teacherNote, noteBy]
    );
  }
  if (!isStaff && hasParentNote) {
    await client.query(
      `UPDATE semester_reports SET parent_note = $3, updated_at = now()
       WHERE student_id = $1 AND semester_key = $2`,
      [studentId, semesterKey, parentNote]
    );
  }
  if (isStaff && hasTeacherPhotos) {
    await client.query(
      `UPDATE semester_reports SET teacher_photos = $3::jsonb, updated_at = now()
       WHERE student_id = $1 AND semester_key = $2`,
      [studentId, semesterKey, JSON.stringify(teacherPhotos)]
    );
  }
  if (!isStaff && hasParentPhotos) {
    await client.query(
      `UPDATE semester_reports SET parent_photos = $3::jsonb, updated_at = now()
       WHERE student_id = $1 AND semester_key = $2`,
      [studentId, semesterKey, JSON.stringify(parentPhotos)]
    );
  }

  const filledBy = isStaff ? session.actorName : student.parent_name || 'Wali Murid';
  for (const h of habits) {
    if (h.level > 0) {
      await client.query(
        `INSERT INTO semester_habits (student_id, semester_key, habit_id, source, level, note, filled_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (student_id, semester_key, habit_id, source)
         DO UPDATE SET
           level = EXCLUDED.level,
           note = EXCLUDED.note,
           filled_by = EXCLUDED.filled_by,
           updated_at = now()`,
        [studentId, semesterKey, h.habitId, source, h.level, h.note, filledBy]
      );
    } else {
      await client.query(
        `DELETE FROM semester_habits
         WHERE student_id = $1 AND semester_key = $2 AND habit_id = $3 AND source = $4`,
        [studentId, semesterKey, h.habitId, source]
      );
    }
  }

  await client.query(
    `UPDATE semester_reports SET updated_at = now()
     WHERE student_id = $1 AND semester_key = $2`,
    [studentId, semesterKey]
  );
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
  const hasPhotoField = payload.photo !== undefined;
  if (hasHabit) {
    level = Number(payload.level);
    if (!Number.isInteger(level) || level < 0 || level > 4) {
      throw new HttpError(400, 'Level harus berupa angka bulat 0 sampai 4.');
    }
    note = assertString(payload.note, 'Catatan', { max: MAX_NOTE_LENGTH });
    photo = hasPhotoField ? assertString(payload.photo, 'Foto', { max: MAX_PHOTO_CHARS }) : '';
  }

  const hasTeacherNote = payload.teacherNote !== undefined && payload.teacherNote !== null;
  const teacherNote = hasTeacherNote
    ? assertString(payload.teacherNote, 'Catatan guru', { max: MAX_TEACHER_NOTE_LENGTH })
    : undefined;

  return {
    studentId,
    date,
    habitId: hasHabit ? habitId : null,
    level,
    note,
    photo,
    hasPhotoField,
    teacherNote,
    hasTeacherNote,
  };
}

async function applyReportEntry(client, { session, student, fields }) {
  const { studentId, date, habitId, level, note, photo, hasPhotoField = true, teacherNote, hasTeacherNote } = fields;

  await client.query(
    `INSERT INTO day_reports (student_id, date, teacher_note)
     VALUES ($1, $2::date, '')
     ON CONFLICT (student_id, date) DO NOTHING`,
    [studentId, date]
  );

  // Catatan guru hanya boleh diubah oleh guru/kepala sekolah; wali murid tidak bisa menimpanya lewat API.
  if ((session.role === 'teacher' || session.role === 'principal') && hasTeacherNote) {
    const noteBy = teacherNote.trim() ? session.actorName || '' : '';
    await client.query(
      `UPDATE day_reports SET teacher_note = $3, teacher_note_by = $4, updated_at = now()
       WHERE student_id = $1 AND date = $2::date`,
      [studentId, date, teacherNote, noteBy]
    );
  }

  if (habitId) {
    const source = session.role === 'teacher' || session.role === 'principal' ? 'teacher' : 'parent';
    if (level > 0) {
      const filledBy =
        source === 'teacher'
          ? session.actorName
          : student.parent_name || 'Wali Murid';
      await client.query(
        `INSERT INTO report_habits (student_id, date, habit_id, source, level, note, photo, filled_by, updated_at)
         VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, now())
         ON CONFLICT (student_id, date, habit_id, source)
         DO UPDATE SET
           level = EXCLUDED.level,
           note = EXCLUDED.note,
           photo = CASE WHEN $9 THEN EXCLUDED.photo ELSE report_habits.photo END,
           filled_by = EXCLUDED.filled_by,
           updated_at = now()`,
        [studentId, date, habitId, source, level, note, photo, filledBy, Boolean(hasPhotoField)]
      );
    } else {
      await client.query(
        'DELETE FROM report_habits WHERE student_id = $1 AND date = $2::date AND habit_id = $3 AND source = $4',
        [studentId, date, habitId, source]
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
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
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
  const baseName = path.basename(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const noCache = ext === '.html' || ext === '.webmanifest' || baseName === 'sw.js';
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600',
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

  if (role !== 'teacher' && role !== 'parent' && role !== 'admin' && role !== 'principal') {
    throw new HttpError(400, 'Peran masuk tidak valid.');
  }
  if (!phone || !pin) {
    throw new HttpError(400, 'Nomor HP dan PIN wajib diisi.');
  }

  const attemptKey = getAttemptKey(req, role, phone);
  if (isLoginBlocked(attemptKey)) {
    throw new HttpError(429, 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.');
  }

  if (role === 'admin') {
    const { rows } = await query(
      `SELECT a.*, sc.name AS school_name, sc.npsn AS school_npsn,
              sc.daily_reminder_enabled AS school_daily_reminder_enabled,
              sc.report_date AS school_report_date
       FROM admins a
       JOIN schools sc ON sc.id = a.school_id
       WHERE a.phone = $1`,
      [phone]
    );
    const admin = rows[0];
    if (!admin || !verifyPin(pin, admin.pin_hash)) {
      recordLoginFailure(attemptKey);
      throw new HttpError(401, 'Nomor HP atau PIN admin tidak cocok.');
    }
    if (admin.is_active === false) {
      throw new HttpError(403, 'Akun admin ini sedang dinonaktifkan.');
    }
    loginAttempts.delete(attemptKey);
    const token = await createSession('admin', admin.id, null);
    return sendJson(res, 200, {
      token,
      user: {
        id: admin.id,
        role: 'admin',
        name: admin.name,
        fullName: admin.full_name,
        phone: admin.phone,
      },
      school: {
        name: admin.school_name,
        npsn: admin.school_npsn,
        dailyReminderEnabled: Boolean(admin.school_daily_reminder_enabled),
        reportDate: admin.school_report_date || '',
      },
    });
  }

  if (role === 'teacher' || role === 'principal') {
    const { rows } = await query(
      `SELECT t.*, sc.name AS school_name, sc.npsn AS school_npsn,
              sc.daily_reminder_enabled AS school_daily_reminder_enabled,
              sc.report_date AS school_report_date
       FROM teachers t
       JOIN schools sc ON sc.id = t.school_id
       WHERE t.phone = $1`,
      [phone]
    );
    const teacher = rows[0];
    if (!teacher || !verifyPin(pin, teacher.pin_hash)) {
      recordLoginFailure(attemptKey);
      throw new HttpError(401, 'Nomor HP atau PIN guru/kepala sekolah tidak cocok.');
    }
    if (teacher.is_active === false) {
      throw new HttpError(403, 'Akun sedang dinonaktifkan. Hubungi admin sekolah.');
    }
    loginAttempts.delete(attemptKey);
    const actualRole = teacher.role === 'principal' ? 'principal' : 'teacher';
    const token = await createSession(actualRole, teacher.id, teacher.class_group || '');
    return sendJson(res, 200, {
      token,
      user: {
        id: teacher.id,
        role: actualRole,
        name: teacher.name,
        fullName: teacher.full_name,
        classGroup: teacher.class_group || '',
        phone: teacher.phone,
      },
      school: {
        name: teacher.school_name,
        npsn: teacher.school_npsn,
        classGroup: teacher.class_group || '',
        dailyReminderEnabled: Boolean(teacher.school_daily_reminder_enabled),
        reportDate: teacher.school_report_date || '',
      },
    });
  }

  const { rows } = await query(
    `SELECT s.*, sc.name AS school_name, sc.npsn AS school_npsn,
            sc.daily_reminder_enabled AS school_daily_reminder_enabled,
            sc.report_date AS school_report_date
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
  if (student.is_active === false) {
    throw new HttpError(403, 'Akun wali murid sedang dinonaktifkan. Hubungi admin sekolah.');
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
    school: {
      name: student.school_name,
      npsn: student.school_npsn,
      classGroup: student.class_group,
      dailyReminderEnabled: Boolean(student.school_daily_reminder_enabled),
      reportDate: student.school_report_date || '',
    },
  });
}

async function handleChangeOwnPin(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const currentPin = String(body.currentPin ?? '').trim();
  const newPin = String(body.newPin ?? '').trim();

  if (!currentPin) {
    throw new HttpError(400, 'PIN lama wajib diisi.');
  }
  if (!isValidPin(newPin)) {
    throw new HttpError(400, 'PIN baru harus terdiri dari 6 angka.');
  }
  if (newPin === currentPin) {
    throw new HttpError(400, 'PIN baru harus berbeda dari PIN lama.');
  }

  const attemptKey = getAttemptKey(req, `changepin:${session.role}`, session.userId);
  if (isLoginBlocked(attemptKey)) {
    throw new HttpError(429, 'Terlalu banyak percobaan ubah PIN. Coba lagi beberapa menit lagi.');
  }

  const table =
    session.role === 'admin'
      ? 'admins'
      : session.role === 'teacher' || session.role === 'principal'
      ? 'teachers'
      : session.role === 'parent'
      ? 'students'
      : null;

  if (!table) {
    throw new HttpError(403, 'Peran akun tidak valid.');
  }

  const { rows } = await query(`SELECT id, pin_hash, is_active FROM ${table} WHERE id = $1`, [
    session.userId,
  ]);
  const account = rows[0];
  if (!account) {
    throw new HttpError(404, 'Akun tidak ditemukan.');
  }
  if (account.is_active === false) {
    throw new HttpError(403, 'Akun sedang dinonaktifkan.');
  }

  if (!verifyPin(currentPin, account.pin_hash)) {
    recordLoginFailure(attemptKey);
    throw new HttpError(400, 'PIN lama tidak sesuai.');
  }

  loginAttempts.delete(attemptKey);
  const nextHash = hashPin(newPin);

  if (table === 'teachers') {
    await query('UPDATE teachers SET pin_hash = $1 WHERE id = $2', [nextHash, session.userId]);
    await query(
      "DELETE FROM sessions WHERE user_id = $1 AND role IN ('teacher', 'principal') AND token <> $2",
      [session.userId, session.token]
    );
  } else {
    await query(`UPDATE ${table} SET pin_hash = $1, updated_at = now() WHERE id = $2`, [
      nextHash,
      session.userId,
    ]);
    await query('DELETE FROM sessions WHERE user_id = $1 AND role = $2 AND token <> $3', [
      session.userId,
      session.role,
      session.token,
    ]);
  }

  return sendJson(res, 200, { ok: true, message: 'PIN berhasil diperbarui.' });
}

async function handleBootstrap(req, res) {
  const session = await requireSession(req);

  if (session.role === 'admin') {
    const admin = await getAdmin(session.userId);
    if (!admin || admin.is_active === false) throw new HttpError(403, 'Akun admin tidak aktif.');

    const teachersRes = await query(
      'SELECT * FROM teachers WHERE school_id = $1 ORDER BY name ASC',
      [admin.school_id]
    );
    const adminsRes = await query(
      'SELECT * FROM admins WHERE school_id = $1 ORDER BY name ASC',
      [admin.school_id]
    );
    const studentsRes = await query(
      `SELECT id, school_id, name, initials, class_group, parent_name, phone, abg, afg,
              '' AS photo, attention, is_active, reminder_time, reminder_enabled
       FROM students
       WHERE school_id = $1
       ORDER BY class_group ASC, name ASC`,
      [admin.school_id]
    );
    const students = studentsRes.rows.map(toSafeStudent);
    const studentIds = students.map((s) => s.id);
    // Panel Admin hanya butuh status pengisian harian & semester (tanpa base64 foto) agar muat cepat (< 1 detik)
    const [reports, semesterReports, principalName] = await Promise.all([
      buildReports(studentIds, { includePhotos: false }),
      buildSemesterReports(studentIds, { includePhotos: false }),
      getActivePrincipalName(admin.school_id),
    ]);

    return sendJson(res, 200, {
      school: {
        name: admin.school_name,
        npsn: admin.school_npsn,
        dailyReminderEnabled: Boolean(admin.school_daily_reminder_enabled),
        reportDate: admin.school_report_date || '',
      },
      teacherName: admin.name,
      principalName,
      driveConfigured: Boolean(process.env.GDRIVE_WEBHOOK_URL),
      teachers: teachersRes.rows.map(toSafeTeacher),
      admins: adminsRes.rows.map(toSafeAdmin),
      students,
      reports,
      semesterReports,
      messages: [],
    });
  }

  if (session.role === 'parent') {
    const { rows } = await query(
      `SELECT s.*, sc.name AS school_name, sc.npsn AS school_npsn,
              sc.daily_reminder_enabled AS school_daily_reminder_enabled,
              sc.report_date AS school_report_date
       FROM students s
       JOIN schools sc ON sc.id = s.school_id
       WHERE s.id = $1`,
      [session.userId]
    );
    const student = rows[0];
    if (!student) throw new HttpError(404, 'Data anak tidak ditemukan.');
    if (student.is_active === false) throw new HttpError(403, 'Akun anak tidak aktif.');

    const teacherRes = await query(
      `SELECT id, name, full_name, role, class_group
       FROM teachers
       WHERE school_id = $1 AND is_active = TRUE
         AND ((role = 'teacher' AND class_group = $2) OR role = 'principal')
       ORDER BY CASE WHEN role = 'teacher' AND class_group = $2 THEN 0 ELSE 1 END, created_at ASC`,
      [student.school_id, student.class_group]
    );
    const classTeachers = teacherRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name || r.name,
      role: r.role,
    }));
    const classOnlyTeachers = classTeachers.filter((r) => r.role === 'teacher');
    const principals = classTeachers.filter((r) => r.role === 'principal');
    const principalName = principals[0]
      ? String(principals[0].fullName || principals[0].name || '').trim()
      : '';

    let teacherName = 'Guru Kelas';
    if (classOnlyTeachers.length === 1) {
      teacherName = classOnlyTeachers[0].name;
    } else if (classOnlyTeachers.length > 1) {
      teacherName = student.class_group ? `Guru ${student.class_group}` : 'Tim Guru Kelas';
    } else if (principals.length === 1) {
      teacherName = principals[0].name;
    } else if (principals.length > 1) {
      teacherName = 'Kepala Sekolah';
    }

    const safeStudent = toSafeStudent(student);
    const reports = await buildReports([student.id]);
    const semesterReports = await buildSemesterReports([student.id]);
    const messagesRes = await query(
      'SELECT * FROM messages WHERE student_id = $1 ORDER BY created_at ASC',
      [student.id]
    );

    return sendJson(res, 200, {
      school: {
        name: student.school_name,
        npsn: student.school_npsn,
        classGroup: student.class_group,
        dailyReminderEnabled: Boolean(student.school_daily_reminder_enabled),
        reportDate: student.school_report_date || '',
      },
      teacherName,
      principalName,
      classTeachers,
      students: [safeStudent],
      reports,
      semesterReports,
      messages: messagesRes.rows.map(toMessage),
    });
  }

  const teacher = await getTeacher(session.userId);
  if (!teacher) throw new HttpError(404, 'Data guru tidak ditemukan.');
  if (teacher.is_active === false) throw new HttpError(403, 'Akun guru tidak aktif.');

  const studentsRes =
    teacher.role === 'principal'
      ? await query(
          `SELECT * FROM students
           WHERE school_id = $1 AND is_active = TRUE
           ORDER BY class_group ASC, name ASC`,
          [teacher.school_id]
        )
      : await query(
          `SELECT * FROM students
           WHERE school_id = $1 AND class_group = $2 AND is_active = TRUE
           ORDER BY name ASC`,
          [teacher.school_id, teacher.class_group]
        );
  const students = studentsRes.rows.map(toSafeStudent);
  const studentIds = students.map((s) => s.id);
  // Untuk Guru & Kepala Sekolah: muat bootstrap tanpa blob base64 foto agar login & muat awal < 1 detik.
  // Foto harian & foto dokumentasi semester dimuat otomatis on-demand saat membuka anak terkait / cetak PDF.
  const reports = await buildReports(studentIds, { includePhotos: false });
  const semesterReports = await buildSemesterReports(studentIds, { includePhotos: false });
  const principalName = await getActivePrincipalName(teacher.school_id);
  const staffRes = await query(
    `SELECT id, name, full_name, role, class_group
     FROM teachers
     WHERE school_id = $1 AND is_active = TRUE
     ORDER BY created_at ASC`,
    [teacher.school_id]
  );
  const classTeachers = staffRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name || r.name,
    role: r.role,
    classGroup: r.class_group || '',
  }));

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
      dailyReminderEnabled: Boolean(teacher.school_daily_reminder_enabled),
      reportDate: teacher.school_report_date || '',
    },
    teacherName: teacher.name,
    teacherFullName: teacher.full_name || teacher.name,
    principalName,
    driveConfigured: Boolean(process.env.GDRIVE_WEBHOOK_URL),
    classTeachers,
    students,
    reports,
    semesterReports,
    messages,
  });
}

async function handleGetDayReport(req, res, url) {
  const session = await requireSession(req);
  const studentId = url.searchParams.get('studentId') || '';
  const date = url.searchParams.get('date') || '';
  if (!isValidDateKey(date)) throw new HttpError(400, 'Format tanggal tidak valid (YYYY-MM-DD).');

  await getAuthorizedStudent(session, studentId);
  const dayEntry = await withTransaction(async (client) => getDayEntry(client, studentId, date));
  return sendJson(res, 200, { ok: true, dayEntry });
}

async function handleGetSemesterDetail(req, res, url) {
  const session = await requireSession(req);
  const studentId = url.searchParams.get('studentId') || '';
  const semesterKey = (url.searchParams.get('semesterKey') || '').trim();
  if (!isValidSemesterKey(semesterKey)) {
    throw new HttpError(400, 'Format semester tidak valid (contoh: 2026/2027-S1).');
  }

  await getAuthorizedStudent(session, studentId);
  const match = /^(\d{4})\/(\d{4})-S([12])$/.exec(semesterKey);
  const y1 = Number(match[1]);
  const y2 = Number(match[2]);
  const semNum = Number(match[3]);
  const startDate = semNum === 1 ? `${y1}-07-01` : `${y2}-01-01`;
  const endDate = semNum === 1 ? `${y1}-12-31` : `${y2}-06-30`;

  const semesterEntry = await withTransaction(async (client) =>
    getSemesterEntry(client, studentId, semesterKey)
  );

  // Sertakan foto harian pada periode semester ini untuk tombol "Ambil dari Foto Harian"
  const dailyRes = await query(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date_key, habit_id, source, note, photo
     FROM report_habits
     WHERE student_id = $1
       AND date >= $2::date
       AND date <= $3::date
       AND photo <> ''
     ORDER BY date DESC, updated_at DESC
     LIMIT 40`,
    [studentId, startDate, endDate]
  );

  const dailyPhotos = dailyRes.rows.map((r) => ({
    dateKey: r.date_key,
    habitId: r.habit_id,
    source: r.source === 'parent' ? 'parent' : 'teacher',
    note: r.note || '',
    photo: r.photo || '',
  }));

  return sendJson(res, 200, { ok: true, semesterEntry, dailyPhotos });
}

async function handleSaveReport(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const fields = validateReportFields(body);
  if (!fields.habitId && !fields.hasTeacherNote) {
    throw new HttpError(400, 'Tidak ada data yang dikirim.');
  }

  const student = await getAuthorizedStudent(session, fields.studentId);
  if (session.role === 'teacher' || session.role === 'principal') {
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
  if (session.role === 'teacher' || session.role === 'principal') {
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

async function handleSaveSemesterReport(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const fields = validateSemesterReportPayload(body);

  const student = await getAuthorizedStudent(session, fields.studentId);
  if (session.role === 'teacher' || session.role === 'principal') {
    const teacher = await getTeacher(session.userId);
    session.actorName = teacher?.name || (session.role === 'principal' ? 'Kepala Sekolah' : 'Guru');
  }

  const semesterEntry = await withTransaction(async (client) => {
    await applySemesterEntry(client, { session, student, fields });
    return getSemesterEntry(client, fields.studentId, fields.semesterKey);
  });

  return sendJson(res, 200, { ok: true, semesterEntry });
}

async function handleUploadSemesterPdfToDrive(req, res) {
  const session = await requireSession(req);
  if (session.role !== 'teacher' && session.role !== 'principal' && session.role !== 'admin') {
    throw new HttpError(403, 'Hanya guru, kepala sekolah, atau admin yang dapat mengarsipkan PDF ke Google Drive.');
  }

  const body = await readJsonBody(req);
  const studentId = body.studentId;
  const semesterKey = typeof body.semesterKey === 'string' ? body.semesterKey.trim() : '';
  const publishedDate =
    typeof body.publishedDate === 'string' && isValidDateKey(body.publishedDate.trim())
      ? body.publishedDate.trim()
      : new Date().toISOString().slice(0, 10);
  const pdfBase64Raw = typeof body.pdfBase64 === 'string' ? body.pdfBase64.trim() : '';
  const teacherOnlyConfirmed = Boolean(body.teacherOnlyConfirmed);

  if (typeof studentId !== 'string' || !studentId) throw new HttpError(400, 'Data anak wajib diisi.');
  if (!isValidSemesterKey(semesterKey)) {
    throw new HttpError(400, 'Format semester tidak valid (contoh: 2026/2027-S1).');
  }
  if (!pdfBase64Raw) throw new HttpError(400, 'File PDF tidak boleh kosong.');
  const pdfBase64 = pdfBase64Raw.replace(/^data:application\/pdf(?:;[^,]*)?;base64,/i, '');
  if (pdfBase64.length > 6 * 1024 * 1024) {
    throw new HttpError(413, 'Ukuran file PDF terlalu besar (maksimal 4 MB).');
  }

  let student;
  let uploaderName = 'Guru';
  if (session.role === 'admin') {
    const admin = await getAdmin(session.userId);
    if (!admin) throw new HttpError(403, 'Akses admin ditolak.');
    const { rows } = await query('SELECT * FROM students WHERE id = $1 AND school_id = $2', [
      studentId,
      admin.school_id,
    ]);
    student = rows[0];
    if (!student) throw new HttpError(404, 'Data anak tidak ditemukan.');
    uploaderName = admin.name;
  } else {
    student = await getAuthorizedStudent(session, studentId);
    const teacher = await getTeacher(session.userId);
    uploaderName = teacher?.name || (session.role === 'principal' ? 'Kepala Sekolah' : 'Guru');
  }

  // Validasi kelengkapan di sisi server:
  // Penilaian Sekolah (Guru) selalu wajib lengkap 7/7.
  // Catatan Rumah (Wali) wajib lengkap 7/7 KECUALI Guru/Kepsek/Admin telah memilih "Sudah Konfirmasi"
  // untuk wali murid yang terkendala gawai/aplikasi (format PDF khusus Guru saja).
  const countRes = await query(
    `SELECT source, COUNT(DISTINCT habit_id)::int AS cnt
     FROM semester_habits
     WHERE student_id = $1 AND semester_key = $2 AND level BETWEEN 1 AND 4
     GROUP BY source`,
    [studentId, semesterKey]
  );
  const bySource = { parent: 0, teacher: 0 };
  for (const r of countRes.rows) {
    if (r.source === 'parent') bySource.parent = Number(r.cnt);
    if (r.source === 'teacher') bySource.teacher = Number(r.cnt);
  }
  if (bySource.teacher < 7) {
    throw new HttpError(
      400,
      `Penilaian Sekolah (Guru) belum lengkap (${bySource.teacher}/7). Harap lengkapi 7 kebiasaan di sekolah terlebih dahulu sebelum mengarsipkan ke Google Drive.`
    );
  }
  if (bySource.parent < 7 && !teacherOnlyConfirmed) {
    throw new HttpError(
      400,
      `Catatan Rumah (Wali Murid) belum lengkap (${bySource.parent}/7). Lakukan konfirmasi terlebih dahulu sebelum mengarsipkan format khusus penilaian guru.`
    );
  }

  const webhookUrl = String(process.env.GDRIVE_WEBHOOK_URL || '').trim();
  const webhookSecret = String(process.env.GDRIVE_SECRET || '').trim();
  const rootFolderId = String(process.env.GDRIVE_ROOT_FOLDER_ID || '').trim();
  const paths = buildDriveArchivePaths(semesterKey, student.class_group, student.name, publishedDate);

  if (!webhookUrl) {
    throw new HttpError(
      503,
      'Integrasi Google Drive belum dihubungkan. Admin perlu mengatur GDRIVE_WEBHOOK_URL dan GDRIVE_SECRET sesuai panduan di docs/google-drive-apps-script.gs.'
    );
  }

  let driveResp;
  let driveJson;
  try {
    driveResp = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: webhookSecret,
        rootFolderId,
        semesterFolder: paths.semesterFolder,
        classFolder: paths.classFolder,
        fileName: paths.fileName,
        mimeType: 'application/pdf',
        pdfBase64,
      }),
    });
    const text = await driveResp.text();
    try {
      driveJson = JSON.parse(text);
    } catch {
      throw new HttpError(502, 'Respon Google Drive tidak valid. Pastikan Web App Apps Script sudah di-deploy dengan akses "Anyone".');
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, `Gagal menghubungi Google Drive: ${err.message || 'koneksi gagal'}`);
  }

  if (!driveResp.ok || !driveJson?.ok) {
    throw new HttpError(502, driveJson?.error || 'Google Drive menolak unggahan file PDF.');
  }

  const fileId = String(driveJson.fileId || '');
  const fileUrl = String(driveJson.fileUrl || '');
  const fileName = String(driveJson.fileName || paths.fileName);

  const semesterEntry = await withTransaction(async (client) => {
    await client.query(
      `UPDATE semester_reports
       SET drive_file_id = $3,
           drive_file_url = $4,
           drive_file_name = $5,
           drive_uploaded_at = now(),
           drive_uploaded_by = $6,
           updated_at = now()
       WHERE student_id = $1 AND semester_key = $2`,
      [studentId, semesterKey, fileId, fileUrl, fileName, uploaderName]
    );
    return getSemesterEntry(client, studentId, semesterKey);
  });

  return sendJson(res, 200, {
    ok: true,
    semesterEntry,
    drive: {
      fileId,
      fileUrl,
      fileName,
      folderPath: driveJson.folderPath || paths.folderPath,
    },
  });
}

async function handleGetMessages(req, res) {
  const session = await requireSession(req);
  if (session.role === 'parent') {
    const { rows } = await query(
      'SELECT * FROM messages WHERE student_id = $1 ORDER BY created_at ASC',
      [session.userId]
    );
    return sendJson(res, 200, { ok: true, messages: rows.map(toMessage) });
  }

  if (session.role === 'teacher' || session.role === 'principal') {
    const allowed = await getAllowedStudents(session);
    const studentIds = Array.from(allowed.keys());
    if (studentIds.length === 0) return sendJson(res, 200, { ok: true, messages: [] });
    const { rows } = await query(
      'SELECT * FROM messages WHERE student_id = ANY($1::text[]) ORDER BY created_at ASC',
      [studentIds]
    );
    return sendJson(res, 200, { ok: true, messages: rows.map(toMessage) });
  }

  return sendJson(res, 200, { ok: true, messages: [] });
}

async function handleSendMessage(req, res) {
  const session = await requireSession(req);
  const body = await readJsonBody(req);
  const studentId = body.studentId;
  const text = assertString(body.text, 'Pesan', { max: MAX_MESSAGE_LENGTH, allowEmpty: true }).trim();
  const audio = assertString(body.audio, 'Pesan suara', { max: MAX_AUDIO_CHARS, allowEmpty: true }).trim();
  const audioDuration = Math.max(0, Math.min(180, Math.round(Number(body.audioDuration) || 0)));

  if (!text && !audio) {
    throw new HttpError(400, 'Pesan teks atau pesan suara tidak boleh kosong.');
  }
  if (audio && !/^data:audio\/[a-zA-Z0-9.+-]+(;[^,]*)?;base64,/.test(audio)) {
    throw new HttpError(400, 'Format rekaman audio tidak valid.');
  }

  const student = await getAuthorizedStudent(session, studentId);
  let senderName;
  let storedSenderRole = session.role;
  if (session.role === 'teacher' || session.role === 'principal') {
    const teacher = await getTeacher(session.userId);
    senderName = teacher?.name || (session.role === 'principal' ? 'Kepala Sekolah' : 'Guru');
    storedSenderRole = teacher?.role === 'principal' ? 'principal' : 'teacher';
  } else {
    senderName = student.parent_name || 'Wali Murid';
    storedSenderRole = 'parent';
  }

  const id = `msg-${crypto.randomUUID()}`;
  const { rows } = await query(
    `INSERT INTO messages (id, student_id, sender_role, sender_name, text, audio, audio_duration)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [id, studentId, storedSenderRole, senderName, text, audio, audio ? audioDuration : 0]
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
  const isStaff = session.role === 'teacher' || session.role === 'principal';

  for (const field of Object.keys(patch)) {
    const value = patch[field];
    const isTeacherOnly = allowedTeacher.includes(field);
    if (!allowedCommon.includes(field) && !(isStaff && isTeacherOnly)) {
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
// Admin Handlers (Kelola Akun & Data Siswa)
// ---------------------------------------------------------------------------

const STUDENT_PALETTES = [
  ['#CFE2FF', '#124A9C'],
  ['#FFD8C6', '#9A3412'],
  ['#E3D8FF', '#5B2FB5'],
  ['#BDE9E7', '#0B5F63'],
  ['#FFE7B0', '#8A4B00'],
  ['#CDEBD6', '#0B5D3B'],
];

async function handleAdminCreateAccount(req, res, overrideBody = null) {
  const { admin } = await requireAdmin(req);
  const body = overrideBody || (await readJsonBody(req));
  const accountType = body.accountType;
  const phone = cleanPhone(body.phone);
  const pin = String(body.pin ?? '').trim();
  const isActive = body.isActive !== false;

  if (!['teacher', 'parent', 'admin', 'principal'].includes(accountType)) {
    throw new HttpError(400, 'Tipe akun tidak valid.');
  }
  if (!isValidPhone(phone)) throw new HttpError(400, 'Nomor HP tidak valid (8-15 digit angka).');
  if (!isValidPin(pin)) throw new HttpError(400, 'PIN harus 6 angka.');

  await assertPhoneAvailable(phone);
  const pinHash = hashPin(pin);

  if (accountType === 'admin') {
    const name = assertString(body.name, 'Nama panggilan', { max: 120, allowEmpty: false }).trim();
    const fullName = assertString(body.fullName || name, 'Nama lengkap', { max: 160, allowEmpty: false }).trim();
    const id = `admin-${crypto.randomUUID()}`;
    const { rows } = await query(
      `INSERT INTO admins (id, school_id, name, full_name, role, phone, pin_hash, is_active)
       VALUES ($1, $2, $3, $4, 'admin', $5, $6, $7)
       RETURNING *`,
      [id, admin.school_id, name, fullName, phone, pinHash, isActive]
    );
    return sendJson(res, 200, { ok: true, account: toSafeAdmin(rows[0]) });
  }

  if (accountType === 'teacher' || accountType === 'principal') {
    const isPrincipal = accountType === 'principal';
    const name = assertString(body.name, isPrincipal ? 'Nama panggilan kepala sekolah' : 'Nama panggilan guru', { max: 120, allowEmpty: false }).trim();
    const fullName = assertString(body.fullName || name, 'Nama lengkap', { max: 160, allowEmpty: false }).trim();
    const classGroup = isPrincipal
      ? ''
      : assertString(body.classGroup || 'TK B', 'Kelompok/Kelas', { max: 40, allowEmpty: false }).trim();
    const id = `${isPrincipal ? 'principal' : 'teacher'}-${crypto.randomUUID()}`;
    const { rows } = await query(
      `INSERT INTO teachers (id, school_id, name, full_name, role, class_group, phone, pin_hash, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [id, admin.school_id, name, fullName, accountType, classGroup, phone, pinHash, isActive]
    );
    return sendJson(res, 200, { ok: true, account: toSafeTeacher(rows[0]) });
  }

  // accountType === 'parent' (terhubung dengan data siswa)
  const studentName = assertString(body.studentName || body.name, 'Nama anak', { max: 120, allowEmpty: false }).trim();
  const parentName = assertString(body.parentName, 'Nama wali murid', { max: 120, allowEmpty: false }).trim();
  const classGroup = assertString(body.classGroup || 'TK B', 'Kelompok/Kelas', { max: 40, allowEmpty: false }).trim();
  const countRes = await query('SELECT count(*)::int AS n FROM students WHERE school_id = $1', [admin.school_id]);
  const pal = STUDENT_PALETTES[countRes.rows[0].n % STUDENT_PALETTES.length];
  const id = `stu-${crypto.randomUUID()}`;
  const { rows } = await query(
    `INSERT INTO students
      (id, school_id, name, initials, class_group, parent_name, phone, pin_hash, abg, afg, attention, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      id,
      admin.school_id,
      studentName,
      makeInitials(studentName),
      classGroup,
      parentName,
      phone,
      pinHash,
      pal[0],
      pal[1],
      Boolean(body.attention),
      isActive,
    ]
  );
  return sendJson(res, 200, { ok: true, student: toSafeStudent(rows[0]) });
}

async function handleAdminUpdateAccount(req, res, accountType, id) {
  const { session, admin } = await requireAdmin(req);
  if (!['teacher', 'parent', 'admin', 'principal'].includes(accountType) || !id) {
    throw new HttpError(400, 'Parameter akun tidak valid.');
  }

  const patch = await readJsonBody(req);

  if (accountType === 'admin' && id === session.userId && patch.isActive === false) {
    throw new HttpError(400, 'Tidak dapat menonaktifkan akun admin yang sedang dipakai.');
  }

  if (patch.phone !== undefined) {
    const phone = cleanPhone(patch.phone);
    if (!isValidPhone(phone)) throw new HttpError(400, 'Nomor HP tidak valid (8-15 digit angka).');
    await assertPhoneAvailable(phone, id);
    patch.phone = phone;
  }

  if (patch.pin !== undefined && patch.pin !== '') {
    const pin = String(patch.pin).trim();
    if (!isValidPin(pin)) throw new HttpError(400, 'PIN harus 6 angka.');
    patch.pinHash = hashPin(pin);
  }

  if (accountType === 'admin') {
    const updates = [];
    const params = [];
    const add = (col, val) => {
      params.push(val);
      updates.push(`${col} = $${params.length}`);
    };
    if (patch.name !== undefined) add('name', assertString(patch.name, 'Nama', { max: 120, allowEmpty: false }).trim());
    if (patch.fullName !== undefined) add('full_name', assertString(patch.fullName, 'Nama lengkap', { max: 160, allowEmpty: false }).trim());
    if (patch.phone !== undefined) add('phone', patch.phone);
    if (patch.pinHash) add('pin_hash', patch.pinHash);
    if (typeof patch.isActive === 'boolean') add('is_active', patch.isActive);
    if (updates.length === 0) throw new HttpError(400, 'Tidak ada perubahan.');
    params.push(id, admin.school_id);
    const { rows } = await query(
      `UPDATE admins SET ${updates.join(', ')}, updated_at = now()
       WHERE id = $${params.length - 1} AND school_id = $${params.length} RETURNING *`,
      params
    );
    if (rows.length === 0) throw new HttpError(404, 'Akun admin tidak ditemukan.');
    if (patch.isActive === false) {
      await query('DELETE FROM sessions WHERE user_id = $1 AND role = $2', [id, 'admin']);
    } else if (patch.pinHash) {
      await query('DELETE FROM sessions WHERE user_id = $1 AND role = $2 AND token <> $3', [
        id,
        'admin',
        session.token,
      ]);
    }
    return sendJson(res, 200, { ok: true, account: toSafeAdmin(rows[0]) });
  }

  if (accountType === 'teacher' || accountType === 'principal') {
    const isPrincipal = accountType === 'principal';
    const updates = [];
    const params = [];
    const add = (col, val) => {
      params.push(val);
      updates.push(`${col} = $${params.length}`);
    };
    if (patch.name !== undefined) add('name', assertString(patch.name, 'Nama', { max: 120, allowEmpty: false }).trim());
    if (patch.fullName !== undefined) add('full_name', assertString(patch.fullName, 'Nama lengkap', { max: 160, allowEmpty: false }).trim());
    if (isPrincipal) {
      add('class_group', '');
    } else if (patch.classGroup !== undefined) {
      add('class_group', assertString(patch.classGroup, 'Kelompok', { max: 40, allowEmpty: false }).trim());
    }
    if (patch.phone !== undefined) add('phone', patch.phone);
    if (patch.pinHash) add('pin_hash', patch.pinHash);
    if (typeof patch.isActive === 'boolean') add('is_active', patch.isActive);
    if (updates.length === 0) throw new HttpError(400, 'Tidak ada perubahan.');
    params.push(id, admin.school_id);
    const { rows } = await query(
      `UPDATE teachers SET ${updates.join(', ')}
       WHERE id = $${params.length - 1} AND school_id = $${params.length} RETURNING *`,
      params
    );
    if (rows.length === 0) throw new HttpError(404, 'Akun tidak ditemukan.');
    if (patch.isActive === false || patch.pinHash) {
      await query("DELETE FROM sessions WHERE user_id = $1 AND role IN ('teacher', 'principal')", [id]);
    }
    return sendJson(res, 200, { ok: true, account: toSafeTeacher(rows[0]) });
  }

  // parent / student
  const updates = [];
  const params = [];
  const add = (col, val) => {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  };
  if (patch.name !== undefined) {
    const v = assertString(patch.name, 'Nama anak', { max: 120, allowEmpty: false }).trim();
    add('name', v);
    add('initials', makeInitials(v));
  }
  if (patch.parentName !== undefined) add('parent_name', assertString(patch.parentName, 'Nama wali', { max: 120, allowEmpty: false }).trim());
  if (patch.classGroup !== undefined) add('class_group', assertString(patch.classGroup, 'Kelompok', { max: 40, allowEmpty: false }).trim());
  if (patch.phone !== undefined) add('phone', patch.phone);
  if (patch.pinHash) add('pin_hash', patch.pinHash);
  if (typeof patch.attention === 'boolean') add('attention', patch.attention);
  if (typeof patch.isActive === 'boolean') add('is_active', patch.isActive);
  if (updates.length === 0) throw new HttpError(400, 'Tidak ada perubahan.');
  params.push(id, admin.school_id);
  const { rows } = await query(
    `UPDATE students SET ${updates.join(', ')}, updated_at = now()
     WHERE id = $${params.length - 1} AND school_id = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw new HttpError(404, 'Data siswa / wali tidak ditemukan.');
  if (patch.isActive === false || patch.pinHash) {
    await query('DELETE FROM sessions WHERE user_id = $1 AND role = $2', [id, 'parent']);
  }
  return sendJson(res, 200, { ok: true, student: toSafeStudent(rows[0]) });
}

async function handleAdminUpdateSchoolSettings(req, res) {
  const { admin } = await requireAdmin(req);
  const body = await readJsonBody(req);

  const updates = [];
  const params = [];
  const add = (col, val) => {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  };

  if (body.dailyReminderEnabled !== undefined) {
    if (typeof body.dailyReminderEnabled !== 'boolean') {
      throw new HttpError(400, 'Nilai pengaturan pengingat harian tidak valid.');
    }
    add('daily_reminder_enabled', body.dailyReminderEnabled);
  }

  if (body.reportDate !== undefined) {
    const cleanDate = String(body.reportDate ?? '').trim();
    if (cleanDate !== '' && !isValidDateKey(cleanDate)) {
      throw new HttpError(400, 'Format tanggal titimangsa rapor tidak valid (YYYY-MM-DD).');
    }
    add('report_date', cleanDate);
  }

  if (updates.length === 0) {
    throw new HttpError(400, 'Tidak ada pengaturan sekolah yang dikirim.');
  }

  params.push(admin.school_id);
  const { rows } = await query(
    `UPDATE schools
     SET ${updates.join(', ')}
     WHERE id = $${params.length}
     RETURNING id, name, npsn, daily_reminder_enabled, report_date`,
    params
  );
  if (rows.length === 0) throw new HttpError(404, 'Data sekolah tidak ditemukan.');
  const sc = rows[0];
  return sendJson(res, 200, {
    ok: true,
    school: {
      name: sc.name,
      npsn: sc.npsn,
      dailyReminderEnabled: Boolean(sc.daily_reminder_enabled),
      reportDate: sc.report_date || '',
    },
  });
}

async function handleAdminDeleteAccount(req, res, accountType, id) {
  const { session, admin } = await requireAdmin(req);
  if (!['teacher', 'parent', 'admin', 'principal'].includes(accountType) || !id) {
    throw new HttpError(400, 'Parameter akun tidak valid.');
  }
  if (accountType === 'admin' && id === session.userId) {
    throw new HttpError(400, 'Tidak dapat menghapus akun admin yang sedang dipakai.');
  }

  const table =
    accountType === 'admin'
      ? 'admins'
      : accountType === 'teacher' || accountType === 'principal'
      ? 'teachers'
      : 'students';
  const del = await query(
    `DELETE FROM ${table} WHERE id = $1 AND school_id = $2 RETURNING id`,
    [id, admin.school_id]
  );
  if (del.rows.length === 0) throw new HttpError(404, 'Data tidak ditemukan.');
  await query('DELETE FROM sessions WHERE user_id = $1 AND role = $2', [id, accountType]);
  return sendJson(res, 200, { ok: true, id });
}

// ---------------------------------------------------------------------------
// Gemini TTS (Suara Karakter Maskot Anak 5 Tahun Natural + Konversi PCM->WAV)
// ---------------------------------------------------------------------------

const TTS_CACHE = new Map(); // cacheKey -> Buffer (WAV)
const TTS_CACHE_MAX = 80;
const TTS_RATE_LIMIT = new Map(); // ip -> { count, resetAt }
const TTS_MAX_TEXT = 450;

function isTtsRateLimited(req) {
  const ip = req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const rec = TTS_RATE_LIMIT.get(ip);
  if (!rec || now > rec.resetAt) {
    TTS_RATE_LIMIT.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  rec.count += 1;
  return rec.count > 90;
}

function pcm16ToWav(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function buildGeminiTtsSpec(text, voiceStyle) {
  const style = voiceStyle === 'lembut' || voiceStyle === 'alami' ? voiceStyle : 'ceria';
  const customVoice = String(process.env.GEMINI_TTS_VOICE || '').trim();
  if (style === 'lembut') {
    return {
      voiceName: customVoice || 'Puck',
      prompt: `Berperanlah sebagai anak laki-laki TK Indonesia usia 5 tahun yang ramah, polos, ringan, dan bersemangat (nada ringan, tidak berat, pengucapan Bahasa Indonesia sangat alami seperti kartun anak Indonesia). Bacakan HANYA teks berikut tanpa menambahkan kata lain:\n\n${text}`,
    };
  }
  if (style === 'alami') {
    return {
      voiceName: customVoice || 'Aoede',
      prompt: `Bacakan teks Bahasa Indonesia berikut dengan suara hangat, lembut, dan jelas seperti guru TK yang penyayang. Ucapkan HANYA isi teks berikut:\n\n${text}`,
    };
  }
  // Default: 'ceria' — Leda (Youthful) diarahkan khusus sebagai suara anak 5 tahun ringan & ceria (seperti pengisi suara kartun anak Indonesia)
  return {
    voiceName: customVoice || 'Leda',
    prompt: `Berperanlah sebagai karakter kartun anak laki-laki TK Indonesia usia 5 tahun yang sangat menggemaskan, bersuara ringan, ceria, polos, lincah, dan sama sekali tidak berat (seperti suara anak kecil Indonesia usia 5 tahun yang nyata saat bercerita dengan ramah dan pelafalan jelas). Ucapkan HANYA teks berikut tanpa menambahkan komentar atau kata lain:\n\n${text}`,
  };
}

async function handleTts(req, res) {
  if (isTtsRateLimited(req)) {
    throw new HttpError(429, 'Terlalu banyak permintaan suara. Coba lagi beberapa saat.');
  }

  const apiKey = String(process.env.GEMINI_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!apiKey) {
    throw new HttpError(
      503,
      'GEMINI_API_KEY belum diatur di server. Menggunakan suara perangkat sebagai pengganti.'
    );
  }

  const body = await readJsonBody(req);
  const rawText = assertString(body.text, 'Teks suara', { max: 1200, allowEmpty: false }).trim();
  const text = rawText.slice(0, TTS_MAX_TEXT);
  const voiceStyle = typeof body.voiceStyle === 'string' ? body.voiceStyle.trim() : 'ceria';

  const cacheKey = crypto.createHash('sha256').update(`${voiceStyle}|${text}`).digest('hex');
  if (TTS_CACHE.has(cacheKey)) {
    const cachedWav = TTS_CACHE.get(cacheKey);
    res.writeHead(200, {
      'Content-Type': 'audio/wav',
      'Content-Length': cachedWav.length,
      'Cache-Control': 'public, max-age=86400',
      'X-TTS-Cache': 'HIT',
      ...corsHeaders(req),
    });
    return res.end(cachedWav);
  }

  const model = String(process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts').trim();
  const { voiceName, prompt } = buildGeminiTtsSpec(text, voiceStyle);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let gResp;
  let gJson;
  try {
    gResp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    });
    gJson = await gResp.json().catch(() => ({}));
  } catch (err) {
    throw new HttpError(502, `Gagal menghubungi Gemini TTS: ${err.message || 'koneksi gagal'}`);
  }

  if (!gResp.ok) {
    const errMsg = gJson?.error?.message || `Gemini TTS mengembalikan status ${gResp.status}`;
    throw new HttpError(502, errMsg);
  }

  const parts = gJson?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p?.inlineData?.data);
  if (!audioPart) {
    throw new HttpError(502, 'Gemini TTS tidak mengembalikan data audio.');
  }

  const mimeType = String(audioPart.inlineData.mimeType || 'audio/L16;codec=pcm;rate=24000');
  const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');

  let outBuf = rawBuf;
  let outMime = 'audio/wav';
  if (/audio\/(l16|pcm)/i.test(mimeType)) {
    const rateMatch = /rate=(\d+)/i.exec(mimeType);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    outBuf = pcm16ToWav(rawBuf, sampleRate, 1, 16);
  } else if (/^audio\//i.test(mimeType)) {
    outMime = mimeType.split(';')[0];
  }

  if (TTS_CACHE.size >= TTS_CACHE_MAX) {
    const firstKey = TTS_CACHE.keys().next().value;
    if (firstKey) TTS_CACHE.delete(firstKey);
  }
  TTS_CACHE.set(cacheKey, outBuf);

  res.writeHead(200, {
    'Content-Type': outMime,
    'Content-Length': outBuf.length,
    'Cache-Control': 'public, max-age=86400',
    'X-TTS-Cache': 'MISS',
    ...corsHeaders(req),
  });
  return res.end(outBuf);
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

// Dipakai oleh server lokal (server.js) maupun Serverless Function Vercel (api/index.js).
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
  res._req = req;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    if (pathname.startsWith('/api/')) {
      if (pathname === '/api/tts' && req.method === 'POST') {
        return await handleTts(req, res);
      }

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

      if (pathname === '/api/account/change-pin' && req.method === 'POST') {
        return await handleChangeOwnPin(req, res);
      }

      if (pathname === '/api/bootstrap' && req.method === 'GET') {
        return await handleBootstrap(req, res);
      }

      if (pathname === '/api/reports/day' && req.method === 'GET') {
        return await handleGetDayReport(req, res, url);
      }

      if (pathname === '/api/reports' && req.method === 'POST') {
        return await handleSaveReport(req, res);
      }

      if (pathname === '/api/reports/batch' && req.method === 'POST') {
        return await handleBatchReports(req, res);
      }

      if (pathname === '/api/semester-reports/detail' && req.method === 'GET') {
        return await handleGetSemesterDetail(req, res, url);
      }

      if (pathname === '/api/semester-reports' && req.method === 'POST') {
        return await handleSaveSemesterReport(req, res);
      }

      if (pathname === '/api/semester-reports/drive-upload' && req.method === 'POST') {
        return await handleUploadSemesterPdfToDrive(req, res);
      }

      if (pathname === '/api/messages' && req.method === 'GET') {
        return await handleGetMessages(req, res);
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

      if (pathname === '/api/admin/school-settings' && req.method === 'PATCH') {
        return await handleAdminUpdateSchoolSettings(req, res);
      }

      if (pathname === '/api/admin/accounts' && req.method === 'POST') {
        return await handleAdminCreateAccount(req, res);
      }

      if (pathname.startsWith('/api/admin/accounts/')) {
        const parts = pathname.replace('/api/admin/accounts/', '').split('/');
        const accountType = decodeURIComponent(parts[0] || '');
        const id = decodeURIComponent(parts[1] || '');
        if (req.method === 'PATCH') {
          return await handleAdminUpdateAccount(req, res, accountType, id);
        }
        if (req.method === 'DELETE') {
          return await handleAdminDeleteAccount(req, res, accountType, id);
        }
      }

      if (pathname === '/api/admin/students' && req.method === 'POST') {
        const body = await readJsonBody(req);
        return await handleAdminCreateAccount(req, res, { ...body, accountType: 'parent' });
      }

      if (pathname.startsWith('/api/admin/students/')) {
        const id = decodeURIComponent(pathname.replace('/api/admin/students/', ''));
        if (req.method === 'PATCH') {
          return await handleAdminUpdateAccount(req, res, 'parent', id);
        }
        if (req.method === 'DELETE') {
          return await handleAdminDeleteAccount(req, res, 'parent', id);
        }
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
