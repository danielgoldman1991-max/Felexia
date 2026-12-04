-- Business conflicts must answer HTTP 409 at once, never as PostgreSQL serialization failures (SQLSTATE 40001):
-- PostgREST 14 retries a 40001 transaction without end, which held connections and ended in a 504.
-- Same change as 108 (PT409), applied to the functions of 097, 102, 103 and 20261204090000.
-- Additive: CREATE OR REPLACE of 8 existing functions through their own current definition. Same messages, same logic,
-- same owner, ACL, security mode and search_path (checked below). Functions of 102/103 are patched only when installed.
-- Rollback: supabase/rollbacks/20261204103000_conflict_http_status_rollback.sql
begin;

do $migration$
declare
  target record; fragment record; fn_oid oid; before_proc pg_proc%rowtype; after_proc pg_proc%rowtype;
  definition text; old_fragment text; new_fragment text; old_count integer; new_count integer; patched integer:=0;
begin
  for target in select * from (values
    ('public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text)', true, '{"NUMBERING_CONFLICT":1}'::jsonb),
    ('public.correct_numbering_counter(uuid,text,date,integer,text,text)', true, '{"NUMBERING_CONFLICT":1}'::jsonb),
    ('public.einvoice_update_settings(uuid,boolean,text,jsonb,integer)', false, '{"EINVOICE_CONFLICT":1}'::jsonb),
    ('public.einvoice_transition(uuid,integer,text)', false, '{"EINVOICE_CONFLICT":1,"EINVOICE_SOURCE_CHANGED":1,"EINVOICE_CONFIGURATION_CHANGED":1}'::jsonb),
    ('public.einvoice_enqueue_simulation(uuid,integer,text,uuid)', false, '{"EINVOICE_CONFLICT":1}'::jsonb),
    ('public.einvoice_finish_job(uuid,uuid,text,jsonb,text)', false, '{"EINVOICE_STALE_LEASE":1,"EINVOICE_CONFLICT":1}'::jsonb),
    ('public.einvoice_save_preparation(uuid,text,uuid,text,jsonb,text,jsonb,jsonb,text,integer,uuid)', false, '{"EINVOICE_SOURCE_CHANGED":1,"EINVOICE_CONFIGURATION_CHANGED":1,"EINVOICE_CONFLICT":2}'::jsonb),
    ('public.einvoice_issue_and_archive(uuid,integer)', false, '{"EINVOICE_CONFLICT":1}'::jsonb)
  ) as targets(signature,required,messages) loop
    fn_oid:=to_regprocedure(target.signature);
    if fn_oid is null then
      if target.required then raise exception 'CONFLICT409_PREREQUISITE_REQUIRED: %',target.signature; end if;
      continue;
    end if;
    select * into strict before_proc from pg_proc where oid=fn_oid;
    if before_proc.prokind<>'f' or (select lanname from pg_language where oid=before_proc.prolang)<>'plpgsql' then
      raise exception 'CONFLICT409_UNEXPECTED_FUNCTION: %',target.signature;
    end if;
    definition:=pg_get_functiondef(fn_oid);
    for fragment in select key as message, value::integer as expected from jsonb_each_text(target.messages) loop
      old_fragment:='raise exception '||quote_literal(fragment.message)||' using errcode=''40001'';';
      new_fragment:='raise exception '||quote_literal(fragment.message)||' using errcode=''PT409'';';
      old_count:=(length(before_proc.prosrc)-length(replace(before_proc.prosrc,old_fragment,'')))/length(old_fragment);
      new_count:=(length(before_proc.prosrc)-length(replace(before_proc.prosrc,new_fragment,'')))/length(new_fragment);
      if old_count+new_count<>fragment.expected then raise exception 'CONFLICT409_UNEXPECTED_FRAGMENT: % / %',target.signature,fragment.message; end if;
      definition:=replace(definition,old_fragment,new_fragment);
    end loop;
    if position('40001' in definition)>0 then raise exception 'CONFLICT409_UNEXPECTED_40001: %',target.signature; end if;
    if definition is distinct from pg_get_functiondef(fn_oid) then
      execute definition;
      patched:=patched+1;
      select * into strict after_proc from pg_proc where oid=fn_oid;
      if (to_jsonb(before_proc)-'prosrc') is distinct from (to_jsonb(after_proc)-'prosrc') or position('40001' in after_proc.prosrc)>0 then
        raise exception 'CONFLICT409_POSTCHECK_FAILED: %',target.signature;
      end if;
    end if;
  end loop;
  raise notice 'conflict_http_status: % function(s) patched',patched;
end;
$migration$;

notify pgrst,'reload schema';
commit;

-- Safe verification after applying this migration in the intended project.
select not exists(
  select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','app_private') and p.prokind='f' and position('40001' in p.prosrc)>0
) and position('PT409' in pg_get_functiondef('public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text)'::regprocedure))>0 as conflits_http_409;
