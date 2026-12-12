import { initDatabase } from './db.mjs';

async function main() {
  const pool = await initDatabase();
  try {
    const res = await pool.query('SELECT COUNT(*)::int AS users_count FROM users');
    console.log(`PostgreSQL schema verified successfully (users: ${res.rows[0]?.users_count ?? 0}).`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Database initialization failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
