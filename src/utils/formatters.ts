import { CurrencyCode, Transaction } from '../types';
import { getCategory } from '../data/categories';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; label: string; locale: string; rateFromUSD: number }
> = {
  USD: { symbol: '$', label: 'US Dollar (USD)', locale: 'en-US', rateFromUSD: 1 },
  INR: { symbol: '₹', label: 'Indian Rupee (INR)', locale: 'en-IN', rateFromUSD: 84.5 },
  EUR: { symbol: '€', label: 'Euro (EUR)', locale: 'de-DE', rateFromUSD: 0.92 },
  GBP: { symbol: '£', label: 'British Pound (GBP)', locale: 'en-GB', rateFromUSD: 0.79 },
};

export function fromUSD(amountUSD: number, currency: CurrencyCode): number {
  return amountUSD * CURRENCY_META[currency].rateFromUSD;
}

export function toUSD(amountInCurrency: number, currency: CurrencyCode): number {
  return amountInCurrency / CURRENCY_META[currency].rateFromUSD;
}

export function formatMoney(
  amountUSD: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; signed?: boolean }
): string {
  const meta = CURRENCY_META[currency];
  const converted = amountUSD * meta.rateFromUSD;
  const absVal = Math.abs(converted);

  const formatted = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    notation: options?.compact ? 'compact' : 'standard',
    maximumFractionDigits: options?.compact ? 1 : currency === 'INR' ? 0 : 2,
    minimumFractionDigits: options?.compact ? 0 : currency === 'INR' ? 0 : 2,
  }).format(absVal);

  if (options?.signed) {
    return converted < 0 ? `-${formatted}` : `+${formatted}`;
  }
  return converted < 0 ? `-${formatted}` : formatted;
}

export function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportTransactionsCSV(transactions: Transaction[], currency: CurrencyCode): void {
  const headers = [
    'Date',
    'Title',
    'Merchant',
    'Type',
    'Category',
    `Amount (${currency})`,
    'Payment Method',
    'Receipt Scanned',
    'Recurring',
    'Notes',
  ];

  const rows = transactions.map((tx) => {
    const cat = getCategory(tx.categoryId);
    const val = fromUSD(tx.amount, currency).toFixed(2);
    return [
      tx.date,
      tx.title,
      tx.merchant,
      tx.type,
      cat.name,
      tx.type === 'expense' ? `-${val}` : val,
      tx.paymentMethod,
      tx.receiptScanned ? 'Yes' : 'No',
      tx.recurring ? 'Yes' : 'No',
      tx.notes ?? '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vision-expenses-${getTodayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vision-expense-backup-${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
