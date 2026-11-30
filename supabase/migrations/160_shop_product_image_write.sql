-- 160: shop photo uploads were rejected for every administrator.
-- Inside the role join, unqualified name bound to roles.name, so the
-- company folder was compared with foldername('admin') instead of the object path.
-- Qualify storage.objects.name. Owners, admins and shop managers may write.
-- Active members can still read their own folder (159). The bucket stays public.
-- Not applied to production.

begin;

drop policy if exists shop_product_images_member_insert on storage.objects;
drop policy if exists shop_product_images_member_update on storage.objects;
drop policy if exists shop_product_images_member_delete on storage.objects;

create policy shop_product_images_member_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'shop-product-images'
  and (storage.foldername(objects.name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(objects.name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in (
        'owner', 'admin', 'administrator', 'administrateur',
        'manager', 'responsable', 'gerant', 'gérant', 'shop_manager'
      )
  )
);

create policy shop_product_images_member_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'shop-product-images'
  and (storage.foldername(objects.name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(objects.name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in (
        'owner', 'admin', 'administrator', 'administrateur',
        'manager', 'responsable', 'gerant', 'gérant', 'shop_manager'
      )
  )
)
with check (
  bucket_id = 'shop-product-images'
  and (storage.foldername(objects.name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(objects.name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in (
        'owner', 'admin', 'administrator', 'administrateur',
        'manager', 'responsable', 'gerant', 'gérant', 'shop_manager'
      )
  )
);

create policy shop_product_images_member_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'shop-product-images'
  and (storage.foldername(objects.name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(objects.name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in (
        'owner', 'admin', 'administrator', 'administrateur',
        'manager', 'responsable', 'gerant', 'gérant', 'shop_manager'
      )
  )
);

commit;
