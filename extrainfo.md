# Extra Reference, Seed Accounts & Gotchas (`extrainfo.md`)

Important operational facts, non-obvious invariants, and gotchas for coding agents working on **EcomClubsMarketPlace**.

---

## 1. Seeded Development Accounts (`database/schema.sql`)
*(Change passwords immediately in production!)*

| Role | Email | Default Password | Scope |
| :--- | :--- | :--- | :--- |
| `super_admin` | `superadmin@campus.edu` | `Admin@123` | Global platform |
| `club_admin` | `art.admin@campus.edu` | `Club@123` | Art & Crafts (`art-and-crafts`) |
| `club_admin` | `elec.admin@campus.edu` | `Club@123` | Electronics (`electronics`) |
| `club_admin` | `fashion.admin@campus.edu` | `Club@123` | Fashion Design (`fashion-design`) |
| `customer` | `student@campus.edu` | `Student@123` | Storefront customer |

> Note: Customers sign in via `POST /api/auth/customer.php` (`action: "login"` or `"register"`). Admins sign in via `POST /api/auth/login.php`.

---

## 2. Environment Variables Reference

### Backend (`backend-php/.env`)
- `DB_HOST` — Supabase pooler host (currently in `ap-southeast-2` Sydney)
- `DB_PORT` — `5432` (Session Pooler)
- `DB_NAME` — `postgres`
- `DB_USER` — `postgres.<project-ref>`
- `DB_PASSWORD` — Supabase DB password (**never commit to Git**)
- `DB_SSLMODE` — `require`
- `JWT_SECRET` — HS256 signing key
- `JWT_TTL_SECONDS` — `86400`
- `CORS_ALLOWED_ORIGINS` — `*` for local dev, or comma-separated exact origins in production

### Frontend (`frontend-panels-ts`)
- `VITE_API_BASE_URL` — Unset in local dev (uses Vite `/api` proxy); set to backend base URL (no trailing slash) in Vercel production
- `VITE_APP_MODE` — `all` (default), `storefront`, or `admin`

---

## 3. Deployed Endpoints
- **GitHub Repo:** `https://github.com/siddardha-2006/EcomClubsMarketPlace.git` (`main` branch, pushed as `siddardha-2006`)
- **Live Render Backend:** `https://clubsmarketbackend.onrender.com`
  - Render free-tier web services sleep after inactivity; first request after idle takes ~30–50s to cold-start.

---

## 4. Critical Engineering Gotchas & Invariants

1. **Keep Storefront Monochrome & Admin Theme-Isolated:**
   - Admin panels use Tailwind `maroon` / `maroon-deep` / `maroon-tint` / `surface` tokens backed by `--brand-*` CSS variables set on `document.documentElement` by `AuthContext`.
   - Storefront components (`src/components/storefront/*`, `Storefront.tsx`) MUST use explicit hex colors (`#FFFFFF`, `#0A0A0A`, `#F7F7F7`, `#525252`, `#737373`) so club themes never affect `/`.
   - Never display theme names in club admin UI.

2. **Keep Admin Login Hidden From Storefront (`/`):**
   - Never add `/admin`, `/admin/login`, or "Admin Login" links inside Storefront navigation, footer, hero, or account views.

3. **Apache `Authorization` Header, `ETag` CORS & `$PORT` Rules (`backend-php/`):**
   - `CGIPassAuth On` MUST stay inside `<Directory /var/www/html>` (top-level causes Apache `AH00526` startup crash).
   - `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` guarantees Bearer JWT tokens reach PHP under Apache.
   - `backend-php/index.php` exists specifically so `GET /` returns `200 OK` JSON instead of Apache `403 Forbidden`.
   - `cors.php` explicitly allows `If-None-Match` and exposes `ETag` so conditional `304` checks work cross-origin from Vercel to Render.

4. **ProductModal Form Reset Invariant (`ProductModal.tsx`):**
   - Never pass an inline default `= []` array literal to props included in a `useEffect` dependency array (`EMPTY_CLUBS` must be used), and keep form-reset dependencies strictly at `[isOpen, product?.id]` so typing inside Club Admin never clears inputs.

5. **Fullscreen & Browser Limits (`Storefront.tsx` & `index.css`):**
   - Standard browsers block `requestFullscreen()` on open/reload before any user gesture; `Storefront.tsx` retries on genuine `click`/`keydown` events until entered once per visit, and `manifest.webmanifest` (`display: fullscreen`) provides true fullscreen for installed mobile Home Screen launches.
   - Keep `.sf-sticky-header`, `.sf-sticky-catalog-bar`, and `.sf-bottom-nav` tied to `--sf-fs-top`/`--sf-fs-side`/`--sf-fs-bottom` so fullscreen padding frames all 4 sides cleanly.

6. **Database Latency (`ap-southeast-2` ~430ms RTT) & Connection Pooling:**
   - Remote Supabase queries have noticeable network roundtrip time from India/US local dev.
   - Keep reads consolidated in single PostgreSQL `json_build_object` / `json_agg` queries (like `public/storefront.php`, `admin/clubs.php`, `admin/users.php`, `admin/categories.php`) rather than issuing multiple sequential roundtrips.
   - `backend-php/config/db.php` sets `PDO::ATTR_PERSISTENT` via `DB_PERSISTENT` env (defaulting to `false`) because Supabase Session Pooler (`5432`) caps concurrent slots (`pool_size: 15`) and persistent multi-worker PHP/Render connections can trigger `EMAXCONNSESSION`.
   - If you ever switch Supabase from Session Pooler (`5432`) to Transaction Pooler (`6543`), ensure `PDO::ATTR_EMULATE_PREPARES => true` and keep `DB_PERSISTENT=false`.

7. **Order Status, Tracking & Delivery Restrictions:**
   - Valid statuses: `placed`, `confirmed`, `preparing`, `ready_for_pickup`, `shipped`, `completed`, `cancelled`.
   - `outside_campus` deliveries are **currently restricted** in both UI (`BagView.tsx`, `OrdersView.tsx`) and API (`backend-php/api/orders/customer.php` returns `422` `"Out of campus deliveries are currently not available."`). Historical `outside_campus` orders remain viewable in My Orders & Club Orders.
   - Club admins **must** provide a valid `http(s)` `delivery_tracking_url` before setting an `outside_campus` order to `shipped`.
   - Cancelling a non-cancelled order atomically restores `order_items.quantity` to `products.stock_quantity`.

8. **Currency & Git Author Invariants:**
   - All frontend prices use INR `₹` (`en-IN` 2-decimal formatting).
   - Repo-local Git config is pinned to `siddardha-2006 <242771672+siddardha-2006@users.noreply.github.com>` so commits attribute to `siddardha-2006`.

9. **Google Drive Image Rules:**
   - Drive links must be file links shared as *Anyone with the link → Viewer*; `/folders/` links are rejected cleanly.
   - Always wire `onError={handleDriveImageError}` alongside normalized URLs (`https://drive.google.com/thumbnail?id=<ID>&sz=w1200`).
