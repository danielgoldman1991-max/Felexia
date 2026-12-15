-- Advisor follow-up, 2026-12-14. Idempotent. Does not change row contents.
-- Apply manually in production. Do not wrap this file in another transaction:
-- the Supabase migration runner already does.
--
-- unindexed_foreign_keys: 199 foreign keys named by the advisor, including
-- accounting_*, sales_*, customer_invoices, products, stock_* and
-- app_notifications. Each index leads with the foreign-key columns.
-- CREATE INDEX (not CONCURRENTLY) takes a SHARE lock: reads continue, writes
-- wait for that table. Re-running is safe (IF NOT EXISTS).
--
-- auth_rls_initplan: bare auth.uid()/jwt()/role()/email() in policy expressions
-- are wrapped as (select auth.<fn>()). The predicate result does not change.
--
-- duplicate_index: one unique index or constraint is kept on each table.
-- A duplicate is dropped only when the index that remains is already present.
--
-- Left unchanged on purpose:
-- unused_index (113) — an unused index can still serve a rare report.
-- multiple_permissive_policies (64) — merging policies can change who is allowed.

-- ---------------------------------------------------------------------------
-- Duplicate indexes
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.delivery_notes'::regclass
      and conname = 'delivery_notes_organization_id_number_key'
  ) then
    alter table public.delivery_notes drop constraint if exists delivery_notes_unique_number;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.goods_receipts'::regclass
      and conname = 'goods_receipts_organization_id_number_key'
  ) then
    alter table public.goods_receipts drop constraint if exists goods_receipts_organization_id_number_key1;
    alter table public.goods_receipts drop constraint if exists goods_receipts_unique_number;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.purchase_orders'::regclass
      and conname = 'purchase_orders_organization_id_number_key'
  ) then
    alter table public.purchase_orders drop constraint if exists purchase_orders_unique_number;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.sales_invoices'::regclass
      and conname = 'sales_invoices_organization_id_number_key'
  ) then
    alter table public.sales_invoices drop constraint if exists sales_invoices_unique_number;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.sales_orders'::regclass
      and conname = 'sales_orders_organization_id_number_key'
  ) then
    alter table public.sales_orders drop constraint if exists sales_orders_unique_number;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.warehouses'::regclass
      and conname = 'warehouses_organization_id_code_key'
  ) then
    alter table public.warehouses drop constraint if exists warehouses_organization_code_unique;
  end if;

  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'organization_subscriptions_organization_id_key'
  ) then
    drop index if exists public.organization_subscriptions_org_id_key;
    drop index if exists public.organization_subscriptions_organization_id_unique;
  end if;

  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'idx_vat_declarations_organization_id'
  ) then
    drop index if exists public.idx_vat_declarations_org;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- auth_rls_initplan
-- ---------------------------------------------------------------------------

create or replace function app_private.wrap_auth_initplan(p_expr text)
returns text
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  result text := p_expr;
begin
  if result is null then
    return null;
  end if;
  result := replace(result, '(select auth.uid())', '___FELEXIA_AUTH_UID___');
  result := replace(result, '(select auth.jwt())', '___FELEXIA_AUTH_JWT___');
  result := replace(result, '(select auth.role())', '___FELEXIA_AUTH_ROLE___');
  result := replace(result, '(select auth.email())', '___FELEXIA_AUTH_EMAIL___');
  result := replace(result, 'auth.uid()', '(select auth.uid())');
  result := replace(result, 'auth.jwt()', '(select auth.jwt())');
  result := replace(result, 'auth.role()', '(select auth.role())');
  result := replace(result, 'auth.email()', '(select auth.email())');
  result := replace(result, '___FELEXIA_AUTH_UID___', '(select auth.uid())');
  result := replace(result, '___FELEXIA_AUTH_JWT___', '(select auth.jwt())');
  result := replace(result, '___FELEXIA_AUTH_ROLE___', '(select auth.role())');
  result := replace(result, '___FELEXIA_AUTH_EMAIL___', '(select auth.email())');
  return result;
end $$;

revoke all on function app_private.wrap_auth_initplan(text) from public, anon, authenticated;

do $$
declare
  pol record;
  new_using text;
  new_check text;
  cmd text;
  kind text;
  roles text;
  sql text;
