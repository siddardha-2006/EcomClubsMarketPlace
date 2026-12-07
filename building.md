# Build, Local Run & Deployment Guide (`building.md`)

Step-by-step instructions for running locally, verifying builds, and deploying updates to GitHub, Render, and Vercel.

---

## 1. Prerequisites
- **PHP 8.1+** with `pdo_pgsql` enabled (`php -m | grep pdo_pgsql`)
- **Node.js 18+** and `npm`
- **PostgreSQL client (`psql`)** (optional, for running SQL migrations directly)
- **Git** and **GitHub CLI (`gh`)**

---

## 2. Local Development Setup

### A. Database Schema (`database/schema.sql`)
Run against your Supabase PostgreSQL connection string whenever schema changes are introduced (the script uses `IF NOT EXISTS` and `ON CONFLICT` so it is idempotent):
```bash
psql "<SUPABASE_POOLER_CONNECTION_STRING>" -f database/schema.sql
```

### B. Backend Environment (`backend-php/.env`)
Copy [backend-php/.env.example](file:///Users/anjalisimmalapudi/EcomClubs/backend-php/.env.example) to `backend-php/.env` and populate:
- `DB_HOST`, `DB_PORT=5432`, `DB_NAME=postgres`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE=require`
- `JWT_SECRET` (random 32+ char string) and `JWT_TTL_SECONDS=86400`
- `CORS_ALLOWED_ORIGINS=http://localhost:5173`

### C. Start Local Backend & Frontend
Use **`PHP_CLI_SERVER_WORKERS=6`** so concurrent React requests do not serialize in PHP's built-in server:

```bash
# Terminal 1 — PHP API on :8000
PHP_CLI_SERVER_WORKERS=6 php -S localhost:8000 -t backend-php
```

```bash
# Terminal 2 — Vite + React + TS on :5173 (proxies /api -> :8000)
cd frontend-panels-ts
npm install
npm run dev
```

Local entry URLs:
- **Public Storefront:** `http://localhost:5173/`
- **Customer Account / Sign In:** `http://localhost:5173/login`
- **Admin Portal Login (Super Admin & Club Admin):** `http://localhost:5173/admin/login`

---

## 3. Linting & Build Verification
Run after backend or frontend edits before committing:

```bash
# PHP syntax check across all PHP files
find backend-php -name "*.php" -print0 | xargs -0 -n 1 php -l

# Frontend TypeScript check + production Vite bundle
cd frontend-panels-ts && npm run build
```

---

## 4. Production Deployment Architecture

### A. Backend API on Render (`backend-php/`)
1. Connect GitHub repo `siddardha-2006/EcomClubsMarketPlace` → **Web Service**.
2. **Root Directory:** `backend-php`
3. **Runtime:** `Docker` (uses [backend-php/Dockerfile](file:///Users/anjalisimmalapudi/EcomClubs/backend-php/Dockerfile))
4. **Environment Variables:** `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE=require`, `JWT_SECRET`, `JWT_TTL_SECONDS=86400`, `CORS_ALLOWED_ORIGINS=<comma-separated Vercel URLs>`.
5. Verify live health:
   - `GET https://<render-service>.onrender.com/` → `200 OK`
   - `GET https://<render-service>.onrender.com/api/public/storefront.php` → `200 OK` JSON

*(Fly.io alternative: run `cd backend-php && fly launch --no-deploy`, ensure `internal_port = 8000` in `fly.toml`, set secrets with `fly secrets set`, then `fly deploy`.)*

### B. Storefront on Vercel (Project 1)
- **Root Directory:** `frontend-panels-ts`
- **Framework Preset:** `Vite` (`npm run build`, output `dist`)
- **Env Vars:**
  - `VITE_API_BASE_URL=https://clubsmarketbackend.onrender.com`
  - `VITE_APP_MODE=storefront`

### C. Admin Panel on Vercel (Project 2)
- **Root Directory:** `frontend-panels-ts`
- **Framework Preset:** `Vite` (`npm run build`, output `dist`)
- **Env Vars:**
  - `VITE_API_BASE_URL=https://clubsmarketbackend.onrender.com`
  - `VITE_APP_MODE=admin`

### D. Update Backend CORS
Set `CORS_ALLOWED_ORIGINS` on Render to both exact Vercel origins (no trailing slashes, no spaces):
```env
CORS_ALLOWED_ORIGINS=https://<storefront>.vercel.app,https://<admin>.vercel.app
```

---

## 5. Git Workflow
```bash
git status
git add .
git commit -m "<message>"
git push origin main
```
Ensure `backend-php/.env`, `.env`, `node_modules/`, and `dist/` never appear in `git status` before committing.
