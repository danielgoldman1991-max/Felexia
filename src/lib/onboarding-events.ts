/**
 * Onboarding funnel steps that only exist on screen (seen or clicked). They are stored in
 * `onboarding_events` (user and company identifiers + step name, nothing else).
 * Business steps (account confirmed, company, first client, invoices) are read from existing tables.
 */
export const ONBOARDING_EVENT_STEPS = [
  "company_form_shown",
  "welcome_shown",
  "welcome_click_invoice",
  "welcome_click_customer",
  "welcome_click_purchase",
  "skip_welcome",
  "dashboard_shown",
  "invoice_form_shown",
  "purchase_form_shown",
  "invoice_form_abandoned",
  "purchase_form_abandoned",
] as const;

export type OnboardingEventStep = (typeof ONBOARDING_EVENT_STEPS)[number];

export function isOnboardingEventStep(value: unknown): value is OnboardingEventStep {
  return typeof value === "string" && (ONBOARDING_EVENT_STEPS as readonly string[]).includes(value);
}

/** Steps that belong to a company (the company form is shown before the company exists). */
export function onboardingStepNeedsCompany(step: OnboardingEventStep): boolean {
  return step !== "company_form_shown";
}
