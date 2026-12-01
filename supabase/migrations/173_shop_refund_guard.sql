-- 173: guard refunds against the parent sale. Additive. Apply manually. Do not wrap in begin/commit.
-- Does not edit migration 172. Recreates shop_fold_product_name with an empty search_path.
-- Replaces shop_save_ticket with the same arguments. The parent row is locked, then the guard runs
-- after the manager PIN. Not applied.

create or replace function app_private.shop_fold_product_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $fold$
  select regexp_replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          translate(
            replace(replace(lower(btrim(coalesce(p_name, ''))), 'œ', 'oe'), 'æ', 'ae'),
            'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ',
            'aaaaaaceeeeiiiinooooouuuuyy'
          ),
          '(\d)\s*[,.]\s*(\d)',
          '\1.\2',
          'g'
        ),
        '(\d)\s*(ml|cl|kg|g|l)\M',
        '\1 \2',
        'g'
      ),
      '\s+',
      ' ',
      'g'
    ),
    's$',
    ''
  );
$fold$;

revoke all on function app_private.shop_fold_product_name(text) from public, anon, authenticated;

drop function if exists app_private.shop_refund_exceeds(uuid, uuid, jsonb);

create or replace function app_private.shop_refund_exceeds(
  p_org uuid,
  p_parent uuid,
  p_lines jsonb,
  p_payments jsonb,
  p_prices_include boolean,
  p_ticket_rate numeric,
  p_ticket_centimes bigint
) returns text
language plpgsql
stable
security definer
set search_path = public
as $guard$
declare
  v_parent public.shop_tickets%rowtype;
  v_line record;
  v_row record;
  v_element jsonb;
  v_matched boolean;
  v_returned numeric;
  v_asked numeric;
  v_clean jsonb := '[]'::jsonb;
  v_bases bigint[] := array[]::bigint[];
  v_shares bigint[] := array[]::bigint[];
  v_amounts jsonb := '{}'::jsonb;
  v_tenders jsonb := '{}'::jsonb;
  v_key text;
  v_base_sum bigint := 0;
  v_requested bigint;
  v_remaining bigint;
  v_share bigint;
  v_index integer;
  v_count integer;
  v_ticket_bp bigint;
  v_discount numeric;
  v_tax_rate numeric;
  v_tax_bp bigint;
  v_gross bigint;
  v_line_discount bigint;
  v_after_line bigint;
  v_net bigint;
  v_tax bigint;
  v_line_total bigint;
  v_sign integer;
  v_grand bigint := 0;
  v_refund_cents bigint := 0;
  v_prior_cents bigint;
  v_paid_cents bigint;
  v_line_cents bigint;
  v_prior_line_cents bigint;
  v_parent_line_cents bigint;
  v_method text;
  v_method_cents bigint;
  v_parent_method bigint;
  v_prior_method bigint;
