/**
 * Rohane's Art Center — Patch Schema Script
 *
 * Applies all missing columns and tables to a live Supabase database:
 *   - profiles.status   (artist approval state)
 *   - paintings.artist_id (FK to profiles)
 *   - cart_items table
 *   - audit_logs table
 *
 * Usage:
 *   node scripts/patch-schema.js
 *
 * Prerequisites:
 *   1. .env is set with SUPABASE_PROJECT_REF and DB_PASSWORD
 *   2. Your Supabase project allows direct DB connections
 *
 * If direct DB connections fail, run supabase/patch.sql manually in:
 *   https://supabase.com/dashboard/project/<your-project-ref>/sql/new
 */
require('dotenv').config();
const { Client } = require('pg');

const ref = process.env.SUPABASE_PROJECT_REF;
const DB_PASSWORD = process.env.DB_PASSWORD;

if (!ref || !DB_PASSWORD) {
  console.error('Missing SUPABASE_PROJECT_REF or DB_PASSWORD in .env.');
  process.exit(1);
}

const connections = [
  { host: `db.${ref}.supabase.co`, port: 5432, user: 'postgres', database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: 'aws-0-ap-south-1.pooler.supabase.com', port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: 'aws-0-us-east-1.pooler.supabase.com',  port: 5432, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: 'aws-0-ap-south-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
  { host: 'aws-0-us-east-1.pooler.supabase.com',  port: 6543, user: `postgres.${ref}`, database: 'postgres', password: DB_PASSWORD, ssl: { rejectUnauthorized: false } },
];

const PATCH_SQL = `
-- 1. Add status column to profiles (if not exists)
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
    RAISE NOTICE 'Created cart_items policies';
  ELSE
    RAISE NOTICE 'cart_items policies already exist — skipping';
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
    RAISE NOTICE 'Created audit_logs policies';
  ELSE
    RAISE NOTICE 'audit_logs policies already exist — skipping';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_admin ON public.audit_logs (admin_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- 5. Create the portfolio CMS document (if not exists)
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
`;

async function tryConnect(config) {
  const client = new Client({ ...config, connectionTimeoutMillis: 12000 });
  try {
    await client.connect();
    return client;
  } catch {
    try { await client.end(); } catch {}
    return null;
  }
}

async function run() {
  console.log("🎨 Rohane's Art Center — Schema Patch\n");

  let client = null;
  for (const config of connections) {
    process.stdout.write(`→ Trying ${config.host}:${config.port}... `);
    client = await tryConnect(config);
    if (client) { console.log('✓ Connected!'); break; }
    console.log('✗');
  }

  if (!client) {
    console.error('\n✗ Could not connect to any Supabase PostgreSQL endpoint.');
    console.error('\nPlease run the patch SQL manually in the Supabase SQL Editor:');
    console.error(`  https://supabase.com/dashboard/project/${ref}/sql/new`);
    console.error('\nCopy the contents of: supabase/patch.sql\n');
    process.exit(1);
  }

  try {
    console.log('\n→ Applying schema patches...\n');
    await client.query(PATCH_SQL);

    // Verify
    const { rows: cols } = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN ('profiles', 'paintings')
      ORDER BY table_name, ordinal_position;
    `);
    console.log('\nVerification — profiles & paintings columns:');
    cols.forEach(c => console.log(`  • ${c.table_name}.${c.column_name} (${c.data_type})`));

    const { rows: tables } = await client.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    console.log('\nAll public tables:');
    tables.forEach(t => console.log(`  • ${t.table_name}`));

    console.log('\n✓ Patch complete! Restart the server: npm run dev\n');
  } catch (err) {
    console.error('\n✗ Patch error:', err.message);
    process.exit(1);
  } finally {
    try { await client.end(); } catch {}
  }
}

run();
