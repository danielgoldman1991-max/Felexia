create schema if not exists auth;
create schema if not exists app_private;

do $$ begin
  create role anon;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role authenticated;
exception when duplicate_object then null;
end $$;

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('felexia.test_uid', true), '')::uuid
$$;

create table if not exists public.organizations (
  id uuid primary key,
  name text not null
);

create table if not exists public.roles (
  id uuid primary key,
  organization_id uuid references public.organizations(id),
  name text not null
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null,
  role_id uuid references public.roles(id),
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_settings (
  organization_id uuid primary key references public.organizations(id),
  ticket_width_mm integer,
  prices_include_tax boolean,
  enabled_rates jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid
);

create table if not exists public.shop_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,
  status text
);

create or replace function app_private.is_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members member
    where member.organization_id = p_organization_id
      and member.user_id = auth.uid() and member.status = 'active'
  );
$$;

create or replace function app_private.is_org_admin(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members member
    left join public.roles member_role on member_role.id = member.role_id
    where member.organization_id = p_organization_id and member.user_id = auth.uid()
      and member.status = 'active'
      and lower(coalesce(member_role.name, '')) in ('owner', 'admin', 'administrator', 'administrateur')
  );
$$;

create or replace function app_private.is_operator_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select auth.uid() is not null and exists (
    select 1 from public.organization_members membership
    join public.roles role on role.id = membership.role_id
      and role.organization_id = membership.organization_id
    where membership.organization_id = p_organization_id
      and membership.user_id = auth.uid() and membership.status = 'active'
      and lower(btrim(role.name)) in ('operator', 'operateur', 'opérateur')
  );
$$;

create or replace function app_private.is_read_only_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = public, app_private as $$
  select false;
$$;

create or replace function app_private.assert_essential_write_access(p_organization_id uuid)
returns void language plpgsql security definer set search_path = public, app_private as $$
begin
  return;
end $$;

create or replace function app_private.shop_org()
returns uuid language sql stable security definer set search_path = public, app_private as $$
  select organization_id from public.organization_members
  where user_id = auth.uid() and status = 'active'
  order by created_at limit 1;
$$;

create or replace function app_private.shop_actor(p_organization_id uuid)
returns uuid language plpgsql stable security definer set search_path = public, app_private as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if app_private.is_read_only_org_member(p_organization_id) then
    raise exception 'SHOP_READ_ONLY' using errcode = '42501';
  end if;
  perform app_private.assert_essential_write_access(p_organization_id);
  return auth.uid();
end $$;

grant execute on function app_private.is_org_member(uuid) to authenticated;
grant execute on function app_private.is_org_admin(uuid) to authenticated;
grant execute on function app_private.is_operator_org_member(uuid) to authenticated;
grant execute on function app_private.is_read_only_org_member(uuid) to authenticated;
