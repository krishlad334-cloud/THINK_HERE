import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/useApp';
import { isConsultantThought } from '../../utils/thoughtFilters';
import { formatDate } from '../../utils/formatters';
import {
  BarChart3,
  TrendingUp,
  Clock,
  Star,
  CheckCircle,
  Users,
} from 'lucide-react';

export default function ConsultantAnalytics() {
  const { consultantUser, activeUser, thoughts } = useApp();

  const myConsultations = useMemo(
    () => (thoughts || []).filter((t) => isConsultantThought(t, activeUser || consultantUser)),
    [thoughts, activeUser, consultantUser]
  );

  const completedConsultations = useMemo(
    () =>
      myConsultations.filter(
        (t) => t.status === 'resolved' || t.status === 'answered' || t.status === 'closed'
      ),
    [myConsultations]
  );

  const hourlyRate = Number(consultantUser?.hourlyRate) || 150;
  const estimatedRevenue = completedConsultations.length * hourlyRate;

  const domainBreakdown = useMemo(() => {
    const counts = new Map();
    myConsultations.forEach((t) => {
      const cat = t.category || 'General Consultation';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const total = myConsultations.length || 1;
    const palette = ['bg-[#020617]', 'bg-[#0891b2]', 'bg-cyan-500', 'bg-sky-500'];
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count], idx) => ({
        name,
        count,
        percentage: Math.round((count / total) * 100),
        color: palette[idx % palette.length],
      }));
  }, [myConsultations]);

  const [referenceDate] = useState(() => new Date());

  const monthlyData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        month: d.toLocaleString('en-US', { month: 'short' }),
        count: 0,
        earnings: 0,
      });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    completedConsultations.forEach((t) => {
      const sourceDate = t.updatedAt || t.createdAt;
      if (!sourceDate) return;
      const dt = new Date(sourceDate);
      const bucket = byKey.get(`${dt.getFullYear()}-${dt.getMonth()}`);
      if (bucket) {
        bucket.count += 1;
        bucket.earnings += hourlyRate;
      }
    });
    return months;
  }, [completedConsultations, hourlyRate, referenceDate]);

  const maxEarnings = Math.max(hourlyRate, ...monthlyData.map((d) => d.earnings));

  return (
    <div className="space-y-6 w-full pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-[#020617]" />
            <span>Consultant Analytics & Performance</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Live consultation metrics, turnaround performance, and engagement history from your database records
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-[#ecfeff] border border-[#0891b2]/30 text-xs font-bold text-[#0891b2] flex items-center gap-1.5 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-[#0891b2] animate-pulse" />
            Live Database Metrics
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Estimated Revenue</span>
          <p className="text-3xl font-black text-slate-900 mt-1.5">${estimatedRevenue.toLocaleString()}</p>
          <span className="text-xs text-[#0891b2] font-bold flex items-center gap-1 mt-2">
            <TrendingUp className="w-3.5 h-3.5" /> {completedConsultations.length} completed sessions
          </span>
        </div>

        <div className="p-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Active Engagements</span>
          <p className="text-3xl font-black text-[#020617] mt-1.5">{myConsultations.length}</p>
          <span className="text-xs text-slate-600 font-semibold mt-2 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-500" /> Response SLA: {consultantUser?.responseTime || '< 2 hours'}
          </span>
        </div>

        <div className="p-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Profile Rating</span>
          <p className="text-3xl font-black text-slate-900 mt-1.5">
            {consultantUser?.rating || 5.0}{' '}
            <span className="text-base text-slate-400 font-semibold">/ 5.0</span>
          </p>
          <span className="text-xs text-amber-600 font-semibold mt-2 flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {consultantUser?.reviewsCount || 0} verified reviews
          </span>
        </div>

        <div className="p-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">Hourly Rate</span>
          <p className="text-3xl font-black text-[#0891b2] mt-1.5">${hourlyRate}</p>
          <span className="text-xs text-slate-600 font-semibold mt-2 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[#020617]" /> Standard consultation tier
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 sm:p-7 bg-white rounded-3xl border border-slate-200/90 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Monthly Earnings Velocity</h3>
              <p className="text-xs text-slate-400 mt-0.5">Completed consultations over the past 6 months</p>
            </div>
            <span className="text-xs font-bold text-[#020617] bg-[#ecfeff] px-3 py-1.5 rounded-full border border-[#020617]/20 self-start sm:self-auto">
              Total: ${estimatedRevenue.toLocaleString()}
            </span>
          </div>

          <div className="pt-4 pb-2">
            <div className="flex items-end justify-between gap-3 sm:gap-6 h-56">
              {monthlyData.map((d) => {
                const heightPct = d.earnings > 0 ? Math.max(12, Math.round((d.earnings / maxEarnings) * 100)) : 6;
                return (
                  <div key={d.key} className="flex-1 h-full flex flex-col items-center gap-2 group">
                    <span className="text-[11px] font-bold text-slate-600 opacity-75 sm:opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      ${d.earnings.toLocaleString()}
                    </span>
                    <div className="relative flex-1 w-full max-w-[48px] bg-slate-100 rounded-t-2xl overflow-hidden">
                      <div
                        className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#020617] to-[#0891b2] rounded-t-2xl transition-all duration-500 group-hover:opacity-90"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-800 flex-shrink-0">{d.month}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 p-6 sm:p-7 bg-white rounded-3xl border border-slate-200/90 shadow-xs space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-bold text-slate-900">Consultations by Domain</h3>
            <p className="text-xs text-slate-400 mt-0.5">Distribution of your claimed OverThinks</p>
          </div>

          {domainBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-8 text-center">
              Claim and complete client OverThinks to populate domain analytics.
            </p>
          ) : (
            <div className="space-y-4">
              {domainBreakdown.map((item) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{item.name}</span>
                    <span className="font-mono text-slate-500 font-semibold">
                      {item.percentage}% ({item.count})
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all duration-500`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Completed Consultation Engagements</h3>
            <p className="text-xs text-slate-400 mt-0.5">Your answered and resolved client sessions</p>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {completedConsultations.length} total
          </span>
        </div>

        {completedConsultations.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No completed consultations yet. Accept an OverThink and deliver a solution to see it recorded here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Thought / Consultation Topic</th>
                  <th className="py-3 px-4">Domain</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Rate</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {completedConsultations.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{row.clientName}</td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium max-w-xs truncate">{row.title}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {row.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono">{formatDate(row.updatedAt || row.createdAt)}</td>
                    <td className="py-3.5 px-4 font-bold text-[#020617] font-mono text-sm">${hourlyRate}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ecfeff] text-[#0891b2] border border-[#0891b2]/30">
                        <CheckCircle className="w-3 h-3" />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
