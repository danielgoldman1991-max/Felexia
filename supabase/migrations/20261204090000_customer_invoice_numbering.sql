-- Felexia Pro: customizable customer invoice numbering (first invoice + settings).
-- Additive: one new table, new functions/triggers/index. Existing invoice numbers are never rewritten.
-- Organizations without a row in customer_invoice_numbering keep the standard FAC-AAMM-00001 series.
-- Credit notes, payments, purchases and other series are unchanged.
-- Rollback: supabase/rollbacks/20261204090000_customer_invoice_numbering_rollback.sql
begin;

-- 1. Per-organization format of the customer invoice series.
create table if not exists public.customer_invoice_numbering (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  template text not null,
  padding integer not null default 5,
  reset_period text not null,
  revision bigint not null default 1,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid references public.profiles(id) on delete set null
);

create or replace function app_private.customer_invoice_numbering_valid(p_template text,p_padding integer,p_reset text)
returns boolean language sql immutable set search_path=pg_catalog as $$
  select p_template is not null and length(p_template) between 4 and 40
    and p_template ~ '^([A-Za-z0-9/_.-]|\{AAAA\}|\{AA\}|\{MM\})+\{N\}$'
    and coalesce(p_padding,0) between 1 and 10
    and coalesce(p_reset,'') in ('monthly','yearly','never')
    -- The reset follows the date parts of the format, so each rendered prefix is one series.
    and (p_reset<>'monthly' or (p_template ~ '\{MM\}' and p_template ~ '\{AA'))
    and (p_reset<>'yearly' or (p_template ~ '\{AA' and p_template !~ '\{MM\}'))
    and (p_reset<>'never' or p_template !~ '\{(AA|MM)');
$$;

do $$ begin
  if not exists(select 1 from pg_constraint where conname='customer_invoice_numbering_format_check' and conrelid='public.customer_invoice_numbering'::regclass) then
    alter table public.customer_invoice_numbering add constraint customer_invoice_numbering_format_check check (app_private.customer_invoice_numbering_valid(template,padding,reset_period));
  end if;
end $$;

alter table public.customer_invoice_numbering enable row level security;
drop policy if exists customer_invoice_numbering_member_read on public.customer_invoice_numbering;
create policy customer_invoice_numbering_member_read on public.customer_invoice_numbering for select to authenticated using (app_private.is_org_member(organization_id));
revoke all on public.customer_invoice_numbering from public, anon, authenticated;
grant select on public.customer_invoice_numbering to authenticated;

-- 2. Rendering of a template prefix for a date ({N} is the counter).
create or replace function app_private.render_invoice_numbering_prefix(p_template text,p_date date)
returns text language sql stable set search_path=pg_catalog as $$
  select replace(replace(replace(replace(p_template,'{N}',''),'{AAAA}',to_char(p_date,'YYYY')),'{AA}',to_char(p_date,'YY')),'{MM}',to_char(p_date,'MM'));
$$;

-- 3. Standard descriptor kept verbatim (from 101); the public entry point adds the custom series.
create or replace function app_private.numbering_descriptor_standard(p_organization_id uuid,p_counter_key text,p_period date)
returns jsonb language plpgsql stable security definer set search_path=public,app_private as $$
declare
  d date:=date_trunc('month',coalesce(p_period,current_date))::date;
  k text;base text;title text;grp text;tbl text;col text;datecol text;subtypecol text;subtype text;j record;jid uuid;
