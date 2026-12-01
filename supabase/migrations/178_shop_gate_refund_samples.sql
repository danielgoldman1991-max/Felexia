-- 178: web gate, owner refunds, and sample replacement. Additive. Apply manually.
-- Do not wrap in begin/commit. Does not edit 169, 172, 173, or 176.
--
-- shop_get_access stays the source of truth. Anonymous callers now receive
-- publicEnabled without an organization, so the landing can follow the rollout
-- flag. A signed-in company is enabled when product is shop, shop_addon is on,
-- the company is allowlisted, or public_enabled is on.
--
-- An owner or admin refunds without a PIN, as a Loyverse owner does.
-- A cashier or other member still receives SHOP_MANAGER_REQUIRED until a
-- manager code is entered, even when no manager has been created yet.
--
-- Replacing starter samples hides only rows created as samples
-- (the preset sentence and a /shop/starters image). Other products stay.
-- products.status allows active or inactive, so a replaced sample is inactive
-- and archived_at is set. The till already lists active rows only.

create or replace function public.shop_get_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  v_org uuid;
  v_public boolean := false;
begin
  select rollout.public_enabled into v_public
  from app_private.shop_rollout as rollout
  where rollout.id;

  if auth.uid() is null then
    return jsonb_build_object(
      'enabled', false,
      'publicEnabled', coalesce(v_public, false),
      'organizationId', null
    );
  end if;

  select member.organization_id into v_org
  from public.organization_members as member
  where member.user_id = auth.uid()
    and member.status = 'active'
  order by member.created_at
  limit 1;

  if v_org is null then
    return jsonb_build_object(
      'enabled', false,
      'publicEnabled', coalesce(v_public, false),
      'organizationId', null
    );
  end if;

  return jsonb_build_object(
    'enabled', app_private.shop_is_enabled(v_org),
    'publicEnabled', coalesce(v_public, false),
    'organizationId', v_org
  );
end;
$$;

revoke all on function public.shop_get_access() from public;
grant execute on function public.shop_get_access() to anon, authenticated;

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
begin
  if app_private.is_org_admin(p_org) and v_pin is null then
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

create or replace function public.shop_apply_preset(
  p_org uuid,
  p_preset text,
  p_with_samples boolean,
  p_replace_samples boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, app_private
as $$
begin
  if auth.uid() is null or p_org is null or not app_private.is_org_member(p_org) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if not app_private.shop_can_manage_tables(p_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(p_org);
  if app_private.is_operator_org_member(p_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;

  if coalesce(p_replace_samples, false) then
    update public.products
    set archived_at = now(),
        status = 'inactive',
        is_sellable = false
    where organization_id = p_org
      and archived_at is null
      and description = 'Prix indicatif, à modifier.'
      and shop_image_url like '/shop/starters/%'
      and shop_image_url not like '%..%'
      and position('?' in shop_image_url) = 0;
  end if;

  return public.shop_apply_preset(p_org, p_preset, coalesce(p_with_samples, false));
end;
$$;

revoke all on function public.shop_apply_preset(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.shop_apply_preset(uuid, text, boolean, boolean) to authenticated;
