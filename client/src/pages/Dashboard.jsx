import React, { useState, useEffect, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Users2,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  Receipt,
  CheckCircle2,
  Sparkles,
  PieChart,
  Calendar,
  AlertCircle,
  Search,
  Check,
  CreditCard,
  Scale
} from 'lucide-react';
import { analyticsApi, groupsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, getInitials } from '../utils/formatters';
import { CategoryBadge, getCategoryMeta } from '../utils/categoryIcons';
import AnimatedNumber from '../components/common/AnimatedNumber';

export default function Dashboard({ onOpenAddExpense, onOpenCreateGroup, onOpenJoinGroup }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [txSearch, setTxSearch] = useState('');

  const loadDashboard = async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      const data = await analyticsApi.getDashboard();
      setSummary(data);
      setError('');
    } catch (err) {
      console.error('Failed to load dashboard:', err);
      if (!silent) setError(err.message || 'Failed to load dashboard data.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();

    const handleRealTimeUpdate = () => {
      loadDashboard(true);
    };

    window.addEventListener('campussplit:settlement', handleRealTimeUpdate);
    window.addEventListener('campussplit:balance_change', handleRealTimeUpdate);
    window.addEventListener('campussplit:activity', handleRealTimeUpdate);
    window.addEventListener('expense-updated', handleRealTimeUpdate);
    window.addEventListener('groups-updated', handleRealTimeUpdate);

    return () => {
      window.removeEventListener('campussplit:settlement', handleRealTimeUpdate);
      window.removeEventListener('campussplit:balance_change', handleRealTimeUpdate);
      window.removeEventListener('campussplit:activity', handleRealTimeUpdate);
      window.removeEventListener('expense-updated', handleRealTimeUpdate);
      window.removeEventListener('groups-updated', handleRealTimeUpdate);
    };
  }, []);

  // Time-based personalized greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Today's formatted date
  const todayFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(new Date());
  }, []);

  // Filter recent transactions by search
  const filteredTransactions = useMemo(() => {
    if (!summary?.recentTransactions) return [];
    if (!txSearch.trim()) return summary.recentTransactions;
    const q = txSearch.toLowerCase().trim();
    return summary.recentTransactions.filter(
      (tx) =>
        tx.title?.toLowerCase().includes(q) ||
        tx.groupName?.toLowerCase().includes(q) ||
        tx.paidBy?.name?.toLowerCase().includes(q) ||
        tx.payer?.name?.toLowerCase().includes(q)
    );
  }, [summary?.recentTransactions, txSearch]);

  if (loading) {
    return (
      <div className="px-3.5 pt-4 sm:px-6 sm:pt-6 lg:p-8 space-y-5 sm:space-y-6 max-w-7xl mx-auto">
        <div className="h-36 skeleton-gold rounded-3xl w-full border border-[#39352D]"></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 sm:h-32 skeleton-gold rounded-2xl border border-[#39352D]"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 skeleton-gold rounded-2xl border border-[#39352D]"></div>
          <div className="h-72 skeleton-gold rounded-2xl border border-[#39352D]"></div>
        </div>
      </div>
    );
  }

  if (!loading && error && !summary) {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <div className="campus-card p-8 text-center space-y-4 border-amber-300 dark:border-amber-800">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-black text-[#1B1B1B] dark:text-[#FAF7F0]">
              Unable to load your dashboard
            </h2>
            <p className="text-xs sm:text-sm text-[#A9A49A] dark:text-[#A9A49A] font-medium">
              {error}
            </p>
            <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A]">
              Your saved groups and expenses have not been deleted. Please retry connecting to the server.
            </p>
          </div>
          <button
            onClick={() => loadDashboard()}
            className="px-5 py-2.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md active:scale-95 transition-all"
          >
            Retry Sync
          </button>
        </div>
      </div>
    );
  }

  const netBalance = summary?.netBalance || 0;
  const isNetPositive = netBalance > 0.01;
  const isNetNegative = netBalance < -0.01;

  return (
    <div className="px-3.5 pt-4 sm:px-6 sm:pt-6 lg:p-8 app-pb-mobile-nav space-y-5 sm:space-y-8 max-w-7xl mx-auto transition-colors duration-200 min-w-0 animate-page-enter">
      {/* Network / Connection Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboard()}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 active:scale-95 transition-all self-end sm:self-auto shadow-sm"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Luxury Charcoal & Champagne Gold Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl gradient-charcoal-hero p-5 sm:p-8 text-[#FAF7F0] shadow-2xl">
        <div
          className="absolute top-0 left-0 right-0 h-[2px] pointer-events-none"
          style={{ background: 'linear-gradient(90deg, transparent 0%, #C6A15B 50%, transparent 100%)' }}
        />
        <div
          className="absolute -right-12 -bottom-16 w-72 h-72 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(198,161,91,0.18) 0%, rgba(20,20,20,0) 70%)' }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-1.5 sm:space-y-2 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141414]/80 border border-[#C6A15B]/35 text-[11px] sm:text-xs font-bold text-[#E6CB91]">
              <Calendar className="w-3.5 h-3.5 text-[#C6A15B] shrink-0" />
              <span>{todayFormatted}</span>
            </div>
            <h2 className="text-[clamp(1.3rem,4.5vw,1.875rem)] font-black tracking-tight leading-tight">
              {greeting}, <span className="gold-text-gradient">{user?.name || 'Student'}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#A9A49A] max-w-xl font-medium leading-relaxed">
              Your private expense ledger for hostel rooms, outings, trips, and effortless group settlements.
            </p>
          </div>

          <div className="grid grid-cols-2 xs:flex xs:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
            <button
              onClick={onOpenAddExpense}
              className="col-span-2 xs:col-span-1 px-4 py-2.5 rounded-xl gradient-brand text-[#141414] font-black text-xs sm:text-sm shadow-lg shadow-[#C6A15B]/20 hover:brightness-105 btn-press flex items-center justify-center gap-1.5 min-h-[40px]"
            >
              <Plus className="w-4 h-4 stroke-[3] shrink-0" />
              <span>Add Expense</span>
            </button>
            <button
              onClick={onOpenCreateGroup}
              className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#2B2B2B] hover:bg-[#33312B] text-[#FAF7F0] font-bold text-xs sm:text-sm border border-[#39352D] hover:border-[#C6A15B]/50 btn-press flex items-center justify-center gap-1.5 min-h-[40px]"
            >
              <Users2 className="w-4 h-4 shrink-0 text-[#E6CB91]" />
              <span>New Group</span>
            </button>
            <button
              onClick={onOpenJoinGroup}
              className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#2B2B2B] hover:bg-[#33312B] text-[#FAF7F0] font-bold text-xs sm:text-sm border border-[#39352D] hover:border-[#C6A15B]/50 btn-press flex items-center justify-center min-h-[40px]"
            >
              <span>Join Group</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Financial Metric Cards with Animated Numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
        <div className="campus-card campus-card-hover p-3.5 sm:p-5 flex flex-col justify-between min-w-0 animate-card-enter stagger-1">
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2 sm:mb-3">
              <span className="text-[10px] sm:text-[11px] font-black text-[#A9A49A] uppercase tracking-wider truncate">
                Total Expenses
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#C6A15B]/15 text-[#E6CB91] border border-[#C6A15B]/25 flex items-center justify-center shrink-0">
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <p className="text-[clamp(1.05rem,4vw,1.5rem)] font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight break-words">
              <AnimatedNumber value={summary?.totalGroupExpenses || 0} />
            </p>
          </div>
          <p className="text-[10px] sm:text-xs text-[#A9A49A] mt-2 sm:mt-3 font-semibold leading-tight">
            {summary?.activeGroups?.length || 0} active {(summary?.activeGroups?.length || 0) === 1 ? 'group' : 'groups'}
          </p>
        </div>

        <div className="campus-card campus-card-hover p-3.5 sm:p-5 flex flex-col justify-between min-w-0 animate-card-enter stagger-2">
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2 sm:mb-3">
              <span className="text-[10px] sm:text-[11px] font-black text-[#A9A49A] uppercase tracking-wider truncate">
                Paid By Me
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#C6A15B]/15 text-[#C6A15B] border border-[#C6A15B]/25 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
              </div>
            </div>
            <p className="text-[clamp(1.05rem,4vw,1.5rem)] font-black text-[#C6A15B] dark:text-[#E6CB91] tracking-tight break-words">
              <AnimatedNumber value={summary?.totalPaidByMe || 0} />
            </p>
          </div>
          <p className="text-[10px] sm:text-xs text-[#A9A49A] mt-2 sm:mt-3 font-semibold leading-tight">
            Bills you fronted
          </p>
        </div>

        <div className="campus-card campus-card-hover p-3.5 sm:p-5 flex flex-col justify-between border-[#34D399]/30 min-w-0 animate-card-enter stagger-3">
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2 sm:mb-3">
              <span className="text-[10px] sm:text-[11px] font-black text-[#34D399] uppercase tracking-wider truncate">
                You Are Owed
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#34D399]/15 text-[#34D399] flex items-center justify-center shrink-0">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
              </div>
            </div>
            <p className="text-[clamp(1.05rem,4vw,1.5rem)] font-black text-[#34D399] tracking-tight break-words">
              <AnimatedNumber value={summary?.amountOwedToMe || 0} />
            </p>
          </div>
          <p className="text-[10px] sm:text-xs text-[#34D399]/90 font-bold mt-2 sm:mt-3 leading-tight">
            {summary?.amountOwedToMe > 0 ? 'Friends owe you' : 'No receivables'}
          </p>
        </div>

        <div className="campus-card campus-card-hover p-3.5 sm:p-5 flex flex-col justify-between border-[#FB7185]/30 min-w-0 animate-card-enter stagger-4">
          <div>
            <div className="flex items-center justify-between gap-1.5 mb-2 sm:mb-3">
              <span className="text-[10px] sm:text-[11px] font-black text-[#FB7185] uppercase tracking-wider truncate">
                You Owe
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#FB7185]/15 text-[#FB7185] flex items-center justify-center shrink-0">
                <TrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
              </div>
            </div>
            <p className="text-[clamp(1.05rem,4vw,1.5rem)] font-black text-[#FB7185] tracking-tight break-words">
              <AnimatedNumber value={summary?.amountIOwe || 0} />
            </p>
          </div>
          <p className="text-[10px] sm:text-xs text-[#FB7185]/90 font-bold mt-2 sm:mt-3 leading-tight">
            {summary?.amountIOwe > 0 ? 'Pending to settle' : 'Zero debts'}
          </p>
        </div>
      </div>

      {/* Net Balance Status Highlight Bar */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all shadow-sm ${
          isNetPositive
            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-200'
            : isNetNegative
            ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-950 dark:text-rose-200'
            : 'bg-slate-100 dark:bg-[#2B2B2B] border-slate-200 dark:border-[#39352D] text-[#1B1B1B] dark:text-[#FAF7F0]'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-lg shrink-0 shadow-sm ${
              isNetPositive
                ? 'bg-emerald-500 text-white'
                : isNetNegative
                ? 'bg-[#FB7185] text-white'
                : 'bg-slate-400 text-white'
            }`}
          >
            {isNetPositive ? '+' : isNetNegative ? '-' : '✓'}
          </div>
          <div>
            <p className="font-black text-sm sm:text-base">
              {isNetPositive
                ? `Overall, friends owe you ${formatCurrency(netBalance)} across all groups.`
                : isNetNegative
                ? `Overall, you owe ${formatCurrency(Math.abs(netBalance))} across all groups.`
                : 'You are completely settled up with everyone!'}
            </p>
            <p className="text-xs opacity-80 font-medium mt-0.5">
              Simplification algorithm eliminates circular payments to settle with fewest transactions.
            </p>
          </div>
        </div>
        <NavLink
          to="/analytics"
          className="inline-flex items-center gap-1.5 text-xs font-black px-4 py-2.5 rounded-xl shadow-md transition-all shrink-0 self-start sm:self-auto bg-[#C6A15B] hover:bg-[#E6CB91] text-[#141414] active:scale-95"
        >
          <span>View Trends & Reports</span>
          <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
        </NavLink>
      </div>

      {/* Main Grid: Active Groups + Top Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Active Groups Showcase */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#1B1B1B] dark:text-[#FAF7F0]">Active Groups</h3>
              <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] font-semibold">
                Groups where you actively share expenses
              </p>
            </div>
            <NavLink
              to="/groups"
              className="text-xs font-black text-[#C6A15B] hover:text-[#A88644] dark:text-[#E6CB91] flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </NavLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {summary?.activeGroups?.map((group) => {
              const myBal = group.myBalance || 0;
              const isOwed = myBal > 0.01;
              const owes = myBal < -0.01;

              return (
                <NavLink
                  key={group.id}
                  to={`/groups/${group.id}`}
                  className="campus-card campus-card-hover p-5 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <CategoryBadge categoryId={group.category} size="xs" />
                      <span className="text-[11px] font-bold text-[#A9A49A] dark:text-[#A9A49A]">
                        {group.memberCount} members
                      </span>
                    </div>

                    <h4 className="font-extrabold text-base text-[#1B1B1B] dark:text-[#FAF7F0] group-hover:text-[#C6A15B] dark:group-hover:text-[#E6CB91] transition-colors line-clamp-1">
                      {group.name}
                    </h4>
                    <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] mt-1 font-semibold">
                      Total spent: <span className="font-bold text-[#1B1B1B] dark:text-[#FAF7F0]">{formatCurrency(group.totalSpending)}</span>
                    </p>
                  </div>

                  {/* Net Balance Pill in this group */}
                  <div className="pt-4 mt-4 border-t border-[#E5DEC9] dark:border-[#39352D] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#A9A49A] dark:text-[#A9A49A]">Your share:</span>
                    <span
                      className={`text-xs font-black px-2.5 py-1 rounded-lg ${
                        isOwed
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : owes
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60'
                          : 'bg-[#EFEAE0] dark:bg-[#2B2B2B] text-[#A9A49A] dark:text-[#A9A49A]'
                      }`}
                    >
                      {isOwed
                        ? `+${formatCurrency(myBal)}`
                        : owes
                        ? `-${formatCurrency(Math.abs(myBal))}`
                        : 'Settled'}
                    </span>
                  </div>
                </NavLink>
              );
            })}

            {(!summary?.activeGroups || summary.activeGroups.length === 0) && (
              <div className="sm:col-span-2 campus-card p-8 text-center space-y-3 border-dashed">
                <Users2 className="w-10 h-10 text-[#A9A49A] dark:text-[#A9A49A] mx-auto opacity-60" />
                <p className="text-sm font-black text-[#1B1B1B] dark:text-[#FAF7F0]">No active groups yet</p>
                <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] max-w-sm mx-auto font-medium">
                  Create a group with your hostel mates, trip buddies, or project team to start splitting!
                </p>
                <button
                  onClick={onOpenCreateGroup}
                  className="px-4 py-2 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md"
                >
                  Create Your First Group
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Category Breakdown Widget */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-[#1B1B1B] dark:text-[#FAF7F0]">Top Categories</h3>
            <NavLink
              to="/analytics"
              className="text-xs font-black text-[#C6A15B] hover:text-[#A88644] dark:text-[#E6CB91]"
            >
              Analytics →
            </NavLink>
          </div>

          <div className="campus-card p-5 space-y-4">
            {summary?.categorySpending?.slice(0, 5).map((cat) => {
              const maxSpend = Math.max(...(summary?.categorySpending?.map((c) => c.amount) || [1]));
              const pct = maxSpend > 0 ? (cat.amount / maxSpend) * 100 : 0;
              const meta = getCategoryMeta(cat.category);
              const Icon = meta.icon;

              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${meta.color}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[#1B1B1B] dark:text-[#FAF7F0] font-bold">{meta.label}</span>
                    </div>
                    <span className="font-black text-[#1B1B1B] dark:text-[#FAF7F0]">{formatCurrency(cat.amount)}</span>
                  </div>
                  <div className="w-full bg-[#EFEAE0] dark:bg-[#2B2B2B] rounded-full h-2 overflow-hidden">
                    <div
                      className="gradient-brand h-2 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}

            {(!summary?.categorySpending || summary.categorySpending.length === 0) && (
              <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] text-center py-6 font-medium">
                No expense categories recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Feed with Real-time Search */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-[#1B1B1B] dark:text-[#FAF7F0]">Recent Transactions</h3>
            <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] font-semibold">
              Live expenses and settlements across your groups
            </p>
          </div>

          {/* Quick Search Input */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial min-w-0">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-[#A9A49A]" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                className="w-full sm:w-56 pl-8 pr-3 py-2 rounded-xl text-xs font-semibold bg-[#EFEAE0] dark:bg-[#2B2B2B] border border-transparent focus:border-[#C6A15B] text-[#1B1B1B] dark:text-[#FAF7F0] placeholder-[#A9A49A] transition-all"
              />
            </div>
            <NavLink
              to="/activity"
              className="text-xs font-black text-[#C6A15B] hover:text-[#A88644] dark:text-[#E6CB91] flex items-center gap-1 shrink-0"
            >
              <span>Full Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </NavLink>
          </div>
        </div>

        <div className="campus-card divide-y divide-[#E5DEC9] dark:divide-[#39352D] overflow-hidden">
          {filteredTransactions.map((tx) => {
            const isExpense = tx.type === 'expense';
            const isSettlement = tx.type === 'settlement';

            return (
              <div
                key={tx.id}
                className="p-3.5 sm:p-5 flex items-start sm:items-center justify-between gap-3 hover:bg-[#F3EFE6] dark:hover:bg-[#2B2B2B] transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  {isExpense ? (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#C6A15B]/10 text-[#C6A15B] dark:text-[#E6CB91] flex items-center justify-center shrink-0 border border-[#C6A15B]/20 mt-0.5 sm:mt-0">
                      <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20 mt-0.5 sm:mt-0">
                      <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-sm text-[#1B1B1B] dark:text-[#FAF7F0] truncate">
                      {tx.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[#A9A49A] dark:text-[#A9A49A] mt-0.5">
                      <span className="font-black text-[#C6A15B] dark:text-[#E6CB91] bg-[#C6A15B]/10 dark:bg-[#C6A15B]/20 px-2 py-0.5 rounded-md text-[10px]">
                        {tx.groupName}
                      </span>
                      <span className="font-medium">{formatDate(tx.date)}</span>
                      <span className="hidden xs:inline">•</span>
                      <span className="font-semibold text-[#141414] dark:text-[#E6CB91] w-full xs:w-auto">
                        {isExpense
                          ? `${tx.paidBy?.name} paid ${formatCurrency(tx.amount)}`
                          : `${tx.payer?.name} settled ${formatCurrency(tx.amount)} with ${tx.receiver?.name}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-black text-sm sm:text-base text-[#1B1B1B] dark:text-[#FAF7F0]">
                    {formatCurrency(tx.amount)}
                  </p>
                  {isExpense && (
                    <p className="text-[11px] font-bold">
                      {tx.isPayer ? (
                        <span className="text-emerald-600 dark:text-emerald-400">You lent</span>
                      ) : tx.myShare > 0 ? (
                        <span className="text-[#FB7185]">Your share: {formatCurrency(tx.myShare)}</span>
                      ) : (
                        <span className="text-[#A9A49A]">Not involved</span>
                      )}
                    </p>
                  )}
                  {isSettlement && (
                    <span className="text-[10px] uppercase font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                      Settled ({tx.paymentMethod})
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {filteredTransactions.length === 0 && (
            <div className="p-12 text-center text-[#A9A49A] dark:text-[#A9A49A]">
              <Receipt className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-black text-[#1B1B1B] dark:text-[#FAF7F0]">No transactions found</p>
              <p className="text-xs font-medium">Add an expense or settle up with your group to see history</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
