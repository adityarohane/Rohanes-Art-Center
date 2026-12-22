-- ============================================================
-- Rohane's Art Center — Supabase PostgreSQL Schema
-- Run this in your Supabase project's SQL Editor (one-time setup)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. PROFILES  (extends auth.users with app-specific data)
-- ────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  role        text not null default 'customer' check (role in ('admin', 'customer', 'artist')),
  status      text not null default 'active' check (status in ('active', 'pending', 'rejected')),
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Everyone can read profiles (needed for display names etc.)
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

-- Profiles are managed by the server's service-role client. Do not expose a
-- broad authenticated UPDATE policy: role and status must never be client-editable.

-- Service role (server) can insert profiles
create policy "Service role can insert profiles"
  on public.profiles for insert
  with check (true);

-- ────────────────────────────────────────────────────────────
-- 2. Auto-create a profile row when a new user signs up
-- ────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, role, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'role', 'customer'),
    case
      when coalesce(new.raw_user_meta_data ->> 'role', 'customer') = 'artist' then 'pending'
      else 'active'
    end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ────────────────────────────────────────────────────────────
-- 3. PAINTINGS
-- ────────────────────────────────────────────────────────────
create table if not exists public.paintings (
  id          text primary key,
  title       text not null default '',
  description text not null default '',
  size        text not null default '',
  medium      text not null default '',
  price       integer not null default 0,
  image       text not null default '/assets/portfolio-artwork.jpeg',
  position    text not null default '50% 50%',
  category    text not null default 'Canvas painting',
  artist_id   uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.paintings enable row level security;

-- Anyone can view paintings (public shop)
create policy "Paintings are viewable by everyone"
  on public.paintings for select
  using (true);

-- Only admins can insert/update/delete (enforced server-side, but RLS as backup)
create policy "Admins can insert paintings"
  on public.paintings for insert
  with check (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Admins can update paintings"
  on public.paintings for update
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Admins can delete paintings"
  on public.paintings for delete
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- ────────────────────────────────────────────────────────────
-- 4. CART ITEMS
-- ────────────────────────────────────────────────────────────
create table if not exists public.cart_items (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  painting_id text not null references public.paintings (id) on delete cascade,
  quantity    integer not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now(),
  unique (user_id, painting_id)
);

alter table public.cart_items enable row level security;

-- Users can only access their own cart
create policy "Users can view own cart"
  on public.cart_items for select
  using (auth.uid() = user_id);

create policy "Users can insert own cart items"
  on public.cart_items for insert
  with check (auth.uid() = user_id);

create policy "Users can update own cart items"
  on public.cart_items for update
  using (auth.uid() = user_id);

create policy "Users can delete own cart items"
  on public.cart_items for delete
  using (auth.uid() = user_id);

create index if not exists idx_cart_items_user_id on public.cart_items (user_id);

-- ────────────────────────────────────────────────────────────
-- 5. ORDERS
-- ────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id          text primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  items       jsonb not null default '[]',
  total       integer not null default 0,
  status      text not null default 'Pending confirmation',
  created_at  timestamptz not null default now()
);

alter table public.orders enable row level security;

-- Users can see their own orders
create policy "Users can view own orders"
  on public.orders for select
  using (auth.uid() = user_id);

-- Admins can see all orders
create policy "Admins can view all orders"
  on public.orders for select
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Authenticated users can insert orders (for themselves)
create policy "Users can insert own orders"
  on public.orders for insert
  with check (auth.uid() = user_id);

create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 6. AUDIT LOGS
-- ────────────────────────────────────────────────────────────
create table if not exists public.audit_logs (
  id            bigserial primary key,
  admin_user_id uuid references public.profiles (id) on delete set null,
  action        text not null default '',
  target_id     text not null default '',
  created_at    timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

-- Only admins can read audit logs
create policy "Admins can view audit logs"
  on public.audit_logs for select
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- Service role inserts audit logs server-side
create policy "Service role can insert audit logs"
  on public.audit_logs for insert
  with check (true);

create index if not exists idx_audit_logs_admin on public.audit_logs (admin_user_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 7. PORTFOLIO CONTENT (draft + published CMS document)
-- ────────────────────────────────────────────────────────────
create table if not exists public.portfolio_content (
  id            text primary key,
  draft         jsonb not null default '{}'::jsonb,
  published     jsonb not null default '{}'::jsonb,
  updated_by    uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now(),
  published_at  timestamptz
);

alter table public.portfolio_content enable row level security;

create policy "Published portfolio is viewable by everyone"
  on public.portfolio_content for select
  using (true);

create policy "Admins can manage portfolio content"
  on public.portfolio_content for all
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_portfolio_content_updated_at on public.portfolio_content (updated_at desc);
