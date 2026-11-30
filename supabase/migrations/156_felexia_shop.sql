-- Felexia Shop: caisse, tickets, stock movements and customer credit.
-- Additive. Existing invoices, products and stock rows are not rewritten.
-- Pricing must stay aligned with packages/shop-core/src/pricing.ts.
-- Fiscal rates are stored per company and are not a tax opinion.

begin;

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  sku text,
  barcode text,
  sale_price_ht numeric(14,2),
  attributes jsonb not null default '{}'::jsonb,
  stock_quantity numeric(14,3) not null default 0 check (stock_quantity >= 0),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create unique index if not exists product_variants_barcode_unique
  on public.product_variants (organization_id, barcode)
  where barcode is not null and archived_at is null;
create index if not exists product_variants_product_idx on public.product_variants (product_id);

create table if not exists public.shop_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  ticket_width_mm integer not null default 80 check (ticket_width_mm in (58, 80)),
  prices_include_tax boolean not null default true,
  enabled_rates jsonb not null default '[{"name":"20 %","rate":20},{"name":"10 %","rate":10},{"name":"Exonéré","rate":0}]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_registers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null default 'Caisse',
  code text not null default 'CAISSE',
  is_default boolean not null default true,
  archived_at timestamptz,
  unique (organization_id, code)
);

create table if not exists public.shop_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  register_id uuid not null references public.shop_registers(id),
  opened_by uuid references public.profiles(id),
  closed_by uuid references public.profiles(id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_float numeric(14,2) not null default 0 check (opening_float >= 0),
  expected_cash numeric(14,2),
  counted_cash numeric(14,2),
  difference numeric(14,2),
  notes text,
  status text not null default 'open' check (status in ('open', 'closed'))
);
create index if not exists shop_sessions_open_idx on public.shop_sessions (register_id) where status = 'open';

create table if not exists public.shop_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  register_id uuid references public.shop_registers(id),
  session_id uuid references public.shop_sessions(id),
  client_key text not null,
  number text,
  invoice_number text,
  kind text not null check (kind in ('sale', 'return', 'exchange', 'quote')),
  status text not null check (status in ('held', 'quoted', 'paid', 'void', 'converted')),
  third_party_id uuid references public.third_parties(id),
  currency text not null default 'MAD',
  prices_include_tax boolean not null default true,
  ticket_width_mm integer not null default 80 check (ticket_width_mm in (58, 80)),
  discount_rate numeric(5,2) not null default 0 check (discount_rate >= 0 and discount_rate <= 100),
  discount_total numeric(14,2) not null default 0,
  subtotal_ht numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  change_amount numeric(14,2) not null default 0 check (change_amount >= 0),
  notes text,
  parent_ticket_id uuid references public.shop_tickets(id),
  quote_ticket_id uuid references public.shop_tickets(id),
  seller_name text,
  seller_ice text,
  seller_if text,
  seller_rc text,
  seller_tp text,
  seller_address text,
  customer_name text,
  customer_ice text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  finalized_at timestamptz,
  unique (organization_id, client_key)
);
create unique index if not exists shop_tickets_number_unique
  on public.shop_tickets (organization_id, number) where number is not null;
create unique index if not exists shop_tickets_invoice_unique
  on public.shop_tickets (organization_id, invoice_number) where invoice_number is not null;
create index if not exists shop_tickets_org_date_idx on public.shop_tickets (organization_id, created_at desc);

create table if not exists public.shop_ticket_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ticket_id uuid not null references public.shop_tickets(id) on delete cascade,
  line_order integer not null,
  product_id uuid references public.products(id),
  variant_id uuid references public.product_variants(id),
  description text not null,
  sku text,
  barcode text,
  unit_name text,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  discount_rate numeric(5,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  direction text not null check (direction in ('out', 'in')),
  subtotal_ht numeric(14,2) not null default 0,
  discount_amount numeric(14,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  track_stock boolean not null default false
);
create index if not exists shop_ticket_lines_ticket_idx on public.shop_ticket_lines (ticket_id, line_order);

create table if not exists public.shop_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ticket_id uuid not null references public.shop_tickets(id) on delete cascade,
  method text not null check (method in ('cash', 'card', 'transfer', 'cheque', 'credit')),
  amount numeric(14,2) not null check (amount > 0),
  reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_credit_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  third_party_id uuid not null references public.third_parties(id),
  ticket_id uuid references public.shop_tickets(id),
  session_id uuid references public.shop_sessions(id),
  direction text not null check (direction in ('debit', 'credit')),
  amount numeric(14,2) not null check (amount > 0),
  method text,
  note text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists shop_credit_customer_idx on public.shop_credit_entries (organization_id, third_party_id, created_at);

create table if not exists public.shop_number_series (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  series text not null check (series in ('ticket', 'invoice', 'quote', 'credit')),
  period_start date not null,
  next_number bigint not null default 1 check (next_number > 0),
  primary key (organization_id, series, period_start)
);

create table if not exists public.shop_number_issues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  series text not null,
  prefix text not null,
  issued_number bigint not null check (issued_number > 0),
  document_number text not null,
  ticket_id uuid not null references public.shop_tickets(id),
  created_at timestamptz not null default now(),
  unique (organization_id, document_number)
);

alter table public.product_variants enable row level security;
alter table public.shop_settings enable row level security;
alter table public.shop_registers enable row level security;
alter table public.shop_sessions enable row level security;
alter table public.shop_tickets enable row level security;
alter table public.shop_ticket_lines enable row level security;
alter table public.shop_payments enable row level security;
alter table public.shop_credit_entries enable row level security;
alter table public.shop_number_series enable row level security;
alter table public.shop_number_issues enable row level security;

