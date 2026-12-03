"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Banknote, Building2, ChevronDown, Landmark, Plus, Receipt, RotateCcw, ShoppingCart, Users, WalletCards } from "lucide-react";
import { ESSENTIAL_CREATE_ACTIONS } from "@/lib/essential-create-actions";
import { cn } from "@/lib/utils";

export const ESSENTIAL_CREATE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  invoice: Receipt,
  customer: Users,
  purchase: ShoppingCart,
  "customer-payment": WalletCards,
  "supplier-payment": WalletCards,
  supplier: Building2,
  "credit-note": RotateCcw,
  account: Landmark,
  movement: Banknote,
};

/**
 * ESSENTIEL sidebar « + Créer » button (also in the mobile menu). Only rendered for users who can write.
 * The list opens below the button, inside the sidebar, so it works the same on phone and computer.
 */
export function EssentialCreateMenu({ onNavigate }: { onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const main = ESSENTIAL_CREATE_ACTIONS.filter((action) => action.main);
  const others = ESSENTIAL_CREATE_ACTIONS.filter((action) => !action.main);

  function renderAction(action: (typeof ESSENTIAL_CREATE_ACTIONS)[number]) {
    const Icon = ESSENTIAL_CREATE_ICONS[action.key] ?? Plus;
    return (
      <li key={action.key}>
        <Link prefetch={false}
          href={action.href}
          onClick={() => { setOpen(false); onNavigate?.(); }}
          className="flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--primary-soft)] text-[#2454D8]">
            <Icon className="h-3.5 w-3.5" />
          </span>
          {action.label}
        </Link>
      </li>
    );
  }

  return (
    <div
      ref={ref}
      className="app-sidebar-create relative"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2454D8] px-4 text-sm font-semibold text-white shadow-[var(--shadow-sm)] transition hover:bg-[#1d46b8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Créer
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div id={listId} hidden={!open} className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--popover)] p-2 shadow-[var(--shadow-lg)]">
        <ul className="space-y-0.5">{main.map(renderAction)}</ul>
        <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">Autres</p>
        <ul className="space-y-0.5">{others.map(renderAction)}</ul>
      </div>
    </div>
  );
}
