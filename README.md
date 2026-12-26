# CampusSplit – Spend Together, Split Smartly

CampusSplit is a full-stack, mobile-responsive group expense-sharing platform built for college students. Roommates, trip squads, and project teams can record shared bills, split expenses equally, unequally, or by percentage, and compute minimal settlement transfers using the **Greedy Min-Cash-Flow Algorithm**.

- **Live Application:** https://campussplit-vskl.onrender.com/
- **GitHub Repository:** https://github.com/KrunalMaru18/campussplit

---

## Features

- **Student Registration & Login:** Email normalization, `bcryptjs` password hashing, and `JWT` session authentication.
- **Role-Based Access Control:** Separate `student`, `admin`, and `super_admin` permissions verified against the live database.
- **Student Dashboard:** Real-time summary of total group spending, amount paid, amount owed, others owe me, active groups, and recent activity.
- **Group Management:** Create groups, share 6-character invite codes or direct `/join/:inviteCode` links, invite members by email, and manage group settings.
- **Expense Management:** Add, edit, and delete shared bills with categories, dates, payer selection, and descriptions.
- **Three Splitting Methods:**
  - **Equal Split** (exact paisa/cent distribution)
  - **Unequal Split** (custom per-member amounts with live validation)
  - **Percentage Split** (custom percentages validated to sum to `100%`)
- **Automatic Balances & Debt Simplification:** Greedy Min-Cash-Flow algorithm minimizes redundant transfers between members.
- **UPI Settlement Support:** Record settlements, copy UPI IDs, open `upi://pay` links, and track settlement history.
- **Financial Analytics:** Interactive Recharts visualizations for category breakdowns, monthly trends, and group reports.
- **Super Admin Dashboard:** Platform statistics, user directory, group oversight, and audit feed (with seamless switching between Admin and Student views).
- **Real-Time Synchronization:** Live Socket.io updates across connected clients for expenses, balances, and settlements.
- **Responsive Mobile & Desktop UI:** Adaptive layouts with bottom navigation on mobile, iOS safe-area support, and PWA manifest.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide React, Recharts |
| **Backend** | Node.js, Express.js, CORS |
| **Database** | PostgreSQL (`pg` pool) for production; SQLite (`sqlite3`) fallback for local development |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| **Real-Time** | Socket.io (`socket.io` / `socket.io-client`) |
| **Hosting** | Render Web Service (`render.yaml`) + managed PostgreSQL (e.g. Neon) |

---

## Local Installation Guide

### Prerequisites

- **Node.js** v18 or higher
- **npm**

### 1. Clone the Repository

```bash
git clone https://github.com/KrunalMaru18/campussplit.git
cd campussplit
```

### 2. Install Dependencies

Install both backend and frontend dependencies (matches `package.json` `build:all` script):

```bash
npm --prefix server install
npm --prefix client install --include=dev
```

*(Or run `npm run build:all` from the repository root to install both and build `client/dist`.)*

### 3. Configure Environment Variables

Copy the example templates and configure your own values locally (never commit `.env` files):

- Backend: copy `server/.env.example` → `server/.env`
- Frontend (optional, only if frontend and backend are hosted on separate domains): copy `client/.env.example` → `client/.env`

Key environment variables:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=<your-strong-random-secret>

# Leave empty for local SQLite dev; REQUIRED for production PostgreSQL
DATABASE_URL=<your-postgresql-connection-string>
REQUIRE_POSTGRES=false

# Optional: bootstrap initial Super Admin account once on startup
SUPER_ADMIN_NAME=<admin-name>
SUPER_ADMIN_EMAIL=<admin-email>
SUPER_ADMIN_PASSWORD=<strong-admin-password>
SUPER_ADMIN_ID=<custom-admin-id>
```

### 4. Start the Application Locally

- **Development (frontend + backend together):**
  ```bash
  node start.js
  ```
  - Backend API: `http://localhost:5000`
  - Vite Frontend: `http://localhost:5173` (proxies `/api` and `/socket.io` to `http://localhost:5000`)

- **Run separately:**
  ```bash
  # Terminal 1 – Backend
  npm run server

  # Terminal 2 – Frontend
  npm run client
  ```

- **Production build & unified server locally:**
  ```bash
  npm run build
  npm run start:prod
  ```

- **Optional local sample seed (non-production only):**
  ```bash
  npm run seed
  ```

---

## Database Configuration

