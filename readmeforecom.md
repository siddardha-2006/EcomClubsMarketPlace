# 🏛️ Campus Club E-Commerce Platform — Phase 1 (Backend, Super Admin & Club Panels)

A multi-club e-commerce backend and administration system built for college clubs (**Art & Crafts**, **Electronics**, **Fashion Design**, and dynamically added future clubs) with CSS 3D UI & loading elements, role-based access control, and a **Maroon & White** administrative interface.

> **Current Scope (Phase 1):** PHP 8 REST API, Supabase PostgreSQL database, multi-image **Google Drive link** catalog (zero storage cost), **Super Admin Panel**, and **Club Admin Panel** with lightweight 3D UI/loading elements.  
> **Deferred Scope (Phase 2):** Public User Storefront & customer shopping experience.

---

## 🎨 Visual Design System (Maroon & White Theme)

Both the **Super Admin Panel** and **Club Admin Panel** must strictly follow a clean, authoritative **Maroon & White** visual theme:

| Token | Hex Code | Usage |
| :--- | :--- | :--- |
| **Primary Maroon** | `#800000` | Sidebar navigation, primary action buttons (`Add Club`, `Publish Product`), active tab indicators, table headers. |
| **Deep Maroon (Hover)** | `#5C0000` | Hover states on primary buttons, active sidebar links, focus rings. |
| **Soft Maroon Tint** | `#FDF2F4` | Selected table rows, subtle alert banners, badge backgrounds, Drive gallery frame backdrop. |
| **Pure White** | `#FFFFFF` | Main content background, cards, modals, form inputs. |
| **Off-White Surface** | `#FAFAFA` | Page canvas background to give white cards clean elevation. |
| **Border Gray** | `#E5E7EB` | Card borders, input outlines, table dividers. |
| **Charcoal Text** | `#1F2937` | Primary body copy, headings, form labels. |
| **Muted Slate** | `#6B7280` | Secondary helper text, timestamps, stock status labels. |

---

## 🛠️ Tech Stack

* **Frontend (Admin & Club Panels):** React 18+ with TypeScript (`.tsx`), Vite, Tailwind CSS (configured with the Maroon & White palette), and pure CSS 3D loading cubes, 3D-elevated cards, and interactive 3D-tilt thumbnail previews.
* **Backend API:** Core PHP 8.1+ (RESTful JSON API, PDO PostgreSQL, JWT Authentication).
* **Database:** PostgreSQL (Hosted on **Supabase**).
* **Asset Storage (Free):** **Google Drive Share Links** (multiple image URLs per product normalized by PHP/React — zero Supabase Storage bucket needed).

---

## ⚙️ How the Backend & Panels Work Together

### 1. Authentication & Role Routing Flow
1. Both **Super Admins** and **Club Coordinators** log in through a unified `/login` screen (`POST /api/auth/login.php`).
2. PHP verifies credentials against the PostgreSQL `users` table and returns a signed **JWT** containing `{ user_id, role, club_id }`.
3. React stores the JWT in `AuthContext` and routes the user automatically:
   * `role === 'super_admin'` $\rightarrow$ Redirects to `/super-admin`
   * `role === 'club_admin'` $\rightarrow$ Redirects to `/club-admin`
4. Every subsequent API call sends `Authorization: Bearer <token>`. PHP's `auth_guard.php` validates the token before executing any query.

### 2. Super Admin Panel Workflow (`/super-admin`)
The Super Admin has global control over the entire platform:
* **Dynamic Club Creation (`POST /api/admin/clubs.php`):**
  * Super Admin enters a new club's name (e.g., *Robotics Club*), description, and coordinator email/password.
  * PHP generates a URL-safe `slug` (`robotics-club`), inserts the club into PostgreSQL, and creates/links the coordinator's `users` account with `role = 'club_admin'` and the new `club_id`.
  * Super Admin can also toggle `is_active` (`PATCH /api/admin/clubs.php`) to enable or disable any club without deleting historical data.
* **Global Product Management (`GET / POST / PUT / DELETE /api/admin/products.php`):**
  * Displays a filterable Maroon & White data table of **all products across all clubs**.
  * Super Admin can add a product to **any club** via a club-selector dropdown, edit pricing/stock, change status (`draft`, `published`, `archived`), or delete listings.

