"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CheckCircle2, Circle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EssentialChecklist } from "@/lib/onboarding";

const CLOSE_EVENT = "felexia-premiers-pas-ferme";

/**
 * « Pour bien démarrer » : 3 steps, one button each. Once the 3 steps are done,
 * the list can be closed ; the choice is remembered in this browser only.
 */
export function EssentialChecklistCard({ checklist, organizationId }: { checklist: EssentialChecklist; organizationId: string }) {
  const storageKey = `felexia-premiers-pas-ferme:${organizationId}`;
  // Server render: null (hidden) to avoid a flash; the browser then reads its own choice.
  const closed = useSyncExternalStore(
    (notify) => { window.addEventListener(CLOSE_EVENT, notify); window.addEventListener("storage", notify); return () => { window.removeEventListener(CLOSE_EVENT, notify); window.removeEventListener("storage", notify); }; },
    () => { try { return window.localStorage.getItem(storageKey) === "1"; } catch { return false; } },
    () => null,
  );

  if (closed === null || (closed && checklist.isCompleted)) return null;

  function close() {
    try { window.localStorage.setItem(storageKey, "1"); } catch { /* the list simply reappears next time */ }
    window.dispatchEvent(new Event(CLOSE_EVENT));
  }

  const nextKey = checklist.steps.find((step) => !step.completed && !step.optional)?.key;

  return (
    <section id="premiers-pas" aria-labelledby="checklist-title" className="scroll-mt-24 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-5 shadow-[var(--shadow-sm)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="checklist-title" className="text-base font-semibold text-[var(--foreground)]">
            {checklist.isCompleted ? "Bravo, vos premiers pas sont faits" : "Pour bien démarrer"}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {checklist.isCompleted ? "Vous pouvez fermer cette liste." : `${checklist.completedCount} étape${checklist.completedCount > 1 ? "s" : ""} sur ${checklist.totalCount}`}
          </p>
        </div>
        {checklist.isCompleted ? (
          <Button type="button" variant="secondary" onClick={close}><X className="h-4 w-4" aria-hidden="true" />Fermer</Button>
        ) : null}
      </div>
      <ol className="mt-4 divide-y divide-[var(--border)]">
        {checklist.steps.map((step) => (
          <li key={step.key} className="flex flex-wrap items-center gap-3 py-3">
            {step.completed
              ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Fait" />
              : <Circle className="h-5 w-5 shrink-0 text-[var(--muted)]" aria-label="À faire" />}
            <span className="min-w-0 flex-1">
              <span className={`block text-sm font-medium ${step.completed ? "text-[var(--muted)] line-through" : "text-[var(--foreground)]"}`}>{step.title}</span>
              {!step.completed ? <span className="mt-0.5 block text-xs text-[var(--muted)]">{step.description}</span> : null}
            </span>
            {!step.completed ? (
              <Button asChild variant={step.key === nextKey ? "primary" : "secondary"}><Link prefetch={false} href={step.href}>{step.actionLabel}</Link></Button>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
