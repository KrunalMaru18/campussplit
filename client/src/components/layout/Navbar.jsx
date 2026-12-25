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
    user?.role === 'super_admin' || user?.role === 'admin' || Boolean(user?.is_admin);

  return (
    <header className="fixed top-0 left-0 right-0 lg:sticky lg:left-auto lg:right-auto z-30 bg-white/95 dark:bg-[#1B1B1B]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#39352D] app-header-safe flex items-center justify-between gap-2 transition-colors duration-200">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Mobile Brand Logo */}
        <NavLink to="/dashboard" className="lg:hidden flex items-center min-w-0 shrink-0">
          <BrandLogo size="sm" showText={true} className="[&_span]:text-[15px] [&_span]:xs:text-base" />
        </NavLink>

        {/* Desktop Page Title & Real-Time Sync Indicator */}
        <div className="hidden lg:flex items-center gap-3.5">
          <h1 className="text-xl font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight">
            {title || 'Dashboard'}
          </h1>

          {/* Real-Time Live Sync Indicator */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
              isConnected
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-slate-100 dark:bg-[#2B2B2B] text-slate-600 dark:text-[#A9A49A] border-slate-200 dark:border-[#39352D]'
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
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EFEAE0] dark:bg-[#2B2B2B] text-[#141414] dark:text-amber-400 hover:bg-[#E7E0D1] dark:hover:bg-[#33312B] border border-[#E6CB91] dark:border-[#39352D] transition-all shadow-sm flex items-center justify-center shrink-0"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#C6A15B]" />}
        </button>

        {/* Admin Site Button for Krunal / Super Admin */}
        {isKrunalOrAdmin && (
          <NavLink
            to="/admin"
            className="flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-amber-500/15 via-[#C6A15B]/15 to-transparent hover:from-amber-500/25 text-amber-700 dark:text-amber-300 font-extrabold text-xs border border-amber-500/40 shadow-sm transition-all shrink-0"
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
          className="hidden sm:flex items-center gap-1.5 h-9 px-3.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs sm:text-sm shadow-md shadow-[#C6A15B]/25 hover:brightness-105 active:scale-95 transition-all shrink-0"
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
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-[#C6A15B]/30 dark:ring-[#E6CB91]/40 group-hover:ring-[#C6A15B] transition-all"
            />
          ) : (
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#C6A15B] text-[#141414] font-bold text-xs flex items-center justify-center ring-2 ring-[#C6A15B]/30">
              {getInitials(user?.name)}
            </div>
          )}
          <span className="hidden md:inline text-xs font-bold text-[#141414] dark:text-[#E6CB91] group-hover:text-[#C6A15B] transition-colors max-w-[110px] truncate">
            {user?.name || 'Student'}
          </span>
        </NavLink>
      </div>
    </header>
  );
}
