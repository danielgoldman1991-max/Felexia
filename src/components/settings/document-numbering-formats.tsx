"use client";

import { useActionState, useId, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, ListOrdered, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { NUMBERING_SEPARATORS, checkNumberingDraft, parseTemplate, type NumberingParts, type NumberingYear } from "@/lib/document-numbering-model";
import { resetPeriodLabel } from "@/lib/invoice-numbering-model";
import type { DocumentNumberingItem, DocumentNumberingSettingsData } from "@/lib/document-numbering";
import type { DocumentNumberingActionState } from "@/lib/actions/document-numbering";

type SaveAction = (previous: DocumentNumberingActionState, formData: FormData) => Promise<DocumentNumberingActionState>;

function standardParts(item: DocumentNumberingItem): NumberingParts {
  return parseTemplate(item.template) ?? { prefix: item.template.split(/[-/_.{]/)[0] || "DOC", separator: "-", year: "AAAA", month: false };
}

function DocumentNumberingRow({ item, today, saveAction, open }: { item: DocumentNumberingItem; today: string; saveAction: SaveAction; open: boolean }) {
  const id = useId();
  const initial = standardParts(item);
  const advanced = parseTemplate(item.template) === null;
  const [parts, setParts] = useState<NumberingParts>(initial);
  const [padding, setPadding] = useState(String(item.padding));
  const [next, setNext] = useState(String(item.nextNumber));
  const [reason, setReason] = useState("");
  // The row remounts after a save (its key carries the revision), so the toast is raised from the action itself.
  const [state, formAction, pending] = useActionState<Awaited<ReturnType<SaveAction>>, FormData>(async (previous, formData) => {
    const result = await saveAction(previous, formData);
    if (result.success && result.message) toast.success(result.message);
    return result;
  }, { success: false, error: null });
  const paddingValue = Number(padding);
  const nextValue = /^\d+$/.test(next) ? Number(next) : Number.NaN;
  const draft = checkNumberingDraft(parts, paddingValue, nextValue, today);
  const sameSeries = draft.template === item.template && paddingValue === item.padding;
  const forwardError = sameSeries && nextValue < item.nextNumber ? `Le numéro ne peut qu’avancer : indiquez au moins ${item.nextNumber}.` : null;
  const unchanged = sameSeries && nextValue === item.nextNumber;
  const error = draft.error ?? forwardError;
  const canSubmit = !error && !unchanged && reason.trim().length >= 5 && !pending && item.revision !== null;
  const update = (patch: Partial<NumberingParts>) => setParts((current) => {
    const nextParts = { ...current, ...patch };
    return nextParts.year === "none" ? { ...nextParts, month: false } : nextParts;
  });
  return (
    <details className="group rounded-xl border border-[var(--border)] bg-[var(--card)]" open={open} data-testid={`document-numbering-${item.key}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{item.label}</span>
          <span className="block truncate font-mono text-xs text-[var(--muted)]">Prochain : {item.nextDocumentNumber ?? "—"}{item.configured ? " · personnalisé" : ""}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <form action={formAction} className="grid gap-3 border-t border-[var(--border-subtle)] px-3.5 py-3 sm:grid-cols-2">
        <input type="hidden" name="counterKey" value={item.key} />
        <input type="hidden" name="expectedRevision" value={item.revision ?? ""} />
        {advanced ? <p className="text-xs text-[var(--muted)] sm:col-span-2">Format actuel : <span className="font-mono">{item.template}</span>. Les choix ci-dessous le remplaceront.</p> : null}
        <label className="space-y-1 text-sm" htmlFor={`${id}-prefix`}>
          <span className="text-xs font-medium text-[var(--muted)]">Préfixe</span>
          <Input id={`${id}-prefix`} name="prefix" value={parts.prefix} maxLength={12} autoComplete="off" spellCheck={false} className="font-mono uppercase" onChange={(event) => update({ prefix: event.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() })} />
        </label>
        <label className="space-y-1 text-sm" htmlFor={`${id}-separator`}>
          <span className="text-xs font-medium text-[var(--muted)]">Séparateur</span>
          <Select id={`${id}-separator`} name="separator" value={parts.separator} onChange={(event) => update({ separator: event.target.value as NumberingParts["separator"] })}>
            {NUMBERING_SEPARATORS.map((option) => <option key={option.label} value={option.value}>{option.label}</option>)}
          </Select>
        </label>
        <label className="space-y-1 text-sm" htmlFor={`${id}-year`}>
          <span className="text-xs font-medium text-[var(--muted)]">Année</span>
          <Select id={`${id}-year`} name="year" value={parts.year} onChange={(event) => update({ year: event.target.value as NumberingYear })}>
            <option value="AAAA">{today.slice(0, 4)} (4 chiffres)</option>
            <option value="AA">{today.slice(2, 4)} (2 chiffres)</option>
            <option value="none">Sans année</option>
          </Select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="month" checked={parts.month} disabled={parts.year === "none"} onChange={(event) => update({ month: event.target.checked })} className="h-4 w-4 accent-[#2454D8]" />
          <span>Ajouter le mois ({today.slice(5, 7)})</span>
        </label>
        <label className="space-y-1 text-sm" htmlFor={`${id}-padding`}>
          <span className="text-xs font-medium text-[var(--muted)]">Nombre de chiffres</span>
          <Select id={`${id}-padding`} name="padding" value={padding} onChange={(event) => setPadding(event.target.value)}>
            {[2, 3, 4, 5, 6, 7, 8].map((value) => <option key={value} value={value}>{value} ({"0".repeat(value - 1)}1)</option>)}
          </Select>
        </label>
        <label className="space-y-1 text-sm" htmlFor={`${id}-next`}>
          <span className="text-xs font-medium text-[var(--muted)]">Numéro de départ</span>
          <Input id={`${id}-next`} name="nextNumber" type="number" inputMode="numeric" min={1} value={next} onChange={(event) => setNext(event.target.value)} aria-invalid={forwardError ? true : undefined} />
        </label>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--primary-soft)] px-3 py-2 sm:col-span-2" aria-live="polite">
          <p className="text-[11px] font-medium text-[var(--muted)]">Aperçu</p>
          <p className="mt-0.5 break-all font-mono text-base font-semibold text-[#2454D8]" data-testid={`document-numbering-preview-${item.key}`}>{draft.preview ?? "—"}</p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">{resetPeriodLabel(draft.resetPeriod)}{item.lastDocumentNumber ? ` Dernier utilisé : ${item.lastDocumentNumber}.` : ""}</p>
        </div>
        {error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{error}</p> : null}
        {!sameSeries && !error ? <p className="text-xs text-[var(--muted)] sm:col-span-2">Un nouveau format démarre sa propre série. Les documents déjà émis gardent leur numéro.</p> : null}
        <label className="space-y-1 text-sm sm:col-span-2" htmlFor={`${id}-reason`}>
          <span className="text-xs font-medium text-[var(--muted)]">Motif du changement</span>
          <Input id={`${id}-reason`} name="reason" value={reason} maxLength={500} placeholder="Ex. : reprise de notre série 2025" onChange={(event) => setReason(event.target.value)} />
        </label>
        {state.error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{state.error}</p> : null}
        {state.success && state.message ? <p role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 sm:col-span-2"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{state.message}</p> : null}
        <div className="sm:col-span-2">
          <Button type="submit" className="w-full sm:w-auto" disabled={!canSubmit}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
        </div>
      </form>
    </details>
  );
}

/** Format et numéro de départ de chaque type de document (hors factures clients, réglées au-dessus). */
export function DocumentNumberingFormats({ data, saveAction, openKey }: { data: DocumentNumberingSettingsData; saveAction: SaveAction; openKey?: string }) {
  // Masqué tant que la migration n’est pas appliquée : les compteurs ci-dessous fonctionnent comme avant.
  if (!data.canEdit || !data.ready) return null;
  return (
    <Card data-testid="document-numbering-formats">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><ListOrdered className="h-4 w-4" aria-hidden="true" /></span>
          <div>
            <h2 className="text-sm font-semibold">Numérotation par type de document</h2>
            <p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">Préfixe, année, numéro de départ et nombre de chiffres, avec aperçu. Le compteur ne fait qu’avancer ; aucun numéro n’est attribué deux fois.</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {data.items.map((item) => <DocumentNumberingRow key={`${item.key}-${item.revision}`} item={item} today={data.today} saveAction={saveAction} open={item.key === openKey} />)}
        <p className="flex items-center gap-2 pt-1 text-xs text-[var(--muted)]"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />Chaque changement est enregistré dans le journal d’activité.</p>
      </CardContent>
    </Card>
  );
}
