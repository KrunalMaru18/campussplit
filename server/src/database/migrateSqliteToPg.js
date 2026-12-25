/**
 * Safe SQLite -> PostgreSQL Migration Script for CampusSplit
 *
 * 1. Reads all existing records from the local SQLite database (read-only).
 * 2. Saves a timestamped JSON backup in server/data/backup-<timestamp>.json (gitignored).
 * 3. Creates PostgreSQL tables/indexes if they do not exist (never drops tables).
 * 4. Inserts all rows inside a single PostgreSQL transaction using ON CONFLICT DO NOTHING.
 * 5. Verifies row counts before and after migration.
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." node server/src/database/migrateSqliteToPg.js
 *   (Optional: SQLITE_DB_PATH=/path/to/campussplit.db)
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../../.env') });

const sqlite3 = require('sqlite3').verbose();
const { Pool } = require('pg');

const TABLES = [
  { name: 'users', conflict: '(id)' },
  { name: 'groups', conflict: '(id)' },
  { name: 'group_members', conflict: '(group_id, user_id)' },
  { name: 'expenses', conflict: '(id)' },
  { name: 'expense_splits', conflict: '(id)' },
  { name: 'settlements', conflict: '(id)' },
];

function readAllSqlite(db, sql) {
  return new Promise((resolve, reject) => {
    db.all(sql, [], (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

async function run() {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required to migrate to PostgreSQL.');
  }

  const parsedUrl = new URL(databaseUrl);
  const isLocal =
    parsedUrl.hostname === 'localhost' ||
    parsedUrl.hostname === '127.0.0.1' ||
    parsedUrl.hostname === '::1';
  const useSsl = !isLocal && !/sslmode=disable/i.test(databaseUrl);

  const sqlitePath = process.env.SQLITE_DB_PATH
    ? path.resolve(process.env.SQLITE_DB_PATH)
    : path.join(__dirname, '../../data/campussplit.db');

  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`SQLite database not found at: ${sqlitePath}`);
  }

  console.log(`[MIGRATE] Reading SQLite (read-only): ${sqlitePath}`);
  const sqliteDb = await new Promise((resolve, reject) => {
    const db = new sqlite3.Database(sqlitePath, sqlite3.OPEN_READONLY, (err) => {
      if (err) return reject(err);
      resolve(db);
    });
  });

  const snapshot = {};
  const sqliteCounts = {};
  for (const t of TABLES) {
    const rows = await readAllSqlite(sqliteDb, `SELECT * FROM ${t.name}`);
    snapshot[t.name] = rows;
    sqliteCounts[t.name] = rows.length;
  }
  await new Promise((resolve) => sqliteDb.close(() => resolve()));

  // Write local backup before touching PostgreSQL
  const backupDir = path.dirname(sqlitePath);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `backup-${timestamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({ exportedAt: new Date().toISOString(), counts: sqliteCounts, data: snapshot }, null, 2));
  console.log(`[MIGRATE] Backup written to: ${backupPath}`);
  console.log('[MIGRATE] Source SQLite counts:', sqliteCounts);

  // Connect to PostgreSQL and ensure schema exists via config/db.js
  const { initDbClient, createTables, closeDb } = require('../config/db');
  await initDbClient();
  await createTables();
  await closeDb();

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });

  const client = await pool.connect();
  const insertedCounts = {};
  const beforePgCounts = {};
  const afterPgCounts = {};

  try {
    await client.query('BEGIN');

    for (const t of TABLES) {
      const beforeRes = await client.query(`SELECT COUNT(*) AS count FROM ${t.name}`);
      beforePgCounts[t.name] = Number(beforeRes.rows[0].count);

      const rows = snapshot[t.name];
      let inserted = 0;

      for (const row of rows) {
        const columns = Object.keys(row);
        const values = columns.map((c) => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
        const colList = columns.join(', ');

        const res = await client.query(
          `INSERT INTO ${t.name} (${colList}) VALUES (${placeholders}) ON CONFLICT ${t.conflict} DO NOTHING`,
          values
        );
        inserted += res.rowCount || 0;
      }

      insertedCounts[t.name] = inserted;
    }

    await client.query('COMMIT');

    for (const t of TABLES) {
      const afterRes = await client.query(`SELECT COUNT(*) AS count FROM ${t.name}`);
      afterPgCounts[t.name] = Number(afterRes.rows[0].count);
    }

    console.log('[MIGRATE] PostgreSQL counts BEFORE:', beforePgCounts);
    console.log('[MIGRATE] Newly inserted rows:     ', insertedCounts);
    console.log('[MIGRATE] PostgreSQL counts AFTER: ', afterPgCounts);
    console.log('[MIGRATE] Migration committed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[MIGRATE] Transaction rolled back due to error:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('[MIGRATE] FAILED:', err.message);
  process.exit(1);
});
