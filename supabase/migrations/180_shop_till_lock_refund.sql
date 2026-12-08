-- 180: a locked till cannot refund until a staff member opens it.
-- Additive. Apply manually. Do not wrap in begin/commit. Does not edit 179.
-- products.status is not touched.
--
-- Locking no longer looks like "no staff session". The owner who never locked
-- and never opened a staff session can still refund with an empty PIN.
-- While this user has locked the till, shop_require_manager_pin refuses the
-- refund before that owner shortcut.

create table if not exists app_private.shop_till_locks (
  organization_id uuid not null,
  user_id uuid not null,
  locked boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

revoke all on table app_private.shop_till_locks from public, anon, authenticated;

create or replace function public.shop_set_till_lock(p_locked boolean)
returns void
language plpgsql
volatile
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid := app_private.shop_org();
begin
  if v_org is null or auth.uid() is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if coalesce(p_locked, false) then
    insert into app_private.shop_till_locks (organization_id, user_id, locked, updated_at)
    values (v_org, auth.uid(), true, now())
    on conflict (organization_id, user_id) do update
      set locked = true,
          updated_at = excluded.updated_at;
    return;
  end if;
  delete from app_private.shop_till_locks as till_lock
  where till_lock.organization_id = v_org
    and till_lock.user_id = auth.uid();
end;
$$;

revoke all on function public.shop_set_till_lock(boolean) from public, anon;
grant execute on function public.shop_set_till_lock(boolean) to authenticated;

create or replace function app_private.shop_require_manager_pin(p_org uuid, p_pin text)
returns text
language plpgsql
security definer
set search_path = public, app_private, extensions
as $$
declare
  v_status text;
  v_recent integer;
  v_pin text := nullif(trim(coalesce(p_pin, '')), '');
  v_role text;
begin
  if exists (
    select 1
    from app_private.shop_till_locks as till_lock
    where till_lock.organization_id = p_org
      and till_lock.user_id = auth.uid()
      and till_lock.locked
  ) then
    return 'SHOP_TILL_LOCKED';
  end if;

  if to_regclass('app_private.shop_staff_sessions') is not null then
    select session.staff_role into v_role
    from app_private.shop_staff_sessions as session
    join public.shop_staff as staff
      on staff.organization_id = session.organization_id
     and staff.active
     and staff.role = session.staff_role
     and lower(btrim(staff.name)) = lower(btrim(session.staff_name))
    where session.organization_id = p_org
      and session.user_id = auth.uid();
  end if;

  if v_role in ('cashier', 'server') then
    if v_pin is null then
      return 'SHOP_MANAGER_REQUIRED';
    end if;
  elsif app_private.is_org_admin(p_org) and v_pin is null then
    return null;
  end if;
  if v_pin is null then
    return 'SHOP_MANAGER_REQUIRED';
  end if;
  if not exists (
    select 1 from public.shop_staff
    where organization_id = p_org and role = 'manager' and active
  ) then
    return 'SHOP_MANAGER_REQUIRED';
  end if;
  select checked.status into v_status
  from app_private.shop_check_pin(p_org, v_pin, 'manager') as checked;
  if v_status = 'ok' then return null; end if;
  if v_status = 'locked' then return 'SHOP_PIN_LOCKED'; end if;
  select count(*) into v_recent
  from public.shop_pin_attempts
  where organization_id = p_org and user_id = auth.uid() and not success
    and attempted_at > now() - interval '15 minutes';
  return 'SHOP_PIN_INVALID:' || greatest(0, 5 - coalesce(v_recent, 0));
end $$;

revoke all on function app_private.shop_require_manager_pin(uuid, text) from public, anon, authenticated;
