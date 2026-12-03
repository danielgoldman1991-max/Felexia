-- Additive widening of onboarding_events.step so the start-up funnel can record
-- skip_welcome, dashboard and invoice/purchase form events.
-- Existing rows and the five previous step names stay valid.
-- No change to RLS, grants, unique index or other tables.
-- Rollback (only if no row uses a new step name):
--   alter table public.onboarding_events drop constraint if exists onboarding_events_step_check;
--   alter table public.onboarding_events add constraint onboarding_events_step_check
--     check (step in (
--       'company_form_shown', 'welcome_shown', 'welcome_click_invoice',
--       'welcome_click_customer', 'welcome_click_purchase'
--     ));
-- Otherwise leave this wider check in place, or delete only the new-step rows first.

alter table public.onboarding_events drop constraint if exists onboarding_events_step_check;

alter table public.onboarding_events add constraint onboarding_events_step_check check (step in (
  'company_form_shown',
  'welcome_shown',
  'welcome_click_invoice',
  'welcome_click_customer',
  'welcome_click_purchase',
  'skip_welcome',
  'dashboard_shown',
  'invoice_form_shown',
  'purchase_form_shown',
  'invoice_form_abandoned',
  'purchase_form_abandoned'
));