begin
  if d<date '1900-01-01' or d>date '9999-12-31' then raise exception 'NUMBERING_INVALID_PERIOD' using errcode='22023';end if;
  case p_counter_key
    when 'customer_invoice' then k:='CUSTOMER_INVOICE';base:='FAC-';title:='Factures clients';grp:='sales';tbl:='customer_invoices';col:='invoice_number';datecol:='invoice_date';
    when 'customer_payment' then k:='CUSTOMER_PAYMENT';base:='REG-';title:='Règlements clients';grp:='sales';tbl:='customer_payments';col:='payment_number';datecol:='payment_date';
    when 'customer_credit_note' then k:='CUSTOMER_CREDIT_NOTE';base:='AV-';title:='Avoirs clients';grp:='sales';tbl:='customer_credit_notes';col:='credit_note_number';datecol:='credit_note_date';
    when 'customer_reminder' then k:='CUSTOMER_REMINDER';base:='REL-';title:='Relances clients';grp:='sales';tbl:='customer_reminders';col:='reminder_number';datecol:='reminder_date';
    when 'sales_quote' then k:='SALES_QUOTE';base:='DEV-';title:='Devis clients';grp:='sales';tbl:='sales_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='quote';
    when 'sales_order' then k:='SALES_ORDER';base:='CMD-';title:='Commandes clients';grp:='sales';tbl:='sales_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='order';
    when 'sales_delivery' then k:='SALES_DELIVERY';base:='BL-';title:='Bons de livraison';grp:='sales';tbl:='sales_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='delivery_note';
    when 'sales_return' then k:='SALES_RETURN';base:='BR-';title:='Bons de retour';grp:='sales';tbl:='sales_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='return_note';
    when 'supplier_invoice' then k:='SUPPLIER_INVOICE';base:='FF-';title:='Factures fournisseurs';grp:='purchases';tbl:='supplier_invoices';col:='invoice_number';datecol:='invoice_date';
    when 'supplier_credit_note' then k:='SUPPLIER_CREDIT_NOTE';base:='AVF-';title:='Avoirs fournisseurs';grp:='purchases';tbl:='supplier_credit_notes';col:='credit_note_number';datecol:='credit_note_date';
    when 'supplier_payment' then k:='SUPPLIER_PAYMENT';base:='RFO-';title:='Règlements fournisseurs';grp:='purchases';tbl:='supplier_payments';col:='payment_number';datecol:='payment_date';
    when 'purchase_order' then k:='PURCHASE_ORDER';base:='CF-';title:='Commandes fournisseurs';grp:='purchases';tbl:='purchase_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='supplier_order';
    when 'purchase_receipt' then k:='PURCHASE_RECEIPT';base:='REC-';title:='Bons de réception';grp:='purchases';tbl:='purchase_documents';col:='document_number';datecol:='document_date';subtypecol:='document_type';subtype:='supplier_receipt';
    when 'customer' then k:='THIRD_PARTY_customer';base:='CU';title:='Codes clients';grp:='contacts';tbl:='third_parties';col:='code';datecol:='created_at';
    when 'supplier' then k:='THIRD_PARTY_supplier';base:='SU';title:='Codes fournisseurs';grp:='contacts';tbl:='third_parties';col:='code';datecol:='created_at';
    when 'prospect' then k:='THIRD_PARTY_prospect';base:='PR';title:='Codes prospects';grp:='contacts';tbl:='third_parties';col:='code';datecol:='created_at';
    else
      if p_counter_key !~ '^journal:[0-9a-fA-F-]{36}$' then raise exception 'NUMBERING_UNKNOWN_COUNTER' using errcode='22023';end if;
      begin jid:=substring(p_counter_key from 9)::uuid;exception when invalid_text_representation then raise exception 'NUMBERING_UNKNOWN_COUNTER' using errcode='22023';end;
      if to_regclass('public.accounting_journals') is null then raise exception 'NUMBERING_UNKNOWN_COUNTER' using errcode='22023';end if;
      select code,name into j from public.accounting_journals where id=jid and organization_id=p_organization_id;
      if not found then raise exception 'NUMBERING_UNKNOWN_COUNTER' using errcode='22023';end if;
      d:=date_trunc('year',d)::date;
      return jsonb_build_object('counter_key',p_counter_key,'label','Journal '||j.code||' · '||j.name,'group_key','accounting',
        'sequence_key','ACCOUNTING_JOURNAL_'||jid||'_'||to_char(d,'YYYY'),'prefix',j.code||'-'||to_char(d,'YYYY')||'-',
        'base_prefix',j.code||'-','period_start',d,'period_label',to_char(d,'YYYY'),'reset_period','yearly','padding',5,
        'table_name','accounting_entries','number_column','entry_number','date_column','entry_date','subtype_column','journal_id','subtype_value',jid::text);
  end case;
  return jsonb_build_object('counter_key',p_counter_key,'label',title,'group_key',grp,'sequence_key',k||'_'||to_char(d,'YYMM'),
    'prefix',base||to_char(d,'YYMM')||'-','base_prefix',base,'period_start',d,'period_label',to_char(d,'YYYY-MM'),'reset_period','monthly','padding',5,
    'table_name',tbl,'number_column',col,'date_column',datecol,'subtype_column',subtypecol,'subtype_value',subtype);
