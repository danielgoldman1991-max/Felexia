-- Rollback de 20261204150000_document_numbering_formats.sql.
-- Rétablit app_private.numbering_descriptor de 20261204090000 (texte identique), puis supprime les fonctions et la table.
-- Les numéros déjà émis avec un format personnalisé restent sur leurs documents ; les types reprennent leur série standard.
begin;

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

revoke all on function app_private.numbering_descriptor(uuid,text,date) from public,anon,authenticated;
drop function if exists public.set_document_numbering(uuid,text,text,integer,text,integer,text,text);
drop function if exists public.get_document_numbering(uuid,date);
drop table if exists public.document_numbering_formats;

commit;
