import { EXPENSE_CATEGORIES } from '../data/categories';
import { ParsedReceipt, PaymentMethod } from '../types';
import { getTodayISO } from './formatters';

function guessCategoryId(text: string): string {
  const lower = text.toLowerCase();
  let bestId = 'other_expense';
  let bestScore = 0;

  for (const cat of EXPENSE_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = cat.id;
    }
  }
  return bestId;
}

function guessPaymentMethod(text: string): PaymentMethod {
  const lower = text.toLowerCase();
  if (lower.includes('upi') || lower.includes('gpay') || lower.includes('phonepe') || lower.includes('paytm')) {
    return 'UPI';
  }
  if (lower.includes('apple pay') || lower.includes('google pay') || lower.includes('paypal') || lower.includes('wallet')) {
    return 'Digital Wallet';
  }
  if (lower.includes('cash') && !lower.includes('cashier')) {
    return 'Cash';
  }
  if (lower.includes('transfer') || lower.includes('ach') || lower.includes('wire')) {
    return 'Bank Transfer';
  }
  return 'Card';
}

function extractDate(text: string): string {
  // Match YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // Match MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);
  if (slashMatch) {
    let [, a, b, y] = slashMatch;
    if (y.length === 2) y = `20${y}`;
    const n1 = parseInt(a, 10);
    const n2 = parseInt(b, 10);
    let month = n1;
    let day = n2;
    if (n1 > 12 && n2 <= 12) {
      day = n1;
      month = n2;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Match Month name e.g. Dec 18, 2026
  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const namedMatch = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(20\d{2})\b/i);
  if (namedMatch) {
    const idx = monthNames.indexOf(namedMatch[1].slice(0, 3).toLowerCase());
    if (idx >= 0) {
      return `${namedMatch[3]}-${String(idx + 1).padStart(2, '0')}-${namedMatch[2].padStart(2, '0')}`;
    }
  }

  return getTodayISO();
}

function extractTotal(lines: string[]): number | null {
  const moneyRegex = /[$€£₹]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})\b/g;

  // Priority 1: lines explicitly mentioning grand total / total / amount due
  let priorityAmount: number | null = null;
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (
      (lower.includes('grand total') ||
        lower.includes('total due') ||
        lower.includes('amount due') ||
        lower.includes('balance due') ||
        /\btotal\b/.test(lower)) &&
      !lower.includes('subtotal') &&
      !lower.includes('sub-total') &&
      !lower.includes('sub total') &&
      !lower.includes('tax') &&
      !lower.includes('savings')
    ) {
      const matches = [...line.matchAll(moneyRegex)];
      if (matches.length > 0) {
        const val = parseFloat(matches[matches.length - 1][1].replace(/,/g, ''));
        if (!isNaN(val) && val > 0 && val < 100000) {
          priorityAmount = Math.max(priorityAmount ?? 0, val);
        }
      }
    }
  }
  if (priorityAmount !== null) return priorityAmount;

  // Priority 2: largest monetary amount on the receipt
  let maxVal = 0;
  for (const line of lines) {
    const matches = [...line.matchAll(moneyRegex)];
    for (const m of matches) {
      const val = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(val) && val > maxVal && val < 50000) {
        maxVal = val;
      }
    }
  }
  return maxVal > 0 ? maxVal : null;
}