do $$
declare target text;
begin
  foreach target in array array[
    'product_variants','shop_settings','shop_registers','shop_sessions','shop_tickets',
    'shop_ticket_lines','shop_payments','shop_credit_entries','shop_number_series','shop_number_issues'
  ]
  loop
    execute format('revoke all on public.%I from public, anon, authenticated', target);
    execute format('grant select on public.%I to authenticated', target);
    execute format('drop policy if exists %I on public.%I', target || '_shop_read', target);
    execute format(
      'create policy %I on public.%I for select to authenticated using (app_private.is_org_member(organization_id))',
      target || '_shop_read', target
    );
  end loop;
end $$;

create or replace function app_private.guard_pro_erp_write()
returns trigger language plpgsql security definer set search_path = public, app_private as $$
declare
  org uuid := case when TG_OP = 'DELETE' then old.organization_id else new.organization_id end;
  shop_stock boolean := current_setting('felexia.shop_stock', true) = 'on'
    and TG_TABLE_NAME in ('stock_moves', 'stock_levels', 'warehouses');
  automatic_stock boolean := shop_stock or (
    TG_TABLE_NAME in ('stock_moves', 'stock_levels', 'warehouses') and pg_trigger_depth() > 1
  );
begin
  -- A Felexia Shop sale is an admitted stock operation for the active subscription.
  -- Direct stock edits still require PRO. The GUC is transaction-local and set only by shop RPCs.
  perform app_private.assert_pro_write_access(org, not automatic_stock);
  if auth.uid() is not null then
    if not automatic_stock and (app_private.is_read_only_org_member(org) or app_private.is_operator_org_member(org)) then
      raise exception 'PRO_WRITE_ROLE_REQUIRED' using errcode = '42501';
    end if;
    if TG_TABLE_NAME like 'hr\_%' escape '\' and not public.hr_can_manage(org) then
      raise exception 'HR_MANAGEMENT_REQUIRED' using errcode = '42501';
    end if;
  end if;
  if TG_OP = 'UPDATE' and old.organization_id is distinct from new.organization_id then
    raise exception 'ORGANIZATION_IMMUTABLE' using errcode = '42501';
  end if;
  if TG_OP = 'UPDATE' and (to_jsonb(old)->>'id') is distinct from (to_jsonb(new)->>'id') then
    raise exception 'IMMUTABLE_RECORD_KEY' using errcode = '42501';
  end if;
  if TG_OP = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function app_private.guard_pro_erp_write() from public, anon, authenticated, service_role;

create or replace function app_private.shop_round_div(p_numerator numeric, p_denominator numeric)
returns bigint language sql immutable as $$
  select case when p_denominator = 0 then 0::bigint else round(p_numerator / p_denominator)::bigint end;
$$;
revoke all on function app_private.shop_round_div(numeric, numeric) from public, anon, authenticated;

create or replace function app_private.shop_actor(p_organization_id uuid)
returns uuid language plpgsql stable security definer set search_path = public, app_private as $$
begin
  if auth.uid() is null or not app_private.is_org_member(p_organization_id) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if app_private.is_read_only_org_member(p_organization_id) then
    raise exception 'SHOP_READ_ONLY' using errcode = '42501';
  end if;
  perform app_private.assert_essential_write_access(p_organization_id);
  return auth.uid();
end $$;
revoke all on function app_private.shop_actor(uuid) from public, anon, authenticated;

create or replace function app_private.shop_org()
returns uuid language sql stable security definer set search_path = public, app_private as $$
  select organization_id from public.organization_members
  where user_id = auth.uid() and status = 'active'
  order by created_at limit 1;
$$;
revoke all on function app_private.shop_org() from public, anon, authenticated;

create or replace function app_private.shop_assign_number(p_organization_id uuid, p_series text, p_ticket_id uuid)
returns text language plpgsql volatile security definer set search_path = public, app_private as $$
declare
  v_period date := date_trunc('month', current_date)::date;
  v_base text := case p_series when 'ticket' then 'CS-' when 'invoice' then 'FS-' when 'quote' then 'DS-' else 'AS-' end;
  v_prefix text := v_base || to_char(current_date, 'YYMM') || '-';
  v_next bigint;
  v_used bigint;
  v_document_number text;
begin
  if p_series not in ('ticket', 'invoice', 'quote', 'credit') then
    raise exception 'SHOP_SERIES' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text || '|felexia-shop|' || p_series || '|' || v_prefix, 0));
  insert into public.shop_number_series as s (organization_id, series, period_start, next_number)
  values (p_organization_id, p_series, v_period, 1)
  on conflict do nothing;
  select s.next_number into v_next from public.shop_number_series as s
  where s.organization_id = p_organization_id and s.series = p_series and s.period_start = v_period
  for update;
  select coalesce(max(i.issued_number), 0) into v_used from public.shop_number_issues as i
  where i.organization_id = p_organization_id and i.series = p_series and i.prefix = v_prefix;
  if v_next <= v_used then v_next := v_used + 1; end if;
  update public.shop_number_series as s set next_number = v_next + 1
  where s.organization_id = p_organization_id and s.series = p_series and s.period_start = v_period;
  v_document_number := v_prefix || lpad(v_next::text, greatest(5, length(v_next::text)), '0');
  insert into public.shop_number_issues (organization_id, series, prefix, issued_number, document_number, ticket_id)
  values (p_organization_id, p_series, v_prefix, v_next, v_document_number, p_ticket_id);
  return v_document_number;
