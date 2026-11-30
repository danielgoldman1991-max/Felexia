-- 159: list shop product photos only for the company that owns them.
-- The bucket stays public, so a known public URL still loads.
-- SELECT through the Storage API is limited to active members of organizations/{company}/.
-- Not applied to production.

begin;

drop policy if exists shop_product_images_public_read on storage.objects;

drop policy if exists shop_product_images_member_read on storage.objects;
create policy shop_product_images_member_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'shop-product-images'
  and (storage.foldername(name))[1] = 'organizations'
  and exists (
    select 1
    from public.organization_members as om
    where om.organization_id::text = (storage.foldername(name))[2]
      and om.user_id = auth.uid()
      and om.status = 'active'
  )
);

commit;
