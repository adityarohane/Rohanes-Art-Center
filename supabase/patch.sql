-- ============================================================
-- Rohane's Art Center — Schema Patch
-- Paste this entire file into your Supabase SQL Editor:
-- Run this file in your Supabase project's SQL Editor.
-- ============================================================

-- 1. Add status column to profiles (if not exists)
-- Remove the old broad policy if it exists. Without an UPDATE policy, the
-- public anon/authenticated clients cannot change role or status.
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'Pending confirmation';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'status'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN status text NOT NULL DEFAULT 'active'
      CHECK (status IN ('active', 'pending', 'rejected'));
    RAISE NOTICE 'Added profiles.status column';
  ELSE
    RAISE NOTICE 'profiles.status already exists — skipping';
  END IF;
END $$;

-- 2. Add artist_id column to paintings (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'paintings' AND column_name = 'artist_id'
  ) THEN
    ALTER TABLE public.paintings
      ADD COLUMN artist_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL;
    RAISE NOTICE 'Added paintings.artist_id column';
  ELSE
    RAISE NOTICE 'paintings.artist_id already exists — skipping';
  END IF;
END $$;

-- 3. Create cart_items table (if not exists)
CREATE TABLE IF NOT EXISTS public.cart_items (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  painting_id text NOT NULL REFERENCES public.paintings (id) ON DELETE CASCADE,
  quantity    integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, painting_id)
);

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'cart_items' AND policyname = 'Users can view own cart'
  ) THEN
    CREATE POLICY "Users can view own cart"
      ON public.cart_items FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users can insert own cart items"
      ON public.cart_items FOR INSERT WITH CHECK (auth.uid() = user_id);
    CREATE POLICY "Users can update own cart items"
      ON public.cart_items FOR UPDATE USING (auth.uid() = user_id);
    CREATE POLICY "Users can delete own cart items"
      ON public.cart_items FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cart_items_user_id ON public.cart_items (user_id);

-- 4. Create audit_logs table (if not exists)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id            bigserial PRIMARY KEY,
  admin_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action        text NOT NULL DEFAULT '',
  target_id     text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'audit_logs' AND policyname = 'Admins can view audit logs'
  ) THEN
    CREATE POLICY "Admins can view audit logs"
      ON public.audit_logs FOR SELECT
      USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
    CREATE POLICY "Service role can insert audit logs"
      ON public.audit_logs FOR INSERT WITH CHECK (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_admin ON public.audit_logs (admin_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- 5. Portfolio CMS document. The server keeps draft and published versions
-- together so an admin can preview/save without changing the public site.
CREATE TABLE IF NOT EXISTS public.portfolio_content (
  id            text PRIMARY KEY,
  draft         jsonb NOT NULL DEFAULT '{}'::jsonb,
  published     jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by    uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  published_at  timestamptz
);

ALTER TABLE public.portfolio_content ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'portfolio_content' AND policyname = 'Published portfolio is viewable by everyone') THEN
    CREATE POLICY "Published portfolio is viewable by everyone" ON public.portfolio_content FOR SELECT USING (true);
    CREATE POLICY "Admins can manage portfolio content" ON public.portfolio_content FOR ALL
      USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
      WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_portfolio_content_updated_at ON public.portfolio_content (updated_at DESC);

-- 5. Verify — list all tables and new columns
SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  ORDER BY table_name;

SELECT table_name, column_name, data_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('profiles', 'paintings')
  ORDER BY table_name, ordinal_position;
