import React, { useState, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  Shield,
  Users,
  Users2,
  Wallet,
  Activity,
  Radio,
  Server,
  Trash2,
  Crown,
  Search,
  ArrowRight,
  LogOut,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Copy,
  Check,
  X,
  Lock,
  Sparkles,
  Edit2,
  Mail,
  Smartphone
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user: authUser, logout } = useAuth();
  const { socket, isConnected, joinAdmin } = useSocket();

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [activeTab, setActiveTab] = useState('overview'); // overview | users | groups | system
  const [loading, setLoading] = useState(true);
  const [searchUser, setSearchUser] = useState('');
  const [searchGroup, setSearchGroup] = useState('');

  // Password visibility map (userId -> boolean)
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  // Update Password Modal State
  const [editingPasswordUser, setEditingPasswordUser] = useState(null);
  const [newPasswordVal, setNewPasswordVal] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Full Student Edit Modal State (Name, Email ID, UPI ID, Password)
  const [editingStudent, setEditingStudent] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUpiId, setEditUpiId] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);

  // Lock Admin Command Center to Dark Mode permanently
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const previousTheme = localStorage.getItem('campussplit_theme') || 'light';

    root.classList.add('dark');
    if (body) body.classList.add('dark');
    root.style.colorScheme = 'dark';

    return () => {
      if (previousTheme === 'light') {
        root.classList.remove('dark');
        if (body) body.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };
  }, []);

  const adminUser = JSON.parse(localStorage.getItem('campussplit_admin_user') || '{}');
  const effectiveRole = authUser?.role || adminUser?.role || 'admin';
  const isSuperAdmin = effectiveRole === 'super_admin';

  const loadAllAdminData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, groupsRes, activityRes] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers(),
        adminApi.getGroups(),
        adminApi.getActivity(),
      ]);

      setStats(statsRes);
      setUsers(usersRes.users || []);
      setGroups(groupsRes.groups || []);
      setAuditLog(activityRes.auditTrail || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
      if (err.status === 401 || err.status === 403) {
        toast.error('Admin session expired or access denied.');
        navigate('/admin/login');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
    joinAdmin();

    if (socket) {
      const handleAdminAudit = (event) => {
        setAuditLog((prev) => [
          {
            id: Date.now().toString(),
            type: event.type || 'SYSTEM',
            title: event.title || event.description,
            detail: event.detail || '',
            timestamp: event.timestamp || new Date().toISOString(),
          },
          ...prev.slice(0, 49),
        ]);

        if (event.type === 'EXPENSE' || event.type === 'SETTLEMENT') {
          adminApi.getStats().then((s) => setStats(s)).catch(() => {});
        }
      };

      const handleLiveStats = (data) => {
        setStats((prev) => (prev ? { ...prev, activeConnections: data.activeConnections } : prev));
      };

      socket.on('ADMIN_AUDIT', handleAdminAudit);
      socket.on('ADMIN_LIVE_STATS', handleLiveStats);

      return () => {
        socket.off('ADMIN_AUDIT', handleAdminAudit);
        socket.off('ADMIN_LIVE_STATS', handleLiveStats);
      };
    }
  }, [socket]);

  const handleAdminLogout = () => {
    logout();
    toast.info('Logged out successfully.');
    navigate('/login', { replace: true });
  };

  const handleToggleAdminRole = async (userId, currentRole) => {
    const newStatus = !currentRole;
    try {
      await adminApi.toggleAdminRole(userId, newStatus);
      toast.success('Admin role updated.');
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to update role.');
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"?`)) return;
    try {
      await adminApi.deleteUser(userId);
      toast.success(`User "${userName}" deleted.`);
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete user.');
    }
  };

  const handleDeleteGroup = async (groupId, groupName) => {
    if (!window.confirm(`Are you sure you want to permanently delete group "${groupName}"?`)) return;
    try {
      await adminApi.deleteGroup(groupId);
      toast.success(`Group "${groupName}" deleted.`);
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to delete group.');
    }
  };

  const handleClearAllTransactions = async () => {
    if (!window.confirm('⚠️ Are you sure you want to clear ALL expenses and settlements across campus? All balances and transaction feeds will reset cleanly to ₹0.00 so you can start recording 100% real data.')) {
      return;
    }
    try {
      const res = await adminApi.clearAllTransactions();
      toast.success(res.message || 'Transactions cleared! Starting from clean ₹0.00.');
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to clear transactions.');
    }
  };

  // Toggle Password visibility for student
  const togglePasswordVisibility = (userId) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  // Copy password to clipboard
  const handleCopyPassword = (pwd, name) => {
    navigator.clipboard.writeText(pwd);
    setCopiedId(name);
    toast.success(`Password for ${name} copied!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Open Update Password Modal
  const openPasswordModal = (user) => {
    setEditingPasswordUser(user);
    setNewPasswordVal('');
    setShowNewPassword(false);
  };

  // Save New Password for Student
  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!newPasswordVal || newPasswordVal.trim().length < 4) {
      toast.error('Password must be at least 4 characters long.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await adminApi.updateUserPassword(editingPasswordUser.id, newPasswordVal.trim());
      toast.success(res.message || 'Password updated successfully!');
      setEditingPasswordUser(null);
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  // Open Full Student Edit Modal (Name, Email ID, UPI ID, Password)
  const openEditStudentModal = (u) => {
    setEditingStudent(u);
    setEditName(u.name || '');
    setEditEmail(u.email || '');
    setEditUpiId(u.upi_id || '');
    setEditPassword(u.raw_password || '');
    setShowEditPassword(false);
  };

  // Save Updated Student Details
  const handleSaveStudentDetails = async (e) => {
    e.preventDefault();
    if (!editName.trim() || !editEmail.trim()) {
      toast.error('Student Name and Email are required.');
      return;
    }

    setSavingStudent(true);
    try {
      const res = await adminApi.updateUserDetails(editingStudent.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        upi_id: editUpiId.trim(),
        password: editPassword.trim(),
      });
      toast.success(res.message || 'Student updated successfully!');
      setEditingStudent(null);
      loadAllAdminData();
    } catch (err) {
      toast.error(err.message || 'Failed to update student.');
    } finally {
      setSavingStudent(false);
    }
  };

  const filteredUsers = users.filter((u) =>
    u.name?.toLowerCase().includes(searchUser.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchUser.toLowerCase())
  );

  const filteredGroups = groups.filter((g) =>
    g.name?.toLowerCase().includes(searchGroup.toLowerCase()) ||
    g.category?.toLowerCase().includes(searchGroup.toLowerCase())
  );

  return (
    <div className="min-h-screen min-h-dvh bg-[#141414] text-[#FAF7F0] font-sans pb-[max(4rem,env(safe-area-inset-bottom))] overflow-x-clip">
      {/* Admin Top Navbar */}
      <header className="fixed top-0 left-0 right-0 lg:sticky lg:left-auto lg:right-auto z-40 bg-[#1B1B1B]/95 backdrop-blur-xl border-b border-[#39352D] app-header-safe flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-gold-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-gold-500/20 shrink-0">
            <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-sm sm:text-lg font-extrabold text-white tracking-tight truncate">
                CampusSplit {isSuperAdmin ? <><span className="hidden xs:inline">Super </span>Admin</> : 'Admin'}
              </h1>
              <span className="hidden sm:inline font-mono text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                {adminUser.admin_id || 'ADMIN-KRUNAL-007'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-neutral-400">
              <span className="truncate max-w-[120px] sm:max-w-none">{adminUser.name || 'Krunal'}</span>
              <span>•</span>
              <span className="flex items-center gap-1 shrink-0">
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
                <span className={isConnected ? 'text-emerald-400 font-medium' : 'text-rose-500'}>
                  {isConnected ? 'Live' : 'Connecting'}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">

          <NavLink
            to="/dashboard"
            onClick={() => {
              const admTok = localStorage.getItem('campussplit_admin_token');
              if (admTok && !localStorage.getItem('campussplit_token')) {
                localStorage.setItem('campussplit_token', admTok);
              }
            }}
            className="px-2.5 sm:px-3.5 py-2 rounded-xl gradient-brand text-[#141414] font-black text-xs shadow-md shadow-[#C6A15B]/30 transition-all flex items-center gap-1.5 active:scale-95"
            title="Open Student Site"
            aria-label="Open Student Site"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Student Site</span>
          </NavLink>

          <button
            onClick={loadAllAdminData}
            title="Refresh Data"
            aria-label="Refresh Data"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleAdminLogout}
            title="Log out of Admin"
            aria-label="Log out of Admin"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="app-content-offset-top">
        <div className="max-w-7xl mx-auto px-3.5 pt-4 pb-6 sm:px-6 sm:pt-6 lg:p-8 space-y-5 sm:space-y-8 min-w-0">
        {/* Metric Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 rounded-2xl relative overflow-hidden shadow-sm min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block truncate">
              Total Students
            </span>
            <div className="flex items-center justify-between gap-2 mt-2">
              <span className="text-[clamp(1.35rem,4.5vw,1.875rem)] font-extrabold text-slate-900 dark:text-white">{stats?.totalUsers || 0}</span>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gold-100 dark:bg-gold-500/20 text-gold-500 dark:text-gold-200 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 rounded-2xl relative overflow-hidden shadow-sm min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block truncate">
              Active Groups
            </span>
            <div className="flex items-center justify-between gap-2 mt-2">
              <span className="text-[clamp(1.35rem,4.5vw,1.875rem)] font-extrabold text-slate-900 dark:text-white">{stats?.totalGroups || 0}</span>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Users2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 rounded-2xl relative overflow-hidden shadow-sm min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block truncate">
              Campus Volume
            </span>
            <div className="flex items-center justify-between gap-1.5 mt-2">
              <span className="text-[clamp(1.05rem,3.8vw,1.5rem)] font-extrabold text-amber-600 dark:text-amber-400 break-words min-w-0">
                {formatCurrency(stats?.totalPlatformVolume || 0)}
              </span>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              {stats?.totalExpensesCount || 0} bills recorded
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 rounded-2xl relative overflow-hidden shadow-sm min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block truncate">
              Live Engine
            </span>
            <div className="flex items-center justify-between gap-1.5 mt-2">
              <div className="min-w-0">
                <span className="text-[clamp(1.1rem,3.8vw,1.5rem)] font-extrabold text-emerald-600 dark:text-emerald-400 block">
                  {stats?.activeConnections || 1} Live
                </span>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 uppercase font-semibold truncate">
                  DB: {stats?.dbType || 'SQLite'}
                </p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Radio className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
          {[
            { id: 'overview', label: 'Live Audit Stream', icon: Activity, count: auditLog.length },
            { id: 'users', label: 'Student Directory', icon: Users, count: users.length },
            { id: 'groups', label: 'Group Oversight', icon: Users2, count: groups.length },
            { id: 'system', label: 'System Health', icon: Server },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-gold-500 text-[#141414] shadow-md shadow-gold-500/30'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE AUDIT LOG */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-gold-500 dark:text-gold-200" />
                  <span>Real-Time Activity & Audit Feed</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Streaming every bill, settlement, and registration across campus in real time
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-sm">
              {auditLog.map((log, idx) => (
                <div
                  key={log.id || idx}
                  className="p-3.5 sm:p-4 flex flex-col xs:flex-row xs:items-center justify-between gap-2 sm:gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors animate-fade-in"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-1 rounded-md shrink-0 ${
                        log.type === 'EXPENSE'
                          ? 'bg-gold-100 dark:bg-gold-500/20 text-gold-600 dark:text-gold-200 border border-gold-200 dark:border-gold-500/30'
                          : log.type === 'SETTLEMENT'
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          : log.type === 'PASSWORD_RESET'
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                          : 'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30'
                      }`}
                    >
                      {log.type}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{log.title}</p>
                      {log.detail && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{log.detail}</p>
                      )}
                    </div>
                  </div>

                  <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    {formatDate(log.timestamp || log.date)}
                  </span>
                </div>
              ))}

              {auditLog.length === 0 && (
                <div className="p-12 text-center text-slate-400">
                  <Activity className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm font-semibold">No audit events recorded yet</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: USER DIRECTORY WITH PASSWORD MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-gold-500 dark:text-gold-200" />
                  <span>Registered Students & Password Management</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Super Admin can see student passwords, reveal plain text, or update/reset credentials
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search student by name or email..."
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {filteredUsers.map((u) => {
                const isPwdVisible = visiblePasswords[u.id];
                const pwdText = u.raw_password || 'password123';
                return (
                  <div key={u.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={u.avatar_url || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${u.name}`}
                          className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-gold-500/20"
                          alt={u.name}
                        />
                        <div className="min-w-0">
                          <span className="font-bold text-sm text-white block truncate">{u.name}</span>
                          <span className="text-xs font-mono text-slate-400 block truncate">{u.email}</span>
                        </div>
                      </div>
                      {u.role === 'super_admin' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-[10px] shrink-0">
                          <Crown className="w-3 h-3 text-amber-400" />
                          <span>Super Admin</span>
                        </span>
                      ) : u.is_admin ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-200 border border-gold-500/30 font-bold text-[10px] shrink-0">
                          <Shield className="w-3 h-3 text-gold-200" />
                          <span>Admin</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-semibold shrink-0">
                          Student
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-800">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase text-slate-500 font-bold block">UPI</span>
                        <span className="font-mono text-amber-300 truncate block">{u.upi_id || '—'}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase text-slate-500 font-bold block">Groups</span>
                        <span className="font-bold text-white">{u.groups_count || 0}</span>
                      </div>
                    </div>

                    {u.role !== 'super_admin' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                      <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-950 border border-slate-700 text-slate-200 select-all">
                        {isPwdVisible ? pwdText : '••••••••'}
                      </span>
                      <button type="button" onClick={() => togglePasswordVisibility(u.id)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300" title="Toggle password">
                        {isPwdVisible ? <EyeOff className="w-3.5 h-3.5 text-gold-200" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button type="button" onClick={() => handleCopyPassword(pwdText, u.name)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300" title="Copy password">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {isSuperAdmin && (
                      <button type="button" onClick={() => openPasswordModal(u)} className="px-2.5 py-1 rounded-lg bg-amber-950/50 border border-amber-800/80 text-amber-300 font-semibold text-[11px] flex items-center gap-1">
                        <KeyRound className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                      )}
                    </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button type="button" onClick={() => openEditStudentModal(u)} className="flex-1 py-2 rounded-xl bg-gold-500/15 border border-gold-500/40 text-gold-200 font-bold text-xs flex items-center justify-center gap-1">
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button type="button" onClick={() => handleToggleAdminRole(u.id, u.is_admin)} className="flex-1 py-2 rounded-xl bg-neutral-800 text-neutral-200 font-semibold text-xs">
                        {u.is_admin ? 'Demote' : 'Make Admin'}
                      </button>
                      <button type="button" onClick={() => handleDeleteUser(u.id, u.name)} className="p-2 rounded-xl bg-rose-950/50 border border-rose-900/50 text-rose-400" title="Delete User">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (md+) */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase font-bold text-[11px]">
                    <tr>
                      <th className="p-4">Student</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Student Password</th>
                      <th className="p-4">UPI Handle</th>
                      <th className="p-4">Groups</th>
                      <th className="p-4">Role</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredUsers.map((u) => {
                      const isPwdVisible = visiblePasswords[u.id];
                      const pwdText = u.raw_password || 'password123';

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="p-4 flex items-center gap-3">
                            <img
                              src={u.avatar_url || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${u.name}`}
                              className="w-8 h-8 rounded-full object-cover shrink-0 ring-2 ring-gold-500/20"
                            />
                            <div>
                              <span className="font-bold text-slate-900 dark:text-white block">{u.name}</span>
                              <span className="text-[10px] text-slate-400">ID: {u.id.slice(0, 8)}...</span>
                            </div>
                          </td>
                          <td className="p-4 font-mono text-slate-600 dark:text-slate-300">{u.email}</td>

                          {/* Password Column with Reveal, Copy & Update */}
                          <td className="p-4">
                            {u.role === 'super_admin' ? (
                              <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-800/70 border border-slate-700 text-amber-300">
                                Protected
                              </span>
                            ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 min-w-[70px] text-center select-all">
                                {isPwdVisible ? pwdText : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(u.id)}
                                className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                                title={isPwdVisible ? 'Hide password' : 'Show student password'}
                              >
                                {isPwdVisible ? <EyeOff className="w-3.5 h-3.5 text-gold-500" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyPassword(pwdText, u.name)}
                                className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                                title="Copy password"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openPasswordModal(u)}
                                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 font-semibold text-[11px] transition-colors shadow-sm ml-1"
                                title="Update student password"
                              >
                                <KeyRound className="w-3 h-3 text-amber-500" />
                                <span>Update</span>
                              </button>
                            </div>
                            )}
                          </td>

                          <td className="p-4 font-mono text-gold-600 dark:text-amber-300 font-semibold">{u.upi_id || '—'}</td>
                          <td className="p-4 font-bold text-slate-700 dark:text-slate-300">{u.groups_count || 0}</td>
                          <td className="p-4">
                            {u.role === 'super_admin' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-bold text-[10px]">
                                <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>Super Admin</span>
                              </span>
                            ) : u.is_admin ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-100 dark:bg-gold-500/20 text-gold-700 dark:text-gold-200 border border-gold-200 dark:border-gold-500/30 font-bold text-[10px]">
                                <Shield className="w-3 h-3 text-gold-500 dark:text-gold-200" />
                                <span>Admin</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-semibold">
                                Student
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditStudentModal(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-gold-200 font-bold text-[11px] transition-colors"
                              title="Edit Student Profile (Email, UPI, Name, Password)"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-gold-200" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAdminRole(u.id, u.is_admin)}
                              className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-semibold text-[11px] transition-colors"
                            >
                              {u.is_admin ? 'Demote' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u.id, u.name)}
                              className="p-1 rounded-lg hover:bg-rose-950/60 text-neutral-400 hover:text-rose-400 transition-colors inline-block align-middle"
                              title="Delete User"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GROUP OVERSIGHT */}
        {activeTab === 'groups' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users2 className="w-5 h-5 text-gold-500 dark:text-gold-200" />
                  <span>Campus Groups Oversight</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">All active groups and shared spending totals</p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search groups..."
                  value={searchGroup}
                  onChange={(e) => setSearchGroup(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="md:hidden space-y-3">
              {filteredGroups.map((g) => (
                <div key={g.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate">{g.name}</p>
                      <p className="text-xs text-slate-400">{g.category}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteGroup(g.id, g.name)}
                      className="p-2 rounded-xl bg-rose-950/50 border border-rose-900/50 text-rose-400 shrink-0"
                      title="Delete Group"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase text-slate-500 font-bold block">Code</span>
                      <span className="font-mono font-bold text-gold-200 truncate block">{g.invite_code}</span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] uppercase text-slate-500 font-bold block">Members</span>
                      <span className="font-bold text-white">{g.member_count}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase text-slate-500 font-bold block">Spend</span>
                      <span className="font-extrabold text-amber-300">{formatCurrency(g.total_spending || 0)}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">Creator: {g.creator_name || g.creator_email}</p>
                </div>
              ))}
            </div>

            {/* Desktop Table View (md+) */}
            <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase font-bold text-[11px]">
                    <tr>
                      <th className="p-4">Group Name</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Invite Code</th>
                      <th className="p-4">Members</th>
                      <th className="p-4">Total Spending</th>
                      <th className="p-4">Creator</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredGroups.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-4 font-bold text-slate-900 dark:text-white">{g.name}</td>
                        <td className="p-4 text-slate-600 dark:text-slate-300">{g.category}</td>
                        <td className="p-4 font-mono font-bold text-gold-500 dark:text-gold-200">{g.invite_code}</td>
                        <td className="p-4 font-semibold text-slate-600 dark:text-slate-300">{g.member_count}</td>
                        <td className="p-4 font-extrabold text-amber-600 dark:text-amber-300">
                          {formatCurrency(g.total_spending || 0)}
                        </td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">{g.creator_name || g.creator_email}</td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleDeleteGroup(g.id, g.name)}
                            className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                            title="Delete Group"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SYSTEM HEALTH */}
        {activeTab === 'system' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Server className="w-5 h-5 text-gold-500 dark:text-gold-200" />
              <span>Platform Health & Runtime Diagnostics</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 font-bold uppercase block">Database Engine</span>
                <span className="text-base font-bold text-slate-900 dark:text-white mt-1 block">
                  {stats?.dbType === 'postgres' ? 'PostgreSQL 16' : 'Persistent SQLite Adapter'}
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 font-bold uppercase block">Server Uptime</span>
                <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
                  {Math.floor((stats?.uptimeSeconds || 0) / 60)} minutes (Healthy)
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 font-bold uppercase block">Memory Usage</span>
                <span className="text-base font-bold text-amber-600 dark:text-amber-300 mt-1 block">
                  {stats?.memoryUsageMB || 0} MB
                </span>
              </div>
            </div>

            {/* Clean State Reset Danger Zone (Super Admin only) */}
            {isSuperAdmin && (
            <div className="p-5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 space-y-3">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Clean Data & Reset Controls</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Wipe all expenses, splits, and settlements across all groups. Useful when you want all balances, statistics, and transaction feeds to start fresh at ₹0.00 with purely real expenses.
              </p>
              <button
                type="button"
                onClick={handleClearAllTransactions}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset All Transactions to ₹0.00 (Start Fresh)</span>
              </button>
            </div>
            )}
          </div>
        )}
        </div>
      </main>

      {/* UPDATE STUDENT PASSWORD MODAL */}
      {editingPasswordUser && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="gradient-brand p-4 sm:p-5 text-[#141414] flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                  <KeyRound className="w-5 h-5 shrink-0" />
                  <span>Update Student Password</span>
                </h2>
                <p className="text-xs text-[#141414]/80 font-semibold mt-0.5 truncate">
                  Set a new password for {editingPasswordUser.name}
                </p>
              </div>
              <button
                onClick={() => setEditingPasswordUser(null)}
                aria-label="Close modal"
                className="w-9 h-9 flex items-center justify-center hover:bg-black/10 rounded-full transition-colors shrink-0"
              >
                <X className="w-5 h-5 text-[#141414]" />
              </button>
            </div>

            <form onSubmit={handleSavePassword} className="p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 overflow-y-auto flex-1 overscroll-contain">
              {/* Student Info Card */}
              <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-3">
                <img
                  src={editingPasswordUser.avatar_url || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${editingPasswordUser.name}`}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-gold-500/20"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{editingPasswordUser.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">{editingPasswordUser.email}</p>
                </div>
              </div>

              {/* Current Password Display */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Current Password on Record
                </label>
                <div className="p-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200 font-semibold select-all">
                  {editingPasswordUser.raw_password || 'password123'}
                </div>
              </div>

              {/* New Password Input */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    New Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const rand = 'pass' + Math.floor(1000 + Math.random() * 9000);
                      setNewPasswordVal(rand);
                      setShowNewPassword(true);
                    }}
                    className="text-[11px] font-bold text-gold-500 dark:text-gold-200 hover:underline"
                  >
                    ⚡ Generate Random
                  </button>
                </div>

                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter new password (min 4 chars)"
                    value={newPasswordVal}
                    onChange={(e) => setNewPasswordVal(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-mono text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingPasswordUser(null)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 font-semibold text-xs hover:bg-neutral-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-5 py-2.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md shadow-gold-500/30 hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{savingPassword ? 'Saving Password...' : 'Save New Password'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FULL STUDENT EDIT MODAL (Name, Email ID, UPI ID, Password) */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-neutral-900 border border-neutral-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-w-lg w-full max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl relative space-y-4 sm:space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gold-500/20 text-gold-200 border border-gold-500/30 flex items-center justify-center">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Edit Student Account</h3>
                  <p className="text-xs text-neutral-400">Update student email, UPI handle, name or credentials</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student Preview Header */}
            <div className="flex items-center gap-3 p-3 bg-neutral-950 rounded-2xl border border-neutral-800">
              <img
                src={editingStudent.avatar_url || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${editingStudent.name}`}
                className="w-12 h-12 rounded-full object-cover ring-2 ring-gold-500/30 shrink-0"
                alt="Avatar"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{editingStudent.name}</p>
                <p className="text-xs text-neutral-400 font-mono truncate">{editingStudent.email}</p>
                <span className="font-mono text-[10px] text-amber-400">ID: {editingStudent.id}</span>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveStudentDetails} className="space-y-4">
              {/* Name Field */}
              <div>
                <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                  Student Name
                </label>
                <div className="relative">
                  <Users className="absolute left-3.5 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-black border border-neutral-800 rounded-xl text-sm font-semibold text-white placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              {/* Email Field */}
              <div>
                <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                  Student Email ID
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-black border border-neutral-800 rounded-xl text-sm font-mono text-white placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              {/* UPI ID Field */}
              <div>
                <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                  UPI ID (Handle for Settlements)
                </label>
                <div className="relative">
                  <Smartphone className="absolute left-3.5 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="text"
                    placeholder="e.g. name@okhdfcbank"
                    value={editUpiId}
                    onChange={(e) => setEditUpiId(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-black border border-neutral-800 rounded-xl text-sm font-mono text-amber-300 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    Student Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const rand = 'pass' + Math.floor(1000 + Math.random() * 9000);
                      setEditPassword(rand);
                      setShowEditPassword(true);
                    }}
                    className="text-[11px] font-bold text-gold-200 hover:underline"
                  >
                    ⚡ Generate Random
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 bg-black border border-neutral-800 rounded-xl text-sm font-mono text-white placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-3.5 top-2.5 text-neutral-400 hover:text-white"
                  >
                    {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-800 text-neutral-300 font-semibold text-xs hover:bg-neutral-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-5 py-2.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md shadow-gold-500/30 hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{savingStudent ? 'Saving Student...' : 'Save Student Details'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
