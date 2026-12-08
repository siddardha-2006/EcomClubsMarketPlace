# How the System Works (`working.md`)

Detailed technical walkthrough of runtime flows across React, PHP 8, and Supabase PostgreSQL.

---

## 1. Authentication & Dual-Session Storage
The frontend maintains **two isolated auth sessions** in `localStorage` so signing in as a customer on the Storefront never collides with an admin session during local or combined runs:

| Session Type | Storage Keys (`apiClient.ts`) | Endpoint | Guard Helper (`auth_guard.php`) |
| :--- | :--- | :--- | :--- |
| **Customer** | `campus_club_customer_jwt`, `campus_club_customer_user` | `/api/auth/customer.php` (Email or Mobile + password sign-in; mandatory unique `phone` on sign-up) | `requireAuth(['customer'])` |
| **Admin (`super_admin` / `club_admin`)** | `campus_club_jwt`, `campus_club_user` | `/api/auth/login.php` | `requireAuth(['super_admin'])` / `requireAuth(['club_admin'])` |

- Tokens are **HS256 JWTs** signed with `JWT_SECRET` (default TTL `JWT_TTL_SECONDS=86400`), carrying `{ user_id, role, club_id, iat, exp }`.
- On every protected request, `requireAuth()` verifies signature & expiration **and** re-checks the `users` table (`is_active = TRUE`) and `clubs.is_active` so deactivated accounts or disabled clubs lose access immediately.
- In `apiClient.ts`:
  - `request()` attaches `Authorization: Bearer <TOKEN_STORAGE_KEY>` and dispatches `window` event `campus-auth-expired` on HTTP `401`, triggering `AuthContext.logout()`.
  - `customerRequest()` attaches `Authorization: Bearer <CUSTOMER_TOKEN_STORAGE_KEY>` and handles customer session refresh via `fetchCurrentCustomer()`.

---

## 2. Dynamic Club Theme Engine
Defined in `frontend-panels-ts/src/utils/clubTheme.ts`, `frontend-panels-ts/tailwind.config.js`, and `frontend-panels-ts/src/index.css`:
- `tailwind.config.js` maps `maroon`, `maroon-deep`, `maroon-tint`, and `surface` to `rgb(var(--brand-*) / <alpha-value>)`.
- `AuthContext.tsx` calls `resolvePanelTheme(user)` + `applyPanelTheme(theme)` whenever the admin user changes:
  - `super_admin` or logged-out (`Login.tsx`) → `SUPER_ADMIN_THEME` (Maroon `#800000` & White).
  - `club_admin` → matches `user.club_slug` against `SLUG_THEMES` (`art-and-crafts`, `electronics`, `fashion-design`), then keyword rules (`DYNAMIC_CLUB_PALETTES`), or deterministic hash palette.
- Storefront components (`src/components/storefront/*` and `Storefront.tsx`) use explicit monochrome hex values (`#FFFFFF`, `#0A0A0A`, `#F7F7F7`, `#525252`, `#737373`) so `--brand-*` variables never leak into `/`.

---

## 3. Public Storefront Data, Caching, Auto-Sync & Multi-Filter Drawer
1. **Single-Roundtrip Storefront Fetch + `ETag` (`backend-php/api/public/storefront.php`):**
   - Executes one PostgreSQL `json_build_object` query returning `{ clubs, categories, products }` for active clubs and `'published'` products.
   - Computes `ETag: "<md5>"`, sets `Cache-Control: public, max-age=0, must-revalidate`, and responds `304 Not Modified` when `If-None-Match` matches (`cors.php` allows `If-None-Match` and exposes `ETag`).
2. **Instant `localStorage` SWR + Automatic Live Sync (`Storefront.tsx` & `apiClient.ts`):**
   - Reads `localStorage.getItem('campus_clubs_storefront_swr_v2')` immediately on mount so returning users see cached products/clubs/categories instantly across tab closes.
   - `fetchPublicStorefrontConditional` sends `If-None-Match` (`cache: 'no-cache'`). React polls every `20s` while `document.visibilityState === 'visible'` and also revalidates silently on `visibilitychange`, `focus`, and `online` events, updating products in place and displaying a toast when new drops appear.
3. **Bag & Wishlist Persistence (`Storefront.tsx`):**
   - `bag` persists to `localStorage` (`campus_clubs_storefront_bag_v1`) and clamps quantities / prunes sold-out items against fresh product syncs.
   - `wishlistIds` persists to `localStorage` (`campus_clubs_storefront_wishlist_v1`).
