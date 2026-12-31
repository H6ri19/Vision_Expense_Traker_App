import { Category } from '../types';

export const CATEGORIES: Category[] = [
  // Expense categories
  {
    id: 'food',
    name: 'Food & Dining',
    type: 'expense',
    color: '#f97316',
    bgClass: 'bg-orange-50 dark:bg-orange-500/15',
    textClass: 'text-orange-600 dark:text-orange-400',
    icon: 'Utensils',
    keywords: [
      'coffee', 'starbucks', 'cafe', 'restaurant', 'bistro', 'pizza', 'burger',
      'sushi', 'dining', 'lunch', 'dinner', 'breakfast', 'bakery', 'doordash',
      'ubereats', 'zomato', 'swiggy', 'mcdonald', 'chipotle', 'panera', 'diner',
      'grocery', 'whole foods', 'trader joe', 'market', 'supermarket', 'walmart',
      'aldi', 'costco', 'fresh', 'kitchen', 'bar', 'grill',
    ],
  },
  {
    id: 'transport',
    name: 'Transport',
    type: 'expense',
    color: '#0ea5e9',
    bgClass: 'bg-sky-50 dark:bg-sky-500/15',
    textClass: 'text-sky-600 dark:text-sky-400',
    icon: 'Car',
    keywords: [
      'uber', 'lyft', 'ola', 'taxi', 'cab', 'fuel', 'gas', 'shell', 'chevron',
      'exxon', 'petrol', 'diesel', 'parking', 'toll', 'metro', 'subway', 'train',
      'transit', 'airline', 'flight', 'delta', 'indigo', 'bus', 'auto', 'bp',
    ],
  },
  {
    id: 'shopping',
    name: 'Shopping',
    type: 'expense',
    color: '#ec4899',
    bgClass: 'bg-pink-50 dark:bg-pink-500/15',
    textClass: 'text-pink-600 dark:text-pink-400',
    icon: 'ShoppingBag',
    keywords: [
      'amazon', 'target', 'best buy', 'apple', 'nike', 'zara', 'h&m', 'ikea',
      'flipkart', 'myntra', 'store', 'mall', 'retail', 'apparel', 'electronics',
      'shoes', 'clothing', 'fashion', 'shop', 'order',
    ],
  },
  {
    id: 'utilities',
    name: 'Bills & Utilities',
    type: 'expense',
    color: '#6366f1',
    bgClass: 'bg-indigo-50 dark:bg-indigo-500/15',
    textClass: 'text-indigo-600 dark:text-indigo-400',
    icon: 'Zap',
    keywords: [
      'electric', 'electricity', 'power', 'water', 'internet', 'wifi', 'broadband',
      'comcast', 'verizon', 'at&t', 't-mobile', 'jio', 'airtel', 'utility', 'bill',
      'phone', 'mobile', 'gas bill', 'sewage', 'trash',
    ],
  },
  {
    id: 'housing',
    name: 'Housing & Rent',
    type: 'expense',
    color: '#8b5cf6',
    bgClass: 'bg-violet-50 dark:bg-violet-500/15',
    textClass: 'text-violet-600 dark:text-violet-400',
    icon: 'Home',
    keywords: [
      'rent', 'lease', 'mortgage', 'apartment', 'hoa', 'property', 'landlord',
      'maintenance', 'repair', 'plumber', 'electrician', 'home depot',
    ],
  },
  {
    id: 'health',
    name: 'Health & Fitness',
    type: 'expense',
    color: '#10b981',
    bgClass: 'bg-emerald-50 dark:bg-emerald-500/15',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    icon: 'HeartPulse',
    keywords: [
      'pharmacy', 'cvs', 'walgreens', 'apollo', 'hospital', 'clinic', 'doctor',
      'dental', 'dentist', 'gym', 'fitness', 'yoga', 'equinox', 'planet fitness',
      'medicine', 'rx', 'health', 'medical', 'lab', 'optometry',
    ],
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    type: 'expense',
    color: '#f59e0b',
    bgClass: 'bg-amber-50 dark:bg-amber-500/15',
    textClass: 'text-amber-600 dark:text-amber-400',
    icon: 'Film',
    keywords: [
      'netflix', 'spotify', 'hulu', 'disney', 'youtube', 'cinema', 'movie',
      'theater', 'amc', 'pvr', 'concert', 'ticket', 'steam', 'playstation',
      'xbox', 'game', 'subscription', 'hbo', 'apple tv', 'music',
    ],
  },
  {
    id: 'software',
    name: 'Tech & SaaS',
    type: 'expense',
    color: '#06b6d4',
    bgClass: 'bg-cyan-50 dark:bg-cyan-500/15',
    textClass: 'text-cyan-600 dark:text-cyan-400',
    icon: 'Laptop',
    keywords: [
      'github', 'openai', 'aws', 'google cloud', 'vercel', 'adobe', 'figma',
      'notion', 'slack', 'zoom', 'software', 'saas', 'domain', 'hosting',
      'dropbox', 'icloud', 'microsoft', 'jetbrains',
    ],
  },
  {
    id: 'other_expense',
    name: 'Other Expense',
    type: 'expense',
    color: '#64748b',
    bgClass: 'bg-slate-100 dark:bg-slate-700/40',
    textClass: 'text-slate-600 dark:text-slate-300',
    icon: 'MoreHorizontal',
    keywords: [],
  },

  // Income categories
  {
    id: 'salary',
    name: 'Salary',
    type: 'income',
    color: '#10b981',
    bgClass: 'bg-emerald-50 dark:bg-emerald-500/15',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    icon: 'Briefcase',
    keywords: ['salary', 'payroll', 'paycheck', 'wages', 'direct deposit'],
  },
  {
    id: 'freelance',
    name: 'Freelance',
    type: 'income',
    color: '#6366f1',
    bgClass: 'bg-indigo-50 dark:bg-indigo-500/15',
    textClass: 'text-indigo-600 dark:text-indigo-400',
    icon: 'Code2',
    keywords: ['freelance', 'invoice', 'contract', 'client', 'consulting'],
  },
  {
    id: 'investment',
    name: 'Investments',
    type: 'income',
    color: '#0ea5e9',
    bgClass: 'bg-sky-50 dark:bg-sky-500/15',
    textClass: 'text-sky-600 dark:text-sky-400',
    icon: 'TrendingUp',
    keywords: ['dividend', 'interest', 'stock', 'etf', 'crypto', 'yield', 'return'],
  },
  {
    id: 'other_income',
    name: 'Other Income',
    type: 'income',
    color: '#14b8a6',
    bgClass: 'bg-teal-50 dark:bg-teal-500/15',
    textClass: 'text-teal-600 dark:text-teal-400',
    icon: 'Gift',
    keywords: ['refund', 'cashback', 'bonus', 'gift', 'reimbursement'],
  },
];

export const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c.type === 'expense');
export const INCOME_CATEGORIES = CATEGORIES.filter((c) => c.type === 'income');

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
);

export function getCategory(id: string): Category {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP['other_expense'];
}
