const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { JWT_SECRET } = require('../middleware/auth');

const DEFAULT_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=250&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=250&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=250&q=80',
];

function resolveEffectiveRole(userRow) {
  if (userRow?.role === 'super_admin') return 'super_admin';
  if (userRow?.role === 'admin' || Number(userRow?.is_admin) === 1) return 'admin';
  return 'student';
}

function isValidBcryptHash(hash) {
  return typeof hash === 'string' && /^\$2[aby]\$\d{2}\$.{53}$/.test(hash);
}

function isDuplicateEmailError(err) {
  const msg = String(err?.message || '');
  return err?.code === '23505' || err?.code === 'SQLITE_CONSTRAINT' || /UNIQUE constraint failed/i.test(msg);
}

function normalizeEmail(rawEmail) {
  return typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
}

exports.register = async (req, res) => {
  try {
    const { name, email, password, avatar_url, upi_id } = req.body || {};

    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const cleanName = name.trim();
    const normalizedEmail = normalizeEmail(email);

    if (!cleanName || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Check if user already exists (case-insensitive)
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const id = uuidv4();
    const chosenAvatar = avatar_url || DEFAULT_AVATARS[Math.floor(Math.random() * DEFAULT_AVATARS.length)];
    const finalUpi = typeof upi_id === 'string' && upi_id.trim() ? upi_id.trim() : `${normalizedEmail.split('@')[0]}@okaxis`;

    // Always force 'student' role; users can NEVER self-register as admin or super_admin
    await query(
      `INSERT INTO users (id, name, email, password_hash, raw_password, avatar_url, upi_id, is_admin, role, admin_id)
       VALUES ($1, $2, $3, $4, NULL, $5, $6, 0, 'student', NULL)`,
      [id, cleanName, normalizedEmail, passwordHash, chosenAvatar, finalUpi]
    );

    const token = jwt.sign(
      { id, email: normalizedEmail, name: cleanName, is_admin: false, role: 'student', admin_id: null },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    console.log(`[AUTH] REGISTER success: userId=${id}, role=student`);

    res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: {
        id,
        name: cleanName,
        email: normalizedEmail,
        avatar_url: chosenAvatar,
        upi_id: finalUpi,
        is_admin: false,
        role: 'student',
        admin_id: null,
      },
    });
  } catch (err) {
    if (isDuplicateEmailError(err)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('[AUTH] Registration error:', err.message);
    res.status(503).json({ error: 'A temporary authentication service error occurred.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const result = await query(
      'SELECT id, name, email, password_hash, avatar_url, upi_id, is_admin, role, admin_id FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      const countRes = await query('SELECT COUNT(*) AS count FROM users');
      const totalUsers = Number(countRes.rows[0]?.count ?? countRes.rows[0]?.['count(*)'] ?? 0);
      if (totalUsers === 0) {
        console.error(
          '[AUTH] LOGIN failed: users table is EMPTY (0 users)! Configure DATABASE_URL and SUPER_ADMIN_EMAIL/SUPER_ADMIN_PASSWORD in production.'
        );
        return res.status(503).json({
          error: 'A temporary authentication service error occurred.',
          code: 'AUTH_DB_EMPTY',
        });
      }
      console.warn('[AUTH] LOGIN failed: unknown email');
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    if (!isValidBcryptHash(user.password_hash)) {
      console.error(`[AUTH] LOGIN failed: missing or invalid password hash format for userId=${user.id}`);
      return res.status(503).json({
        error: 'A temporary authentication service error occurred.',
        code: 'AUTH_HASH_INVALID',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      console.warn(`[AUTH] LOGIN failed: wrong password for userId=${user.id}`);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const effectiveRole = resolveEffectiveRole(user);
    const isUserAdmin = effectiveRole === 'admin' || effectiveRole === 'super_admin';
    const adminId = isUserAdmin ? user.admin_id || null : null;

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: isUserAdmin,
        role: effectiveRole,
        admin_id: adminId,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    console.log(`[AUTH] LOGIN success: userId=${user.id}, role=${effectiveRole}`);

    res.json({
      message: 'Logged in successfully!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar_url: user.avatar_url,
        upi_id: user.upi_id,
        is_admin: isUserAdmin,
        role: effectiveRole,
        admin_id: adminId,
      },
    });
  } catch (err) {
    console.error('[AUTH] Login error:', err.message);
    res.status(503).json({ error: 'A temporary authentication service error occurred.' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const result = await query(
      'SELECT id, name, email, avatar_url, upi_id, is_admin, role, admin_id, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const u = result.rows[0];
    const effectiveRole = resolveEffectiveRole(u);
    const isUserAdmin = effectiveRole === 'admin' || effectiveRole === 'super_admin';

    res.json({
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        avatar_url: u.avatar_url,
        upi_id: u.upi_id,
        created_at: u.created_at,
        is_admin: isUserAdmin,
        role: effectiveRole,
        admin_id: isUserAdmin ? u.admin_id || null : null,
      },
    });
  } catch (err) {
    console.error('[AUTH] getMe error:', err.message);
    res.status(500).json({ error: 'A temporary authentication service error occurred.' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, avatar_url, upi_id } = req.body;
    const updates = [];
    const params = [];
    let idx = 1;

    if (name) {
      updates.push(`name = $${idx++}`);
      params.push(name.trim());
    }
    if (avatar_url) {
      updates.push(`avatar_url = $${idx++}`);
      params.push(avatar_url.trim());
    }
    if (upi_id !== undefined) {
      updates.push(`upi_id = $${idx++}`);
      params.push(upi_id.trim());
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No profile fields provided to update.' });
    }

    params.push(req.user.id);
    const updateSql = `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}`;
    await query(updateSql, params);

    const refreshed = await query(
      'SELECT id, name, email, avatar_url, upi_id, is_admin, role, admin_id FROM users WHERE id = $1',
      [req.user.id]
    );

    const u = refreshed.rows[0];
    const effectiveRole = resolveEffectiveRole(u);
    res.json({
      message: 'Profile updated successfully!',
      user: {
        ...u,
        role: effectiveRole,
        is_admin: effectiveRole === 'admin' || effectiveRole === 'super_admin',
      },
    });
  } catch (err) {
    console.error('[AUTH] Update profile error:', err.message);
    res.status(500).json({ error: 'Failed to update profile: ' + err.message });
  }
};