4. **Carousels, Filter Side Panel & Fullscreen Framing:**
   - `FeaturedCategoriesStrip.tsx` uses a `requestAnimationFrame` float accumulator to scroll smoothly across a duplicated track while seamlessly wrapping manual swipes/drags (`scrollLeft >= scrollWidth / 2`).
   - `StorefrontHero.tsx` auto-swipes every `2.6s` and supports touch-swipe (`touch-pan-y` axis lock) + pointer drag gestures.
   - `CatalogView.tsx` stages multi-category/club/subcategory edits inside a slide-over drawer until **Confirm** is pressed, alongside client-side sorting and `Saved` wishlist filtering.
   - Fullscreen state (`.sf-fullscreen-active`, `:fullscreen`, `@media (display-mode: fullscreen)`) drives `--sf-fs-top`, `--sf-fs-side`, and `--sf-fs-bottom` CSS tokens so sticky headers, catalog bars, and `BottomTabNav` sit inside a 4-sided bordered frame clear of phone notches/cutouts.

---

## 4. Google Drive Multi-Image Pipeline
1. **Backend (`backend-php/services/ImageUrlHelper.php`) & Frontend (`frontend-panels-ts/src/utils/driveImage.ts`):**
   - Parses `drive.google.com/file/d/<ID>/view`, `/d/<ID>`, `?id=<ID>`, and `lh3.googleusercontent.com/d/<ID>`.
   - Rejects `/folders/` URLs.
   - Normalizes valid Drive links to `https://drive.google.com/thumbnail?id=<ID>&sz=w1200`.
2. **Error Fallback (`handleDriveImageError`):**
   - Attached to product, club logo, and avatar `<img>` tags; if `thumbnail?id=...` fails, tries fallback `lh3.googleusercontent.com` / `uc?export=view` before marking the image broken.

---

## 5. End-to-End Order & Tracking Flow
1. **Checkout (`BagView.tsx` → `Storefront.tsx` → `POST /api/orders/customer.php`):**
   - Customer selects `in_campus` with mandatory `contact_phone` (pre-filled from customer's registered `phone` and normalized to 10–15 digits for calling during delivery) & optional `campus_pickup_note`. Selecting `outside_campus` displays `"Out of campus deliveries are currently not available"` and disables checkout; `POST /api/orders/customer.php` also rejects `outside_campus` with HTTP `422`.
   - Password fields across Customer Auth (`AccountView.tsx`), Admin Login (`Login.tsx`), and Club Coordinator creation (`ManageClubs.tsx`) include `Eye`/`EyeOff` Show/Hide Password toggles.
   - Backend begins a DB transaction, locks requested `products` rows (`FOR UPDATE`), verifies `published`, `c.is_active`, and `stock_quantity >= quantity`, groups items by `club_id`, creates one `orders` row (`CC-XXXXXX`) + `order_items` per club, and decrements `products.stock_quantity`.
2. **Customer Tracking & Adjustment (`OrdersView.tsx` → `PATCH /api/orders/customer.php`):**
   - Displays **My Orders** with a collapsible **Order Tracking** dropdown (`openTrackingIds`) revealing the 5-step progress tracker tailored to `delivery_type`:
     - `in_campus`: `placed` → `confirmed` → `preparing` → `ready_for_pickup` → `completed`.
     - `outside_campus` (existing orders): `placed` → `confirmed` → `preparing` → `shipped` → `completed` + prominent **Track Delivery** button opening `delivery_tracking_url`.
   - While `status === 'placed'`, customer can adjust `in_campus` pickup note and phone (`outside_campus` selection displays the unavailable notice and blocks `PATCH` with HTTP `422`).
3. **Club Maintenance (`ClubOrders.tsx` → `GET / PATCH /api/club/orders.php`):**
   - Club admins see only orders where `o.club_id = $auth['club_id']`.
   - Updating status to `shipped` on an `outside_campus` order requires a valid `http(s)` `delivery_tracking_url` (validated via `OrderService::validateDeliveryTrackingUrl()`, returning `422` if missing/invalid).
   - Transitioning an order into `cancelled` (from non-cancelled) atomically adds `order_items.quantity` back to `products.stock_quantity`.

---

## 6. Cross-Origin Production Connectivity (Render + Vercel)
- **Production API URL:** [apiClient.ts](file:///Users/anjalisimmalapudi/EcomClubs/frontend-panels-ts/src/api/apiClient.ts#L23) reads `VITE_API_BASE_URL`; when unset in local Vite dev, requests go to `/api/*` and [vite.config.ts](file:///Users/anjalisimmalapudi/EcomClubs/frontend-panels-ts/vite.config.ts#L6-L13) proxies them to `http://localhost:8000`.
- **CORS (`backend-php/config/cors.php`):** Reads `CORS_ALLOWED_ORIGINS` (comma-separated URLs or `*`), reflects matching `Origin` header, sets `Vary: Origin`, and terminates `OPTIONS` preflight with `204`.
- **Apache Header Preservation (`backend-php/Dockerfile`):** Enables `mod_rewrite`, `mod_headers`, `mod_setenvif` plus `<Directory /var/www/html> CGIPassAuth On </Directory>` and `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` so JWT Bearer tokens pass into PHP cleanly on Render/Fly.io.
