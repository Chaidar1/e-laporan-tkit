-- Skema PostgreSQL E-Laporan 7 Kebiasaan Anak Indonesia Hebat
-- Idempotent: aman dijalankan berulang kali (CREATE ... IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS schools (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  npsn TEXT NOT NULL UNIQUE,
  daily_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  report_date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  phone TEXT NOT NULL UNIQUE CHECK (phone ~ '^[0-9]+$'),
  pin_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('teacher', 'principal')),
  class_group TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL UNIQUE CHECK (phone ~ '^[0-9]+$'),
  pin_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  initials TEXT NOT NULL DEFAULT '',
  class_group TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE CHECK (phone ~ '^[0-9]+$'),
  pin_hash TEXT NOT NULL,
  abg TEXT NOT NULL DEFAULT '#CFE2FF',
  afg TEXT NOT NULL DEFAULT '#124A9C',
  photo TEXT NOT NULL DEFAULT '',
  attention BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_time TEXT NOT NULL DEFAULT '19:30',
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_school_class ON students (school_id, class_group);

CREATE TABLE IF NOT EXISTS day_reports (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  teacher_note TEXT NOT NULL DEFAULT '',
  teacher_note_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, date)
);

CREATE TABLE IF NOT EXISTS report_habits (
  student_id TEXT NOT NULL,
  date DATE NOT NULL,
  habit_id TEXT NOT NULL CHECK (habit_id IN (
    'bangun_pagi', 'beribadah', 'berolahraga', 'makan_sehat',
    'gemar_belajar', 'bermasyarakat', 'tidur_cepat'
  )),
  source TEXT NOT NULL DEFAULT 'teacher' CHECK (source IN ('parent', 'teacher')),
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 4),
  note TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '',
  filled_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, date, habit_id, source),
  FOREIGN KEY (student_id, date) REFERENCES day_reports (student_id, date) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS semester_reports (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  semester_key TEXT NOT NULL,
  teacher_note TEXT NOT NULL DEFAULT '',
  teacher_note_by TEXT NOT NULL DEFAULT '',
  parent_note TEXT NOT NULL DEFAULT '',
  teacher_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  parent_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  drive_file_id TEXT NOT NULL DEFAULT '',
  drive_file_url TEXT NOT NULL DEFAULT '',
  drive_file_name TEXT NOT NULL DEFAULT '',
  drive_uploaded_at TIMESTAMPTZ,
  drive_uploaded_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, semester_key)
);

CREATE TABLE IF NOT EXISTS semester_habits (
  student_id TEXT NOT NULL,
  semester_key TEXT NOT NULL,
  habit_id TEXT NOT NULL CHECK (habit_id IN (
    'bangun_pagi', 'beribadah', 'berolahraga', 'makan_sehat',
    'gemar_belajar', 'bermasyarakat', 'tidur_cepat'
  )),
  source TEXT NOT NULL DEFAULT 'teacher' CHECK (source IN ('parent', 'teacher')),
  level SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 4),
  note TEXT NOT NULL DEFAULT '',
  filled_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, semester_key, habit_id, source),
  FOREIGN KEY (student_id, semester_key) REFERENCES semester_reports (student_id, semester_key) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('teacher', 'parent', 'principal')),
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  audio TEXT NOT NULL DEFAULT '',
  audio_duration INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_student_created ON messages (student_id, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('teacher', 'parent', 'admin', 'principal')),
  user_id TEXT NOT NULL,
  class_group TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- Migrasi aman untuk database yang sudah ada sebelumnya
ALTER TABLE schools ADD COLUMN IF NOT EXISTS daily_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS report_date TEXT NOT NULL DEFAULT '';
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE teachers DROP CONSTRAINT IF EXISTS teachers_role_check;
ALTER TABLE teachers ADD CONSTRAINT teachers_role_check CHECK (role IN ('teacher', 'principal'));
ALTER TABLE students ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_role_check;
ALTER TABLE sessions ADD CONSTRAINT sessions_role_check CHECK (role IN ('teacher', 'parent', 'admin', 'principal'));
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_sender_role_check;
ALTER TABLE messages ADD CONSTRAINT messages_sender_role_check CHECK (sender_role IN ('teacher', 'parent', 'principal'));
ALTER TABLE messages ADD COLUMN IF NOT EXISTS audio TEXT NOT NULL DEFAULT '';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS audio_duration INTEGER NOT NULL DEFAULT 0;
ALTER TABLE day_reports ADD COLUMN IF NOT EXISTS teacher_note_by TEXT NOT NULL DEFAULT '';
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS teacher_note_by TEXT NOT NULL DEFAULT '';
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS teacher_photos JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS parent_photos JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS drive_file_id TEXT NOT NULL DEFAULT '';
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS drive_file_url TEXT NOT NULL DEFAULT '';
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS drive_file_name TEXT NOT NULL DEFAULT '';
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS drive_uploaded_at TIMESTAMPTZ;
ALTER TABLE semester_reports ADD COLUMN IF NOT EXISTS drive_uploaded_by TEXT NOT NULL DEFAULT '';

-- Migrasi source (parent vs teacher) pada report_habits
ALTER TABLE report_habits ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'teacher';
ALTER TABLE report_habits DROP CONSTRAINT IF EXISTS report_habits_source_check;
ALTER TABLE report_habits ADD CONSTRAINT report_habits_source_check CHECK (source IN ('parent', 'teacher'));
DO $$
BEGIN
  IF (
    SELECT count(*)
    FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = 'report_habits'::regclass AND i.indisprimary
  ) = 3 THEN
    UPDATE report_habits rh
    SET source = 'parent'
    FROM students s
    WHERE rh.student_id = s.id AND rh.filled_by = s.parent_name;

    ALTER TABLE report_habits DROP CONSTRAINT IF EXISTS report_habits_pkey;
    ALTER TABLE report_habits ADD PRIMARY KEY (student_id, date, habit_id, source);
  END IF;
END $$;
