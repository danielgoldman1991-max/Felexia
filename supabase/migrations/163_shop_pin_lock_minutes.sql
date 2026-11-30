-- 163: tell the till how many minutes remain when a PIN is locked.
-- Same function signature as 161. The error text stays prefixed with SHOP_PIN_LOCKED,
-- so the previous application still treats it as a lock. Not applied.

begin;

create or replace function public.shop_verify_pin(p_pin text)
returns table (staff_id uuid, name text, role text)
language plpgsql security definer
set search_path = public, app_private, extensions as $$
declare
  v_org uuid := app_private.shop_org();
  v_status text;
  v_staff_id uuid;
  v_name text;
  v_role text;
  v_minutes integer;
begin
  if v_org is null then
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
  if v_status is distinct from 'ok' then
    return;
  end if;
  staff_id := v_staff_id;
  name := v_name;
  role := v_role;
  return next;
end $$;
revoke all on function public.shop_verify_pin(text) from public, anon;
grant execute on function public.shop_verify_pin(text) to authenticated;

notify pgrst, 'reload schema';

commit;
