-- 164: save the business type through a privileged function, and keep
-- table creation, renaming and deletion for administrators and managers.
-- Cashiers can still open a tab and change a table's status.
-- shop_save_settings is unchanged. Not applied.

begin;

create or replace function app_private.shop_can_manage_tables(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app_private
as $$
  select app_private.is_org_admin(p_organization_id)
    or exists (
      select 1
      from public.organization_members as member
      join public.roles as member_role on member_role.id = member.role_id
      where member.organization_id = p_organization_id
        and member.user_id = auth.uid()
        and member.status = 'active'
        and lower(btrim(member_role.name)) in ('manager', 'responsable', 'gerant', 'gérant')
    );
$$;
revoke all on function app_private.shop_can_manage_tables(uuid) from public, anon;
grant execute on function app_private.shop_can_manage_tables(uuid) to authenticated;

create or replace function public.shop_save_business_type(p_type text)
returns void
language plpgsql
security definer
set search_path = public, app_private
as $$
declare v_org uuid := app_private.shop_org();
begin
  if v_org is null or not app_private.shop_can_manage_tables(v_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(v_org);
  if app_private.is_operator_org_member(v_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('grocery', 'clothing', 'cafe', 'restaurant', 'bar', 'snack') then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;
  insert into public.shop_settings (organization_id, business_type, updated_at)
  values (v_org, p_type, now())
  on conflict (organization_id) do update
    set business_type = excluded.business_type,
        updated_at = now();
end $$;
revoke all on function public.shop_save_business_type(text) from public, anon;
grant execute on function public.shop_save_business_type(text) to authenticated;

create or replace function public.shop_guard_table_shape()
returns trigger
language plpgsql
security definer
set search_path = public, app_private
as $$
declare org uuid := case when tg_op = 'DELETE' then old.organization_id else new.organization_id end;
begin
  if tg_op in ('INSERT', 'DELETE') then
    if not app_private.shop_can_manage_tables(org) then
      raise exception 'SHOP_OWNER' using errcode = '42501';
    end if;
  elsif new.name is distinct from old.name or new.zone is distinct from old.zone or new.organization_id is distinct from old.organization_id then
    if not app_private.shop_can_manage_tables(old.organization_id) then
      raise exception 'SHOP_OWNER' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.shop_guard_table_shape() from public, anon, authenticated;

drop trigger if exists shop_guard_table_shape on public.shop_tables;
create trigger shop_guard_table_shape
before insert or update or delete on public.shop_tables
for each row execute function public.shop_guard_table_shape();

drop policy if exists shop_tables_write on public.shop_tables;
drop policy if exists shop_tables_insert on public.shop_tables;
drop policy if exists shop_tables_delete on public.shop_tables;
drop policy if exists shop_tables_update on public.shop_tables;

create policy shop_tables_insert on public.shop_tables
for insert to authenticated
with check (
  app_private.is_org_member(organization_id)
  and not app_private.is_read_only_org_member(organization_id)
  and not app_private.is_operator_org_member(organization_id)
  and app_private.shop_can_manage_tables(organization_id)
);

create policy shop_tables_delete on public.shop_tables
for delete to authenticated
using (
  app_private.is_org_member(organization_id)
  and not app_private.is_read_only_org_member(organization_id)
  and not app_private.is_operator_org_member(organization_id)
  and app_private.shop_can_manage_tables(organization_id)
);

create policy shop_tables_update on public.shop_tables
for update to authenticated
using (
  app_private.is_org_member(organization_id)
  and not app_private.is_read_only_org_member(organization_id)
  and not app_private.is_operator_org_member(organization_id)
)
with check (
  app_private.is_org_member(organization_id)
  and not app_private.is_read_only_org_member(organization_id)
  and not app_private.is_operator_org_member(organization_id)
);

do $$
declare target record;
begin
  if to_regclass('public.units') is null then
    return;
  end if;
  if exists (
    select 1 from public.units
    group by organization_id, symbol
    having count(*) > 1
  ) then
    create temp table unit_dedupe on commit drop as
    select id as drop_id,
      first_value(id) over (partition by organization_id, symbol order by created_at, id) as keep_id
    from public.units;
    delete from unit_dedupe where drop_id = keep_id;

    for target in
      select table_name
      from information_schema.columns
      where table_schema = 'public' and column_name = 'unit_id' and table_name <> 'units'
    loop
      execute format(
        'update public.%I as item set unit_id = dedupe.keep_id from unit_dedupe as dedupe where item.unit_id = dedupe.drop_id',
        target.table_name
      );
    end loop;

    delete from public.units as unit
    using unit_dedupe as dedupe
    where unit.id = dedupe.drop_id;
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'units_organization_symbol_key'
  ) and not exists (
    select 1 from public.units
    group by organization_id, symbol
    having count(*) > 1
  ) then
    create unique index units_organization_symbol_key on public.units (organization_id, symbol);
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
