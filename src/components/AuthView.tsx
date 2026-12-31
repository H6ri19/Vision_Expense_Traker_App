import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  api,
  autoDiscoverBackend,
  getApiBaseUrl,
  setApiBaseUrl,
  setStoredToken,
} from '../services/api';
import { AuthUser, CurrencyCode } from '../types';
import { CURRENCY_META } from '../utils/formatters';
import { isFingerprintSupported, loginWithFingerprint } from '../utils/webauthn';

interface Props {
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthView: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [loadSampleData, setLoadSampleData] = useState(true);
  const [loading, setLoading] = useState(false);
  const [bioLoading, setBioLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [bioSupported, setBioSupported] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());

  const checkBackend = async () => {
    setBackendStatus('checking');
    const found = await autoDiscoverBackend();
    if (found !== null) {
      setServerUrlInput(found);
      setBackendStatus('online');
      setShowServerConfig(false);
      setError('');
    } else {
      setBackendStatus('offline');
    }
  };

  useEffect(() => {
    void isFingerprintSupported().then(setBioSupported);
    void checkBackend();
  }, []);

  const handleSaveServerUrl = () => {
    setApiBaseUrl(serverUrlInput);
    setInfo(
      serverUrlInput.trim()
        ? `Server URL saved: ${serverUrlInput.trim().replace(/\/+$/, '')}`
        : 'Server URL cleared (using default /api proxy).'
    );
    void checkBackend();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email: email.trim(), password });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await api.forgotPassword(email.trim());
          setResetStep('verify');
          setInfo(
            res.devResetCode
              ? `${res.message} Your code: ${res.devResetCode}`
              : res.message
          );
        } else {
          const res = await api.resetPassword({
            email: email.trim(),
            code: resetCode.trim(),
            newPassword: password,
          });
          setMode('login');
          setResetStep('request');
          setResetCode('');
          setPassword('');
          setInfo(res.message);
        }
      } else {
        if (fullName.trim().length < 2) {
          throw new Error('Please enter your full name.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const res = await api.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          loadSampleData,
          currency,
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFingerprintSignIn = async () => {
    setError('');
    setInfo('');
    setBioLoading(true);
    try {
      const res = await loginWithFingerprint(email.trim() || undefined);
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fingerprint login failed.');
    } finally {
      setBioLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Left Hero Panel */}
      <div className="relative hidden w-[48%] flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-emerald-700 p-12 text-white lg:flex">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md">
            <Eye className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xl font-extrabold tracking-tight">Vision</p>
            <p className="-mt-1 text-[11px] font-semibold uppercase tracking-widest text-indigo-100">
              Expense Tracker
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Snap bills, detect food, and secure it with your fingerprint.
          </h1>
          <p className="text-sm leading-relaxed text-indigo-100">
            Powered by a Python FastAPI &amp; SQLite backend with cryptographic WebAuthn passkeys, automatic grocery/payment screenshot parsing, and live camera vegetable, fruit &amp; meat detection.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: Sparkles, text: 'Auto-enters item name, price & purchase date into table' },
              { icon: Fingerprint, text: 'Hardware-backed Fingerprint / Windows Hello / Touch ID login' },
              { icon: ShieldCheck, text: 'Private Python FastAPI + SQLite per-user database' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm font-medium text-white/95">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                  <Icon className="h-4 w-4" />
                </div>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs font-semibold text-indigo-100">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              backendStatus === 'online'
                ? 'bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]'
                : backendStatus === 'offline'
                  ? 'bg-rose-400'
                  : 'animate-pulse bg-amber-300'
            }`}
          />
          {backendStatus === 'online'
            ? 'Python FastAPI Backend Connected'
            : backendStatus === 'offline'
              ? 'Python Backend Offline (start uvicorn on port 8000)'
              : 'Connecting to Python backend...'}
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand */}
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Eye className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">
              Vision Expense Tracker
            </span>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-soft dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            {/* Mode Switch */}
            <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className={`rounded-lg py-2 text-sm font-bold transition ${
                  mode === 'login'
                    ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setInfo('');
                }}
                className={`rounded-lg py-2 text-sm font-bold transition ${
                  mode === 'register'
                    ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mb-5">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {mode === 'login'
                  ? 'Welcome back'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : 'Create your account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Sign in with email & password, Fingerprint, or Face ID.'
                  : mode === 'forgot'
                    ? 'Enter your account email to receive a 6-digit reset code.'
                    : 'Your expenses, scanned receipts, and food items are saved privately in SQLite.'}
              </p>
            </div>

            {/* Subtle Server Connection Pill (auto-connected; tap only if you want to override) */}
            <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-800/60">
              <span className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    backendStatus === 'online'
                      ? 'bg-emerald-500'
                      : backendStatus === 'checking'
                        ? 'animate-pulse bg-amber-400'
                        : 'bg-rose-500'
                  }`}
                />
                {backendStatus === 'online'
                  ? 'Connected automatically'
                  : backendStatus === 'checking'
                    ? 'Auto-connecting...'
                    : 'Server offline'}
              </span>
              <button
                type="button"
                onClick={() => setShowServerConfig((v) => !v)}
                className="font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                {showServerConfig ? 'Hide' : 'Server'}
              </button>
            </div>

            {showServerConfig && (
              <div className="mb-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <Server className="h-3.5 w-3.5 text-indigo-500" />
                  Custom Server URL
                </p>
                <p className="text-[11px] opacity-80">
                  Leave automatic for Wi-Fi/Emulator, or paste your cloud HTTPS URL (e.g. Render/Railway) to use on mobile data.
                </p>
                <div className="flex gap-2 pt-1">
                  <input
                    type="url"
                    placeholder="https://your-app.onrender.com"
                    value={serverUrlInput}
                    onChange={(e) => setServerUrlInput(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSaveServerUrl}
                    className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </div>
            )}

            {info && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {info}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      placeholder="Alex Morgan"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {!(mode === 'forgot' && resetStep === 'request') && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {mode === 'forgot' ? 'New Password' : 'Password'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setResetStep('request');
                          setError('');
                          setInfo('');
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-11 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'forgot' && resetStep === 'verify' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    6-Digit Reset Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              )}

              {mode === 'register' && (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Preferred Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                        <option key={code} value={code}>
                          {CURRENCY_META[code].symbol} — {CURRENCY_META[code].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={loadSampleData}
                      onChange={(e) => setLoadSampleData(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Include starter sample expenses, receipts &amp; budgets
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login'
                  ? 'Sign In to Dashboard'
                  : mode === 'forgot'
                    ? resetStep === 'request'
                      ? 'Send 6-Digit Reset Code'
                      : 'Reset Password'
                    : 'Create Account'}
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setResetStep('request');
                    setError('');
                    setInfo('');
                  }}
                  className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {/* Fingerprint Login Divider */}
            {mode === 'login' && (
              <>
                <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span>or biometric</span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={bioLoading}
                  onClick={() => void handleFingerprintSignIn()}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-indigo-200 bg-indigo-50/70 py-2.5 text-sm font-bold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 active:scale-[0.99] disabled:opacity-60 dark:border-indigo-800/70 dark:bg-indigo-500/10 dark:text-indigo-300"
                >
                  {bioLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Fingerprint className="h-5 w-5" />
                  )}
                  Sign In with Fingerprint / Face ID
                </button>
                <p className="mt-2 text-center text-[11px] text-slate-400">
                  {bioSupported
                    ? 'Supports Fingerprint, Face ID, Windows Hello & Touch ID via WebAuthn.'
                    : 'No biometric sensor detected on this device yet — enroll in Settings on a supported device.'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