end $$;

create or replace function app_private.numbering_descriptor(p_organization_id uuid,p_counter_key text,p_period date)
returns jsonb language plpgsql stable security definer set search_path=public,app_private as $$
declare c public.customer_invoice_numbering%rowtype;d date;ps date;pfx text;
begin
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

-- 4. Counter width follows the series (5 for every standard series, as before).
create or replace function app_private.numbering_snapshot(p_organization_id uuid,p_counter_key text,p_period date)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare d jsonb;s public.numbering_sequences%rowtype;max_used bigint;effective_next bigint;rev text;last_actual text;
begin
  d:=app_private.numbering_descriptor(p_organization_id,p_counter_key,p_period);
  select * into s from public.numbering_sequences where organization_id=p_organization_id and document_type=d->>'sequence_key' and current_year=extract(year from (d->>'period_start')::date)::integer;
  max_used:=app_private.numbering_max_used(p_organization_id,d);effective_next:=greatest(coalesce(s.next_number,1)::bigint,max_used+1);
  rev:=md5(p_organization_id::text||':'||p_counter_key||':'||(d->>'period_start')||':'||coalesce(s.id::text,'new')||':'||coalesce(s.revision::text,'0')||':'||max_used||':'||(d->>'prefix')||case when d ? 'config_revision' then ':'||(d->>'config_revision')||':'||(d->>'padding') else '' end);
  select document_number into last_actual from public.numbering_number_issues where organization_id=p_organization_id and counter_key=p_counter_key and prefix=d->>'prefix' and issued_number=max_used order by created_at desc,id desc limit 1;
  return (d-array['sequence_key','table_name','number_column','date_column','subtype_column','subtype_value','base_prefix'])||jsonb_build_object(
    'next_number',effective_next,'minimum_next_number',max_used+1,'max_used_number',max_used,
    'next_document_number',(d->>'prefix')||lpad(effective_next::text,greatest(coalesce((d->>'padding')::integer,5),length(effective_next::text)),'0'),
    'last_document_number',last_actual,
    'revision',rev,'is_initialized',s.id is not null,'is_exhausted',max_used+1>2147483646);
end $$;
create or replace function app_private.allocate_document_number(p_organization_id uuid,p_counter_key text,p_period date,p_document_id uuid,p_document_table text)
returns text language plpgsql volatile security definer set search_path=public,app_private as $$
declare d jsonb;s public.numbering_sequences%rowtype;chosen bigint;result_number text;
begin
  perform app_private.assert_numbering_actor(p_organization_id,p_counter_key);
  d:=app_private.numbering_descriptor(p_organization_id,p_counter_key,p_period);
  perform app_private.numbering_lock(p_organization_id,p_counter_key,d->>'prefix');
  insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number) values(p_organization_id,d->>'sequence_key',d->>'prefix',extract(year from (d->>'period_start')::date)::integer,1) on conflict(organization_id,document_type,current_year) do nothing;
  select * into s from public.numbering_sequences where organization_id=p_organization_id and document_type=d->>'sequence_key' and current_year=extract(year from (d->>'period_start')::date)::integer for update;
  chosen:=greatest(s.next_number::bigint,app_private.numbering_max_used(p_organization_id,d)+1);
  if chosen>2147483646 then raise exception 'NUMBERING_EXHAUSTED' using errcode='22003';end if;
  result_number:=(d->>'prefix')||lpad(chosen::text,greatest(coalesce((d->>'padding')::integer,5),length(chosen::text)),'0');
  update public.numbering_sequences set next_number=(chosen+1)::integer,prefix=d->>'prefix' where id=s.id;
  insert into public.numbering_number_issues(organization_id,counter_key,period_start,prefix,issued_number,document_number,document_id,document_table,actor_id) values(p_organization_id,p_counter_key,(d->>'period_start')::date,d->>'prefix',chosen,result_number,p_document_id,p_document_table,auth.uid());
  return result_number;