- **Local development:** If `DATABASE_URL` is unset and `REQUIRE_POSTGRES` is not `true`, the server uses SQLite at `server/data/campussplit.db` (ignored by Git).
- **Production:** Must use a **persistent PostgreSQL database** (such as Neon PostgreSQL, Supabase, or Render PostgreSQL).
  - Set `DATABASE_URL` to your PostgreSQL connection string (`postgresql://...`).
  - Set `REQUIRE_POSTGRES=true` in production so the server refuses to boot on ephemeral container-disk SQLite.
  - Even if `REQUIRE_POSTGRES` is unset, whenever `DATABASE_URL` is configured and PostgreSQL cannot be reached, the server **refuses to silently fall back to SQLite** to protect existing data.
- **Health endpoints:**
  - `GET /api/health` — Basic server liveness and database summary.
  - `GET /api/health/db` — Live database connectivity, table integrity, and record counts (no credentials exposed).

### Safe SQLite → PostgreSQL Migration

Before migrating any local SQLite data to PostgreSQL:
1. Inspect your target PostgreSQL tables first to avoid creating duplicate records.
2. Back up both databases before writing.
3. Run the non-destructive migration script (`ON CONFLICT DO NOTHING`, inside a transaction):

```bash
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require" node server/src/database/migrateSqliteToPg.js
```

> Never commit database dumps, `.db` files, or real connection strings to Git.

---

## Deployment Guide (Render)

This repository includes [render.yaml](render.yaml) for unified full-stack deployment on Render (Express serves both `/api/*` and the built Vite SPA in `client/dist`):

1. Connect `https://github.com/KrunalMaru18/campussplit` to a **Render Web Service** (or Blueprint using `render.yaml`).
2. Render runs:
   - **Build Command:** `npm run build:all`
   - **Start Command:** `npm run start:prod`
   - **Health Check Path:** `/api/health`
3. Configure these environment variables in **Render Dashboard → Environment**:
   - `NODE_ENV=production`
   - `PORT=10000`
   - `JWT_SECRET` (generated strong random secret)
   - `DATABASE_URL` (persistent PostgreSQL connection string)
   - `REQUIRE_POSTGRES=true`
   - `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_ID` (optional one-time Super Admin bootstrap)
4. Verify deployment at:
   - App: https://campussplit-vskl.onrender.com/
   - DB health: `https://campussplit-vskl.onrender.com/api/health/db`

> **Free-tier note:** Render Free services spin down after inactivity; the first request after sleep may take 15–45 seconds to wake up.

---

## Recent Authentication Updates

The latest authentication improvements strengthen student login reliability and security:

- **Consistent email normalization:** Trims and lowercases emails across login, registration, direct group-join auth, and admin duplicate checks.
- **Secure bcrypt hash verification:** Validates bcrypt hash format before `bcrypt.compare()` and avoids mutating/trimming actual password strings.
- **Improved input validation:** Rejects missing, empty, or non-string credentials safely with HTTP `400`.
- **Duplicate email handling:** Maps unique-constraint errors cleanly to HTTP `409`.
- **Better frontend network & cold-start error handling:** Uses a `45s` timeout for cloud wake-ups and separates offline errors, timeouts, server-unavailable (`502`/`503`/`504`), auth service errors (`500`/`503`), permission errors (`403`), and invalid credentials (`401`).
- **Safe database error responses:** Removes raw internal database error messages from API responses.
- **Empty production database detection:** Logs a clear error and returns HTTP `503` (`AUTH_DB_EMPTY`) instead of a misleading invalid-password message if the `users` table is empty.
- **Better session verification:** Clears stale local overrides on HTTPS web, isolates student/admin tokens, and never returns plaintext `raw_password` values from admin APIs.

> **Status note:** Do not assume production authentication is fully operational until persistent PostgreSQL (`DATABASE_URL` + `REQUIRE_POSTGRES=true`) is configured, verified via `/api/health/db`, and tested with live user registration/login on the deployed site.

---

## Security Notes

- All actual passwords, passcodes, demo credentials, and sensitive configuration values have been removed from this README.
- **Important:** If any administrator password, passcode, or secret was previously committed to Git history, **rotate it immediately** in your production environment variables and database.
- Never commit `.env` files, `*.db` files, backup JSON exports, `JWT_SECRET`, or `DATABASE_URL` values.

---

## Debt Simplification Algorithm

For each member $i$ in a group, net balance is computed as:

$$b_i = \sum \text{Paid}_i - \sum \text{Owed}_i$$

1. Partition members into creditors ($b_c > 0$) and debtors ($b_d < 0$).
2. Sort both lists descending by magnitude.
3. Repeatedly settle $T = \min(|b_d|, b_c)$ from the largest debtor to the largest creditor.
4. Continue until all balances fall within $\pm 0.01$, yielding at most $V - 1$ transfers.
