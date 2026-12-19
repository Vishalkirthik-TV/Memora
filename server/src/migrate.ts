import { readFile } from 'node:fs/promises';
import { pool } from './db.js';

async function migrate() {
  for (const migrationName of ['001_initial.sql', '002_mobile_sync.sql', '003_photo_storage.sql', '004_people_sync.sql', '005_patient_sync.sql', '006_circles.sql']) {
    const migration = await readFile(new URL(`../migrations/${migrationName}`, import.meta.url), 'utf8');
    await pool.query(migration);
  }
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
