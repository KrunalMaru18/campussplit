const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, withTransaction, getDbType } = require('../config/db');
const { calculateGroupBalances } = require('../services/debtSimplifier');
const { JWT_SECRET } = require('../middleware/auth');
const { emitToGroup, emitToAdmin } = require('../config/socket');

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'CAMPUS-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getMembershipInsertSql() {
  if (getDbType() === 'postgres') {
    return `INSERT INTO group_members (id, group_id, user_id, role)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (group_id, user_id) DO NOTHING`;
  }
  return `INSERT OR IGNORE INTO group_members (id, group_id, user_id, role)
          VALUES ($1, $2, $3, $4)`;
}

function isUniqueConstraintError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return err?.code === '23505' || msg.includes('unique constraint') || msg.includes('duplicate key');
}

// 1. Create a new group (atomic transaction: group + creator membership)
exports.createGroup = async (req, res) => {
  try {
    const { name, description, category } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required.' });
    }

    const userId = req.user.id;
    const finalCategory = category || 'General';
    const trimmedName = name.trim();
    const trimmedDesc = description ? description.trim() : '';

    // Verify creator exists in users table
    const userCheck = await query('SELECT id FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      console.warn(`[GROUP] CREATE failed: creator userId=${userId} not found in database`);
      return res.status(401).json({ error: 'Your account record was not found. Please log in again.' });
    }

    let createdGroup = null;
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const groupId = uuidv4();
      const inviteCode = generateInviteCode();
      const memberId = uuidv4();

      try {
        await withTransaction(async (txQuery) => {
          await txQuery(
            `INSERT INTO groups (id, name, description, category, invite_code, created_by)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [groupId, trimmedName, trimmedDesc, finalCategory, inviteCode, userId]
          );

          await txQuery(
            getMembershipInsertSql(),
            [memberId, groupId, userId, 'admin']
          );
        });

        createdGroup = {
          id: groupId,
          name: trimmedName,
          description: trimmedDesc,
          category: finalCategory,
          invite_code: inviteCode,
          created_by: userId,
        };
        break;
      } catch (txErr) {
        if (isUniqueConstraintError(txErr) && attempt < maxAttempts) {
          console.warn(`[GROUP] Invite code collision on attempt ${attempt}, retrying...`);
          continue;
        }
        throw txErr;
      }
    }

    console.log(
      `[GROUP] CREATE success: groupId=${createdGroup.id}, code=${createdGroup.invite_code}, creator=${userId}, db=${getDbType()}`
    );

    res.status(201).json({
      message: 'Group created successfully!',
      group: createdGroup,
    });
  } catch (err) {
    console.error(`[GROUP] CREATE failed (userId=${req.user?.id}):`, err.message);
    res.status(500).json({ error: 'Failed to create group: ' + err.message });
  }
};

// 2. List all groups current user belongs to OR created (auto-repairs missing creator membership)
exports.getUserGroups = async (req, res) => {
  try {
    const userId = req.user.id;

    const groupResult = await query(
      `SELECT g.id, g.name, g.description, g.category, g.invite_code, g.created_by, g.created_at,
              COALESCE(gm.role, 'admin') AS role,
              COALESCE(gm.joined_at, g.created_at) AS joined_at,
              gm.id AS membership_id
       FROM groups g
       LEFT JOIN group_members gm ON g.id = gm.group_id AND gm.user_id = $1
       WHERE gm.user_id = $1 OR g.created_by = $1
       ORDER BY g.created_at DESC`,
      [userId]
    );

    const groups = [];

    for (const group of groupResult.rows) {
      // Self-heal legacy orphan group where creator's membership record was missing
      if (!group.membership_id && group.created_by === userId) {
        try {
          await query(getMembershipInsertSql(), [uuidv4(), group.id, userId, 'admin']);
          console.warn(`[GROUP] Repaired missing creator membership for groupId=${group.id}, userId=${userId}`);
        } catch (repairErr) {
          console.warn(`[GROUP] Could not repair creator membership for groupId=${group.id}:`, repairErr.message);
        }
      }

      const membersRes = await query(
        `SELECT u.id, u.name, u.email, u.avatar_url, u.upi_id, gm.role
         FROM group_members gm
         INNER JOIN users u ON gm.user_id = u.id
         WHERE gm.group_id = $1`,
        [group.id]
      );

      const expenseRes = await query(
        `SELECT id, amount, paid_by_id FROM expenses WHERE group_id = $1`,
        [group.id]
      );

      const expenseIds = expenseRes.rows.map((e) => e.id);
      let splits = [];
      if (expenseIds.length > 0) {
        const placeholders = expenseIds.map((_, i) => `$${i + 1}`).join(',');
        const splitRes = await query(
          `SELECT expense_id, user_id, amount_owed FROM expense_splits WHERE expense_id IN (${placeholders})`,
          expenseIds
        );
        splits = splitRes.rows;
      }

      const settlementRes = await query(
        `SELECT payer_id, receiver_id, amount FROM settlements WHERE group_id = $1`,
        [group.id]
      );

      const expensesWithSplits = expenseRes.rows.map((e) => ({
        ...e,
        splits: splits.filter((s) => s.expense_id === e.id),
      }));

      const balanceData = calculateGroupBalances(
        membersRes.rows,
        expensesWithSplits,
        settlementRes.rows
      );

      const userBalance = balanceData.memberBalances.find((mb) => mb.user.id === userId);
      const totalSpending = expenseRes.rows.reduce((sum, e) => sum + Number(e.amount || 0), 0);

      groups.push({
        ...group,
        members: membersRes.rows,
        memberCount: membersRes.rows.length,
        totalSpending: Math.round(totalSpending * 100) / 100,
        myBalance: userBalance ? userBalance.netBalance : 0,
        myStatus: userBalance ? userBalance.status : 'settled',
      });
    }

    res.json({ groups });
  } catch (err) {
    console.error(`[GROUP] LIST failed (userId=${req.user?.id}):`, err.message);
    res.status(500).json({ error: 'Failed to fetch groups: ' + err.message });
  }
};

// 3. Get single group details with members, expenses, balances & settlements
exports.getGroupById = async (req, res) => {
  try {
    const { groupId } = req.params;
    const userId = req.user.id;

    const groupRes = await query('SELECT * FROM groups WHERE id = $1', [groupId]);
    if (groupRes.rows.length === 0) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    const group = groupRes.rows[0];

    const membership = await query(
      'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, userId]
    );

    let effectiveRole = membership.rows[0]?.role;
    if (membership.rows.length === 0) {
      if (group.created_by === userId) {
        // Self-heal legacy orphan membership for the group creator only
        await query(getMembershipInsertSql(), [uuidv4(), groupId, userId, 'admin']).catch(() => {});
        effectiveRole = 'admin';
        console.warn(`[GROUP] Repaired missing creator membership on GET groupId=${groupId}, userId=${userId}`);
      } else {
        return res.status(403).json({ error: 'You are not a member of this group.' });
      }
    }

    const membersRes = await query(
      `SELECT u.id, u.name, u.email, u.avatar_url, u.upi_id, gm.role, gm.joined_at
       FROM group_members gm
       INNER JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
       ORDER BY gm.joined_at ASC`,
      [groupId]
    );

    const expensesRes = await query(
      `SELECT e.*, u.name as paid_by_name, u.avatar_url as paid_by_avatar
       FROM expenses e
       INNER JOIN users u ON e.paid_by_id = u.id
       WHERE e.group_id = $1
       ORDER BY e.expense_date DESC, e.created_at DESC`,
      [groupId]
    );

    const expenseIds = expensesRes.rows.map((e) => e.id);
    let splits = [];
    if (expenseIds.length > 0) {
      const placeholders = expenseIds.map((_, i) => `$${i + 1}`).join(',');
      const splitRes = await query(
        `SELECT es.*, u.name as user_name, u.avatar_url as user_avatar
         FROM expense_splits es
         INNER JOIN users u ON es.user_id = u.id
         WHERE es.expense_id IN (${placeholders})`,
        expenseIds
      );
      splits = splitRes.rows;
    }

    const expensesWithSplits = expensesRes.rows.map((e) => ({
      ...e,
      splits: splits.filter((s) => s.expense_id === e.id),
    }));

    const settlementsRes = await query(
      `SELECT s.*,
              p.name as payer_name, p.avatar_url as payer_avatar,
              r.name as receiver_name, r.avatar_url as receiver_avatar
       FROM settlements s
       INNER JOIN users p ON s.payer_id = p.id
       INNER JOIN users r ON s.receiver_id = r.id
       WHERE s.group_id = $1
       ORDER BY s.settlement_date DESC, s.created_at DESC`,
      [groupId]
    );

    const balances = calculateGroupBalances(
      membersRes.rows,
      expensesWithSplits,
      settlementsRes.rows
    );

    const totalSpending = expensesRes.rows.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    res.json({
      group: {
        ...group,
        totalSpending: Math.round(totalSpending * 100) / 100,
        currentUserRole: effectiveRole,
      },
      members: membersRes.rows,
      expenses: expensesWithSplits,
      settlements: settlementsRes.rows,
      balances,
    });
  } catch (err) {
    console.error(`[GROUP] GET_BY_ID failed (groupId=${req.params?.groupId}, userId=${req.user?.id}):`, err.message);
    res.status(500).json({ error: 'Failed to retrieve group details: ' + err.message });
  }
};

// 4. Join group by Invite Code (atomic, duplicate-safe)
exports.joinGroupByInviteCode = async (req, res) => {
  try {
    const { inviteCode } = req.body;
    const userId = req.user.id;

    if (!inviteCode || !inviteCode.trim()) {
      return res.status(400).json({ error: 'Invite code is required.' });
    }

    const result = await withTransaction(async (txQuery) => {
      const userCheck = await txQuery('SELECT id FROM users WHERE id = $1', [userId]);
      if (userCheck.rows.length === 0) {
        return { errorStatus: 401, error: 'Your account record was not found. Please log in again.' };
      }

      const groupRes = await txQuery(
        'SELECT id, name FROM groups WHERE UPPER(invite_code) = UPPER($1)',
        [inviteCode.trim()]
      );

      if (groupRes.rows.length === 0) {
        return { errorStatus: 404, error: 'Invalid invite code. Group not found.' };
      }

      const group = groupRes.rows[0];
      const existing = await txQuery(
        'SELECT id FROM group_members WHERE group_id = $1 AND user_id = $2',
        [group.id, userId]
      );

      if (existing.rows.length > 0) {
        return { alreadyMember: true, group };
      }

      await txQuery(getMembershipInsertSql(), [uuidv4(), group.id, userId, 'member']);
      return { alreadyMember: false, group };
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ error: result.error });
    }

    if (result.alreadyMember) {
      console.log(`[GROUP] JOIN already member: groupId=${result.group.id}, userId=${userId}`);
      return res.json({ message: 'You are already a member of this group!', group: result.group });
    }

    console.log(`[GROUP] JOIN success: groupId=${result.group.id}, userId=${userId}, db=${getDbType()}`);
    emitToGroup(result.group.id, 'MEMBER_JOINED', { groupId: result.group.id, userId });

    res.json({
      message: `You successfully joined ${result.group.name}!`,
      group: result.group,
    });
  } catch (err) {
    console.error(`[GROUP] JOIN failed (userId=${req.user?.id}):`, err.message);
    res.status(500).json({ error: 'Failed to join group: ' + err.message });
  }
};

// 5. Add member by email (atomic, authorized, duplicate-safe)
exports.addMemberByEmail = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { email } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Member email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await withTransaction(async (txQuery) => {
      // Ensure group exists and requester is a member
      const groupCheck = await txQuery('SELECT id FROM groups WHERE id = $1', [groupId]);
      if (groupCheck.rows.length === 0) {
        return { errorStatus: 404, error: 'Group not found.' };
      }

      const requesterMember = await txQuery(
        'SELECT id FROM group_members WHERE group_id = $1 AND user_id = $2',
        [groupId, req.user.id]
      );
      if (requesterMember.rows.length === 0) {
        return { errorStatus: 403, error: 'Only group members can add new members.' };
      }

      const userRes = await txQuery(
        'SELECT id, name, email FROM users WHERE LOWER(email) = $1',
        [normalizedEmail]
      );

      let targetUserId;
      if (userRes.rows.length > 0) {
        targetUserId = userRes.rows[0].id;
      } else {
        const placeholderId = uuidv4();
        const placeholderName = normalizedEmail.split('@')[0];
        const defaultPassHash = '$2a$10$WkL8mC1FzU5E3qT5i8mOzeEfxo7f7QyAkyY/wOqZJzJ.rV2BvU3K.';
        const avatar = `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${placeholderName}`;

        await txQuery(
          `INSERT INTO users (id, name, email, password_hash, avatar_url, upi_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [placeholderId, placeholderName, normalizedEmail, defaultPassHash, avatar, `${placeholderName}@okaxis`]
        );
        targetUserId = placeholderId;
      }

      const existing = await txQuery(
        'SELECT id FROM group_members WHERE group_id = $1 AND user_id = $2',
        [groupId, targetUserId]
      );

      if (existing.rows.length > 0) {
        return { errorStatus: 400, error: 'User is already a member of this group.' };
      }

      await txQuery(getMembershipInsertSql(), [uuidv4(), groupId, targetUserId, 'member']);
      return { targetUserId };
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ error: result.error });
    }

    console.log(`[GROUP] ADD_MEMBER success: groupId=${groupId}, memberUserId=${result.targetUserId}, by=${req.user.id}`);
    res.json({ message: 'Member added to group successfully!' });
  } catch (err) {
    console.error(`[GROUP] ADD_MEMBER failed (groupId=${req.params?.groupId}):`, err.message);
    res.status(500).json({ error: 'Failed to add member: ' + err.message });
  }
};

