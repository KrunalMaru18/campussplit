import React from 'react';
import { NavLink } from 'react-router-dom';
import { Plus, Shield, Sun, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useTheme } from '../../context/ThemeContext';
import { getInitials } from '../../utils/formatters';
import BrandLogo from '../common/BrandLogo';

export default function Navbar({ onOpenAddExpense, title = 'Dashboard' }) {
  const { user } = useAuth();
  const { isConnected } = useSocket();
  const { isDark, toggleTheme } = useTheme();

  const isKrunalOrAdmin =
    user?.is_admin ||
    ['krunal@campus.edu', 'krunal@gmail.com', 'marukrunal.study@gmail.com', 'krunalmaru@gmail.com'].includes(
      user?.email?.toLowerCase()
    ) ||
    user?.email?.toLowerCase().startsWith('krunal');

  return (
    <header className="fixed top-0 left-0 right-0 lg:sticky lg:left-auto lg:right-auto z-30 bg-white/95 dark:bg-[#1C1C33]/95 backdrop-blur-md border-b border-[#EAE9F5] dark:border-[rgba(145,127,242,0.16)] app-header-safe flex items-center justify-between gap-2 transition-colors duration-200">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Mobile Brand Logo */}
        <NavLink to="/dashboard" className="lg:hidden flex items-center min-w-0 shrink-0">
          <BrandLogo size="sm" showText={true} className="[&_span]:text-[15px] [&_span]:xs:text-base" />
        </NavLink>

        {/* Desktop Page Title & Real-Time Sync Indicator */}
        <div className="hidden lg:flex items-center gap-3.5">
          <h1 className="text-xl font-black text-[#17172B] dark:text-white tracking-tight">
            {title || 'Dashboard'}
          </h1>

          {/* Real-Time Live Sync Indicator */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
              isConnected
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-slate-100 dark:bg-[#29294D] text-slate-600 dark:text-[#A5A4BF] border-slate-200 dark:border-[#3B3B66]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            ></span>
            <span>{isConnected ? 'Live Sync' : 'Connecting'}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Dark / Light Mode Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F0EFF9] dark:bg-[#29294D] text-[#17172B] dark:text-amber-400 hover:bg-[#E4E2F6] dark:hover:bg-[#33335C] border border-[#DCD6FF] dark:border-[rgba(145,127,242,0.2)] transition-all shadow-sm flex items-center justify-center shrink-0"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#6654D9]" />}
        </button>

        {/* Admin Site Button for Krunal / Super Admin */}
        {isKrunalOrAdmin && (
          <NavLink
            to="/admin"
            className="flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-amber-500/15 via-[#6654D9]/15 to-transparent hover:from-amber-500/25 text-amber-700 dark:text-amber-300 font-extrabold text-xs border border-amber-500/40 shadow-sm transition-all shrink-0"
            title="Open Admin Site"
            aria-label="Open Admin Site"
          >
            <Shield className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 fill-amber-400/20 shrink-0" />
            <span className="hidden sm:inline">Admin Site</span>
          </NavLink>
        )}

        {/* Quick Add Expense button (hidden on mobile where MobileNav center + handles it smoothly, shown sm+) */}
        <button
          onClick={onOpenAddExpense}
          className="hidden sm:flex items-center gap-1.5 h-9 px-3.5 rounded-xl gradient-brand text-white font-bold text-xs sm:text-sm shadow-md shadow-[#6654D9]/25 hover:brightness-105 active:scale-95 transition-all shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Expense</span>
        </button>

        {/* User Profile Avatar Link */}
        <NavLink to="/profile" className="flex items-center gap-2 pl-0.5 sm:pl-1 group shrink-0">
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.name}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#6654D9]/30 dark:ring-[#917FF2]/40 group-hover:ring-[#6654D9] transition-all"
            />
          ) : (
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#6654D9] text-white font-bold text-xs flex items-center justify-center ring-2 ring-[#6654D9]/30">
              {getInitials(user?.name)}
            </div>
          )}
          <span className="hidden md:inline text-xs font-bold text-[#17172B] dark:text-[#DCD6FF] group-hover:text-[#6654D9] transition-colors max-w-[110px] truncate">
            {user?.name || 'Student'}
          </span>
        </NavLink>
      </div>
    </header>
  );
}
