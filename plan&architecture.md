# System Plan & Architecture (`plan&architecture.md`)

Complete architectural blueprint of **Campus Club E-Commerce (`EcomClubsMarketPlace`)** across database, PHP REST API, frontend SPA modes, and cloud deployment topology.

---

## 1. High-Level Deployment Topology

```text
  [ Vercel Project 1: Storefront ]         [ Vercel Project 2: Admin Panel ]
    frontend-panels-ts/ (VITE_APP_MODE=      frontend-panels-ts/ (VITE_APP_MODE=
    storefront) + vercel.json                admin) + vercel.json
                 \                                      /
                  \--- HTTPS JSON + Bearer JWT --------/
                                    |
                                    v
             [ Render / Fly.io: Docker PHP 8.3 + Apache ]
               backend-php/Dockerfile -> clubsmarketbackend.onrender.com
               CORS_ALLOWED_ORIGINS=<storefront>,<admin>
                                    |
                                    v
             [ Supabase PostgreSQL (ap-southeast-2) ]
               database/schema.sql (PDO pdo_pgsql + SSL)
```

---

## 2. Repository Layout

```text
EcomClubs/
├── .gitignore
├── README.md
├── readmeforecom.md                      # Original Phase 1 spec doc
├── memory.md                            # Chronological work & conversation log
├── requirements.md                      # Functional, UI, security & tracking requirements
├── working.md                           # Runtime data, auth, theme & order flows
├── plan&architecture.md                 # Architecture, DB schema, API & routes map
├── building.md                          # Local setup, build, test & deployment runbook
├── extrainfo.md                         # Seed accounts, env vars, gotchas & invariants
├── database/
│   └── schema.sql                       # Idempotent Postgres DDL, triggers & seed data
├── backend-php/
│   ├── Dockerfile                       # php:8.3-apache + pdo_pgsql + opcache + gzip + Auth header pass
│   ├── .dockerignore                    # Excludes .env and .DS_Store
│   ├── .env.example                     # DB_*, JWT_*, CORS_ALLOWED_ORIGINS template
│   ├── index.php                        # Root JSON health/status response (200 OK)
│   ├── config/
│   │   ├── cors.php                     # .env loader, CORS headers (+ If-None-Match / ETag), jsonResponse/jsonError
│   │   └── db.php                       # Persistent PDO Postgres singleton (getDbConnection)
│   ├── middleware/
│   │   └── auth_guard.php               # HS256 JWT issue/verify + requireAuth(roles)
│   ├── services/
│   │   ├── ImageUrlHelper.php           # Drive link parsing/normalization
│   │   ├── OrderService.php             # Order hydration, URL validator, CC-XXXXXX generator
│   │   └── ProductService.php           # Global & club-scoped product CRUD
│   └── api/
│       ├── public/storefront.php        # Public catalog + ETag / 304 conditional responses
│       ├── auth/{login.php, customer.php}
│       ├── orders/customer.php
│       ├── club/{profile.php, products.php, orders.php}
│       └── admin/{clubs.php, users.php, categories.php, products.php}
└── frontend-panels-ts/
    ├── public/
    │   └── manifest.webmanifest         # PWA fullscreen manifest (display: fullscreen)
    ├── vercel.json                      # BrowserRouter SPA rewrite -> /index.html
    ├── .env.example                     # VITE_API_BASE_URL & VITE_APP_MODE template
    ├── package.json                     # React 18, react-router-dom 6, Tailwind 3, Lucide, TS 5
    ├── tailwind.config.js               # RGB CSS-var brand tokens + serif/sans fonts
    ├── vite.config.ts                   # Dev port 5173 + /api -> localhost:8000 proxy
    └── src/
        ├── App.tsx                      # Mode-aware Router (all | storefront | admin)
        ├── api/apiClient.ts             # Typed API client (+ conditional ETag storefront fetch)
        ├── context/AuthContext.tsx      # Admin JWT session + dynamic theme injection
        ├── types/models.ts              # Shared TypeScript interfaces
        ├── utils/{clubTheme.ts, driveImage.ts}
        ├── components/
        │   ├── common/{ConfirmDialog, Loader3D, ProductTable, ProtectedRoute}.tsx
        │   ├── forms/ProductModal.tsx
        │   ├── layout/{AdminShell, Sidebar, TopHeader}.tsx
        │   └── storefront/{AccountView, BagView, BottomTabNav, CatalogView, ClubSquareCard, ClubsView, FeaturedCategoriesStrip, OrdersView, ProductCard, ProductDetailModal, StorefrontFooter, StorefrontHeader, StorefrontHero, types}.tsx
        └── pages/
            ├── Storefront.tsx           # Monochrome public storefront SPA
            ├── Login.tsx                # Maroon & White admin portal login
            ├── club-admin/{ClubProducts.tsx, ClubOrders.tsx}
            └── super-admin/{SuperDashboard, ManageClubs, ManageUsers, ManageCategories, AllProducts}.tsx
```

---

## 3. Database Schema (`database/schema.sql`)

