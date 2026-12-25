import React, { useState, useEffect } from 'react';
import { Receipt, CheckCircle2, Search, Filter, ArrowRight } from 'lucide-react';
import { analyticsApi, groupsApi } from '../services/api';
import { formatCurrency, formatDate } from '../utils/formatters';
import { CategoryBadge } from '../utils/categoryIcons';

export default function Activity() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all'); // all | expense | settlement
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await analyticsApi.getDashboard();
        setTransactions(data.recentTransactions || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = transactions.filter((tx) => {
    const matchesType = typeFilter === 'all' || tx.type === typeFilter;
    const matchesSearch =
      tx.title.toLowerCase().includes(search.toLowerCase()) ||
      tx.groupName?.toLowerCase().includes(search.toLowerCase()) ||
      tx.paidBy?.name?.toLowerCase().includes(search.toLowerCase()) ||
      tx.payer?.name?.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="px-3.5 pt-4 sm:px-6 sm:pt-6 lg:p-8 app-pb-mobile-nav space-y-5 sm:space-y-6 max-w-5xl mx-auto transition-colors duration-200 min-w-0 animate-page-enter">
      <div>
        <h1 className="text-[clamp(1.3rem,4vw,1.5rem)] font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight">
          Recent Activity & History
        </h1>
        <p className="text-xs sm:text-sm text-[#A9A49A] dark:text-[#A9A49A] font-semibold">
          Transparent chronological record of every expense and settlement recorded across your campus groups
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-[#A9A49A]" />
          <input
            type="text"
            placeholder="Search activity by title or group..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-[#242424] border border-[#E5DEC9] dark:border-[#39352D] rounded-xl text-xs font-semibold placeholder-[#A9A49A] text-[#1B1B1B] dark:text-[#FAF7F0] shadow-sm"
          />
        </div>

        <div className="w-full sm:w-auto flex items-center gap-1 bg-[#EFEAE0] dark:bg-[#242424] p-1 rounded-xl overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Expenses' },
            { id: 'settlement', label: 'Settlements' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={`flex-1 sm:flex-initial whitespace-nowrap px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold transition-all ${
                typeFilter === tab.id
                  ? 'bg-[#C6A15B] text-[#141414] shadow-sm'
                  : 'text-[#A9A49A] dark:text-[#A9A49A] hover:text-[#141414] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions List */}
      <div className="campus-card divide-y divide-[#E5DEC9] dark:divide-[#39352D] overflow-hidden">
        {filtered.map((tx) => {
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
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="font-black text-sm text-[#1B1B1B] dark:text-[#FAF7F0] truncate">
                    {tx.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[#A9A49A] dark:text-[#A9A49A] mt-0.5">
                    <span className="font-black text-[#C6A15B] dark:text-[#E6CB91] bg-[#C6A15B]/10 dark:bg-[#C6A15B]/20 px-2 py-0.5 rounded text-[10px]">
                      {tx.groupName}
                    </span>
                    <span className="font-medium">{formatDate(tx.date)}</span>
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

        {filtered.length === 0 && (
          <div className="p-12 text-center text-[#A9A49A] dark:text-[#A9A49A] space-y-2">
            <Receipt className="w-10 h-10 mx-auto opacity-50" />
            <p className="font-black text-sm text-[#1B1B1B] dark:text-[#FAF7F0]">No transactions found</p>
            <p className="text-xs font-medium">Try adjusting your search query or filter</p>
          </div>
        )}
      </div>
    </div>
  );
}