begin
  select ticket.* into v_parent
  from public.shop_tickets as ticket
  where ticket.id = p_parent and ticket.organization_id = p_org;
  if not found or v_parent.status is distinct from 'paid' or v_parent.kind = 'return' then
    return 'SHOP_PARENT';
  end if;

  for v_row in
    select ask.item
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) as ask(item)
    where coalesce(ask.item->>'direction', 'out') = 'in'
      and coalesce((ask.item->>'quantityMilli')::numeric, 0) > 0
      and length(trim(coalesce(ask.item->>'description', ''))) > 0
  loop
    v_matched := exists (
      select 1 from public.shop_ticket_lines as line
      where line.ticket_id = p_parent
        and line.organization_id = p_org
        and line.direction = 'out'
        and line.product_id is not distinct from nullif(v_row.item->>'productId', '')::uuid
        and line.variant_id is not distinct from nullif(v_row.item->>'variantId', '')::uuid
        and line.description = v_row.item->>'description'
        and line.unit_price = round(coalesce((v_row.item->>'unitPriceCentimes')::numeric, 0) / 100, 2)
    );
    if not v_matched then
      return 'SHOP_REFUND_LINE';
    end if;
  end loop;

  for v_line in
    select line.product_id, line.variant_id, line.description, line.unit_price, sum(line.quantity) as quantity
    from public.shop_ticket_lines as line
    where line.ticket_id = p_parent and line.organization_id = p_org and line.direction = 'out'
    group by line.product_id, line.variant_id, line.description, line.unit_price
  loop
    select coalesce(sum(returned.quantity), 0) into v_returned
    from public.shop_ticket_lines as returned
    join public.shop_tickets as child on child.id = returned.ticket_id and child.organization_id = p_org
    where child.parent_ticket_id = p_parent
      and child.status = 'paid'
      and returned.direction = 'in'
      and returned.product_id is not distinct from v_line.product_id
      and returned.variant_id is not distinct from v_line.variant_id
      and returned.description = v_line.description
      and returned.unit_price = v_line.unit_price;
    select coalesce(sum(round((ask.item->>'quantityMilli')::numeric) / 1000), 0) into v_asked
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) as ask(item)
    where coalesce(ask.item->>'direction', 'out') = 'in'
      and nullif(ask.item->>'productId', '')::uuid is not distinct from v_line.product_id
      and nullif(ask.item->>'variantId', '')::uuid is not distinct from v_line.variant_id
      and ask.item->>'description' = v_line.description
      and round(coalesce((ask.item->>'unitPriceCentimes')::numeric, 0) / 100, 2) = v_line.unit_price;
    if v_returned + v_asked > v_line.quantity + 0.0005 then
      return 'SHOP_ALREADY_REFUNDED';
    end if;
  end loop;

  v_ticket_bp := round(least(100, greatest(0, round(coalesce(p_ticket_rate, 0), 2))) * 100)::bigint;
  for v_row in select value as line from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb))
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
  v_requested := least(greatest(coalesce(p_ticket_centimes, 0), 0), v_base_sum);
  v_remaining := v_requested;
  for v_index in 1..v_count loop
    if v_index = v_count then v_share := v_remaining;
    else
      v_share := case when v_base_sum = 0 then 0 else app_private.shop_round_div(v_requested * v_bases[v_index], v_base_sum) end;
      v_remaining := v_remaining - v_share;
    end if;
    v_shares := v_shares || v_share;
  end loop;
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
    if coalesce(p_prices_include, true) then
      v_line_total := v_net;
    else
      v_tax := app_private.shop_round_div(v_net * v_tax_bp, 10000);
      v_line_total := v_net + v_tax;
    end if;
    v_sign := case when coalesce(v_element->>'direction', 'out') = 'in' then -1 else 1 end;
    v_grand := v_grand + v_sign * v_line_total;
    if v_sign < 0 then
      v_refund_cents := v_refund_cents + v_line_total;
      v_key := concat_ws(
        E'\x1f',
        coalesce(nullif(v_element->>'productId', '')::uuid::text, ''),
        coalesce(nullif(v_element->>'variantId', '')::uuid::text, ''),
        v_element->>'description',
        to_char(round(coalesce((v_element->>'unitPriceCentimes')::numeric, 0) / 100, 2), 'FM999999990.00')
      );
      v_amounts := v_amounts || jsonb_build_object(v_key, coalesce((v_amounts->>v_key)::bigint, 0) + v_line_total);
    end if;
  end loop;

  select coalesce(sum(round(returned.total_ttc * 100)), 0) into v_prior_cents
  from public.shop_ticket_lines as returned
  join public.shop_tickets as child on child.id = returned.ticket_id and child.organization_id = p_org
  where child.parent_ticket_id = p_parent
    and child.status = 'paid'
    and returned.direction = 'in';
  v_paid_cents := round(coalesce(v_parent.total_ttc, 0) * 100);
  if v_refund_cents > v_paid_cents - v_prior_cents then
    return 'SHOP_REFUND_AMOUNT';
  end if;

  for v_line in
    select line.product_id, line.variant_id, line.description, line.unit_price, sum(round(line.total_ttc * 100)) as cents
    from public.shop_ticket_lines as line
    where line.ticket_id = p_parent and line.organization_id = p_org and line.direction = 'out'
    group by line.product_id, line.variant_id, line.description, line.unit_price
  loop
    v_key := concat_ws(E'\x1f', coalesce(v_line.product_id::text, ''), coalesce(v_line.variant_id::text, ''), v_line.description, to_char(v_line.unit_price, 'FM999999990.00'));
    v_line_cents := coalesce((v_amounts->>v_key)::bigint, 0);
    if v_line_cents = 0 then continue; end if;
    select coalesce(sum(round(returned.total_ttc * 100)), 0) into v_prior_line_cents
    from public.shop_ticket_lines as returned
    join public.shop_tickets as child on child.id = returned.ticket_id and child.organization_id = p_org
    where child.parent_ticket_id = p_parent
      and child.status = 'paid'
      and returned.direction = 'in'
      and returned.product_id is not distinct from v_line.product_id
      and returned.variant_id is not distinct from v_line.variant_id
      and returned.description = v_line.description
      and returned.unit_price = v_line.unit_price;
    v_parent_line_cents := coalesce(v_line.cents, 0);
    if v_line_cents > v_parent_line_cents - v_prior_line_cents then
      return 'SHOP_REFUND_AMOUNT';
    end if;
  end loop;

  if v_grand < 0 then
    for v_row in select value as line from jsonb_array_elements(coalesce(p_payments, '[]'::jsonb))
    loop
      v_method := v_row.line->>'method';
      v_method_cents := coalesce((v_row.line->>'amountCentimes')::bigint, 0);
      if v_method_cents <= 0 or v_method is null then continue; end if;
      v_tenders := v_tenders || jsonb_build_object(v_method, coalesce((v_tenders->>v_method)::bigint, 0) + v_method_cents);
    end loop;
    for v_row in select key as method, value::bigint as cents from jsonb_each_text(v_tenders) as tender(key, value)
    loop
      select coalesce(sum(round(payment.amount * 100)), 0) into v_parent_method
      from public.shop_payments as payment
      where payment.ticket_id = p_parent and payment.organization_id = p_org and payment.method::text = v_row.method;
      select coalesce(sum(round(payment.amount * 100)), 0) into v_prior_method
      from public.shop_payments as payment
      join public.shop_tickets as child on child.id = payment.ticket_id and child.organization_id = p_org
      where child.parent_ticket_id = p_parent
        and child.status = 'paid'
        and child.total_ttc < 0
        and payment.method::text = v_row.method;
      if v_parent_method <= 0 or v_row.cents > v_parent_method - v_prior_method then
        return 'SHOP_REFUND_TENDER';
      end if;
    end loop;
  end if;

  return null;
