-- Rollback of 20261204090000_customer_invoice_numbering.sql (Felexia Pro).
-- Take a full backup first. Invoices already numbered with a custom format keep their numbers;
-- after this rollback, new invoices of those organizations return to the standard FAC-AAMM-00001 series
-- (the standard counter starts above any FAC number already used).
-- Original function bodies: 097_document_numbering_controls.sql and 101_essential_supplier_credit_notes.sql.
begin;
drop trigger if exists customer_invoices_number_guard on public.customer_invoices;
drop trigger if exists numbering_counter_changes_audit on public.numbering_counter_changes;
drop index if exists public.customer_invoices_org_number_normalized_uidx;
drop function if exists public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text);
drop function if exists public.create_first_customer_invoice(uuid,text,text,integer,text,jsonb,jsonb);
drop function if exists app_private.prepare_first_customer_invoice_number(uuid,text,text,integer,text,date);
drop function if exists public.get_customer_invoice_numbering(uuid,date);
drop function if exists app_private.audit_numbering_counter_change();
drop function if exists app_private.guard_customer_invoice_number();

create or replace function app_private.numbering_descriptor(p_organization_id uuid,p_counter_key text,p_period date)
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

create or replace function app_private.numbering_snapshot(p_organization_id uuid,p_counter_key text,p_period date)
returns jsonb language plpgsql volatile security definer set search_path=public,app_private as $$
declare d jsonb;s public.numbering_sequences%rowtype;max_used bigint;effective_next bigint;rev text;last_actual text;
begin
  d:=app_private.numbering_descriptor(p_organization_id,p_counter_key,p_period);
  select * into s from public.numbering_sequences where organization_id=p_organization_id and document_type=d->>'sequence_key' and current_year=extract(year from (d->>'period_start')::date)::integer;
  max_used:=app_private.numbering_max_used(p_organization_id,d);effective_next:=greatest(coalesce(s.next_number,1)::bigint,max_used+1);
  rev:=md5(p_organization_id::text||':'||p_counter_key||':'||(d->>'period_start')||':'||coalesce(s.id::text,'new')||':'||coalesce(s.revision::text,'0')||':'||max_used||':'||(d->>'prefix'));
  select document_number into last_actual from public.numbering_number_issues where organization_id=p_organization_id and counter_key=p_counter_key and prefix=d->>'prefix' and issued_number=max_used order by created_at desc,id desc limit 1;
  return (d-array['sequence_key','table_name','number_column','date_column','subtype_column','subtype_value','base_prefix'])||jsonb_build_object(
    'next_number',effective_next,'minimum_next_number',max_used+1,'max_used_number',max_used,
    'next_document_number',(d->>'prefix')||lpad(effective_next::text,greatest(5,length(effective_next::text)),'0'),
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
  result_number:=(d->>'prefix')||lpad(chosen::text,greatest(5,length(chosen::text)),'0');
  update public.numbering_sequences set next_number=(chosen+1)::integer,prefix=d->>'prefix' where id=s.id;
  insert into public.numbering_number_issues(organization_id,counter_key,period_start,prefix,issued_number,document_number,document_id,document_table,actor_id) values(p_organization_id,p_counter_key,(d->>'period_start')::date,d->>'prefix',chosen,result_number,p_document_id,p_document_table,auth.uid());
  return result_number;
end $$;

create or replace function app_private.register_document_number(p_organization_id uuid,p_counter_key text,p_date date,p_number text,p_document_id uuid,p_document_table text,p_sync_counter boolean default true)
returns void language plpgsql volatile security definer set search_path=public,app_private as $$
declare d jsonb;m text[];issue_period date;actual_prefix text;suffix text;issued bigint;yy integer;mm integer;issue_key text:=p_counter_key;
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
  if d->>'reset_period'='yearly' then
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
  suffix:=coalesce(nullif(ltrim(suffix,'0'),''),'0');issued:=case when length(suffix)>10 then 2147483647 else least(suffix::bigint,2147483647) end;
  perform app_private.numbering_lock(p_organization_id,issue_key,actual_prefix);
  if p_sync_counter and exists(select 1 from public.numbering_number_issues where organization_id=p_organization_id and counter_key=issue_key and prefix=actual_prefix and document_number=p_number and document_id is distinct from p_document_id) then raise exception 'NUMBERING_ALREADY_ISSUED' using errcode='23505';end if;
  insert into public.numbering_number_issues(organization_id,counter_key,period_start,prefix,issued_number,document_number,document_id,document_table,actor_id) values(p_organization_id,issue_key,issue_period,actual_prefix,issued,p_number,p_document_id,p_document_table,auth.uid()) on conflict do nothing;
  if p_sync_counter then
    d:=app_private.numbering_descriptor(p_organization_id,issue_key,issue_period);
    -- A renamed journal's historic prefix is recorded but never becomes its current prefix.
    if d->>'prefix'=actual_prefix then
      insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number) values(p_organization_id,d->>'sequence_key',actual_prefix,extract(year from issue_period)::integer,least(issued+1,2147483647)::integer)
      on conflict(organization_id,document_type,current_year) do update set next_number=greatest(numbering_sequences.next_number,excluded.next_number) where numbering_sequences.next_number<excluded.next_number;
    end if;
  end if;
end $$;

create or replace function public.generate_customer_invoice_number()
returns trigger language plpgsql security definer set search_path=public,app_private as $$
begin new.invoice_number:=app_private.assign_document_number(new.organization_id,'customer_invoice',coalesce(new.invoice_date,current_date),new.invoice_number,new.id,tg_table_name);return new;end $$;

drop function if exists app_private.numbering_descriptor_standard(uuid,text,date);
drop table if exists app_private.customer_invoice_number_requests;
drop table if exists public.customer_invoice_numbering;
drop function if exists app_private.render_invoice_numbering_prefix(text,date);
drop function if exists app_private.customer_invoice_numbering_valid(text,integer,text);
revoke all on function app_private.numbering_descriptor(uuid,text,date),app_private.numbering_snapshot(uuid,text,date),
  app_private.allocate_document_number(uuid,text,date,uuid,text),app_private.register_document_number(uuid,text,date,text,uuid,text,boolean)
  from public,anon,authenticated;
revoke all on function public.generate_customer_invoice_number() from public,anon,authenticated;
commit;

select to_regclass('public.customer_invoice_numbering') is null
  and not exists(select 1 from pg_trigger where tgrelid='public.customer_invoices'::regclass and tgname='customer_invoices_number_guard')
  and position('customer_invoice_number_requests' in pg_get_functiondef('public.generate_customer_invoice_number()'::regprocedure))=0 as numerotation_factures_retiree;
