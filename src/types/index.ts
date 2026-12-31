export type TransactionType = 'expense' | 'income';

export type PaymentMethod =
  | 'Card'
  | 'UPI'
  | 'Bank Transfer'
  | 'Cash'
  | 'Digital Wallet';

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type ViewMode =
  | 'dashboard'
  | 'transactions'
  | 'items'
  | 'scanner'
  | 'recipes'
  | 'budgets'
  | 'analytics'
  | 'settings'
  | 'about';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  currency: CurrencyCode;
  theme: 'light' | 'dark';
  monthlyOverallBudget: number;
  createdAt: string;
}

export interface WebAuthnCredentialInfo {
  id: string;
  credentialId: string;
  deviceName: string;
  signCount: number;
  createdAt: string;
}

export interface ReceiptItem {
  id: string;
  transactionId?: string | null;
  itemName: string;
  price: number; // USD base
  quantity: number;
  purchaseDate: string; // YYYY-MM-DD
  foodGroup: string;
  source: string; // grocery_bill | payment_screenshot | receipt | camera_scan | manual
  merchant: string;
  createdAt?: string;
}

export type FoodGroup =
  | 'Vegetable'
  | 'Fruit'
  | 'Meat & Seafood'
  | 'Bakery & Pantry'
  | 'Unknown';

export interface DetectedFoodItem {
  id: string;
  label: string;
  rawLabel: string;
  group: FoodGroup;
  confidence: number; // 0..100
  estimatedPriceUSD: number;
  unit: string;
  tip: string;
  emoji: string;
  color: string;
  quantity: number;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  bgClass: string;
  textClass: string;
  icon: string;
  keywords: string[];
}

export interface Transaction {
  id: string;
  title: string;
  merchant: string;
  amount: number; // Always stored in USD base internally for seamless currency switching
  type: TransactionType;
  categoryId: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptScanned?: boolean;
  receiptPreview?: string; // Optional data URL thumbnail (kept small)
  recurring?: boolean;
}

export interface Budget {
  categoryId: string;
  monthlyLimit: number; // Stored in USD base
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number; // USD base
  savedAmount: number; // USD base
  deadline: string; // YYYY-MM-DD
  color: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  theme: 'light' | 'dark';
  userName: string;
  monthlyOverallBudget: number; // USD base
}

export interface ParsedReceipt {
  rawText: string;
  merchant: string;
  amount: number | null;
  date: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  confidence: number; // 0..100
  detectedLines: string[];
}
