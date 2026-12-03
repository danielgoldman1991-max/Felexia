import { calculateInvoiceLine, createEmptyInvoiceLine } from "@/lib/invoice-calculations";
import type { InvoiceLineFormValue } from "@/lib/invoice-types";
import type { TaxRateForSalesSelect } from "@/lib/sales-types";

/** Editable example shown on a brand-new invoice when the organization has none yet. */
export const EXAMPLE_INVOICE_LINE_DESCRIPTION = "Prestation de conseil";

export function exampleLineTax(taxRates: TaxRateForSalesSelect[]) {
  return taxRates.find((item) => Number(item.rate) === 20) ?? taxRates.find((item) => item.is_default) ?? taxRates[0];
}

export function createExampleInvoiceLine(taxRates: TaxRateForSalesSelect[], mode: InvoiceLineFormValue["mode"] = "free"): InvoiceLineFormValue {
  const tax = exampleLineTax(taxRates);
  return calculateInvoiceLine({
    ...createEmptyInvoiceLine(),
    mode,
    description: EXAMPLE_INVOICE_LINE_DESCRIPTION,
    quantity: 1,
    unit_price_ht: 0,
    tax_rate_id: tax?.id ?? "",
    tax_rate: Number(tax?.rate ?? 20),
  });
}

/** Untouched example: description + qty 1 + empty price. Must not be saved or included in totals. */
export function isPristineExampleLine(draft: InvoiceLineFormValue, quantityText = "1"): boolean {
  return (
    draft.description.trim() === EXAMPLE_INVOICE_LINE_DESCRIPTION &&
    !draft.product_id &&
    Number(draft.unit_price_ht) === 0 &&
    Number(String(quantityText).replace(",", ".")) === 1 &&
    Number(draft.discount_rate ?? 0) === 0
  );
}

/** A draft counts as started once the user typed a description, picked an article or set a price — except the untouched example line. */
export function isDraftLineStarted(draft: InvoiceLineFormValue, quantityText = "1"): boolean {
  if (isPristineExampleLine(draft, quantityText)) return false;
  return Boolean(draft.description.trim() || draft.product_id || Number(draft.unit_price_ht) > 0);
}
