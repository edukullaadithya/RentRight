-- RentRight Supabase Postgres Schema
-- Run this once in your Supabase Dashboard -> SQL Editor -> New Query.

create table if not exists public.properties (
  id text primary key,
  title text not null,
  type text not null,
  city text not null,
  locality text not null,
  address text not null,
  latitude double precision,
  longitude double precision,
  rent integer not null check (rent >= 1000),
  deposit integer not null default 0 check (deposit >= 0),
  area_sqft integer not null check (area_sqft >= 50),
  bathrooms integer not null default 1 check (bathrooms >= 1),
  floor text not null default '',
  furnishing text not null,
  amenities text[] not null default '{}',
  tenant_preference text not null default 'Anyone',
  images text[] not null default '{}',
  description text not null,
  available_from text not null,
  status text not null default 'available' check (status in ('available', 'occupied', 'hidden')),
  owner_name text not null,
  owner_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visits (
  id text primary key,
  property_id text not null references public.properties(id) on delete cascade,
  user_id text not null,
  date text not null,
  slot text not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined', 'completed', 'cancelled')),
  admin_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.inquiries (
  id text primary key,
  property_id text not null references public.properties(id) on delete cascade,
  user_id text,
  name text not null,
  email text not null,
  phone text not null default '',
  message text not null,
  status text not null default 'open' check (status in ('open', 'replied', 'closed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_properties_city_status on public.properties (city, status);
create index if not exists idx_properties_lat_lng on public.properties (latitude, longitude);
create index if not exists idx_visits_property_id on public.visits (property_id);
create index if not exists idx_visits_user_id on public.visits (user_id);
create index if not exists idx_inquiries_property_id on public.inquiries (property_id);

-- Helper: checks whether the current JWT belongs to an Admin account
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin',
    false
  );
$$;

alter table public.properties enable row level security;
alter table public.visits enable row level security;
alter table public.inquiries enable row level security;

-- Properties policies
drop policy if exists "Public can view non-hidden properties" on public.properties;
create policy "Public can view non-hidden properties"
  on public.properties for select
  using (status <> 'hidden' or public.is_admin());

drop policy if exists "Admins can insert properties" on public.properties;
create policy "Admins can insert properties"
  on public.properties for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update properties" on public.properties;
create policy "Admins can update properties"
  on public.properties for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete properties" on public.properties;
create policy "Admins can delete properties"
  on public.properties for delete
  to authenticated
  using (public.is_admin());

-- Visits policies
drop policy if exists "Users view own visits and admins view all" on public.visits;
create policy "Users view own visits and admins view all"
  on public.visits for select
  to authenticated
  using (auth.uid()::text = user_id or public.is_admin());

drop policy if exists "Users can request visits" on public.visits;
create policy "Users can request visits"
  on public.visits for insert
  to authenticated
  with check (auth.uid()::text = user_id);

drop policy if exists "Users cancel own visits or admins update any" on public.visits;
create policy "Users cancel own visits or admins update any"
  on public.visits for update
  to authenticated
  using (auth.uid()::text = user_id or public.is_admin())
  with check (auth.uid()::text = user_id or public.is_admin());

drop policy if exists "Admins can delete visits" on public.visits;
create policy "Admins can delete visits"
  on public.visits for delete
  to authenticated
  using (public.is_admin());

-- Inquiries policies
drop policy if exists "Anyone can submit an inquiry" on public.inquiries;
create policy "Anyone can submit an inquiry"
  on public.inquiries for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admins can view inquiries" on public.inquiries;
create policy "Admins can view inquiries"
  on public.inquiries for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update inquiries" on public.inquiries;
create policy "Admins can update inquiries"
  on public.inquiries for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete inquiries" on public.inquiries;
create policy "Admins can delete inquiries"
  on public.inquiries for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Table permissions
-- New Supabase projects don't expose new tables to the API keys automatically,
-- so grant them here. Row-level security policies above still decide which
-- rows each visitor may read or change.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Website visitors (publishable key, not logged in)
grant select on public.properties to anon;
grant insert on public.inquiries to anon;

-- Logged-in renters and admins
grant select, insert, update, delete on public.properties to authenticated;
grant select, insert, update, delete on public.visits to authenticated;
grant select, insert, update, delete on public.inquiries to authenticated;

-- Server scripts using the secret key (npm run grant-admin, maintenance); bypasses RLS
grant all on public.properties, public.visits, public.inquiries to service_role;

-- ---------------------------------------------------------------------------
-- Check: the result of running this file. Every column should be true.
-- ---------------------------------------------------------------------------
select
  has_table_privilege('anon', 'public.properties', 'select')            as visitors_can_read_listings,
  has_table_privilege('anon', 'public.inquiries', 'insert')             as visitors_can_send_inquiries,
  has_table_privilege('authenticated', 'public.properties', 'insert')   as logged_in_can_add_listings,
  has_table_privilege('service_role', 'public.properties', 'select')    as secret_key_can_read,
  has_table_privilege('service_role', 'public.properties', 'insert')    as secret_key_can_insert;
