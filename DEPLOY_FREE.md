# Free Cloud Hosting Guide — Vision Expense Tracker Backend

> **Honest note:** No hosting provider guarantees "forever free" with zero limits, and free tiers can change over time. Below are the best **\$0/month** options for this Python FastAPI backend.

---

## Option 1: Render.com (Easiest — Free HTTPS URL)

1. Push the `backend/` folder (or whole project) to a **GitHub** repository.
2. Sign up free at **https://render.com**.
3. Click **New → Web Service** and connect your GitHub repo.
4. Set these fields:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Instance Type:** `Free`
5. Add Environment Variable:
   - `CORS_ORIGINS` = `*`
6. Click **Create Web Service**.
7. Copy your live HTTPS URL (for example: `https://vision-expense-tracker-api.onrender.com`).

> **Heads up on Render Free Tier:**
> - It sleeps after ~15 minutes of inactivity (first request wakes it up in ~30–50s).
> - Its local filesystem resets on redeploy/restart, so SQLite data won't persist forever on Render Free unless paired with a free external Postgres DB (like **Neon.tech** or **Supabase**).

---

## Option 2: Oracle Cloud Always Free (Best for 24/7 + Persistent SQLite)

- Offers an **Always Free ARM/AMD VM** with a real persistent disk so `vision_tracker.db` stays saved permanently with no sleep timer.
- Requires a debit/credit card for identity verification (not charged on Always Free resources).
- Deploy `backend/` with Docker (`backend/Dockerfile`) or `uvicorn main:app --host 0.0.0.0 --port 8000` behind Caddy/Nginx for HTTPS.

---

## Option 3: Connecting Your Frontend & Android APK (After Deploying)

Once you have your live HTTPS URL (e.g. `https://vision-expense-tracker-api.onrender.com`):

1. Create `vision-expense-tracker/.env`:
   ```env
   VITE_API_BASE_URL=https://vision-expense-tracker-api.onrender.com
   ```
2. Rebuild and copy into Android:
   ```powershell
   cd C:\Users\Dell\.gemini\antigravity\scratch\vision-expense-tracker
   npm run build
   npx cap copy android
   ```
3. In Android Studio, click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

Your APK will now connect **automatically** to your cloud backend over **Wi-Fi, 4G, and 5G** from anywhere with no PC running!
