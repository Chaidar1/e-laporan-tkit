import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

dotenv.config({ quiet: true });

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_LOCK_ID = 727001;
const IS_SERVERLESS = Boolean(process.env.VERCEL);

function buildPoolConfig() {
  const common = {
    max: Number(process.env.PGPOOL_MAX || (IS_SERVERLESS ? 1 : 10)),
    idleTimeoutMillis: IS_SERVERLESS ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: IS_SERVERLESS,
  };

  let config;
  if (process.env.DATABASE_URL) {
    config = { ...common, connectionString: process.env.DATABASE_URL };
  } else {
    config = { ...common };
    if (process.env.PGHOST) config.host = process.env.PGHOST;
    if (process.env.PGPORT) config.port = Number(process.env.PGPORT);
    if (process.env.PGUSER) config.user = process.env.PGUSER;
    if (process.env.PGPASSWORD) config.password = process.env.PGPASSWORD;
    if (process.env.PGDATABASE) config.database = process.env.PGDATABASE;
  }

  const sslFlag = String(process.env.PGSSL || process.env.DATABASE_SSL || '').toLowerCase();
  if (['1', 'true', 'yes', 'require'].includes(sslFlag)) {
    // Umum dipakai provider cloud (Neon, Supabase, Vercel Postgres, dll).
    config.ssl = { rejectUnauthorized: false };
  }

  return config;
}

if (!process.env.DATABASE_URL && !process.env.PGDATABASE) {
  console.warn('[db] PGDATABASE / DATABASE_URL belum diatur. Periksa file .env.');
} else if (!process.env.DATABASE_URL && process.env.PGHOST && !['localhost', '127.0.0.1', '::1'].includes(process.env.PGHOST) && !process.env.PGSSL && process.env.VERCEL) {
  console.warn('[db] Host database remote di Vercel: pertimbangkan mengisi PGSSL=true bila provider membutuhkan SSL.');
}

export const pool = new Pool(buildPoolConfig());
pool.on('error', (err) => {
  console.error('[db] Kesalahan koneksi pool PostgreSQL:', err.message);
});

export function query(text, params) {
  return pool.query(text, params);
}

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Menjalankan skema (idempotent) dan seed data awal bila database masih kosong.
 * Memakai advisory lock agar aman saat beberapa instance serverless start bersamaan.
 */
export async function initDb({ seed = true } = {}) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SCHEMA_LOCK_ID]);
    await client.query(schemaSql);

    if (seed) {
      const { rows } = await client.query('SELECT 1 FROM schools LIMIT 1');
      if (rows.length === 0) {
        const { seedDatabase } = await import('./seed.js');
        await seedDatabase(client);
        console.log('[db] Database kosong terdeteksi: data awal berhasil di-seed.');
      } else {
        const adminRes = await client.query('SELECT 1 FROM admins LIMIT 1');
        if (adminRes.rows.length === 0) {
          const { seedDefaultAdmin } = await import('./seed.js');
          await seedDefaultAdmin(client);
          console.log('[db] Akun admin default berhasil ditambahkan.');
        }
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  await pool.end();
}
