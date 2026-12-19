# E-Laporan 7 Kebiasaan Anak Indonesia Hebat

Aplikasi e-rapor TK IT Ar-Rahman Al-Ikhlas Sindangkerta (React 19 + Vite 6 + Node.js + PostgreSQL).

## Prasyarat

- Node.js 20+
- PostgreSQL 14+ dengan database `e-laporan-anak` yang sudah dibuat.

## Konfigurasi

Semua kredensial dibaca dari environment. Jangan menaruh password di kode sumber.

1. Salin `.env.example` menjadi `.env`.
2. Isi variabel koneksi PostgreSQL di `.env`:

```env
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=password_database_anda
PGDATABASE=e-laporan-anak
```

Variabel lain (opsional): `PORT`, `SESSION_TTL_DAYS`, `MAX_BODY_BYTES`, `CORS_ORIGIN`, `SEED_TEACHER_PIN`, `SEED_PARENT_PIN`.
Alternatif koneksi: isi `DATABASE_URL` (mengalahkan variabel `PG*`).

## Menjalankan

```bash
npm install

# Buat tabel + seed data awal (idempotent, aman diulang)
npm run db:init

# Mode pengembangan: SATU perintah, otomatis menjalankan API (:3000) + Vite (:5173)
npm run dev

# Buka http://localhost:5173

# Jika ingin menjalankan terpisah (opsional):
npm run dev:api  # hanya backend API (:3000)
npm run dev:web  # hanya frontend Vite (:5173)

# Mode produksi
npm run build
npm run server   # menyajikan API + dist/ di http://localhost:3000
```

## Hosting di Vercel

Aplikasi ini siap dijalankan di Vercel:

- Frontend Vite di-build ke `dist/`.
- Backend `/api/*` berjalan sebagai Serverless Function melalui `api/[...path].js` (handler yang sama dengan `server.js`).
- Skema database dibuat otomatis saat request API pertama (aman untuk cold start).

**Penting:** PostgreSQL lokal (`localhost`) tidak bisa diakses dari Vercel. Siapkan PostgreSQL cloud (Neon, Supabase, atau Vercel Postgres), lalu isi environment variable di Vercel (Project Settings → Environment Variables):

| Variable | Contoh / Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL cloud, mis. `postgresql://user:pass@host/db?sslmode=require` |
| `PGSSL` | `true` bila provider membutuhkan SSL (Neon/Supabase/Vercel Postgres) |
| `SESSION_TTL_DAYS` | opsional, default `30` |
| `SEED_TEACHER_PIN` / `SEED_PARENT_PIN` | opsional, PIN akun demo saat seed pertama |

Alternatif `DATABASE_URL`: isi `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` satu per satu.

Catatan Vercel:
- Jangan unggah `.env` (sudah dikecualikan lewat `.vercelignore` dan `.gitignore`).
- Di Vercel, pool koneksi otomatis dibatasi 1 koneksi per instance (`PGPOOL_MAX=1`); gunakan connection string **pooled** dari provider bila tersedia.
- Disarankan menjalankan `npm run db:init` sekali dari komputer lokal yang diarahkan ke database cloud (set `DATABASE_URL`/env lain), agar seed 16 siswa tidak perlu berjalan saat cold start.
- Batas ukuran body Serverless Function Vercel sekitar 4,5 MB; gunakan foto berukuran kecil atau atur `MAX_BODY_BYTES`.

Langkah deploy:
1. Push project ke repositori GitHub (pastikan `.env` tidak ikut).
2. Di Vercel: **Add New Project** → import repo → framework terdeteksi Vite (`npm run build`, output `dist`).
3. Tambahkan environment variables di atas untuk Production/Preview/Development.
4. Deploy, lalu uji login di URL `https://<project>.vercel.app`.

Atau lewat Vercel CLI: `npm i -g vercel`, lalu `vercel`, tambahkan env dengan `vercel env add DATABASE_URL`, dan deploy produksi dengan `vercel --prod`.

## Struktur database

Skema ada di `db/schema.sql` dan dijalankan otomatis saat server mulai (`initDb`):

- `schools` — data sekolah
- `teachers` — akun guru (PIN di-hash dengan scrypt + salt)
- `students` — data anak & akun wali murid (PIN di-hash)
- `day_reports` — catatan harian per anak/tanggal
- `report_habits` — level 1–4 per kebiasaan (7 kebiasaan)
- `messages` — percakapan guru & wali murid
- `sessions` — token sesi (kedaluwarsa otomatis)

## Akun demo (hasil seed, atur lewat `.env`)

| Peran | Nomor HP | PIN |
|---|---|---|
| Guru | `081122334455` | `SEED_TEACHER_PIN` (default `654321`) |
| Wali (Afnan) | `081234567890` | `SEED_PARENT_PIN` (default `123456`) |
