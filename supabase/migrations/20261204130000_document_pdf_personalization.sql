-- Felexia Pro: personnalisation des PDF (thème, couleurs, filigrane, colonnes, montant en lettres, cachet, TVA par défaut).
-- Additive only: nullable / defaulted columns on public.document_settings. No existing row or document is rewritten.
-- Existing RLS policies of document_settings (member read, admin write) apply unchanged.
-- Rollback: supabase/rollbacks/20261204130000_document_pdf_personalization_rollback.sql
begin;

alter table public.document_settings
  add column if not exists pdf_theme text,
  add column if not exists table_header_color text,
  add column if not exists table_header_text_color text,
  add column if not exists watermark_mode text not null default 'none',
  add column if not exists watermark_text text,
  add column if not exists watermark_opacity numeric(4,2) not null default 0.08,
  add column if not exists visible_columns jsonb not null default '{}'::jsonb,
  add column if not exists show_amount_in_words boolean not null default true,
  add column if not exists stamp_signature_label text,
  add column if not exists default_tax_rate numeric(5,2);

do $$ begin
  if not exists (select 1 from pg_constraint where conname='document_settings_pdf_personalization_check' and conrelid='public.document_settings'::regclass) then
    alter table public.document_settings add constraint document_settings_pdf_personalization_check check (
      (pdf_theme is null or pdf_theme ~ '^[a-z]{2,20}$')
      and (table_header_color is null or table_header_color ~ '^#[0-9A-Fa-f]{6}$')
      and (table_header_text_color is null or table_header_text_color ~ '^#[0-9A-Fa-f]{6}$')
      and watermark_mode in ('none','logo','text')
      and (watermark_text is null or length(watermark_text) <= 40)
      and watermark_opacity between 0.02 and 0.30
      and jsonb_typeof(visible_columns) = 'object'
      and (stamp_signature_label is null or length(stamp_signature_label) <= 60)
      and (default_tax_rate is null or default_tax_rate in (0,7,10,14,20))
    );
  end if;
end $$;

commit;

-- Safe verification after applying this migration in the intended project.
select count(*) = 10 as personnalisation_pdf_active
from information_schema.columns
where table_schema='public' and table_name='document_settings'
  and column_name in ('pdf_theme','table_header_color','table_header_text_color','watermark_mode','watermark_text','watermark_opacity','visible_columns','show_amount_in_words','stamp_signature_label','default_tax_rate');
