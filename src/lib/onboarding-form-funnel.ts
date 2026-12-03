"use client";

import { useEffect, useRef } from "react";
import { trackOnboardingEvent } from "@/lib/onboarding-events-client";
import type { OnboardingEventStep } from "@/lib/onboarding-events";

const pendingAbandons = new Map<string, number>();

/**
 * Records when a first-document form is shown, and when the user leaves it
 * without a successful submit. pagehide covers a tab close or a full reload.
 * A short delayed unmount covers in-app navigation, and is cancelled if React
 * remounts the form immediately (Strict Mode in development).
 */
export function useOnboardingFormFunnel(shown: OnboardingEventStep, abandoned: OnboardingEventStep, enabled = true) {
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const key = `${shown}:${abandoned}`;
    const pending = pendingAbandons.get(key);
    if (pending) {
      window.clearTimeout(pending);
      pendingAbandons.delete(key);
    }
    trackOnboardingEvent(shown);
    const abandon = () => {
      if (!submittedRef.current) trackOnboardingEvent(abandoned);
    };
    const onPageHide = () => abandon();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      const timer = window.setTimeout(abandon, 300);
      pendingAbandons.set(key, timer);
    };
  }, [shown, abandoned, enabled]);

  return {
    markSubmitted: () => {
      if (!enabled) return;
      submittedRef.current = true;
    },
  };
}