end $$;
revoke all on function app_private.shop_assign_number(uuid, text, uuid) from public, anon, authenticated;

create or replace function app_private.shop_guard_ticket()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'SHOP_DOCUMENT_IMMUTABLE' using errcode = '23514';
  end if;
  if old.status in ('paid', 'void', 'converted')
    or (old.status = 'quoted' and (
      new.status is distinct from 'converted'
      or new.number is distinct from old.number
      or new.invoice_number is distinct from old.invoice_number
      or new.total_ttc is distinct from old.total_ttc
      or new.organization_id is distinct from old.organization_id
    ))
  then
    raise exception 'SHOP_DOCUMENT_IMMUTABLE' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists shop_tickets_immutable on public.shop_tickets;
create trigger shop_tickets_immutable before update or delete on public.shop_tickets
for each row execute function app_private.shop_guard_ticket();

create or replace function app_private.shop_guard_child()
returns trigger language plpgsql as $$
declare v_parent text;
begin
  select t.status into v_parent from public.shop_tickets as t
  where t.id = coalesce(new.ticket_id, old.ticket_id)
    and t.organization_id = coalesce(new.organization_id, old.organization_id);
  if v_parent is distinct from 'held' then
    raise exception 'SHOP_DOCUMENT_IMMUTABLE' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

drop trigger if exists shop_lines_immutable on public.shop_ticket_lines;
create trigger shop_lines_immutable before insert or update or delete on public.shop_ticket_lines
for each row execute function app_private.shop_guard_child();
drop trigger if exists shop_payments_immutable on public.shop_payments;
create trigger shop_payments_immutable before insert or update or delete on public.shop_payments
for each row execute function app_private.shop_guard_child();

create or replace function app_private.shop_apply_stock(
  p_organization_id uuid, p_product_id uuid, p_variant_id uuid, p_quantity_milli integer, p_direction text, p_note text, p_operation uuid, p_index integer
) returns void language plpgsql security definer set search_path = public, app_private as $$
declare
  v_qty numeric(14,3) := round(p_quantity_milli::numeric / 1000, 3);
  v_warehouse uuid;
  v_available numeric(14,3);
  v_tracked boolean;
begin
  if p_product_id is null or p_quantity_milli <= 0 or p_direction not in ('in', 'out') then return; end if;
  select (p.track_stock and p.type = 'product') into v_tracked from public.products as p
  where p.id = p_product_id and p.organization_id = p_organization_id and p.archived_at is null;
  if not coalesce(v_tracked, false) then return; end if;
  if p_variant_id is not null then
    select v.stock_quantity into v_available from public.product_variants as v
    where v.id = p_variant_id and v.product_id = p_product_id and v.organization_id = p_organization_id
    for update;
    if not found then raise exception 'SHOP_VARIANT' using errcode = '23514'; end if;
    if p_direction = 'out' and v_available + 0.0005 < v_qty then
      raise exception 'SHOP_STOCK_SHORT' using errcode = '23514';
    end if;
    update public.product_variants as v
    set stock_quantity = v.stock_quantity + case when p_direction = 'out' then -v_qty else v_qty end, updated_at = now()
    where v.id = p_variant_id and v.organization_id = p_organization_id and v.product_id = p_product_id;
  end if;
  perform set_config('felexia.shop_stock', 'on', true);
  v_warehouse := public.get_default_warehouse_id(p_organization_id);
  if not exists (
    select 1 from public.stock_levels as l
    where l.organization_id = p_organization_id and l.product_id = p_product_id
  ) then
    insert into public.stock_levels (organization_id, warehouse_id, product_id, quantity)
    select p.organization_id, v_warehouse, p.id, p.current_stock
    from public.products as p
    where p.id = p_product_id and p.organization_id = p_organization_id;
  end if;
  insert into public.stock_moves (
    organization_id, warehouse_id, product_id, move_type, direction, quantity, notes,
    movement_date, created_by, stock_operation_key, stock_operation_index
  ) values (
    p_organization_id, v_warehouse, p_product_id,
    case when p_direction = 'out' then 'manual_stock_out' else 'manual_stock_in' end,
    p_direction, v_qty, p_note, now(), auth.uid(), p_operation, p_index
  );
exception when others then
  if sqlerrm ilike '%Stock insuffisant%' or sqlerrm = 'SHOP_STOCK_SHORT' then
    raise exception 'SHOP_STOCK_SHORT' using errcode = '23514';
  end if;
  raise;
end $$;
revoke all on function app_private.shop_apply_stock(uuid, uuid, uuid, integer, text, text, uuid, integer) from public, anon, authenticated;


