-- Demandes de devis PRO envoyées depuis le formulaire public /pro.
-- Additive only: a new table, RLS on, no policy (service role only).
-- NOT applied to production yet: until it is, /api/pro-quote answers 503 and the
-- form falls back to the existing WhatsApp / e-mail draft links.
-- Rollback: drop table if exists public.pro_quote_requests;

create table if not exists public.pro_quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  company text not null check (char_length(company) between 2 and 160),
  phone text not null check (char_length(phone) between 8 and 30),
  email text check (email is null or char_length(email) <= 254),
  team_size text check (team_size is null or char_length(team_size) <= 40),
  needs text check (needs is null or char_length(needs) <= 2000),
  source text not null default 'pro-page' check (char_length(source) <= 40),
  ip_hash text,
  user_agent text,
  status text not null default 'nouveau' check (status in ('nouveau', 'contacte', 'devis_envoye', 'gagne', 'perdu'))
);

create index if not exists pro_quote_requests_created_at_idx on public.pro_quote_requests (created_at desc);

alter table public.pro_quote_requests enable row level security;
revoke all on public.pro_quote_requests from anon, authenticated;
