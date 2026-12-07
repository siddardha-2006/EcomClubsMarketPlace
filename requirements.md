# Product & System Requirements (`requirements.md`)

Consolidated functional, design, security, and operational requirements for **Campus Club E-Commerce (`EcomClubsMarketPlace`)**.

---

## 1. User Roles & Access Control
1. **Customer (`customer` role)**
   - Can browse clubs, categories, products, and spotlight/highlighted drops without logging in.
   - Can register/sign in on the Storefront (`/login` or Account tab), update their name and profile photo (`avatar_url`), manage a pickup/shopping bag, place orders, edit delivery details while an order is still in `placed` status, and track orders in **My Orders**.
   - Must **never** see links to admin panels on the Storefront (`/`).
2. **Club Admin / Coordinator (`club_admin` role)**
   - Must belong to exactly one club (`club_id IS NOT NULL`).
   - Can manage **only** their own club's profile (`logo_url`, `description`), products (`/club-admin`), and incoming orders (`/club-admin/orders`).
   - Backend must derive `club_id` strictly from the verified JWT (`requireAuth(['club_admin'])`), never trusting client-supplied `club_id` overrides.
3. **Super Admin (`super_admin` role)**
   - Global authority (`club_id IS NULL`): manage clubs & coordinators (`/super-admin/clubs`), view/toggle all users across customers and coordinators (`/super-admin/users`), manage categories & subcategories (`/super-admin/categories`), manage all clubs' products (`/super-admin/products`), and toggle `is_spotlight` / `is_highlighted` placement.

---

## 2. Public Storefront Requirements (`/`)
- **Theme & Typography:** Strict monochrome black-and-white (`#FFFFFF`, `#0A0A0A`, `#F7F7F7`), editorial aesthetic (`Cormorant Garamond` serif + `Inter` sans) — club admin color themes must **never** bleed into `/`.
- **Mobile-First Navigation:** Sticky top bar (`StorefrontHeader`) + fixed bottom tab navigation (`BottomTabNav`: Home, Catalog, Clubs, Bag, My Orders) with smooth transitions (`sf-tab-enter`).
- **Home Page:** Concise platform introduction + Spotlight hero (`is_spotlight` products) + spacious **Highlighted Drops** (`is_highlighted` products) + **Browse by Category** index + **Active Campus Clubs** square grid.
- **Clubs Section:** Square club cards (`ClubSquareCard`), **2 cards per row**, prominently showing club logos (`logo_url`) and clicking through to that club's catalog items.
- **Catalog Filtering:**
  - Multi-select category and subcategory filters + club filter + search bar.
  - Categories/subcategories live inside a **slide-over Filter Side Panel** opened by a `Filters` button and applied when the user clicks **Confirm** (without horizontally dragging long pill lists).
- **Hidden Admin Login:** Admin login lives at `/admin/login` (or on a separate Vercel Admin domain when `VITE_APP_MODE=admin`) and is unlinked from Storefront UI components.

---

## 3. Admin Panel Requirements (`/super-admin/*` & `/club-admin/*`)
- **Super Admin Visual Theme:** Locked to **Maroon (`#800000`) & White (`#FFFFFF`)** across `/admin/login` and `/super-admin/*`.
- **Club Admin Visual Theme:** Dynamically switches CSS theme variables (`--brand-primary`, `--brand-deep`, `--brand-tint`, `--brand-surface`) to each club's color palette, **without displaying theme names** in the UI.
- **3D UI Accents:** Lightweight CSS 3D loading cubes (`Loader3D.tsx`) and subtle 3D card/preview depth during forms/loading (no Three.js or 3D `.glb` product models).
- **Free Image Hosting:** Product images, club logos, and user profile photos accept **Google Drive file share links** (shared as *Anyone with the link → Viewer*) or direct `http(s)` image URLs — no paid cloud object storage bucket required. Multiple images (`1..10`) per product are supported; Google Drive folder links must be rejected with a helpful error.

---

## 4. Category Taxonomy Requirements
- Pre-seeded default categories & subcategories:
  - **Arts and Portraits:** Pencil Portraits, Charcoal Portrait, Pen Art, Pencil Carving, Fabric Paintings, Leaf Art, Threadart, Photo Embroidery
  - **Handmade Crafts:** Pipe Cleaner Flowers, Crochet Flowers, Pipe Cleaner Keychains, Crochet Keychains, Tissue Arts, Embroidery Works
  - **Fashion & Accessories:** Thread Bangles, Thread Earrings, Resin Bangles, Resin Pendants, Scrunchies and Bows, Crochet Phone Cases, Customised Phone Cases
  - **Cards & Paper:** A3 Size Greeting Cards, A4 Size Greeting Cards, Polaroid Cards, Vintage Letters
  - **Decor & Keepsakes:** Room Decor Items, A4 Size Customization Frames, Thread Frames, Memory Jars, Resin Art
  - **Others:** Other (fallback when no specific category fits)
- Super Admin must be able to add and manage additional categories and subcategories dynamically.

---

## 5. Order Placement & Tracking Requirements
- **Multi-Club Bag Splitting:** Placing an order with items from multiple clubs automatically groups items by `club_id` and creates one order per fulfilling club.
- **Stock Integrity:** Order creation uses PostgreSQL row-level locking (`FOR UPDATE`) to ensure `status = 'published'` and `stock_quantity >= quantity`, decrementing stock atomically. Cancelling an order restores `stock_quantity`.
- **Two Delivery Modes (`delivery_type`):**
  1. **`in_campus`**: 5-step campus timeline (`placed` → `confirmed` → `preparing` → `ready_for_pickup` → `completed`) with `campus_pickup_note` and `contact_phone`.
  2. **`outside_campus`**: 5-step courier timeline (`placed` → `confirmed` → `preparing` → `shipped` → `completed`) with `shipping_address`, `contact_phone`, `courier_name`, and external **`delivery_tracking_url`**.
- **Customer Adjustment Window:** While an order is in `placed` status, the customer can switch between `in_campus` and `outside_campus` and update shipping address / phone / pickup note in **My Orders**.
- **Club Tracking Link Enforcement:** A `club_admin` cannot mark an `outside_campus` order as `shipped` without providing a valid `http(s)` `delivery_tracking_url` (`422` validation error).

---

## 6. Deployment & Connectivity Requirements
- **Separate Deployments, Unified Backend:**
  - Storefront (`VITE_APP_MODE=storefront`) and Admin Panel (`VITE_APP_MODE=admin`) deploy as separate Vercel projects from `frontend-panels-ts/`.
  - PHP backend (`backend-php/`) runs in Docker (`php:8.3-apache` + `pdo_pgsql`) on Render/Fly.io and restricts browser access via `CORS_ALLOWED_ORIGINS`.
  - Both frontends and backend share one Supabase PostgreSQL database.
