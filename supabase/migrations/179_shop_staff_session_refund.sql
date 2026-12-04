-- 179: a cashier at the till cannot refund without a manager code.
-- Additive. Apply manually. Do not wrap in begin/commit. Does not edit 178.
-- products.status is not touched. Replaced samples stay inactive.
--
-- The signed-in account is the shop owner. The till lock is a separate staff
-- session. An owner with no active staff session can still refund with an empty
-- PIN. A cashier or server session requires the manager PIN even though auth.uid()
-- is the owner. A manager session does not.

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

create or replace function public.shop_set_staff_session(p_name text, p_role text)
returns void
language plpgsql
volatile
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid := app_private.shop_org();
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_role text := lower(btrim(coalesce(p_role, '')));
begin
  if v_org is null or auth.uid() is null then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if v_name is null or v_role = '' then
    delete from app_private.shop_staff_sessions as session
    where session.organization_id = v_org
      and session.user_id = auth.uid();
    return;
  end if;
  if v_role not in ('cashier', 'server', 'manager') then
    raise exception 'SHOP_PAYLOAD' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.shop_staff as staff
    where staff.organization_id = v_org
      and staff.active
      and staff.role = v_role
      and lower(btrim(staff.name)) = lower(v_name)
  ) then
    raise exception 'SHOP_PIN_INVALID' using errcode = '42501';
  end if;
  insert into app_private.shop_staff_sessions (organization_id, user_id, staff_name, staff_role, updated_at)
  values (v_org, auth.uid(), v_name, v_role, now())
  on conflict (organization_id, user_id) do update
    set staff_name = excluded.staff_name,
        staff_role = excluded.staff_role,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.shop_set_staff_session(text, text) from public, anon;
grant execute on function public.shop_set_staff_session(text, text) to authenticated;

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
  select session.staff_role into v_role
  from app_private.shop_staff_sessions as session
  join public.shop_staff as staff
    on staff.organization_id = session.organization_id
   and staff.active
   and staff.role = session.staff_role
   and lower(btrim(staff.name)) = lower(btrim(session.staff_name))
  where session.organization_id = p_org
    and session.user_id = auth.uid();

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
