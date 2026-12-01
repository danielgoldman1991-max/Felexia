-- 176: server gate for Felexia Shop RPCs. Additive. Apply manually. Do not wrap in begin/commit.
-- Not applied. 174 (open PR) adds organizations.product and organizations.shop_addon.
-- 175 is left for that line of work. This file is the next number after 175.
--
-- The web gate (SHOP_PUBLIC / SHOP_ALLOWED_ORG_IDS) does not run when the phone
-- calls shop_* directly. app_private.shop_org() and app_private.shop_actor() now
-- raise SHOP_DISABLED unless the company is enabled. ATLAS DISTRIBUTION
-- 4b98f2cb-5277-4660-b661-e627e2d1ebb4 is allowlisted when that organization row
-- exists, so /boutique and /shop keep working for that company.
-- public_enabled mirrors SHOP_PUBLIC=1. It stays false. organizations.product = 'shop'
-- and organizations.shop_addon are honored only when those columns exist.

create table if not exists app_private.shop_rollout (
  id boolean primary key default true check (id),
  public_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into app_private.shop_rollout (id, public_enabled)
values (true, false)
on conflict (id) do nothing;

create table if not exists app_private.shop_allowed_organizations (
  organization_id uuid primary key,
  created_at timestamptz not null default now()
);

insert into app_private.shop_allowed_organizations (organization_id)
select organization.id
from public.organizations as organization
where organization.id = '4b98f2cb-5277-4660-b661-e627e2d1ebb4'::uuid
on conflict (organization_id) do nothing;

revoke all on table app_private.shop_rollout from public, anon, authenticated;
revoke all on table app_private.shop_allowed_organizations from public, anon, authenticated;

create or replace function app_private.shop_is_enabled(p_org uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  v_public boolean := false;
  v_text text;
  v_flag boolean := false;
begin
  if p_org is null then
    return false;
  end if;

  select rollout.public_enabled into v_public
  from app_private.shop_rollout as rollout
  where rollout.id;
  if coalesce(v_public, false) then
    return true;
  end if;

  if exists (
    select 1
    from app_private.shop_allowed_organizations as allowed
    where allowed.organization_id = p_org
  ) then
    return true;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'organizations'
      and column_name = 'product'
  ) then
    execute 'select product from public.organizations where id = $1'
      into v_text
      using p_org;
    if lower(btrim(coalesce(v_text, ''))) = 'shop' then
      return true;
    end if;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'organizations'
      and column_name = 'shop_addon'
  ) then
    execute 'select shop_addon from public.organizations where id = $1'
      into v_flag
      using p_org;
    if coalesce(v_flag, false) then
      return true;
    end if;
  end if;

  return false;
end;
$$;

revoke all on function app_private.shop_is_enabled(uuid) from public, anon, authenticated;

create or replace function app_private.shop_assert_enabled(p_org uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
begin
  if p_org is not null and not app_private.shop_is_enabled(p_org) then
    raise exception 'SHOP_DISABLED' using errcode = '42501';
  end if;
end;
$$;

revoke all on function app_private.shop_assert_enabled(uuid) from public, anon, authenticated;

create or replace function app_private.shop_org()
returns uuid
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid;
begin
  select member.organization_id into v_org
  from public.organization_members as member
  where member.user_id = auth.uid()
    and member.status = 'active'
  order by member.created_at
  limit 1;
  if v_org is not null then
    perform app_private.shop_assert_enabled(v_org);
  end if;
  return v_org;
end;
$$;

revoke all on function app_private.shop_org() from public, anon, authenticated;

create or replace function app_private.shop_actor(p_organization_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  perform app_private.shop_assert_enabled(p_organization_id);
  if app_private.is_read_only_org_member(p_organization_id) then
    raise exception 'SHOP_READ_ONLY' using errcode = '42501';
  end if;
  perform app_private.assert_essential_write_access(p_organization_id);
  return auth.uid();
end;
$$;

revoke all on function app_private.shop_actor(uuid) from public, anon, authenticated;

create or replace function public.shop_get_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  select member.organization_id into v_org
  from public.organization_members as member
  where member.user_id = auth.uid()
    and member.status = 'active'
  order by member.created_at
  limit 1;
  if v_org is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enabled', app_private.shop_is_enabled(v_org),
    'organizationId', v_org
  );
end;
$$;

revoke all on function public.shop_get_access() from public, anon;
grant execute on function public.shop_get_access() to authenticated;

create or replace function public.shop_quick_create_product(
  p_name text,
  p_barcode text,
  p_price_ttc numeric,
  p_tax_rate numeric
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid := app_private.shop_org();
  v_actor uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_barcode text := nullif(btrim(coalesce(p_barcode, '')), '');
  v_rate numeric := round(coalesce(p_tax_rate, -1), 2);
  v_ttc numeric := round(coalesce(p_price_ttc, -1), 2);
  v_ht numeric;
  v_tax uuid;
  v_id uuid := gen_random_uuid();
  v_existing uuid;
begin
  if v_org is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  v_actor := app_private.shop_actor(v_org);
  if v_name = '' or char_length(v_name) > 160 or v_ttc < 0 or v_ttc > 1000000 or v_rate < 0 or v_rate > 100 then
    raise exception 'SHOP_PAYLOAD' using errcode = '22023';
  end if;
  if v_barcode is not null and char_length(v_barcode) > 64 then
    raise exception 'SHOP_PAYLOAD' using errcode = '22023';
  end if;
  if v_barcode is not null then
    select product.id into v_existing
    from public.products as product
    where product.organization_id = v_org
      and product.barcode = v_barcode
      and product.archived_at is null
    limit 1;
    if v_existing is not null then
      return v_existing;
    end if;
  end if;

  v_ht := round(v_ttc * 100 / (100 + v_rate), 2);
  select rate.id into v_tax
  from public.tax_rates as rate
  where rate.archived_at is null
    and rate.rate = v_rate
    and (rate.organization_id = v_org or rate.organization_id is null)
  order by (rate.organization_id is not distinct from v_org) desc, rate.created_at
  limit 1;

  insert into public.products (
    id, organization_id, type, name, barcode,
    purchase_price, sale_price, purchase_price_ht, sale_price_ht, sale_price_ttc,
    tax_rate_id, track_stock, current_stock, is_sellable, status, created_by
  ) values (
    v_id, v_org, 'product', v_name, v_barcode,
    0, v_ht, 0, v_ht, v_ttc,
    v_tax, false, 0, true, 'active', v_actor
  );
  return v_id;
exception
  when unique_violation then
    if v_barcode is null then
      raise;
    end if;
    select product.id into v_existing
    from public.products as product
    where product.organization_id = v_org
      and product.barcode = v_barcode
      and product.archived_at is null
    limit 1;
    if v_existing is null then
      raise;
    end if;
    return v_existing;
end;
$$;

revoke all on function public.shop_quick_create_product(text, text, numeric, numeric) from public, anon;
grant execute on function public.shop_quick_create_product(text, text, numeric, numeric) to authenticated;
