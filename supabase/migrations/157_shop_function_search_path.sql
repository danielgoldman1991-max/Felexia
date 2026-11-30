-- 157: pin search_path on the three Felexia Shop functions created without one.
-- The other shop functions already use public, app_private. Not applied to production.

begin;

alter function app_private.shop_guard_ticket() set search_path = public, app_private;
alter function app_private.shop_guard_child() set search_path = public, app_private;
alter function app_private.shop_round_div(numeric, numeric) set search_path = public, app_private;

commit;
