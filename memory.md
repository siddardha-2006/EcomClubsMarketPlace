# Project Memory & Work History (`memory.md`)

Chronological record of conversations, architectural decisions, bug fixes, and implemented features completed for **Campus Club E-Commerce (`EcomClubsMarketPlace`)** so any future coding agent has complete context.

> **Repository:** `https://github.com/siddardha-2006/EcomClubsMarketPlace.git` (`main`)  
> **Last Updated:** 2026-12-08

---

## 1. Phase 1 — Backend, Database, Admin Panels & Media Pipeline
- **Initial Foundation:** Built the core PostgreSQL schema (`database/schema.sql`), PHP 8 REST API (`backend-php/`), and React + TypeScript + Tailwind admin panels (`frontend-panels-ts/`) with Maroon (`#800000`) & White styling, HS256 JWT authentication (`middleware/auth_guard.php`), Super Admin (`/super-admin`) and Club Admin (`/club-admin`) dashboards, and strict `club_id` isolation.
- **3D UI Clarification:** Updated the codebase so "3D elements" meant lightweight pure CSS 3D UI accents (rotating 3D cube loader in `Loader3D.tsx`, 3D tilt/card depth in forms/cards) rather than `.glb`/Three.js 3D product models, removing `model_glb_url`.
- **Zero-Cost Multi-Image Google Drive Pipeline:** Replaced cloud file storage with multi-image URL support (`thumbnail_url` + `image_urls` JSONB array, up to 10 images per product). Added Google Drive share link validation and normalization in `backend-php/services/ImageUrlHelper.php` and `frontend-panels-ts/src/utils/driveImage.ts`.
- **Supabase PostgreSQL Connection:** Connected `backend-php/.env` to the live Supabase PostgreSQL pooler (`aws-0-ap-southeast-2.pooler.supabase.com:5432`) and applied `database/schema.sql` via `psql`.

---

## 2. Per-Club Dynamic Admin Themes
- **Club Color Palettes (`clubTheme.ts`, `AuthContext.tsx`):** Updated the Club Admin panels so each club renders in its own tailored theme palette (e.g., Artisan Terracotta for Art & Crafts, Circuit Cobalt for Electronics, Atelier Plum for Fashion Design, plus keyword/hash palettes for newly created clubs) while keeping `/admin/login` and all `/super-admin/*` views strictly in Maroon & White (`#800000`).
- **Tailwind CSS Variable Fix:** Initially theme names changed in state while CSS colors stayed maroon; fixed `tailwind.config.js` and `src/index.css` to drive `maroon`, `maroon-deep`, `maroon-tint`, and `surface` through RGB CSS custom properties (`--brand-primary`, `--brand-deep`, `--brand-tint`, `--brand-surface`) updated dynamically by `applyPanelTheme()`.
- **Clean UI (No Theme Labels):** Removed visible theme name badges from the admin UI per user request so themes apply seamlessly without printing theme names.

---

## 3. Public Storefront (`/`) & Customer Accounts
- **Monochrome Storefront Design:** Built the mobile-first black-and-white storefront (`#FFFFFF`, `#0A0A0A`, `#F7F7F7`) with `Cormorant Garamond` serif display headings and `Inter` sans typography, bottom tab navigation (`BottomTabNav.tsx`), smooth CSS transitions, `StorefrontHero.tsx`, `CatalogView.tsx`, `ClubsView.tsx`, `BagView.tsx`, and `ProductDetailModal.tsx`.
- **Customer Auth & Hidden Admin Portal:**
  - Extended `users.role` in `database/schema.sql` to include `'customer'` alongside `'super_admin'` and `'club_admin'`.
  - Created `backend-php/api/auth/customer.php` (`register`, `login`, `GET`, `PATCH`) and storefront `AccountView.tsx` (`/login` & Account view).
  - Removed all admin login links from the public Storefront (`/`) and moved the Admin Portal login cleanly to the unlinked `/admin/login` route (`App.tsx`).
