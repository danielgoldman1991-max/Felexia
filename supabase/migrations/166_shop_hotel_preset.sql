-- Hotel preset. Additive. Apply manually. Do not wrap in begin/commit.
-- Extends shop_settings.business_type and shop_save_business_type. Same signature.

alter table public.shop_settings
  drop constraint if exists shop_settings_business_type_check;

alter table public.shop_settings
  add constraint shop_settings_business_type_check
  check (business_type is null or business_type in ('grocery', 'clothing', 'cafe', 'restaurant', 'bar', 'snack', 'hotel'));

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
  if p_type is null or p_type not in ('grocery', 'clothing', 'cafe', 'restaurant', 'bar', 'snack', 'hotel') then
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
