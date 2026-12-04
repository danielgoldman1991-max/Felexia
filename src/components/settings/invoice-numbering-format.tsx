"use client";

import { useActionState, useId, useState } from "react";
import { AlertTriangle, CheckCircle2, FileDigit, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { describeTemplate, renderInvoiceNumber, resetPeriodForTemplate, resetPeriodLabel, settingsGapWarning, validateTemplate } from "@/lib/invoice-numbering-model";
import type { InvoiceNumberingSettingsData } from "@/lib/invoice-numbering";
import type { InvoiceNumberingActionState } from "@/lib/actions/invoice-numbering";

type Props = {
  data: InvoiceNumberingSettingsData;
  saveAction: (previous: InvoiceNumberingActionState, formData: FormData) => Promise<InvoiceNumberingActionState>;
};

const tokens = [
  { token: "{AAAA}", label: "Année (2026)" },
  { token: "{AA}", label: "Année courte (26)" },
  { token: "{MM}", label: "Mois (12)" },
];

/** Format and next number of customer invoices. The number only moves forward. */
export function InvoiceNumberingFormat({ data, saveAction }: Props) {
  const id = useId();
  const [template, setTemplate] = useState(data.format.template);
  const [padding, setPadding] = useState(String(data.format.padding));
  const [next, setNext] = useState(String(data.nextNumber));
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState(saveAction, { success: false, error: null });
  const paddingValue = Number(padding);
  const resetPeriod = resetPeriodForTemplate(template);
  const formatError = validateTemplate(template, paddingValue, resetPeriod);
  const nextValue = Number(next);
  const sameSeries = template === data.format.template && paddingValue === data.format.padding;
  const nextError = !/^\d+$/.test(next) || nextValue < 1
    ? "Indiquez un entier supérieur ou égal à 1."
    : sameSeries && nextValue < data.nextNumber
      ? `Le prochain numéro ne peut qu’avancer : indiquez au moins ${data.nextNumber}.`
      : null;
  const preview = !formatError && !nextError ? renderInvoiceNumber({ template, padding: paddingValue, resetPeriod }, data.today, nextValue) : null;
  const gap = sameSeries && !nextError ? settingsGapWarning(nextValue, Math.max(data.minimumNextNumber, data.nextNumber)) : null;
  const unchanged = sameSeries && nextValue === data.nextNumber;
  const reasonError = reason.trim().length > 0 && reason.trim().length < 5 ? "Le motif doit compter au moins 5 caractères." : null;
  const canSubmit = data.ready && !formatError && !nextError && !unchanged && reason.trim().length >= 5 && !pending;

  // Hidden until the numbering migration is installed: the counters below keep working as before.
  if (!data.canEdit || !data.ready) return null;
  return (
    <Card data-testid="invoice-numbering-format">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><FileDigit className="h-4 w-4" aria-hidden="true" /></span>
          <div>
            <h2 className="text-sm font-semibold">Numéro des factures clients</h2>
            <p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">Format et prochain numéro. Le compteur ne peut qu’avancer ; les factures validées gardent leur numéro.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {(
          <form action={formAction} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="expectedRevision" value={data.revision ?? ""} />
            <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 py-3">
              <p className="text-[11px] font-medium text-[var(--muted)]">Dernier numéro utilisé</p>
              <p className="mt-1.5 break-all font-mono text-sm font-medium">{data.lastDocumentNumber ?? "Aucune facture pour cette période"}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--primary-soft)] px-3.5 py-3">
              <p className="text-[11px] font-medium text-[var(--muted)]">Prochain numéro actuel</p>
              <p className="mt-1.5 break-all font-mono text-sm font-semibold text-[var(--primary)]">{data.nextDocumentNumber ?? "—"}</p>
            </div>
            <label className="space-y-1.5 text-sm sm:col-span-2" htmlFor={`${id}-template`}>
              <span className="font-medium text-[var(--muted)]">Format</span>
              <Input id={`${id}-template`} name="template" value={template} onChange={(event) => setTemplate(event.target.value.replace(/\s/g, ""))} maxLength={40} spellCheck={false} autoComplete="off" className="font-mono" aria-invalid={formatError ? true : undefined} />
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2" aria-label="Éléments de date">
              {tokens.map((item) => (
                <Button key={item.token} type="button" variant="secondary" className="h-8 px-2.5 text-xs" onClick={() => setTemplate((current) => current.includes("{N}") ? current.replace("{N}", `${item.token}{N}`) : `${current}${item.token}`)}>
                  <span className="font-mono">{item.token}</span> {item.label}
                </Button>
              ))}
              <span className="self-center text-xs text-[var(--muted)]"><span className="font-mono">{"{N}"}</span> = compteur, toujours à la fin.</span>
            </div>
            <label className="space-y-1.5 text-sm" htmlFor={`${id}-padding`}>
              <span className="font-medium text-[var(--muted)]">Chiffres du compteur</span>
              <Input id={`${id}-padding`} name="padding" type="number" inputMode="numeric" min={1} max={10} value={padding} onChange={(event) => setPadding(event.target.value)} />
            </label>
            <label className="space-y-1.5 text-sm" htmlFor={`${id}-next`}>
              <span className="font-medium text-[var(--muted)]">Prochain numéro</span>
              <Input id={`${id}-next`} name="nextNumber" type="number" inputMode="numeric" min={1} value={next} onChange={(event) => setNext(event.target.value)} aria-invalid={nextError ? true : undefined} />
            </label>
            <div className="space-y-1 text-sm sm:col-span-2">
              {formatError ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800">{formatError}</p> : (
                <p className="text-[var(--muted)]">{describeTemplate(template)} · {resetPeriodLabel(resetPeriod)}</p>
              )}
              {nextError ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800">{nextError}</p> : null}
              {preview ? <p>Prochaine facture : <span className="font-mono font-semibold text-[var(--primary)]">{preview}</span></p> : null}
              {gap ? <p className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{gap}</p> : null}
              {!sameSeries && !formatError ? <p className="text-[var(--muted)]">Un nouveau format démarre sa propre série. Les factures déjà émises gardent leur numéro.</p> : null}
            </div>
            <label className="space-y-1.5 text-sm sm:col-span-2" htmlFor={`${id}-reason`}>
              <span className="font-medium text-[var(--muted)]">Motif du changement</span>
              <Input id={`${id}-reason`} name="reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Ex. : reprise de notre série 2025" aria-invalid={reasonError ? true : undefined} />
              {reasonError ? <span className="text-xs text-red-700">{reasonError}</span> : null}
            </label>
            {state.error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{state.error}</p> : null}
            {state.success && state.message ? <p role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 sm:col-span-2"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{state.message}</p> : null}
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <p className="flex items-center gap-2 text-xs text-[var(--muted)]"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />Chaque changement est enregistré dans le journal d’activité.</p>
              <Button type="submit" disabled={!canSubmit}>{pending ? "Enregistrement…" : "Enregistrer la numérotation"}</Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
