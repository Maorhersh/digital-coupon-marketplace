-- =====================================================================
-- Digital Coupon Marketplace — Database schema + seed data
-- Auto-executed by the official postgres image on first container start
-- (mounted into /docker-entrypoint-initdb.d).
-- =====================================================================

-- gen_random_uuid() lives in pgcrypto (available in postgres:16).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_type') THEN
        CREATE TYPE product_type AS ENUM ('COUPON');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'coupon_value_type') THEN
        CREATE TYPE coupon_value_type AS ENUM ('STRING', 'IMAGE');
    END IF;
END$$;

-- ---------------------------------------------------------------------
-- products: extensible base entity for the catalog.
-- New product types can be added later as additional detail tables.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT         NOT NULL,
    description TEXT         NOT NULL DEFAULT '',
    type        product_type NOT NULL DEFAULT 'COUPON',
    image_url   TEXT         NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- coupons: 1:1 detail table extending products for COUPON type.
-- Pricing inputs (cost_price, margin_percentage) and the secret `value`
-- live here and are NEVER exposed in public/query responses.
-- minimum_sell_price is intentionally NOT stored — it is always derived
-- server-side from cost_price + margin_percentage.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
    product_id        UUID              PRIMARY KEY
                                        REFERENCES products(id) ON DELETE CASCADE,
    cost_price        NUMERIC(12, 2)    NOT NULL CHECK (cost_price >= 0),
    margin_percentage NUMERIC(6, 2)     NOT NULL CHECK (margin_percentage >= 0),
    is_sold           BOOLEAN           NOT NULL DEFAULT false,
    value_type        coupon_value_type NOT NULL,
    value             TEXT              NOT NULL
);

-- Speeds up the "list available products" path (WHERE is_sold = false).
CREATE INDEX IF NOT EXISTS idx_coupons_is_sold ON coupons (is_sold);

-- ---------------------------------------------------------------------
-- Keep products.updated_at fresh on every UPDATE.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------
-- Seed data — a catalog of demo coupons.
--   * image_url        -> brand logo shown on the storefront card (Clearbit).
--   * value_type STRING -> the secret is a redeemable text code.
--   * value_type IMAGE  -> the secret is a scannable asset (QR / barcode URL),
--                          revealed as an image only after purchase.
-- ---------------------------------------------------------------------
DO $$
DECLARE
    pid UUID;
BEGIN
    -- Only seed once (skip if catalog already populated).
    IF EXISTS (SELECT 1 FROM products) THEN
        RETURN;
    END IF;

    -- 1. Amazon — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Amazon $50 Gift Card', 'Redeemable on Amazon.com for any purchase.',
                'COUPON', 'https://placehold.co/400x240/ff9900/232f3e?text=Amazon')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 40.00, 25.00, 'STRING', 'AMZN-50-7H3K-9921');

    -- 2. Starbucks — IMAGE (QR code)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Starbucks $20 eGift', 'Enjoy your favorite coffee on us.',
                'COUPON', 'https://placehold.co/400x240/00704A/ffffff?text=Starbucks')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 15.00, 30.00, 'IMAGE',
                'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=SBUX-20-COFFEE-7781');

    -- 3. Netflix — IMAGE (barcode)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Netflix 3-Month Pass', 'Three months of streaming, on the house.',
                'COUPON', 'https://placehold.co/400x240/E50914/ffffff?text=Netflix')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 30.00, 20.00, 'IMAGE',
                'https://barcode.tec-it.com/barcode.ashx?data=NFLX3MONTH4471&code=Code128&dpi=96');

    -- 4. Spotify — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Spotify Premium 6-Month', 'Six months of ad-free music.',
                'COUPON', 'https://placehold.co/400x240/1DB954/ffffff?text=Spotify')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 50.00, 40.00, 'STRING', 'SPOT-6M-QWER-5588');

    -- 5. Apple — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Apple App Store $25', 'Apps, games, music and more.',
                'COUPON', 'https://placehold.co/400x240/111111/ffffff?text=Apple')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 20.00, 25.00, 'STRING', 'APPL-25-GFTX-3390');

    -- 6. Nike — IMAGE (QR code)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Nike $40 Voucher', 'Gear up with the latest from Nike.',
                'COUPON', 'https://placehold.co/400x240/111111/ffffff?text=Nike')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 32.00, 25.00, 'IMAGE',
                'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=NIKE-40-RUNFAST-2205');

    -- 7. Uber — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Uber $30 Ride Credit', 'Rides or eats — your choice.',
                'COUPON', 'https://placehold.co/400x240/000000/ffffff?text=Uber')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 24.00, 25.00, 'STRING', 'UBER-30-RIDE-8843');

    -- 8. Airbnb — IMAGE (QR code)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Airbnb $100 Travel Credit', 'Toward your next getaway.',
                'COUPON', 'https://placehold.co/400x240/FF5A5F/ffffff?text=Airbnb')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 80.00, 25.00, 'IMAGE',
                'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=AIRBNB-100-STAY-1192');

    -- 9. Google Play — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('Google Play $15', 'Apps, games and Play Store content.',
                'COUPON', 'https://placehold.co/400x240/4285F4/ffffff?text=Google+Play')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 12.00, 25.00, 'STRING', 'GPLAY-15-XK29-7741');

    -- 10. PlayStation — IMAGE (barcode)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('PlayStation Store $50', 'Games and add-ons for PS5 / PS4.',
                'COUPON', 'https://placehold.co/400x240/003791/ffffff?text=PlayStation')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 40.00, 30.00, 'IMAGE',
                'https://barcode.tec-it.com/barcode.ashx?data=PSN50STORE3360&code=Code128&dpi=96');

    -- 11. McDonald's — IMAGE (QR code)
    INSERT INTO products (name, description, type, image_url)
        VALUES ('McDonald''s Free Meal', 'Redeem for one combo meal.',
                'COUPON', 'https://placehold.co/400x240/DA291C/FFC72C?text=McDonalds')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 8.00, 50.00, 'IMAGE',
                'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=MCD-FREE-BIGMAC-5567');

    -- 12. H&M — STRING code
    INSERT INTO products (name, description, type, image_url)
        VALUES ('H&M $25 Voucher', 'Fashion and home essentials.',
                'COUPON', 'https://placehold.co/400x240/E50010/ffffff?text=H%26M')
        RETURNING id INTO pid;
    INSERT INTO coupons (product_id, cost_price, margin_percentage, value_type, value)
        VALUES (pid, 20.00, 25.00, 'STRING', 'HM-25-STYLE-9920');
END$$;
