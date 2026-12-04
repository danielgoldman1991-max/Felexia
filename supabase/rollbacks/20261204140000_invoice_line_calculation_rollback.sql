-- Rollback de 20261204140000_invoice_line_calculation.sql.
-- 1. Retire les 4 clés de la liste line_allowed de app_private.save_essential_invoice (définition 098 rétablie,
--    même propriétaire et mêmes droits). 2. Supprime la contrainte et les 4 colonnes.
-- Attention : les dimensions saisies sont perdues ; les quantités, prix et montants des lignes ne changent pas.
begin;

do $rollback$
declare
  fn_oid oid := to_regprocedure('app_private.save_essential_invoice(text,uuid,uuid,jsonb,jsonb)');
  definition text;
  new_fragment constant text := $f$'subtotal_ht','discount_amount','tax_amount','total_ttc','calc_mode','calc_width','calc_height','calc_count'];$f$;
  old_fragment constant text := $f$'subtotal_ht','discount_amount','tax_amount','total_ttc'];$f$;
begin
  if fn_oid is null then return; end if;
  definition := pg_get_functiondef(fn_oid);
  if position(new_fragment in definition) = 0 then return; end if;
  execute replace(definition, new_fragment, old_fragment);
end
$rollback$;

alter table public.customer_invoice_lines drop constraint if exists customer_invoice_lines_calc_check;
alter table public.customer_invoice_lines
  drop column if exists calc_mode,
  drop column if exists calc_width,
  drop column if exists calc_height,
  drop column if exists calc_count;

commit;
