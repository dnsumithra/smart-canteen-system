-- ============================================================
-- Smart Canteen - Safe Supabase Setup Script
-- NOTE: This script NEVER deletes or drops any existing tables.
-- Run this once in Supabase Dashboard -> SQL Editor.
-- ============================================================

-- 1. Ensure `orders` table exists and has all required columns
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  student_name TEXT NOT NULL,
  register_number TEXT NOT NULL,
  food_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_amount NUMERIC(10, 2) NOT NULL,
  token TEXT NOT NULL,
  pickup_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safely add any missing columns if your existing `orders` table already exists
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS register_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS food_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 1;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS total_amount NUMERIC(10, 2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS token TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pickup_time TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Pending';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Create `admins` table to control which Supabase Auth users are canteen admins
CREATE TABLE IF NOT EXISTS public.admins (
  email TEXT PRIMARY KEY
);

-- 3. Create `menu_items` table so Admin can mark food Available / Unavailable
CREATE TABLE IF NOT EXISTS public.menu_items (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Snacks', 'Food', 'Lunch')),
  price NUMERIC(10, 2) NOT NULL,
  image_url TEXT NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

-- Seed menu items safely (skips items that already exist)
INSERT INTO public.menu_items (name, category, price, image_url, is_available) VALUES
  ('Crispy Samosa (2 pcs)', 'Snacks', 25, 'images/samosa.svg', TRUE),
  ('Veg Puff', 'Snacks', 20, 'images/veg-puff.svg', TRUE),
  ('Masala Chai', 'Snacks', 15, 'images/masala-chai.svg', TRUE),
  ('Grilled Veg Sandwich', 'Snacks', 40, 'images/sandwich.svg', TRUE),
  ('Masala Dosa', 'Food', 50, 'images/masala-dosa.svg', TRUE),
  ('Idli Vada Combo', 'Food', 40, 'images/idli-vada.svg', TRUE),
  ('Veg Fried Rice', 'Food', 65, 'images/veg-fried-rice.svg', TRUE),
  ('Paneer Roll', 'Food', 60, 'images/paneer-roll.svg', TRUE),
  ('Mini South Indian Meals', 'Lunch', 80, 'images/mini-meals.svg', TRUE),
  ('Veg Biryani with Raita', 'Lunch', 90, 'images/veg-biryani.svg', TRUE),
  ('Curd Rice & Pickle', 'Lunch', 45, 'images/curd-rice.svg', TRUE),
  ('Chapati & Veg Kurma', 'Lunch', 55, 'images/chapati-kurma.svg', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 4. Grant table permissions to `anon` (students) and `authenticated` (admin)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT ON public.orders TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;

GRANT SELECT ON public.menu_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;

GRANT SELECT ON public.admins TO authenticated;

-- 5. Enable Row Level Security (RLS) so database permissions are enforced
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- Drop old policy names only if re-running this script
DROP POLICY IF EXISTS "Students can view orders" ON public.orders;
DROP POLICY IF EXISTS "Students can place pending orders" ON public.orders;
DROP POLICY IF EXISTS "Only admins can update orders" ON public.orders;
DROP POLICY IF EXISTS "Only admins can delete orders" ON public.orders;

DROP POLICY IF EXISTS "Everyone can view menu items" ON public.menu_items;
DROP POLICY IF EXISTS "Only admins can modify menu items" ON public.menu_items;

DROP POLICY IF EXISTS "Users can check own admin status" ON public.admins;

-- Policies for `orders`
CREATE POLICY "Students can view orders"
  ON public.orders
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY "Students can place pending orders"
  ON public.orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'Pending' AND total_amount > 0 AND quantity > 0);

CREATE POLICY "Only admins can update orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    status IN ('Pending', 'Preparing', 'Ready for Pickup', 'Completed')
  );

CREATE POLICY "Only admins can delete orders"
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE email = (auth.jwt() ->> 'email')
    )
  );

-- Policies for `menu_items`
CREATE POLICY "Everyone can view menu items"
  ON public.menu_items
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY "Only admins can modify menu items"
  ON public.menu_items
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE email = (auth.jwt() ->> 'email')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE email = (auth.jwt() ->> 'email')
    )
  );

-- Policies for `admins` (logged-in user can only check if their own email is an admin)
CREATE POLICY "Users can check own admin status"
  ON public.admins
  FOR SELECT
  TO authenticated
  USING (email = (auth.jwt() ->> 'email'));

-- 6. Enable Supabase Realtime on `orders` and `menu_items`
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_items;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- ============================================================
-- IMPORTANT FINAL STEP:
-- Replace 'admin@college.edu' with the exact email you create
-- in Supabase Dashboard -> Authentication -> Users, then run:
--
-- INSERT INTO public.admins (email) VALUES ('admin@college.edu') ON CONFLICT DO NOTHING;
-- ============================================================
