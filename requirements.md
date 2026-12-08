# Product & System Requirements (`requirements.md`)

Consolidated functional, design, security, and operational requirements for **Campus Club E-Commerce (`EcomClubsMarketPlace`)**.

---

## 1. User Roles & Access Control
1. **Customer (`customer` role)**
   - Can browse clubs, categories, products, and spotlight/highlighted drops without logging in.
   - Must provide a unique, valid 10–15 digit mobile number (`phone`) alongside name, email, and password during customer registration; can sign in with **either Email or Mobile Number** + password, and all password fields include a Show/Hide password toggle.
   - Can update their name, mobile number (`phone`), and profile photo (`avatar_url`), manage a pickup/shopping bag, place orders, edit delivery details while an order is still in `placed` status, and track orders in **My Orders**.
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
- **Mobile-First Navigation:**
  - Top bar (`StorefrontHeader`): Rotating monochrome announcement bar, mobile hamburger slide-out drawer, centered `CAMPUS CLUBS` mobile wordmark, **Bag** icon with badge, and **Search** toggle (no Profile button or admin links on top bar).
  - Fixed bottom tab navigation (`BottomTabNav`): `Home`, `Catalog`, `Clubs`, `My Orders`, and `Profile` (`account` avatar/icon) with smooth transitions (`sf-tab-enter`).
- **Home Page:** Full-bleed swipeable & auto-advancing Spotlight mobile hero (`StorefrontHero`) + continuous auto-scrolling & swipeable **Featured Categories** strip (`FeaturedCategoriesStrip`) + live tabbed **New & Popular** showcase (`All` + categories) + **Active Campus Clubs** square grid + 3-pillar value strip & collapsible footer (`StorefrontFooter`).
- **Clubs Section:** Square club cards (`ClubSquareCard`), **2 cards per row**, prominently showing club logos (`logo_url`) and clicking through to that club's catalog items.
- **Catalog Filtering & Wishlist:**
  - Multi-select category and subcategory filters + club filter + search bar + **Sort** (`Featured`, `Newest`, `Price: Low–High`, `Price: High–Low`) + persisted **Wishlist (`Saved`)** filter & `Heart` toggles.
  - Categories/subcategories live inside a **slide-over Filter Side Panel** opened by a `Filter` button and applied when the user clicks **Confirm** (without horizontally dragging long pill lists).
- **My Orders Dropdown:** Each order card shows header + ordered items cleanly, while **Order Tracking** opens strictly when the user taps the order's **Order Tracking** dropdown (`OrdersView`).
- **Performance & Auto-Sync:** Returning users render cached catalog drops immediately from `localStorage` SWR, and open tabs automatically stay synced via `ETag`/`304` polling and focus/visibility revalidation without manual reload.
- **Fullscreen Mobile Framing:** Supports PWA `display: fullscreen` (`manifest.webmanifest`), first-tap browser fullscreen, and 4-sided border padding + top safe-area clearance whenever fullscreen is active (no manual fullscreen button).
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
  1. **`in_campus`**: Active — 5-step campus timeline (`placed` → `confirmed` → `preparing` → `ready_for_pickup` → `completed`) with mandatory `contact_phone` (pre-filled from signed-in profile `phone`, normalized 10–15 digits for delivery calls) and optional `campus_pickup_note`.
  2. **`outside_campus`**: **Currently restricted for new placements / preference switches** — selecting `Outside Campus` in `BagView` or `OrdersView` displays `"Out of campus deliveries are currently not available"` and disables submission (`customer.php` returns `422`). Historical `outside_campus` orders still render their 5-step courier timeline (`shipped` + `delivery_tracking_url`).
- **Currency Formatting:** All Storefront and Admin monetary values display in Indian Rupees (`₹`, `en-IN` 2-decimal formatting).
- **Customer Adjustment Window:** While an order is in `placed` status, the customer can update phone / pickup note for `in_campus` in **My Orders** (`outside_campus` currently restricted).
- **Club Tracking Link Enforcement:** A `club_admin` cannot mark an `outside_campus` order as `shipped` without providing a valid `http(s)` `delivery_tracking_url` (`422` validation error).

---

## 6. Deployment & Connectivity Requirements
- **Separate Deployments, Unified Backend:**
  - Storefront (`VITE_APP_MODE=storefront`) and Admin Panel (`VITE_APP_MODE=admin`) deploy as separate Vercel projects from `frontend-panels-ts/`.
  - PHP backend (`backend-php/`) runs in Docker (`php:8.3-apache` + `pdo_pgsql`) on Render/Fly.io and restricts browser access via `CORS_ALLOWED_ORIGINS`.
  - Both frontends and backend share one Supabase PostgreSQL database.
