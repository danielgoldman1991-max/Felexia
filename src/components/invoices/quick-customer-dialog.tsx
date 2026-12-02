"use client";

import { useId, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { createCustomerQuick } from "@/lib/third-party-actions";
import type { InvoiceCustomerOption } from "@/lib/invoice-types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (customer: InvoiceCustomerOption) => void;
};

/**
 * « + Nouveau client » from inside the invoice form. It is rendered inside the
 * invoice <form>, so it uses no nested form and its inputs carry no `name`:
 * nothing here is submitted with the invoice.
 */
export function QuickCustomerDialog({ open, onOpenChange, onCreated }: Props) {
  const dialogId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [ice, setIce] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!open) return null;

  function close() {
    if (pending) return;
    setError(null);
    setDuplicate(false);
    setConfirmDuplicate(false);
    onOpenChange(false);
  }

  function save() {
    if (!name.trim()) {
      setError("Le nom du client est obligatoire.");
      nameRef.current?.focus();
      return;
    }
    setError(null);
    const formData = new FormData();
    formData.set("name", name.trim());
    if (phone.trim()) formData.set("phone", phone.trim());
    if (email.trim()) formData.set("email", email.trim());
    if (ice.trim()) formData.set("ice", ice.replace(/\D/g, ""));
    if (city.trim()) formData.set("city", city.trim());
    if (confirmDuplicate) formData.set("confirm_duplicate", "on");
    startTransition(async () => {
      const result = await createCustomerQuick(formData);
      if (!result.success) {
        setError(result.error);
        setDuplicate(Boolean(result.duplicate));
        return;
      }
      onCreated({ ...result.customer, types: ["customer"], primary_type: "customer" });
      setName(""); setPhone(""); setEmail(""); setIce(""); setCity("");
      setDuplicate(false); setConfirmDuplicate(false);
      onOpenChange(false);
    });
  }

  return (
    <FormDialog open={open} onDismiss={close} labelledBy={`${dialogId}-title`} describedBy={`${dialogId}-description`} pending={pending} initialFocusRef={nameRef} className="max-w-lg">
      <div className="erp-form-dialog__header flex items-start justify-between gap-4">
        <div>
          <h2 id={`${dialogId}-title`} className="text-lg font-semibold">Nouveau client</h2>
          <p id={`${dialogId}-description`} className="mt-1 text-sm text-[var(--muted)]">
            Le nom suffit. Le client sera choisi dans votre facture, et vous pourrez compléter sa fiche plus tard.
          </p>
        </div>
        <Button type="button" variant="ghost" onClick={close} aria-label="Fermer" disabled={pending}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="erp-form-dialog__body space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Nom ou raison sociale *</span>
          <Input ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} autoComplete="organization" />
        </label>
        <details className="rounded-lg border border-[var(--border)] p-3">
          <summary className="cursor-pointer text-sm font-medium">Téléphone, e-mail, ICE, ville (facultatif)</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm"><span className="font-medium text-[var(--muted)]">Téléphone</span><Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium text-[var(--muted)]">E-mail</span><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium text-[var(--muted)]">ICE</span><Input inputMode="numeric" maxLength={15} value={ice} onChange={(event) => setIce(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium text-[var(--muted)]">Ville</span><Input value={city} onChange={(event) => setCity(event.target.value)} /></label>
          </div>
        </details>
        {error ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        {duplicate ? (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmDuplicate} onChange={(event) => setConfirmDuplicate(event.target.checked)} className="mt-1" />
            <span>Il s’agit bien d’un autre client : le créer quand même.</span>
          </label>
        ) : null}
      </div>

      <div className="erp-form-dialog__footer flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={close} disabled={pending}>Annuler</Button>
        <Button type="button" onClick={save} disabled={pending}>{pending ? "Enregistrement…" : "Créer et choisir ce client"}</Button>
      </div>
    </FormDialog>
  );
}
