import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { Users2, Plus, KeyRound, Search, Sparkles, ArrowRight, Shield } from 'lucide-react';
import { groupsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, getInitials } from '../utils/formatters';
import { CategoryBadge } from '../utils/categoryIcons';
import CreateGroupModal from '../components/groups/CreateGroupModal';
import JoinGroupModal from '../components/groups/JoinGroupModal';

export default function Groups() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);

  const loadGroups = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await groupsApi.getAll();
      setGroups(res.groups || []);
    } catch (err) {
      console.error('Failed to load groups:', err);
      setError(err.message || 'Unable to load groups.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
    const handleRefresh = () => loadGroups();
    window.addEventListener('groups-updated', handleRefresh);
    return () => window.removeEventListener('groups-updated', handleRefresh);
  }, []);

  const filteredGroups = groups.filter((g) => {
    const matchesSearch = g.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'All' || g.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="px-3.5 pt-4 sm:px-6 sm:pt-6 lg:p-8 app-pb-mobile-nav space-y-5 sm:space-y-6 max-w-6xl mx-auto transition-colors duration-200 min-w-0 animate-page-enter">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.35rem,4vw,1.5rem)] font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight">
            My Groups
          </h1>
          <p className="text-xs sm:text-sm text-[#A9A49A] dark:text-[#A9A49A] font-semibold">
            Manage your shared expenses with college friends, trips, and roommates
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          <button
            onClick={() => setIsJoinOpen(true)}
            className="px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-white dark:bg-[#242424] border border-[#E5DEC9] dark:border-[#39352D] text-[#1B1B1B] dark:text-[#FAF7F0] font-bold text-xs shadow-sm hover:bg-[#EFEAE0] dark:hover:bg-[#2B2B2B] active:scale-95 transition-all flex items-center justify-center gap-1.5 min-h-[40px]"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#C6A15B] dark:text-[#E6CB91] shrink-0" />
            <span className="truncate">Join Code</span>
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md shadow-[#C6A15B]/30 hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-1.5 min-h-[40px]"
          >
            <Plus className="w-4 h-4 stroke-[3] shrink-0" />
            <span className="truncate">Create Group</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="text-xs sm:text-sm font-semibold">
            <span>{error}</span>
          </div>
          <button
            onClick={loadGroups}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 active:scale-95 transition-all self-end sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-[#A9A49A]" />
          <input
            type="text"
            placeholder="Search groups..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-[#242424] border border-[#E5DEC9] dark:border-[#39352D] text-[#1B1B1B] dark:text-[#FAF7F0] rounded-xl text-xs font-semibold placeholder-[#A9A49A] shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
          {['All', 'Hostel', 'Trip', 'Food', 'Celebration', 'General'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                categoryFilter === cat
                  ? 'bg-[#C6A15B] text-[#141414] shadow-md shadow-[#C6A15B]/25'
                  : 'bg-white dark:bg-[#242424] text-[#A9A49A] dark:text-[#A9A49A] border border-[#E5DEC9] dark:border-[#39352D] hover:bg-[#EFEAE0] dark:hover:bg-[#2B2B2B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Group Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 bg-[#E5DEC9] dark:bg-[#242424] rounded-2xl"></div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGroups.map((g) => {
            const isOwed = g.myBalance > 0.01;
            const owes = g.myBalance < -0.01;

            return (
              <NavLink
                key={g.id}
                to={`/groups/${g.id}`}
                className="campus-card campus-card-hover p-5 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <CategoryBadge categoryId={g.category} size="xs" />
                    <span className="font-mono text-[10px] text-[#C6A15B] dark:text-[#E6CB91] font-black bg-[#C6A15B]/10 dark:bg-[#C6A15B]/20 px-2 py-0.5 rounded-md border border-[#C6A15B]/30">
                      {g.invite_code}
                    </span>
                  </div>

                  <h3 className="font-black text-base text-[#1B1B1B] dark:text-[#FAF7F0] group-hover:text-[#C6A15B] dark:group-hover:text-[#E6CB91] transition-colors line-clamp-1">
                    {g.name}
                  </h3>
                  <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] mt-1 line-clamp-2 font-medium">
                    {g.description || 'No description provided'}
                  </p>

                  {/* Members preview */}
                  <div className="flex items-center gap-2 mt-4">
                    <div className="flex -space-x-1.5 overflow-hidden">
                      {g.members?.slice(0, 4).map((m) => (
                        <img
                          key={m.id}
                          src={m.avatar_url || `https://api.dicebear.com/7.x/fun-emoji/svg?seed=${m.name}`}
                          className="inline-block h-6 w-6 rounded-full ring-2 ring-white dark:ring-[#242424] object-cover"
                          alt={m.name}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#A9A49A] dark:text-[#A9A49A] font-bold">
                      {g.memberCount} members
                    </span>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-[#E5DEC9] dark:border-[#39352D] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-black text-[#A9A49A] dark:text-[#A9A49A] block tracking-wider">
                      Total Spend
                    </span>
                    <span className="text-xs font-black text-[#1B1B1B] dark:text-[#FAF7F0]">
                      {formatCurrency(g.totalSpending)}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] uppercase font-black text-[#A9A49A] dark:text-[#A9A49A] block tracking-wider">
                      Your Balance
                    </span>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-md inline-block ${
                        isOwed
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : owes
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : 'bg-[#EFEAE0] dark:bg-[#2B2B2B] text-[#A9A49A]'
                      }`}
                    >
                      {isOwed
                        ? `+${formatCurrency(g.myBalance)}`
                        : owes
                        ? `-${formatCurrency(Math.abs(g.myBalance))}`
                        : 'Settled'}
                    </span>
                  </div>
                </div>
              </NavLink>
            );
          })}

          {!error && filteredGroups.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 campus-card p-12 text-center space-y-4 border-dashed">
              <Users2 className="w-12 h-12 text-[#A9A49A] dark:text-[#A9A49A] mx-auto opacity-50" />
              <div>
                <h3 className="font-black text-[#1B1B1B] dark:text-[#FAF7F0] text-base">No groups found</h3>
                <p className="text-xs text-[#A9A49A] dark:text-[#A9A49A] max-w-sm mx-auto mt-1 font-medium">
                  You are not a member of any group matching this filter.
                </p>
              </div>
              <button
                onClick={() => setIsCreateOpen(true)}
                className="px-5 py-2.5 rounded-xl gradient-brand text-[#141414] font-bold text-xs shadow-md"
              >
                Create a Group Now
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <CreateGroupModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={loadGroups}
      />

      <JoinGroupModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onSuccess={loadGroups}
      />
    </div>
  );
}
