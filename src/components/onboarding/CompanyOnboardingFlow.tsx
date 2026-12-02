"use client";

import { useState } from "react";
import { CompanyConfirmationForm } from "@/components/onboarding/CompanyConfirmationForm";
import { CompanyLookupStep } from "@/components/onboarding/CompanyLookupStep";
import type { CompanyOnboardingPrefill } from "@/lib/company-lookup/types";

type Step = "lookup" | "confirmation";

export function CompanyOnboardingFlow({
  initialEmail,
  initialFirstName,
  initialLastName,
  initialAvatarUrl,
  nextPath,
}: {
  initialEmail: string;
  initialFirstName?: string;
  initialLastName?: string;
  initialAvatarUrl?: string | null;
  nextPath?: string;
}) {
  // The 3-field form comes first; the ICE lookup is an optional shortcut that prefills it.
  const [step, setStep] = useState<Step>("confirmation");
  const [prefill, setPrefill] = useState<CompanyOnboardingPrefill | null>(null);

  return step === "lookup" ? (
    <CompanyLookupStep
      onConfirm={(payload) => {
        setPrefill(payload.result);
        setStep("confirmation");
      }}
      onManual={(payload) => {
        setPrefill(payload?.result ?? prefill);
        setStep("confirmation");
      }}
    />
  ) : (
    <CompanyConfirmationForm
      initialEmail={initialEmail}
      initialFirstName={initialFirstName}
      initialLastName={initialLastName}
      initialAvatarUrl={initialAvatarUrl}
      nextPath={nextPath}
      prefill={prefill}
      onBack={() => setStep("lookup")}
    />
  );
}
