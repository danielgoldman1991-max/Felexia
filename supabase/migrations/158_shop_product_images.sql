-- 158: product photos for the Felexia Shop till.
-- Additive. Not applied to production.
-- Public read so the till and the mobile app can show the tile.
-- Writes stay inside the company folder organizations/{organization_id}/.

begin;

alter table public.products add column if not exists shop_image_path text;
alter table public.products add column if not exists shop_image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-product-images',
  'shop-product-images',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists shop_product_images_public_read on storage.objects;
create policy shop_product_images_public_read
on storage.objects
for select
using (bucket_id = 'shop-product-images');

drop policy if exists shop_product_images_member_insert on storage.objects;
create policy shop_product_images_member_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'shop-product-images'
  and (storage.foldername(name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in ('owner', 'admin', 'administrator', 'administrateur')
  )
);

drop policy if exists shop_product_images_member_update on storage.objects;
create policy shop_product_images_member_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'shop-product-images'
  and (storage.foldername(name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in ('owner', 'admin', 'administrator', 'administrateur')
  )
)
with check (
  bucket_id = 'shop-product-images'
  and (storage.foldername(name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in ('owner', 'admin', 'administrator', 'administrateur')
  )
);

drop policy if exists shop_product_images_member_delete on storage.objects;
create policy shop_product_images_member_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'shop-product-images'
  and (storage.foldername(name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    join public.roles as r on r.id = om.role_id
    where om.organization_id::text = (storage.foldername(name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
      and lower(r.name) in ('owner', 'admin', 'administrator', 'administrateur')
  )
);

notify pgrst, 'reload schema';
commit;
