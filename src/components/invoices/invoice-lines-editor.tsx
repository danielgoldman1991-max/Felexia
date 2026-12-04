"use client";

import { useRef, useState } from "react";
import { MoneyDisplay } from "@/components/erp/money-display";
import { ProductCombobox } from "@/components/sales/product-combobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, Td, Th } from "@/components/ui/table";
import { calculateInvoiceLine, calculateInvoiceTotals, createEmptyInvoiceLine, quantityDraftError } from "@/lib/invoice-calculations";
import { createExampleInvoiceLine, isDraftLineStarted, isPristineExampleLine } from "@/lib/invoice-example-line";
import { isIndivisibleUnit, normalizeIndivisibleQuantity } from "@/lib/sales-calculations";
import type { InvoiceLineFormValue, InvoiceProductOption } from "@/lib/invoice-types";
import { LINE_CALC_LABELS, LINE_CALC_MODES, computeCalcQuantity, describeLineCalc, normalizeLineCalc, usesDimensions, type LineCalcMode } from "@/lib/line-calculation";
import type { TaxRateForSalesSelect, UnitForSalesSelect } from "@/lib/sales-types";

export { isDraftLineStarted, isPristineExampleLine } from "@/lib/invoice-example-line";

type Props = {
  lines: InvoiceLineFormValue[];
  onChange: (lines: InvoiceLineFormValue[]) => void;
  products: InvoiceProductOption[];
  units: UnitForSalesSelect[];
  taxRates: TaxRateForSalesSelect[];
  fullAccess?: boolean;
  /** Prefill the draft editor with an editable example (first invoice only). */
  prefillExampleLine?: boolean;
  /**
   * Optional: receives the line being typed but not added yet (or null), plus
   * a plain-French reason when it cannot be used. Lets the parent form save it
   * with the invoice instead of silently ignoring it.
   */
  onPendingLineChange?: (pending: { line: InvoiceLineFormValue | null; error: string | null }) => void;
};

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export type PreparedDraftLine = { line: InvoiceLineFormValue; error: null } | { line: null; error: string };

/** Same checks as « Ajouter la ligne ». Exported for the parent form and tests. */
export function prepareDraftLine(draft: InvoiceLineFormValue, quantityText: string, units: UnitForSalesSelect[], taxRates: TaxRateForSalesSelect[]): PreparedDraftLine {
  let prepared = calculateInvoiceLine({ ...draft, quantity: Number(quantityText.replace(",", ".")) });
  if (prepared.mode === "product" && !prepared.product_id) return { line: null, error: "Sélectionnez un article ou un service." };
  if (!prepared.description.trim()) return { line: null, error: "Saisissez une description." };
  const calc = normalizeLineCalc(prepared as unknown as Record<string, unknown>, 1);
  if (!calc.ok) return { line: null, error: calc.error.replace("Ligne 1 : i", "I") };
  if (calc.quantity !== null) {
    prepared = calculateInvoiceLine({ ...prepared, ...calc.fields, quantity: calc.quantity });
    quantityText = String(calc.quantity);
  }
  if (quantityDraftError(quantityText)) return { line: null, error: "La quantité ne peut pas être négative." };
  if (!(Number(quantityText.replace(",", ".")) > 0)) return { line: null, error: "La quantité doit être supérieure à zéro." };
  if (isIndivisibleUnit(prepared, units) && !Number.isInteger(prepared.quantity)) return { line: null, error: "La quantité doit être entière pour l’unité U." };
  if (prepared.unit_price_ht < 0) return { line: null, error: "Le prix ne peut pas être négatif." };
  if (!prepared.tax_rate_id && taxRates.length > 0) {
    const fallback =
      taxRates.find((tax) => tax.is_default) ??
      taxRates.find((tax) => Number(tax.rate) === 20) ??
      taxRates[0];
    if (fallback) prepared = calculateInvoiceLine({ ...prepared, tax_rate_id: fallback.id, tax_rate: Number(fallback.rate) });
  }
  return { line: { ...prepared, id: `temp-${Date.now()}-${Math.random().toString(36).slice(2)}` }, error: null };
}

