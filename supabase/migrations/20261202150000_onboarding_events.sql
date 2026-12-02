-- Étapes de démarrage vues ou cliquées dans l'application (mesure du parcours d'inscription).
-- Additive only: one new table, RLS on. No change to any existing table, policy or permission.
-- Only identifiers and a fixed step name are stored: no e-mail, no name, no free text.
-- The application already works without this table: every write is fire-and-forget and errors are ignored.
-- Business steps (compte confirmé, entreprise, client, factures) are read from the existing tables.
-- Rollback: drop table if exists public.onboarding_events;

create table if not exists public.onboarding_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  step text not null check (step in (
    'company_form_shown',
    'welcome_shown',
    'welcome_click_invoice',
    'welcome_click_customer',
    'welcome_click_purchase'
  )),
  created_at timestamptz not null default now()
);

-- One row per user and step: the first time is what the funnel needs, repeats are ignored.
create unique index if not exists onboarding_events_user_step_key on public.onboarding_events (user_id, step);
create index if not exists onboarding_events_created_at_idx on public.onboarding_events (created_at desc);

alter table public.onboarding_events enable row level security;

-- Signed-in users may only add their own events, for no company or a company they belong to.
-- No select, update or delete policy: reading is reserved to the service role (SQL editor, reports).
revoke all on public.onboarding_events from anon, authenticated;
grant insert (organization_id, step) on public.onboarding_events to authenticated;

drop policy if exists onboarding_events_insert_own on public.onboarding_events;
create policy onboarding_events_insert_own on public.onboarding_events
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (organization_id is null or app_private.has_active_org_membership(organization_id))
  );
