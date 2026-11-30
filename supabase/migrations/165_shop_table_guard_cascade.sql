-- 165: let a company deletion cascade through shop tables, and let a
-- server job (no auth.uid()) pass the shape guard. A direct request
-- from a signed-in user still needs an administrator or a manager
-- to create, rename or delete a table. Same search_path as 164.
-- shop_save_staff keeps its signature and refuses a duplicate active name.
-- Not applied.

begin;

create or replace function public.shop_guard_table_shape()
returns trigger
language plpgsql
security definer
set search_path = public, app_private
as $$
declare org uuid := case when tg_op = 'DELETE' then old.organization_id else new.organization_id end;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null then
    return coalesce(new, old);
  end if;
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

create or replace function public.shop_save_staff(p_name text, p_role text, p_pin text)
returns uuid language plpgsql security definer
set search_path = public, app_private, extensions as $$
declare
  v_org uuid := app_private.shop_org();
  v_id uuid;
begin
  if v_org is null or not app_private.is_org_admin(v_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(v_org);
  if app_private.is_operator_org_member(v_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_name, '')), '') is null or p_role not in ('cashier', 'server', 'manager') then
    raise exception 'SHOP_PAYLOAD' using errcode = '22023';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'SHOP_PIN_FORMAT' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.shop_staff as staff
    where staff.organization_id = v_org
      and staff.active
      and lower(btrim(staff.name)) = lower(btrim(p_name))
  ) then
    raise exception 'SHOP_STAFF_EXISTS' using errcode = '23505';
  end if;
  insert into public.shop_staff (organization_id, name, role, pin_hash)
  values (v_org, trim(p_name), p_role, crypt(p_pin, gen_salt('bf', 10)))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.shop_save_staff(text, text, text) from public, anon;
grant execute on function public.shop_save_staff(text, text, text) to authenticated;

notify pgrst, 'reload schema';

commit;
