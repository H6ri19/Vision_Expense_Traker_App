import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Lightbulb, ScanLine, Sparkles } from 'lucide-react';
import { CurrencyCode, Transaction } from '../types';
import { getCategory } from '../data/categories';
import {
  CURRENCY_META,
  formatMoney,
  formatMonthLabel,
  fromUSD,
  getCurrentMonthKey,
  getMonthKey,
} from '../utils/formatters';

interface Props {
  transactions: Transaction[];
  currency: CurrencyCode;
  isDark: boolean;
}

export const AnalyticsView: React.FC<Props> = ({ transactions, currency, isDark }) => {
  const currentMonth = getCurrentMonthKey();

  const monthlyComparison = useMemo(() => {
    const map = new Map<
      string,
      { month: string; income: number; expense: number; net: number }
    >();
    for (let i = 3; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      map.set(key, { month: formatMonthLabel(key), income: 0, expense: 0, net: 0 });
    }
    for (const tx of transactions) {
      const row = map.get(getMonthKey(tx.date));
      if (!row) continue;
      if (tx.type === 'income') row.income += fromUSD(tx.amount, currency);
      else row.expense += fromUSD(tx.amount, currency);
      row.net = row.income - row.expense;
    }
    return [...map.values()].map((r) => ({
      month: r.month,
      income: Math.round(r.income),
      expense: Math.round(r.expense),
      net: Math.round(Math.max(0, r.net)),
    }));
  }, [transactions, currency]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      map.set(tx.paymentMethod, (map.get(tx.paymentMethod) ?? 0) + tx.amount);
    }
    const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];
    return [...map.entries()]
      .map(([method, amt], i) => ({
        method,
        rawUSD: amt,
        value: Math.round(fromUSD(amt, currency)),
        color: colors[i % colors.length],
      }))
      .sort((a, b) => b.rawUSD - a.rawUSD);
  }, [transactions, currency]);

  const insights = useMemo(() => {
    const monthExp = transactions.filter(
      (t) => t.type === 'expense' && getMonthKey(t.date) === currentMonth
    );
    const totalMonthExp = monthExp.reduce((s, t) => s + t.amount, 0);
    const catTotals = new Map<string, number>();
    for (const tx of monthExp) {
      catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + tx.amount);
    }
    const topCat = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    const recurringMonth = monthExp
      .filter((t) => t.recurring)
      .reduce((s, t) => s + t.amount, 0);
    const ocrTotal = transactions.filter((t) => t.receiptScanned).length;
    const avgDaily = totalMonthExp / Math.max(1, new Date().getDate());
    const projectedMonth = avgDaily * new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

    return {
      topCatName: topCat ? getCategory(topCat[0]).name : 'None',
      topCatAmount: topCat ? topCat[1] : 0,
      topCatShare: topCat && totalMonthExp > 0 ? (topCat[1] / totalMonthExp) * 100 : 0,
      recurringMonth,
      ocrTotal,
      avgDaily,
      projectedMonth,
    };
  }, [transactions, currentMonth]);

  const topMerchants = useMemo(() => {
    const map = new Map<string, { merchant: string; total: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cur = map.get(tx.merchant) ?? { merchant: tx.merchant, total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      map.set(tx.merchant, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 6);
  }, [transactions]);

  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipBg = isDark ? '#0f172a' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Automated Insights Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50 to-white p-5 dark:border-indigo-900/50 dark:from-indigo-500/10 dark:to-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-4 w-4" />
            Top Spend Driver
          </div>
          <p className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {insights.topCatName}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {formatMoney(insights.topCatAmount, currency)} ({insights.topCatShare.toFixed(0)}% of this month&apos;s outflow)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 to-white p-5 dark:border-emerald-900/50 dark:from-emerald-500/10 dark:to-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Lightbulb className="h-4 w-4" />
            Run-Rate Forecast
          </div>
          <p className="tabular-nums mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {formatMoney(insights.projectedMonth, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Based on {formatMoney(insights.avgDaily, currency)}/day average spend
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50 to-white p-5 dark:border-sky-900/50 dark:from-sky-500/10 dark:to-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <ScanLine className="h-4 w-4" />
            Vision Automation
          </div>
          <p className="tabular-nums mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
            {insights.ocrTotal} Receipts Scanned
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {formatMoney(insights.recurringMonth, currency)} in recurring bills this month
          </p>
        </div>
      </div>

      {/* 4-Month Comparison Bar Chart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Monthly Income, Expenses & Savings
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Side-by-side comparison in {currency}
          </p>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyComparison} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="month"
                tick={{ fill: tickColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${CURRENCY_META[currency].symbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  borderColor: tooltipBorder,
                  borderRadius: 12,
                  fontSize: 12,
                }}
                formatter={(val: number) =>
                  `${CURRENCY_META[currency].symbol}${val.toLocaleString()}`
                }
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={38} />
              <Bar dataKey="expense" name="Expenses" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={38} />
              <Bar dataKey="net" name="Net Saved" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom: Payment methods & Top Merchants */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-1 text-base font-bold text-slate-900 dark:text-white">
            Spending by Payment Method
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            All recorded expenses
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={paymentBreakdown}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                <XAxis
                  type="number"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${CURRENCY_META[currency].symbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <YAxis
                  type="category"
                  dataKey="method"
                  width={92}
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(val: number) =>
                    `${CURRENCY_META[currency].symbol}${val.toLocaleString()}`
                  }
                />
                <Bar dataKey="value" name="Spent" radius={[0, 6, 6, 0]} maxBarSize={28}>
                  {paymentBreakdown.map((entry) => (
                    <Cell key={entry.method} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-1 text-base font-bold text-slate-900 dark:text-white">
            Top Merchants
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Highest cumulative spending
          </p>
          <div className="space-y-3.5">
            {topMerchants.map((m, idx) => {
              const max = topMerchants[0]?.total || 1;
              const pct = (m.total / max) * 100;
              return (
                <div key={m.merchant}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {idx + 1}
                      </span>
                      {m.merchant}
                      <span className="font-normal text-slate-400">({m.count}x)</span>
                    </span>
                    <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                      {formatMoney(m.total, currency)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
