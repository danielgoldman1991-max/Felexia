create schema if not exists auth;
create schema if not exists app_private;

do $$ begin
  create role anon;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role authenticated;
exception when duplicate_object then null;
end $$;

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('felexia.test_uid', true), '')::uuid
$$;

create table if not exists public.organizations (
  id uuid primary key,
  name text not null
);

create table if not exists public.roles (
  id uuid primary key,
  organization_id uuid references public.organizations(id),
  name text not null
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null,
  role_id uuid references public.roles(id),
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_settings (
  organization_id uuid primary key references public.organizations(id),
  ticket_width_mm integer,
  prices_include_tax boolean,
  enabled_rates jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid
);

create table if not exists public.shop_registers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  name text not null default 'Caisse',
  code text not null default 'CAISSE',
  is_default boolean not null default true,
  archived_at timestamptz
);

create table if not exists public.shop_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  register_id uuid,
  opened_by uuid,
  closed_by uuid,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_float numeric(14,2) not null default 0,
  expected_cash numeric(14,2),
  counted_cash numeric(14,2),
  difference numeric(14,2),
  notes text,
  status text not null default 'open'
);

create table if not exists public.shop_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  register_id uuid,
  session_id uuid,
  client_key text not null,
  number text,
  invoice_number text,
  kind text not null,
  status text not null,
  third_party_id uuid,
  prices_include_tax boolean not null default true,
  ticket_width_mm integer not null default 80,
  discount_rate numeric(5,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  subtotal_ht numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  change_amount numeric(14,2) not null default 0,
  notes text,
  parent_ticket_id uuid,
  quote_ticket_id uuid,
  seller_name text,
  seller_ice text,
  seller_if text,
  seller_rc text,
  seller_tp text,
  seller_address text,
  customer_name text,
  customer_ice text,
  created_by uuid,
  finalized_at timestamptz,
  unique (organization_id, client_key)
);

create table if not exists public.shop_ticket_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  ticket_id uuid not null,
  line_order integer not null,
  product_id uuid,
  variant_id uuid,
  description text not null,
  sku text,
  barcode text,
  unit_name text,
  quantity numeric(14,3) not null,
  unit_price numeric(14,2) not null,
  discount_rate numeric(5,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  direction text not null,
  subtotal_ht numeric(14,2) not null default 0,
  discount_amount numeric(14,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  track_stock boolean not null default false
);

create table if not exists public.shop_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  ticket_id uuid not null,
  method text not null,
  amount numeric(14,2) not null,
  reference text
);

create table if not exists public.shop_credit_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,
  third_party_id uuid,
  ticket_id uuid,
  session_id uuid,
  direction text,
  amount numeric(14,2),
  method text,
  created_by uuid
);

create table if not exists public.company_settings (
  organization_id uuid primary key,
  legal_name text,
  ice text,
  if_number text,
  rc text,
  tp text,
  address text,
  city text
);

create or replace function app_private.shop_round_div(p_numerator numeric, p_denominator numeric)
returns bigint language sql immutable as $$
  select case when p_denominator = 0 then 0::bigint else round(p_numerator / p_denominator)::bigint end;
$$;

create or replace function app_private.shop_assign_number(p_organization_id uuid, p_series text, p_ticket_id uuid)
returns text language sql as $$
  select 'CS-TEST'
$$;

create or replace function app_private.is_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members member
    where member.organization_id = p_organization_id
      and member.user_id = auth.uid() and member.status = 'active'
  );
$$;

create or replace function app_private.is_org_admin(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members member
    left join public.roles member_role on member_role.id = member.role_id
    where member.organization_id = p_organization_id and member.user_id = auth.uid()
      and member.status = 'active'
      and lower(coalesce(member_role.name, '')) in ('owner', 'admin', 'administrator', 'administrateur')
  );
$$;

create or replace function app_private.is_operator_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members membership
    join public.roles role on role.id = membership.role_id
      and role.organization_id = membership.organization_id
    where membership.organization_id = p_organization_id
      and membership.user_id = auth.uid() and membership.status = 'active'
      and lower(btrim(role.name)) in ('operator', 'operateur', 'opérateur')
  );
$$;

create or replace function app_private.is_read_only_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select false;
$$;

create or replace function app_private.assert_essential_write_access(p_organization_id uuid)
returns void language plpgsql security definer set search_path = public, app_private as $$
begin
  return;
end $$;

create or replace function app_private.shop_org()
returns uuid language sql stable security definer set search_path = public, app_private as $$
  select organization_id from public.organization_members
  where user_id = auth.uid() and status = 'active'
  order by created_at limit 1;
$$;

create or replace function app_private.shop_actor(p_organization_id uuid)
returns uuid language plpgsql stable security definer set search_path = public, app_private as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if app_private.is_read_only_org_member(p_organization_id) then
    raise exception 'SHOP_READ_ONLY' using errcode = '42501';
  end if;
  perform app_private.assert_essential_write_access(p_organization_id);
  return auth.uid();
end $$;

grant execute on function app_private.is_org_member(uuid) to authenticated;
grant execute on function app_private.is_org_admin(uuid) to authenticated;
grant execute on function app_private.is_operator_org_member(uuid) to authenticated;
grant execute on function app_private.is_read_only_org_member(uuid) to authenticated;
grant select on public.shop_tickets to authenticated;