end $$;
create or replace function app_private.register_document_number(p_organization_id uuid,p_counter_key text,p_date date,p_number text,p_document_id uuid,p_document_table text,p_sync_counter boolean default true)
returns void language plpgsql volatile security definer set search_path=public,app_private as $$
declare d jsonb;m text[];issue_period date;sync_date date;actual_prefix text;suffix text;issued bigint;yy integer;mm integer;issue_key text:=p_counter_key;
begin
  -- Only the migration's private, non-trigger ledger backfill has no actor
  -- check. Every business trigger and every counter synchronization checks it.
  if p_sync_counter or pg_trigger_depth()>0 then perform app_private.assert_numbering_actor(p_organization_id,p_counter_key);end if;
  if p_number is null or btrim(p_number)='' then return;end if;
  -- A contact can change category without changing its original code. Reserve
  -- by that code family, while permissions above use its current business type.
  if p_counter_key in ('customer','supplier','prospect') then
    issue_key:=case when p_number ~ '^CU[0-9]{4}-[0-9]+$' then 'customer' when p_number ~ '^SU[0-9]{4}-[0-9]+$' then 'supplier' when p_number ~ '^PR[0-9]{4}-[0-9]+$' then 'prospect' else p_counter_key end;
  end if;
  d:=app_private.numbering_descriptor(p_organization_id,issue_key,p_date);
  if coalesce((d->>'custom')::boolean,false) then
    -- Custom customer invoice series: the number must start with the rendered prefix.
    actual_prefix:=d->>'prefix';
    if left(p_number,length(actual_prefix))<>actual_prefix or substring(p_number from length(actual_prefix)+1) !~ '^[0-9]+$' then return;end if;
    issue_period:=(d->>'period_start')::date;suffix:=substring(p_number from length(actual_prefix)+1);sync_date:=coalesce(p_date,current_date);
  elsif d->>'reset_period'='yearly' then
    m:=regexp_match(p_number,'^(.+)-([0-9]{4})-([0-9]+)$');if m is null then return;end if;
    yy:=m[2]::integer;if yy<1900 or yy>9999 then return;end if;
    issue_period:=make_date(yy,1,1);actual_prefix:=m[1]||'-'||m[2]||'-';suffix:=m[3];
  else
    if left(p_number,length(d->>'base_prefix'))<>d->>'base_prefix' then return;end if;
    m:=regexp_match(substring(p_number from length(d->>'base_prefix')+1),'^([0-9]{2})([0-9]{2})-([0-9]+)$');if m is null then return;end if;
    yy:=(extract(year from coalesce(p_date,current_date))::integer/100)*100+m[1]::integer;mm:=m[2]::integer;
    if mm<1 or mm>12 or yy<1900 or yy>9999 then return;end if;
    issue_period:=make_date(yy,mm,1);actual_prefix:=(d->>'base_prefix')||m[1]||m[2]||'-';suffix:=m[3];
  end if;
  sync_date:=coalesce(sync_date,issue_period);
  suffix:=coalesce(nullif(ltrim(suffix,'0'),''),'0');issued:=case when length(suffix)>10 then 2147483647 else least(suffix::bigint,2147483647) end;
  perform app_private.numbering_lock(p_organization_id,issue_key,actual_prefix);
  if p_sync_counter and exists(select 1 from public.numbering_number_issues where organization_id=p_organization_id and counter_key=issue_key and prefix=actual_prefix and document_number=p_number and document_id is distinct from p_document_id) then raise exception 'NUMBERING_ALREADY_ISSUED' using errcode='23505';end if;
  insert into public.numbering_number_issues(organization_id,counter_key,period_start,prefix,issued_number,document_number,document_id,document_table,actor_id) values(p_organization_id,issue_key,issue_period,actual_prefix,issued,p_number,p_document_id,p_document_table,auth.uid()) on conflict do nothing;
  if p_sync_counter then
    d:=app_private.numbering_descriptor(p_organization_id,issue_key,sync_date);
    -- A renamed journal's historic prefix is recorded but never becomes its current prefix.
    if d->>'prefix'=actual_prefix then
      insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number) values(p_organization_id,d->>'sequence_key',actual_prefix,extract(year from issue_period)::integer,least(issued+1,2147483647)::integer)
      on conflict(organization_id,document_type,current_year) do update set next_number=greatest(numbering_sequences.next_number,excluded.next_number) where numbering_sequences.next_number<excluded.next_number;
    end if;
  end if;
