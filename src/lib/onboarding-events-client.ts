import type { OnboardingEventStep } from "@/lib/onboarding-events";

const ENDPOINT = "/api/onboarding/event";

/**
 * Fire-and-forget: never throws, never waits, never blocks a click or a navigation.
 * Sent once per step and browser tab; the server also keeps only the first event per user.
 */
export function trackOnboardingEvent(step: OnboardingEventStep): void {
  try {
    if (typeof window === "undefined") return;
    const key = `felexia-onboarding-event:${step}`;
    try {
      if (window.sessionStorage.getItem(key) === "1") return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked: the server still ignores repeats.
    }
    const body = JSON.stringify({ step });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
    }
    void fetch(ENDPOINT, { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true, credentials: "same-origin" }).catch(() => {});
  } catch {
    // Measurement must never disturb the user.
  }
}