// 6. Update group details
exports.updateGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { name, description, category } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required.' });
    }

    const memberRes = await query(
      'SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, req.user.id]
    );

    if (memberRes.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    await query(
      `UPDATE groups SET name = $1, description = $2, category = $3 WHERE id = $4`,
      [name.trim(), description ? description.trim() : '', category || 'General', groupId]
    );

    console.log(`[GROUP] UPDATE success: groupId=${groupId}, by=${req.user.id}`);
    res.json({ message: 'Group updated successfully!' });
  } catch (err) {
    console.error(`[GROUP] UPDATE failed (groupId=${req.params?.groupId}):`, err.message);
    res.status(500).json({ error: 'Failed to update group: ' + err.message });
  }
};

// 7. Delete group (creator only)
exports.deleteGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const groupRes = await query('SELECT created_by, name FROM groups WHERE id = $1', [groupId]);

    if (groupRes.rows.length === 0) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    if (groupRes.rows[0].created_by !== req.user.id) {
      return res.status(403).json({ error: 'Only the group creator can delete this group.' });
    }

    await query('DELETE FROM groups WHERE id = $1', [groupId]);
    console.log(`[GROUP] DELETE success: groupId=${groupId}, name="${groupRes.rows[0].name}", by=${req.user.id}`);
    res.json({ message: 'Group deleted successfully.' });
  } catch (err) {
    console.error(`[GROUP] DELETE failed (groupId=${req.params?.groupId}):`, err.message);
    res.status(500).json({ error: 'Failed to delete group: ' + err.message });
  }
};

