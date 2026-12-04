-- Numérotation par type de document (devis, commandes, bons de livraison, avoirs, règlements, achats…).
-- Même modèle que la numérotation des factures clients (20261204090000) : jetons {AAAA} {AA} {MM} {N},
-- compteur qui ne fait qu’avancer, aucun numéro déjà émis réécrit, pas de doublon dans une série.
-- Additive : une table, deux fonctions publiques ; app_private.numbering_descriptor est remplacée par la
-- même fonction (texte 20261204090000 inchangé) précédée de la lecture des formats par type.
-- Sans ligne dans document_numbering_formats, chaque type garde sa série standard (REG-AAMM-00001, etc.).
-- Les factures clients restent gérées par customer_invoice_numbering ; codes tiers et journaux inchangés.
-- Conflit de révision : SQLSTATE PT409 (HTTP 409), comme 20261204103000.
-- Rollback : supabase/rollbacks/20261204150000_document_numbering_formats_rollback.sql
begin;

do $prerequisite$
begin
  if to_regclass('public.customer_invoice_numbering') is null
     or to_regprocedure('app_private.customer_invoice_numbering_valid(text,integer,text)') is null
     or to_regprocedure('app_private.numbering_descriptor_standard(uuid,text,date)') is null then
    raise exception 'DOCUMENT_NUMBERING_PREREQUISITE_REQUIRED: 20261204090000_customer_invoice_numbering';
  end if;
end
$prerequisite$;

-- 1. Format par organisation et par type de document.
create table if not exists public.document_numbering_formats (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  counter_key text not null,
  template text not null,
  padding integer not null default 5,
  reset_period text not null,
  revision bigint not null default 1,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid references public.profiles(id) on delete set null,
  primary key (organization_id, counter_key),
  constraint document_numbering_formats_key_check check (counter_key in (
    'customer_payment','customer_credit_note','customer_reminder','sales_quote','sales_order','sales_delivery','sales_return',
    'supplier_invoice','supplier_credit_note','supplier_payment','purchase_order','purchase_receipt')),
  constraint document_numbering_formats_format_check check (app_private.customer_invoice_numbering_valid(template, padding, reset_period))
);

alter table public.document_numbering_formats enable row level security;
drop policy if exists document_numbering_formats_member_read on public.document_numbering_formats;
create policy document_numbering_formats_member_read on public.document_numbering_formats for select to authenticated using (app_private.is_org_member(organization_id));
revoke all on public.document_numbering_formats from public, anon, authenticated;
grant select on public.document_numbering_formats to authenticated;

-- 2. Descripteur : format par type d’abord, puis le texte de 20261204090000 à l’identique.
create or replace function app_private.numbering_descriptor(p_organization_id uuid,p_counter_key text,p_period date)
returns jsonb language plpgsql stable security definer set search_path=public,app_private as $$
declare c public.customer_invoice_numbering%rowtype;d date;ps date;pfx text;f public.document_numbering_formats%rowtype;
begin
  if p_counter_key in ('customer_payment','customer_credit_note','customer_reminder','sales_quote','sales_order','sales_delivery','sales_return',
                       'supplier_invoice','supplier_credit_note','supplier_payment','purchase_order','purchase_receipt') then
    select * into f from public.document_numbering_formats where organization_id=p_organization_id and counter_key=p_counter_key;
    if found then
      d:=coalesce(p_period,current_date);
      if d<date '1900-01-01' or d>date '9999-12-31' then raise exception 'NUMBERING_INVALID_PERIOD' using errcode='22023';end if;
      ps:=case f.reset_period when 'monthly' then date_trunc('month',d)::date when 'yearly' then date_trunc('year',d)::date else date '2000-01-01' end;
      pfx:=app_private.render_invoice_numbering_prefix(f.template,d);
      return app_private.numbering_descriptor_standard(p_organization_id,p_counter_key,p_period)||jsonb_build_object(
        'sequence_key',upper(p_counter_key)||'_X'||left(md5(f.template||'|'||f.reset_period),10)||'_'||to_char(ps,'YYYYMM'),
        'prefix',pfx,'base_prefix',pfx,'period_start',ps,
        'period_label',case f.reset_period when 'monthly' then to_char(ps,'YYYY-MM') when 'yearly' then to_char(ps,'YYYY') else 'continue' end,
        'reset_period',f.reset_period,'padding',f.padding,'custom',true,'template',f.template,'config_revision',f.revision);
    end if;
  end if;
  if p_counter_key='customer_invoice' then
    select * into c from public.customer_invoice_numbering where organization_id=p_organization_id;
    if found then
      d:=coalesce(p_period,current_date);
      if d<date '1900-01-01' or d>date '9999-12-31' then raise exception 'NUMBERING_INVALID_PERIOD' using errcode='22023';end if;
      ps:=case c.reset_period when 'monthly' then date_trunc('month',d)::date when 'yearly' then date_trunc('year',d)::date else date '2000-01-01' end;
      pfx:=app_private.render_invoice_numbering_prefix(c.template,d);
      return jsonb_build_object('counter_key','customer_invoice','label','Factures clients','group_key','sales',
        'sequence_key','CUSTOMER_INVOICE_X'||left(md5(c.template||'|'||c.reset_period),10)||'_'||to_char(ps,'YYYYMM'),
        'prefix',pfx,'base_prefix',pfx,'period_start',ps,
        'period_label',case c.reset_period when 'monthly' then to_char(ps,'YYYY-MM') when 'yearly' then to_char(ps,'YYYY') else 'continue' end,
        'reset_period',c.reset_period,'padding',c.padding,
        'table_name','customer_invoices','number_column','invoice_number','date_column','invoice_date','subtype_column',null,'subtype_value',null,
        'custom',true,'template',c.template,'config_revision',c.revision);
    end if;
  end if;
  return app_private.numbering_descriptor_standard(p_organization_id,p_counter_key,p_period);
