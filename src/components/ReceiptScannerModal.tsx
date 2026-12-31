import React, { useCallback, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  ScanLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { CurrencyCode, ParsedReceipt, PaymentMethod } from '../types';
import { EXPENSE_CATEGORIES } from '../data/categories';
import {
  CURRENCY_META,
  formatDateShort,
} from '../utils/formatters';
import { api } from '../services/api';
import {
  getSampleReceipts,
  parseReceiptText,
  renderSampleReceiptImage,
  SampleReceiptPreset,
} from '../utils/receiptParser';

interface Props {
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  onAutoSaved: (msg: string) => Promise<void>;
}

export const ReceiptScannerModal: React.FC<Props> = ({
  open,
  onClose,
  currency,
  onAutoSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Editable form state after OCR finishes
  const [merchant, setMerchant] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('food');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');

  const samples = getSampleReceipts();

  const applyParsed = (result: ParsedReceipt) => {
    setParsed(result);
    setMerchant(result.merchant);
    setAmountInput(result.amount !== null ? result.amount.toFixed(2) : '');
    setDate(result.date);
    setCategoryId(result.categoryId);
    setPaymentMethod(result.paymentMethod);
  };

  const resetState = () => {
    setImagePreview(null);
    setScanning(false);
    setProgress(0);
    setStatusLabel('');
    setError('');
    setParsed(null);
    setShowRaw(false);
  };

  const runRealOCR = useCallback(async (dataUrl: string) => {
    setImagePreview(dataUrl);
    setScanning(true);
    setParsed(null);
    setError('');
    setProgress(8);
    setStatusLabel('Initializing Vision OCR engine...');

    try {
      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setStatusLabel('Reading receipt text...');
            setProgress(Math.min(96, Math.round(25 + m.progress * 70)));
          } else if (m.status) {
            setStatusLabel(
              m.status.charAt(0).toUpperCase() + m.status.slice(1) + '...'
            );
          }
        },
      });
      const {
        data: { text, confidence },
      } = await worker.recognize(dataUrl);
      await worker.terminate();

      if (!text || text.trim().length < 5) {
        setError(
          'No clear text detected on this image. Try a brighter, sharper photo or use one of the sample receipts below.'
        );
      } else {
        const result = parseReceiptText(text, confidence || 82);
        applyParsed(result);
      }
      setProgress(100);
    } catch {
      setError(
        'Vision OCR could not load its language pack (check your internet connection). You can still test instant extraction with the sample receipts below.'
      );
    } finally {
      setScanning(false);
    }
  }, []);

  const handleFile = async (file: File) => {
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!file.type.startsWith('image/') && !isPdf) {
      setError('Please upload a JPG, PNG, WEBP image, or PDF receipt.');
      return;
    }

    if (isPdf) {
      setScanning(true);
      setParsed(null);
      setError('');
      setProgress(25);
      setStatusLabel('Reading PDF receipt...');
      try {
        const res = await api.uploadImageOCR(file, CURRENCY_META[currency].rateFromUSD);
        if (res.serverOcrUsed && res.parsed?.rawText) {
          const result = parseReceiptText(res.parsed.rawText, 94);
          applyParsed(result);
          setProgress(100);
        } else {
          setError(
            res.note ||
              'This PDF has no selectable text. Take a screenshot or upload it as JPG/PNG.'
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to parse PDF.');
      } finally {
        setScanning(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runRealOCR(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTrySample = (preset: SampleReceiptPreset) => {
    const { dataUrl, rawText } = renderSampleReceiptImage(preset);
    setImagePreview(dataUrl);
    setScanning(true);
    setParsed(null);
    setError('');
    setProgress(15);
    setStatusLabel('Scanning receipt layout...');

    window.setTimeout(() => {
      setProgress(58);
      setStatusLabel('Extracting merchant, date & total...');
    }, 380);

    window.setTimeout(() => {
      setProgress(92);
      setStatusLabel('Auto-categorizing expense...');
    }, 780);

    window.setTimeout(() => {
      const result = parseReceiptText(rawText, 96);
      applyParsed(result);
      setProgress(100);
      setScanning(false);
    }, 1050);
  };

  const handleSaveExpense = async () => {
    const num = parseFloat(amountInput);
    if (isNaN(num) || num <= 0) {
      setError('Please verify or enter a valid total amount before saving.');
      return;
    }
    try {
      const textToSave =
        parsed?.rawText ||
        `${merchant || 'Scanned Receipt'}\nDate: ${date}\nTOTAL: ${num.toFixed(2)}`;
      const res = await api.parseAndSaveOCR({
        rawText: textToSave,
        currencyRate: CURRENCY_META[currency].rateFromUSD,
        autoSave: true,
        merchantOverride: merchant.trim() || 'Scanned Receipt',
        dateOverride: date || new Date().toISOString().slice(0, 10),
        categoryOverride: categoryId,
        paymentMethodOverride: paymentMethod,
      });
      await onAutoSaved(
        `Saved ${res.savedItems.length} item${res.savedItems.length === 1 ? '' : 's'} from ${res.parsed.merchant} (${formatDateShort(res.parsed.purchaseDate)}) to Table & Transactions!`
      );
      resetState();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save scanned receipt.');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        className="animate-fade-in-up w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Vision Receipt Scanner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload a receipt photo or camera capture — OCR runs privately in your browser
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              resetState();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid max-h-[82vh] grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-2">
          {/* Left: Drop zone / Receipt preview */}
          <div className="flex flex-col gap-3">
            {!imagePreview ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10'
                    : 'border-slate-300 bg-slate-50/80 hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-indigo-500/70'
                }`}
              >
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Drop receipt image here
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  JPG, PNG, WEBP, or PDF • click to browse or take a photo
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm">
                    <Camera className="h-3.5 w-3.5" />
                    Choose File
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*,application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                <img
                  src={imagePreview}
                  alt="Receipt preview"
                  className="max-h-[340px] w-full object-contain"
                />
                {scanning && (
                  <>
                    <div className="absolute inset-0 bg-indigo-950/25 backdrop-blur-[1px]" />
                    <div className="animate-scan-line pointer-events-none absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_18px_rgba(34,211,238,0.95)]" />
                    <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-slate-900/90 px-4 py-2.5 text-white backdrop-blur-md">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                          {statusLabel}
                        </span>
                        <span className="font-mono text-cyan-300">{progress}%</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-cyan-300 transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
                {!scanning && (
                  <button
                    type="button"
                    onClick={resetState}
                    className="absolute right-2.5 top-2.5 rounded-lg bg-slate-900/75 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-slate-900"
                  >
                    Scan Another
                  </button>
                )}
              </div>
            )}

            {/* One-click sample receipts */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3 w-3 text-indigo-500" />
                Try Instant Sample Receipt
              </p>
              <div className="grid grid-cols-3 gap-2">
                {samples.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={scanning}
                    onClick={() => handleTrySample(s)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Extracted details */}
          <div className="flex flex-col justify-between gap-4">
            {error && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-500/10 dark:text-amber-300">
                {error}
              </div>
            )}

            {!parsed && !scanning && !error && (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center dark:border-slate-800 dark:bg-slate-800/20">
                <FileText className="mb-2.5 h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Ready to extract details
                </p>
                <p className="mt-1 max-w-[220px] text-xs text-slate-500 dark:text-slate-400">
                  Vision AI automatically detects the merchant, total amount, date, payment method, and expense category.
                </p>
              </div>
            )}

            {scanning && (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-6 text-center dark:border-slate-800 dark:bg-slate-800/20">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                  <ScanLine className="h-6 w-6 animate-pulse" />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Analyzing Receipt...
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Parsing line items, taxes, and grand total
                </p>
              </div>
            )}

            {parsed && !scanning && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 dark:border-emerald-800/60 dark:bg-emerald-500/10">
                  <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Receipt Extracted Successfully
                  </span>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {parsed.confidence}% match
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Merchant
                  </label>
                  <input
                    type="text"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Total ({currency})
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        {CURRENCY_META[currency].symbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-7 pr-3 text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Category (Auto)
                    </label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Payment
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {(['Card', 'UPI', 'Digital Wallet', 'Cash', 'Bank Transfer'] as PaymentMethod[]).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Raw OCR text collapsible */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowRaw((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    <span>Inspect Raw OCR Text</span>
                    {showRaw ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {showRaw && (
                    <pre className="max-h-32 overflow-auto border-t border-slate-100 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      {parsed.rawText}
                    </pre>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveExpense()}
                  className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.98]"
                >
                  Auto-Save to Items Table &amp; Transactions
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
