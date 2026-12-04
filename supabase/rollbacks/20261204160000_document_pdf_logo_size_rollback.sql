-- Rollback of 20261204160000_document_pdf_logo_size.sql.
-- Removes only the column added by that migration. PDFs return to the default logo size (52 px).
-- Take a backup of public.document_settings before running it.
begin;
alter table public.document_settings drop constraint if exists document_settings_pdf_logo_height_check;
alter table public.document_settings drop column if exists pdf_logo_height;
commit;
