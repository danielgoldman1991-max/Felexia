-- Storage writes must belong to the caller's organization.
--
-- organization-logos accepted any authenticated user. organization-documents,
-- tax-exports and hr-documents had the same permissive policies; the PRO
-- restrictive guards do not cover logos and are not a substitute for a
-- tenant check on the permissive policy.
--
-- The application stores files as organizations/<organization_id>/... .
-- New logos may also use <organization_id>/... as the first segment.
-- Both layouts resolve to the same organization id. A path that does not
-- name an organization is rejected.
--
-- Reviewed and already tenant-scoped, so left unchanged:
--   shop-product-images (160: owner/admin/shop manager, organizations/<id>/)
--   supplier-invoice-scans (144: member read, writer roles, organizations/<id>/)
--   organization-backups (146: admin read only; uploads use the service role)
--
-- Public read of organization-logos stays public. Private buckets stay private.
--
-- Lock impact: DROP/CREATE POLICY takes a brief AccessExclusiveLock on
-- storage.objects. No object rows are rewritten and no data table is scanned.

create or replace function app_private.storage_object_organization_id(p_name text)
returns uuid
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  first_segment text;
  second_segment text;
  third_segment text;
begin
  if p_name is null or p_name = '' or p_name ~ '(^|/)[.]{1,2}(/|$)' then
    return null;
  end if;
  first_segment := split_part(p_name, '/', 1);
  second_segment := split_part(p_name, '/', 2);
  third_segment := split_part(p_name, '/', 3);
  if first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    if second_segment = '' then
      return null;
    end if;
    return first_segment::uuid;
  end if;
  if first_segment = 'organizations'
     and second_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and third_segment <> '' then
    return second_segment::uuid;
  end if;
  return null;
exception
  when invalid_text_representation then
    return null;
end
$$;

revoke all on function app_private.storage_object_organization_id(text) from public, anon;
grant execute on function app_private.storage_object_organization_id(text) to authenticated;

create or replace function app_private.can_write_org_object(p_bucket text, p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  org_id uuid;
begin
  org_id := app_private.storage_object_organization_id(p_name);
  if org_id is null or auth.uid() is null then
    return false;
  end if;
  if p_bucket = 'organization-logos' then
    return app_private.is_org_admin(org_id);
  end if;
  if p_bucket in ('organization-documents', 'tax-exports') then
    return app_private.is_org_member(org_id)
      and not app_private.is_read_only_org_member(org_id)
      and not app_private.is_operator_org_member(org_id);
  end if;
  if p_bucket = 'hr-documents' then
    return public.hr_can_manage(org_id);
  end if;
  return false;
end
$$;

revoke all on function app_private.can_write_org_object(text, text) from public, anon;
grant execute on function app_private.can_write_org_object(text, text) to authenticated;

create or replace function app_private.can_read_org_object(p_bucket text, p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, app_private
as $$
declare
  org_id uuid;
begin
  org_id := app_private.storage_object_organization_id(p_name);
  if org_id is null or auth.uid() is null then
    return false;
  end if;
  if p_bucket in ('organization-documents', 'tax-exports', 'hr-documents') then
    return app_private.is_org_member(org_id);
  end if;
  return false;
end
$$;

revoke all on function app_private.can_read_org_object(text, text) from public, anon;
grant execute on function app_private.can_read_org_object(text, text) to authenticated;

drop policy if exists "Organization logos are publicly readable" on storage.objects;
drop policy if exists "Authenticated users can upload organization logos" on storage.objects;
drop policy if exists "Authenticated users can update organization logos" on storage.objects;
drop policy if exists "Authenticated users can delete organization logos" on storage.objects;
drop policy if exists organization_logos_public_read on storage.objects;
drop policy if exists organization_logos_member_insert on storage.objects;
drop policy if exists organization_logos_member_update on storage.objects;
drop policy if exists organization_logos_member_delete on storage.objects;

create policy "Organization logos are publicly readable"
on storage.objects
for select
to public
using (bucket_id = 'organization-logos');

create policy organization_logos_admin_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'organization-logos'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy organization_logos_admin_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'organization-logos'
  and app_private.can_write_org_object(bucket_id, name)
)
with check (
  bucket_id = 'organization-logos'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy organization_logos_admin_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'organization-logos'
  and app_private.can_write_org_object(bucket_id, name)
);

drop policy if exists organization_documents_read on storage.objects;
drop policy if exists organization_documents_insert on storage.objects;
drop policy if exists organization_documents_update on storage.objects;
drop policy if exists organization_documents_delete on storage.objects;

create policy organization_documents_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'organization-documents'
  and app_private.can_read_org_object(bucket_id, name)
);

create policy organization_documents_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'organization-documents'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy organization_documents_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'organization-documents'
  and app_private.can_write_org_object(bucket_id, name)
)
with check (
  bucket_id = 'organization-documents'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy organization_documents_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'organization-documents'
  and app_private.can_write_org_object(bucket_id, name)
);

drop policy if exists "Authenticated users can read tax exports" on storage.objects;
drop policy if exists "Authenticated users can upload tax exports" on storage.objects;
drop policy if exists "Authenticated users can update tax exports" on storage.objects;
drop policy if exists "Authenticated users can delete tax exports" on storage.objects;

create policy tax_exports_member_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'tax-exports'
  and app_private.can_read_org_object(bucket_id, name)
);

create policy tax_exports_writer_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'tax-exports'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy tax_exports_writer_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'tax-exports'
  and app_private.can_write_org_object(bucket_id, name)
)
with check (
  bucket_id = 'tax-exports'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy tax_exports_writer_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'tax-exports'
  and app_private.can_write_org_object(bucket_id, name)
);

drop policy if exists hr_documents_storage_read on storage.objects;
drop policy if exists hr_documents_storage_insert on storage.objects;
drop policy if exists hr_documents_storage_update on storage.objects;
drop policy if exists hr_documents_storage_delete on storage.objects;

create policy hr_documents_storage_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'hr-documents'
  and app_private.can_read_org_object(bucket_id, name)
);

create policy hr_documents_storage_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'hr-documents'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy hr_documents_storage_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'hr-documents'
  and app_private.can_write_org_object(bucket_id, name)
)
with check (
  bucket_id = 'hr-documents'
  and app_private.can_write_org_object(bucket_id, name)
);

create policy hr_documents_storage_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'hr-documents'
  and app_private.can_write_org_object(bucket_id, name)
);
