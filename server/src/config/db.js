const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
dotenv.config();

let dbType = null; // 'postgres' | 'sqlite'
let pgPool = null;
let sqliteDb = null;
let dbHost = null;
let dbName = null;
let sqlitePath = null;
let isPersistentStorage = false;
let initialized = false;

// Simple promise mutex to serialize SQLite transactions cleanly
let sqliteTxQueue = Promise.resolve();

function getDatabaseUrlInfo(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return {
      host: parsed.hostname || 'unknown',
      port: parsed.port || '',
      database: (parsed.pathname || '').replace(/^\//, '') || 'default',
      isLocal: parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1',
    };
  } catch (err) {
    return { host: 'unknown', port: '', database: 'unknown', isLocal: false };
  }
}

function shouldUseSsl(rawUrl, info) {
  const sslEnv = (process.env.DATABASE_SSL || '').toLowerCase();
  const pgSslMode = (process.env.PGSSLMODE || '').toLowerCase();
  if (sslEnv === 'false' || sslEnv === '0' || pgSslMode === 'disable') return false;
  if (sslEnv === 'true' || sslEnv === '1' || pgSslMode === 'require') return true;
  if (rawUrl && /sslmode=require/i.test(rawUrl)) return true;
  if (rawUrl && /sslmode=disable/i.test(rawUrl)) return false;
  // Cloud PostgreSQL providers (Render, Neon, Supabase, Railway) require SSL
  return !info.isLocal;
}

function normalizeSqlForSqlite(text, params = []) {
  const expandedParams = [];
  let sqliteSql = text.replace(/\$(\d+)/g, (_, num) => {
    const idx = Number(num) - 1;
    expandedParams.push(params[idx]);
    return '?';
  });
  sqliteSql = sqliteSql.replace(/UUID PRIMARY KEY/gi, 'TEXT PRIMARY KEY');
  sqliteSql = sqliteSql.replace(/TIMESTAMP WITH TIME ZONE/gi, 'DATETIME');
  sqliteSql = sqliteSql.replace(/DOUBLE PRECISION/gi, 'REAL');
  sqliteSql = sqliteSql.replace(/DECIMAL\(\d+,\s*\d+\)/gi, 'REAL');
  sqliteSql = sqliteSql.replace(/NOW\(\)/gi, "datetime('now')");
  return { sql: sqliteSql, params: expandedParams };
}

function runSqliteQuery(conn, text, params = []) {
  return new Promise((resolve, reject) => {
    const normalized = normalizeSqlForSqlite(text, params);
    const sqliteSql = normalized.sql;
    const sqliteParams = normalized.params;
    const trimmed = sqliteSql.trim().toUpperCase();
    if (
      trimmed.startsWith('SELECT') ||
      trimmed.startsWith('WITH') ||
      trimmed.startsWith('PRAGMA')
    ) {
      conn.all(sqliteSql, sqliteParams, (err, rows) => {
        if (err) return reject(err);
        resolve({ rows: rows || [], rowCount: (rows || []).length });
      });
    } else {
      conn.run(sqliteSql, sqliteParams, function (err) {
        if (err) return reject(err);
        resolve({
          rows: [],
          rowCount: this.changes,
          lastID: this.lastID,
        });
      });
    }
  });
}

