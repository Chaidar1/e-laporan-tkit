import { closeDb, initDb, pool } from './index.js';

try {
  await initDb({ seed: true });
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*) FROM schools)::int AS schools,
       (SELECT count(*) FROM teachers)::int AS teachers,
       (SELECT count(*) FROM students)::int AS students,
       (SELECT count(*) FROM day_reports)::int AS day_reports,
       (SELECT count(*) FROM report_habits)::int AS report_habits,
       (SELECT count(*) FROM messages)::int AS messages`
  );
  console.log('Inisialisasi database selesai:', rows[0]);
} catch (err) {
  console.error('Gagal inisialisasi database:', err.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