// 8. Public Group Preview by Invite Code (No login required)
exports.getGroupPreview = async (req, res) => {
  try {
    const { inviteCode } = req.params;
    if (!inviteCode) {
      return res.status(400).json({ error: 'Invite code is required.' });
    }

    const groupRes = await query(
      `SELECT g.id, g.name, g.description, g.category, g.invite_code, g.created_at,
              u.name as creator_name, u.avatar_url as creator_avatar
       FROM groups g
       LEFT JOIN users u ON g.created_by = u.id
       WHERE UPPER(g.invite_code) = UPPER($1)`,
      [inviteCode.trim()]
    );

    if (groupRes.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid invite link: Group not found.' });
    }

    const group = groupRes.rows[0];

    const membersRes = await query(
      `SELECT u.id, u.name, u.avatar_url
       FROM group_members gm
       INNER JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1`,
      [group.id]
    );

    res.json({
      group: {
        ...group,
        member_count: membersRes.rows.length,
        members: membersRes.rows,
      },
    });
  } catch (err) {
    console.error('getGroupPreview error:', err.message);
    res.status(500).json({ error: 'Failed to load group preview: ' + err.message });
  }
};

// 9. Public Join with Auth (atomic transaction: user signup/verify + membership insert)
exports.joinWithAuth = async (req, res) => {
  try {
    const { inviteCode, isNewUser, name, email, password, upi_id } = req.body;

    if (!inviteCode) {
      return res.status(400).json({ error: 'Invite code is required.' });
    }
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Prepare password hash outside DB transaction if signing up
    let preparedPasswordHash = null;
    if (isNewUser) {
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Your name is required to create an account.' });
      }
      const salt = await bcrypt.genSalt(10);
      preparedPasswordHash = await bcrypt.hash(password, salt);
    }

    const txResult = await withTransaction(async (txQuery) => {
      const groupRes = await txQuery(
        'SELECT id, name FROM groups WHERE UPPER(invite_code) = UPPER($1)',
        [inviteCode.trim()]
      );
      if (groupRes.rows.length === 0) {
        return { errorStatus: 404, error: 'Group not found with this invite code.' };
      }
      const group = groupRes.rows[0];

      let user;

      if (isNewUser) {
        const existingUser = await txQuery(
          'SELECT id FROM users WHERE LOWER(email) = $1',
          [normalizedEmail]
        );
        if (existingUser.rows.length > 0) {
          return {
            errorStatus: 409,
            error: 'An account with this email already exists. Please select "Sign In" to join.',
          };
        }

        const newUserId = uuidv4();
        const avatar = `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${name.trim()}`;
        const finalUpi = upi_id ? upi_id.trim() : `${normalizedEmail.split('@')[0]}@okaxis`;

        await txQuery(
          `INSERT INTO users (id, name, email, password_hash, raw_password, avatar_url, upi_id, is_admin, role, admin_id)
           VALUES ($1, $2, $3, $4, NULL, $5, $6, 0, 'student', NULL)`,
          [newUserId, name.trim(), normalizedEmail, preparedPasswordHash, avatar, finalUpi]
        );

        user = {
          id: newUserId,
          name: name.trim(),
          email: normalizedEmail,
          avatar_url: avatar,
          upi_id: finalUpi,
          is_admin: false,
          role: 'student',
          admin_id: null,
        };
      } else {
        const existingUserRes = await txQuery(
          'SELECT id, name, email, password_hash, avatar_url, upi_id, is_admin, role, admin_id FROM users WHERE LOWER(email) = $1',
          [normalizedEmail]
        );

        if (existingUserRes.rows.length === 0) {
          return { errorStatus: 401, error: 'No account found with this email. Please sign up.' };
        }

        const dbUser = existingUserRes.rows[0];
        if (typeof dbUser.password_hash !== 'string' || !/^\$2[aby]\$\d{2}\$.{53}$/.test(dbUser.password_hash)) {
          return { errorStatus: 503, error: 'A temporary authentication service error occurred.' };
        }
        const isMatch = await bcrypt.compare(password, dbUser.password_hash);
        if (!isMatch) {
          return { errorStatus: 401, error: 'Invalid email or password.' };
        }

        const effectiveRole =
          dbUser.role === 'super_admin'
            ? 'super_admin'
            : dbUser.role === 'admin' || Number(dbUser.is_admin) === 1
            ? 'admin'
            : 'student';
        const isUserAdmin = effectiveRole === 'admin' || effectiveRole === 'super_admin';
        user = {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          avatar_url: dbUser.avatar_url,
          upi_id: dbUser.upi_id,
          is_admin: isUserAdmin,
          role: effectiveRole,
          admin_id: isUserAdmin ? dbUser.admin_id || null : null,
        };
      }

      const membershipCheck = await txQuery(
        'SELECT id FROM group_members WHERE group_id = $1 AND user_id = $2',
        [group.id, user.id]
      );

      let joinedNew = false;
      if (membershipCheck.rows.length === 0) {
        await txQuery(getMembershipInsertSql(), [uuidv4(), group.id, user.id, 'member']);
        joinedNew = true;
      }

      return { user, group, joinedNew };
    });

    if (txResult.errorStatus) {
      return res.status(txResult.errorStatus).json({ error: txResult.error });
    }

    const { user, group, joinedNew } = txResult;
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: user.is_admin,
        role: user.role,
        admin_id: user.admin_id,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    if (joinedNew) {
      console.log(`[GROUP] JOIN_WITH_AUTH success: groupId=${group.id}, userId=${user.id}, isNewUser=${Boolean(isNewUser)}`);
      emitToGroup(group.id, 'MEMBER_JOINED', {
        groupId: group.id,
        user: { id: user.id, name: user.name, avatar_url: user.avatar_url },
      });
      emitToAdmin('ADMIN_AUDIT', {
        type: 'MEMBER_JOINED',
        title: `${user.name} joined ${group.name}`,
      });
    }

    res.json({
      message: `Welcome! You successfully joined ${group.name}.`,
      token,
      user,
      group,
    });
  } catch (err) {
    console.error('[GROUP] JOIN_WITH_AUTH failed:', err.message);
    res.status(500).json({ error: 'Failed to join group: ' + err.message });
  }
};