begin
  for pol in
    select n.nspname, c.relname, p.polname, p.polcmd, p.polpermissive, p.polroles,
           pg_get_expr(p.polqual, p.polrelid) as using_expr,
           pg_get_expr(p.polwithcheck, p.polrelid) as check_expr
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
  loop
    new_using := app_private.wrap_auth_initplan(pol.using_expr);
    new_check := app_private.wrap_auth_initplan(pol.check_expr);
    if new_using is not distinct from pol.using_expr
       and new_check is not distinct from pol.check_expr then
      continue;
    end if;

    cmd := case pol.polcmd
      when 'r' then 'select'
      when 'a' then 'insert'
      when 'w' then 'update'
      when 'd' then 'delete'
      else 'all'
    end;
    kind := case when pol.polpermissive then 'permissive' else 'restrictive' end;
    if pol.polroles = '{0}'::oid[] or cardinality(pol.polroles) = 0 then
      roles := 'public';
    else
      select string_agg(quote_ident(r.rolname), ', ' order by r.rolname)
        into roles
      from pg_roles r
      where r.oid = any (pol.polroles);
    end if;
    if roles is null then
      raise exception 'RLS policy %.% has no resolvable role', pol.relname, pol.polname;
    end if;

    execute format('drop policy %I on %I.%I', pol.polname, pol.nspname, pol.relname);
    sql := 'create policy ' || quote_ident(pol.polname)
      || ' on ' || quote_ident(pol.nspname) || '.' || quote_ident(pol.relname)
      || ' as ' || kind || ' for ' || cmd || ' to ' || roles;
    if new_using is not null then
      sql := sql || ' using (' || new_using || ')';
    end if;
    if new_check is not null then
      sql := sql || ' with check (' || new_check || ')';
    end if;
    execute sql;
  end loop;
end $$;

drop function if exists app_private.wrap_auth_initplan(text);

-- ---------------------------------------------------------------------------
-- Unindexed foreign keys (advisor list, 199)
-- ---------------------------------------------------------------------------

