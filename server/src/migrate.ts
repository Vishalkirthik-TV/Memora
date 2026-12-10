import { readFile } from 'node:fs/promises';
import { pool } from './db.js';

async function migrate() {
  const migration = await readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8');
  await pool.query(migration);
  console.info('NeoMemory database schema is ready.');
}

migrate()
  .catch((error: unknown) => {
    console.error('Database migration failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