export function InvoiceLinesEditor({ lines, onChange, products, units, taxRates, fullAccess = false, prefillExampleLine = false, onPendingLineChange }: Props) {
  function emptyLine() {
    const tax = taxRates.find((item) => item.is_default) ?? taxRates.find((item) => Number(item.rate) === 20) ?? taxRates[0];
    return calculateInvoiceLine({ ...createEmptyInvoiceLine(), mode: fullAccess ? "product" : "free", tax_rate_id: tax?.id ?? "", tax_rate: Number(tax?.rate ?? 0) });
  }
  const [draft, setDraftState] = useState<InvoiceLineFormValue>(() => (
    prefillExampleLine ? createExampleInvoiceLine(taxRates, fullAccess ? "product" : "free") : emptyLine()
  ));
  const [quantityText, setQuantityTextState] = useState("1");
  const [dims, setDims] = useState({ width: "", height: "", count: "1" });

  function report(nextDraft: InvoiceLineFormValue, nextQuantityText: string) {
    if (!onPendingLineChange) return;
    if (!isDraftLineStarted(nextDraft, nextQuantityText)) return onPendingLineChange({ line: null, error: null });
    onPendingLineChange(prepareDraftLine(nextDraft, nextQuantityText, units, taxRates));
  }
  function setDraft(nextDraft: InvoiceLineFormValue, nextQuantityText = quantityText) {
    setDraftState(nextDraft);
    report(nextDraft, nextQuantityText);
  }
  function setQuantityText(nextQuantityText: string) {
    setQuantityTextState(nextQuantityText);
    report(draft, nextQuantityText);
  }
  const [error, setError] = useState<string | null>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const totals = calculateInvoiceTotals(lines);
  const indivisible = isIndivisibleUnit(draft, units);

  function update(next: InvoiceLineFormValue, nextQuantityText = quantityText) {
    setDraft(calculateInvoiceLine(next), nextQuantityText);
  }

  function handleProductChange(productId: string) {
    const product = products.find((item) => item.id === productId);
    if (!product) return update({ ...draft, product_id: "", product_name: "" });
    const unit = units.find((item) => item.id === product.unit_id);
    const taxRate = taxRates.find((tax) => tax.id === product.tax_rate_id);
    setDraft(calculateInvoiceLine({
      ...draft,
      mode: "product",
      product_id: product.id,
      product_name: product.name,
      description: product.description?.trim() || product.name,
      unit_id: product.unit_id ?? "",
      unit_name: unit?.symbol ?? unit?.name ?? "",
      unit_price_ht: Number(product.sale_price_ht ?? 0),
      tax_rate_id: taxRate?.id ?? "",
      tax_rate: Number(taxRate?.rate ?? product.tax_rate_value ?? 0),
      quantity: 1,
      discount_rate: 0,
    }));
    setError(null);
  }

  const calcMode: LineCalcMode = draft.calc_mode ?? "unit";
  const dimensional = usesDimensions(calcMode);

  function parseDim(value: string) {
    const number = Number(value.replace(",", "."));
    return value.trim() && Number.isFinite(number) ? number : null;
  }

  function changeCalcMode(mode: LineCalcMode) {
    const unitLabel = LINE_CALC_LABELS[mode].unit;
    const previousLabel = LINE_CALC_LABELS[calcMode].unit;
    const unitName = mode === "unit" ? (draft.unit_name === previousLabel ? "" : draft.unit_name) : unitLabel;
    const next = { ...draft, calc_mode: mode === "unit" ? null : mode, calc_width: null, calc_height: null, calc_count: null, unit_id: mode === "unit" ? draft.unit_id : "", unit_name: unitName };
    setDims({ width: "", height: "", count: "1" });
    update(next);
    setError(null);
  }

  function changeDims(nextDims: typeof dims) {
    setDims(nextDims);
    const fields = { calc_mode: calcMode, calc_width: parseDim(nextDims.width), calc_height: calcMode === "area" ? parseDim(nextDims.height) : null, calc_count: parseDim(nextDims.count) };
    const quantity = computeCalcQuantity(fields);
    const text = quantity === null ? "" : String(quantity);
    setQuantityTextState(text);
    update({ ...draft, ...fields, quantity: quantity ?? 0 }, text);
  }

  function addLine() {
    if (isPristineExampleLine(draft, quantityText)) {
      return setError("Indiquez un prix pour ajouter la ligne, ou remplacez la description d’exemple.");
    }
    const prepared = prepareDraftLine(draft, quantityText, units, taxRates);
    if (prepared.error !== null) return setError(prepared.error);
    onChange([...lines, prepared.line]);
    setDraftState(emptyLine());
    setQuantityTextState("1");
    setDims({ width: "", height: "", count: "1" });
    onPendingLineChange?.({ line: null, error: null });
    setError(null);
  }

  return (
    <div className="erp-form-line-editor space-y-4">
      <div className="erp-form-line-entry rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold">Ajouter une ligne</p>
          <span className="text-xs text-[var(--muted)]">{quantityDraftError(quantityText) ? <span className="text-red-700">La quantité ne peut pas être négative.</span> : <>Total de la ligne : <MoneyDisplay value={draft.total_ttc} /></>}</span>
        </div>
        {fullAccess ? <div className="mb-3 flex flex-wrap gap-3">
          <label className="flex w-full min-w-0 flex-col gap-1 text-xs sm:w-48">
            <span className="font-medium text-[var(--muted)]">Type de ligne</span>
            <Select className="w-full" value={draft.mode} onChange={(event) => {
              const mode = event.target.value as InvoiceLineFormValue["mode"];
              if (mode === "free") {
                setDraft(calculateInvoiceLine({ ...createEmptyInvoiceLine(), mode: "free" }));
                requestAnimationFrame(() => descriptionRef.current?.focus());
              } else update({ ...draft, mode: "product", product_id: "", product_name: "" });
            }}>
              <option value="product">Article/service</option>
              <option value="free">Ligne libre</option>
            </Select>
          </label>
          <label className="flex min-w-0 flex-1 basis-52 flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Article / Service</span>
            <ProductCombobox products={products} value={draft.product_id} onChange={handleProductChange} disabled={draft.mode === "free"} />
          </label>
        </div> : <div className="mb-3 space-y-3"><p className="text-sm text-[var(--muted)]">Décrivez ce que vous facturez, indiquez la quantité, le prix et la TVA.</p><details className="rounded-lg border border-[var(--border)] p-3"><summary className="cursor-pointer text-sm font-medium">Depuis mon catalogue (facultatif)</summary><div className="mt-3"><ProductCombobox products={products} value={draft.product_id} onChange={handleProductChange} /></div><p className="mt-2 text-xs text-[var(--muted)]">L’article préremplit la ligne. Vous pouvez adapter la description et le prix.</p></details></div>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col gap-1 text-xs lg:col-span-2">
            <span className="font-medium text-[var(--muted)]">Description</span>
            <Input ref={descriptionRef} value={draft.description} onChange={(event) => update({ ...draft, description: event.target.value })} placeholder="Ex. : Prestation de conseil" className={isPristineExampleLine(draft, quantityText) ? "text-[var(--muted)]" : undefined} />
          </label>
          {fullAccess ? <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Unité</span>
            <Select value={draft.unit_id} onChange={(event) => {
              const unit = units.find((item) => item.id === event.target.value);
              const next = { ...draft, unit_id: event.target.value, unit_name: unit?.symbol ?? unit?.name ?? "" };
              update({ ...next, quantity: isIndivisibleUnit(next, units) && next.quantity >= 1 ? normalizeIndivisibleQuantity(next.quantity) : next.quantity });
            }}>
              <option value="">--</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.symbol}</option>)}
            </Select>
          </label> : null}
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Calcul</span>
            <Select value={calcMode} data-testid="line-calc-mode" onChange={(event) => changeCalcMode(event.target.value as LineCalcMode)}>
              {LINE_CALC_MODES.map((mode) => <option key={mode} value={mode}>{LINE_CALC_LABELS[mode].label}</option>)}
            </Select>
          </label>
          {dimensional ? <>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-[var(--muted)]">{calcMode === "area" ? "Largeur (m)" : "Longueur (m)"}</span>
              <Input type="text" inputMode="decimal" data-testid="line-calc-width" value={dims.width} onChange={(event) => changeDims({ ...dims, width: event.target.value })} placeholder="Ex. : 2,50" />
            </label>
            {calcMode === "area" ? <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-[var(--muted)]">Hauteur (m)</span>
              <Input type="text" inputMode="decimal" data-testid="line-calc-height" value={dims.height} onChange={(event) => changeDims({ ...dims, height: event.target.value })} placeholder="Ex. : 1,20" />
            </label> : null}
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium text-[var(--muted)]">Nombre</span>
              <Input type="text" inputMode="decimal" data-testid="line-calc-count" value={dims.count} onChange={(event) => changeDims({ ...dims, count: event.target.value })} />
            </label>
          </> : null}
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Prix HT{calcMode !== "unit" ? ` / ${LINE_CALC_LABELS[calcMode].unit}` : ""}</span>
            <Input type="number" min="0" step="0.01" value={draft.unit_price_ht === 0 ? "" : draft.unit_price_ht} onChange={(event) => update({ ...draft, unit_price_ht: toNumber(event.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">{LINE_CALC_LABELS[calcMode].quantityLabel}</span>
            <Input type="text" inputMode="decimal" data-testid="line-quantity" value={quantityText} readOnly={dimensional} aria-readonly={dimensional} className={dimensional ? "bg-[var(--surface-muted,#F3F6FB)] font-semibold" : undefined} onChange={(event) => {
              const raw = event.target.value;
              setQuantityText(raw);
              if (quantityDraftError(raw)) {
                setError("La quantité ne peut pas être négative.");
                return;
              }
              setError(null);
              if (raw.trim() === "" || raw.endsWith(".") || raw.endsWith(",")) return;
              const quantity = toNumber(raw.replace(",", "."));
              update({ ...draft, quantity: indivisible && quantity >= 1 ? normalizeIndivisibleQuantity(quantity) : quantity }, raw);
            }} />
          </label>
          {fullAccess ? <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Remise %</span>
            <Input type="number" min="0" max="100" step="0.01" value={draft.discount_rate} onChange={(event) => update({ ...draft, discount_rate: toNumber(event.target.value) })} />
          </label> : null}
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-[var(--muted)]">TVA</span>
            <Select value={draft.tax_rate_id} onChange={(event) => {
              const taxRate = taxRates.find((tax) => tax.id === event.target.value);
              update({ ...draft, tax_rate_id: event.target.value, tax_rate: Number(taxRate?.rate ?? 0) });
            }}>
              {taxRates.length === 0 ? <option value="">0 %</option> : null}
              {taxRates.map((taxRate) => <option key={taxRate.id} value={taxRate.id}>{taxRate.name}</option>)}
            </Select>
          </label>
        </div>
        {dimensional && describeLineCalc(draft) ? <p className="mt-3 text-xs text-[var(--muted)]" data-testid="line-calc-preview">Calcul : <span className="font-semibold text-[var(--foreground)]">{describeLineCalc(draft)}</span></p> : null}
        {error ? <p className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" onClick={addLine}>Ajouter la ligne</Button>
          {onPendingLineChange ? <span className="text-xs text-[var(--muted)]">Une seule ligne ? Pas besoin de cliquer ici : elle sera ajoutée à l’enregistrement de la facture.</span> : null}
        </div>
      </div>

      <Table>
        <thead>
          <tr><Th>#</Th>{fullAccess ? <><Th>Origine</Th><Th>Produit</Th></> : null}<Th>Description</Th><Th>Quantité</Th>{fullAccess ? <Th>Unité</Th> : null}<Th>Prix HT</Th>{fullAccess ? <Th>Remise</Th> : null}<Th>Total HT</Th><Th>TVA</Th><Th>Total TTC</Th><Th>Actions</Th></tr>
        </thead>
        <tbody>
          {lines.length === 0 ? (
            <tr><td colSpan={fullAccess ? 12 : 8} className="border-t border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--muted)]">Les lignes de la facture apparaîtront ici.</td></tr>
          ) : lines.map((line, index) => (
            <tr key={line.id}>
              <Td>{index + 1}</Td>{fullAccess ? <><Td>{line.source_label || "-"}</Td><Td>{line.product_name || "Ligne libre"}</Td></> : null}<Td>{line.description}</Td><Td>{line.quantity}{describeLineCalc(line) ? <span className="block text-[11px] text-[var(--muted)]">{describeLineCalc(line)}</span> : null}</Td>{fullAccess ? <Td>{line.unit_name || "-"}</Td> : null}
              <Td><MoneyDisplay value={line.unit_price_ht} /></Td>{fullAccess ? <Td>{line.discount_rate > 0 ? `${line.discount_rate}%` : "-"}</Td> : null}<Td><MoneyDisplay value={line.subtotal_ht} /></Td><Td>{`${line.tax_rate}%`}</Td><Td><MoneyDisplay value={line.total_ttc} /></Td>
              <Td><Button type="button" variant="ghost" aria-label={`Supprimer la ligne ${index + 1}`} onClick={() => onChange(lines.filter((item) => item.id !== line.id))}>Supprimer</Button></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="flex justify-end">
        <div className="erp-form-summary flex flex-wrap justify-end gap-x-6 gap-y-2 text-sm">
          <span>Total HT : <MoneyDisplay value={totals.subtotal_ht} /></span>
          <span>Total TVA : <MoneyDisplay value={totals.tax_total} /></span>
          <span className="font-semibold">Total TTC : <MoneyDisplay value={totals.total_ttc} /></span>
        </div>
      </div>
    </div>
  );
}
