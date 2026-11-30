-- 161: staff PINs, business preset, and café/restaurant tables.
-- File only. Do not apply until reviewed. PIN hashes are written by the app
-- (SHA-256 of organization id + PIN). The raw PIN is never stored.
-- Not applied to production.

begin;

alter table public.shop_settings
  add column if not exists business_type text;

alter table public.shop_settings
  drop constraint if exists shop_settings_business_type_check;
alter table public.shop_settings
  add constraint shop_settings_business_type_check
  check (business_type is null or business_type in ('grocery', 'clothing', 'cafe', 'restaurant', 'bar', 'snack'));

alter table public.shop_tickets
  add column if not exists cashier_name text;

create table if not exists public.shop_staff (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  role text not null check (role in ('cashier', 'server', 'manager')),
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_tables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  zone text not null check (zone in ('salle', 'terrasse', 'lounge')),
  name text not null,
  status text not null default 'free' check (status in ('free', 'occupied', 'topay')),
  server_name text,
  unique (organization_id, zone, name)
);

create table if not exists public.shop_tabs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  table_id uuid not null references public.shop_tables(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'sent', 'paid')),
  note text,
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.shop_staff enable row level security;
alter table public.shop_tables enable row level security;
alter table public.shop_tabs enable row level security;

grant select, insert, update, delete on public.shop_staff to authenticated;
grant select, insert, update, delete on public.shop_tables to authenticated;
grant select, insert, update, delete on public.shop_tabs to authenticated;

drop policy if exists shop_staff_member on public.shop_staff;
create policy shop_staff_member on public.shop_staff
for all to authenticated
using (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id))
with check (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id));

drop policy if exists shop_tables_member on public.shop_tables;
create policy shop_tables_member on public.shop_tables
for all to authenticated
using (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id))
with check (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id));

drop policy if exists shop_tabs_member on public.shop_tabs;
create policy shop_tabs_member on public.shop_tabs
for all to authenticated
using (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id))
with check (app_private.is_org_member(organization_id) and not app_private.is_read_only_org_member(organization_id));

commit;
