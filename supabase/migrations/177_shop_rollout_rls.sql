-- 177: enable RLS on the shop rollout tables and pin search_path on the two entry functions.
-- Additive. Apply manually. Do not wrap in begin/commit. Not applied.
-- Does not edit 176_shop_rpc_enabled_gate.sql. The allowlist and ATLAS row stay as applied.
-- search_path '' is safe here: every name in these two bodies is schema-qualified
-- (auth.uid, public.organization_members, app_private.*). Callees keep their own search_path.
-- RLS is enabled with no policy. The security definer functions run as the table owner,
-- which bypasses RLS. anon and authenticated have no grants.

alter table app_private.shop_rollout enable row level security;
alter table app_private.shop_allowed_organizations enable row level security;

revoke all on table app_private.shop_rollout from public, anon, authenticated;
revoke all on table app_private.shop_allowed_organizations from public, anon, authenticated;

create or replace function app_private.shop_org()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select member.organization_id into v_org
  from public.organization_members as member
  where member.user_id = auth.uid()
    and member.status = 'active'
  order by member.created_at
  limit 1;
  if v_org is not null then
    perform app_private.shop_assert_enabled(v_org);
  end if;
  return v_org;
end;
$$;

revoke all on function app_private.shop_org() from public, anon, authenticated;

create or replace function app_private.shop_actor(p_organization_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  perform app_private.shop_assert_enabled(p_organization_id);
  if app_private.is_read_only_org_member(p_organization_id) then
    raise exception 'SHOP_READ_ONLY' using errcode = '42501';
  end if;
  perform app_private.assert_essential_write_access(p_organization_id);
  return auth.uid();
end;
$$;

revoke all on function app_private.shop_actor(uuid) from public, anon, authenticated;
