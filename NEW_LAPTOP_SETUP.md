# New Laptop Setup & Daily Workflow Guide (`NEW_LAPTOP_SETUP.md`)

Complete step-by-step procedure to clone/pull **EcomClubsMarketPlace** on a new laptop, place `.env` files in the exact required folders, run both servers cleanly, and work with Antigravity just like before.

---

## Step 1: Install Required Tools on the New Laptop

Install these before cloning or running the project:
1. **Git** (`git --version`)
2. **PHP 8.1+** with **`pdo_pgsql`** and **`pgsql`** PostgreSQL extensions enabled
3. **Node.js 18+** & **npm** (`node -v && npm -v`)

Verify PHP has PostgreSQL PDO enabled:
```bash
php -v
php -m | grep -E "pdo_pgsql|pgsql"
```
> **If `pdo_pgsql` is missing:**
> - **macOS (Homebrew):** `brew install php` (usually includes `pdo_pgsql`)
> - **Windows:** Open `php.ini` and uncomment `;extension=pdo_pgsql` and `;extension=pgsql` (remove the leading `;`)
> - **Ubuntu / Debian:** `sudo apt install php-pgsql`

---

## Step 2: Clone (First Time) or Pull Updates From GitHub

### First time on the new laptop:
```bash
git clone https://github.com/siddardha-2006/EcomClubsMarketPlace.git
cd EcomClubsMarketPlace
```

### Set your Git commit author name & email (local to the new laptop):
```bash
git config user.name "siddardha-2006"
git config user.email "242771672+siddardha-2006@users.noreply.github.com"
```

*(Make sure GitHub authentication is configured on the new laptop via `gh auth login`, HTTPS credential manager, or SSH so `git push` works.)*

### Later, whenever pulling new changes:
```bash
git pull origin main
```

---

## Step 3: Where to Create & Modify `.env` Files

Git ignores `.env` files for security (see `.gitignore`), so they **do not** come with `git clone` / `git pull`. You must create `backend-php/.env` manually on the new laptop.

```text
EcomClubsMarketPlace/                 <-- Repo root folder
├── .gitignore
├── backend-php/
│   ├── .env.example                  <-- Template already in Git
│   └── .env                          <-- REQUIRED: Create & paste your copied secrets here
└── frontend-panels-ts/
    ├── .env.example                  <-- Template already in Git
    └── .env                          <-- OPTIONAL: Only needed if you override proxy/mode
```

### A. Backend Environment File — **REQUIRED**
- **Exact path to create/edit:** `backend-php/.env` (inside the `backend-php/` folder)
- **Create from template:**
  ```bash
  cp backend-php/.env.example backend-php/.env
  ```
- **Open `backend-php/.env` and paste the values from your `.env` photo:**
  ```env
  # Supabase PostgreSQL Connection (Session Pooler)
  DB_HOST=<copy DB_HOST from your photo>
  DB_PORT=5432
  DB_NAME=postgres
  DB_USER=<copy DB_USER from your photo>
  DB_PASSWORD=<copy DB_PASSWORD from your photo>
  DB_SSLMODE=require
  DB_PERSISTENT=false

  # JWT Authentication
  JWT_SECRET=<copy JWT_SECRET from your photo>
  JWT_TTL_SECONDS=86400

  # CORS
  CORS_ALLOWED_ORIGINS=http://localhost:5173
  ```
  > Keep `DB_PERSISTENT=false` (already the code default in `backend-php/config/db.php`) so Supabase Session Pooler does not hit the 15-connection limit (`EMAXCONNSESSION`).

### B. Frontend Environment File — **NOT Needed for Local Dev**
- **Exact path if ever needed:** `frontend-panels-ts/.env` (inside `frontend-panels-ts/`)
- **For normal local development, leave this file absent** (or keep both variables commented out). When `VITE_API_BASE_URL` is unset, `frontend-panels-ts/vite.config.ts` automatically proxies `/api/*` requests to `http://localhost:8000`, and `VITE_APP_MODE` defaults to `all` (serving both Storefront `/` and Admin `/admin/login`).
- Only create/modify `frontend-panels-ts/.env` if you intentionally want local frontend to talk to Render instead of your local PHP server, or lock routes to `storefront` / `admin`:
  ```env
  # Leave commented out / omit file for local PHP backend on :8000
  VITE_API_BASE_URL=https://clubsmarketbackend.onrender.com
  VITE_APP_MODE=all
  ```

---

## Step 4: Install Frontend Node Packages

Run this inside `frontend-panels-ts/` on the first setup (and anytime `package.json` changes after a `git pull`):
```bash
cd frontend-panels-ts
npm install
cd ..
```

---

## Step 5: Test Database Connection (Quick Sanity Check)

From the repo root (`EcomClubsMarketPlace/`), verify `backend-php/.env` connects to Supabase cleanly:
```bash
php -r 'require "backend-php/config/db.php"; getDbConnection(); echo "DB_OK\n";'
```
You should see `DB_OK`.

*(Note: Your live Supabase database already has `database/schema.sql` applied. You only need to run `psql "<SUPABASE_POOLER_CONNECTION_STRING>" -f database/schema.sql` if `database/schema.sql` changes in future updates or you point to a brand-new database.)*

---

## Step 6: Start Backend & Frontend Servers (Daily Run Commands)

Open **two terminals** at the repo root (`EcomClubsMarketPlace/`):

### Terminal 1 — Start PHP API Server (`localhost:8000`)
**macOS / Linux:**
```bash
PHP_CLI_SERVER_WORKERS=4 php -S localhost:8000 -t backend-php
```

**Windows PowerShell:**
```powershell
$env:PHP_CLI_SERVER_WORKERS="4"; php -S localhost:8000 -t backend-php
```

*(Note: Multi-worker mode `PHP_CLI_SERVER_WORKERS=4` works on macOS/Linux; on Windows PHP built-in server ignores workers and runs single-process, which still works fine locally.)*

### Terminal 2 — Start React / Vite Dev Server (`localhost:5173`)
```bash
cd frontend-panels-ts
npm run dev
```

### Website URLs (Same as Usual)
- **Public Storefront:** `http://localhost:5173/`
- **Student Login / Account:** `http://localhost:5173/login`
- **Admin Login (Super Admin & Club Admin):** `http://localhost:5173/admin/login`
- **Backend Health Check:** `http://localhost:8000/`

---

## Step 7: Verify Build Before Pushing Changes

Run from repo root after making code edits:
```bash
# 1. PHP syntax check
find backend-php -name "*.php" -print0 | xargs -0 -n 1 php -l

# 2. TypeScript + Vite production build check
cd frontend-panels-ts && npm run build
```

---

## Step 8: Push Changes Back to GitHub

Always make sure `backend-php/.env` is NOT staged (`.gitignore` already ignores it):
```bash
git status
git add .
git commit -m "your clear commit message"
git push origin main
```

---

## Step 9: Continuing With Antigravity on the New Laptop

Using the same Google account in Antigravity on the new laptop works seamlessly, except local chat history stays on the old laptop. To restore full project context in a fresh Antigravity session:
1. Open the cloned `EcomClubsMarketPlace` folder in Antigravity.
2. Start a chat and ask:
   > *"Read `memory.md`, `requirements.md`, `working.md`, `plan&architecture.md`, `building.md`, and `extrainfo.md` to understand the project."*