async function initPostgres(databaseUrl) {
  const { Pool } = require('pg');
  const info = getDatabaseUrlInfo(databaseUrl);
  const useSsl = shouldUseSsl(databaseUrl, info);
  const maxAttempts = 3;
  let lastErr = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: Number(process.env.PG_POOL_MAX) || 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });

    pool.on('error', (err) => {
      console.error(`[DB] Unexpected PostgreSQL pool error (host=${info.host}):`, err.message);
    });

    try {
      const start = Date.now();
      await pool.query('SELECT 1');
      const latency = Date.now() - start;

      pgPool = pool;
      dbType = 'postgres';
      dbHost = info.host;
      dbName = info.database;
      isPersistentStorage = !info.isLocal || process.env.NODE_ENV !== 'production';
      initialized = true;

      console.log(
        `[DB] Connected to PostgreSQL (host=${info.host}, db=${info.database}, ssl=${useSsl}, latency=${latency}ms)`
      );
      return;
    } catch (err) {
      lastErr = err;
      await pool.end().catch(() => {});
      console.error(
        `[DB] PostgreSQL connection attempt ${attempt}/${maxAttempts} failed (host=${info.host}): ${err.message}`
      );
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
  }

  // CRITICAL: Never silently fall back to an empty SQLite database when DATABASE_URL is configured
  throw new Error(
    `PostgreSQL connection failed after ${maxAttempts} attempts (host=${info.host}): ${lastErr?.message}. ` +
      'Refusing to fall back to SQLite so existing data is protected.'
  );
}

async function initSqlite() {
  const sqlite3 = require('sqlite3').verbose();
  const customDbPath = process.env.SQLITE_DB_PATH ? path.resolve(process.env.SQLITE_DB_PATH) : null;
  const dataDir = customDbPath ? path.dirname(customDbPath) : path.join(__dirname, '../../data');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = customDbPath || path.join(dataDir, 'campussplit.db');

  await new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
      sqliteDb = db;
      resolve();
    });
  });

  // Ensure durability and foreign-key enforcement on SQLite
  await runSqliteQuery(sqliteDb, 'PRAGMA foreign_keys = ON');
  await runSqliteQuery(sqliteDb, 'PRAGMA busy_timeout = 5000');
  try {
    await runSqliteQuery(sqliteDb, 'PRAGMA journal_mode = WAL');
  } catch (e) {
    console.warn('[DB] Could not enable SQLite WAL mode:', e.message);
  }

  dbType = 'sqlite';
  dbHost = 'local-disk';
  dbName = path.basename(dbPath);
  sqlitePath = dbPath;
  // Local dev or an explicitly mounted persistent disk is persistent; default Render container disk is ephemeral
  isPersistentStorage =
    process.env.NODE_ENV !== 'production' || Boolean(process.env.SQLITE_DB_PATH);
  initialized = true;

  console.log(`[DB] Connected to SQLite database at: ${dbPath}`);
  if (process.env.NODE_ENV === 'production' && !process.env.SQLITE_DB_PATH) {
    console.error(
      '========================================================================\n' +
        '[DB] CRITICAL WARNING: Running SQLite on default container storage in\n' +
        '[DB] PRODUCTION without DATABASE_URL or SQLITE_DB_PATH!\n' +
        '[DB] Ephemeral cloud filesystems (e.g. Render free plan) WIPE this file\n' +
        '[DB] on restarts/redeploys/idle cycles, causing groups to disappear!\n' +
        '[DB] Fix: Set DATABASE_URL to a persistent PostgreSQL database\n' +
        '[DB] (e.g. Neon, Supabase, or Render PostgreSQL) and restart.\n' +
        '========================================================================'
    );
  }
}

async function initDbClient() {
  if (initialized) return;

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const isProduction = process.env.NODE_ENV === 'production';
  const requirePostgres = (process.env.REQUIRE_POSTGRES || '').toLowerCase() === 'true';

  if (databaseUrl) {
    await initPostgres(databaseUrl);
    return;
  }

  if (isProduction && requirePostgres) {
    throw new Error(
      'DATABASE_URL is required in production (REQUIRE_POSTGRES=true). ' +
        'Refusing to start with ephemeral SQLite storage.'
    );
  }

  await initSqlite();
}

/**
 * Universal query runner: translates $1, $2 to ? for SQLite and normalizes results
 */
function query(text, params = []) {
  if (!initialized) {
    return Promise.reject(new Error('Database client has not been initialized yet.'));
  }
  if (dbType === 'postgres') {
    if (!pgPool) {
      return Promise.reject(new Error('PostgreSQL pool is unavailable.'));
    }
    return pgPool.query(text, params);
  }
  return runSqliteQuery(sqliteDb, text, params);
}