- **`clubs`**: `id` (UUID PK), `name` (unique), `slug` (unique), `description`, `logo_url`, `is_active`, timestamps.
- **`users`**: `id` (UUID PK), `full_name`, `email` (unique), `phone` (`VARCHAR(20) NULL`, partial unique index `idx_users_phone_unique` on normalized 10–15 digit numbers), `password_hash` (`crypt(..., gen_salt('bf', 10))` / `password_hash`), `role` (`super_admin | club_admin | customer`), `club_id` (FK `clubs` — required iff `club_admin`), `avatar_url`, `is_active`, timestamps.
- **`categories`**: `id` (UUID PK), `name` (unique), `slug` (unique), `subcategories` (`JSONB` array), `is_active`, `sort_order`, timestamps.
- **`products`**: `id` (UUID PK), `club_id` (FK `clubs` cascade), `category_id` (FK `categories` set null), `subcategory`, `title`, `slug` (unique per `club_id`), `description`, `price` (`>= 0`), `stock_quantity` (`>= 0`), `status` (`draft | published | archived`), `thumbnail_url`, `image_urls` (`JSONB`), `is_spotlight`, `is_highlighted`, `created_by` (FK `users`), timestamps.
- **`orders`**: `id` (UUID PK), `order_number` (`CC-XXXXXX` unique), `user_id` (FK `users` cascade), `club_id` (FK `clubs` cascade), `delivery_type` (`in_campus | outside_campus`), `status` (`placed | confirmed | preparing | ready_for_pickup | shipped | completed | cancelled`), `total_amount`, `shipping_address`, `contact_phone`, `campus_pickup_note`, `delivery_tracking_url`, `courier_name`, `club_notes`, timestamps.
- **`order_items`**: `id` (UUID PK), `order_id` (FK `orders` cascade), `product_id` (FK `products` set null), `product_title`, `thumbnail_url`, `unit_price`, `quantity`.
- Triggers: `set_updated_at()` updates `updated_at` automatically on `clubs`, `users`, `categories`, `products`, and `orders`.

---

## 4. Backend REST API Surface (`backend-php/`)

| Endpoint | Methods | Required Role | Purpose |
| :--- | :--- | :--- | :--- |
| `/` (`index.php`) | `GET` | Public | Root health & service JSON |
| `/api/public/storefront.php` | `GET` | Public | Single-query active clubs, categories, and published products |
| `/api/auth/login.php` | `POST`, `GET` | Public (`POST`), Admin (`GET`) | Super Admin / Club Admin login & session verify |
| `/api/auth/customer.php` | `POST`, `GET`, `PATCH` | Public (`POST` register/login), `customer` (`GET`/`PATCH`) | Customer account auth (Email or Mobile + password, mandatory unique `phone` on sign-up) & profile/`phone`/`avatar_url` update |
| `/api/orders/customer.php` | `GET`, `POST`, `PATCH` | `customer` | List own orders, stock-locked checkout (split per club), adjust `placed` delivery details |
| `/api/club/profile.php` | `GET`, `PATCH` | `club_admin` | View & update own club `logo_url` and `description` |
| `/api/club/products.php` | `GET`, `POST`, `PUT`, `DELETE` | `club_admin` | Club-scoped product CRUD via `ProductService` |
| `/api/club/orders.php` | `GET`, `PATCH` | `club_admin` | Club-scoped order fulfillment, tracking URL enforcement (`shipped`), stock restore (`cancelled`) |
| `/api/admin/clubs.php` | `GET`, `POST`, `PATCH` | `super_admin` | List clubs + stats, create club + coordinator, toggle active/logo |
| `/api/admin/users.php` | `GET`, `PATCH` | `super_admin` | List customers/admins/clubs, toggle `is_active` |
| `/api/admin/categories.php` | `GET`, `POST`, `PATCH` | `super_admin` or `club_admin` (`GET`), `super_admin` (`POST`/`PATCH`) | Category & subcategory directory management |
| `/api/admin/products.php` | `GET`, `POST`, `PUT`, `DELETE` | `super_admin` | Global cross-club product CRUD + spotlight/highlight curation |

---

## 5. Frontend Route Modes (`frontend-panels-ts/src/App.tsx`)

Controlled by `VITE_APP_MODE`:
- **`all`** (default for local development): Serves Storefront (`/`, `/login`) **and** unlinked Admin Portal (`/admin/login`, `/super-admin/*`, `/club-admin/*`).
- **`storefront`** (Vercel Storefront deployment): Serves `/` (`Storefront`) and `/login` (`Storefront` `account` tab); `*` redirects to `/`.
- **`admin`** (Vercel Admin deployment): `/` and `/admin` redirect to `/admin/login`; serves `/admin/login`, `/super-admin`, `/super-admin/clubs`, `/super-admin/users`, `/super-admin/categories`, `/super-admin/products`, `/club-admin`, and `/club-admin/orders`.

---

## 6. Recommended Future Roadmap Ideas
- **Payment Integration:** Add Razorpay / Stripe / campus payment gateway verification before confirming `placed` orders (currently orders act as direct placement / cash-or-pickup coordination).
- **Email / Push Notifications:** Notify customers on status updates (`confirmed`, `ready_for_pickup`, `shipped`) and notify club admins when new orders arrive.
- **Automated Tests & CI:** Add GitHub Actions running `npm run build` and PHP lint/API integration smoke tests on PRs.
- **Image Asset Caching / Uploads:** Optionally add direct Cloudinary/Supabase Storage uploads while preserving the Google Drive fallback pipeline.
