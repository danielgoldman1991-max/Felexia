-- Modes de calcul des lignes de facture client : à la pièce, surface (m²), mètre linéaire, poids (kg), jour.
-- Additive : 4 colonnes facultatives sur customer_invoice_lines (null = ligne classique) et 4 clés ajoutées
-- à la liste des colonnes de ligne acceptées par app_private.save_essential_invoice.
-- La fonction est modifiée à partir de sa propre définition courante (même méthode que 20261204103000) :
-- seule la liste line_allowed change ; propriétaire, droits, mode de sécurité et search_path restent identiques
-- (vérifié ci-dessous). Les montants restent calculés par la base à partir de la quantité, comme aujourd’hui.
-- Rollback : supabase/rollbacks/20261204140000_invoice_line_calculation_rollback.sql
begin;

alter table public.customer_invoice_lines
  add column if not exists calc_mode text,
  add column if not exists calc_width numeric(14,3),
  add column if not exists calc_height numeric(14,3),
  add column if not exists calc_count numeric(14,3);

do $constraint$
begin
  if not exists (select 1 from pg_constraint where conname = 'customer_invoice_lines_calc_check' and conrelid = 'public.customer_invoice_lines'::regclass) then
    alter table public.customer_invoice_lines add constraint customer_invoice_lines_calc_check check (
      (calc_mode is null or calc_mode in ('unit','area','linear','weight','day'))
      and (calc_width is null or calc_width > 0)
      and (calc_height is null or calc_height > 0)
      and (calc_count is null or calc_count > 0)
    );
  end if;
end
$constraint$;

comment on column public.customer_invoice_lines.calc_mode is 'Mode de calcul de la quantité : unit, area (m²), linear (ml), weight (kg), day. Null : ligne classique.';
comment on column public.customer_invoice_lines.calc_width is 'Largeur (m²) ou longueur (ml) en mètres, imprimée sur la facture.';
comment on column public.customer_invoice_lines.calc_height is 'Hauteur en mètres (m² uniquement).';
comment on column public.customer_invoice_lines.calc_count is 'Nombre d’éléments multiplié par les dimensions.';

do $migration$
declare
  fn_oid oid := to_regprocedure('app_private.save_essential_invoice(text,uuid,uuid,jsonb,jsonb)');
  before_proc pg_proc%rowtype; after_proc pg_proc%rowtype; definition text;
  old_fragment constant text := $f$'subtotal_ht','discount_amount','tax_amount','total_ttc'];$f$;
  new_fragment constant text := $f$'subtotal_ht','discount_amount','tax_amount','total_ttc','calc_mode','calc_width','calc_height','calc_count'];$f$;
  occurrences integer;
begin
  if fn_oid is null then raise exception 'LINE_CALC_PREREQUISITE_REQUIRED: app_private.save_essential_invoice'; end if;
  select * into strict before_proc from pg_proc where oid = fn_oid;
  definition := pg_get_functiondef(fn_oid);
  if position(new_fragment in definition) > 0 then return; end if; -- déjà appliquée
  occurrences := (length(definition) - length(replace(definition, old_fragment, ''))) / length(old_fragment);
  if occurrences <> 1 then raise exception 'LINE_CALC_UNEXPECTED_DEFINITION: % occurrence(s)', occurrences; end if;
  execute replace(definition, old_fragment, new_fragment);
  select * into strict after_proc from pg_proc where oid = fn_oid;
  if after_proc.proowner <> before_proc.proowner or after_proc.proacl is distinct from before_proc.proacl
     or after_proc.prosecdef <> before_proc.prosecdef or after_proc.proconfig is distinct from before_proc.proconfig
     or replace(after_proc.prosrc, new_fragment, old_fragment) <> before_proc.prosrc then
    raise exception 'LINE_CALC_DEFINITION_DRIFT';
  end if;
end
$migration$;

-- Vérification (lecture seule) : 4 colonnes présentes et liste de colonnes acceptées à jour.
select
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'customer_invoice_lines' and column_name in ('calc_mode','calc_width','calc_height','calc_count')) as calc_columns,
  position('''calc_count''' in pg_get_functiondef('app_private.save_essential_invoice(text,uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0 as save_accepts_calc;

commit;
