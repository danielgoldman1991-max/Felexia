-- 165: let a company deletion cascade through shop tables, and let a
-- server job (no auth.uid()) pass the shape guard. A direct request
-- from a signed-in user still needs an administrator or a manager
-- to create, rename or delete a table. Same search_path as 164.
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

notify pgrst, 'reload schema';

commit;