/**
 * Execute multiple statements atomically inside a database transaction.
 * Works safely on both PostgreSQL and SQLite (serialized for SQLite).
 */
async function withTransaction(callback) {
  if (!initialized) {
    throw new Error('Database client has not been initialized yet.');
  }

  if (dbType === 'postgres') {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      const txQuery = (text, params = []) => client.query(text, params);
      const result = await callback(txQuery);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('[DB] PostgreSQL ROLLBACK failed:', rollbackErr.message);
      }
      throw err;
    } finally {
      client.release();
    }
  }

  // SQLite: serialize transactions so concurrent requests cannot nest or collide
  let release;
  const previous = sqliteTxQueue;
  sqliteTxQueue = new Promise((resolve) => {
    release = resolve;
  });

  await previous;
  try {
    await runSqliteQuery(sqliteDb, 'BEGIN IMMEDIATE');
    const txQuery = (text, params = []) => runSqliteQuery(sqliteDb, text, params);
    const result = await callback(txQuery);
    await runSqliteQuery(sqliteDb, 'COMMIT');
    return result;
  } catch (err) {
    try {
      await runSqliteQuery(sqliteDb, 'ROLLBACK');
    } catch (rollbackErr) {
      console.error('[DB] SQLite ROLLBACK failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    release();
  }
}

/**
 * Safely add a column if it does not already exist (idempotent on both PG and SQLite)
 */
async function ensureColumnExists(tableName, columnName, pgDef, sqliteDef) {
  if (dbType === 'postgres') {
    await query(`ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS ${columnName} ${pgDef}`);
    return;
  }
  const colsRes = await query(`PRAGMA table_info(${tableName})`);
  const exists = colsRes.rows.some((c) => c.name === columnName);
  if (!exists) {
    await query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${sqliteDef}`);
  }
}

/**
 * Initialize all database tables, constraints, and indexes safely (never drops or resets data)
 */
async function createTables() {
  const isPostgres = dbType === 'postgres';
  const tsType = isPostgres ? 'TIMESTAMP WITH TIME ZONE' : 'DATETIME';
  const numType = isPostgres ? 'DOUBLE PRECISION' : 'REAL';

  const userTable = `
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      raw_password TEXT,
      avatar_url TEXT,
      upi_id TEXT,
      is_admin INTEGER DEFAULT 0,
      role TEXT DEFAULT 'student',
      admin_id TEXT,
      created_at ${tsType} DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const groupTable = `
    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT DEFAULT 'General',
      invite_code TEXT UNIQUE NOT NULL,
      created_by TEXT NOT NULL,
      created_at ${tsType} DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  const groupMemberTable = `
    CREATE TABLE IF NOT EXISTS group_members (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      joined_at ${tsType} DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(group_id, user_id),
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  const expenseTable = `
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      title TEXT NOT NULL,
      amount ${numType} NOT NULL,
      category TEXT DEFAULT 'General',
      paid_by_id TEXT NOT NULL,
      split_type TEXT DEFAULT 'EQUAL',
      notes TEXT,
      expense_date TEXT NOT NULL,
      created_at ${tsType} DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (paid_by_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  const expenseSplitTable = `
    CREATE TABLE IF NOT EXISTS expense_splits (
      id TEXT PRIMARY KEY,
      expense_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      amount_owed ${numType} NOT NULL,
      percentage ${numType},
      FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  const settlementTable = `
    CREATE TABLE IF NOT EXISTS settlements (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      payer_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      amount ${numType} NOT NULL,
      payment_method TEXT DEFAULT 'UPI',
      notes TEXT,
      settlement_date TEXT NOT NULL,
      created_at ${tsType} DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (payer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `;

  await query(userTable);
  await query(groupTable);
  await query(groupMemberTable);
  await query(expenseTable);
  await query(expenseSplitTable);
  await query(settlementTable);

  // Additive indexes for reliable and fast membership / group lookups
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_groups_created_by ON groups(created_by)',
    'CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id)',
    'CREATE INDEX IF NOT EXISTS idx_expenses_group_id ON expenses(group_id)',
    'CREATE INDEX IF NOT EXISTS idx_expenses_paid_by_id ON expenses(paid_by_id)',
    'CREATE INDEX IF NOT EXISTS idx_expense_splits_expense_id ON expense_splits(expense_id)',
    'CREATE INDEX IF NOT EXISTS idx_settlements_group_id ON settlements(group_id)',
  ];
  for (const idxSql of indexes) {
    await query(idxSql);
  }

  // Safe additive column migrations for older databases
  await ensureColumnExists('users', 'is_admin', 'INTEGER DEFAULT 0', 'INTEGER DEFAULT 0');
  await ensureColumnExists('users', 'role', "TEXT DEFAULT 'student'", "TEXT DEFAULT 'student'");
  await ensureColumnExists('users', 'admin_id', 'TEXT', 'TEXT');
  await ensureColumnExists('users', 'raw_password', 'TEXT', 'TEXT');

  // Backfill role column non-destructively for existing records
  await query("UPDATE users SET role = 'student' WHERE role IS NULL OR role = ''");
  await query(
    "UPDATE users SET role = 'admin' WHERE is_admin = 1 AND role = 'student'"
  );

  // Non-destructive integrity repair: ensure every existing group creator has a membership row
  await repairOrphanGroupCreators();

  console.log(`[DB] Schema verified on ${dbType} (persistent=${isPersistentStorage}).`);
}

/**
 * Securely initialize the Super Admin account ONCE from environment variables.
 * Never hardcodes plaintext passwords in source code and never duplicates records.
 */
async function ensureSuperAdmin() {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  const name = (process.env.SUPER_ADMIN_NAME || 'Super Admin').trim();
  const adminId = (process.env.SUPER_ADMIN_ID || 'ADMIN-KRUNAL-007').trim().toUpperCase();

  if (!email || !password) {
    console.log(
      '[AUTH] SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD not set in environment; skipping Super Admin auto-init.'
    );
    return { status: 'skipped' };
  }

  if (password.length < 6) {
    console.error('[AUTH] SUPER_ADMIN_PASSWORD must be at least 6 characters. Skipping auto-init.');
    return { status: 'invalid_password' };
  }

  const bcrypt = require('bcryptjs');
  const { v4: uuidv4 } = require('uuid');

  const existing = await query(
    'SELECT id, role, is_admin, admin_id FROM users WHERE LOWER(email) = $1',
    [email]
  );

  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    const shouldResetPassword = (process.env.SUPER_ADMIN_RESET_PASSWORD || '').toLowerCase() === 'true';

    if (shouldResetPassword) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(password, salt);
      await query(
        `UPDATE users
         SET role = 'super_admin', is_admin = 1, admin_id = COALESCE(admin_id, $1), password_hash = $2, raw_password = NULL
         WHERE id = $3`,
        [adminId, hash, row.id]
      );
      console.log(`[AUTH] Super Admin ensured & password updated via env (userId=${row.id}).`);
      return { status: 'updated', id: row.id };
    }

    if (row.role !== 'super_admin' || !row.is_admin || !row.admin_id) {
      await query(
        `UPDATE users
         SET role = 'super_admin', is_admin = 1, admin_id = COALESCE(admin_id, $1), raw_password = NULL
         WHERE id = $2`,
        [adminId, row.id]
      );
      console.log(`[AUTH] Existing account promoted to super_admin (userId=${row.id}).`);
      return { status: 'promoted', id: row.id };
    }

    console.log(`[AUTH] Super Admin account already initialized (userId=${row.id}).`);
    return { status: 'exists', id: row.id };
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);
  const userId = uuidv4();
  const upiId = `${email.split('@')[0]}@okaxis`;

  await query(
    `INSERT INTO users (id, name, email, password_hash, raw_password, avatar_url, upi_id, is_admin, role, admin_id)
     VALUES ($1, $2, $3, $4, NULL, $5, $6, 1, 'super_admin', $7)`,
    [
      userId,
      name,
      email,
      passwordHash,
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      upiId,
      adminId,
    ]
  );

  console.log(`[AUTH] Created Super Admin account securely from env (userId=${userId}, adminId=${adminId}).`);
  return { status: 'created', id: userId };
}

/**
 * Safe integrity check & repair: ensures every group's creator has a permanent membership record.
 */
async function repairOrphanGroupCreators() {
  try {
    const missing = await query(
      `SELECT g.id AS group_id, g.created_by AS user_id
       FROM groups g
       INNER JOIN users u ON u.id = g.created_by
       LEFT JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = g.created_by
       WHERE gm.id IS NULL`
    );

    if (missing.rows.length > 0) {
      const { v4: uuidv4 } = require('uuid');
      for (const row of missing.rows) {
        const insertSql =
          dbType === 'postgres'
            ? `INSERT INTO group_members (id, group_id, user_id, role)
               VALUES ($1, $2, $3, 'admin')
               ON CONFLICT (group_id, user_id) DO NOTHING`
            : `INSERT OR IGNORE INTO group_members (id, group_id, user_id, role)
               VALUES ($1, $2, $3, 'admin')`;
        await query(insertSql, [uuidv4(), row.group_id, row.user_id]);
      }
      console.log(`[DB] Integrity check restored ${missing.rows.length} missing creator membership(s).`);
    }
  } catch (err) {
    console.warn('[DB] Integrity check skipped due to error:', err.message);
  }
}

/**
 * Health check that verifies live database connectivity without exposing secrets
 */
async function checkDatabaseHealth() {
  const start = Date.now();
  const warnings = [];

  if (!isPersistentStorage) {
    warnings.push(
      'Database is running on default SQLite container disk without DATABASE_URL. Configure persistent PostgreSQL to prevent data loss on restarts/redeploys.'
    );
  }

  try {
    if (!initialized) {
      return {
        connected: false,
        dbType: dbType || 'uninitialized',
        persistent: false,
        latencyMs: null,
        error: 'Database not initialized',
        warnings,
      };
    }

    await query('SELECT 1');
    const latencyMs = Date.now() - start;

    const requiredTables = ['users', 'groups', 'group_members', 'expenses', 'expense_splits', 'settlements'];
    const tableCounts = {};
    for (const table of requiredTables) {
      const res = await query(`SELECT COUNT(*) AS count FROM ${table}`);
      tableCounts[table] = Number(res.rows[0]?.count ?? res.rows[0]?.['count(*)'] ?? 0);
    }

    const orphanGroupsRes = await query(
      `SELECT COUNT(*) AS count
       FROM groups g
       LEFT JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.id IS NULL`
    );
    const orphanGroupsCount = Number(
      orphanGroupsRes.rows[0]?.count ?? orphanGroupsRes.rows[0]?.['count(*)'] ?? 0
    );
    if (orphanGroupsCount > 0) {
      warnings.push(`Detected ${orphanGroupsCount} group(s) without any membership record.`);
    }

    return {
      connected: true,
      dbType,
      persistent: isPersistentStorage,
      host: dbHost,
      latencyMs,
      tablesOk: true,
      counts: tableCounts,
      integrity: {
        orphanGroups: orphanGroupsCount,
      },
      warnings,
    };
  } catch (err) {
    return {
      connected: false,
      dbType: dbType || 'unknown',
      persistent: isPersistentStorage,
      latencyMs: Date.now() - start,
      tablesOk: false,
      error: err.message,
      warnings,
    };
  }
}

async function closeDb() {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (sqliteDb) {
    await new Promise((resolve) => sqliteDb.close(() => resolve()));
    sqliteDb = null;
  }
  initialized = false;
}

module.exports = {
  initDbClient,
  query,
  withTransaction,
  createTables,
  ensureSuperAdmin,
  checkDatabaseHealth,
  closeDb,
  getDbType: () => dbType || 'uninitialized',
  isDbInitialized: () => initialized,
  isPersistentDb: () => isPersistentStorage,
  getSqlitePath: () => sqlitePath,
};
