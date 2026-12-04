-- ============================================================
-- Rohane's Art Center — Per-Service Enquiry Tables
-- Run this in your Supabase project's SQL Editor
-- These tables are required by the /api/enquiries route in server.js
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. PAINTING CLASSES
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_painting_classes (
  id              text primary key,
  user_id         uuid references public.profiles (id) on delete set null,
  name            text not null default '',
  phone           text not null default '',
  email           text not null default '',
  preferred_batch text not null default '',
  message         text not null default '',
  status          text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at      timestamptz not null default now()
);

alter table public.enquiry_painting_classes enable row level security;

create policy "Anyone can insert painting class enquiries"
  on public.enquiry_painting_classes for insert with check (true);

create policy "Users can view own painting class enquiries"
  on public.enquiry_painting_classes for select
  using (auth.uid() = user_id);

create policy "Admins can view all painting class enquiries"
  on public.enquiry_painting_classes for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update painting class enquiries"
  on public.enquiry_painting_classes for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_painting_classes_user  on public.enquiry_painting_classes (user_id);
create index if not exists idx_eq_painting_classes_ts    on public.enquiry_painting_classes (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 2. CUSTOM PORTRAITS
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_custom_portraits (
  id              text primary key,
  user_id         uuid references public.profiles (id) on delete set null,
  name            text not null default '',
  phone           text not null default '',
  email           text not null default '',
  size_style      text not null default '',
  budget          text not null default '',
  reference_image text not null default '',
  status          text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at      timestamptz not null default now()
);

alter table public.enquiry_custom_portraits enable row level security;

create policy "Anyone can insert portrait enquiries"
  on public.enquiry_custom_portraits for insert with check (true);

create policy "Users can view own portrait enquiries"
  on public.enquiry_custom_portraits for select
  using (auth.uid() = user_id);

create policy "Admins can view all portrait enquiries"
  on public.enquiry_custom_portraits for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update portrait enquiries"
  on public.enquiry_custom_portraits for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_portraits_user  on public.enquiry_custom_portraits (user_id);
create index if not exists idx_eq_portraits_ts    on public.enquiry_custom_portraits (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 3. WALL / MURAL PAINTING
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_wall_murals (
  id          text primary key,
  user_id     uuid references public.profiles (id) on delete set null,
  name        text not null default '',
  phone       text not null default '',
  email       text not null default '',
  location    text not null default '',
  description text not null default '',
  photos      text not null default '',
  status      text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at  timestamptz not null default now()
);

alter table public.enquiry_wall_murals enable row level security;

create policy "Anyone can insert mural enquiries"
  on public.enquiry_wall_murals for insert with check (true);

create policy "Users can view own mural enquiries"
  on public.enquiry_wall_murals for select
  using (auth.uid() = user_id);

create policy "Admins can view all mural enquiries"
  on public.enquiry_wall_murals for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update mural enquiries"
  on public.enquiry_wall_murals for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_murals_user  on public.enquiry_wall_murals (user_id);
create index if not exists idx_eq_murals_ts    on public.enquiry_wall_murals (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 4. IDOL PAINTING
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_idol_paintings (
  id             text primary key,
  user_id        uuid references public.profiles (id) on delete set null,
  name           text not null default '',
  phone          text not null default '',
  email          text not null default '',
  idol_type      text not null default '',
  size           text not null default '',
  needed_by_date text not null default '',
  status         text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at     timestamptz not null default now()
);

alter table public.enquiry_idol_paintings enable row level security;

create policy "Anyone can insert idol painting enquiries"
  on public.enquiry_idol_paintings for insert with check (true);

create policy "Users can view own idol enquiries"
  on public.enquiry_idol_paintings for select
  using (auth.uid() = user_id);

create policy "Admins can view all idol enquiries"
  on public.enquiry_idol_paintings for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update idol enquiries"
  on public.enquiry_idol_paintings for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_idol_user  on public.enquiry_idol_paintings (user_id);
create index if not exists idx_eq_idol_ts    on public.enquiry_idol_paintings (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 5. MEHENDI BOOKINGS
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_mehendi_bookings (
  id                text primary key,
  user_id           uuid references public.profiles (id) on delete set null,
  name              text not null default '',
  phone             text not null default '',
  email             text not null default '',
  event_date        text not null default '',
  group_size        text not null default '',
  design_preference text not null default '',
  status            text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at        timestamptz not null default now()
);

alter table public.enquiry_mehendi_bookings enable row level security;

create policy "Anyone can insert mehendi enquiries"
  on public.enquiry_mehendi_bookings for insert with check (true);

create policy "Users can view own mehendi enquiries"
  on public.enquiry_mehendi_bookings for select
  using (auth.uid() = user_id);

create policy "Admins can view all mehendi enquiries"
  on public.enquiry_mehendi_bookings for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update mehendi enquiries"
  on public.enquiry_mehendi_bookings for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_mehendi_user  on public.enquiry_mehendi_bookings (user_id);
create index if not exists idx_eq_mehendi_ts    on public.enquiry_mehendi_bookings (created_at desc);

-- ────────────────────────────────────────────────────────────
-- 6. CUSTOM PAINTING REQUESTS (separate from portrait)
-- ────────────────────────────────────────────────────────────
create table if not exists public.enquiry_custom_paintings (
  id                text primary key,
  user_id           uuid references public.profiles (id) on delete set null,
  name              text not null default '',
  phone             text not null default '',
  email             text not null default '',
  size              text not null default '',
  budget_range      text not null default '',
  description_theme text not null default '',
  reference_image   text not null default '',
  status            text not null default 'New' check (status in ('New','Contacted','Closed')),
  created_at        timestamptz not null default now()
);

alter table public.enquiry_custom_paintings enable row level security;

create policy "Anyone can insert custom painting enquiries"
  on public.enquiry_custom_paintings for insert with check (true);

create policy "Users can view own custom painting enquiries"
  on public.enquiry_custom_paintings for select
  using (auth.uid() = user_id);

create policy "Admins can view all custom painting enquiries"
  on public.enquiry_custom_paintings for select
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Admins can update custom painting enquiries"
  on public.enquiry_custom_paintings for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create index if not exists idx_eq_custom_painting_user  on public.enquiry_custom_paintings (user_id);
create index if not exists idx_eq_custom_painting_ts    on public.enquiry_custom_paintings (created_at desc);
