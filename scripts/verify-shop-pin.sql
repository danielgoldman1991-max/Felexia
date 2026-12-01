-- Local proof for migration 161. Creates a disposable schema, then the caller
-- applies 161_shop_staff_floor.sql before the assertions below.
-- Run only after the migration file, in the same session.

insert into public.organizations (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'B');

insert into public.roles (id, organization_id, name) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'operator'),
  ('33333333-3333-3333-3333-333333333333', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'admin');

insert into public.organization_members (organization_id, user_id, role_id, status, created_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'active', now() + interval '1 second'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333', 'active', now());

set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);

do $$
declare v_id uuid; v_row record;
begin
  v_id := public.shop_save_staff('Karim', 'manager', '1234');
  if v_id is null then raise exception 'staff was not created'; end if;
  select * into v_row from public.shop_verify_pin('1234');
  if v_row.role is distinct from 'manager' or v_row.name is distinct from 'Karim' then
    raise exception 'verify failed: %', v_row;
  end if;
  perform public.shop_save_staff('Serveur', 'server', '5678');
end $$;

do $$
begin
  perform pin_hash from public.shop_staff;
  raise exception 'pin_hash was readable';
exception when insufficient_privilege then
  null;
end $$;

do $$
declare v_name text;
begin
  select name into v_name from public.shop_staff_directory where role = 'manager';
  if v_name is distinct from 'Karim' then raise exception 'directory hidden the manager'; end if;
end $$;

-- Five wrong codes lock the user. The sixth is refused before another guess.
do $$
declare i int; v_count int;
begin
  for i in 1..5 loop
    select count(*) into v_count from public.shop_verify_pin('0000');
    if v_count <> 0 then raise exception 'wrong pin was accepted'; end if;
  end loop;
end $$;
reset role;
do $$
declare v_attempts int;
begin
  select count(*) into v_attempts from public.shop_pin_attempts
  where user_id = 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and not success;
  if v_attempts < 5 then raise exception 'failures were not stored: %', v_attempts; end if;
end $$;
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
begin
  begin
    perform * from public.shop_verify_pin('1234');
    raise exception 'locked pin was accepted';
  exception when sqlstate '42501' then
    if sqlerrm not like '%SHOP_PIN_LOCKED%' then raise; end if;
  end;
end $$;

-- The other company cannot see or reuse this staff, and its own PIN is isolated.
set role authenticated;
select set_config('felexia.test_uid', 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
do $$
declare v_count int;
begin
  select count(*) into v_count from public.shop_staff_directory;
  if v_count <> 0 then raise exception 'company B saw company A staff'; end if;
  perform public.shop_save_staff('B manager', 'manager', '1234');
  perform * from public.shop_verify_pin('1234');
  select count(*) into v_count from public.shop_verify_pin('5678');
  if v_count <> 0 then raise exception 'company B verified company A server pin'; end if;
end $$;

-- An operator of company A cannot create or delete staff, nor write a table.
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
begin
  perform public.shop_save_staff('Nope', 'cashier', '9999');
  raise exception 'operator created staff';
exception when sqlstate '42501' then
  if sqlerrm not like '%SHOP_OPERATOR%' and sqlerrm not like '%SHOP_OWNER%' then raise; end if;
end $$;

reset role;
insert into public.shop_tables (organization_id, zone, name, status)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'salle', 'salle 1', 'free');

set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
begin
  update public.shop_tables set status = 'occupied'
  where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  if found then raise exception 'operator updated a table'; end if;
end $$;

set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
update public.shop_tables set status = 'occupied'
where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

-- After the lock window, the original manager PIN works again.
reset role;
update public.shop_pin_locks set locked_until = now() - interval '1 minute'
where user_id = 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
declare v_row record;
begin
  select * into v_row from public.shop_verify_pin('1234');
  if v_row.name is distinct from 'Karim' then raise exception 'pin did not recover'; end if;
  if to_jsonb(v_row) ? 'pin_hash' then raise exception 'verify returned the hash'; end if;
end $$;