create or replace function public.shop_save_ticket(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, app_private as $$
declare
  v_org uuid := app_private.shop_org();
  v_actor uuid;
  v_existing public.shop_tickets%rowtype;
  v_ticket_id uuid;
  v_register_id uuid;
  v_session_id uuid;
  v_customer_id uuid;
  v_element jsonb;
  v_row record;
  v_clean jsonb := '[]'::jsonb;
  v_bases bigint[] := array[]::bigint[];
  v_shares bigint[] := array[]::bigint[];
  v_after_line bigint;
  v_gross bigint;
  v_line_discount bigint;
  v_base_sum bigint := 0;
  v_requested bigint;
  v_remaining bigint;
  v_share bigint;
  v_index integer;
  v_count integer;
  v_prices_include boolean := coalesce((p_payload->>'pricesIncludeTax')::boolean, true);
  v_ticket_rate numeric := least(100, greatest(0, round(coalesce((p_payload->>'ticketDiscountRate')::numeric, 0), 2)));
  v_ticket_bp bigint;
  v_discount numeric;
  v_tax_rate numeric;
  v_tax_bp bigint;
  v_net bigint;
  v_tax bigint;
  v_line_total bigint;
  v_base bigint;
  v_sign integer;
  v_subtotal bigint := 0;
  v_discount_sum bigint := 0;
  v_tax_sum bigint := 0;
  v_grand bigint := 0;
  v_target bigint;
  v_paid bigint := 0;
  v_non_cash bigint := 0;
  v_cash bigint := 0;
  v_credit bigint := 0;
  v_change bigint := 0;
  v_payment jsonb;
  v_balance numeric(14,2) := 0;
  v_limit numeric(14,2) := 0;
  v_number text;
  v_invoice text;
  v_seller_name text;
  v_seller_ice text;
  v_seller_if text;
  v_seller_rc text;
  v_seller_tp text;
  v_seller_address text;
  v_buyer_name text;
  v_buyer_ice text;
  v_status text := coalesce(p_payload->>'status', 'paid');
  v_kind text := coalesce(p_payload->>'kind', 'sale');
  v_client_key text := nullif(trim(coalesce(p_payload->>'clientKey', '')), '');
  v_width integer := coalesce((p_payload->>'ticketWidthMm')::integer, 80);
  v_pay_method text;
  v_pay_amount bigint;
begin
  if v_org is null then raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501'; end if;
  v_actor := app_private.shop_actor(v_org);
  if v_client_key is null or v_status not in ('held', 'quoted', 'paid') or v_kind not in ('sale', 'return', 'exchange', 'quote') then
    raise exception 'SHOP_PAYLOAD' using errcode = '22023';
  end if;
  if v_width not in (58, 80) then v_width := 80; end if;
  if nullif(p_payload->>'organizationId', '') is not null and (p_payload->>'organizationId')::uuid is distinct from v_org then
    raise exception 'SHOP_ORGANIZATION' using errcode = '42501';
  end if;

  select t.* into v_existing from public.shop_tickets as t
  where t.organization_id = v_org and t.client_key = v_client_key
  for update;
  if found and v_existing.status in ('paid', 'quoted', 'void', 'converted') then
    return jsonb_build_object(
      'ticketId', v_existing.id, 'number', v_existing.number, 'invoiceNumber', v_existing.invoice_number,
      'changeCentimes', round(v_existing.change_amount * 100)::bigint,
      'totalCentimes', round(v_existing.total_ttc * 100)::bigint, 'replayed', true
    );
  end if;

  select r.id into v_register_id from public.shop_registers as r
  where r.organization_id = v_org and r.archived_at is null
  order by r.is_default desc, r.name limit 1;
  if v_register_id is null then
    insert into public.shop_registers (organization_id, name, code, is_default)
    values (v_org, 'Caisse', 'CAISSE', true) returning id into v_register_id;
  end if;

  if nullif(p_payload->>'customerId', '') is not null then
    v_customer_id := (p_payload->>'customerId')::uuid;
    select tp.name, tp.ice into v_buyer_name, v_buyer_ice from public.third_parties as tp
    where tp.id = v_customer_id and tp.organization_id = v_org and tp.archived_at is null and tp.type in ('customer', 'both');
    if not found then raise exception 'SHOP_CUSTOMER' using errcode = '23514'; end if;
  end if;

  v_ticket_bp := round(v_ticket_rate * 100)::bigint;
  for v_row in select value as line from jsonb_array_elements(coalesce(p_payload->'lines', '[]'::jsonb))
  loop
    v_element := v_row.line;
    if coalesce((v_element->>'quantityMilli')::numeric, 0) <= 0 or length(trim(coalesce(v_element->>'description', ''))) = 0 then
      continue;
    end if;
    v_discount := least(100, greatest(0, round(coalesce((v_element->>'discountRate')::numeric, 0), 2)));
    v_gross := app_private.shop_round_div(round((v_element->>'quantityMilli')::numeric) * greatest(round(coalesce((v_element->>'unitPriceCentimes')::numeric, 0)), 0), 1000);
    v_line_discount := app_private.shop_round_div(v_gross * round(v_discount * 100)::bigint, 10000);
    v_after_line := greatest(0, v_gross - v_line_discount);
    v_clean := v_clean || jsonb_build_array(v_element || jsonb_build_object('discountRate', v_discount));
    v_bases := v_bases || v_after_line;
    v_base_sum := v_base_sum + v_after_line;
  end loop;
  v_count := coalesce(array_length(v_bases, 1), 0);
  if v_count = 0 then raise exception 'SHOP_EMPTY' using errcode = '22023'; end if;
  v_requested := least(greatest(coalesce((p_payload->>'ticketDiscountCentimes')::bigint, 0), 0), v_base_sum);
  v_remaining := v_requested;
  for v_index in 1..v_count loop
    if v_index = v_count then v_share := v_remaining;
    else
      v_share := case when v_base_sum = 0 then 0 else app_private.shop_round_div(v_requested * v_bases[v_index], v_base_sum) end;
      v_remaining := v_remaining - v_share;
    end if;
    v_shares := v_shares || v_share;
  end loop;

  if v_existing.id is null then
    insert into public.shop_tickets (
      organization_id, register_id, client_key, kind, status, third_party_id, prices_include_tax,
      ticket_width_mm, discount_rate, created_by
    ) values (
      v_org, v_register_id, v_client_key, v_kind, 'held', v_customer_id, v_prices_include, v_width, v_ticket_rate, v_actor
    ) returning id into v_ticket_id;
  else
    v_ticket_id := v_existing.id;
    delete from public.shop_payments as p
    where p.ticket_id = v_ticket_id and p.organization_id = v_org;
    delete from public.shop_ticket_lines as l
    where l.ticket_id = v_ticket_id and l.organization_id = v_org;
    update public.shop_tickets as t
    set kind = v_kind, third_party_id = v_customer_id, prices_include_tax = v_prices_include,
      ticket_width_mm = v_width, discount_rate = v_ticket_rate
    where t.id = v_ticket_id and t.organization_id = v_org;
  end if;

  for v_index in 1..v_count loop
    v_element := v_clean -> (v_index - 1);
    v_discount := (v_element->>'discountRate')::numeric;
    v_tax_rate := least(100, greatest(0, round(coalesce((v_element->>'taxRate')::numeric, 0), 2)));
    v_tax_bp := round(v_tax_rate * 100)::bigint;
    v_gross := app_private.shop_round_div(round((v_element->>'quantityMilli')::numeric) * greatest(round(coalesce((v_element->>'unitPriceCentimes')::numeric, 0)), 0), 1000);
    v_line_discount := app_private.shop_round_div(v_gross * round(v_discount * 100)::bigint, 10000);
    v_after_line := greatest(0, v_gross - v_line_discount);
    v_share := v_shares[v_index];
    v_net := greatest(0, v_after_line - (app_private.shop_round_div(v_after_line * v_ticket_bp, 10000) + v_share));
    if v_prices_include then
      v_tax := v_net - app_private.shop_round_div(v_net * 10000, 10000 + v_tax_bp);
      v_line_total := v_net;
      v_base := v_net - v_tax;
    else
      v_tax := app_private.shop_round_div(v_net * v_tax_bp, 10000);
      v_line_total := v_net + v_tax;
      v_base := v_net;
    end if;
    v_sign := case when coalesce(v_element->>'direction', 'out') = 'in' then -1 else 1 end;
    v_subtotal := v_subtotal + v_sign * v_base;
    v_discount_sum := v_discount_sum + v_sign * (v_line_discount + app_private.shop_round_div(v_after_line * v_ticket_bp, 10000) + v_share);
    v_tax_sum := v_tax_sum + v_sign * v_tax;
    v_grand := v_grand + v_sign * v_line_total;
    insert into public.shop_ticket_lines (
      organization_id, ticket_id, line_order, product_id, variant_id, description, sku, barcode, unit_name,
      quantity, unit_price, discount_rate, tax_rate, direction, subtotal_ht, discount_amount, tax_amount, total_ttc, track_stock
    ) values (
      v_org, v_ticket_id, v_index, nullif(v_element->>'productId', '')::uuid, nullif(v_element->>'variantId', '')::uuid,
      v_element->>'description', nullif(v_element->>'sku', ''), nullif(v_element->>'barcode', ''), nullif(v_element->>'unit', ''),
      round((v_element->>'quantityMilli')::numeric / 1000, 3), round((v_element->>'unitPriceCentimes')::numeric / 100, 2),
      v_discount, v_tax_rate, case when v_sign < 0 then 'in' else 'out' end,
      round(v_base::numeric / 100, 2),
      round((v_line_discount + app_private.shop_round_div(v_after_line * v_ticket_bp, 10000) + v_share)::numeric / 100, 2),
      round(v_tax::numeric / 100, 2), round(v_line_total::numeric / 100, 2), coalesce((v_element->>'trackStock')::boolean, false)
    );
  end loop;

  if v_status = 'paid' and v_grand <> 0 then
    for v_row in select value as line from jsonb_array_elements(coalesce(p_payload->'payments', '[]'::jsonb))
    loop
      v_payment := v_row.line;
      v_pay_method := v_payment->>'method';
      v_pay_amount := coalesce((v_payment->>'amountCentimes')::bigint, 0);
      if v_pay_amount <= 0 then continue; end if;
      if v_pay_method not in ('cash', 'card', 'transfer', 'cheque', 'credit') then
        raise exception 'SHOP_PAYMENT' using errcode = '22023';
      end if;
      if v_pay_method = 'credit' then v_credit := v_credit + v_pay_amount; end if;
      if v_pay_method = 'cash' then v_cash := v_cash + v_pay_amount; else v_non_cash := v_non_cash + v_pay_amount; end if;
      v_paid := v_paid + v_pay_amount;
    end loop;
    v_target := abs(v_grand);
    if v_credit > 0 and v_customer_id is null then raise exception 'SHOP_CREDIT_CUSTOMER' using errcode = '23514'; end if;
    if v_non_cash > v_target or (v_grand < 0 and v_paid <> v_target) then raise exception 'SHOP_PAYMENT_OVER' using errcode = '23514'; end if;
    if v_paid < v_target then raise exception 'SHOP_PAYMENT_SHORT' using errcode = '23514'; end if;
    v_change := case when v_grand > 0 then v_paid - v_target else 0 end;
    if v_credit > 0 then
      select coalesce(sum(case when e.direction = 'debit' then e.amount else -e.amount end), 0) into v_balance
      from public.shop_credit_entries as e
      where e.organization_id = v_org and e.third_party_id = v_customer_id;
      select coalesce(tp.credit_limit, 0) into v_limit from public.third_parties as tp
      where tp.id = v_customer_id and tp.organization_id = v_org;
      if v_limit > 0 and v_balance + round(v_credit::numeric / 100, 2) > v_limit then
        raise exception 'SHOP_CREDIT_LIMIT' using errcode = '23514';
      end if;
    end if;
  end if;

  if v_status = 'paid' then
    select s.id into v_session_id from public.shop_sessions as s
    where s.organization_id = v_org and s.register_id = v_register_id and s.status = 'open'
    order by s.opened_at desc limit 1;
    if v_session_id is null then
      insert into public.shop_sessions (organization_id, register_id, opened_by, opening_float, status)
      values (v_org, v_register_id, v_actor, 0, 'open') returning id into v_session_id;
    end if;
    if v_grand <> 0 then
      for v_row in select value as line from jsonb_array_elements(coalesce(p_payload->'payments', '[]'::jsonb))
      loop
        v_payment := v_row.line;
        v_pay_amount := coalesce((v_payment->>'amountCentimes')::bigint, 0);
        if v_pay_amount <= 0 then continue; end if;
        insert into public.shop_payments (organization_id, ticket_id, method, amount, reference)
        values (v_org, v_ticket_id, v_payment->>'method', round(v_pay_amount::numeric / 100, 2), nullif(v_payment->>'reference', ''));
      end loop;
    end if;
    v_index := 0;
    for v_row in select value as line from jsonb_array_elements(v_clean)
    loop
      v_element := v_row.line;
      v_index := v_index + 1;
      if coalesce((v_element->>'trackStock')::boolean, false) then
        perform app_private.shop_apply_stock(
          v_org, nullif(v_element->>'productId', '')::uuid, nullif(v_element->>'variantId', '')::uuid,
          round((v_element->>'quantityMilli')::numeric)::integer,
          case when coalesce(v_element->>'direction', 'out') = 'in' then 'in' else 'out' end,
          'Felexia Shop', v_ticket_id, v_index
        );
      end if;
    end loop;
    if v_credit > 0 then
      insert into public.shop_credit_entries (
        organization_id, third_party_id, ticket_id, session_id, direction, amount, method, created_by
      ) values (
        v_org, v_customer_id, v_ticket_id, v_session_id,
        case when v_grand < 0 then 'credit' else 'debit' end,
        round(v_credit::numeric / 100, 2), 'credit', v_actor
      );
    end if;
  end if;

  select coalesce(cs.legal_name, org_row.name), cs.ice, cs.if_number, cs.rc, cs.tp,
    nullif(trim(both ' ,' from concat_ws(', ', cs.address, cs.city)), '')
  into v_seller_name, v_seller_ice, v_seller_if, v_seller_rc, v_seller_tp, v_seller_address
  from public.organizations as org_row
  left join public.company_settings as cs on cs.organization_id = org_row.id
  where org_row.id = v_org;

  if v_status = 'quoted' then
    v_number := app_private.shop_assign_number(v_org, 'quote', v_ticket_id);
  elsif v_status = 'paid' and v_grand < 0 then
    v_number := app_private.shop_assign_number(v_org, 'credit', v_ticket_id);
  elsif v_status = 'paid' then
    v_number := app_private.shop_assign_number(v_org, 'ticket', v_ticket_id);
    if coalesce((p_payload->>'issueInvoice')::boolean, false) then
      v_invoice := app_private.shop_assign_number(v_org, 'invoice', v_ticket_id);
    end if;
  end if;

  update public.shop_tickets as t set
    status = v_status,
    session_id = v_session_id,
    number = v_number,
    invoice_number = v_invoice,
    subtotal_ht = round(v_subtotal::numeric / 100, 2),
    discount_total = round(v_discount_sum::numeric / 100, 2),
    tax_total = round(v_tax_sum::numeric / 100, 2),
    total_ttc = round(v_grand::numeric / 100, 2),
    change_amount = round(v_change::numeric / 100, 2),
    notes = nullif(p_payload->>'note', ''),
    parent_ticket_id = nullif(p_payload->>'parentTicketId', '')::uuid,
    quote_ticket_id = nullif(p_payload->>'quoteTicketId', '')::uuid,
    seller_name = v_seller_name,
    seller_ice = v_seller_ice,
    seller_if = v_seller_if,
    seller_rc = v_seller_rc,
    seller_tp = v_seller_tp,
    seller_address = v_seller_address,
    customer_name = v_buyer_name,
    customer_ice = v_buyer_ice,
    finalized_at = case when v_status = 'held' then null else now() end
  where t.id = v_ticket_id and t.organization_id = v_org;

  if v_status = 'paid' and nullif(p_payload->>'quoteTicketId', '') is not null then
    update public.shop_tickets as t set status = 'converted'
    where t.id = (p_payload->>'quoteTicketId')::uuid and t.organization_id = v_org and t.status = 'quoted';
  end if;

  return jsonb_build_object(
    'ticketId', v_ticket_id, 'number', v_number, 'invoiceNumber', v_invoice,
    'changeCentimes', v_change, 'totalCentimes', v_grand, 'replayed', false
  );
end $$;
revoke all on function public.shop_save_ticket(jsonb) from public, anon;
grant execute on function public.shop_save_ticket(jsonb) to authenticated;


create or replace function public.shop_save_settings(p_width integer, p_prices_include_tax boolean, p_rates jsonb)
returns void language plpgsql security definer set search_path = public, app_private as $$
declare org uuid := app_private.shop_org(); rate jsonb; rate_row record;
begin
  if org is null or not app_private.is_org_admin(org) then raise exception 'SHOP_OWNER' using errcode = '42501'; end if;
  perform app_private.shop_actor(org);
  if p_width not in (58, 80) or jsonb_typeof(p_rates) is distinct from 'array' or jsonb_array_length(p_rates) = 0 then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;
  for rate_row in select value as line from jsonb_array_elements(p_rates) loop
    rate := rate_row.line;
    if length(trim(coalesce(rate->>'name', ''))) = 0
      or (rate->>'rate')::numeric < 0 or (rate->>'rate')::numeric > 100 then
      raise exception 'SHOP_SETTINGS' using errcode = '22023';
    end if;
  end loop;
  insert into public.shop_settings (organization_id, ticket_width_mm, prices_include_tax, enabled_rates, updated_at)
  values (org, p_width, p_prices_include_tax, p_rates, now())
  on conflict (organization_id) do update set
    ticket_width_mm = excluded.ticket_width_mm,
    prices_include_tax = excluded.prices_include_tax,
    enabled_rates = excluded.enabled_rates,
    updated_at = now();
end $$;
revoke all on function public.shop_save_settings(integer, boolean, jsonb) from public, anon;
grant execute on function public.shop_save_settings(integer, boolean, jsonb) to authenticated;

create or replace function public.shop_receive_stock(p_product_id uuid, p_variant_id uuid, p_quantity_milli integer)
returns void language plpgsql security definer set search_path = public, app_private as $$
declare org uuid := app_private.shop_org();
begin
  if org is null or not app_private.is_org_admin(org) then raise exception 'SHOP_OWNER' using errcode = '42501'; end if;
  perform app_private.shop_actor(org);
  if p_quantity_milli is null or p_quantity_milli <= 0 then raise exception 'SHOP_QUANTITY' using errcode = '22023'; end if;
  update public.products set track_stock = true, updated_at = now()
  where id = p_product_id and organization_id = org and type = 'product';
  if not found then raise exception 'SHOP_PRODUCT' using errcode = '23514'; end if;
  perform app_private.shop_apply_stock(org, p_product_id, p_variant_id, p_quantity_milli, 'in', 'Réception Felexia Shop', gen_random_uuid(), 1);
end $$;
revoke all on function public.shop_receive_stock(uuid, uuid, integer) from public, anon;
grant execute on function public.shop_receive_stock(uuid, uuid, integer) to authenticated;

create or replace function public.shop_save_variant(p_product_id uuid, p_name text, p_sku text, p_barcode text, p_price numeric, p_opening_milli integer)
returns uuid language plpgsql security definer set search_path = public, app_private as $$
declare org uuid := app_private.shop_org(); variant uuid;
begin
  if org is null or not app_private.is_org_admin(org) then raise exception 'SHOP_OWNER' using errcode = '42501'; end if;
  perform app_private.shop_actor(org);
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'SHOP_VARIANT' using errcode = '22023'; end if;
  if not exists (select 1 from public.products where id = p_product_id and organization_id = org and archived_at is null) then
    raise exception 'SHOP_PRODUCT' using errcode = '23514';
  end if;
  insert into public.product_variants (organization_id, product_id, name, sku, barcode, sale_price_ht)
  values (org, p_product_id, trim(p_name), nullif(trim(coalesce(p_sku, '')), ''), nullif(trim(coalesce(p_barcode, '')), ''), p_price)
  returning id into variant;
  if coalesce(p_opening_milli, 0) > 0 then
    perform public.shop_receive_stock(p_product_id, variant, p_opening_milli);
  end if;
  return variant;
end $$;
revoke all on function public.shop_save_variant(uuid, text, text, text, numeric, integer) from public, anon;
grant execute on function public.shop_save_variant(uuid, text, text, text, numeric, integer) to authenticated;

create or replace function public.shop_save_customer(p_name text, p_phone text, p_ice text, p_limit_centimes integer)
returns uuid language plpgsql security definer set search_path = public, app_private as $$
declare org uuid := app_private.shop_org(); actor uuid; customer uuid; limit_amount numeric(14,2) := 0;
begin
  if org is null then raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501'; end if;
  actor := app_private.shop_actor(org);
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'SHOP_CUSTOMER' using errcode = '22023'; end if;
  if app_private.is_org_admin(org) then limit_amount := greatest(coalesce(p_limit_centimes, 0), 0)::numeric / 100; end if;
  insert into public.third_parties (
    organization_id, type, primary_type, types, name, phone, mobile, whatsapp, ice, credit_limit, status, country, created_by
  ) values (
    org, 'customer', 'customer', array['customer']::text[], trim(p_name), nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_phone, '')), ''), nullif(trim(coalesce(p_phone, '')), ''), nullif(trim(coalesce(p_ice, '')), ''),
    limit_amount, 'active', 'Maroc', actor
  ) returning id into customer;
  return customer;