- **Super Admin Spotlight & Highlighted Controls:** Added `is_spotlight` and `is_highlighted` boolean columns on `products`, filter/toggle controls in `ProductService.php` and `AllProducts.tsx`, and wired Spotlight items into `StorefrontHero.tsx` and Highlighted items into the Home "Highlighted Drops" section.

---

## 4. Categories, Club Logos, User Avatars & Directory Controls
- **Curated Categories & Subcategories:** Added `categories` table (`database/schema.sql`), `backend-php/api/admin/categories.php`, and `ManageCategories.tsx` seeded with:
  1. `Arts and Portraits` (`Pencil Portraits`, `Charcoal Portrait`, `Pen Art`, `Pencil Carving`, `Fabric Paintings`, `Leaf Art`, `Threadart`, `Photo Embroidery`)
  2. `Handmade Crafts` (`Pipe Cleaner Flowers`, `Crochet Flowers`, `Pipe Cleaner Keychains`, `Crochet Keychains`, `Tissue Arts`, `Embroidery Works`)
  3. `Fashion & Accessories` (`Thread Bangles`, `Thread Earrings`, `Resin Bangles`, `Resin Pendants`, `Scrunchies and Bows`, `Crochet Phone Cases`, `Customised Phone Cases`)
  4. `Cards & Paper` (`A3 Size Greeting Cards`, `A4 Size Greeting Cards`, `Polaroid Cards`, `Vintage Letters`)
  5. `Decor & Keepsakes` (`Room Decor Items`, `A4 Size Customization Frames`, `Thread Frames`, `Memory Jars`, `Resin Art`)
  6. `Others` (`Other`) + Super Admin ability to create/edit custom categories.
  - Adjusted Storefront home spacing to be cleaner and more spacious.
- **Logos, Profile Photos & Super Admin Users View:**
  - Added `clubs.logo_url` and `users.avatar_url` in PostgreSQL.
  - Created `backend-php/api/club/profile.php` so clubs can set/update their logo & description (`ClubProducts.tsx` + `Sidebar.tsx`), and allowed Super Admin to set club logos (`ManageClubs.tsx`).
  - Allowed customers to add/update their profile photo (`AccountView.tsx` + `StorefrontHeader.tsx`).
  - Created `backend-php/api/admin/users.php` and `ManageUsers.tsx` (`/super-admin/users`) so Super Admin can inspect both customers and club coordinators (and toggle active status).

---

## 5. Storefront Navigation, Multi-Filter Drawer & Performance Fixes
- **Square 2-Per-Row Club Cards:** Created `ClubSquareCard.tsx` (`aspect-square`, 2 columns per row) showcasing club logos on both Home (`Storefront.tsx`) and Clubs (`ClubsView.tsx`).
- **Multi-Category & Subcategory Filtering:** Upgraded Catalog filtering from single selection to multi-select categories and subcategories (`selectedCategorySlugs`, `selectedSubcategories`).
- **Slide-Over Filter Side Panel:** Replaced horizontally scrollable filter pills with a **Filters** button opening a slide-over side drawer (`CatalogView.tsx`) that stages changes locally and applies them on clicking **Confirm** (`Apply Filters`).
- **Local Latency Root Cause & Fixes:** Diagnosed slow local retrieval (`~430ms` network RTT per PostgreSQL query against Supabase `ap-southeast-2` Sydney + single-threaded PHP dev server serializing requests + repeated roundtrips):
  - Consolidated `public/storefront.php`, `admin/clubs.php`, `admin/categories.php`, and `admin/users.php` into single SQL `json_build_object` / `json_agg` queries.
  - Enabled `PDO::ATTR_PERSISTENT => true` in `db.php`.
  - Enabled `PHP_CLI_SERVER_WORKERS=6` for local PHP dev server runs.
  - Added `sessionStorage` stale-while-revalidate storefront caching (`STOREFRONT_CACHE_KEY`) in `Storefront.tsx`.

---