end $$;

-- 5. A first invoice may carry a number chosen by an administrator. The request is stored by
--    prepare_first_customer_invoice_number in a private table, for the current transaction only
--    (a session setting could be forged by any caller, a private row cannot).
create table if not exists app_private.customer_invoice_number_requests (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  transaction_id bigint not null,
  invoice_number text not null,
  actor_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  primary key (organization_id, transaction_id)
);
revoke all on app_private.customer_invoice_number_requests from public, anon, authenticated;

create or replace function public.generate_customer_invoice_number()
returns trigger language plpgsql security definer set search_path=public,app_private as $$
declare requested text;
begin
  if coalesce(btrim(new.invoice_number),'')='' then
    delete from app_private.customer_invoice_number_requests where organization_id=new.organization_id and transaction_id=txid_current() returning invoice_number into requested;
    if requested is not null then new.invoice_number:=requested;end if;
  end if;
  new.invoice_number:=app_private.assign_document_number(new.organization_id,'customer_invoice',coalesce(new.invoice_date,current_date),new.invoice_number,new.id,tg_table_name);return new;
end $$;

-- 6. Blocking database checks: no duplicate in the organization, nothing below the last validated
--    number of the same series, and a validated invoice keeps its number (whatever the caller).
create or replace function app_private.guard_customer_invoice_number()
returns trigger language plpgsql security definer set search_path=public,app_private as $$
declare n text;m text[];pfx text;counter numeric;top numeric;d jsonb;
begin
  if app_private.organization_restore_active(new.organization_id) then return new;end if;
  if tg_op='UPDATE' then
    if new.invoice_number is not distinct from old.invoice_number then return new;end if;
    if old.status<>'draft' then raise exception 'FINANCE_DOCUMENT_NUMBER_READ_ONLY' using errcode='42501';end if;
  end if;
  n:=btrim(coalesce(new.invoice_number,''));
  if n='' then return new;end if;
  -- The series is the rendered prefix of the invoice date when the number follows it
  -- (FA2612 + 00001), otherwise everything before the final digits (EXP- + 0003).
  d:=app_private.numbering_descriptor(new.organization_id,'customer_invoice',coalesce(new.invoice_date,current_date));
  if left(n,length(d->>'prefix'))=d->>'prefix' and substring(n from length(d->>'prefix')+1) ~ '^[0-9]+$' then
    pfx:=d->>'prefix';counter:=substring(n from length(pfx)+1)::numeric;
  else
    m:=regexp_match(n,'^(.*[^0-9])?([0-9]+)$');
    if m is null then return new;end if;
    pfx:=coalesce(m[1],'');counter:=m[2]::numeric;
  end if;
  -- Same lock as the allocator for this series: concurrent creations are serialized.
  perform app_private.numbering_lock(new.organization_id,'customer_invoice',pfx);
  if exists(select 1 from public.customer_invoices where organization_id=new.organization_id and id<>new.id and upper(btrim(invoice_number))=upper(n)) then
    raise exception 'NUMBERING_DUPLICATE_INVOICE_NUMBER' using errcode='23505';
  end if;
  select max(substring(btrim(invoice_number) from length(pfx)+1)::numeric) into top from public.customer_invoices
    where organization_id=new.organization_id and id<>new.id and status<>'draft'
      and left(btrim(invoice_number),length(pfx))=pfx and substring(btrim(invoice_number) from length(pfx)+1) ~ '^[0-9]+$';
  if top is not null and counter<top then raise exception 'NUMBERING_BELOW_VALIDATED_NUMBER' using errcode='23514';end if;
  return new;
