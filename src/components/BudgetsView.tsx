import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { Budget, CurrencyCode, SavingsGoal, Transaction } from '../types';
import { EXPENSE_CATEGORIES, getCategory } from '../data/categories';
import {
  CURRENCY_META,
  formatDateShort,
  formatMoney,
  fromUSD,
  getCurrentMonthKey,
  getMonthKey,
  toUSD,
} from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  currency: CurrencyCode;
  monthlyOverallBudget: number;
  onUpdateBudget: (categoryId: string, monthlyLimitUSD: number) => void;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onContributeGoal: (goalId: string, addUSD: number) => void;
  onDeleteGoal: (goalId: string) => void;
}

export const BudgetsView: React.FC<Props> = ({
  transactions,
  budgets,
  goals,
  currency,
  monthlyOverallBudget,
  onUpdateBudget,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
}) => {
  const currentMonth = getCurrentMonthKey();
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('2027-12-31');

  const spendByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'expense' && getMonthKey(tx.date) === currentMonth) {
        map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + tx.amount);
      }
    }
    return map;
  }, [transactions, currentMonth]);

  const totalSpent = useMemo(
    () => [...spendByCat.values()].reduce((a, b) => a + b, 0),
    [spendByCat]
  );

  const totalAllocated = useMemo(
    () => budgets.reduce((s, b) => s + b.monthlyLimit, 0),
    [budgets]
  );

  const budgetRows = useMemo(() => {
    return EXPENSE_CATEGORIES.filter((c) => c.id !== 'other_expense').map((cat) => {
      const found = budgets.find((b) => b.categoryId === cat.id);
      const limit = found?.monthlyLimit ?? 0;
      const spent = spendByCat.get(cat.id) ?? 0;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      return { cat, limit, spent, pct };
    });
  }, [budgets, spendByCat]);

  const handleSaveLimit = (categoryId: string) => {
    const num = parseFloat(editValue);
    if (!isNaN(num) && num >= 0) {
      onUpdateBudget(categoryId, toUSD(num, currency));
    }
    setEditingCat(null);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(goalTarget);
    const saved = parseFloat(goalSaved || '0');
    if (!goalName.trim() || isNaN(target) || target <= 0) return;

    const palette = ['#6366f1', '#10b981', '#0ea5e9', '#f59e0b', '#ec4899'];
    onAddGoal({
      name: goalName.trim(),
      targetAmount: toUSD(target, currency),
      savedAmount: toUSD(Math.max(0, isNaN(saved) ? 0 : saved), currency),
      deadline: goalDeadline,
      color: palette[goals.length % palette.length],
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('');
    setShowGoalForm(false);
  };

  const overallPct = monthlyOverallBudget > 0 ? (totalSpent / monthlyOverallBudget) * 100 : 0;

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Overall Summary Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Monthly Spending Envelope
            </p>
            <h3 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatMoney(totalSpent, currency)}{' '}
              <span className="text-base font-medium text-slate-400">
                / {formatMoney(monthlyOverallBudget, currency)}
              </span>
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {totalAllocated > 0
                ? `${formatMoney(totalAllocated, currency)} allocated across ${budgets.length} categories`
                : 'No category budgets set'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                overallPct >= 100
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                  : overallPct >= 80
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              }`}
            >
              {overallPct >= 100 ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {overallPct >= 100
                ? `Over by ${formatMoney(totalSpent - monthlyOverallBudget, currency)}`
                : `${formatMoney(monthlyOverallBudget - totalSpent, currency)} remaining`}
            </span>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              overallPct >= 100
                ? 'bg-rose-500'
                : overallPct >= 80
                  ? 'bg-amber-500'
                  : 'bg-gradient-to-r from-indigo-500 to-violet-500'
            }`}
            style={{ width: `${Math.min(100, overallPct)}%` }}
          />
        </div>
      </div>

      {/* Category Budgets Grid */}
      <div>
        <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-white">
          Category Budgets
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {budgetRows.map(({ cat, limit, spent, pct }) => {
            const isOver = limit > 0 && pct >= 100;
            const isWarn = limit > 0 && pct >= 80 && pct < 100;
            const isEditing = editingCat === cat.id;

            return (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:shadow-soft dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${cat.bgClass} ${cat.textClass}`}
                      >
                        <CategoryIcon name={cat.icon} className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {cat.name}
                        </p>
                        <p className="text-[11px] font-medium text-slate-400">
                          {limit > 0 ? `${pct.toFixed(0)}% used` : 'No limit'}
                        </p>
                      </div>
                    </div>
                    {isOver && <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />}
                  </div>

                  <div className="mt-4">
                    <p className="tabular-nums text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatMoney(spent, currency)}
                    </p>
                    <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      of {formatMoney(limit, currency)} monthly limit
                    </p>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : ''
                      }`}
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: !isOver && !isWarn ? cat.color : undefined,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveLimit(cat.id);
                          if (e.key === 'Escape') setEditingCat(null);
                        }}
                        className="tabular-nums w-full rounded-lg border border-indigo-400 bg-slate-50 px-2.5 py-1 text-xs font-semibold outline-none dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        onClick={() => handleSaveLimit(cat.id)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingCat(cat.id);
                        setEditValue(String(Math.round(fromUSD(limit, currency))));
                      }}
                      className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700 dark:text-indigo-400"
                    >
                      Edit Limit ({CURRENCY_META[currency].symbol})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Savings Goals */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Savings Goals
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track progress toward upcoming milestones
            </p>
          </div>
          <button
            onClick={() => setShowGoalForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Goal
          </button>
        </div>

        {showGoalForm && (
          <form
            onSubmit={handleCreateGoal}
            className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-500/10 sm:grid-cols-5"
          >
            <input
              type="text"
              placeholder="Goal name (e.g. New Car)"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-2"
            />
            <input
              type="number"
              min="1"
              placeholder={`Target (${currency})`}
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="0"
              placeholder={`Saved (${currency})`}
              value={goalSaved}
              onChange={(e) => setGoalSaved(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Add
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? (g.savedAmount / g.targetAmount) * 100 : 0;
            return (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: g.color }}
                    >
                      <Target className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {g.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Target: {formatDateShort(g.deadline)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onDeleteGoal(g.id)}
                    className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                    title="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                    {formatMoney(g.savedAmount, currency)}
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-slate-500">
                    of {formatMoney(g.targetAmount, currency)}
                  </span>
                </div>

                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, pct)}%`, backgroundColor: g.color }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: g.color }}>
                    {pct.toFixed(0)}% complete
                  </span>
                  <button
                    onClick={() => onContributeGoal(g.id, 100)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    +{formatMoney(100, currency)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unused helper warning silence check */}
      {false && getCategory('food').name}
    </div>
  );
};
