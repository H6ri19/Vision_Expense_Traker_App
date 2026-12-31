import {
  AppSettings,
  AuthUser,
  Budget,
  ReceiptItem,
  SavingsGoal,
  Transaction,
  WebAuthnCredentialInfo,
} from '../types';

const TOKEN_KEY = 'vision_tracker_jwt_v2';
const API_BASE_KEY = 'vision_api_base_url_v1';

// Optional permanent cloud URL injected at build time via VITE_API_BASE_URL (e.g. https://your-api.onrender.com)
const BUILD_DEFAULT_API_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

// Candidate URLs tried automatically on mobile APK when no custom URL is saved
const AUTO_DISCOVER_CANDIDATES = [
  ...(BUILD_DEFAULT_API_URL ? [BUILD_DEFAULT_API_URL] : []),
  'http://10.138.18.244:8000',
  'http://192.168.10.12:8000',
  'http://10.0.2.2:8000',
];

export function isNativeMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return (
    proto === 'capacitor:' ||
    (host === 'localhost' && window.location.port === '')
  );
}

export function getApiBaseUrl(): string {
  try {
    const saved = (window.localStorage.getItem(API_BASE_KEY) ?? '').trim().replace(/\/+$/, '');
    if (saved) return saved;
  } catch {
    // ignore
  }
  return BUILD_DEFAULT_API_URL;
}

export function setApiBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) window.localStorage.setItem(API_BASE_KEY, cleaned);
    else window.localStorage.removeItem(API_BASE_KEY);
  } catch {
    // ignore
  }
}

export async function autoDiscoverBackend(): Promise<string | null> {
  // On web dev server (Vite proxy on :5173), relative /api already works
  if (!isNativeMobile()) {
    try {
      const r = await fetch('/api/health');
      if (r.ok) return '';
    } catch {
      return null;
    }
  }

  const saved = getApiBaseUrl();
  const list = saved
    ? [saved, ...AUTO_DISCOVER_CANDIDATES.filter((u) => u !== saved)]
    : AUTO_DISCOVER_CANDIDATES;

  for (const base of list) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 1600);
    try {
      const res = await fetch(`${base}/api/health`, { signal: ctrl.signal });
      window.clearTimeout(timer);
      if (res.ok && (res.headers.get('content-type') ?? '').includes('application/json')) {
        setApiBaseUrl(base);
        return base;
      }
    } catch {
      window.clearTimeout(timer);
    }
  }
  return null;
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const base = getApiBaseUrl();
  const url = base ? `${base}${path}` : path;

  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get('content-type') ?? '';
  let data: unknown = null;

  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    // On Android APK without a configured backend URL, Capacitor returns index.html (200 OK)
    if (res.ok) {
      throw new Error(
        'Cannot reach the Python backend API. Tap "Server URL" below and enter your PC IP (e.g. http://192.168.1.5:8000) or http://10.0.2.2:8000 for Emulator.'
      );
    }
  }

  if (!res.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    throw new Error(detail);
  }

  if (data === null) {
    throw new Error(
      'Received an empty response from the backend. Check your Server URL and make sure FastAPI is running.'
    );
  }

  return data as T;
}