end $$;
drop trigger if exists customer_invoices_number_guard on public.customer_invoices;
create trigger customer_invoices_number_guard before insert or update of invoice_number on public.customer_invoices
  for each row execute function app_private.guard_customer_invoice_number();

create unique index if not exists customer_invoices_org_number_normalized_uidx
  on public.customer_invoices (organization_id, upper(btrim(invoice_number))) where btrim(invoice_number)<>'';

-- 7. Every counter correction is also written to audit_logs.
create or replace function app_private.audit_numbering_counter_change()
returns trigger language plpgsql security definer set search_path=public,app_private as $$
begin
  insert into public.audit_logs(organization_id,actor_id,table_name,record_id,action,changes)
  values(new.organization_id,new.actor_id,'numbering_sequences',null,'numbering_counter_corrected',
    jsonb_build_object('counter_key',new.counter_key,'period_start',new.period_start,'prefix',new.prefix,
      'previous_next_number',new.previous_next_number,'next_number',new.next_number,'reason',new.reason));
  return new;
end $$;
drop trigger if exists numbering_counter_changes_audit on public.numbering_counter_changes;
create trigger numbering_counter_changes_audit after insert on public.numbering_counter_changes
  for each row execute function app_private.audit_numbering_counter_change();

-- 8. Read: current format, proposed number and first-invoice state (members).
create or replace function public.get_customer_invoice_numbering(p_organization_id uuid,p_date date default null)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare c public.customer_invoice_numbering%rowtype;d date:=coalesce(p_date,(now() at time zone 'Africa/Casablanca')::date);
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then raise exception 'NUMBERING_MEMBERSHIP_REQUIRED' using errcode='42501';end if;
  select * into c from public.customer_invoice_numbering where organization_id=p_organization_id;
  return jsonb_build_object(
    'configured',c.organization_id is not null,
    'template',coalesce(c.template,'FAC-{AA}{MM}-{N}'),'padding',coalesce(c.padding,5),'reset_period',coalesce(c.reset_period,'monthly'),
    'has_invoices',exists(select 1 from public.customer_invoices where organization_id=p_organization_id),
    'is_admin',app_private.is_org_admin(p_organization_id),
    'snapshot',app_private.numbering_snapshot(p_organization_id,'customer_invoice',d));
end $$;

-- 9. First invoice with a chosen number. The definer part validates and records the series;
--    the invoice itself is saved by the usual function, under the caller's rights.
create or replace function app_private.prepare_first_customer_invoice_number(p_organization_id uuid,p_number text,p_template text,p_padding integer,p_reset text,p_invoice_date date)
returns void language plpgsql volatile security definer set search_path=public,app_private as $$
declare n text:=btrim(coalesce(p_number,''));rendered text;counter_text text;
begin
  if auth.uid() is null or not app_private.is_org_admin(p_organization_id) then raise exception 'NUMBERING_ADMIN_REQUIRED' using errcode='42501';end if;
  if app_private.is_operator_org_member(p_organization_id) then raise exception 'OPERATOR_NUMBERING_READ_ONLY' using errcode='42501';end if;
  if p_invoice_date is null then raise exception 'NUMBERING_INVALID_PERIOD' using errcode='22023';end if;
  if n !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]{0,38}[0-9]$' or not app_private.customer_invoice_numbering_valid(p_template,p_padding,p_reset) then
    raise exception 'NUMBERING_INVALID_FORMAT' using errcode='22023';
  end if;
  rendered:=app_private.render_invoice_numbering_prefix(p_template,p_invoice_date);
  counter_text:=substring(n from length(rendered)+1);
  if left(n,length(rendered))<>rendered or counter_text !~ '^[0-9]+$' or length(counter_text)<>p_padding or counter_text::numeric<1 or counter_text::numeric>2147483646 then
    raise exception 'NUMBERING_TEMPLATE_MISMATCH' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text||'|customer_invoice|first-invoice',0));
  if exists(select 1 from public.customer_invoices where organization_id=p_organization_id) then
    raise exception 'NUMBERING_FIRST_INVOICE_ONLY' using errcode='23514';
  end if;
  insert into public.customer_invoice_numbering(organization_id,template,padding,reset_period,updated_by)
  values(p_organization_id,p_template,p_padding,p_reset,auth.uid())
  on conflict(organization_id) do update set template=excluded.template,padding=excluded.padding,reset_period=excluded.reset_period,
    revision=public.customer_invoice_numbering.revision+1,updated_at=clock_timestamp(),updated_by=excluded.updated_by;
  insert into app_private.customer_invoice_number_requests(organization_id,transaction_id,invoice_number,actor_id)
  values(p_organization_id,txid_current(),n,auth.uid())
  on conflict(organization_id,transaction_id) do update set invoice_number=excluded.invoice_number,actor_id=excluded.actor_id,created_at=clock_timestamp();
