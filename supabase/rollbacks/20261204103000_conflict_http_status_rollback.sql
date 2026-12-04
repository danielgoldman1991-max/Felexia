-- Rollback of 20261204103000_conflict_http_status.sql: restores the previous definitions of the 8 functions
-- (taken from the production backup of 2026-12-04, before this migration). Same owner/ACL are kept (CREATE OR REPLACE).
-- Warning: it brings back SQLSTATE 40001 on business conflicts, which PostgREST 14 retries without end.
begin;

CREATE OR REPLACE FUNCTION public.einvoice_update_settings(p_organization_id uuid, p_enabled boolean, p_mode text, p_configuration jsonb DEFAULT '{}'::jsonb, p_expected_revision integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare current_settings public.einvoice_settings%rowtype; result public.einvoice_settings%rowtype;begin
 perform app_private.einvoice_assert_actor(auth.uid(),p_organization_id,true,true);
 if p_enabled is null or p_mode is null or p_mode not in('disabled','simulation') or jsonb_typeof(p_configuration) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_configuration) k where k not in('buyer_type','require_seller_rc','default_unit_code','language','line_metadata','alerts_enabled')) then raise exception 'EINVOICE_INVALID_SETTINGS' using errcode='22023';end if;
 perform app_private.einvoice_safe_metadata(p_configuration);
 if (p_configuration?'alerts_enabled' and jsonb_typeof(p_configuration->'alerts_enabled')<>'boolean') or (p_configuration?'require_seller_rc' and jsonb_typeof(p_configuration->'require_seller_rc')<>'boolean')
  or (p_configuration?'buyer_type' and (jsonb_typeof(p_configuration->'buyer_type')<>'string' or p_configuration->>'buyer_type' not in('business','consumer','export')))
  or (p_configuration?'language' and (jsonb_typeof(p_configuration->'language')<>'string' or p_configuration->>'language' not in('fr','ar','en')))
  or (p_configuration?'line_metadata' and jsonb_typeof(p_configuration->'line_metadata')<>'object')
  or (p_configuration?'default_unit_code' and (jsonb_typeof(p_configuration->'default_unit_code')<>'string' or p_configuration->>'default_unit_code' !~ '^[A-Z0-9]{1,8}$')) then raise exception 'EINVOICE_INVALID_SETTINGS' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('einvoice-settings:'||p_organization_id::text,0));
 select * into current_settings from public.einvoice_settings where organization_id=p_organization_id for update;
 if found and p_expected_revision is distinct from current_settings.revision then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 insert into public.einvoice_settings(organization_id,enabled,connector_mode,configuration,updated_by) values(p_organization_id,p_enabled,p_mode,p_configuration,auth.uid())
 on conflict(organization_id) do update set enabled=excluded.enabled,connector_mode=excluded.connector_mode,configuration=excluded.configuration,revision=einvoice_settings.revision+1,updated_by=excluded.updated_by,updated_at=now() returning * into result;
 perform app_private.einvoice_append_event(auth.uid(),p_organization_id,null,'settings.updated','info',jsonb_build_object('enabled',p_enabled,'mode',p_mode,'revision',result.revision));return to_jsonb(result);
end $function$;