end
$guard$;

revoke all on function app_private.shop_refund_exceeds(uuid, uuid, jsonb, jsonb, boolean, numeric, bigint) from public, anon, authenticated;

create or replace function public.shop_save_ticket(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, app_private, extensions as $$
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
  v_parent uuid;
  v_refund text;
  v_client_key text := nullif(trim(coalesce(p_payload->>'clientKey', '')), '');
  v_width integer := coalesce((p_payload->>'ticketWidthMm')::integer, 80);
  v_pay_method text;
  v_pay_amount bigint;
  v_gate text;
  v_gross_sum bigint := 0;
  v_line_discount_sum bigint := 0;
  v_rate_discount bigint := 0;
  v_effective_discount bigint := 0;
  v_cashier_name text;
  v_pin_name text;
  v_preview bigint := 0;
  v_preview_credit bigint := 0;
  v_stock_milli integer;
  v_pack_barcode text;
  v_pack_qty integer;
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
    v_gross_sum := v_gross_sum + v_gross;
    v_line_discount_sum := v_line_discount_sum + v_line_discount;
    v_after_line := greatest(0, v_gross - v_line_discount);
    v_clean := v_clean || jsonb_build_array(v_element || jsonb_build_object('discountRate', v_discount));
    v_bases := v_bases || v_after_line;
    v_base_sum := v_base_sum + v_after_line;
  end loop;
  v_count := coalesce(array_length(v_bases, 1), 0);
  if v_count = 0 then raise exception 'SHOP_EMPTY' using errcode = '22023'; end if;
  v_requested := least(greatest(coalesce((p_payload->>'ticketDiscountCentimes')::bigint, 0), 0), v_base_sum);
  for v_index in 1..v_count loop
    v_rate_discount := v_rate_discount + app_private.shop_round_div(v_bases[v_index] * v_ticket_bp, 10000);
  end loop;
  v_effective_discount := v_line_discount_sum + v_rate_discount + v_requested;
  if v_gross_sum > 0 and v_effective_discount * 10000 > v_gross_sum * 1000 then
    v_gate := app_private.shop_require_manager_pin(v_org, nullif(p_payload->>'managerPin', ''));
    if v_gate is not null then
      return jsonb_build_object('error', v_gate);
    end if;
  end if;
  if v_kind = 'return' then
    v_gate := app_private.shop_require_manager_pin(v_org, nullif(p_payload->>'managerPin', ''));
    if v_gate is not null then
      return jsonb_build_object('error', v_gate);
    end if;
  end if;
  v_parent := nullif(p_payload->>'parentTicketId', '')::uuid;
  if v_parent is not null and exists (
    select 1 from jsonb_array_elements(coalesce(p_payload->'lines', '[]'::jsonb)) as ask(item)
    where coalesce(ask.item->>'direction', 'out') = 'in'
      and coalesce((ask.item->>'quantityMilli')::numeric, 0) > 0
  ) then
    perform 1 from public.shop_tickets where id = v_parent and organization_id = v_org for update;
    v_refund := app_private.shop_refund_exceeds(
      v_org,
      v_parent,
      coalesce(p_payload->'lines', '[]'::jsonb),
      coalesce(p_payload->'payments', '[]'::jsonb),
      v_prices_include,
      v_ticket_rate,
      coalesce((p_payload->>'ticketDiscountCentimes')::bigint, 0)
    );
    if v_refund is not null then
      return jsonb_build_object('error', v_refund);
    end if;
  end if;
  v_cashier_name := nullif(trim(coalesce(p_payload->>'cashierName', '')), '');
  if nullif(trim(coalesce(p_payload->>'cashierPin', '')), '') is not null then
    select checked.status, checked.name into v_gate, v_pin_name
    from app_private.shop_check_pin(v_org, p_payload->>'cashierPin', null) as checked;
    if v_gate = 'locked' then
      return jsonb_build_object('error', 'SHOP_PIN_LOCKED');
    end if;
    if v_gate = 'ok' and v_pin_name is not null then
      v_cashier_name := v_pin_name;
    end if;
  end if;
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

  v_preview := 0;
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
      v_line_total := v_net;
    else
      v_tax := app_private.shop_round_div(v_net * v_tax_bp, 10000);
      v_line_total := v_net + v_tax;
    end if;
    v_sign := case when coalesce(v_element->>'direction', 'out') = 'in' then -1 else 1 end;
    v_preview := v_preview + v_sign * v_line_total;
  end loop;

  if v_status = 'paid' and v_preview > 0 then
    v_preview_credit := 0;
    for v_row in select value as line from jsonb_array_elements(coalesce(p_payload->'payments', '[]'::jsonb))
    loop
      v_payment := v_row.line;
      if coalesce(v_payment->>'method', '') = 'credit' and coalesce((v_payment->>'amountCentimes')::bigint, 0) > 0 then
        v_preview_credit := v_preview_credit + (v_payment->>'amountCentimes')::bigint;
      end if;
    end loop;
    if v_preview_credit > 0 and v_customer_id is not null then
      select coalesce(sum(case when e.direction = 'debit' then e.amount else -e.amount end), 0) into v_balance
      from public.shop_credit_entries as e
      where e.organization_id = v_org and e.third_party_id = v_customer_id;
      select coalesce(tp.credit_limit, 0) into v_limit from public.third_parties as tp
      where tp.id = v_customer_id and tp.organization_id = v_org;
      if v_balance + round(v_preview_credit::numeric / 100, 2) > v_limit then
        if not exists (
          select 1 from public.shop_staff as staff
          where staff.organization_id = v_org and staff.role = 'manager' and staff.active
        ) then
          return jsonb_build_object('error', 'SHOP_CREDIT_LIMIT');
        end if;
        v_gate := app_private.shop_require_manager_pin(v_org, nullif(p_payload->>'managerPin', ''));
        if v_gate is not null then
          return jsonb_build_object('error', coalesce(v_gate, 'SHOP_CREDIT_LIMIT'));
        end if;
      end if;
    end if;
  end if;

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
        v_stock_milli := greatest(0, round(coalesce((v_element->>'quantityMilli')::numeric, 0))::integer);
        v_pack_barcode := null;
        v_pack_qty := null;
        if nullif(v_element->>'productId', '') is not null then
          select nullif(btrim(p.pack_barcode), ''), p.pack_quantity
            into v_pack_barcode, v_pack_qty
          from public.products as p
          where p.id = (v_element->>'productId')::uuid
            and p.organization_id = v_org
            and p.archived_at is null;
          if v_pack_qty is not null and v_pack_qty > 0 and (
            coalesce((v_element->>'pack')::boolean, false)
            or (
              v_pack_barcode is not null
              and lower(btrim(coalesce(v_element->>'barcode', ''))) = lower(v_pack_barcode)
            )
          ) then
            v_stock_milli := v_stock_milli * v_pack_qty;
          end if;
        end if;
        if v_stock_milli > 0 then
          perform app_private.shop_apply_stock(
            v_org, nullif(v_element->>'productId', '')::uuid, nullif(v_element->>'variantId', '')::uuid,
            v_stock_milli,
            case when coalesce(v_element->>'direction', 'out') = 'in' then 'in' else 'out' end,
            'Felexia Shop', v_ticket_id, v_index
          );
        end if;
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
    cashier_name = v_cashier_name,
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

notify pgrst, 'reload schema';
