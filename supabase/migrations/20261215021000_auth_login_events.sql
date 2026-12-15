-- Login journal. Inserts go through record_auth_login_event.
-- The function accepts the service role (server actions and routes) or the
-- signed-in user recording their own event. There is no insert policy.
--
-- Retention: keep 180 days. This migration does not delete rows. A later
-- scheduled job may run:
--   delete from public.auth_login_events
--   where created_at < now() - interval '180 days';
-- Do that in batches (for example LIMIT via ctid) so the delete stays short.
--
-- Lock impact: new empty table and two indexes. No existing table is rewritten.

create table if not exists public.auth_login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  organization_id uuid,
  event text not null check (event in ('sign_in', 'sign_in_failed', 'sign_out', 'password_reset')),
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

comment on table public.auth_login_events is
  'Authentication journal. Retain 180 days, then delete in short batches. Inserts only through public.record_auth_login_event.';

create index if not exists auth_login_events_user_created_idx
  on public.auth_login_events (user_id, created_at desc);

create index if not exists auth_login_events_org_created_idx
  on public.auth_login_events (organization_id, created_at desc);

alter table public.auth_login_events enable row level security;

revoke all on table public.auth_login_events from public, anon;
grant select on table public.auth_login_events to authenticated;

drop policy if exists auth_login_events_select_own on public.auth_login_events;
create policy auth_login_events_select_own
on public.auth_login_events
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists auth_login_events_select_org_admin on public.auth_login_events;
create policy auth_login_events_select_org_admin
on public.auth_login_events
for select
to authenticated
using (
  user_id is not null
  and exists (
    select 1
    from public.organization_members member
    where member.user_id = auth_login_events.user_id
      and member.status = 'active'
      and app_private.is_org_admin(member.organization_id)
  )
);

create or replace function public.record_auth_login_event(
  p_user_id uuid,
  p_organization_id uuid,
  p_event text,
  p_ip text,
  p_user_agent text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  caller_role text := coalesce(
    nullif(auth.role(), ''),
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), ''),
    ''
  );
begin
  if p_event not in ('sign_in', 'sign_in_failed', 'sign_out', 'password_reset') then
    raise exception 'invalid auth event' using errcode = '22023';
  end if;
  if caller_role = 'service_role' then
    null;
  elsif auth.uid() is not null and p_user_id is not distinct from auth.uid() then
    if p_organization_id is not null and not app_private.is_org_member(p_organization_id) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.auth_login_events (user_id, organization_id, event, ip, user_agent)
  values (
    p_user_id,
    p_organization_id,
    p_event,
    left(nullif(p_ip, ''), 64),
    left(nullif(p_user_agent, ''), 512)
  )
  returning id into new_id;
  return new_id;
end
$$;

revoke all on function public.record_auth_login_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_auth_login_event(uuid, uuid, text, text, text) to service_role;