-- Production still calls shop_close_session with two arguments, and shop_save_ticket
-- with the previous JSON shape. A centime discount must not skip the manager PIN.
reset role;
delete from public.shop_pin_attempts;
delete from public.shop_pin_locks;
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
declare v_result jsonb; v_name text;
begin
  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'old-shape', 'kind', 'sale', 'status', 'paid', 'pricesIncludeTax', true,
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 1000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amountCentimes', 1000))
  ));
  if v_result->>'error' is not null or v_result->>'ticketId' is null then
    raise exception 'old save_ticket failed: %', v_result;
  end if;

  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'centimes-ok', 'kind', 'sale', 'status', 'paid', 'pricesIncludeTax', true,
    'ticketDiscountCentimes', 1000,
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 10000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amountCentimes', 9000))
  ));
  if v_result->>'error' is not null then raise exception '10 percent centime discount was blocked: %', v_result; end if;

  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'centimes-high', 'kind', 'sale', 'status', 'paid', 'pricesIncludeTax', true,
    'ticketDiscountCentimes', 1001,
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 10000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amountCentimes', 8999))
  ));
  if v_result->>'error' is distinct from 'SHOP_MANAGER_REQUIRED' then
    raise exception 'centime discount bypassed the manager PIN: %', v_result;
  end if;

  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'split-rates', 'kind', 'sale', 'status', 'paid', 'pricesIncludeTax', true,
    'ticketDiscountRate', 5,
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 10000, 'discountRate', 6, 'taxRate', 0, 'direction', 'out', 'trackStock', false)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amountCentimes', 8930))
  ));
  if v_result->>'error' is distinct from 'SHOP_MANAGER_REQUIRED' then
    raise exception 'combined discounts under 10 percent each bypassed the PIN: %', v_result;
  end if;

  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'centimes-pin', 'kind', 'sale', 'status', 'paid', 'pricesIncludeTax', true,
    'ticketDiscountCentimes', 1001, 'managerPin', '1234', 'cashierPin', '1234', 'cashierName', 'Autre',
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 10000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amountCentimes', 8999))
  ));
  if v_result->>'error' is not null then raise exception 'manager PIN did not allow the centime discount: %', v_result; end if;
  select cashier_name into v_name from public.shop_tickets where id = (v_result->>'ticketId')::uuid;
  if v_name is distinct from 'Karim' then raise exception 'cashier name was %, expected the PIN staff', v_name; end if;

  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'manager-not-cashier', 'kind', 'sale', 'status', 'held', 'pricesIncludeTax', true,
    'managerPin', '1234', 'cashierName', 'Autre',
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 1000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false))
  ));
  if v_result->>'error' is not null then raise exception 'manager PIN was treated as a cashier attempt: %', v_result; end if;
  select cashier_name into v_name from public.shop_tickets where id = (v_result->>'ticketId')::uuid;
  if v_name is distinct from 'Autre' then raise exception 'manager PIN changed the cashier name to %', v_name; end if;
end $$;

reset role;
do $$
declare v_attempts int;
begin
  select count(*) into v_attempts from public.shop_pin_attempts
  where user_id = 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and not success;
  if v_attempts <> 0 then raise exception 'empty manager PIN counted an attempt: %', v_attempts; end if;
end $$;
delete from public.shop_pin_attempts;
delete from public.shop_pin_locks;
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
declare i int; v_result jsonb; v_name text;
begin
  for i in 1..5 loop
    v_result := public.shop_save_ticket(jsonb_build_object(
      'clientKey', 'held-brute', 'kind', 'sale', 'status', 'held', 'pricesIncludeTax', true,
      'cashierPin', '9999', 'cashierName', 'Texte',
      'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 1000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false))
    ));
    if v_result->>'error' is not null then raise exception 'wrong cashier PIN failed early: %', v_result; end if;
  end loop;
  select cashier_name into v_name from public.shop_tickets where client_key = 'held-brute';
  if v_name is distinct from 'Texte' then raise exception 'cashier name leaked as %', v_name; end if;
  v_result := public.shop_save_ticket(jsonb_build_object(
    'clientKey', 'held-brute', 'kind', 'sale', 'status', 'held', 'pricesIncludeTax', true,
    'cashierPin', '1234', 'cashierName', 'Pirate',
    'lines', jsonb_build_array(jsonb_build_object('description', 'Cafe', 'quantityMilli', 1000, 'unitPriceCentimes', 1000, 'discountRate', 0, 'taxRate', 0, 'direction', 'out', 'trackStock', false))
  ));
  if v_result->>'error' is distinct from 'SHOP_PIN_LOCKED' then
    raise exception 'cashier PIN was not locked: %', v_result;
  end if;
  select cashier_name into v_name from public.shop_tickets where client_key = 'held-brute';
  if v_name is distinct from 'Texte' then raise exception 'locked guess rewrote the cashier name to %', v_name; end if;
end $$;

reset role;
insert into public.shop_sessions (organization_id, status, opening_float)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'open', 0);
set role authenticated;
select set_config('felexia.test_uid', 'aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$
declare v_result jsonb; v_defaults int;
begin
  v_result := public.shop_close_session(0, 'ancien');
  if v_result->>'error' is distinct from 'SHOP_MANAGER_REQUIRED' then
    raise exception 'two-argument close did not keep working: %', v_result;
  end if;
  if v_result->>'error' like '%SHOP_OPERATOR%' then
    raise exception 'operator lost the close permission';
  end if;
  v_result := public.shop_close_session(p_counted_centimes := 0, p_notes := 'nomme', p_manager_pin := '1234');
  if v_result->>'sessionId' is null then raise exception 'operator close with PIN failed: %', v_result; end if;
  select count(*) into v_defaults from pg_proc
  where proname = 'shop_close_session' and pronamespace = 'public'::regnamespace and pronargdefaults > 0;
  if v_defaults <> 1 then raise exception 'close_session has no default argument'; end if;
end $$;

reset role;
insert into public.shop_tables (id, organization_id, zone, name, status)
values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'salle', 'salle cuisine', 'occupied');
insert into public.shop_kitchen_orders (organization_id, table_id, destination, lines)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'kitchen', '[]'::jsonb);
delete from public.shop_tables where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
do $$
declare v_table uuid; v_org uuid;
begin
  select table_id, organization_id into v_table, v_org from public.shop_kitchen_orders
  where destination = 'kitchen' limit 1;
  if v_table is not null or v_org is distinct from 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' then
    raise exception 'kitchen table link was not cleared: % / %', v_table, v_org;
  end if;
end $$;