create index if not exists idx_accounting_entries_fiscal_year_id on public.accounting_entries (fiscal_year_id);
create index if not exists idx_accounting_entries_period_id on public.accounting_entries (period_id);
create index if not exists idx_accounting_entries_reversed_entry_id on public.accounting_entries (reversed_entry_id);
create index if not exists idx_accounting_number_sequences_fiscal_year_id on public.accounting_number_sequences (fiscal_year_id);
create index if not exists idx_agenda_tasks_organization_id on public.agenda_tasks (organization_id);
create index if not exists idx_agenda_tasks_third_party_id on public.agenda_tasks (third_party_id);
create index if not exists idx_app_notifications_user_id on public.app_notifications (user_id);
create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);
create index if not exists idx_bank_import_mappings_treasury_account_id on public.bank_import_mappings (treasury_account_id);
create index if not exists idx_bank_manual_match_lines_statement_line_id on public.bank_manual_match_lines (statement_line_id);
create index if not exists idx_bank_manual_matches_treasury_account_id on public.bank_manual_matches (treasury_account_id);
create index if not exists idx_bank_match_learnings_third_party_id on public.bank_match_learnings (third_party_id);
create index if not exists idx_bank_match_rules_third_party_id on public.bank_match_rules (third_party_id);
create index if not exists idx_bank_match_rules_treasury_account_id on public.bank_match_rules (treasury_account_id);
create index if not exists idx_bank_reconciliation_events_statement_line_id on public.bank_reconciliation_events (statement_line_id);
create index if not exists idx_bank_reconciliation_events_treasury_account_id on public.bank_reconciliation_events (treasury_account_id);
create index if not exists idx_bank_reconciliation_group_items_group_id on public.bank_reconciliation_group_items (group_id);
create index if not exists idx_bank_reconciliation_group_items_organization_id on public.bank_reconciliation_group_items (organization_id);
create index if not exists idx_bank_reconciliation_groups_statement_line_id on public.bank_reconciliation_groups (statement_line_id);
create index if not exists idx_cash_transactions_cash_account_id on public.cash_transactions (cash_account_id);
create index if not exists idx_contacts_third_party_id on public.contacts (third_party_id);
create index if not exists idx_crm_opportunities_organization_id on public.crm_opportunities (organization_id);
create index if not exists idx_customer_collection_exclusions_customer_id on public.customer_collection_exclusions (customer_id);
create index if not exists idx_customer_credit_note_lines_source_invoice_line_id on public.customer_credit_note_lines (source_invoice_line_id);
create index if not exists idx_customer_credit_note_lines_tax_rate_id on public.customer_credit_note_lines (tax_rate_id);
create index if not exists idx_customer_credit_note_lines_unit_id on public.customer_credit_note_lines (unit_id);
create index if not exists idx_customer_invoice_lines_tax_rate_id on public.customer_invoice_lines (tax_rate_id);
create index if not exists idx_customer_invoice_lines_unit_id on public.customer_invoice_lines (unit_id);
create index if not exists idx_customer_invoice_numbering_updated_by on public.customer_invoice_numbering (updated_by);
create index if not exists idx_customer_invoices_created_by on public.customer_invoices (created_by);
create index if not exists idx_customer_invoices_source_delivery_id on public.customer_invoices (source_delivery_id);
create index if not exists idx_customer_invoices_source_document_id on public.customer_invoices (source_document_id);
create index if not exists idx_customer_invoices_source_order_id on public.customer_invoices (source_order_id);
create index if not exists idx_customer_payment_allocations_created_by on public.customer_payment_allocations (created_by);
create index if not exists idx_customer_payment_promises_customer_id on public.customer_payment_promises (customer_id);
create index if not exists idx_customer_payment_promises_invoice_id on public.customer_payment_promises (invoice_id);
create index if not exists idx_customer_payments_created_by on public.customer_payments (created_by);
create index if not exists idx_customer_payments_invoice_id on public.customer_payments (invoice_id);
create index if not exists idx_customer_price_list_items_organization_id on public.customer_price_list_items (organization_id);
create index if not exists idx_customer_price_list_items_price_list_id on public.customer_price_list_items (price_list_id);
create index if not exists idx_customer_price_lists_customer_id on public.customer_price_lists (customer_id);
create index if not exists idx_customer_reminder_dispatches_customer_id on public.customer_reminder_dispatches (customer_id);
create index if not exists idx_customer_reminder_dispatches_invoice_id on public.customer_reminder_dispatches (invoice_id);
create index if not exists idx_customer_reminder_dispatches_reminder_id on public.customer_reminder_dispatches (reminder_id);
create index if not exists idx_customer_reminder_rules_organization_id on public.customer_reminder_rules (organization_id);
create index if not exists idx_data_repair_runs_requested_by on public.data_repair_runs (requested_by);
create index if not exists idx_delivery_note_lines_delivery_note_id on public.delivery_note_lines (delivery_note_id);
create index if not exists idx_delivery_note_lines_order_line_id on public.delivery_note_lines (order_line_id);
create index if not exists idx_delivery_note_lines_unit_id on public.delivery_note_lines (unit_id);
create index if not exists idx_delivery_notes_contact_id on public.delivery_notes (contact_id);
create index if not exists idx_delivery_notes_order_id on public.delivery_notes (order_id);
create index if not exists idx_document_numbering_formats_updated_by on public.document_numbering_formats (updated_by);
create index if not exists idx_documents_created_by on public.documents (created_by);
create index if not exists idx_einvoice_artifacts_organization_id_document_id_version_id on public.einvoice_artifacts (organization_id, document_id, version_id);
create index if not exists idx_einvoice_documents_organization_id_id_current_version_id on public.einvoice_documents (organization_id, id, current_version_id);
create index if not exists idx_einvoice_documents_source_credit_note_id on public.einvoice_documents (source_credit_note_id);
create index if not exists idx_einvoice_documents_source_invoice_id on public.einvoice_documents (source_invoice_id);
create index if not exists idx_einvoice_events_organization_id_document_id on public.einvoice_events (organization_id, document_id);
create index if not exists idx_einvoice_jobs_organization_id_document_id_version_id on public.einvoice_jobs (organization_id, document_id, version_id);
create index if not exists idx_einvoice_jobs_organization_id_transmission_id on public.einvoice_jobs (organization_id, transmission_id);
create index if not exists idx_einvoice_transmissions_org_doc_version on public.einvoice_transmissions (organization_id, document_id, version_id);
create index if not exists idx_einvoice_validations_organization_id_document_id_version_id on public.einvoice_validations (organization_id, document_id, version_id);
create index if not exists idx_einvoice_versions_organization_id_previous_version_id on public.einvoice_versions (organization_id, previous_version_id);
create index if not exists idx_goods_receipt_lines_goods_receipt_id on public.goods_receipt_lines (goods_receipt_id);
create index if not exists idx_goods_receipts_purchase_order_id on public.goods_receipts (purchase_order_id);
create index if not exists idx_guide_access_grants_subscriber_id on public.guide_access_grants (subscriber_id);
create index if not exists idx_hr_absences_employee_id on public.hr_absences (employee_id);
create index if not exists idx_hr_absences_organization_id on public.hr_absences (organization_id);
create index if not exists idx_hr_advances_employee_id on public.hr_advances (employee_id);
create index if not exists idx_hr_attendance_employee_id on public.hr_attendance (employee_id);
create index if not exists idx_hr_contracts_employee_id on public.hr_contracts (employee_id);
create index if not exists idx_hr_departments_manager_employee_id on public.hr_departments (manager_employee_id);
create index if not exists idx_hr_disciplinary_actions_employee_id on public.hr_disciplinary_actions (employee_id);
create index if not exists idx_hr_disciplinary_actions_organization_id on public.hr_disciplinary_actions (organization_id);
create index if not exists idx_hr_documents_employee_id on public.hr_documents (employee_id);
create index if not exists idx_hr_employees_department_id on public.hr_employees (department_id);
create index if not exists idx_hr_employees_manager_employee_id on public.hr_employees (manager_employee_id);
create index if not exists idx_hr_employees_position_id on public.hr_employees (position_id);
create index if not exists idx_hr_evaluations_employee_id on public.hr_evaluations (employee_id);
create index if not exists idx_hr_evaluations_evaluator_id on public.hr_evaluations (evaluator_id);
create index if not exists idx_hr_evaluations_organization_id on public.hr_evaluations (organization_id);
create index if not exists idx_hr_expense_reports_employee_id on public.hr_expense_reports (employee_id);
create index if not exists idx_hr_final_settlements_contract_id on public.hr_final_settlements (contract_id);
create index if not exists idx_hr_final_settlements_employee_id on public.hr_final_settlements (employee_id);
create index if not exists idx_hr_leave_decisions_employee_id on public.hr_leave_decisions (employee_id);
create index if not exists idx_hr_leave_decisions_leave_request_id on public.hr_leave_decisions (leave_request_id);
create index if not exists idx_hr_leave_requests_employee_id on public.hr_leave_requests (employee_id);
create index if not exists idx_hr_leave_requests_leave_type_id on public.hr_leave_requests (leave_type_id);
create index if not exists idx_hr_loans_employee_id on public.hr_loans (employee_id);
create index if not exists idx_hr_payslip_variables_employee_id on public.hr_payslip_variables (employee_id);
create index if not exists idx_hr_payslips_employee_id on public.hr_payslips (employee_id);
create index if not exists idx_hr_positions_department_id on public.hr_positions (department_id);
create index if not exists idx_inventory_adjustment_lines_adjustment_id on public.inventory_adjustment_lines (adjustment_id);
create index if not exists idx_inventory_adjustment_lines_product_id on public.inventory_adjustment_lines (product_id);
create index if not exists idx_inventory_adjustments_created_by on public.inventory_adjustments (created_by);
create index if not exists idx_inventory_adjustments_warehouse_id on public.inventory_adjustments (warehouse_id);
create index if not exists idx_invitations_invited_by on public.invitations (invited_by);
create index if not exists idx_invitations_role_id on public.invitations (role_id);
create index if not exists idx_numbering_counter_changes_actor_id on public.numbering_counter_changes (actor_id);
create index if not exists idx_onboarding_events_organization_id on public.onboarding_events (organization_id);
create index if not exists idx_organization_backup_runs_schedule_id on public.organization_backup_runs (schedule_id);
create index if not exists idx_organization_members_role_id on public.organization_members (role_id);
create index if not exists idx_organization_members_user_id on public.organization_members (user_id);
create index if not exists idx_organization_modules_module_key on public.organization_modules (module_key);
create index if not exists idx_organization_subscriptions_plan_id on public.organization_subscriptions (plan_id);
create index if not exists idx_payment_reminders_invoice_id on public.payment_reminders (invoice_id);
create index if not exists idx_product_categories_created_by on public.product_categories (created_by);
create index if not exists idx_product_categories_parent_id on public.product_categories (parent_id);
create index if not exists idx_products_created_by on public.products (created_by);
create index if not exists idx_products_purchase_account_id on public.products (purchase_account_id);
create index if not exists idx_products_sales_account_id on public.products (sales_account_id);
create index if not exists idx_products_unit_id on public.products (unit_id);
create index if not exists idx_profiles_default_organization_id on public.profiles (default_organization_id);
create index if not exists idx_purchase_document_lines_tax_rate_id on public.purchase_document_lines (tax_rate_id);
create index if not exists idx_purchase_document_lines_unit_id on public.purchase_document_lines (unit_id);
create index if not exists idx_purchase_documents_created_by on public.purchase_documents (created_by);
create index if not exists idx_purchase_documents_source_document_id on public.purchase_documents (source_document_id);
create index if not exists idx_purchase_order_lines_purchase_order_id on public.purchase_order_lines (purchase_order_id);
create index if not exists idx_purchase_request_lines_organization_id on public.purchase_request_lines (organization_id);
create index if not exists idx_purchase_rfq_quotes_organization_id on public.purchase_rfq_quotes (organization_id);
create index if not exists idx_purchase_rfqs_request_id on public.purchase_rfqs (request_id);
create index if not exists idx_role_permissions_permission_id on public.role_permissions (permission_id);
create index if not exists idx_sales_document_lines_tax_rate_id on public.sales_document_lines (tax_rate_id);
create index if not exists idx_sales_document_lines_unit_id on public.sales_document_lines (unit_id);
create index if not exists idx_sales_documents_created_by on public.sales_documents (created_by);
create index if not exists idx_sales_documents_source_document_id on public.sales_documents (source_document_id);
create index if not exists idx_sales_invoice_lines_invoice_id on public.sales_invoice_lines (invoice_id);
create index if not exists idx_sales_invoices_order_id on public.sales_invoices (order_id);
create index if not exists idx_sales_order_lines_order_id on public.sales_order_lines (order_id);
create index if not exists idx_sales_order_lines_quote_line_id on public.sales_order_lines (quote_line_id);
create index if not exists idx_sales_order_lines_tax_rate_id on public.sales_order_lines (tax_rate_id);
create index if not exists idx_sales_order_lines_unit_id on public.sales_order_lines (unit_id);
create index if not exists idx_sales_orders_contact_id on public.sales_orders (contact_id);
create index if not exists idx_sales_orders_quote_id on public.sales_orders (quote_id);
create index if not exists idx_sales_quote_lines_product_id on public.sales_quote_lines (product_id);
create index if not exists idx_sales_quote_lines_quote_id on public.sales_quote_lines (quote_id);
create index if not exists idx_sales_quote_lines_tax_rate_id on public.sales_quote_lines (tax_rate_id);
create index if not exists idx_sales_quote_lines_unit_id on public.sales_quote_lines (unit_id);
create index if not exists idx_sales_quotes_contact_id on public.sales_quotes (contact_id);
create index if not exists idx_sales_quotes_converted_order_id on public.sales_quotes (converted_order_id);
create index if not exists idx_sales_quotes_created_by on public.sales_quotes (created_by);
create index if not exists idx_shop_credit_entries_created_by on public.shop_credit_entries (created_by);
create index if not exists idx_shop_credit_entries_session_id on public.shop_credit_entries (session_id);
create index if not exists idx_shop_credit_entries_third_party_id on public.shop_credit_entries (third_party_id);
create index if not exists idx_shop_credit_entries_ticket_id on public.shop_credit_entries (ticket_id);
create index if not exists idx_shop_kitchen_orders_organization_id on public.shop_kitchen_orders (organization_id);
create index if not exists idx_shop_kitchen_orders_table_id_organization_id on public.shop_kitchen_orders (table_id, organization_id);
create index if not exists idx_shop_modifiers_organization_id on public.shop_modifiers (organization_id);
create index if not exists idx_shop_number_issues_ticket_id on public.shop_number_issues (ticket_id);
create index if not exists idx_shop_payments_organization_id on public.shop_payments (organization_id);
create index if not exists idx_shop_payments_ticket_id on public.shop_payments (ticket_id);
create index if not exists idx_shop_sessions_closed_by on public.shop_sessions (closed_by);
create index if not exists idx_shop_sessions_opened_by on public.shop_sessions (opened_by);
create index if not exists idx_shop_sessions_organization_id on public.shop_sessions (organization_id);
create index if not exists idx_shop_staff_organization_id on public.shop_staff (organization_id);
create index if not exists idx_shop_tabs_organization_id on public.shop_tabs (organization_id);
create index if not exists idx_shop_tabs_table_id_organization_id on public.shop_tabs (table_id, organization_id);
create index if not exists idx_shop_ticket_lines_organization_id on public.shop_ticket_lines (organization_id);
create index if not exists idx_shop_ticket_lines_product_id on public.shop_ticket_lines (product_id);
create index if not exists idx_shop_ticket_lines_variant_id on public.shop_ticket_lines (variant_id);
create index if not exists idx_shop_tickets_created_by on public.shop_tickets (created_by);
create index if not exists idx_shop_tickets_parent_ticket_id on public.shop_tickets (parent_ticket_id);
create index if not exists idx_shop_tickets_quote_ticket_id on public.shop_tickets (quote_ticket_id);
create index if not exists idx_shop_tickets_register_id on public.shop_tickets (register_id);
create index if not exists idx_shop_tickets_session_id on public.shop_tickets (session_id);
create index if not exists idx_shop_tickets_third_party_id on public.shop_tickets (third_party_id);
create index if not exists idx_stock_count_lines_count_id on public.stock_count_lines (count_id);
create index if not exists idx_stock_count_lines_organization_id on public.stock_count_lines (organization_id);
create index if not exists idx_stock_moves_created_by on public.stock_moves (created_by);
create index if not exists idx_supplier_credit_note_applications_created_by on public.supplier_credit_note_applications (created_by);
create index if not exists idx_supplier_credit_note_applications_credit_note_id on public.supplier_credit_note_applications (credit_note_id);
create index if not exists idx_supplier_credit_note_applications_invoice_id on public.supplier_credit_note_applications (invoice_id);
create index if not exists idx_supplier_credit_note_applications_supplier_id on public.supplier_credit_note_applications (supplier_id);
create index if not exists idx_supplier_credit_note_lines_credit_note_id on public.supplier_credit_note_lines (credit_note_id);
create index if not exists idx_supplier_credit_note_lines_product_id on public.supplier_credit_note_lines (product_id);
create index if not exists idx_supplier_credit_note_lines_source_invoice_line_id on public.supplier_credit_note_lines (source_invoice_line_id);
create index if not exists idx_supplier_credit_note_lines_tax_rate_id on public.supplier_credit_note_lines (tax_rate_id);
create index if not exists idx_supplier_credit_note_lines_unit_id on public.supplier_credit_note_lines (unit_id);
create index if not exists idx_supplier_credit_notes_created_by on public.supplier_credit_notes (created_by);
create index if not exists idx_supplier_credit_notes_source_invoice_id on public.supplier_credit_notes (source_invoice_id);
create index if not exists idx_supplier_credit_notes_supplier_id on public.supplier_credit_notes (supplier_id);
create index if not exists idx_supplier_invoice_attachments_supplier_invoice_id on public.supplier_invoice_attachments (supplier_invoice_id);
create index if not exists idx_supplier_invoice_attachments_uploaded_by on public.supplier_invoice_attachments (uploaded_by);
create index if not exists idx_supplier_invoice_lines_tax_rate_id on public.supplier_invoice_lines (tax_rate_id);
create index if not exists idx_supplier_invoice_lines_unit_id on public.supplier_invoice_lines (unit_id);
create index if not exists idx_supplier_invoices_created_by on public.supplier_invoices (created_by);
create index if not exists idx_supplier_invoices_source_receipt_id on public.supplier_invoices (source_receipt_id);
create index if not exists idx_supplier_payment_allocations_created_by on public.supplier_payment_allocations (created_by);
create index if not exists idx_supplier_payments_created_by on public.supplier_payments (created_by);
create index if not exists idx_tax_export_batches_generated_by on public.tax_export_batches (generated_by);
create index if not exists idx_tax_rates_created_by on public.tax_rates (created_by);
create index if not exists idx_third_parties_converted_from_prospect_id on public.third_parties (converted_from_prospect_id);
create index if not exists idx_third_parties_converted_to_customer_id on public.third_parties (converted_to_customer_id);
create index if not exists idx_third_parties_created_by on public.third_parties (created_by);
create index if not exists idx_treasury_forecast_items_treasury_account_id on public.treasury_forecast_items (treasury_account_id);
create index if not exists idx_treasury_transactions_customer_invoice_id on public.treasury_transactions (customer_invoice_id);
create index if not exists idx_treasury_transactions_supplier_invoice_id on public.treasury_transactions (supplier_invoice_id);
create index if not exists idx_units_created_by on public.units (created_by);
create index if not exists idx_welcome_emails_organization_id on public.welcome_emails (organization_id);