end $$;
revoke all on function public.shop_save_customer(text, text, text, integer) from public, anon;
grant execute on function public.shop_save_customer(text, text, text, integer) to authenticated;

create or replace function public.shop_collect_credit(p_customer_id uuid, p_amount_centimes integer, p_method text, p_note text)
returns void language plpgsql security definer set search_path = public, app_private as $$
declare v_org uuid := app_private.shop_org(); v_actor uuid; v_session_id uuid; v_balance numeric(14,2);
begin
  if v_org is null then raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501'; end if;
  v_actor := app_private.shop_actor(v_org);
  if p_amount_centimes is null or p_amount_centimes <= 0 or p_method not in ('cash', 'card', 'transfer', 'cheque') then
    raise exception 'SHOP_PAYMENT' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.third_parties as tp
    where tp.id = p_customer_id and tp.organization_id = v_org and tp.archived_at is null
  ) then
    raise exception 'SHOP_CUSTOMER' using errcode = '23514';
  end if;
  select coalesce(sum(case when e.direction = 'debit' then e.amount else -e.amount end), 0) into v_balance
  from public.shop_credit_entries as e
  where e.organization_id = v_org and e.third_party_id = p_customer_id;
  if round(p_amount_centimes::numeric / 100, 2) > v_balance then raise exception 'SHOP_CREDIT_OVER' using errcode = '23514'; end if;
  select s.id into v_session_id from public.shop_sessions as s
  join public.shop_registers as r on r.id = s.register_id and r.organization_id = s.organization_id
  where s.organization_id = v_org and s.status = 'open' order by s.opened_at desc limit 1;
  insert into public.shop_credit_entries (organization_id, third_party_id, session_id, direction, amount, method, note, created_by)
  values (v_org, p_customer_id, v_session_id, 'credit', round(p_amount_centimes::numeric / 100, 2), p_method, nullif(p_note, ''), v_actor);
