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
