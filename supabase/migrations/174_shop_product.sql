-- 174: Felexia Shop as its own product, and an ERP add-on flag.
-- Not applied. No new grants. Existing organization RLS still covers the columns.

alter table public.organizations
  add column if not exists product text not null default 'erp';

alter table public.organizations
  drop constraint if exists organizations_product_check;

alter table public.organizations
  add constraint organizations_product_check check (product in ('erp', 'shop'));

alter table public.organizations
  add column if not exists shop_addon boolean not null default false;

comment on column public.organizations.product is
  'erp keeps Felexia Essentiel or Pro. shop is a Felexia Shop company with no ERP menu.';

comment on column public.organizations.shop_addon is
  'When true, Boutique can appear in the ERP menu without using the standalone /shop shell.';