end $$;
revoke all on function public.shop_collect_credit(uuid, integer, text, text) from public, anon;
grant execute on function public.shop_collect_credit(uuid, integer, text, text) to authenticated;

create or replace function public.shop_open_session(p_opening_centimes integer)
returns uuid language plpgsql security definer set search_path = public, app_private as $$
declare v_org uuid := app_private.shop_org(); v_actor uuid; v_register_id uuid; v_session_id uuid;
begin
  if v_org is null then raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501'; end if;
  v_actor := app_private.shop_actor(v_org);
  select r.id into v_register_id from public.shop_registers as r
  where r.organization_id = v_org and r.archived_at is null order by r.is_default desc limit 1;
  if v_register_id is null then
    insert into public.shop_registers (organization_id) values (v_org) returning id into v_register_id;
  end if;
  select s.id into v_session_id from public.shop_sessions as s
  where s.organization_id = v_org and s.register_id = v_register_id and s.status = 'open' limit 1;
  if v_session_id is not null then return v_session_id; end if;
  insert into public.shop_sessions (organization_id, register_id, opened_by, opening_float)
  values (v_org, v_register_id, v_actor, greatest(coalesce(p_opening_centimes, 0), 0)::numeric / 100)
  returning id into v_session_id;
  return v_session_id;
