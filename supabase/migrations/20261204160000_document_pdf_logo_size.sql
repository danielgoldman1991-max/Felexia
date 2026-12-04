-- Felexia Pro: hauteur réglable du logo sur les PDF (paramètres documents).
-- Additive only: nullable column on public.document_settings. Existing rows stay at the default size (52 px).
-- Rollback: supabase/rollbacks/20261204160000_document_pdf_logo_size_rollback.sql
begin;

alter table public.document_settings
  add column if not exists pdf_logo_height integer;

do $$ begin
  if not exists (select 1 from pg_constraint where conname='document_settings_pdf_logo_height_check' and conrelid='public.document_settings'::regclass) then
    alter table public.document_settings add constraint document_settings_pdf_logo_height_check check (
      pdf_logo_height is null or (pdf_logo_height between 32 and 96)
    );
  end if;
end $$;

commit;

-- Vérification (lecture seule).
select count(*) = 1 as taille_logo_pdf_active
from information_schema.columns
where table_schema='public' and table_name='document_settings' and column_name='pdf_logo_height';