## 6. End-to-End Orders, "My Orders" & Club Fulfillment
- **Database & API:**
  - Added `orders` and `order_items` tables + `trg_orders_updated_at` in `database/schema.sql`.
  - Created `backend-php/services/OrderService.php`, `backend-php/api/orders/customer.php` (stock-locked placement, multi-club order splitting, `placed`-status delivery preference editing), and `backend-php/api/club/orders.php` (club-scoped management, mandatory `delivery_tracking_url` validation when marking `outside_campus` orders as `shipped`, stock restoration on `cancelled`).
- **Storefront & Club Admin UI:**
  - Updated `BagView.tsx` with `in_campus` vs `outside_campus` checkout selection and order submission.
  - Created `OrdersView.tsx` (**My Orders**) with separate 5-step In-Campus and Outside-Campus progress timelines, external courier tracking link buttons, and `placed`-status preference editing.
  - Wired `orders` tab into `Storefront.tsx`, `BottomTabNav.tsx`, `StorefrontHeader.tsx`, and `AccountView.tsx`.
  - Created `ClubOrders.tsx` (`/club-admin/orders`) and added **Club Orders** to `Sidebar.tsx` and `App.tsx`.
- **Verification:** Verified `npm run build` (`exit 0`) and ran a full live E2E Python API test against `http://localhost:5173/api/` + Supabase (order creation, stock `5 -> 3`, customer `in_campus -> outside_campus` edit, `422` missing tracking URL guard on `shipped`, courier tracking retrieval, stock restoration `3 -> 5` on cancel, DB cleanup).

---

## 7. Cloud Hosting Prep & GitHub Push
- **Hosting Split Decision:** Decided on **Render** (`backend-php/` via Docker) + **two separate Vercel projects** (`frontend-panels-ts/` with `VITE_APP_MODE=storefront` and `VITE_APP_MODE=admin`) + **Supabase PostgreSQL**.
- **Deployment Files Added:**
  - `backend-php/Dockerfile` (`php:8.3-apache` + `pdo_pgsql`, `CGIPassAuth On` inside `<Directory /var/www/html>`, `SetEnvIf Authorization`, dynamic `$PORT` binding) + `backend-php/.dockerignore`.
  - `backend-php/index.php` (added `200 OK` JSON root health check after Render returned Apache `403 Forbidden` on bare `/`).
  - `frontend-panels-ts/vercel.json` (SPA rewrite `/(.*) -> /index.html`).
  - `frontend-panels-ts/src/App.tsx` (`VITE_APP_MODE` support: `'all'`, `'storefront'`, `'admin'`).
- **GitHub & Render Verification:** Authenticated `gh` as `siddardha-2006`, pushed `main` (`6fb8130`) to `https://github.com/siddardha-2006/EcomClubsMarketPlace.git`, and verified live Render deployment at `https://clubsmarketbackend.onrender.com` (`/api/public/storefront.php` `200 OK`, JWT `Authorization` passthrough verified).

---

## 8. Mobile Storefront Refinement, Bug Fixes & Live Sync (2026-12-08)
- **Mobile UI Adaptation (`elanclothing.in` patterns):**
  - Updated `StorefrontHeader.tsx` with a rotating `#0A0A0A` top announcement bar, centered mobile wordmark, expandable inline search bar, and slide-out mobile navigation drawer (keeping admin routes completely hidden).
  - Updated `StorefrontHero.tsx` to a product-first full-bleed mobile hero (`lg:hidden`) with continuous `.sf-kenburns` image motion, `2.6s` auto-swipe carousel, horizontal touch-swipe & desktop pointer-drag gestures, and `.sf-slide-progress` bar.
  - Added `FeaturedCategoriesStrip.tsx` directly under Hero with `requestAnimationFrame` infinite auto-scroll plus touch-swipe, wheel, and pointer-drag support.
  - Added inline category switcher tabs (`All` + categories) to Home **New & Popular** in `Storefront.tsx`, persisted Wishlist (`campus_clubs_storefront_wishlist_v1`) across cards/modal/catalog, Catalog sorting (`featured`, `newest`, `price_asc`, `price_desc`), and `StorefrontFooter.tsx` (3-card value strip + collapsible mobile accordions).
