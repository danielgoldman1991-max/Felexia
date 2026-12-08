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
  if not coalesce(p_locked, false) then
    return;
  end if;
  insert into app_private.shop_till_locks (organization_id, user_id, locked, updated_at)
  values (v_org, auth.uid(), true, now())
  on conflict (organization_id, user_id) do update
    set locked = true,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.shop_set_till_lock(boolean) from public, anon;
grant execute on function public.shop_set_till_lock(boolean) to authenticated;

-- Same PIN check and lockout as shop_verify_pin. A valid code clears the lock
-- and records the staff member who opened the till. Locking stays free.

create table if not exists app_private.shop_staff_sessions (
  organization_id uuid not null,
  user_id uuid not null,
  staff_name text not null,
  staff_role text not null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint shop_staff_sessions_role_check check (staff_role in ('cashier', 'server', 'manager'))
);

revoke all on table app_private.shop_staff_sessions from public, anon, authenticated;

create or replace function public.shop_unlock_till(p_pin text)
returns table (staff_id uuid, name text, role text)
language plpgsql
volatile
security definer
set search_path = public, app_private, extensions
as $$
declare
  v_org uuid := app_private.shop_org();
  v_status text;
  v_staff_id uuid;
  v_name text;
  v_role text;
  v_minutes integer;
begin
  if v_org is null or auth.uid() is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  perform app_private.shop_actor(v_org);
  select checked.status, checked.staff_id, checked.name, checked.role
  into v_status, v_staff_id, v_name, v_role
  from app_private.shop_check_pin(v_org, p_pin, null) as checked;
  if v_status = 'locked' then
    select greatest(1, ceil(extract(epoch from (locks.locked_until - now())) / 60.0))::integer
    into v_minutes
    from public.shop_pin_locks as locks
    where locks.organization_id = v_org and locks.user_id = auth.uid();
    raise exception 'SHOP_PIN_LOCKED:%', coalesce(v_minutes, 15) using errcode = '42501';
  end if;
  if v_status is distinct from 'ok' or v_role not in ('cashier', 'server', 'manager') then
    return;
  end if;
  delete from app_private.shop_till_locks as till_lock
  where till_lock.organization_id = v_org
    and till_lock.user_id = auth.uid();
  insert into app_private.shop_staff_sessions (organization_id, user_id, staff_name, staff_role, updated_at)
  values (v_org, auth.uid(), v_name, v_role, now())
  on conflict (organization_id, user_id) do update
    set staff_name = excluded.staff_name,
        staff_role = excluded.staff_role,
        updated_at = excluded.updated_at;
  staff_id := v_staff_id;
  name := v_name;
  role := v_role;
  return next;
end;
$$;

revoke all on function public.shop_unlock_till(text) from public, anon;
grant execute on function public.shop_unlock_till(text) to authenticated;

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
