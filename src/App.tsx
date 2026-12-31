import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ChefHat,
  Eye,
  FileSpreadsheet,
  Info,
  LayoutDashboard,
  ListOrdered,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plus,
  ScanLine,
  Settings,
  Sun,
  Target,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AuthUser,
  Budget,
  CurrencyCode,
  DetectedFoodItem,
  ReceiptItem,
  SavingsGoal,
  Transaction,
  ViewMode,
} from './types';
import { api, autoDiscoverBackend, getStoredToken, setStoredToken } from './services/api';
import { CURRENCY_META, getTodayISO } from './utils/formatters';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { GroceryItemsTableView } from './components/GroceryItemsTableView';
import { ProduceScannerView } from './components/ProduceScannerView';
import { RecipesView } from './components/RecipesView';
import { BudgetsView } from './components/BudgetsView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { AboutView } from './components/AboutView';
import { TransactionModal } from './components/TransactionModal';
import { ReceiptScannerModal } from './components/ReceiptScannerModal';

const NAV_ITEMS: {
  id: ViewMode;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    subtitle: 'Overview of your cash flow, budgets, and recent activity',
    icon: LayoutDashboard,
  },
  {
    id: 'items',
    label: 'Items Table',
    subtitle: 'Auto-entered items, prices & dates from bills, screenshots & camera',
    icon: FileSpreadsheet,
  },
  {
    id: 'scanner',
    label: 'Food Vision AI',
    subtitle: 'Identify vegetables, fruits, meat & seafood through your camera',
    icon: Camera,
  },
  {
    id: 'recipes',
    label: 'Chef & Recipes',
    subtitle: 'Dish suggestions & step-by-step recipes from your purchased items',
    icon: ChefHat,
  },
  {
    id: 'transactions',
    label: 'Transactions',
    subtitle: 'Search, filter, edit, and export every income and expense',
    icon: ListOrdered,
  },
  {
    id: 'budgets',
    label: 'Budgets & Goals',
    subtitle: 'Track monthly category limits and savings milestones',
    icon: Target,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    subtitle: 'Deep insights, trends, payment habits, and top merchants',
    icon: BarChart3,
  },
  {
    id: 'settings',
    label: 'Settings & Security',
    subtitle: 'Fingerprint login, currency, theme, and SQLite backup',
    icon: Settings,
  },
  {
    id: 'about',
    label: 'About',
    subtitle: 'Contact details & links',
    icon: Info,
  },
];

