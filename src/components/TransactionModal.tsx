import React, { useEffect, useState } from 'react';
import { X, ScanLine, RefreshCw } from 'lucide-react';
import {
  CurrencyCode,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories';
import { CURRENCY_META, fromUSD, getTodayISO, toUSD } from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Card',
  'UPI',
  'Bank Transfer',
  'Digital Wallet',
  'Cash',
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id'>, existingId?: string) => void;
  currency: CurrencyCode;
  editingTx?: Transaction | null;
  prefill?: Partial<Omit<Transaction, 'id'>> | null;
}

export const TransactionModal: React.FC<Props> = ({
  open,
  onClose,
  onSave,
  currency,
  editingTx,
  prefill,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('food');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [receiptScanned, setReceiptScanned] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setTitle(editingTx.title);
      setMerchant(editingTx.merchant);
      setAmountInput(fromUSD(editingTx.amount, currency).toFixed(2));
      setCategoryId(editingTx.categoryId);
      setDate(editingTx.date);
      setPaymentMethod(editingTx.paymentMethod);
      setNotes(editingTx.notes ?? '');
      setRecurring(Boolean(editingTx.recurring));
      setReceiptScanned(Boolean(editingTx.receiptScanned));
      setReceiptPreview(editingTx.receiptPreview);
    } else if (prefill) {
      const nextType = prefill.type ?? 'expense';
      setType(nextType);
      setTitle(prefill.title ?? prefill.merchant ?? '');
      setMerchant(prefill.merchant ?? '');
      setAmountInput(
        prefill.amount !== undefined
          ? fromUSD(prefill.amount, currency).toFixed(2)
          : ''
      );
      setCategoryId(
        prefill.categoryId ?? (nextType === 'expense' ? 'food' : 'salary')
      );
      setDate(prefill.date ?? getTodayISO());
      setPaymentMethod(prefill.paymentMethod ?? 'Card');
      setNotes(prefill.notes ?? '');
      setRecurring(Boolean(prefill.recurring));
      setReceiptScanned(Boolean(prefill.receiptScanned));
      setReceiptPreview(prefill.receiptPreview);
    } else {
      setType('expense');
      setTitle('');
      setMerchant('');
      setAmountInput('');
      setCategoryId('food');
      setDate(getTodayISO());
      setPaymentMethod('Card');
      setNotes('');
      setRecurring(false);
      setReceiptScanned(false);
      setReceiptPreview(undefined);
    }
  }, [open, editingTx, prefill, currency]);

  if (!open) return null;

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    const list = next === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.some((c) => c.id === categoryId)) {
      setCategoryId(list[0].id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amountInput);
    if (!title.trim()) {
      setError('Please enter a short description or title.');
      return;
    }
    if (isNaN(numeric) || numeric <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    onSave(
      {
        title: title.trim(),
        merchant: merchant.trim() || title.trim(),
        amount: toUSD(numeric, currency),
        type,
        categoryId,
        date,
        paymentMethod,
        notes: notes.trim() || undefined,
        recurring,
        receiptScanned,
        receiptPreview,
      },
      editingTx?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
      <div
        className="animate-fade-in-up w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingTx ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            {receiptScanned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <ScanLine className="h-3 w-3" />
                OCR
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-4 overflow-y-auto px-6 py-5">
          {/* Expense / Income toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                type === 'expense'
                  ? 'bg-white text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-400'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                type === 'income'
                  ? 'bg-white text-emerald-600 shadow-sm dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Income
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Amount + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Amount ({currency})
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                  {CURRENCY_META[currency].symbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-8 pr-3 text-sm font-bold text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
                required
              />
            </div>
          </div>

          {/* Title + Merchant */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Title / Description
              </label>
              <input
                type="text"
                placeholder={type === 'expense' ? 'e.g. Weekly Groceries' : 'e.g. Client Invoice'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Merchant / Source
              </label>
              <input
                type="text"
                placeholder="e.g. Whole Foods Market"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
              />
            </div>
          </div>

          {/* Category grid */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((cat) => {
                const active = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${cat.bgClass} ${cat.textClass}`}>
                      <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">{cat.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment method + recurring */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <RefreshCw className="h-3.5 w-3.5 text-indigo-500" />
                  Recurring Monthly
                </span>
                <input
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Add any extra details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.98]"
            >
              {editingTx ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
