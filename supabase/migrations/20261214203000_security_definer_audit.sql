-- Audit 2026-12-14. Idempotent. Does not rewrite business rows.
-- Apply manually. Safe to re-run.
--
-- Anonymous SECURITY DEFINER:
--   public.get_invitation_by_token stays callable by anon. The invitation
--   page and POST /api/invitations/accept run before a matching session
--   exists. The return list is limited to id, email, status, expires_at.
--   organization_id, organization_name and role_id are no longer returned.
--   public.shop_get_access stays callable by anon. Migration 178 returns
--   only publicEnabled and a null organization when auth.uid() is null,
--   which the public landing needs. Signed-in callers still get their own
--   organization from organization_members.
--
-- Authenticated SECURITY DEFINER (58): each one called by the app checks
-- auth.uid() directly or through app_private.is_org_admin, is_org_member,
-- shop_org/shop_actor or einvoice_assert_actor. accept_invitation_for_user
-- already returns false unless auth.uid() = p_user_id. hr_is_org_member and
-- hr_can_manage are RLS helpers and must stay executable by authenticated.
-- None of the 58 are service_role-only, so none are revoked here. Stripe,
-- cron and e-invoice job RPCs were already limited to service_role.
--
-- search_path is pinned on the four restore helpers created after migration 113.
--
-- Tables with RLS and no policy are left unchanged. The client does not read
-- them: newsletter, guides, pro quotes and welcome emails use the service
-- role; shop PIN tables and app_private rollout tables are reached only
-- through security definer functions. No policy means anon and authenticated
-- see no rows.
--
-- Leaked-password protection is an Auth dashboard setting, not SQL.
-- Authentication → Providers → Email → Password security.

do $$
begin
  if to_regprocedure('app_private.restore_confirmation_name(text)') is not null then
    execute 'alter function app_private.restore_confirmation_name(text) set search_path = pg_catalog, public, app_private, extensions';
  end if;
  if to_regprocedure('app_private.restore_external_module(text)') is not null then
    execute 'alter function app_private.restore_external_module(text) set search_path = pg_catalog, public, app_private, extensions';
  end if;
  if to_regprocedure('app_private.restore_pro_tables()') is not null then
    execute 'alter function app_private.restore_pro_tables() set search_path = pg_catalog, public, app_private, extensions';
  end if;
  if to_regprocedure('app_private.restore_table_in_backup(text,boolean)') is not null then
    execute 'alter function app_private.restore_table_in_backup(text, boolean) set search_path = pg_catalog, public, app_private, extensions';
  end if;
end $$;

-- Narrow the public preview. DROP is required because the OUT columns change.
drop function if exists public.get_invitation_by_token(text);

create function public.get_invitation_by_token(p_token text)
returns table (
  id uuid,
  email text,
  status text,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = public, app_private
as $$
  select i.id, i.email, i.status, i.expires_at
  from public.invitations i
  where i.token = p_token;
$$;

revoke all on function public.get_invitation_by_token(text) from public;
grant execute on function public.get_invitation_by_token(text) to anon, authenticated;

do $$
begin
  if to_regprocedure('public.shop_get_access()') is not null then
    revoke all on function public.shop_get_access() from public;
    grant execute on function public.shop_get_access() to anon, authenticated;
  end if;
end $$;
