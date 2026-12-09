-- =============================================================================
-- Campus Club E-Commerce Platform — Phase 1 PostgreSQL Schema (Supabase)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Updated-At Trigger Helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 1. Clubs Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clubs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL UNIQUE,
    slug        VARCHAR(140) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    logo_url    TEXT NULL,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE clubs ADD COLUMN IF NOT EXISTS logo_url TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_clubs_slug ON clubs (slug);
CREATE INDEX IF NOT EXISTS idx_clubs_is_active ON clubs (is_active);

DROP TRIGGER IF EXISTS trg_clubs_updated_at ON clubs;
CREATE TRIGGER trg_clubs_updated_at
    BEFORE UPDATE ON clubs
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Users Table (Super Admins & Club Coordinators)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name     VARCHAR(120) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'club_admin', 'customer')),
    club_id       UUID NULL REFERENCES clubs(id) ON DELETE SET NULL,
    phone         VARCHAR(20) NULL,
    avatar_url    TEXT NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_user_club_role CHECK (
        (role IN ('super_admin', 'customer') AND club_id IS NULL)
        OR (role = 'club_admin' AND club_id IS NOT NULL)
    )
);

-- Idempotent migration for existing databases to support customer accounts, mobile numbers & avatars
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('super_admin', 'club_admin', 'customer'));
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_user_club_role;
ALTER TABLE users ADD CONSTRAINT chk_user_club_role CHECK (
    (role IN ('super_admin', 'customer') AND club_id IS NULL)
    OR (role = 'club_admin' AND club_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique ON users (phone) WHERE phone IS NOT NULL AND phone <> '';
CREATE INDEX IF NOT EXISTS idx_users_club_id ON users (club_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2b. Categories Table (Product Categories & Subcategories)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100) NOT NULL UNIQUE,
    slug          VARCHAR(120) NOT NULL UNIQUE,
    subcategories JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order    INTEGER NOT NULL DEFAULT 100,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories (slug);
CREATE INDEX IF NOT EXISTS idx_categories_is_active ON categories (is_active);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON categories;
CREATE TRIGGER trg_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Products Table (Multiple Google Drive / External Image URLs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id        UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    category_id    UUID NULL REFERENCES categories(id) ON DELETE SET NULL,
    subcategory    VARCHAR(120) NOT NULL DEFAULT '',
    title          VARCHAR(180) NOT NULL,
    slug           VARCHAR(200) NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    original_price NUMERIC(10, 2) NULL CHECK (original_price IS NULL OR original_price >= 0),
    price          NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    status         VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    thumbnail_url  TEXT NOT NULL,
    image_urls     JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_spotlight   BOOLEAN NOT NULL DEFAULT FALSE,
    is_highlighted BOOLEAN NOT NULL DEFAULT FALSE,
    is_customizable BOOLEAN NOT NULL DEFAULT FALSE,
    allow_reference_image BOOLEAN NOT NULL DEFAULT FALSE,
    created_by     UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_products_club_slug UNIQUE (club_id, slug)
);

-- Idempotent migration for existing databases
ALTER TABLE products ADD COLUMN IF NOT EXISTS category_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_spotlight BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_customizable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS allow_reference_image BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS original_price NUMERIC(10, 2) NULL CHECK (original_price IS NULL OR original_price >= 0);
ALTER TABLE products DROP COLUMN IF EXISTS model_glb_url;

CREATE INDEX IF NOT EXISTS idx_products_club_id ON products (club_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products (status);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products (stock_quantity);
CREATE INDEX IF NOT EXISTS idx_products_is_customizable ON products (is_customizable);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products (created_at DESC);

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 3a. Artists & Product-Artist Assignments (For Customizable Products)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS artists (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id      UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name         VARCHAR(120) NOT NULL,
    specialty    VARCHAR(180) NOT NULL DEFAULT '',
    bio          TEXT NOT NULL DEFAULT '',
    avatar_url   TEXT NULL,
    artwork_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_artists_club_id ON artists (club_id);
CREATE INDEX IF NOT EXISTS idx_artists_is_active ON artists (is_active);

DROP TRIGGER IF EXISTS trg_artists_updated_at ON artists;
CREATE TRIGGER trg_artists_updated_at
    BEFORE UPDATE ON artists
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS product_artists (
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    artist_id  UUID NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (product_id, artist_id)
);

CREATE INDEX IF NOT EXISTS idx_product_artists_product_id ON product_artists (product_id);
CREATE INDEX IF NOT EXISTS idx_product_artists_artist_id ON product_artists (artist_id);

-- -----------------------------------------------------------------------------
-- 3b. Orders & Order Items Tables (Club-Maintained Order Tracking)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number          VARCHAR(30) NOT NULL UNIQUE,
    user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    club_id               UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    delivery_type         VARCHAR(20) NOT NULL CHECK (delivery_type IN ('in_campus', 'outside_campus')),
    status                VARCHAR(30) NOT NULL DEFAULT 'placed'
                          CHECK (status IN ('placed', 'confirmed', 'preparing', 'ready_for_pickup', 'shipped', 'completed', 'cancelled')),
    total_amount          NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
    shipping_address      TEXT NOT NULL DEFAULT '',
    contact_phone         VARCHAR(30) NOT NULL DEFAULT '',
    campus_pickup_note    TEXT NOT NULL DEFAULT '',
    delivery_tracking_url TEXT NULL,
    courier_name          VARCHAR(80) NOT NULL DEFAULT '',
    club_notes            TEXT NOT NULL DEFAULT '',
    delivery_code         VARCHAR(6) NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_code VARCHAR(6) NULL;
UPDATE orders
SET delivery_code = LPAD((FLOOR(RANDOM() * 1000000))::int::text, 6, '0')
WHERE delivery_code IS NULL;

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_club_id ON orders (club_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS order_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id            UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id          UUID NULL REFERENCES products(id) ON DELETE SET NULL,
    product_title       VARCHAR(180) NOT NULL,
    thumbnail_url       TEXT NOT NULL DEFAULT '',
    unit_price          NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    artist_id           UUID NULL REFERENCES artists(id) ON DELETE SET NULL,
    artist_name         VARCHAR(120) NOT NULL DEFAULT '',
    customization_note  TEXT NOT NULL DEFAULT '',
    reference_image_url TEXT NULL
);

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS artist_id UUID NULL REFERENCES artists(id) ON DELETE SET NULL;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS artist_name VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS customization_note TEXT NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS reference_image_url TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);

-- -----------------------------------------------------------------------------
-- 3c. Customer Item & Artist Ratings (Allowed only after order is completed/delivered)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS item_ratings (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    order_item_id  UUID NOT NULL UNIQUE REFERENCES order_items(id) ON DELETE CASCADE,
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id     UUID NULL REFERENCES products(id) ON DELETE SET NULL,
    artist_id      UUID NULL REFERENCES artists(id) ON DELETE SET NULL,
    product_rating SMALLINT NOT NULL CHECK (product_rating BETWEEN 1 AND 5),
    artist_rating  SMALLINT NULL CHECK (artist_rating IS NULL OR artist_rating BETWEEN 1 AND 5),
    review_comment TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_item_ratings_product_id ON item_ratings (product_id);
CREATE INDEX IF NOT EXISTS idx_item_ratings_artist_id ON item_ratings (artist_id);
CREATE INDEX IF NOT EXISTS idx_item_ratings_user_id ON item_ratings (user_id);
CREATE INDEX IF NOT EXISTS idx_item_ratings_order_id ON item_ratings (order_id);

DROP TRIGGER IF EXISTS trg_item_ratings_updated_at ON item_ratings;
CREATE TRIGGER trg_item_ratings_updated_at
    BEFORE UPDATE ON item_ratings
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Seed Data (Initial Clubs + Default Super Admin & Club Admins)
--    Default passwords (change immediately in production):
--      Super Admin: superadmin@campus.edu / Admin@123
--      Art & Crafts: art.admin@campus.edu / Club@123
--      Electronics:  elec.admin@campus.edu / Club@123
--      Fashion:      fashion.admin@campus.edu / Club@123
--      Customer:     student@campus.edu / Student@123
-- -----------------------------------------------------------------------------
INSERT INTO clubs (name, slug, description, is_active)
VALUES
    ('Art & Crafts', 'art-and-crafts', 'Handcrafted paintings, ceramics, origami decor, and custom stationery made by campus artists.', TRUE),
    ('Electronics', 'electronics', 'DIY robotics kits, custom PCBs, Arduino modules, and hardware prototypes built by engineering students.', TRUE),
    ('Fashion Design', 'fashion-design', 'Sustainable apparel, hand-printed tote bags, and bespoke campus merchandise.', TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO categories (name, slug, subcategories, is_active, sort_order)
VALUES
    (
        'Arts and Portraits',
        'arts-and-portraits',
        '["Pencil Portraits","Charcoal Portrait","Pen Art","Pencil Carving","Fabric Paintings","Leaf Art","Threadart","Photo Embroidery"]'::jsonb,
        TRUE,
        1
    ),
    (
        'Handmade Crafts',
        'handmade-crafts',
        '["Pipe Cleaner Flowers","Crochet Flowers","Pipe Cleaner Keychains","Crochet Keychains","Tissue Arts","Embroidery Works"]'::jsonb,
        TRUE,
        2
    ),
    (
        'Fashion & Accessories',
        'fashion-and-accessories',
        '["Thread Bangles","Thread Earrings","Resin Bangles","Resin Pendants","Scrunchies and Bows","Crochet Phone Cases","Customised Phone Cases"]'::jsonb,
        TRUE,
        3
    ),
    (
        'Cards & Paper',
        'cards-and-paper',
        '["A3 Size Greeting Cards","A4 Size Greeting Cards","Polaroid Cards","Vintage Letters"]'::jsonb,
        TRUE,
        4
    ),
    (
        'Decor & Keepsakes',
        'decor-and-keepsakes',
        '["Room Decor Items","A4 Size Customization Frames","Thread Frames","Memory Jars","Resin Art"]'::jsonb,
        TRUE,
        5
    ),
    (
        'Others',
        'others',
        '["Other"]'::jsonb,
        TRUE,
        999
    )
ON CONFLICT (slug) DO UPDATE
SET subcategories = EXCLUDED.subcategories,
    sort_order = EXCLUDED.sort_order;

INSERT INTO users (full_name, email, password_hash, role, club_id, is_active)
VALUES
    (
        'Campus Super Admin',
        'superadmin@campus.edu',
        crypt('Admin@123', gen_salt('bf', 10)),
        'super_admin',
        NULL,
        TRUE
    ),
    (
        'Campus Student Member',
        'student@campus.edu',
        crypt('Student@123', gen_salt('bf', 10)),
        'customer',
        NULL,
        TRUE
    )
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (full_name, email, password_hash, role, club_id, is_active)
SELECT
    v.full_name,
    v.email,
    crypt('Club@123', gen_salt('bf', 10)),
    'club_admin',
    c.id,
    TRUE
FROM (
    VALUES
        ('Art & Crafts Coordinator', 'art.admin@campus.edu', 'art-and-crafts'),
        ('Electronics Coordinator', 'elec.admin@campus.edu', 'electronics'),
        ('Fashion Design Coordinator', 'fashion.admin@campus.edu', 'fashion-design')
) AS v(full_name, email, club_slug)
JOIN clubs c ON c.slug = v.club_slug
ON CONFLICT (email) DO NOTHING;

-- -----------------------------------------------------------------------------
-- Google Drive Image Note:
--   Product images are stored as Google Drive share links (or direct HTTPS
--   URLs) in `image_urls` with `thumbnail_url` holding the primary image.
--   Make sure Drive files are shared as "Anyone with the link -> Viewer".
-- =============================================================================
