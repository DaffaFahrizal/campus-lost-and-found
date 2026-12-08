-- =============================================================================
-- Campus Lost & Found — Instant Publishing System Schema
-- Strict separation of public Realtime-safe tables and private admin-only tables
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Helper: automatically keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Admin roster
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "Admins can view admin roster" on public.admin_users;
create policy "Admins can view admin roster"
  on public.admin_users
  for select
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 3. LOST REPORTS (PUBLIC TABLE — Realtime-safe, NO PII or secret fields)
-- =============================================================================
create table if not exists public.lost_reports (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique,
  item_name text not null,
  category text not null check (
    category in (
      'electronics',
      'ids_cards',
      'keys',
      'bags_wallets',
      'clothing',
      'books_stationery',
      'accessories',
      'other'
    )
  ),
  public_description text not null,
  lost_date date not null,
  location text not null,
  image_path text,
  image_url text,
  status text not null default 'active' check (status in ('active', 'resolved', 'archived')),
  is_hidden boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_reports_public_feed
  on public.lost_reports (is_hidden, status, published_at desc);

create index if not exists idx_lost_reports_category
  on public.lost_reports (category);

create index if not exists idx_lost_reports_tracking_id
  on public.lost_reports (tracking_id);

drop trigger if exists trg_lost_reports_updated_at on public.lost_reports;
create trigger trg_lost_reports_updated_at
  before update on public.lost_reports
  for each row
  execute function public.set_updated_at();

alter table public.lost_reports enable row level security;

drop policy if exists "Public can view non-hidden lost reports" on public.lost_reports;
create policy "Public can view non-hidden lost reports"
  on public.lost_reports
  for select
  to anon, authenticated
  using (is_hidden = false);

drop policy if exists "Admins can view all lost reports" on public.lost_reports;
create policy "Admins can view all lost reports"
  on public.lost_reports
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update lost reports" on public.lost_reports;
create policy "Admins can update lost reports"
  on public.lost_reports
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete lost reports" on public.lost_reports;
create policy "Admins can delete lost reports"
  on public.lost_reports
  for delete
  to authenticated
  using (public.is_admin());

-- Note: No direct public INSERT/UPDATE/DELETE policies.
-- All public submissions are validated and inserted server-side via service role.

-- =============================================================================
-- 4. LOST REPORT PRIVATE DETAILS (ADMIN / SERVICE-ROLE ONLY — NEVER in Realtime)
-- =============================================================================
create table if not exists public.lost_report_private (
  report_id uuid primary key references public.lost_reports(id) on delete cascade,
  reporter_name text not null,
  reporter_email text not null,
  reporter_phone text,
  secret_details text,
  sensitive_serial_number text,
  admin_notes text,
  content_fingerprint text not null,
  submitter_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_report_private_fingerprint
  on public.lost_report_private (content_fingerprint, created_at desc);

drop trigger if exists trg_lost_report_private_updated_at on public.lost_report_private;
create trigger trg_lost_report_private_updated_at
  before update on public.lost_report_private
  for each row
  execute function public.set_updated_at();

alter table public.lost_report_private enable row level security;

drop policy if exists "Admins can view lost private details" on public.lost_report_private;
create policy "Admins can view lost private details"
  on public.lost_report_private
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update lost private details" on public.lost_report_private;
create policy "Admins can update lost private details"
  on public.lost_report_private
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete lost private details" on public.lost_report_private;
create policy "Admins can delete lost private details"
  on public.lost_report_private
  for delete
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 5. FOUND ITEMS (PUBLIC TABLE — Realtime-safe, NO PII or secret fields)
-- =============================================================================
create table if not exists public.found_items (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique,
  item_name text not null,
  category text not null check (
    category in (
      'electronics',
      'ids_cards',
      'keys',
      'bags_wallets',
      'clothing',
      'books_stationery',
      'accessories',
      'other'
    )
  ),
  public_description text not null,
  found_date date not null,
  location text not null,
  image_path text,
  image_url text,
  status text not null default 'available' check (status in ('available', 'claimed', 'returned', 'archived')),
  is_hidden boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_items_public_feed
  on public.found_items (is_hidden, status, published_at desc);

create index if not exists idx_found_items_category
  on public.found_items (category);

create index if not exists idx_found_items_tracking_id
  on public.found_items (tracking_id);

drop trigger if exists trg_found_items_updated_at on public.found_items;
create trigger trg_found_items_updated_at
  before update on public.found_items
  for each row
  execute function public.set_updated_at();

alter table public.found_items enable row level security;

drop policy if exists "Public can view non-hidden found items" on public.found_items;
create policy "Public can view non-hidden found items"
  on public.found_items
  for select
  to anon, authenticated
  using (is_hidden = false);

drop policy if exists "Admins can view all found items" on public.found_items;
create policy "Admins can view all found items"
  on public.found_items
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update found items" on public.found_items;
create policy "Admins can update found items"
  on public.found_items
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete found items" on public.found_items;
create policy "Admins can delete found items"
  on public.found_items
  for delete
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 6. FOUND ITEM PRIVATE DETAILS (ADMIN / SERVICE-ROLE ONLY — NEVER in Realtime)
-- =============================================================================
create table if not exists public.found_item_private (
  item_id uuid primary key references public.found_items(id) on delete cascade,
  finder_name text not null,
  finder_email text not null,
  finder_phone text,
  dropoff_location text,
  secret_details text,
  sensitive_serial_number text,
  admin_notes text,
  content_fingerprint text not null,
  submitter_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_item_private_fingerprint
  on public.found_item_private (content_fingerprint, created_at desc);

drop trigger if exists trg_found_item_private_updated_at on public.found_item_private;
create trigger trg_found_item_private_updated_at
  before update on public.found_item_private
  for each row
  execute function public.set_updated_at();

alter table public.found_item_private enable row level security;

drop policy if exists "Admins can view found private details" on public.found_item_private;
create policy "Admins can view found private details"
  on public.found_item_private
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update found private details" on public.found_item_private;
create policy "Admins can update found private details"
  on public.found_item_private
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete found private details" on public.found_item_private;
create policy "Admins can delete found private details"
  on public.found_item_private
  for delete
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 7. CLAIMS (PRIVATE TABLE — ADMIN / SERVICE-ROLE ONLY, NEVER in Realtime)
-- =============================================================================
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  claimant_name text not null,
  claimant_email text not null,
  claimant_phone text,
  ownership_proof text not null,
  evidence_path text,
  status text not null default 'pending' check (
    status in ('pending', 'under_review', 'approved', 'rejected', 'completed')
  ),
  admin_notes text,
  reviewed_by uuid references public.admin_users(user_id) on delete set null,
  reviewed_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_claims_found_item
  on public.claims (found_item_id, created_at desc);

create index if not exists idx_claims_status
  on public.claims (status, created_at desc);

create index if not exists idx_claims_tracking_id
  on public.claims (tracking_id);

drop trigger if exists trg_claims_updated_at on public.claims;
create trigger trg_claims_updated_at
  before update on public.claims
  for each row
  execute function public.set_updated_at();

alter table public.claims enable row level security;

drop policy if exists "Admins can view claims" on public.claims;
create policy "Admins can view claims"
  on public.claims
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update claims" on public.claims;
create policy "Admins can update claims"
  on public.claims
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete claims" on public.claims;
create policy "Admins can delete claims"
  on public.claims
  for delete
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 8. LISTING FLAGS (Public INSERT only; Admin SELECT & UPDATE)
-- =============================================================================
create table if not exists public.listing_flags (
  id uuid primary key default gen_random_uuid(),
  listing_type text not null check (listing_type in ('lost', 'found')),
  listing_id uuid not null,
  reason text not null check (
    reason in ('suspicious', 'misleading', 'duplicate', 'inappropriate', 'sensitive_info', 'other')
  ),
  details text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'action_taken')),
  admin_notes text,
  reviewed_by uuid references public.admin_users(user_id) on delete set null,
  reviewed_at timestamptz,
  reporter_ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_listing_flags_status
  on public.listing_flags (status, created_at desc);

create index if not exists idx_listing_flags_target
  on public.listing_flags (listing_type, listing_id);

drop trigger if exists trg_listing_flags_updated_at on public.listing_flags;
create trigger trg_listing_flags_updated_at
  before update on public.listing_flags
  for each row
  execute function public.set_updated_at();

alter table public.listing_flags enable row level security;

drop policy if exists "Public can insert open listing flags" on public.listing_flags;
create policy "Public can insert open listing flags"
  on public.listing_flags
  for insert
  to anon, authenticated
  with check (
    status = 'open'
    and reviewed_by is null
    and reviewed_at is null
    and admin_notes is null
  );

drop policy if exists "Admins can view listing flags" on public.listing_flags;
create policy "Admins can view listing flags"
  on public.listing_flags
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update listing flags" on public.listing_flags;
create policy "Admins can update listing flags"
  on public.listing_flags
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- 9. ACTIVITY LOGS (ADMIN / SERVER-ONLY)
-- =============================================================================
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null check (actor_type in ('admin', 'system', 'public')),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null,
  entity_type text not null check (entity_type in ('lost_report', 'found_item', 'claim', 'listing_flag')),
  entity_id uuid not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created_at
  on public.activity_logs (created_at desc);

create index if not exists idx_activity_logs_entity
  on public.activity_logs (entity_type, entity_id);

alter table public.activity_logs enable row level security;

drop policy if exists "Admins can view activity logs" on public.activity_logs;
create policy "Admins can view activity logs"
  on public.activity_logs
  for select
  to authenticated
  using (public.is_admin());

-- =============================================================================
-- 10. SUPABASE STORAGE BUCKETS & POLICIES
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-item-images',
  'public-item-images',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-evidence',
  'private-evidence',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access ONLY for public-item-images.
-- No direct client INSERT/UPDATE/DELETE policies on either bucket:
-- all uploads are validated and written server-side using service_role.
drop policy if exists "Public read access for public item images" on storage.objects;
create policy "Public read access for public item images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'public-item-images');

-- =============================================================================
-- 11. REALTIME PUBLICATION (STRICTLY PUBLIC TABLES ONLY)
-- =============================================================================
alter table public.lost_reports replica identity full;
alter table public.found_items replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'lost_reports'
    ) then
      alter publication supabase_realtime add table public.lost_reports;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'found_items'
    ) then
      alter publication supabase_realtime add table public.found_items;
    end if;
  end if;
end $$;
