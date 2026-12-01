-- Empty manager PIN. Apply manually. No begin/commit.
-- A missing code asks for the manager and does not call shop_check_pin, so it is not an attempt.
-- A wrong code still returns SHOP_PIN_INVALID and a lock still returns SHOP_PIN_LOCKED.
-- The result is returned, not raised, so a real failed attempt from migration 161 stays recorded.

create or replace function app_private.shop_require_manager_pin(p_org uuid, p_pin text)
returns text
language plpgsql
security definer
set search_path = public, app_private, extensions
as $$
declare
  v_status text;
  v_recent integer;
begin
  if not exists (
    select 1 from public.shop_staff
    where organization_id = p_org and role = 'manager' and active
  ) then
    return null;
  end if;
  if nullif(trim(coalesce(p_pin, '')), '') is null then
    return 'SHOP_MANAGER_REQUIRED';
  end if;
  select checked.status into v_status
  from app_private.shop_check_pin(p_org, p_pin, 'manager') as checked;
  if v_status = 'ok' then return null; end if;
  if v_status = 'locked' then return 'SHOP_PIN_LOCKED'; end if;
  select count(*) into v_recent
  from public.shop_pin_attempts
  where organization_id = p_org and user_id = auth.uid() and not success
    and attempted_at > now() - interval '15 minutes';
  return 'SHOP_PIN_INVALID:' || greatest(0, 5 - coalesce(v_recent, 0));
end $$;

revoke all on function app_private.shop_require_manager_pin(uuid, text) from public, anon, authenticated;
