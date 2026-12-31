# Vision Expense Tracker

A full-stack **React + TypeScript + Python FastAPI + SQLite** expense tracker featuring:

- **Login & Register + Fingerprint Security (WebAuthn Passkeys)** — PBKDF2-HMAC-SHA256 salted password hashing, JWT sessions, per-user SQLite isolation, and real cryptographic **Fingerprint / Windows Hello / Touch ID** sign-in backed by Python `webauthn`.
- **Auto-Entered Items Table (Grocery Bills, Receipts & Payment Screenshots)** — Drag & drop or upload any bill, store receipt, or UPI/GPay/PhonePe payment screenshot. The Python FastAPI backend (`backend/bill_parser.py`) automatically parses **Item Name**, **Price**, **Quantity**, **Purchase Date**, **Food Group**, and **Merchant**, then inserts every row into SQLite (`receipt_items`) AND creates the matching expense transaction.
- **Food Vision AI (Live Camera Identifier)** — Uses on-device **TensorFlow.js MobileNet v2** to automatically identify **vegetables, fruits, meat, seafood, and bakery/pantry items** through your webcam or uploaded photo. Queue items in the **Scanned Grocery Basket** and log straight into the SQLite Items Table & Transactions ledger.
- **Executive Dashboard, Budgets, Goals & Analytics** — Cash flow charts, category donut chart, budget warnings, savings goals, run-rate forecast, payment method breakdown, multi-currency (`USD`, `INR`, `EUR`, `GBP`), Dark/Light theme, and CSV/JSON exports.

## Running Locally (Both Servers)

### 1. Start the Python FastAPI Backend (port 8000)
```powershell
cd C:\Users\Dell\.gemini\antigravity\scratch\vision-expense-tracker\backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
First time on another machine:
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
```

### 2. Start the React Vite Frontend (port 5173)
```powershell
cd C:\Users\Dell\.gemini\antigravity\scratch\vision-expense-tracker
npm install
npm run dev
```

Open **`http://localhost:5173`** (Vite proxies `/api/*` directly to the Python FastAPI backend at `http://127.0.0.1:8000`, keeping the same origin required for Fingerprint / WebAuthn passkeys).

## Project Structure

```
vision-expense-tracker/
├── backend/
│   ├── main.py              # FastAPI app, Auth, WebAuthn Fingerprint, CRUD & OCR APIs
│   ├── database.py          # SQLite schema (users, webauthn_credentials, transactions, receipt_items, budgets, savings_goals)
│   ├── security.py          # PBKDF2 password hashing & JWT bearer auth
│   ├── bill_parser.py       # Python grocery bill, receipt & payment screenshot parser
│   ├── seed.py              # Starter demo data seeder for new accounts
│   └── requirements.txt
└── src/
    ├── components/
    │   ├── AuthView.tsx               # Login, Register & Fingerprint sign-in
    │   ├── GroceryItemsTableView.tsx  # Auto-entered Item Name / Price / Purchase Date table
    │   ├── ProduceScannerView.tsx     # Live camera vegetable/fruit/meat identifier
    │   ├── ReceiptScannerModal.tsx    # Quick OCR bill scanner modal
    │   ├── DashboardView.tsx
    │   ├── TransactionsView.tsx
    │   ├── BudgetsView.tsx
    │   ├── AnalyticsView.tsx
    │   ├── SettingsView.tsx           # Fingerprint enrollment, theme, currency & backups
    │   └── TransactionModal.tsx
    ├── services/
    │   └── api.ts           # Typed Python FastAPI client
    └── utils/
        ├── webauthn.ts      # Browser Fingerprint / Passkey helpers
        ├── produceClassifier.ts
        ├── receiptParser.ts
        └── formatters.ts
```
