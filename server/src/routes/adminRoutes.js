const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateToken } = require('../middleware/auth');
const { query } = require('../config/db');

// Live DB-backed RBAC helper (never relies on email string matching)
async function loadCurrentRole(userId) {
  const res = await query('SELECT id, role, is_admin, admin_id FROM users WHERE id = $1', [userId]);
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  if (row.role === 'super_admin') return 'super_admin';
  if (row.role === 'admin' || Number(row.is_admin) === 1) return 'admin';
  return 'student';
}

// Allows admin OR super_admin (verified against database)
async function requireAdmin(req, res, next) {
  try {
    const dbRole = await loadCurrentRole(req.user?.id);
    if (dbRole !== 'admin' && dbRole !== 'super_admin') {
      return res.status(403).json({ error: 'Access denied: Administrator privileges required.' });
    }
    req.user.role = dbRole;
    next();
  } catch (err) {
    console.error('[AUTH] requireAdmin DB error:', err.message);
    res.status(500).json({ error: 'Failed to verify administrator privileges.' });
  }
}

// Strictly requires super_admin role (verified against database)
async function requireSuperAdmin(req, res, next) {
  try {
    const dbRole = await loadCurrentRole(req.user?.id);
    if (dbRole !== 'super_admin') {
      return res.status(403).json({ error: 'Access denied: Super Admin privileges required.' });
    }
    req.user.role = dbRole;
    next();
  } catch (err) {
    console.error('[AUTH] requireSuperAdmin DB error:', err.message);
    res.status(500).json({ error: 'Failed to verify Super Admin privileges.' });
  }
}

// Public Admin Login (still strictly checks DB password hash & role)
router.post('/login', adminController.adminLogin);

// Protected Admin Routes (admin & super_admin)
router.use(authenticateToken);
router.use(requireAdmin);

router.get('/stats', adminController.getAdminStats);
router.get('/users', adminController.getAdminUsers);
router.put('/users/:userId', adminController.updateUserDetails);
router.get('/groups', adminController.getAdminGroups);
router.delete('/groups/:groupId', adminController.deleteAdminGroup);
router.get('/activity', adminController.getAdminActivity);

// Strictly Super Admin-only endpoints
router.put('/users/:userId/role', requireSuperAdmin, adminController.toggleAdminStatus);
router.put('/users/:userId/password', requireSuperAdmin, adminController.updateUserPassword);
router.delete('/users/:userId', requireSuperAdmin, adminController.deleteUser);
router.post('/clear-transactions', requireSuperAdmin, adminController.clearAllTransactions);

module.exports = router;