end $$;
revoke all on function public.shop_open_session(integer) from public, anon;
grant execute on function public.shop_open_session(integer) to authenticated;

create or replace function public.shop_close_session(p_counted_centimes integer, p_notes text)
returns jsonb language plpgsql security definer set search_path = public, app_private as $$
declare
  v_org uuid := app_private.shop_org();
  v_actor uuid;
  v_session public.shop_sessions%rowtype;
  v_movement numeric(14,2) := 0;
  v_collected numeric(14,2) := 0;
  v_expected numeric(14,2);
  v_counted numeric(14,2);
begin
  if v_org is null then raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501'; end if;
  v_actor := app_private.shop_actor(v_org);
  select s.* into v_session from public.shop_sessions as s
  where s.organization_id = v_org and s.status = 'open'
  order by s.opened_at desc limit 1 for update;
  if not found then raise exception 'SHOP_SESSION' using errcode = '23514'; end if;
  select coalesce(sum(case when tickets.total_ttc >= 0 then tickets.cash_amount - tickets.change_amount else -tickets.cash_amount end), 0) into v_movement
  from (
    select t.total_ttc, t.change_amount, coalesce(sum(p.amount) filter (where p.method = 'cash'), 0) as cash_amount
    from public.shop_tickets as t
    left join public.shop_payments as p on p.ticket_id = t.id and p.organization_id = t.organization_id
    where t.organization_id = v_org and t.session_id = v_session.id and t.status = 'paid'
    group by t.id
  ) as tickets;
  select coalesce(sum(e.amount), 0) into v_collected from public.shop_credit_entries as e
  where e.organization_id = v_org and e.session_id = v_session.id and e.ticket_id is null and e.method = 'cash' and e.direction = 'credit';
  v_expected := v_session.opening_float + v_movement + v_collected;
  v_counted := greatest(coalesce(p_counted_centimes, 0), 0)::numeric / 100;
  update public.shop_sessions as s set
    status = 'closed', closed_at = now(), closed_by = v_actor, expected_cash = v_expected,
    counted_cash = v_counted, difference = v_counted - v_expected, notes = nullif(p_notes, '')
  where s.id = v_session.id and s.organization_id = v_org;
  return jsonb_build_object(
    'sessionId', v_session.id,
    'openingCentimes', round(v_session.opening_float * 100)::bigint,
    'expectedCentimes', round(v_expected * 100)::bigint,
    'countedCentimes', round(v_counted * 100)::bigint,
    'differenceCentimes', round((v_counted - v_expected) * 100)::bigint
  );
end $$;
revoke all on function public.shop_close_session(integer, text) from public, anon;
grant execute on function public.shop_close_session(integer, text) to authenticated;

notify pgrst, 'reload schema';
commit;
