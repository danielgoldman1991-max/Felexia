// Bandeau d'essai affiché dans l'application (audit Hormozi, activation de l'essai).
// Pur et sans import : chargé seul par scripts/verify-trial-banner.ts.

export type TrialBanner = {
  daysLeft: number;
  urgent: boolean;
  label: string;
};

const DAY_MS = 86_400_000;

export function getTrialBanner(subscription: {
  status?: string | null;
  trialEndsAt?: string | null;
} | null, now: Date = new Date()): TrialBanner | null {
  if (!subscription) return null;
  const status = String(subscription.status ?? "").toLowerCase();
  if (status !== "trialing" && status !== "trial") return null;
  const end = subscription.trialEndsAt ? Date.parse(subscription.trialEndsAt) : NaN;
  if (!Number.isFinite(end) || end <= now.getTime()) return null;
  const daysLeft = Math.max(1, Math.ceil((end - now.getTime()) / DAY_MS));
  const label = daysLeft === 1
    ? "Dernier jour de votre essai gratuit."
    : `Essai gratuit : il vous reste ${daysLeft} jours.`;
  return { daysLeft, urgent: daysLeft <= 3, label };
}
