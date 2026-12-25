import React, { useState, useEffect } from 'react';
import {
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { PieChart, TrendingUp, Filter } from 'lucide-react';
import { analyticsApi, groupsApi } from '../services/api';
import { formatCurrency } from '../utils/formatters';
import AnimatedNumber from '../components/common/AnimatedNumber';

const GOLD_CHART_COLORS = [
  '#C6A15B',
  '#E6CB91',
  '#34D399',
  '#8E7341',
  '#A9A49A',
  '#FBBF24',
  '#FB7185',
  '#6E6A61',
  '#F4ECDA',
];

const TOOLTIP_STYLE = {
  borderRadius: '14px',
  fontSize: '12px',
  fontWeight: '700',
  backgroundColor: '#1B1B1B',
  color: '#FAF7F0',
  border: '1px solid #39352D',
  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
};

export default function Analytics() {
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        const gRes = await groupsApi.getAll();
        setGroups(gRes.groups || []);
      } catch (e) {
        console.error(e);
      }
    }
    init();
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const res = await analyticsApi.getReports(selectedGroupId);
      setData(res);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [selectedGroupId]);

  return (
    <div className="px-3.5 pt-4 sm:px-6 sm:pt-6 lg:p-8 app-pb-mobile-nav space-y-5 sm:space-y-6 max-w-6xl mx-auto transition-colors duration-200 min-w-0 animate-page-enter">
      {/* Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,4vw,1.5rem)] font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight">
            Spending Trends & <span className="gold-text-gradient">Analytics</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#A9A49A] font-medium">
            Premium financial insights into category allocation and monthly spend flow
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <Filter className="w-4 h-4 text-[#C6A15B] shrink-0" />
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="w-full sm:w-auto min-w-0 sm:min-w-[200px] px-3.5 py-2.5 sm:py-2 bg-white dark:bg-[#242424] border border-[#E5DEC9] dark:border-[#39352D] rounded-xl text-xs font-bold text-[#1B1B1B] dark:text-[#FAF7F0] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#C6A15B]"
          >
            <option value="all">All Groups Combined</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-80 skeleton-gold rounded-3xl border border-[#39352D]"></div>
          <div className="h-80 skeleton-gold rounded-3xl border border-[#39352D]"></div>
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* Top Total Stat Card */}
          <div className="campus-card p-5 sm:p-6 flex items-center justify-between gap-3 relative overflow-hidden">
            <div
              className="absolute top-0 left-0 right-0 h-[2px]"
              style={{ background: 'linear-gradient(90deg, #C6A15B, #E6CB91, transparent)' }}
            />
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-black text-[#A9A49A] uppercase tracking-wider block">
                Total Expenses Analyzed
              </span>
              <span className="text-[clamp(1.6rem,5vw,2rem)] font-black gold-text-gradient">
                <AnimatedNumber value={data?.grandTotal || 0} />
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#C6A15B]/15 border border-[#C6A15B]/35 text-[#E6CB91] flex items-center justify-center shrink-0">
              <PieChart className="w-6 h-6 stroke-[2.2]" />
            </div>
          </div>

          {/* Gold Cumulative Trend Line Chart */}
          <div className="campus-card p-4 sm:p-6 space-y-4 min-w-0 animate-card-enter stagger-1">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-base text-[#1B1B1B] dark:text-[#FAF7F0] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#C6A15B]" />
                  <span>Spending Trajectory</span>
                </h3>
                <p className="text-xs text-[#A9A49A] font-medium">
                  Month-over-month expense line vs. your direct spend
                </p>
              </div>
            </div>

            {data?.monthlySpending?.length > 0 ? (
              <div className="h-[220px] sm:h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthlySpending} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(169,164,154,0.14)" vertical={false} />
                    <XAxis dataKey="month" stroke="#A9A49A" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis width={54} stroke="#A9A49A" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                    <Tooltip
                      formatter={(val, name) => [formatCurrency(val), name === 'total' ? 'Group Total' : 'My Spend']}
                      contentStyle={TOOLTIP_STYLE}
                      itemStyle={{ color: '#FAF7F0' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#C6A15B"
                      strokeWidth={2.8}
                      dot={{ r: 4, fill: '#E6CB91', stroke: '#141414', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#E6CB91' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="mySpend"
                      stroke="#A9A49A"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: '#A9A49A' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-[#A9A49A] text-center py-14 font-medium">
                Add expenses to reveal your spending trajectory.
              </p>
            )}
          </div>

          {/* Charts Row: Gold Donut + Gold & Neutral Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Donut Chart */}
            <div className="campus-card p-4 sm:p-6 space-y-4 min-w-0 animate-card-enter stagger-2">
              <div>
                <h3 className="font-black text-base text-[#1B1B1B] dark:text-[#FAF7F0]">Category Allocation</h3>
                <p className="text-xs text-[#A9A49A] font-medium">Distribution across spending categories</p>
              </div>

              {data?.categoryBreakdown?.length > 0 ? (
                <div className="h-[220px] sm:h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={data.categoryBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius="54%"
                        outerRadius="82%"
                        paddingAngle={3}
                        stroke="#141414"
                        strokeWidth={2}
                        dataKey="value"
                      >
                        {data.categoryBreakdown.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={GOLD_CHART_COLORS[index % GOLD_CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => [formatCurrency(val), 'Amount']}
                        contentStyle={TOOLTIP_STYLE}
                        itemStyle={{ color: '#E6CB91' }}
                      />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#A9A49A] text-center py-16 font-medium">No expense data available</p>
              )}

              <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 pt-2 border-t border-[#E5DEC9] dark:border-[#39352D]">
                {data?.categoryBreakdown?.map((cat, i) => (
                  <div key={cat.name} className="flex items-center gap-2 text-xs font-semibold min-w-0">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: GOLD_CHART_COLORS[i % GOLD_CHART_COLORS.length] }}
                    />
                    <span className="text-[#6E6A61] dark:text-[#A9A49A] truncate">{cat.name}</span>
                    <span className="font-black text-[#1B1B1B] dark:text-[#FAF7F0] ml-auto shrink-0">{cat.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Gold & Neutral Bar Chart */}
            <div className="campus-card p-4 sm:p-6 space-y-4 min-w-0 animate-card-enter stagger-3">
              <div>
                <h3 className="font-black text-base text-[#1B1B1B] dark:text-[#FAF7F0]">Monthly Volume</h3>
                <p className="text-xs text-[#A9A49A] font-medium">Group total (gold) vs. paid by you (neutral)</p>
              </div>

              {data?.monthlySpending?.length > 0 ? (
                <div className="h-[220px] sm:h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthlySpending} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(169,164,154,0.14)" vertical={false} />
                      <XAxis dataKey="month" stroke="#A9A49A" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis width={54} stroke="#A9A49A" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                      <Tooltip
                        formatter={(val, name) => [formatCurrency(val), name === 'total' ? 'Group Total' : 'My Spend']}
                        contentStyle={TOOLTIP_STYLE}
                        cursor={{ fill: 'rgba(198,161,91,0.08)' }}
                      />
                      <Bar dataKey="total" fill="#C6A15B" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="mySpend" fill="#6E6A61" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[#A9A49A] text-center py-16 font-medium">No monthly data available</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
