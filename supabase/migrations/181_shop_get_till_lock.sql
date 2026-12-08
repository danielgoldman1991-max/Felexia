-- 181: the phone reads whether this user locked the till. Requires 180.
-- Additive. Apply manually. Do not wrap in begin/commit. Does not edit 180.

create or replace function public.shop_get_till_lock()
returns boolean
language sql
stable
security definer
set search_path = public, app_private
as $$
  select exists (
    select 1
    from app_private.shop_till_locks as till_lock
    where till_lock.organization_id = app_private.shop_org()
      and till_lock.user_id = auth.uid()
      and till_lock.locked
  );
$$;

revoke all on function public.shop_get_till_lock() from public, anon;
grant execute on function public.shop_get_till_lock() to authenticated;
