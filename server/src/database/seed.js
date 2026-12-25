const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { initDbClient, createTables, query, getDbType, isDbInitialized } = require('../config/db');

async function seed({ reset = false } = {}) {
  console.log('[SEED] Starting non-destructive database seed for CampusSplit...');

  if (!isDbInitialized()) {
    await initDbClient();
    await createTables();
  }

  // Only allow destructive reset when explicitly requested outside production
  if (reset) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Refusing to reset database tables in production!');
    }
    console.log('[SEED] --reset flag provided in non-production environment. Clearing tables...');
    await query('DELETE FROM settlements');
    await query('DELETE FROM expense_splits');
    await query('DELETE FROM expenses');
    await query('DELETE FROM group_members');
    await query('DELETE FROM groups');
    await query('DELETE FROM users');
  }

  const salt = await bcrypt.genSalt(10);
  const demoStudentPassword = process.env.SEED_DEMO_PASSWORD || 'password123';
  const commonPasswordHash = await bcrypt.hash(demoStudentPassword, salt);
  const isPg = getDbType() === 'postgres';

  const insertIgnore = (table, cols, placeholders, conflictClause) =>
    isPg
      ? `INSERT INTO ${table} (${cols}) VALUES (${placeholders}) ON CONFLICT ${conflictClause} DO NOTHING`
      : `INSERT OR IGNORE INTO ${table} (${cols}) VALUES (${placeholders})`;

  // 1. Create sample student users (Super Admin is provisioned separately via SUPER_ADMIN_* env vars)
  const users = [
    {
      id: 'u-aarav-102',
      name: 'Aarav Sharma',
      email: 'aarav@campus.edu',
      password_hash: commonPasswordHash,
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
      upi_id: 'aaravsharma@okhdfcbank',
    },
    {
      id: 'u-priya-103',
      name: 'Priya Patel',
      email: 'priya@campus.edu',
      password_hash: commonPasswordHash,
      avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
      upi_id: 'priyapatel@oksbi',
    },
    {
      id: 'u-rohan-104',
      name: 'Rohan Verma',
      email: 'rohan@campus.edu',
      password_hash: commonPasswordHash,
      avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
      upi_id: 'rohanv@paytm',
    },
    {
      id: 'u-sneha-105',
      name: 'Sneha Kulkarni',
      email: 'sneha@campus.edu',
      password_hash: commonPasswordHash,
      avatar_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=250&q=80',
      upi_id: 'snehak@icici',
    },
  ];

  for (const u of users) {
    await query(
      insertIgnore(
        'users',
        'id, name, email, password_hash, raw_password, avatar_url, upi_id, is_admin, role, admin_id',
        '$1, $2, $3, $4, $5, $6, $7, $8, $9, $10',
        '(id)'
      ),
      [u.id, u.name, u.email, u.password_hash, demoStudentPassword, u.avatar_url, u.upi_id, 0, 'student', null]
    );
  }
  console.log(`[SEED] Ensured ${users.length} sample users exist.`);

  // 2. Create Groups (idempotent - never overwrites existing groups)
  const groups = [
    {
      id: 'g-hostel-302',
      name: 'Hostel Roommates (Room 302)',
      description: 'Hostel grocery, electricity, wifi, and cleaning bills',
      category: 'Hostel',
      invite_code: 'ROOM302',
      created_by: 'u-aarav-102',
      members: ['u-aarav-102', 'u-rohan-104'],
    },
    {
      id: 'g-goa-trip',
      name: 'College Trip to Goa',
      description: 'Sem break road trip - fuel, beach villa, water sports & cafe',
      category: 'Trip',
      invite_code: 'GOA2026',
      created_by: 'u-aarav-102',
      members: ['u-aarav-102', 'u-priya-103', 'u-rohan-104', 'u-sneha-105'],
    },
    {
      id: 'g-canteen-squad',
      name: 'Food & Outings Squad',
      description: 'Campus canteen snacks, chai breaks, Zomato & weekend dinners',
      category: 'Food',
      invite_code: 'CHAI100',
      created_by: 'u-priya-103',
      members: ['u-priya-103', 'u-sneha-105'],
    },
    {
      id: 'g-birthday-bash',
      name: 'Birthday Party',
      description: 'Surprise celebration, customized cake, gifts and dinner buffet',
      category: 'Celebration',
      invite_code: 'BDAYBASH',
      created_by: 'u-rohan-104',
      members: ['u-aarav-102', 'u-priya-103', 'u-rohan-104'],
    },
  ];

  for (const g of groups) {
    await query(
      insertIgnore(
        'groups',
        'id, name, description, category, invite_code, created_by',
        '$1, $2, $3, $4, $5, $6',
        '(id)'
      ),
      [g.id, g.name, g.description, g.category, g.invite_code, g.created_by]
    );

    for (const memId of g.members) {
      await query(
        insertIgnore(
          'group_members',
          'id, group_id, user_id, role',
          '$1, $2, $3, $4',
          '(group_id, user_id)'
        ),
        [uuidv4(), g.id, memId, memId === g.created_by ? 'admin' : 'member']
      );
    }
  }
  console.log(`[SEED] Ensured ${groups.length} sample groups with memberships exist.`);
  console.log('[SEED] Database seed finished safely.');
}

if (require.main === module) {
  const shouldReset = process.argv.includes('--reset');
  seed({ reset: shouldReset })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seed };
