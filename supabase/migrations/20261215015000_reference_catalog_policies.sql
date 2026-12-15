-- Missing catalog policies and uniqueness from 051 and the former
-- 063_create_product_categories_and_units_tables.sql (that file shared
-- version 063 with the accounting migration and was removed).
--
-- Idempotent. Does not rewrite rows. Unique constraints and the
-- case-insensitive unit index are added only when the table has no
-- conflicting duplicates; otherwise a NOTICE is raised and that object
-- is skipped. Policies are replaced in place.
--
-- Lock impact: product_categories and units are small reference tables.
-- DROP/CREATE POLICY takes a brief AccessExclusiveLock. ADD CONSTRAINT
-- and CREATE UNIQUE INDEX validate the table under ShareRowExclusiveLock
-- only when the duplicate pre-check is clean. No scan or lock of
-- accounting, invoice, or storage tables.

create or replace function app_private.catalog_unique_name(p_table regclass, p_columns text[])
returns text
language sql
stable
set search_path = pg_catalog
as $$
  select c.conname
  from pg_constraint c
  where c.conrelid = p_table
    and c.contype = 'u'
    and (
      select array_agg(a.attname::text order by cols.ordinality)
      from unnest(c.conkey) with ordinality as cols(attnum, ordinality)
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = cols.attnum
    ) = p_columns
  limit 1;
$$;

revoke all on function app_private.catalog_unique_name(regclass, text[]) from public, anon, authenticated;

do $catalog$
declare
  existing text;
  duplicates bigint;
begin
  if to_regclass('public.product_categories') is null or to_regclass('public.units') is null then
    raise exception 'CATALOG_TABLES_REQUIRED';
  end if;

  alter table public.product_categories enable row level security;
  alter table public.units enable row level security;

  -- product_categories (organization_id, code). Multiple NULL codes stay allowed.
  existing := app_private.catalog_unique_name('public.product_categories'::regclass, array['organization_id', 'code']);
  if existing is not null then
    raise notice 'product_categories (organization_id, code) already unique via %; left unchanged', existing;
  else
    select count(*) into duplicates
    from (
      select 1
      from public.product_categories
      where code is not null
      group by organization_id, code
      having count(*) > 1
    ) grouped;
    if duplicates > 0 then
      raise notice 'SKIP product_categories_org_code_key: % duplicate (organization_id, code) groups. Remove the duplicates, then re-run this migration.', duplicates;
    else
      alter table public.product_categories
        add constraint product_categories_org_code_key unique (organization_id, code);
    end if;
  end if;

  existing := app_private.catalog_unique_name('public.product_categories'::regclass, array['organization_id', 'name']);
  if existing is not null then
    raise notice 'product_categories (organization_id, name) already unique via %; left unchanged', existing;
  else
    select count(*) into duplicates
    from (
      select 1
      from public.product_categories
      group by organization_id, name
      having count(*) > 1
    ) grouped;
    if duplicates > 0 then
      raise notice 'SKIP product_categories_org_name_key: % duplicate (organization_id, name) groups. Remove the duplicates, then re-run this migration.', duplicates;
    else
      alter table public.product_categories
        add constraint product_categories_org_name_key unique (organization_id, name);
    end if;
  end if;

  existing := app_private.catalog_unique_name('public.units'::regclass, array['organization_id', 'symbol']);
  if existing is not null then
    raise notice 'units (organization_id, symbol) already unique via %; left unchanged', existing;
  else
    select count(*) into duplicates
    from (
      select 1
      from public.units
      group by organization_id, symbol
      having count(*) > 1
    ) grouped;
    if duplicates > 0 then
      raise notice 'SKIP units_org_symbol_key: % duplicate (organization_id, symbol) groups. Remove the duplicates, then re-run this migration.', duplicates;
    else
      alter table public.units
        add constraint units_org_symbol_key unique (organization_id, symbol);
    end if;
  end if;

  if exists (
    select 1 from pg_class index_rel
    join pg_namespace ns on ns.oid = index_rel.relnamespace
    where ns.nspname = 'public' and index_rel.relname = 'idx_units_org_lower_symbol'
  ) then
    raise notice 'idx_units_org_lower_symbol already exists; left unchanged';
  else
    select count(*) into duplicates
    from (
      select 1
      from public.units
      group by organization_id, lower(symbol)
      having count(*) > 1
    ) grouped;
    if duplicates > 0 then
      raise notice 'SKIP idx_units_org_lower_symbol: % case-insensitive duplicate symbol groups. Remove the duplicates, then re-run this migration.', duplicates;
    else
      create unique index idx_units_org_lower_symbol
        on public.units (organization_id, lower(symbol));
    end if;
  end if;
end
$catalog$;

drop policy if exists product_categories_select on public.product_categories;
drop policy if exists product_categories_insert on public.product_categories;
drop policy if exists product_categories_update on public.product_categories;
drop policy if exists product_categories_delete on public.product_categories;

create policy product_categories_select on public.product_categories
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = product_categories.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy product_categories_insert on public.product_categories
  for insert to authenticated
  with check (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = product_categories.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy product_categories_update on public.product_categories
  for update to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = product_categories.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = product_categories.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy product_categories_delete on public.product_categories
  for delete to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = product_categories.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

drop policy if exists units_select on public.units;
drop policy if exists units_insert on public.units;
drop policy if exists units_update on public.units;
drop policy if exists units_delete on public.units;

create policy units_select on public.units
  for select to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = units.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy units_insert on public.units
  for insert to authenticated
  with check (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = units.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy units_update on public.units
  for update to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = units.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = units.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

create policy units_delete on public.units
  for delete to authenticated
  using (
    exists (
      select 1 from public.organization_members member
      where member.organization_id = units.organization_id
        and member.user_id = (select auth.uid())
        and member.status = 'active'
    )
  );

drop function if exists app_private.catalog_unique_name(regclass, text[]);
