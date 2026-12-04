"use client";

import { useId } from "react";
import { Hash, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { analyzeInvoiceNumber, hasFixedYear, resetPeriodLabel } from "@/lib/invoice-numbering-model";

type Props = {
  value: string;
  proposedNumber: string;
  invoiceDate: string;
  onChange: (value: string) => void;
  onReset: () => void;
  /** Server error tied to the number (doublon, format…), shown under the field. */
  serverError?: string | null;
};

/** First invoice only: the proposed number can be replaced to continue an existing series. */
export function InvoiceNumberField({ value, proposedNumber, invoiceDate, onChange, onReset, serverError }: Props) {
  const id = useId();
  const changed = value.trim() !== proposedNumber;
  const analysis = analyzeInvoiceNumber(value, invoiceDate);
  const error = changed && !analysis.ok ? analysis.error : null;
  const message = error ?? serverError ?? null;
  return (
    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 text-sm lg:col-span-2" data-testid="invoice-number-field">
      <label htmlFor={`${id}-number`} className="flex items-center gap-2 font-medium">
        <Hash className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" /> Numéro de la facture
      </label>
      <p id={`${id}-help`} className="text-[var(--muted)]">
        C’est votre première facture : gardez le numéro proposé ou reprenez la suite de votre numérotation actuelle
        (par exemple <span className="whitespace-nowrap font-mono">F-2025-12-0148</span>). Vous pouvez modifier le préfixe, l’année, le mois et le compteur.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          id={`${id}-number`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          aria-invalid={message ? true : undefined}
          aria-describedby={`${id}-help ${id}-preview${message ? ` ${id}-error` : ""}`}
          className="w-full min-w-0 font-mono text-base sm:max-w-xs"
        />
        {changed ? (
          <Button type="button" variant="ghost" className="self-start" onClick={onReset}><RotateCcw className="h-4 w-4" /> Numéro proposé</Button>
        ) : null}
      </div>
      {message ? (
        <p id={`${id}-error`} role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800">{message}</p>
      ) : null}
      <div id={`${id}-preview`} className="text-[var(--muted)]">
        {analysis.ok ? (
          <>
            <p>Facture suivante : <span className="font-mono font-medium text-[var(--foreground)]">{analysis.next}</span>. {resetPeriodLabel(analysis.format.resetPeriod)}</p>
            {changed && hasFixedYear(analysis.format) ? (
              <p className="mt-1 text-amber-800">L’année du numéro ne correspond pas à la date de la facture : elle restera fixe dans les numéros suivants. Pour qu’elle suive les dates, utilisez l’année de la facture.</p>
            ) : null}
          </>
        ) : null}
        <p className="mt-1">Après cette facture, le numéro se règle dans Paramètres › Numérotation. Une fois la facture validée, son numéro ne change plus.</p>
      </div>
    </div>
  );
}
