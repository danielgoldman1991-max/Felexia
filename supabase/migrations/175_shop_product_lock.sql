-- 175: lock organizations.product and shop_addon after insert.
-- Migration 174 is already applied. Do not edit it. This file is not applied.
-- An organization admin can no longer change these columns through the generic
-- update policy. postgres and service_role can. A shop company is created with
-- the columns already set.

create or replace function app_private.guard_shop_product_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text;
begin
  if new.product is not distinct from old.product
     and new.shop_addon is not distinct from old.shop_addon then
    return new;
  end if;
  -- SECURITY DEFINER changes current_user, but not the caller's SET ROLE GUC.
  -- A normal postgres session reports role as 'none', not as an empty string.
  actor := nullif(btrim(coalesce(pg_catalog.current_setting('role', true), '')), '');
  if actor is null or actor = 'none' then
    actor := session_user;
  end if;
  if actor in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  raise exception 'SHOP_PRODUCT_LOCKED' using errcode = '42501';
end;
$$;

revoke all on function app_private.guard_shop_product_columns() from public, anon, authenticated, service_role;

drop trigger if exists organizations_guard_shop_product on public.organizations;
create trigger organizations_guard_shop_product
before update on public.organizations
for each row
execute function app_private.guard_shop_product_columns();

create or replace function public.create_shop_organization(
  p_name text,
  p_slug text,
  p_admin_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_email text;
  v_organization_id uuid;
  v_role_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'SHOP_SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.organization_members
    where user_id = v_user_id and status = 'active'
  ) then
    raise exception 'SHOP_ORGANIZATION_EXISTS' using errcode = '42501';
  end if;
  if exists (select 1 from public.organizations where slug = trim(p_slug)) then
    raise exception 'SHOP_SLUG_EXISTS' using errcode = '23505';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  insert into public.profiles (id, full_name, email, created_at, updated_at)
  values (v_user_id, p_admin_name, v_email, pg_catalog.now(), pg_catalog.now())
  on conflict (id) do update
    set full_name = coalesce(public.profiles.full_name, excluded.full_name),
        email = coalesce(public.profiles.email, excluded.email),
        updated_at = pg_catalog.now();

  insert into public.organizations (
    name, slug, product, shop_addon, onboarding_completed, onboarding_completed_at
  )
  values (
    trim(p_name), trim(p_slug), 'shop', false, true, pg_catalog.now()
  )
  returning id into v_organization_id;

  insert into public.roles (organization_id, name, description)
  values (v_organization_id, 'admin', 'Administrateur')
  returning id into v_role_id;

  insert into public.organization_members (organization_id, user_id, role_id, status)
  values (v_organization_id, v_user_id, v_role_id, 'active');

  return v_organization_id;
end;
$$;

revoke all on function public.create_shop_organization(text, text, text) from public, anon, service_role;
grant execute on function public.create_shop_organization(text, text, text) to authenticated;

create or replace function public.set_organization_shop_product(
  p_organization_id uuid,
  p_product text,
  p_shop_addon boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text;
begin
  if p_product not in ('erp', 'shop') then
    raise exception 'SHOP_PRODUCT_INVALID' using errcode = '22023';
  end if;
  -- A normal postgres session reports role as 'none', not as an empty string.
  actor := nullif(btrim(coalesce(pg_catalog.current_setting('role', true), '')), '');
  if actor is null or actor = 'none' then
    actor := session_user;
  end if;
  if actor not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'SHOP_PRODUCT_LOCKED' using errcode = '42501';
  end if;
  update public.organizations
    set product = p_product, shop_addon = p_shop_addon
    where id = p_organization_id;
end;
$$;

revoke all on function public.set_organization_shop_product(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.set_organization_shop_product(uuid, text, boolean) to service_role;