export const api = {
  health: () =>
    request<{ status: string; backend: string; webauthnAvailable: boolean }>('/api/health'),

  // Auth
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    loadSampleData: boolean;
    currency: string;
  }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser; hasFingerprint: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forgotPassword: (email: string) =>
    request<{ sent: boolean; message: string; devResetCode?: string }>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    ),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<{ reset: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: AuthUser; fingerprintCount: number }>('/api/auth/me'),

  updateSettings: (patch: Partial<Pick<AppSettings, 'currency' | 'theme' | 'monthlyOverallBudget'>> & { fullName?: string }) =>
    request<{ user: AuthUser }>('/api/auth/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // WebAuthn Fingerprint / Passkey
  listFingerprints: () =>
    request<{ available: boolean; credentials: WebAuthnCredentialInfo[] }>(
      '/api/auth/webauthn/credentials'
    ),

  deleteFingerprint: (id: string) =>
    request<{ deleted: boolean }>(`/api/auth/webauthn/credentials/${id}`, {
      method: 'DELETE',
    }),

  webauthnRegisterOptions: () =>
    request<{ options: Record<string, unknown> }>('/api/auth/webauthn/register/options', {
      method: 'POST',
    }),

  webauthnRegisterVerify: (credential: Record<string, unknown>, deviceName: string) =>
    request<{ verified: boolean; credential: { id: string; credentialId: string; deviceName: string } }>(
      '/api/auth/webauthn/register/verify',
      {
        method: 'POST',
        body: JSON.stringify({ credential, deviceName }),
      }
    ),

  webauthnLoginOptions: (email?: string) =>
    request<{ challengeId: string; options: Record<string, unknown> }>(
      '/api/auth/webauthn/login/options',
      {
        method: 'POST',
        body: JSON.stringify({ email: email || undefined }),
      }
    ),

  webauthnLoginVerify: (challengeId: string, credential: Record<string, unknown>) =>
    request<{ token: string; user: AuthUser }>('/api/auth/webauthn/login/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, credential }),
    }),

  // Transactions
  listTransactions: () => request<{ transactions: Transaction[] }>('/api/transactions'),

  createTransaction: (tx: Omit<Transaction, 'id'>) =>
    request<{ transaction: Transaction }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(tx),
    }),

  updateTransaction: (id: string, tx: Omit<Transaction, 'id'>) =>
    request<{ transaction: Transaction }>(`/api/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(tx),
    }),

  deleteTransaction: (id: string) =>
    request<{ deleted: boolean }>(`/api/transactions/${id}`, { method: 'DELETE' }),

  clearTransactions: () =>
    request<{ cleared: boolean }>('/api/transactions', { method: 'DELETE' }),

  // Receipt / Grocery Items Table
  listReceiptItems: (params?: { search?: string; foodGroup?: string; source?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.foodGroup && params.foodGroup !== 'all') qs.set('foodGroup', params.foodGroup);
    if (params?.source && params.source !== 'all') qs.set('source', params.source);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ items: ReceiptItem[] }>(`/api/receipt-items${suffix}`);
  },

  addReceiptItemsBatch: (payload: {
    items: Array<{
      itemName: string;
      price: number;
      quantity: number;
      purchaseDate: string;
      foodGroup?: string;
      source: string;
      merchant?: string;
    }>;
    createParentTransaction: boolean;
    transactionTitle?: string;
    merchant?: string;
    paymentMethod?: string;
  }) =>
    request<{ items: ReceiptItem[]; transaction: Transaction | null }>(
      '/api/receipt-items/batch',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateReceiptItem: (
    id: string,
    patch: Partial<Pick<ReceiptItem, 'itemName' | 'price' | 'quantity' | 'purchaseDate' | 'foodGroup' | 'merchant'>>
  ) =>
    request<{ item: ReceiptItem }>(`/api/receipt-items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteReceiptItem: (id: string) =>
    request<{ deleted: boolean }>(`/api/receipt-items/${id}`, { method: 'DELETE' }),

  // Auto Parse & Save OCR text to Python SQLite
  parseAndSaveOCR: (payload: {
    rawText: string;
    currencyRate: number;
    autoSave: boolean;
    merchantOverride?: string;
    dateOverride?: string;
    categoryOverride?: string;
    paymentMethodOverride?: string;
  }) =>
    request<{
      parsed: {
        documentType: string;
        merchant: string;
        purchaseDate: string;
        paymentMethod: string;
        categoryId: string;
        totalLocal: number;
        totalUSD: number;
        confidence: number;
        items: Array<{
          itemName: string;
          price: number;
          priceUSD: number;
          quantity: number;
          purchaseDate: string;
          foodGroup: string;
        }>;
        rawText: string;
      };
      transaction: Transaction | null;
      savedItems: ReceiptItem[];
    }>('/api/ocr/parse-and-save', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadImageOCR: (file: File, currencyRate: number) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('currencyRate', String(currencyRate));
    return request<{
      serverOcrUsed: boolean;
      fileType?: 'pdf' | 'image';
      parsed: { rawText?: string } | null;
      note: string | null;
    }>('/api/ocr/upload', {
      method: 'POST',
      body: fd,
    });
  },

  identifyFoodVision: (file: File, geminiKey?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    const headers: Record<string, string> = {};
    if (geminiKey?.trim()) {
      headers['x-gemini-key'] = geminiKey.trim();
    }
    return request<{
      configured: boolean;
      item: {
        name: string;
        rawLabel: string;
        group: 'Vegetable' | 'Fruit' | 'Meat & Seafood' | 'Bakery & Pantry' | 'Unknown';
        confidence: number;
        estimatedPriceUSD: number;
        unit: string;
        tip: string;
        emoji: string;
        matchedCatalog: boolean;
      } | null;
      message: string | null;
    }>('/api/vision/identify', {
      method: 'POST',
      body: fd,
      headers,
    });
  },

  // Budgets & Goals
  listBudgets: () => request<{ budgets: Budget[] }>('/api/budgets'),

  updateBudget: (categoryId: string, monthlyLimit: number) =>
    request<Budget>(`/api/budgets/${categoryId}`, {
      method: 'PUT',
      body: JSON.stringify({ monthlyLimit }),
    }),

  listGoals: () => request<{ goals: SavingsGoal[] }>('/api/goals'),

  createGoal: (goal: Omit<SavingsGoal, 'id'>) =>
    request<{ goal: SavingsGoal }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(goal),
    }),

  contributeGoal: (goalId: string, amount: number) =>
    request<{ goal: SavingsGoal }>(`/api/goals/${goalId}/contribute`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),

  deleteGoal: (goalId: string) =>
    request<{ deleted: boolean }>(`/api/goals/${goalId}`, { method: 'DELETE' }),

  // Data
  resetDemo: () => request<{ reset: boolean }>('/api/data/reset-demo', { method: 'POST' }),

  exportAll: () =>
    request<{
      user: AuthUser;
      transactions: Transaction[];
      receiptItems: ReceiptItem[];
      budgets: Budget[];
      goals: SavingsGoal[];
    }>('/api/data/export'),
};
