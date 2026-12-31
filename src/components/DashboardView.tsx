import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Camera,
  PiggyBank,
  ScanLine,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Budget, CurrencyCode, Transaction, ViewMode } from '../types';
import { getCategory } from '../data/categories';
import {
  CURRENCY_META,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  fromUSD,
  getCurrentMonthKey,
  getMonthKey,
} from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  transactions: Transaction[];
  budgets: Budget[];
  currency: CurrencyCode;
  monthlyOverallBudget: number;
  isDark: boolean;
  onNavigate: (view: ViewMode) => void;
  onOpenScanner: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const DashboardView: React.FC<Props> = ({
  transactions,
  budgets,
  currency,
  monthlyOverallBudget,
  isDark,
  onNavigate,
  onOpenScanner,
  onEditTransaction,
}) => {
  const currentMonth = getCurrentMonthKey();

  const stats = useMemo(() => {
    const thisMonthTx = transactions.filter((t) => getMonthKey(t.date) === currentMonth);
    const prevDate = new Date();
    prevDate.setDate(1);
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = prevDate.toISOString().slice(0, 7);
    const prevMonthTx = transactions.filter((t) => getMonthKey(t.date) === prevMonth);

    const income = thisMonthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expense = thisMonthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const prevExpense = prevMonthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const totalIncomeAll = transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpenseAll = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
    const expenseDelta = prevExpense > 0 ? ((expense - prevExpense) / prevExpense) * 100 : 0;
    const scannedCount = thisMonthTx.filter((t) => t.receiptScanned).length;

    return {
      balance: totalIncomeAll - totalExpenseAll,
      income,
      expense,
      savingsRate,
      expenseDelta,
      scannedCount,
      thisMonthTx,
    };
  }, [transactions, currentMonth]);

  // 4-month cashflow trend
  const trendData = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    for (let i = 3; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      map.set(key, { month: formatMonthLabel(key), income: 0, expense: 0 });
    }
    for (const tx of transactions) {
      const key = getMonthKey(tx.date);
      const row = map.get(key);
      if (!row) continue;
      if (tx.type === 'income') row.income += fromUSD(tx.amount, currency);
      else row.expense += fromUSD(tx.amount, currency);
    }
    return [...map.values()].map((r) => ({
      ...r,
      income: Math.round(r.income),
      expense: Math.round(r.expense),
    }));
  }, [transactions, currency]);

  // Current month category donut
  const categoryData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of stats.thisMonthTx) {
      if (tx.type !== 'expense') continue;
      totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
    }
    return [...totals.entries()]
      .map(([categoryId, amount]) => {
        const cat = getCategory(categoryId);
        return {
          id: categoryId,
          name: cat.name,
          value: Math.round(fromUSD(amount, currency)),
          rawUSD: amount,
          color: cat.color,
        };
      })
      .sort((a, b) => b.rawUSD - a.rawUSD);
  }, [stats.thisMonthTx, currency]);

  // Top 4 watched budgets
  const budgetHighlights = useMemo(() => {
    const spendByCat = new Map<string, number>();
    for (const tx of stats.thisMonthTx) {
      if (tx.type === 'expense') {
        spendByCat.set(tx.categoryId, (spendByCat.get(tx.categoryId) ?? 0) + tx.amount);
      }
    }
    return budgets
      .map((b) => {
        const spent = spendByCat.get(b.categoryId) ?? 0;
        const pct = b.monthlyLimit > 0 ? (spent / b.monthlyLimit) * 100 : 0;
        return { ...b, spent, pct, cat: getCategory(b.categoryId) };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [budgets, stats.thisMonthTx]);

  const recentTx = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  );

  const overallBudgetPct =
    monthlyOverallBudget > 0 ? (stats.expense / monthlyOverallBudget) * 100 : 0;
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipBg = isDark ? '#0f172a' : '#ffffff';
  const tooltipBorder = isDark ? '#334155' : '#e2e8f0';

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Net Balance
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {formatMoney(stats.balance, currency)}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {stats.scannedCount} receipts
            </span>
            scanned this month
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Monthly Income
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {formatMoney(stats.income, currency)}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <ArrowUpRight className="h-3.5 w-3.5" />
            Active inflows this month
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Monthly Spending
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {formatMoney(stats.expense, currency)}
          </p>
          <p
            className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${
              stats.expenseDelta <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stats.expenseDelta <= 0 ? (
              <ArrowDownRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5" />
            )}
            {Math.abs(stats.expenseDelta).toFixed(1)}% vs last month
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Savings Rate
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {stats.savingsRate.toFixed(1)}%
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
              style={{ width: `${Math.max(0, Math.min(100, stats.savingsRate))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Vision OCR Banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-5 text-white shadow-lg shadow-indigo-600/15 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <ScanLine className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-bold">
              Snap or drop a receipt — let Vision log it
            </h3>
            <p className="mt-0.5 text-xs text-indigo-100">
              Extract merchant, date, total & category privately in your browser, or test with sample receipts.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25 active:scale-[0.98]"
          >
            <Camera className="h-4 w-4" />
            Identify Food
          </button>
          <button
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50 active:scale-[0.98]"
          >
            <ScanLine className="h-4 w-4" />
            Scan Receipt
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Cashflow Area Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cash Flow Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Income vs. expenses across the last 4 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Income
              </span>
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                Expenses
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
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
                    boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
                  }}
                  formatter={(value: number) => [
                    `${CURRENCY_META[currency].symbol}${value.toLocaleString()}`,
                    '',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Donut */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Spending by Category
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current month breakdown
            </p>
          </div>

          {categoryData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
              No expenses this month yet
            </div>
          ) : (
            <>
              <div className="relative h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2.5}
                      stroke="none"
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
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
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Total
                  </span>
                  <span className="tabular-nums text-base font-extrabold text-slate-900 dark:text-white">
                    {formatMoney(stats.expense, currency, { compact: true })}
                  </span>
                </div>
              </div>

              <div className="mt-2 space-y-2">
                {categoryData.slice(0, 4).map((item) => {
                  const pct = stats.expense > 0 ? (item.rawUSD / stats.expense) * 100 : 0;
                  return (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 truncate text-slate-600 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatMoney(item.rawUSD, currency)}{' '}
                        <span className="font-normal text-slate-400">({pct.toFixed(0)}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Watch */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recent Transactions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any entry to inspect or edit
              </p>
            </div>
            <button
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 transition hover:text-indigo-700 dark:text-indigo-400"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {recentTx.map((tx) => {
              const cat = getCategory(tx.categoryId);
              return (
                <button
                  key={tx.id}
                  onClick={() => onEditTransaction(tx)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cat.bgClass} ${cat.textClass}`}
                    >
                      <CategoryIcon name={cat.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {tx.title}
                        </p>
                        {tx.receiptScanned && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                            <ScanLine className="h-2.5 w-2.5" />
                            OCR
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {tx.merchant} • {formatDateShort(tx.date)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={`tabular-nums text-sm font-bold ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </p>
                    <p className="text-[11px] text-slate-400">{tx.paymentMethod}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Budget Watch */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Budget Watch
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Overall cap: {formatMoney(monthlyOverallBudget, currency)}
              </p>
            </div>
            <button
              onClick={() => onNavigate('budgets')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Manage
            </button>
          </div>

          <div className="mb-5 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-300">Monthly Cap Used</span>
              <span
                className={
                  overallBudgetPct > 95
                    ? 'text-rose-600 dark:text-rose-400'
                    : overallBudgetPct > 75
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }
              >
                {overallBudgetPct.toFixed(0)}%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full rounded-full transition-all ${
                  overallBudgetPct > 95
                    ? 'bg-rose-500'
                    : overallBudgetPct > 75
                      ? 'bg-amber-500'
                      : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.min(100, overallBudgetPct)}%` }}
              />
            </div>
            <p className="tabular-nums mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {formatMoney(stats.expense, currency)} spent of{' '}
              {formatMoney(monthlyOverallBudget, currency)}
            </p>
          </div>

          <div className="space-y-4">
            {budgetHighlights.map((b) => {
              const isOver = b.pct >= 100;
              const isWarn = b.pct >= 80 && b.pct < 100;
              return (
                <div key={b.categoryId}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: b.cat.color }}
                      />
                      {b.cat.name}
                      {isOver && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-900 dark:text-white">
                        {formatMoney(b.spent, currency)}
                      </strong>{' '}
                      / {formatMoney(b.monthlyLimit, currency)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : ''
                      }`}
                      style={{
                        width: `${Math.min(100, b.pct)}%`,
                        backgroundColor: !isOver && !isWarn ? b.cat.color : undefined,
                      }}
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