### 3. Club Admin Panel Workflow (`/club-admin`)
Each club coordinator sees a focused dashboard styled with **their club's dedicated color theme** (e.g., *Artisan Terracotta* for Art & Crafts, *Circuit Cobalt* for Electronics, *Atelier Plum* for Fashion Design, and automatic keyword/hash palettes for newly created clubs), while the **Super Admin Panel** and `/login` strictly retain the **Maroon & White** theme:
* **Strict Data Isolation (`GET / POST / PUT / DELETE /api/club/products.php`):**
  * When a Club Admin loads their dashboard, PHP reads `club_id` strictly from their verified JWT (`WHERE club_id = :jwt_club_id`). Club A can never view, edit, or delete Club B's items.
* **Multi-Image Google Drive Pipeline:**
  1. Coordinator fills out Title, Description, Price, Stock Quantity, and pastes one or more **Google Drive share links** (shared as *Anyone with the link → Viewer*).
  2. React normalizes each Drive link, lets the coordinator pick the primary thumbnail, renders a live 3D-tilting product card preview inside the modal, and shows a 3D Maroon & White cube loader during submission.
  3. PHP validates and normalizes all URLs, storing `thumbnail_url` (primary) and `image_urls` (`JSONB` array) directly in PostgreSQL without any cloud file-storage cost.

---

## 📁 Project Folder Structure

```text
campus-club-ecom/
├── database/
│   └── schema.sql                    # PostgreSQL tables, constraints, indexes & seed data
│
├── backend-php/                      # PHP 8.1+ REST API
│   ├── .env.example                  # Database & JWT environment template
│   ├── config/
│   │   ├── cors.php                  # Handles CORS preflight & JSON response headers
│   │   └── db.php                    # PDO PostgreSQL connection (Supabase Pooler)
│   ├── middleware/
│   │   └── auth_guard.php            # Decodes JWT, enforces super_admin / club_admin roles
│   ├── services/
│   │   └── ProductService.php        # Shared product CRUD + Drive URL normalization
│   └── api/
│       ├── auth/
│       │   └── login.php             # POST: Verifies password_hash & issues JWT
│       ├── admin/                    # [SUPER ADMIN ENDPOINTS]
│       │   ├── clubs.php             # GET, POST, PATCH: Create & toggle clubs
│       │   └── products.php          # GET, POST, PUT, DELETE: Manage all clubs' products
│       └── club/                     # [CLUB ADMIN ENDPOINTS]
│           └── products.php          # GET, POST, PUT, DELETE: Scoped to JWT club_id
│
└── frontend-panels-ts/               # React + TypeScript Admin & Club Panels
    ├── tailwind.config.js            # Configured with Maroon (#800000) & White theme tokens
    └── src/
        ├── types/
        │   └── models.ts             # TypeScript interfaces (User, Club, Product, ApiResponse)
        ├── context/
        │   └── AuthContext.tsx       # JWT persistence, login/logout state, role helpers
        ├── api/
        │   └── apiClient.ts          # Typed fetch/axios wrapper attaching Bearer JWT
        ├── components/
        │   ├── layout/
        │   │   ├── Sidebar.tsx       # Deep Maroon (#800000) navigation sidebar
        │   │   └── TopHeader.tsx     # White header displaying role badge & logout button
        │   ├── common/
        │   │   ├── ConfirmDialog.tsx # Maroon delete confirmation modal
        │   │   ├── Loader3D.tsx      # CSS 3D rotating cube loader & brand accent
        │   │   ├── ProductTable.tsx  # Shared Maroon & White inventory table + card preview
        │   │   └── ProtectedRoute.tsx# Blocks unauthorized role access
        │   └── forms/
        │       └── ProductModal.tsx  # Reusable Add/Edit Product modal (multi-Drive links + 3D card preview)
        └── pages/
            ├── Login.tsx             # Maroon & White split-card login screen
            ├── super-admin/
            │   ├── SuperDashboard.tsx# Overview stats (Total Clubs, Total Products, Low Stock)
            │   ├── ManageClubs.tsx   # Create new clubs, assign coordinators, toggle active status
            │   └── AllProducts.tsx   # Filterable table of all products across every club
            └── club-admin/
                └── ClubProducts.tsx  # Club-specific inventory table, stock updates & image uploads