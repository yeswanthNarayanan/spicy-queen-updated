-- ╔══════════════════════════════════════════════════════════════════════════════╗
-- ║  SPICY QUEEN — Complete Database Setup for New Supabase Project            ║
-- ║  Run this ENTIRE script in Supabase SQL Editor (https://supabase.com)       ║
-- ║  Dashboard → Your Project → SQL Editor → New Query → Paste & Run           ║
-- ╚══════════════════════════════════════════════════════════════════════════════╝


-- ─────────────────────────────────────────────────────────────────────────────
-- 1. TABLES
-- ─────────────────────────────────────────────────────────────────────────────

-- 1a. Menu Items
CREATE TABLE IF NOT EXISTS menu_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    category    TEXT NOT NULL DEFAULT 'Uncategorized',
    price       NUMERIC(10, 2) NOT NULL DEFAULT 0,
    is_available BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1b. Orders
CREATE TABLE IF NOT EXISTS orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    total           NUMERIC(10, 2) NOT NULL DEFAULT 0,
    order_type      TEXT NOT NULL DEFAULT 'takeaway',
    payment_method  TEXT NOT NULL DEFAULT 'cash',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1c. Order Items (line items linked to an order)
CREATE TABLE IF NOT EXISTS order_items (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_name  TEXT NOT NULL,
    quantity        INT NOT NULL DEFAULT 1,
    price_at_time   NUMERIC(10, 2) NOT NULL DEFAULT 0
);

-- Index for fast joins when fetching order items by order
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- 1d. Kitchen Tickets (live kitchen state — JSONB items array)
CREATE TABLE IF NOT EXISTS kitchen_tickets (
    id              TEXT PRIMARY KEY,  -- tableKey e.g. 'T1', 'takeaway', or order UUID
    items           JSONB NOT NULL DEFAULT '[]'::jsonb,
    status          TEXT NOT NULL DEFAULT 'pending',
    prepared_items  JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. ROW LEVEL SECURITY (RLS)
--    Enabling RLS and allowing full access via anon/service key.
--    For a POS system running behind a counter this is fine.
--    Tighten these policies if you add user authentication later.
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE menu_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders           ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_tickets  ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon and authenticated roles
CREATE POLICY "Allow all on menu_items"      ON menu_items      FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on orders"          ON orders          FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on order_items"     ON order_items     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on kitchen_tickets" ON kitchen_tickets FOR ALL USING (true) WITH CHECK (true);


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. REALTIME  (enable realtime broadcasts for live kitchen / menu sync)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER PUBLICATION supabase_realtime ADD TABLE menu_items;
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE order_items;
ALTER PUBLICATION supabase_realtime ADD TABLE kitchen_tickets;


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. RPC FUNCTIONS (called by the app via supabase.rpc())
-- ─────────────────────────────────────────────────────────────────────────────

-- 4a. get_db_size_bytes — returns total database size in bytes
CREATE OR REPLACE FUNCTION get_db_size_bytes()
RETURNS BIGINT
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT pg_database_size(current_database());
$$;

-- 4b. reset_business_data — wipes all orders & order_items (emergency reset)
CREATE OR REPLACE FUNCTION reset_business_data()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM kitchen_tickets;
END;
$$;

-- 4c. add_ticket_item — atomically adds/updates an item in a kitchen ticket
CREATE OR REPLACE FUNCTION add_ticket_item(
    p_ticket_id TEXT,
    p_item_id   TEXT,
    p_item_name TEXT,
    p_item_price NUMERIC,
    p_quantity   INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_items JSONB;
    v_idx   INT;
BEGIN
    -- Upsert the ticket row if it doesn't exist
    INSERT INTO kitchen_tickets (id, items, status, prepared_items, updated_at)
    VALUES (p_ticket_id, '[]'::jsonb, 'pending', '{}'::jsonb, now())
    ON CONFLICT (id) DO NOTHING;

    -- Get current items
    SELECT items INTO v_items FROM kitchen_tickets WHERE id = p_ticket_id;

    -- Check if item already exists in the array
    SELECT i INTO v_idx
    FROM generate_series(0, jsonb_array_length(v_items) - 1) AS i
    WHERE v_items->i->>'id' = p_item_id
    LIMIT 1;

    IF v_idx IS NOT NULL THEN
        -- Update quantity of existing item
        v_items = jsonb_set(
            v_items,
            ARRAY[v_idx::text, 'quantity'],
            to_jsonb((v_items->v_idx->>'quantity')::int + p_quantity)
        );
    ELSE
        -- Append new item
        v_items = v_items || jsonb_build_array(
            jsonb_build_object(
                'id', p_item_id,
                'name', p_item_name,
                'price', p_item_price,
                'quantity', p_quantity
            )
        );
    END IF;

    UPDATE kitchen_tickets
    SET items = v_items, updated_at = now()
    WHERE id = p_ticket_id;
END;
$$;

-- 4d. remove_ticket_item — atomically removes an item from a kitchen ticket
CREATE OR REPLACE FUNCTION remove_ticket_item(
    p_ticket_id TEXT,
    p_item_id   TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_items JSONB;
    v_new   JSONB := '[]'::jsonb;
    v_elem  JSONB;
BEGIN
    SELECT items INTO v_items FROM kitchen_tickets WHERE id = p_ticket_id;
    IF v_items IS NULL THEN RETURN; END IF;

    -- Rebuild array without the target item
    FOR v_elem IN SELECT jsonb_array_elements(v_items)
    LOOP
        IF v_elem->>'id' != p_item_id THEN
            v_new = v_new || jsonb_build_array(v_elem);
        END IF;
    END LOOP;

    -- If empty, delete the ticket; otherwise update
    IF jsonb_array_length(v_new) = 0 THEN
        DELETE FROM kitchen_tickets WHERE id = p_ticket_id;
    ELSE
        UPDATE kitchen_tickets
        SET items = v_new, updated_at = now()
        WHERE id = p_ticket_id;
    END IF;
END;
$$;

-- 4e. update_ticket_item_qty — atomically updates the quantity of an item
CREATE OR REPLACE FUNCTION update_ticket_item_qty(
    p_ticket_id TEXT,
    p_item_id   TEXT,
    p_quantity   INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_items JSONB;
    v_idx   INT;
BEGIN
    SELECT items INTO v_items FROM kitchen_tickets WHERE id = p_ticket_id;
    IF v_items IS NULL THEN RETURN; END IF;

    -- Find item index
    SELECT i INTO v_idx
    FROM generate_series(0, jsonb_array_length(v_items) - 1) AS i
    WHERE v_items->i->>'id' = p_item_id
    LIMIT 1;

    IF v_idx IS NOT NULL THEN
        v_items = jsonb_set(
            v_items,
            ARRAY[v_idx::text, 'quantity'],
            to_jsonb(p_quantity)
        );

        UPDATE kitchen_tickets
        SET items = v_items, updated_at = now()
        WHERE id = p_ticket_id;
    END IF;
END;
$$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. DONE! Your database is now fully configured for Spicy Queen POS.
-- ─────────────────────────────────────────────────────────────────────────────
