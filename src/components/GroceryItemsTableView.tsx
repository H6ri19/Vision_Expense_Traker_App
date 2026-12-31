import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Plus,
  ReceiptText,
  ScanLine,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { api } from '../services/api';
import { CurrencyCode, ReceiptItem } from '../types';
import {
  CURRENCY_META,
  formatDateShort,
  formatMoney,
  fromUSD,
  getTodayISO,
  toUSD,
} from '../utils/formatters';

interface Props {
  items: ReceiptItem[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const SOURCE_LABELS: Record<string, { label: string; cls: string }> = {
  grocery_bill: {
    label: 'Grocery Bill',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  payment_screenshot: {
    label: 'Payment Shot',
    cls: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  receipt: {
    label: 'Receipt OCR',
    cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  camera_scan: {
    label: 'Camera AI',
    cls: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  },
  manual: {
    label: 'Manual',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const GroceryItemsTableView: React.FC<Props> = ({
  items,
  currency,
  onRefresh,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [dragActive, setDragActive] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [progress, setProgress] = useState(0);
  const [lastResultBanner, setLastResultBanner] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState('1');
  const [editDate, setEditDate] = useState('');

  // Quick manual add row
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newDate, setNewDate] = useState(getTodayISO());
  const [newMerchant, setNewMerchant] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (groupFilter !== 'all' && item.foodGroup !== groupFilter) return false;
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (q) {
        return (
          item.itemName.toLowerCase().includes(q) ||
          item.merchant.toLowerCase().includes(q) ||
          item.foodGroup.toLowerCase().includes(q) ||
          item.purchaseDate.includes(q)
        );
      }
      return true;
    });
  }, [items, search, groupFilter, sourceFilter]);

  const totalPriceUSD = useMemo(
    () => filtered.reduce((s, i) => s + i.price, 0),
    [filtered]
  );

  const sendTextToPythonAutoSave = async (rawText: string) => {
    setStatusMsg('Parsing items & saving straight into SQLite table...');
    setProgress(92);
    const res = await api.parseAndSaveOCR({
      rawText,
      currencyRate: CURRENCY_META[currency].rateFromUSD,
      autoSave: true,
    });
    setProgress(100);
    await onRefresh();
    const count = res.savedItems.length;
    if (count === 0) {
      setError(
        'No price or items could be detected from this screenshot. Try uploading a clearer image or add the row manually with "Add Row".'
      );
      return;
    }
    const msg = `Auto-entered ${count} item${count === 1 ? '' : 's'} from ${res.parsed.merchant} (${formatDateShort(res.parsed.purchaseDate)}) into the table & Transactions!`;
    setLastResultBanner(msg);
    onNotify(`Saved ${count} item${count === 1 ? '' : 's'} automatically!`);
  };

  const handleImageFile = async (file: File) => {
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!file.type.startsWith('image/') && !isPdf) {
      setError('Please upload a JPG, PNG, WEBP image, or PDF bill/receipt.');
      return;
    }
    setError('');
    setLastResultBanner(null);
    setProcessing(true);
    setProgress(12);
    setStatusMsg(isPdf ? 'Extracting text from PDF bill...' : 'Checking Python OCR server...');

    try {
      // Send to Python backend first (handles PDF via pypdf + native OCR if installed)
      const serverCheck = await api.uploadImageOCR(
        file,
        CURRENCY_META[currency].rateFromUSD
      );
      if (serverCheck.serverOcrUsed && serverCheck.parsed?.rawText) {
        await sendTextToPythonAutoSave(serverCheck.parsed.rawText);
        return;
      }

      if (isPdf) {
        setError(
          serverCheck.note ||
            'Could not extract selectable text from this PDF. If it is a scanned PDF, take a screenshot or upload it as JPG/PNG.'
        );
        return;
      }

      // Otherwise run Tesseract.js in browser and send extracted text to Python parser + SQLite
      setStatusMsg('Reading bill / payment screenshot text...');
      setProgress(22);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.min(88, Math.round(25 + m.progress * 62)));
          }
        },
      });
      const {
        data: { text },
      } = await worker.recognize(dataUrl);
      await worker.terminate();

      if (!text || text.trim().length < 4) {
        setError('Could not read clear text from that image. Try a sharper screenshot.');
        return;
      }
      await sendTextToPythonAutoSave(text);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to process receipt screenshot.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(newPrice);
    if (!newName.trim() || isNaN(num) || num < 0) return;
    await api.addReceiptItemsBatch({
      items: [
        {
          itemName: newName.trim(),
          price: toUSD(num, currency),
          quantity: parseFloat(newQty) || 1,
          purchaseDate: newDate,
          source: 'manual',
          merchant: newMerchant.trim() || 'Manual Entry',
        },
      ],
      createParentTransaction: false,
      merchant: newMerchant.trim() || 'Manual Entry',
    });
    setNewName('');
    setNewPrice('');
    setNewQty('1');
    setNewMerchant('');
    setShowAdd(false);
    await onRefresh();
    onNotify('Item added to table.');
  };

  const startEdit = (item: ReceiptItem) => {
    setEditingId(item.id);
    setEditName(item.itemName);
    setEditPrice(fromUSD(item.price, currency).toFixed(2));
    setEditQty(String(item.quantity));
    setEditDate(item.purchaseDate);
  };

  const saveEdit = async (id: string) => {
    const p = parseFloat(editPrice);
    if (isNaN(p) || p < 0 || !editName.trim()) return;
    await api.updateReceiptItem(id, {
      itemName: editName.trim(),
      price: toUSD(p, currency),
      quantity: parseFloat(editQty) || 1,
      purchaseDate: editDate,
    });
    setEditingId(null);
    await onRefresh();
    onNotify('Item updated.');
  };

  const handleDelete = async (id: string) => {
    await api.deleteReceiptItem(id);
    await onRefresh();
    onNotify('Item deleted.');
  };

  const exportCSV = () => {
    const headers = ['Item Name', 'Food Group', `Price (${currency})`, 'Quantity', 'Purchase Date', 'Merchant', 'Source'];
    const rows = filtered.map((i) =>
      [
        i.itemName,
        i.foodGroup,
        fromUSD(i.price, currency).toFixed(2),
        i.quantity,
        i.purchaseDate,
        i.merchant,
        SOURCE_LABELS[i.source]?.label ?? i.source,
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vision-itemized-table-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Drop Zone for Auto-Entering Grocery Bill / Receipt / Payment Screenshot */}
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
          if (f) void handleImageFile(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 transition ${
          dragActive
            ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-500/15'
            : 'border-indigo-300/80 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/50 dark:border-indigo-800/70 dark:from-indigo-500/10 dark:via-slate-900 dark:to-emerald-500/10'
        }`}
      >
        <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/25">
              <ScanLine className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Drop Grocery Bill, Receipt, or Payment Screenshot
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Supports <strong>JPG, PNG, WEBP &amp; PDF</strong> — automatically extracts <strong>Item Name</strong>, <strong>Price</strong> &amp; <strong>Purchase Date</strong> into the table &amp; Transactions!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload Bill / PDF / Shot
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*,application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImageFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Progress Bar */}
        {processing && (
          <div className="mt-4 rounded-xl bg-white/90 p-3 dark:bg-slate-900/80">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <span className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {statusMsg}
              </span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-indigo-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {lastResultBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {lastResultBanner}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search item name, store, or date..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Groups</option>
            <option value="Vegetable">Vegetable</option>
            <option value="Fruit">Fruit</option>
            <option value="Meat & Seafood">Meat & Seafood</option>
            <option value="Bakery & Pantry">Bakery & Pantry</option>
            <option value="Grocery">Grocery</option>
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Sources</option>
            <option value="grocery_bill">Grocery Bill</option>
            <option value="payment_screenshot">Payment Screenshot</option>
            <option value="receipt">Receipt OCR</option>
            <option value="camera_scan">Camera AI</option>
            <option value="manual">Manual</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Row
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => void handleAddManual(e)}
          className="grid grid-cols-1 gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-500/10 sm:grid-cols-6"
        >
          <input
            type="text"
            placeholder="Item name"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-2"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            required
            placeholder={`Price (${currency})`}
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="0.5"
            min="0.5"
            placeholder="Qty"
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            Save Row
          </button>
        </form>
      )}

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <span className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <FileSpreadsheet className="h-4 w-4 text-indigo-500" />
          <strong>{filtered.length}</strong> itemized row{filtered.length === 1 ? '' : 's'} stored in SQLite
        </span>
        <span className="tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">
          Total: {formatMoney(totalPriceUSD, currency)}
        </span>
      </div>

      {/* Main Auto-Entered Items Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="px-5 py-3.5">Item Name</th>
                <th className="px-4 py-3.5">Food Group</th>
                <th className="px-4 py-3.5">Qty</th>
                <th className="px-4 py-3.5 text-right">Price</th>
                <th className="px-4 py-3.5">Purchase Date</th>
                <th className="px-4 py-3.5">Merchant / Source</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <ReceiptText className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                      No items in table yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload a grocery bill, receipt, or payment screenshot above to auto-populate this table!
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const src = SOURCE_LABELS[item.source] ?? SOURCE_LABELS.manual;
                  const isEditing = editingId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded-lg border border-indigo-400 px-2 py-1 text-xs outline-none dark:bg-slate-800"
                          />
                        ) : (
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {item.itemName}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {item.foodGroup}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.5"
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                            className="w-14 rounded-lg border border-indigo-400 px-2 py-1 text-xs outline-none dark:bg-slate-800"
                          />
                        ) : (
                          item.quantity
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.01"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="w-20 rounded-lg border border-indigo-400 px-2 py-1 text-right text-xs outline-none dark:bg-slate-800"
                          />
                        ) : (
                          formatMoney(item.price, currency)
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-lg border border-indigo-400 px-2 py-1 text-xs outline-none dark:bg-slate-800"
                          />
                        ) : (
                          formatDateShort(item.purchaseDate)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                            {item.merchant || '—'}
                          </span>
                          <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-bold ${src.cls}`}>
                            {src.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => void saveEdit(item.id)}
                              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-500"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => startEdit(item)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/15"
                              title="Edit row"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => void handleDelete(item.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                              title="Delete row"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
