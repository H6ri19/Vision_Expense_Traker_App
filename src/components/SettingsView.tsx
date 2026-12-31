import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Fingerprint,
  Loader2,
  LogOut,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AppSettings,
  Budget,
  CurrencyCode,
  ReceiptItem,
  SavingsGoal,
  Transaction,
  WebAuthnCredentialInfo,
} from '../types';
import {
  CURRENCY_META,
  exportBackupJSON,
  exportTransactionsCSV,
  fromUSD,
  toUSD,
} from '../utils/formatters';
import { enrollFingerprint, isFingerprintSupported } from '../utils/webauthn';

interface Props {
  settings: AppSettings;
  userEmail: string;
  transactions: Transaction[];
  receiptItems: ReceiptItem[];
  budgets: Budget[];
  goals: SavingsGoal[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDemo: () => Promise<void>;
  onClearAll: () => Promise<void>;
  onLogout: () => void;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  userEmail,
  transactions,
  receiptItems,
  budgets,
  goals,
  onUpdateSettings,
  onResetDemo,
  onClearAll,
  onLogout,
}) => {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [budgetInput, setBudgetInput] = useState(
    String(Math.round(fromUSD(settings.monthlyOverallBudget, settings.currency)))
  );

  // Fingerprint / WebAuthn state
  const [bioSupported, setBioSupported] = useState<boolean | null>(null);
  const [credentials, setCredentials] = useState<WebAuthnCredentialInfo[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [deviceName, setDeviceName] = useState('My Fingerprint Device');

  const flash = (msg: string) => {
    setError('');
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3500);
  };

  const loadFingerprints = useCallback(async () => {
    try {
      const res = await api.listFingerprints();
      setCredentials(res.credentials);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    void isFingerprintSupported().then(setBioSupported);
    void loadFingerprints();
  }, [loadFingerprints]);

  const handleEnrollFingerprint = async () => {
    setError('');
    setEnrolling(true);
    try {
      await enrollFingerprint(deviceName.trim() || 'Fingerprint Passkey');
      await loadFingerprints();
      flash('Fingerprint login enabled! You can now sign in with your fingerprint.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enable fingerprint login.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleDeleteCredential = async (id: string) => {
    try {
      await api.deleteFingerprint(id);
      await loadFingerprints();
      flash('Fingerprint removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove fingerprint.');
    }
  };

  const handleBudgetSave = () => {
    const val = parseFloat(budgetInput);
    if (!isNaN(val) && val >= 0) {
      onUpdateSettings({ monthlyOverallBudget: toUSD(val, settings.currency) });
      flash('Monthly overall budget updated.');
    }
  };

  return (
    <div className="animate-fade-in-up mx-auto max-w-3xl space-y-5">
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Fingerprint / Biometric Login Security */}
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-white p-6 shadow-card dark:border-indigo-900/60 dark:from-indigo-500/10 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/25">
            <Fingerprint className="h-5 w-5" />
          </div>
          <div>
            <h3 className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              Fingerprint &amp; Face ID Security
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                WebAuthn
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Enroll Fingerprint, Face ID, Windows Hello, or Touch ID. Public key verification runs on the Python FastAPI backend.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['Fingerprint', 'Face ID', 'Windows Hello', 'Touch ID'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDeviceName(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    deviceName === preset
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Label (e.g. My Laptop Fingerprint)"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="button"
            disabled={enrolling}
            onClick={() => void handleEnrollFingerprint()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {enrolling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Fingerprint className="h-4 w-4" />
            )}
            Enable Fingerprint / Face ID
          </button>
        </div>

        {bioSupported === false && (
          <p className="mt-2.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            Note: No built-in biometric sensor was detected in this browser/device. Use Chrome or Edge on a device with Windows Hello, Touch ID, or fingerprint unlock.
          </p>
        )}

        {credentials.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Enrolled Fingerprints ({credentials.length})
            </p>
            {credentials.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div className="flex items-center gap-2.5">
                  <Fingerprint className="h-4 w-4 text-indigo-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {c.deviceName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Added {new Date(c.createdAt).toLocaleDateString()} • {c.signCount} sign-in{c.signCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => void handleDeleteCredential(c.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                  title="Remove fingerprint"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account & Preferences */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Account &amp; Preferences
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Signed in as <strong>{userEmail}</strong> • Synced to Python SQLite
            </p>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Display Name
            </label>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Display Currency
            </label>
            <select
              value={settings.currency}
              onChange={(e) => {
                const next = e.target.value as CurrencyCode;
                onUpdateSettings({ currency: next });
                setBudgetInput(
                  String(Math.round(fromUSD(settings.monthlyOverallBudget, next)))
                );
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].symbol} — {CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Overall Monthly Budget ({settings.currency})
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="50"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                onClick={handleBudgetSave}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
              >
                Save
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Appearance Theme
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                  settings.theme === 'light'
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light
              </button>
              <button
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                  settings.theme === 'dark'
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Data Backup & Export */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Data Backup &amp; Export
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Persisted in Python SQLite (<code>backend/vision_tracker.db</code>)
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={() => {
              exportTransactionsCSV(transactions, settings.currency);
              flash('CSV exported.');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Export Transactions CSV
          </button>

          <button
            onClick={() => {
              exportBackupJSON({ transactions, receiptItems, budgets, goals, settings });
              flash('JSON backup downloaded.');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Backup JSON
          </button>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-card dark:border-rose-900/50 dark:bg-slate-900">
        <h3 className="text-base font-bold text-rose-600 dark:text-rose-400">
          Reset &amp; Storage
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Restore sample demo data in SQLite or clear all transactions &amp; itemized rows
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={() => {
              void onResetDemo().then(() => flash('Demo dataset restored in SQLite.'));
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            Restore Demo Data
          </button>
          <button
            onClick={() => {
              if (window.confirm('Clear all transactions and itemized rows from SQLite?')) {
                void onClearAll().then(() => flash('All transactions and items cleared.'));
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700"
          >
            <Trash2 className="h-4 w-4" />
            Clear All Data
          </button>
        </div>
      </div>
    </div>
  );
};