CREATE OR REPLACE FUNCTION public.einvoice_transition(p_document_id uuid, p_expected_version integer, p_target text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare doc public.einvoice_documents%rowtype;version public.einvoice_versions%rowtype; captured jsonb;
begin
 select * into doc from public.einvoice_documents where id=p_document_id;
 if not found then raise exception 'EINVOICE_NOT_FOUND' using errcode='42501';end if;
 perform app_private.einvoice_assert_actor(auth.uid(),doc.organization_id,false,true);
 perform pg_advisory_xact_lock(hashtextextended('einvoice-source:'||doc.organization_id::text||':'||doc.source_kind||':'||doc.source_id::text,0));
 select * into doc from public.einvoice_documents where id=p_document_id for update;
 if p_expected_version is distinct from doc.current_version_number then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 if p_target is null or p_target not in('validated','issued','ready_to_submit') then raise exception 'EINVOICE_INVALID_TRANSITION' using errcode='23514';end if;
 if doc.status=p_target then return jsonb_build_object('document_id',doc.id,'version_id',doc.current_version_id,'version_number',doc.current_version_number,'status',doc.status,'reused',true);end if;
 if not exists(select 1 from public.einvoice_settings where organization_id=doc.organization_id and enabled) then raise exception 'EINVOICE_MODULE_DISABLED' using errcode='42501';end if;
 if (p_target='validated' and doc.status<>'draft') or (p_target='issued' and doc.status<>'validated') or (p_target='ready_to_submit' and doc.status<>'issued') then raise exception 'EINVOICE_INVALID_TRANSITION' using errcode='23514';end if;
 select * into version from public.einvoice_versions where id=doc.current_version_id and document_id=doc.id and organization_id=doc.organization_id;
 if not found or (select count(*) from public.einvoice_artifacts where version_id=version.id and organization_id=doc.organization_id)<>2 or not exists(select 1 from public.einvoice_validations where version_id=version.id and organization_id=doc.organization_id and valid) then raise exception 'EINVOICE_VALID_ARTIFACTS_REQUIRED' using errcode='23514';end if;
 if p_target='issued' then
  captured:=app_private.einvoice_capture(doc.source_kind,doc.source_id,true);
  if not coalesce((captured->>'eligible')::boolean,false) then raise exception 'EINVOICE_SOURCE_NOT_VALIDATED' using errcode='23514';end if;
  if captured->>'source_fingerprint' is distinct from version.source_fingerprint then raise exception 'EINVOICE_SOURCE_CHANGED' using errcode='40001';end if;
  if captured->>'configuration_fingerprint' is distinct from version.configuration_fingerprint then raise exception 'EINVOICE_CONFIGURATION_CHANGED' using errcode='40001';end if;
 end if;
 update public.einvoice_documents set status=p_target,issued_at=case when p_target='issued' then now() else issued_at end,issued_by=case when p_target='issued' then auth.uid() else issued_by end,updated_at=now() where id=doc.id;
 perform app_private.einvoice_append_event(auth.uid(),doc.organization_id,doc.id,'document.'||p_target,'info',jsonb_build_object('version_number',doc.current_version_number));
 return jsonb_build_object('document_id',doc.id,'version_id',version.id,'version_number',version.version_number,'status',p_target,'snapshot_sha256',version.snapshot_sha256,'reused',false);
end $function$;

CREATE OR REPLACE FUNCTION public.einvoice_enqueue_simulation(p_document_id uuid, p_expected_version integer, p_scenario text, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare doc public.einvoice_documents%rowtype;existing public.einvoice_transmissions%rowtype; job public.einvoice_jobs%rowtype; transmission uuid:=gen_random_uuid();payload text;
begin
 select * into doc from public.einvoice_documents where id=p_document_id for update;
 if not found then raise exception 'EINVOICE_NOT_FOUND' using errcode='42501';end if;
 perform app_private.einvoice_assert_actor(auth.uid(),doc.organization_id,true,true);
 if p_expected_version is distinct from doc.current_version_number then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 if p_scenario is null or p_scenario not in('accept','reject','timeout','unavailable') or p_idempotency_key is null then raise exception 'EINVOICE_INVALID_SIMULATION' using errcode='22023';end if;
 payload:=encode(sha256(convert_to(jsonb_build_array(doc.id,doc.current_version_id,p_scenario,'FELEXIA_INTERNAL_SIMULATION')::text,'UTF8')),'hex');
 select * into existing from public.einvoice_transmissions where organization_id=doc.organization_id and idempotency_key=p_idempotency_key;
 if found then
  if existing.payload_hash<>payload then raise exception 'EINVOICE_IDEMPOTENCY_CONFLICT' using errcode='23514';end if;
  select * into job from public.einvoice_jobs where transmission_id=existing.id;
  return jsonb_build_object('job_id',job.id,'transmission_id',existing.id,'status',job.status,'reused',true);
 end if;
 if doc.status<>'ready_to_submit' or doc.issued_at is null then raise exception 'EINVOICE_NOT_READY' using errcode='23514';end if;
 if not exists(select 1 from public.einvoice_settings where organization_id=doc.organization_id and enabled and connector_mode='simulation') then raise exception 'EINVOICE_SIMULATION_DISABLED' using errcode='42501';end if;
 if exists(select 1 from public.einvoice_jobs where version_id=doc.current_version_id and status in('queued','running','retry_wait')) then raise exception 'EINVOICE_JOB_ALREADY_QUEUED' using errcode='23514';end if;
 insert into public.einvoice_transmissions(id,organization_id,document_id,version_id,scenario,idempotency_key,payload_hash,created_by) values(transmission,doc.organization_id,doc.id,doc.current_version_id,p_scenario,p_idempotency_key,payload,auth.uid());
 insert into public.einvoice_jobs(organization_id,document_id,version_id,transmission_id,scenario,created_by) values(doc.organization_id,doc.id,doc.current_version_id,transmission,p_scenario,auth.uid()) returning * into job;
 update public.einvoice_documents set simulation_status='queued',updated_at=now() where id=doc.id;
 perform app_private.einvoice_append_event(auth.uid(),doc.organization_id,doc.id,'simulation.queued','info',jsonb_build_object('scenario',p_scenario,'version_number',doc.current_version_number,'simulation',true));
 return jsonb_build_object('job_id',job.id,'transmission_id',transmission,'status',job.status,'reused',false);
end $function$;

CREATE OR REPLACE FUNCTION public.einvoice_finish_job(p_job_id uuid, p_lease_token uuid, p_outcome text, p_acknowledgement jsonb DEFAULT '{}'::jsonb, p_error_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare job public.einvoice_jobs%rowtype;doc public.einvoice_documents%rowtype;terminal boolean;job_status text;transmission_status text;completion_hash text;
begin
 select * into job from public.einvoice_jobs where id=p_job_id;
 if not found then raise exception 'EINVOICE_JOB_NOT_FOUND' using errcode='42501';end if;
 select * into doc from public.einvoice_documents where id=job.document_id and organization_id=job.organization_id for update;
 select * into job from public.einvoice_jobs where id=p_job_id for update;
 if p_outcome is null or p_outcome not in('accepted','rejected','timeout','unavailable') then raise exception 'EINVOICE_INVALID_OUTCOME' using errcode='22023';end if;
 perform app_private.einvoice_safe_metadata(p_acknowledgement);
 completion_hash:=encode(sha256(convert_to(jsonb_build_array(p_outcome,p_acknowledgement,p_error_code)::text,'UTF8')),'hex');
 if job.finish_hash is not null and job.lease_token=p_lease_token then
  if job.finish_hash<>completion_hash then raise exception 'EINVOICE_IDEMPOTENCY_CONFLICT' using errcode='23514';end if;
  return jsonb_build_object('job_id',job.id,'status',job.status,'attempts',job.attempts,'reused',true);
 end if;
 if job.status<>'running' or job.lease_token is distinct from p_lease_token or job.lease_expires_at<=clock_timestamp() then raise exception 'EINVOICE_STALE_LEASE' using errcode='40001';end if;
 if p_outcome is null or p_outcome not in('accepted','rejected','timeout','unavailable') then raise exception 'EINVOICE_INVALID_OUTCOME' using errcode='22023';end if;
 if not exists(select 1 from public.einvoice_settings where organization_id=job.organization_id and enabled and connector_mode='simulation') then raise exception 'EINVOICE_SIMULATION_DISABLED' using errcode='42501';end if;
 perform app_private.einvoice_assert_actor(job.created_by,job.organization_id,true,true);
 if doc.status<>'ready_to_submit' or doc.current_version_id<>job.version_id then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 perform app_private.einvoice_safe_metadata(p_acknowledgement);
 if length(coalesce(p_error_code,''))>150 then raise exception 'EINVOICE_INVALID_ERROR_CODE' using errcode='22023';end if;
 terminal:=p_outcome in('accepted','rejected') or job.attempts>=3;
 job_status:=case when p_outcome='accepted' then 'succeeded' when terminal then 'failed' else 'retry_wait' end;
 transmission_status:=case when p_outcome='accepted' then 'accepted' when p_outcome='rejected' then 'rejected' else 'unknown' end;
 update public.einvoice_jobs set status=job_status,available_at=case when terminal then available_at else clock_timestamp()+interval '30 seconds'*power(2,job.attempts-1) end,error_code=p_error_code,finish_hash=completion_hash,completed_at=case when terminal then now() else null end,updated_at=now() where id=job.id;
 update public.einvoice_transmissions set status=transmission_status,acknowledgement=p_acknowledgement,acknowledgement_sha256=encode(sha256(convert_to(p_acknowledgement::text,'UTF8')),'hex'),error_code=p_error_code,updated_at=now() where id=job.transmission_id and organization_id=job.organization_id;
 update public.einvoice_documents set simulation_status=transmission_status,updated_at=now() where id=doc.id;
 perform app_private.einvoice_append_event(job.created_by,job.organization_id,doc.id,'simulation.'||p_outcome,case when p_outcome='accepted' then 'info' when p_outcome='rejected' then 'warning' else 'error' end,jsonb_build_object('attempts',job.attempts,'retry',not terminal,'simulation',true,'error_code',p_error_code));
 return jsonb_build_object('job_id',job.id,'transmission_id',job.transmission_id,'status',job_status,'simulation_status',transmission_status,'attempts',job.attempts,'reused',false);
end $function$;

CREATE OR REPLACE FUNCTION public.einvoice_save_preparation(p_actor uuid, p_source_kind text, p_source_id uuid, p_source_fingerprint text, p_snapshot jsonb, p_canonical_snapshot text, p_validation jsonb, p_artifacts jsonb, p_profile_version text, p_expected_version integer DEFAULT NULL::integer, p_idempotency_key uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare captured jsonb;org_id uuid;doc public.einvoice_documents%rowtype;version public.einvoice_versions%rowtype; prior public.einvoice_versions%rowtype;
 settings public.einvoice_settings%rowtype; artifact jsonb; bytes bytea;digest text;request_digest text;snapshot_digest text;version_id uuid:=gen_random_uuid();number_next integer;format_name text;kind_name text;
begin
 captured:=app_private.einvoice_capture(p_source_kind,p_source_id,false);org_id:=(captured->>'organization_id')::uuid;
 perform app_private.einvoice_assert_actor(p_actor,org_id,false,true);
 perform pg_advisory_xact_lock(hashtextextended('einvoice-source:'||org_id::text||':'||p_source_kind||':'||p_source_id::text,0));
 captured:=app_private.einvoice_capture(p_source_kind,p_source_id,true);
 select * into settings from public.einvoice_settings where organization_id=org_id for share;
 if not found or not settings.enabled then raise exception 'EINVOICE_MODULE_DISABLED' using errcode='42501';end if;
 if not coalesce((captured->>'eligible')::boolean,false) then raise exception 'EINVOICE_SOURCE_NOT_VALIDATED' using errcode='23514';end if;
 if p_source_fingerprint is distinct from captured->>'source_fingerprint' then raise exception 'EINVOICE_SOURCE_CHANGED' using errcode='40001';end if;
 if p_validation->>'configuration_fingerprint' is distinct from captured->>'configuration_fingerprint' then raise exception 'EINVOICE_CONFIGURATION_CHANGED' using errcode='40001';end if;
 if p_idempotency_key is null or jsonb_typeof(p_snapshot) is distinct from 'object' or p_canonical_snapshot is null or octet_length(p_canonical_snapshot)>2097152 or nullif(btrim(p_profile_version),'') is null or length(p_profile_version)>120 then raise exception 'EINVOICE_INVALID_PREPARATION' using errcode='22023';end if;
 if p_canonical_snapshot::jsonb is distinct from p_snapshot then raise exception 'EINVOICE_CANONICAL_MISMATCH' using errcode='23514';end if;
 kind_name:=case when p_source_kind='invoice' then 'customer_invoice' else 'customer_credit_note' end;
 if p_snapshot->>'organizationId' is distinct from org_id::text or p_snapshot->>'sourceId' is distinct from p_source_id::text or p_snapshot->>'sourceType' is distinct from kind_name or p_snapshot->>'number' is distinct from captured#>>'{facts,header,number}'
  or p_snapshot#>>'{sourceTotals,subtotalHt}' is distinct from captured#>>'{facts,header,subtotal_ht}' or p_snapshot#>>'{sourceTotals,discountTotal}' is distinct from captured#>>'{facts,header,discount_total}' or p_snapshot#>>'{sourceTotals,taxTotal}' is distinct from captured#>>'{facts,header,tax_total}' or p_snapshot#>>'{sourceTotals,totalTtc}' is distinct from captured#>>'{facts,header,total_ttc}' then raise exception 'EINVOICE_SNAPSHOT_SOURCE_MISMATCH' using errcode='23514';end if;
 request_digest:=encode(sha256(convert_to(jsonb_build_array(p_source_kind,p_source_id,p_source_fingerprint,captured->>'configuration_fingerprint',p_canonical_snapshot,p_profile_version)::text,'UTF8')),'hex');
 select * into prior from public.einvoice_versions where organization_id=org_id and idempotency_key=p_idempotency_key;
 if found then
  if prior.request_hash<>request_digest then raise exception 'EINVOICE_IDEMPOTENCY_CONFLICT' using errcode='23514';end if;
  select * into doc from public.einvoice_documents where id=prior.document_id and organization_id=org_id;
  return jsonb_build_object('document_id',doc.id,'version_id',prior.id,'version_number',prior.version_number,'current_version_number',doc.current_version_number,'status',doc.status,'snapshot_sha256',prior.snapshot_sha256,'source_fingerprint',prior.source_fingerprint,'reused',true);
 end if;
 if jsonb_typeof(p_validation) is distinct from 'object' or jsonb_typeof(p_validation->'valid') is distinct from 'boolean' or jsonb_typeof(p_validation->'issues') is distinct from 'array' or jsonb_typeof(p_validation#>'{xsd,valid}') is distinct from 'boolean' or octet_length(p_validation::text)>1048576 then raise exception 'EINVOICE_INVALID_VALIDATION' using errcode='23514';end if;
 if (p_validation->>'valid')::boolean and not (p_validation#>>'{xsd,valid}')::boolean then raise exception 'EINVOICE_INVALID_VALIDATION' using errcode='23514';end if;
 if (p_validation->>'valid')::boolean and (nullif(btrim(p_validation#>>'{xsd,engine}'),'') is null or coalesce(p_validation#>>'{xsd,schema_sha256}','') !~'^[0-9a-f]{64}$') then raise exception 'EINVOICE_INVALID_VALIDATION' using errcode='23514';end if;
 if jsonb_typeof(p_artifacts) is distinct from 'array' then raise exception 'EINVOICE_ARTIFACTS_REQUIRED' using errcode='23514';end if;
 if (p_validation->>'valid')::boolean then
  if jsonb_array_length(p_artifacts)<>2 or (select count(distinct value->>'format') from jsonb_array_elements(p_artifacts))<>2 or exists(select 1 from jsonb_array_elements(p_artifacts) where value->>'format' not in('xml','pdf')) then raise exception 'EINVOICE_ARTIFACTS_REQUIRED' using errcode='23514';end if;
 elsif jsonb_array_length(p_artifacts)<>0 then raise exception 'EINVOICE_ARTIFACTS_REQUIRED' using errcode='23514';end if;
 select * into doc from public.einvoice_documents where organization_id=org_id and source_kind=p_source_kind and source_id=p_source_id for update;
 if found then
  if doc.issued_at is not null or doc.status not in('draft','validated') then raise exception 'EINVOICE_ALREADY_ISSUED' using errcode='42501';end if;
  if p_expected_version is distinct from doc.current_version_number then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 else
  if p_expected_version is not null and p_expected_version<>0 then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
  insert into public.einvoice_documents(organization_id,source_kind,source_id,source_number,source_date,currency,created_by) values(org_id,p_source_kind,p_source_id,captured#>>'{facts,header,number}',(captured#>>'{facts,header,date}')::date,captured#>>'{facts,header,currency}',p_actor) returning * into doc;
 end if;
 number_next:=doc.current_version_number+1;snapshot_digest:=encode(sha256(convert_to(p_canonical_snapshot,'UTF8')),'hex');
 insert into public.einvoice_versions(id,organization_id,document_id,version_number,source_fingerprint,configuration_fingerprint,snapshot,canonical_snapshot,snapshot_sha256,profile_version,previous_version_id,idempotency_key,request_hash,created_by)
 values(version_id,org_id,doc.id,number_next,p_source_fingerprint,captured->>'configuration_fingerprint',p_snapshot,p_canonical_snapshot,snapshot_digest,p_profile_version,doc.current_version_id,p_idempotency_key,request_digest,p_actor) returning * into version;
 for artifact in select value from jsonb_array_elements(p_artifacts) loop
  format_name:=artifact->>'format';bytes:=decode(artifact->>'content_base64','base64');digest:=encode(sha256(bytes),'hex');
  if bytes is null or octet_length(bytes) not between 1 and 4194304 or digest is distinct from lower(artifact->>'sha256') or (artifact->>'canonical_sha256' is not null and artifact->>'canonical_sha256' !~'^[0-9a-f]{64}$') then raise exception 'EINVOICE_ARTIFACT_HASH_MISMATCH' using errcode='23514';end if;
  if format_name='xml' then
   if artifact->>'mime_type' not in('application/xml','text/xml') or octet_length(bytes)>2097152 or convert_from(bytes,'UTF8')~*'<![[:space:]]*(DOCTYPE|ENTITY)' then raise exception 'EINVOICE_UNSAFE_XML' using errcode='23514';end if;
  elsif artifact->>'mime_type'<>'application/pdf' or substring(bytes from 1 for 5)<>convert_to('%PDF-','UTF8') then raise exception 'EINVOICE_INVALID_PDF' using errcode='23514';end if;
  insert into public.einvoice_artifacts(organization_id,document_id,version_id,format,mime_type,content,byte_length,sha256,canonical_sha256) values(org_id,doc.id,version_id,format_name,artifact->>'mime_type',bytes,octet_length(bytes),digest,artifact->>'canonical_sha256');
 end loop;
 insert into public.einvoice_validations(organization_id,document_id,version_id,valid,result) values(org_id,doc.id,version_id,(p_validation->>'valid')::boolean and (p_validation#>>'{xsd,valid}')::boolean,p_validation);
 update public.einvoice_documents set current_version_id=version_id,current_version_number=number_next,status='draft',updated_at=now() where id=doc.id and organization_id=org_id;
 perform app_private.einvoice_append_event(p_actor,org_id,doc.id,'preparation.created','info',jsonb_build_object('version_number',number_next,'profile_version',p_profile_version,'validation_valid',(p_validation->>'valid')::boolean,'snapshot_sha256',snapshot_digest));
 return jsonb_build_object('document_id',doc.id,'version_id',version_id,'version_number',number_next,'current_version_number',number_next,'status','draft','snapshot_sha256',snapshot_digest,'source_fingerprint',p_source_fingerprint,'reused',false);
end $function$;

CREATE OR REPLACE FUNCTION public.set_customer_invoice_numbering(p_organization_id uuid, p_template text, p_padding integer, p_reset_period text, p_next_number integer, p_expected_revision text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.correct_numbering_counter(p_organization_id uuid, p_counter_key text, p_period date, p_next_number integer, p_expected_revision text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare d jsonb;snapshot jsonb;s public.numbering_sequences%rowtype;begin
  if not app_private.is_org_admin(p_organization_id) then raise exception 'NUMBERING_ADMIN_REQUIRED' using errcode='42501';end if;
  if p_period is null or p_period<date '1900-01-01' or p_period>date '2199-12-31' then raise exception 'NUMBERING_INVALID_PERIOD' using errcode='22023';end if;
  if p_next_number is null or p_next_number<1 or p_next_number>2147483646 then raise exception 'NUMBERING_INVALID_NEXT_NUMBER' using errcode='22023';end if;
  if p_reason is null or length(btrim(p_reason))<5 or length(btrim(p_reason))>500 then raise exception 'NUMBERING_REASON_REQUIRED' using errcode='22023';end if;
  d:=app_private.numbering_descriptor(p_organization_id,p_counter_key,p_period);perform app_private.numbering_lock(p_organization_id,p_counter_key,d->>'prefix');
  select * into s from public.numbering_sequences where organization_id=p_organization_id and document_type=d->>'sequence_key' and current_year=extract(year from (d->>'period_start')::date)::integer for update;
  snapshot:=app_private.numbering_snapshot(p_organization_id,p_counter_key,p_period);
  if p_expected_revision is null or p_expected_revision<>snapshot->>'revision' then raise exception 'NUMBERING_CONFLICT' using errcode='40001';end if;
  if p_next_number<(snapshot->>'minimum_next_number')::bigint then raise exception 'NUMBERING_BELOW_USED_NUMBER' using errcode='22023';end if;
  insert into public.numbering_sequences(organization_id,document_type,prefix,current_year,next_number) values(p_organization_id,d->>'sequence_key',d->>'prefix',extract(year from (d->>'period_start')::date)::integer,p_next_number)
    on conflict(organization_id,document_type,current_year) do update set prefix=excluded.prefix,next_number=excluded.next_number;
  insert into public.numbering_counter_changes(organization_id,counter_key,period_start,prefix,previous_next_number,next_number,reason,actor_id) values(p_organization_id,p_counter_key,(d->>'period_start')::date,d->>'prefix',(snapshot->>'next_number')::bigint,p_next_number,btrim(p_reason),auth.uid());
  return app_private.numbering_snapshot(p_organization_id,p_counter_key,p_period);
end $function$;

CREATE OR REPLACE FUNCTION public.einvoice_issue_and_archive(p_document_id uuid, p_expected_version integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app_private'
AS $function$
declare doc public.einvoice_documents%rowtype; result jsonb;
begin
 select * into doc from public.einvoice_documents where id=p_document_id;
 if not found then raise exception 'EINVOICE_NOT_FOUND' using errcode='42501';end if;
 perform app_private.einvoice_assert_actor(auth.uid(),doc.organization_id,false,true);
 perform pg_advisory_xact_lock(hashtextextended('einvoice-source:'||doc.organization_id::text||':'||doc.source_kind||':'||doc.source_id::text,0));
 select * into doc from public.einvoice_documents where id=p_document_id and organization_id=doc.organization_id for update;
 if not found then raise exception 'EINVOICE_NOT_FOUND' using errcode='42501';end if;
 if p_expected_version is distinct from doc.current_version_number then raise exception 'EINVOICE_CONFLICT' using errcode='40001';end if;
 if not exists(select 1 from public.einvoice_settings where organization_id=doc.organization_id and enabled) then raise exception 'EINVOICE_MODULE_DISABLED' using errcode='42501';end if;
 if doc.status in('issued','ready_to_submit') and doc.issued_at is not null then
  return jsonb_build_object('document_id',doc.id,'version_id',doc.current_version_id,'version_number',doc.current_version_number,'status',doc.status,'reused',true);
 end if;
 if doc.status not in('draft','validated') then raise exception 'EINVOICE_INVALID_TRANSITION' using errcode='23514';end if;
 if doc.status='draft' then perform public.einvoice_transition(p_document_id,p_expected_version,'validated');end if;
 result:=public.einvoice_transition(p_document_id,p_expected_version,'issued');
 return result;
end $function$;

notify pgrst,'reload schema';
commit;