end $$;

create or replace function public.create_first_customer_invoice(p_organization_id uuid,p_invoice_number text,p_template text,p_padding integer,p_reset_period text,p_header jsonb,p_lines jsonb)
returns uuid language plpgsql volatile security invoker set search_path=public,app_private as $$
declare result_id uuid;saved text;
begin
  perform app_private.prepare_first_customer_invoice_number(p_organization_id,p_invoice_number,p_template,p_padding,p_reset_period,nullif(p_header->>'invoice_date','')::date);
  result_id:=app_private.save_essential_invoice('customer',p_organization_id,null,p_header,p_lines);
  select invoice_number into saved from public.customer_invoices where id=result_id and organization_id=p_organization_id;
  if saved is distinct from btrim(p_invoice_number) then raise exception 'NUMBERING_TEMPLATE_MISMATCH' using errcode='22023';end if;
  insert into public.audit_logs(organization_id,actor_id,table_name,record_id,action,changes)
  values(p_organization_id,auth.uid(),'customer_invoices',result_id,'customize_invoice_number',
    jsonb_build_object('invoice_number',saved,'template',p_template,'padding',p_padding,'reset_period',p_reset_period,'source','first_invoice'));
  return result_id;
end $$;

-- 10. Settings: format and next number, forward only (administrators).
create or replace function public.set_customer_invoice_numbering(p_organization_id uuid,p_template text,p_padding integer,p_reset_period text,p_next_number integer,p_expected_revision text,p_reason text)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare today date:=(now() at time zone 'Africa/Casablanca')::date;before_snap jsonb;after_snap jsonb;d jsonb;prev public.customer_invoice_numbering%rowtype;
begin
  if auth.uid() is null or not app_private.is_org_admin(p_organization_id) then raise exception 'NUMBERING_ADMIN_REQUIRED' using errcode='42501';end if;
  if app_private.is_operator_org_member(p_organization_id) then raise exception 'OPERATOR_NUMBERING_READ_ONLY' using errcode='42501';end if;
  if not app_private.customer_invoice_numbering_valid(p_template,p_padding,p_reset_period) then raise exception 'NUMBERING_INVALID_FORMAT' using errcode='22023';end if;
  if p_next_number is null or p_next_number<1 or p_next_number>2147483646 then raise exception 'NUMBERING_INVALID_NEXT_NUMBER' using errcode='22023';end if;
  if p_reason is null or length(btrim(p_reason))<5 or length(btrim(p_reason))>500 then raise exception 'NUMBERING_REASON_REQUIRED' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text||'|customer_invoice|numbering-settings',0));
  before_snap:=app_private.numbering_snapshot(p_organization_id,'customer_invoice',today);
  if p_expected_revision is null or p_expected_revision<>before_snap->>'revision' then raise exception 'NUMBERING_CONFLICT' using errcode='40001';end if;
  select * into prev from public.customer_invoice_numbering where organization_id=p_organization_id;
  insert into public.customer_invoice_numbering(organization_id,template,padding,reset_period,updated_by)
  values(p_organization_id,p_template,p_padding,p_reset_period,auth.uid())
  on conflict(organization_id) do update set template=excluded.template,padding=excluded.padding,reset_period=excluded.reset_period,
    revision=public.customer_invoice_numbering.revision+1,updated_at=clock_timestamp(),updated_by=excluded.updated_by;
  d:=app_private.numbering_descriptor(p_organization_id,'customer_invoice',today);
  perform app_private.numbering_lock(p_organization_id,'customer_invoice',d->>'prefix');
  after_snap:=app_private.numbering_snapshot(p_organization_id,'customer_invoice',today);
  if p_next_number<(after_snap->>'minimum_next_number')::bigint then raise exception 'NUMBERING_BELOW_USED_NUMBER' using errcode='22023';end if;
  if p_next_number<(after_snap->>'next_number')::bigint then raise exception 'NUMBERING_FORWARD_ONLY' using errcode='22023';end if;
  insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number)
  values(p_organization_id,d->>'sequence_key',d->>'prefix',extract(year from (d->>'period_start')::date)::integer,p_next_number)
  on conflict(organization_id,document_type,current_year) do update set prefix=excluded.prefix,next_number=excluded.next_number;
  insert into public.numbering_counter_changes(organization_id,counter_key,period_start,prefix,previous_next_number,next_number,reason,actor_id)
  values(p_organization_id,'customer_invoice',(d->>'period_start')::date,d->>'prefix',(after_snap->>'next_number')::bigint,p_next_number,btrim(p_reason),auth.uid());
  insert into public.audit_logs(organization_id,actor_id,table_name,record_id,action,changes)
  values(p_organization_id,auth.uid(),'customer_invoice_numbering',null,'customize_invoice_numbering',jsonb_build_object(
    'previous',case when prev.organization_id is null then jsonb_build_object('template','FAC-{AA}{MM}-{N}','padding',5,'reset_period','monthly') else jsonb_build_object('template',prev.template,'padding',prev.padding,'reset_period',prev.reset_period) end,
    'template',p_template,'padding',p_padding,'reset_period',p_reset_period,'next_number',p_next_number,
    'previous_next_document_number',before_snap->>'next_document_number','reason',btrim(p_reason)));
  return public.get_customer_invoice_numbering(p_organization_id,today);
