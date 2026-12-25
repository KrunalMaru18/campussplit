import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users2, Plus, User, PieChart } from 'lucide-react';

export default function MobileNav({ onOpenAddExpense }) {
  const linkClass = ({ isActive }) =>
    `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-black transition-all active:scale-95 ${
      isActive
        ? 'text-[#6654D9] dark:text-[#917FF2]'
        : 'text-[#7E7D9C] dark:text-[#A5A4BF] hover:text-[#17172B] dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#1C1C33]/95 backdrop-blur-xl border-t border-[#EAE9F5] dark:border-[rgba(145,127,242,0.16)] app-bottom-nav-safe flex items-center justify-between gap-0.5 shadow-lg shadow-black/5 dark:shadow-black/40 transition-colors duration-200"
    >
      <NavLink to="/dashboard" className={linkClass}>
        {({ isActive }) => (
          <>
            <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-[#6654D9]/12 dark:bg-[#917FF2]/15' : ''}`}>
              <LayoutDashboard className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="leading-none">Home</span>
          </>
        )}
      </NavLink>

      <NavLink to="/groups" className={linkClass}>
        {({ isActive }) => (
          <>
            <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-[#6654D9]/12 dark:bg-[#917FF2]/15' : ''}`}>
              <Users2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="leading-none">Groups</span>
          </>
        )}
      </NavLink>

      {/* Elevated Center Action Button (56x56 proper touch target) */}
      <div className="flex-1 flex flex-col items-center justify-center -mt-7">
        <button
          type="button"
          onClick={onOpenAddExpense}
          className="w-14 h-14 rounded-2xl gradient-brand text-white flex items-center justify-center shadow-lg shadow-[#6654D9]/45 hover:scale-105 active:scale-95 transition-all ring-4 ring-[#F7F7FC] dark:ring-[#17172B]"
          title="Add Expense"
          aria-label="Add Expense"
        >
          <Plus className="w-7 h-7 stroke-[2.8]" />
        </button>
      </div>

      <NavLink to="/analytics" className={linkClass}>
        {({ isActive }) => (
          <>
            <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-[#6654D9]/12 dark:bg-[#917FF2]/15' : ''}`}>
              <PieChart className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="leading-none">Trends</span>
          </>
        )}
      </NavLink>

      <NavLink to="/profile" className={linkClass}>
        {({ isActive }) => (
          <>
            <div className={`p-1.5 rounded-xl transition-colors ${isActive ? 'bg-[#6654D9]/12 dark:bg-[#917FF2]/15' : ''}`}>
              <User className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="leading-none">Profile</span>
          </>
        )}
      </NavLink>
    </nav>
  );
}