function extractMerchant(lines: string[]): string {
  const skipWords = [
    'receipt', 'invoice', 'tax', 'tel', 'phone', 'www', 'http', 'thank', 'order',
    'date', 'time', 'cashier', 'server', 'table', 'store #', 'copy', 'welcome',
  ];
  for (const raw of lines.slice(0, 6)) {
    const line = raw.replace(/[^a-zA-Z0-9 &'.,-]/g, '').trim();
    if (line.length < 3 || line.length > 44) continue;
    if (/^\d+$/.test(line.replace(/[\s-]/g, ''))) continue;
    const lower = line.toLowerCase();
    if (skipWords.some((w) => lower.includes(w))) continue;
    return line
      .split(/\s+/)
      .map((word) =>
        word.length > 2 && word === word.toUpperCase()
          ? word[0] + word.slice(1).toLowerCase()
          : word
      )
      .join(' ');
  }
  return 'Scanned Receipt';
}

export function parseReceiptText(rawText: string, ocrConfidence = 86): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const merchant = extractMerchant(lines);
  const amount = extractTotal(lines);
  const date = extractDate(rawText);
  const categoryId = guessCategoryId(`${merchant}\n${rawText}`);
  const paymentMethod = guessPaymentMethod(rawText);

  let confidence = Math.round(ocrConfidence);
  if (amount === null) confidence = Math.max(30, confidence - 25);
  if (merchant === 'Scanned Receipt') confidence = Math.max(30, confidence - 15);

  return {
    rawText,
    merchant,
    amount,
    date,
    categoryId,
    paymentMethod,
    confidence: Math.min(99, Math.max(25, confidence)),
    detectedLines: lines.slice(0, 12),
  };
}

export interface SampleReceiptPreset {
  id: string;
  label: string;
  merchant: string;
  date: string;
  items: { name: string; price: string }[];
  subtotal: string;
  tax: string;
  total: string;
  payment: string;
}

export function getSampleReceipts(): SampleReceiptPreset[] {
  const today = getTodayISO();
  return [
    {
      id: 'coffee',
      label: 'Coffee Shop',
      merchant: 'STARBUCKS COFFEE #4812',
      date: today,
      items: [
        { name: 'Grande Oat Latte', price: '$6.25' },
        { name: 'Cold Brew Reserve', price: '$5.75' },
        { name: 'Almond Croissant', price: '$4.50' },
        { name: 'Spinach Feta Wrap', price: '$5.45' },
      ],
      subtotal: '$21.95',
      tax: '$1.87',
      total: '$23.82',
      payment: 'APPLE PAY •••• 4092',
    },
    {
      id: 'grocery',
      label: 'Grocery Market',
      merchant: 'WHOLE FOODS MARKET',
      date: today,
      items: [
        { name: 'Organic Avocados (4)', price: '$7.99' },
        { name: 'Atlantic Salmon Fillet', price: '$18.50' },
        { name: 'Sourdough Boule', price: '$6.49' },
        { name: 'Greek Yogurt 32oz', price: '$6.99' },
        { name: 'Cold Pressed Olive Oil', price: '$15.99' },
        { name: 'Fresh Berries Pack', price: '$9.49' },
      ],
      subtotal: '$65.45',
      tax: '$3.27',
      total: '$68.72',
      payment: 'VISA CARD •••• 8831',
    },
    {
      id: 'fuel',
      label: 'Fuel Station',
      merchant: 'SHELL STATION #214',
      date: today,
      items: [
        { name: 'V-Power 93 Fuel 12.8G', price: '$51.07' },
        { name: 'Express Car Wash', price: '$12.00' },
      ],
      subtotal: '$63.07',
      tax: '$2.15',
      total: '$65.22',
      payment: 'MASTERCARD •••• 1104',
    },
  ];
}

export function renderSampleReceiptImage(preset: SampleReceiptPreset): {
  dataUrl: string;
  rawText: string;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');

  const lines = [
    preset.merchant,
    '742 Market Street, Suite 100',
    `Date: ${preset.date}   Time: 14:28`,
    '--------------------------------',
    ...preset.items.map((i) => `${i.name}   ${i.price}`),
    '--------------------------------',
    `Subtotal: ${preset.subtotal}`,
    `Tax: ${preset.tax}`,
    `TOTAL DUE: ${preset.total}`,
    `Payment: ${preset.payment}`,
    'Thank you for your visit!',
  ];

  if (ctx) {
    // Crisp paper background with subtle shadow grain
    ctx.fillStyle = '#fcfcfb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    // Header
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(preset.merchant, canvas.width / 2, 78);

    ctx.fillStyle = '#475569';
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.fillText('742 Market Street, San Francisco', canvas.width / 2, 108);
    ctx.fillText(`DATE: ${preset.date}   TIME: 14:28`, canvas.width / 2, 134);

    // Divider
    ctx.strokeStyle = '#94a3b8';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(46, 160);
    ctx.lineTo(canvas.width - 46, 160);
    ctx.stroke();
    ctx.setLineDash([]);

    // Items
    let y = 205;
    ctx.font = '17px "JetBrains Mono", monospace';
    for (const item of preset.items) {
      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'left';
      ctx.fillText(item.name, 48, y);
      ctx.textAlign = 'right';
      ctx.fillText(item.price, canvas.width - 48, y);
      y += 38;
    }

    // Divider
    y += 10;
    ctx.strokeStyle = '#94a3b8';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(canvas.width - 46, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtotal / tax / total
    y += 42;
    ctx.font = '17px "JetBrains Mono", monospace';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'left';
    ctx.fillText('SUBTOTAL', 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(preset.subtotal, canvas.width - 48, y);

    y += 34;
    ctx.textAlign = 'left';
    ctx.fillText('TAX', 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(preset.tax, canvas.width - 48, y);

    y += 50;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('TOTAL DUE', 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(preset.total, canvas.width - 48, y);

    y += 44;
    ctx.fillStyle = '#64748b';
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`PAID: ${preset.payment}`, 48, y);

    y += 58;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.fillText('THANK YOU FOR YOUR PURCHASE!', canvas.width / 2, y);

    // Faux barcode
    const bxStart = 120;
    const by = y + 26;
    ctx.fillStyle = '#0f172a';
    for (let x = bxStart; x < canvas.width - bxStart; x += 6) {
      const w = ((x * 17) % 3) + 1.5;
      ctx.fillRect(x, by, w, 46);
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    rawText: lines.join('\n'),
  };
}