end $$;

-- 3. Lecture : format et prochain numéro de chaque type (membres).
create or replace function public.get_document_numbering(p_organization_id uuid,p_date date default null)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare d date:=coalesce(p_date,(now() at time zone 'Africa/Casablanca')::date);k text;f public.document_numbering_formats%rowtype;std jsonb;items jsonb:='[]'::jsonb;
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then raise exception 'NUMBERING_MEMBERSHIP_REQUIRED' using errcode='42501';end if;
  foreach k in array array['customer_payment','customer_credit_note','customer_reminder','sales_quote','sales_order','sales_delivery','sales_return',
                           'supplier_invoice','supplier_credit_note','supplier_payment','purchase_order','purchase_receipt'] loop
    select * into f from public.document_numbering_formats where organization_id=p_organization_id and counter_key=k;
    std:=app_private.numbering_descriptor_standard(p_organization_id,k,d);
    items:=items||jsonb_build_array(jsonb_build_object(
      'counter_key',k,'label',std->>'label','group_key',std->>'group_key','configured',f.organization_id is not null,
      'template',coalesce(f.template,(std->>'base_prefix')||'{AA}{MM}-{N}'),'padding',coalesce(f.padding,5),'reset_period',coalesce(f.reset_period,'monthly'),
      'snapshot',app_private.numbering_snapshot(p_organization_id,k,d)));
  end loop;
  return jsonb_build_object('is_admin',app_private.is_org_admin(p_organization_id),'date',d,'items',items);
end $$;