- **Navbar Slot Reordering:**
  - `BottomTabNav.tsx`: Replaced `Bag` with **`My Orders`** (slot 4) and moved **`Profile`** (`account`, with customer avatar support) into slot 5.
  - `StorefrontHeader.tsx`: Removed Profile from the top navbar, placed **`Bag`** in Profile's slot, and moved **`Search`** into Bag's rightmost slot.
- **Collapsible My Orders Tracking Dropdown:** Updated `OrdersView.tsx` so order cards stay compact with items visible and the **Order Tracking** timeline/controls open only when the user taps the **`Order Tracking`** dropdown (`openTrackingIds`, no auto-expand on load).
- **Fullscreen Framing & Mobile Activation Fix:**
  - Added `frontend-panels-ts/public/manifest.webmanifest` (`display: "fullscreen"`) and mobile standalone meta tags in `index.html`.
  - Updated `Storefront.tsx` to attempt fullscreen on mount and retry on real `click`/`keydown` gestures until entered once per load (fixing scroll `touchend` rejection on Android Chrome), without any visible fullscreen button.
  - Added `--sf-fs-top`, `--sf-fs-side`, `--sf-fs-bottom` tokens and `.sf-fs-frame` 4-sided bezel cushions + monochrome border in `index.css` & `Storefront.tsx`, offsetting sticky header (`sf-sticky-header`), catalog bar (`sf-sticky-catalog-bar`), and `BottomTabNav` (`sf-bottom-nav`) cleanly in fullscreen.
- **Club Admin Input Bug Fix (`ProductModal.tsx`):** Fixed `clubs = []` creating a new array reference on every keystroke when omitted by `ClubProducts.tsx`, which triggered form reset on every character typed; replaced with `EMPTY_CLUBS` constant and narrowed reset dependencies to `[isOpen, product?.id]`.
- **Speed & Automatic Product Sync:**
  - Added `ETag` / `304 Not Modified` conditional validation in `storefront.php`, exposed `ETag` & allowed `If-None-Match` in `cors.php`, enabled PHP `opcache` + Apache `mod_deflate` (`gzip`) in `backend-php/Dockerfile`, and added Drive `preconnect` tags in `index.html`.
  - Upgraded `Storefront.tsx` SWR cache (`campus_clubs_storefront_swr_v2`) from `sessionStorage` to `localStorage` and added `fetchPublicStorefrontConditional` (`apiClient.ts`) with `20s` visible-tab polling + `visibilitychange`/`focus`/`online` background sync and new-drop toasts.
- **Rupee Currency Switch & Git Author Fix:** Replaced all `$` money symbols with `₹` (`en-IN` formatting) in `components/storefront/types.ts`, `ProductModal.tsx`, and `ProductTable.tsx`; configured repo-local Git identity (`siddardha-2006 <242771672+siddardha-2006@users.noreply.github.com>`) so commits attribute to `siddardha-2006`.
- **Outside-Campus Delivery Temporary Restriction:** Added explicit `"Out of campus deliveries are currently not available"` notice & submission lock when selecting `outside_campus` in `BagView.tsx` and `OrdersView.tsx`, and enforced HTTP `422` in `backend-php/api/orders/customer.php` (`POST` & `PATCH`).
- **Mandatory Mobile Number, Email/Mobile Sign-In & Show Password:** Added `users.phone` column + partial unique index `idx_users_phone_unique` in `database/schema.sql`, `normalizeMobileNumber()` in `backend-php/middleware/auth_guard.php`, mandatory unique mobile number on customer registration, Email-or-Mobile (`identifier`) sign-in + profile `phone` editing in `backend-php/api/auth/customer.php`, mandatory `contact_phone` for delivery calls in `POST`/`PATCH /api/orders/customer.php`, Super Admin phone search/display (`admin/users.php`, `ManageUsers.tsx`), `Eye`/`EyeOff` show-password toggles in `AccountView.tsx`, `Login.tsx`, and `ManageClubs.tsx`, and defaulted `PDO::ATTR_PERSISTENT` to `false` (`DB_PERSISTENT` env) in `backend-php/config/db.php` to avoid exhausting Supabase Session Pooler slots.
