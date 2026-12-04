-- E-mail de bienvenue : une ligne par compte, réservée avant l'envoi pour ne jamais envoyer deux fois.
-- Additive only: one new table, RLS on, no policy. No existing table, policy, function or permission changes.
-- No backfill on purpose: existing accounts never receive this e-mail.
-- No address, name or message is stored: only the user id, the company id and a status.
-- Reading and writing are reserved to the service role (server action at the end of the company onboarding).
-- The application works without this table: without it nothing is sent and onboarding is not disturbed.
-- Rollback: drop table if exists public.welcome_emails;

create table if not exists public.welcome_emails (
  user_id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  status text not null default 'claimed' check (status in ('claimed','sent','failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.welcome_emails enable row level security;
revoke all on public.welcome_emails from anon, authenticated;

-- Safe verification after applying this migration in the intended project.
select to_regclass('public.welcome_emails') is not null
  and (select relrowsecurity from pg_class where oid='public.welcome_emails'::regclass)
  and not has_table_privilege('authenticated','public.welcome_emails','select')
  and not has_table_privilege('anon','public.welcome_emails','insert') as welcome_emails_actif;