-- 4. Réglage d’un type : format et prochain numéro, uniquement vers l’avant (administrateurs).
create or replace function public.set_document_numbering(p_organization_id uuid,p_counter_key text,p_template text,p_padding integer,p_reset_period text,p_next_number integer,p_expected_revision text,p_reason text)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare today date:=(now() at time zone 'Africa/Casablanca')::date;before_snap jsonb;after_snap jsonb;d jsonb;prev public.document_numbering_formats%rowtype;new_prefix text;other text;
begin
  if auth.uid() is null or not app_private.is_org_admin(p_organization_id) then raise exception 'NUMBERING_ADMIN_REQUIRED' using errcode='42501';end if;
  if app_private.is_operator_org_member(p_organization_id) then raise exception 'OPERATOR_NUMBERING_READ_ONLY' using errcode='42501';end if;
  if p_counter_key is null or p_counter_key not in ('customer_payment','customer_credit_note','customer_reminder','sales_quote','sales_order','sales_delivery','sales_return',
     'supplier_invoice','supplier_credit_note','supplier_payment','purchase_order','purchase_receipt') then raise exception 'NUMBERING_UNKNOWN_COUNTER' using errcode='22023';end if;
  if not app_private.customer_invoice_numbering_valid(p_template,p_padding,p_reset_period) then raise exception 'NUMBERING_INVALID_FORMAT' using errcode='22023';end if;
  if p_next_number is null or p_next_number<1 or p_next_number>2147483646 then raise exception 'NUMBERING_INVALID_NEXT_NUMBER' using errcode='22023';end if;
  if p_reason is null or length(btrim(p_reason))<5 or length(btrim(p_reason))>500 then raise exception 'NUMBERING_REASON_REQUIRED' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text||'|'||p_counter_key||'|numbering-settings',0));
  before_snap:=app_private.numbering_snapshot(p_organization_id,p_counter_key,today);
  if p_expected_revision is null or p_expected_revision<>before_snap->>'revision' then raise exception 'NUMBERING_CONFLICT' using errcode='PT409';end if;
  -- Deux types ne partagent jamais le même début de numéro : pas de doublon entre devis, factures, avoirs…
  new_prefix:=app_private.render_invoice_numbering_prefix(p_template,today);
  foreach other in array array['customer_invoice','customer_payment','customer_credit_note','customer_reminder','sales_quote','sales_order','sales_delivery','sales_return',
                               'supplier_invoice','supplier_credit_note','supplier_payment','purchase_order','purchase_receipt','customer','supplier','prospect'] loop
    if other<>p_counter_key and app_private.numbering_descriptor(p_organization_id,other,today)->>'prefix'=new_prefix then
      raise exception 'NUMBERING_PREFIX_IN_USE' using errcode='23505';
    end if;
  end loop;
  select * into prev from public.document_numbering_formats where organization_id=p_organization_id and counter_key=p_counter_key;
  insert into public.document_numbering_formats(organization_id,counter_key,template,padding,reset_period,updated_by)
  values(p_organization_id,p_counter_key,p_template,p_padding,p_reset_period,auth.uid())
  on conflict(organization_id,counter_key) do update set template=excluded.template,padding=excluded.padding,reset_period=excluded.reset_period,
    revision=public.document_numbering_formats.revision+1,updated_at=clock_timestamp(),updated_by=excluded.updated_by;
  d:=app_private.numbering_descriptor(p_organization_id,p_counter_key,today);
  perform app_private.numbering_lock(p_organization_id,p_counter_key,d->>'prefix');
  after_snap:=app_private.numbering_snapshot(p_organization_id,p_counter_key,today);
  if p_next_number<(after_snap->>'minimum_next_number')::bigint then raise exception 'NUMBERING_BELOW_USED_NUMBER' using errcode='22023';end if;
  if p_next_number<(after_snap->>'next_number')::bigint then raise exception 'NUMBERING_FORWARD_ONLY' using errcode='22023';end if;
  insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number)
  values(p_organization_id,d->>'sequence_key',d->>'prefix',extract(year from (d->>'period_start')::date)::integer,p_next_number)
  on conflict(organization_id,document_type,current_year) do update set prefix=excluded.prefix,next_number=excluded.next_number;
  insert into public.numbering_counter_changes(organization_id,counter_key,period_start,prefix,previous_next_number,next_number,reason,actor_id)
  values(p_organization_id,p_counter_key,(d->>'period_start')::date,d->>'prefix',(after_snap->>'next_number')::bigint,p_next_number,btrim(p_reason),auth.uid());
  insert into public.audit_logs(organization_id,actor_id,table_name,record_id,action,changes)
  values(p_organization_id,auth.uid(),'document_numbering_formats',null,'customize_document_numbering',jsonb_build_object(
    'counter_key',p_counter_key,
    'previous',case when prev.organization_id is null then jsonb_build_object('template',null,'standard',true) else jsonb_build_object('template',prev.template,'padding',prev.padding,'reset_period',prev.reset_period) end,
    'template',p_template,'padding',p_padding,'reset_period',p_reset_period,'next_number',p_next_number,
    'previous_next_document_number',before_snap->>'next_document_number','reason',btrim(p_reason)));
  return public.get_document_numbering(p_organization_id,today);
end $$;

-- 5. Droits.
revoke all on function app_private.numbering_descriptor(uuid,text,date) from public,anon,authenticated;
revoke all on function public.get_document_numbering(uuid,date),public.set_document_numbering(uuid,text,text,integer,text,integer,text,text) from public,anon;
grant execute on function public.get_document_numbering(uuid,date),public.set_document_numbering(uuid,text,text,integer,text,integer,text,text) to authenticated;
commit;

-- Vérification (lecture seule).
select to_regclass('public.document_numbering_formats') is not null
  and to_regprocedure('public.set_document_numbering(uuid,text,text,integer,text,integer,text,text)') is not null
  and position('document_numbering_formats' in pg_get_functiondef('app_private.numbering_descriptor(uuid,text,date)'::regprocedure))>0 as numerotation_par_type_active;
