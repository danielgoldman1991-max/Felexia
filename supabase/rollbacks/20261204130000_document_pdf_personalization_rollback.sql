-- Rollback of 20261204130000_document_pdf_personalization.sql.
-- Removes only the columns added by that migration. Values saved in them are lost; PDFs return to the standard Felexia look.
-- Take a backup of public.document_settings before running it.
begin;
alter table public.document_settings drop constraint if exists document_settings_pdf_personalization_check;
alter table public.document_settings
  drop column if exists pdf_theme,
  drop column if exists table_header_color,
  drop column if exists table_header_text_color,
  drop column if exists watermark_mode,
  drop column if exists watermark_text,
  drop column if exists watermark_opacity,
  drop column if exists visible_columns,
  drop column if exists show_amount_in_words,
  drop column if exists stamp_signature_label,
  drop column if exists default_tax_rate;
commit;
