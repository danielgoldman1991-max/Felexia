// Migration 170 is applied in production. Do not rewrite that file.
// Later preset fixes belong in a new migration.
import { writeFileSync } from "node:fs";
import { shopPresetCatalog } from "../packages/shop-core/src/presets";

const catalog = JSON.stringify(shopPresetCatalog());
if (catalog.includes("$preset$")) throw new Error("Catalog cannot contain the SQL dollar quote.");

const sql = `-- 170: business-type presets for Felexia Shop.
-- Additive. Apply manually in the Supabase SQL editor. Do not wrap in begin/commit.
-- The app does not run this file. Switching type updates preset_profile only.
-- Products, categories and tables that already exist are left untouched.

alter table public.shop_settings
  add column if not exists preset_profile jsonb;

alter table public.shop_settings
  drop constraint if exists shop_settings_preset_profile_check;

alter table public.shop_settings
  add constraint shop_settings_preset_profile_check
  check (preset_profile is null or jsonb_typeof(preset_profile) = 'object');

alter table public.shop_settings
  drop constraint if exists shop_settings_business_type_check;

alter table public.shop_settings
  add constraint shop_settings_business_type_check
  check (business_type is null or business_type in (
    'grocery', 'superette', 'cafe', 'restaurant', 'bar', 'snack', 'hotel',
    'bakery', 'clothing', 'cosmetics', 'hardware', 'phone', 'parapharmacy', 'other'
  ));

alter table public.products
  add column if not exists shop_variant text,
  add column if not exists shop_serial text,
  add column if not exists shop_lot text;

create or replace function public.shop_apply_preset(p_org uuid, p_preset text, p_with_samples boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, app_private
as $fn$
declare
  v_catalog jsonb := $preset$${catalog}$preset$::jsonb;
  v_key text := lower(btrim(coalesce(p_preset, '')));
  v_preset jsonb;
  v_category jsonb;
  v_sample jsonb;
  v_table jsonb;
  v_name text;
  v_zone text;
  v_unit text;
  v_vat text;
  v_rate numeric;
  v_ht numeric;
  v_ttc numeric;
  v_unit_id uuid;
  v_tax_id uuid;
  v_category_id uuid;
  v_added_categories integer := 0;
  v_added_samples integer := 0;
  v_added_tables integer := 0;
  v_profile jsonb;
begin
  if auth.uid() is null or p_org is null or not app_private.is_org_member(p_org) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if not app_private.shop_can_manage_tables(p_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(p_org);
  if app_private.is_operator_org_member(p_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;

  if v_key = 'snack' then
    v_key := 'restaurant';
  end if;
  v_preset := v_catalog -> v_key;
  if v_preset is null then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;
  if (v_preset->>'width')::integer not in (58, 80) then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;

  v_profile := jsonb_build_object(
    'id', v_key,
    'modules', v_preset->'modules',
    'payments', v_preset->'payments',
    'ticketWidth', (v_preset->>'width')::integer,
    'tips', coalesce((v_preset->>'tips')::boolean, false),
    'defaultUnit', v_preset->>'unit',
    'defaultVat', v_preset->>'vat',
    'categories', (
      select coalesce(jsonb_agg(jsonb_build_object('name', category.item->>'name', 'icon', category.item->>'icon')), '[]'::jsonb)
      from jsonb_array_elements(v_preset->'categories') as category(item)
    ),
    'fields', jsonb_build_object(
      'barcode', v_preset->'modules' ? 'barcode',
      'weight', v_preset->'modules' ? 'weight',
      'pack', v_preset->'modules' ? 'packs',
      'variant', v_preset->'modules' ? 'variants',
      'serial', v_preset->'modules' ? 'serial',
      'expiry', v_preset->'modules' ? 'expiry',
      'wholesale', v_preset->'modules' ? 'packs'
    )
  );

  insert into public.shop_settings (organization_id, business_type, ticket_width_mm, preset_profile, updated_at)
  values (p_org, v_key, (v_preset->>'width')::integer, v_profile, now())
  on conflict (organization_id) do update
    set business_type = excluded.business_type,
        ticket_width_mm = excluded.ticket_width_mm,
        preset_profile = excluded.preset_profile,
        updated_at = now();

  for v_category in select category.item from jsonb_array_elements(v_preset->'categories') as category(item)
  loop
    v_name := btrim(coalesce(v_category->>'name', ''));
    if v_name = '' then continue; end if;
    if exists (
      select 1 from public.product_categories
      where organization_id = p_org and lower(btrim(name)) = lower(v_name)
    ) then
      continue;
    end if;
    begin
      insert into public.product_categories (organization_id, name, status, type)
      values (p_org, v_name, 'active', 'product');
      v_added_categories := v_added_categories + 1;
    exception when unique_violation then
      null;
    end;
  end loop;

  for v_table in select place.item from jsonb_array_elements(coalesce(v_preset->'tables', '[]'::jsonb)) as place(item)
  loop
    v_zone := v_table->>'zone';
    v_name := btrim(coalesce(v_table->>'name', ''));
    if v_zone not in ('salle', 'terrasse', 'lounge') or v_name = '' then continue; end if;
    if exists (
      select 1 from public.shop_tables
      where organization_id = p_org and zone = v_zone and lower(btrim(name)) = lower(v_name)
    ) then
      continue;
    end if;
    begin
      insert into public.shop_tables (organization_id, zone, name, status)
      values (p_org, v_zone, v_name, 'free');
      v_added_tables := v_added_tables + 1;
    exception when unique_violation then
      null;
    end;
  end loop;

  if coalesce(p_with_samples, false) then
    for v_sample in select sample.item from jsonb_array_elements(v_preset->'samples') as sample(item)
    loop
      v_name := btrim(coalesce(v_sample->>'name', ''));
      if v_name = '' then continue; end if;
      if exists (
        select 1 from public.products
        where organization_id = p_org and archived_at is null and lower(btrim(name)) = lower(v_name)
      ) then
        continue;
      end if;
      v_unit := coalesce(nullif(v_sample->>'unit', ''), 'pièce');
      v_vat := coalesce(v_sample->>'vat', 'VAT_20');
      if v_vat not in ('VAT_0', 'VAT_7', 'VAT_10', 'VAT_14', 'VAT_20', 'VAT_EXEMPT') then
        v_vat := 'VAT_20';
      end if;
      v_rate := case v_vat when 'VAT_7' then 7 when 'VAT_10' then 10 when 'VAT_14' then 14 when 'VAT_20' then 20 else 0 end;
      v_ttc := round(greatest(coalesce((v_sample->>'price')::numeric, 0), 0), 2);
      v_ht := round(v_ttc * 100 / (100 + v_rate), 2);
      v_unit_id := null;
      select unit.id into v_unit_id
      from public.units as unit
      where unit.organization_id = p_org and lower(unit.symbol) = lower(v_unit)
      order by unit.created_at
      limit 1;
      if v_unit_id is null and v_unit in ('pièce', 'kg', 'g', 'L') then
        begin
          insert into public.units (organization_id, name, symbol, status)
          values (p_org, v_unit, v_unit, 'active');
        exception when unique_violation then
          null;
        end;
        select unit.id into v_unit_id
        from public.units as unit
        where unit.organization_id = p_org and lower(unit.symbol) = lower(v_unit)
        limit 1;
      end if;
      v_tax_id := null;
      select rate.id into v_tax_id
      from public.tax_rates as rate
      where rate.code = v_vat
        and rate.archived_at is null
        and (rate.organization_id = p_org or rate.organization_id is null)
      order by (rate.organization_id is not distinct from p_org) desc
      limit 1;
      v_category_id := null;
      select category.id into v_category_id
      from public.product_categories as category
      where category.organization_id = p_org
        and lower(btrim(category.name)) = lower(btrim(coalesce(v_sample->>'category', '')))
      limit 1;
      begin
        insert into public.products (
          organization_id, type, name, description, category_id, unit_id,
          purchase_price, sale_price, sale_price_ht, sale_price_ttc, purchase_price_ht,
          tax_rate_id, track_stock, is_sellable, status, sold_by_weight,
          shop_image_url, shop_variant
        ) values (
          p_org, 'product', v_name, 'Prix indicatif, à modifier.', v_category_id, v_unit_id,
          0, v_ht, v_ht, v_ttc, 0,
          v_tax_id, false, true, 'active', coalesce((v_sample->>'weight')::boolean, false),
          nullif(v_sample->>'image', ''), nullif(btrim(coalesce(v_sample->>'variant', '')), '')
        );
        v_added_samples := v_added_samples + 1;
      exception when unique_violation then
        null;
      end;
    end loop;
  end if;

  return jsonb_build_object(
    'preset', v_key,
    'categoriesAdded', v_added_categories,
    'samplesAdded', v_added_samples,
    'tablesAdded', v_added_tables
  );
end
$fn$;

revoke all on function public.shop_apply_preset(uuid, text, boolean) from public, anon;
grant execute on function public.shop_apply_preset(uuid, text, boolean) to authenticated;

notify pgrst, 'reload schema';
`;

writeFileSync(new URL("../supabase/migrations/170_shop_presets.sql", import.meta.url), sql);
console.log(`wrote 170_shop_presets.sql (${sql.length} bytes)`);