end $$;

-- 11. Privileges.
revoke all on function app_private.customer_invoice_numbering_valid(text,integer,text),app_private.render_invoice_numbering_prefix(text,date),
  app_private.numbering_descriptor_standard(uuid,text,date),app_private.guard_customer_invoice_number(),app_private.audit_numbering_counter_change()
  from public,anon,authenticated;
grant execute on function app_private.customer_invoice_numbering_valid(text,integer,text) to authenticated;
revoke all on function app_private.prepare_first_customer_invoice_number(uuid,text,text,integer,text,date) from public,anon;
grant execute on function app_private.prepare_first_customer_invoice_number(uuid,text,text,integer,text,date) to authenticated;
revoke all on function public.get_customer_invoice_numbering(uuid,date),public.create_first_customer_invoice(uuid,text,text,integer,text,jsonb,jsonb),
  public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text) from public,anon;
grant execute on function public.get_customer_invoice_numbering(uuid,date),public.create_first_customer_invoice(uuid,text,text,integer,text,jsonb,jsonb),
  public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text) to authenticated;
revoke all on function app_private.numbering_descriptor(uuid,text,date),app_private.numbering_snapshot(uuid,text,date),
  app_private.allocate_document_number(uuid,text,date,uuid,text),app_private.register_document_number(uuid,text,date,text,uuid,text,boolean)
  from public,anon,authenticated;
revoke all on function public.generate_customer_invoice_number() from public,anon,authenticated;
commit;

-- Safe verification after applying this migration in the intended project.
select to_regclass('public.customer_invoice_numbering') is not null
  and to_regprocedure('public.create_first_customer_invoice(uuid,text,text,integer,text,jsonb,jsonb)') is not null
  and exists(select 1 from pg_trigger where tgrelid='public.customer_invoices'::regclass and tgname='customer_invoices_number_guard' and not tgisinternal)
  and position('customer_invoice_number_requests' in pg_get_functiondef('public.generate_customer_invoice_number()'::regprocedure))>0 as numerotation_factures_active;