export function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [receiptItems, setReceiptItems] = useState<ReceiptItem[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);

  const [view, setView] = useState<ViewMode>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const settings: AppSettings = user
    ? {
        currency: user.currency,
        theme: user.theme,
        userName: user.fullName,
        monthlyOverallBudget: user.monthlyOverallBudget,
      }
    : {
        currency: 'USD',
        theme: 'light',
        userName: '',
        monthlyOverallBudget: 3800,
      };

  const isDark = settings.theme === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const loadAllData = useCallback(async () => {
    const [txRes, itemsRes, bRes, gRes] = await Promise.all([
      api.listTransactions(),
      api.listReceiptItems(),
      api.listBudgets(),
      api.listGoals(),
    ]);
    setTransactions(txRes.transactions);
    setReceiptItems(itemsRes.items);
    setBudgets(bRes.budgets);
    setGoals(gRes.goals);
  }, []);

  // Restore session from stored JWT on page load (auto-discover Python backend on mobile first)
  useEffect(() => {
    const token = getStoredToken();
    void (async () => {
      await autoDiscoverBackend();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await api.me();
        setUser(res.user);
        await loadAllData();
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    })();
  }, [loadAllData]);

  const handleAuthenticated = async (authedUser: AuthUser) => {
    setUser(authedUser);
    await loadAllData();
    showToast(`Welcome, ${authedUser.fullName}!`);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setTransactions([]);
    setReceiptItems([]);
    setBudgets([]);
    setGoals([]);
    setView('dashboard');
  };

  const handleSaveTransaction = async (
    data: Omit<Transaction, 'id'>,
    existingId?: string
  ) => {
    try {
      if (existingId) {
        const res = await api.updateTransaction(existingId, data);
        setTransactions((prev) =>
          prev.map((tx) => (tx.id === existingId ? res.transaction : tx))
        );
        showToast('Transaction updated.');
      } else {
        const res = await api.createTransaction(data);
        setTransactions((prev) => [res.transaction, ...prev]);
        showToast(`Added ${data.type} "${data.title}".`);
      }
      setEditingTx(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save transaction.');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      await api.deleteTransaction(id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      showToast('Transaction deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete transaction.');
    }
  };

  const handleLogBasketToBackend = async (items: DetectedFoodItem[]) => {
    const today = getTodayISO();
    const res = await api.addReceiptItemsBatch({
      items: items.map((i) => ({
        itemName: i.label,
        price: i.estimatedPriceUSD * i.quantity,
        quantity: i.quantity,
        purchaseDate: today,
        foodGroup: i.group,
        source: 'camera_scan',
        merchant: 'Vision Grocery Scan',
      })),
      createParentTransaction: true,
      transactionTitle:
        items.length === 1
          ? `${items[0].label} (${items[0].group})`
          : `Fresh Groceries (${items.length} items)`,
      merchant: 'Vision Grocery Scan',
      paymentMethod: 'Card',
    });
    await loadAllData();
    showToast(
      `Saved ${res.items.length} detected item${res.items.length === 1 ? '' : 's'} to Items Table & Expenses!`
    );
    setView('items');
  };

  const handleUpdateBudget = async (categoryId: string, monthlyLimitUSD: number) => {
    try {
      const updated = await api.updateBudget(categoryId, monthlyLimitUSD);
      setBudgets((prev) => {
        const exists = prev.some((b) => b.categoryId === categoryId);
        if (exists) {
          return prev.map((b) => (b.categoryId === categoryId ? updated : b));
        }
        return [...prev, updated];
      });
      showToast('Category budget saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update budget.');
    }
  };

  const handleAddGoal = async (goal: Omit<SavingsGoal, 'id'>) => {
    try {
      const res = await api.createGoal(goal);
      setGoals((prev) => [...prev, res.goal]);
      showToast(`Savings goal "${goal.name}" created.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create goal.');
    }
  };

  const handleContributeGoal = async (goalId: string, addUSD: number) => {
    try {
      const res = await api.contributeGoal(goalId, addUSD);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? res.goal : g)));
      showToast('Contribution added to goal!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update goal.');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await api.deleteGoal(goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      showToast('Goal removed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete goal.');
    }
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    if (!user) return;
    // Optimistic UI update
    setUser((prev) =>
      prev
        ? {
            ...prev,
            fullName: patch.userName ?? prev.fullName,
            currency: patch.currency ?? prev.currency,
            theme: patch.theme ?? prev.theme,
            monthlyOverallBudget:
              patch.monthlyOverallBudget ?? prev.monthlyOverallBudget,
          }
        : prev
    );
    void api
      .updateSettings({
        fullName: patch.userName,
        currency: patch.currency,
        theme: patch.theme,
        monthlyOverallBudget: patch.monthlyOverallBudget,
      })
      .catch(() => undefined);
  };

  const handleResetDemo = async () => {
    await api.resetDemo();
    await loadAllData();
  };

  const handleClearAll = async () => {
    await api.clearTransactions();
    await loadAllData();
  };

  // Loading session check
  if (authChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
          Tracker Expense
        </p>
      </div>
    );
  }

  // Not signed in -> show Login / Register / Fingerprint page
  if (!user) {
    return <AuthView onAuthenticated={(u) => void handleAuthenticated(u)} />;
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === view) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3 px-2 pt-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Vision
            </p>
            <p className="-mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Expense Tracker
            </p>
          </div>
        </div>

        {/* Quick Scan button */}
        <button
          onClick={() => {
            setScannerOpen(true);
            setMobileMenuOpen(false);
          }}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:from-indigo-700 hover:to-violet-700 active:scale-[0.98]"
        >
          <ScanLine className="h-4 w-4" />
          Scan Bill / Receipt
        </button>

        {/* Nav links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'items' && receiptItems.length > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    {receiptItems.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Card */}
      <div className="space-y-2">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-extrabold text-white">
                {user.fullName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {user.fullName}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-700"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 bg-white shadow-2xl dark:bg-slate-900">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                {activeNav.label}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
                {activeNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Currency selector */}
            <select
              value={settings.currency}
              onChange={(e) =>
                handleUpdateSettings({ currency: e.target.value as CurrencyCode })
              }
              aria-label="Select currency"
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-700 outline-none transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].symbol} {code}
                </option>
              ))}
            </select>

            {/* Theme toggle */}
            <button
              onClick={() => handleUpdateSettings({ theme: isDark ? 'light' : 'dark' })}
              className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Toggle dark mode"
              title="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Add button */}
            <button
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.98] sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Transaction</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {view === 'dashboard' && (
            <DashboardView
              transactions={transactions}
              budgets={budgets}
              currency={settings.currency}
              monthlyOverallBudget={settings.monthlyOverallBudget}
              isDark={isDark}
              onNavigate={setView}
              onOpenScanner={() => setScannerOpen(true)}
              onEditTransaction={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
            />
          )}

          {view === 'items' && (
            <GroceryItemsTableView
              items={receiptItems}
              currency={settings.currency}
              onRefresh={loadAllData}
              onNotify={showToast}
            />
          )}

          {view === 'scanner' && (
            <ProduceScannerView
              currency={settings.currency}
              onLogBasketToBackend={handleLogBasketToBackend}
            />
          )}

          {view === 'recipes' && (
            <RecipesView items={receiptItems} onNavigate={setView} />
          )}

          {view === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              currency={settings.currency}
              onAdd={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              onEdit={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDelete={(id) => void handleDeleteTransaction(id)}
              onScan={() => setScannerOpen(true)}
            />
          )}

          {view === 'budgets' && (
            <BudgetsView
              transactions={transactions}
              budgets={budgets}
              goals={goals}
              currency={settings.currency}
              monthlyOverallBudget={settings.monthlyOverallBudget}
              onUpdateBudget={(cat, limit) => void handleUpdateBudget(cat, limit)}
              onAddGoal={(goal) => void handleAddGoal(goal)}
              onContributeGoal={(id, amt) => void handleContributeGoal(id, amt)}
              onDeleteGoal={(id) => void handleDeleteGoal(id)}
            />
          )}

          {view === 'analytics' && (
            <AnalyticsView
              transactions={transactions}
              currency={settings.currency}
              isDark={isDark}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              settings={settings}
              userEmail={user.email}
              transactions={transactions}
              receiptItems={receiptItems}
              budgets={budgets}
              goals={goals}
              onUpdateSettings={handleUpdateSettings}
              onResetDemo={handleResetDemo}
              onClearAll={handleClearAll}
              onLogout={handleLogout}
            />
          )}

          {view === 'about' && <AboutView />}
        </main>
      </div>

      {/* Mobile-Only Fixed Bottom Navigation Footer */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-lg dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              view === 'dashboard'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setView('items')}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              view === 'items'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            <FileSpreadsheet className="h-5 w-5" />
            <span>Items</span>
            {receiptItems.length > 0 && (
              <span className="absolute right-2.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-extrabold text-white">
                {receiptItems.length > 99 ? '99+' : receiptItems.length}
              </span>
            )}
          </button>

          {/* Elevated center Scan button */}
          <button
            type="button"
            onClick={() => setView('scanner')}
            className="flex flex-col items-center justify-center gap-0.5 pb-1 text-[10px] font-bold"
          >
            <span
              className={`-mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/35 ring-4 ring-white transition active:scale-95 dark:ring-slate-900 ${
                view === 'scanner' ? 'scale-105 from-emerald-500 to-teal-600' : ''
              }`}
            >
              <Camera className="h-5 w-5" />
            </span>
            <span
              className={
                view === 'scanner'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }
            >
              Scan
            </span>
          </button>

          <button
            type="button"
            onClick={() => setView('recipes')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              view === 'recipes'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            <ChefHat className="h-5 w-5" />
            <span>Chef</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              ['transactions', 'budgets', 'analytics', 'settings', 'about'].includes(view)
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={(tx, existingId) => void handleSaveTransaction(tx, existingId)}
        currency={settings.currency}
        editingTx={editingTx}
      />

      <ReceiptScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        currency={settings.currency}
        onAutoSaved={async (msg) => {
          await loadAllData();
          showToast(msg);
          setView('items');
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="animate-fade-in-up fixed bottom-24 right-4 z-[60] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-xl dark:bg-white dark:text-slate-900 lg:bottom-5 lg:right-5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
