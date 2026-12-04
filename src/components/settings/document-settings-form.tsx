"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { updateDocumentSettingsAction, type DocState } from "@/lib/actions/documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { amountInWordsSentence } from "@/lib/amount-in-words";
import {
  DOCUMENT_COLUMNS,
  DOCUMENT_THEMES,
  LOGO_HEIGHT_PRESETS,
  VAT_RATE_CHOICES,
  WATERMARK_MODES,
  clampLogoHeight,
  logoFrameSize,
  normalizeHexColor,
  readableTextOn,
  toDocumentPresentation,
  type DocumentColumnKey,
  type WatermarkMode,
} from "@/lib/document-presentation";

const initialState: DocState = { error: null, success: false };
const textareaClass = "w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[rgb(36_84_216_/_16%)]";
const labelClass = "mb-1 block text-xs font-medium text-[var(--secondary)]";

function ColorField({ label, name, value, onChange }: { label: string; name: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const shown = draft === value || normalizeHexColor(draft) ? draft : value;
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
      <label className={labelClass} htmlFor={`${name}-text`}>{label}</label>
      <div className="flex items-center gap-2">
        <input aria-label={`${label} (sélecteur)`} type="color" value={value} onChange={(event) => { setDraft(event.target.value.toUpperCase()); onChange(event.target.value.toUpperCase()); }} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-white p-1" />
        <Input id={`${name}-text`} value={shown} inputMode="text" maxLength={7} onChange={(event) => { const next = event.target.value.toUpperCase(); setDraft(next); const valid = normalizeHexColor(next); if (valid) onChange(valid); }} className="font-mono" />
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

export function DocumentSettingsForm({
  settings,
  canEdit,
  companyName = "Votre entreprise",
  logoUrl = null,
}: {
  settings: Record<string, unknown> | null;
  canEdit: boolean;
  companyName?: string;
  logoUrl?: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateDocumentSettingsAction, initialState);
  const s = settings ?? {};
  const initial = toDocumentPresentation(settings);
  const [themeKey, setThemeKey] = useState(initial.themeKey);
  const [titleColor, setTitleColor] = useState(initial.titleColor);
  const [headerColor, setHeaderColor] = useState(initial.tableHeaderColor);
  const [headerText, setHeaderText] = useState(initial.tableHeaderTextColor);
  const [watermarkMode, setWatermarkMode] = useState<WatermarkMode>(initial.watermarkMode);
  const [watermarkText, setWatermarkText] = useState(initial.watermarkText ?? "");
  const [opacity, setOpacity] = useState(initial.watermarkOpacity);
  const [logoHeight, setLogoHeight] = useState(initial.logoHeight);
  const [columns, setColumns] = useState(initial.columns);
  const [amountWords, setAmountWords] = useState(initial.showAmountInWords);
  const [stamp, setStamp] = useState(initial.showStampSignature);
  const [stampLabel, setStampLabel] = useState(initial.stampSignatureLabel);

  if (!canEdit) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-[var(--muted)]">
            Vous n&apos;avez pas les droits nécessaires pour modifier ces paramètres.
          </p>
        </CardContent>
      </Card>
    );
  }

  const pickTheme = (key: string) => {
    const theme = DOCUMENT_THEMES.find((item) => item.key === key) ?? DOCUMENT_THEMES[0];
    setThemeKey(theme.key);
    setTitleColor(theme.color);
    setHeaderColor(theme.color);
    setHeaderText(readableTextOn(theme.color));
  };
  const previewColumns = (["unit", "unit_price", "tax_rate", "total_ht"] as DocumentColumnKey[]).filter((key) => columns[key]);

  return (
    <form className="erp-form space-y-4" action={formAction} data-testid="document-settings-form">
      <Card>
        <CardHeader>
          <h2 className="font-semibold">Numérotation des documents</h2>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-sm leading-6 text-[var(--muted)]">Préfixe, année, numéro de départ et nombre de zéros de chaque type de document.</p>
          <Button variant="secondary" asChild><Link href="/parametres/numerotation">Gérer la numérotation</Link></Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Thème de couleur et style des tableaux</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">Couleur des titres et des en-têtes de tableau de vos factures et devis.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <input type="hidden" name="pdf_theme" value={themeKey} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Thème de couleur">
            {DOCUMENT_THEMES.map((theme) => {
              const active = theme.key === themeKey;
              return (
                <button key={theme.key} type="button" role="radio" aria-checked={active} onClick={() => pickTheme(theme.key)}
                  className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition ${active ? "border-[var(--primary)] bg-[var(--primary-soft)]" : "border-[var(--border)] bg-white"}`}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: theme.color }}>{active ? <Check className="h-4 w-4 text-white" aria-hidden="true" /> : null}</span>
                  <span className="min-w-0 truncate">{theme.label}</span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <ColorField label="Couleur principale (titres)" name="primary_color" value={titleColor} onChange={setTitleColor} />
            <ColorField label="Fond d’en-tête de tableau" name="table_header_color" value={headerColor} onChange={setHeaderColor} />
            <ColorField label="Texte d’en-tête de tableau" name="table_header_text_color" value={headerText} onChange={setHeaderText} />
          </div>
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white" data-testid="pdf-table-preview">
            <p className="border-b border-[var(--border-subtle)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">Aperçu du tableau PDF</p>
            <div className="p-3">
              <p className="text-base font-bold" style={{ color: titleColor }}>FACTURE</p>
              <table className="mt-2 w-full border-collapse text-[11px]">
                <thead>
                  <tr style={{ background: headerColor, color: headerText }}>
                    <th className="px-2 py-1.5 text-left">Désignation</th>
                    {previewColumns.includes("unit") ? <th className="px-2 py-1.5 text-left">Unité</th> : null}
                    {previewColumns.includes("unit_price") ? <th className="px-2 py-1.5 text-right">P.U. HT</th> : null}
                    {previewColumns.includes("tax_rate") ? <th className="px-2 py-1.5 text-right">TVA</th> : null}
                    {previewColumns.includes("total_ht") ? <th className="px-2 py-1.5 text-right">Total HT</th> : null}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <td className="px-2 py-1.5">Prestation &amp; fourniture</td>
                    {previewColumns.includes("unit") ? <td className="px-2 py-1.5">u</td> : null}
                    {previewColumns.includes("unit_price") ? <td className="px-2 py-1.5 text-right">1 000,00</td> : null}
                    {previewColumns.includes("tax_rate") ? <td className="px-2 py-1.5 text-right">20 %</td> : null}
                    {previewColumns.includes("total_ht") ? <td className="px-2 py-1.5 text-right">1 000,00</td> : null}
                  </tr>
                </tbody>
              </table>
              {amountWords ? <p className="mt-2 border-l-2 pl-2 text-[11px] italic text-[var(--muted)]" style={{ borderColor: titleColor }}>{amountInWordsSentence(1200, "MAD")}</p> : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Logo, filigrane et identité visuelle</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">Taille du logo sur vos PDF, puis filigrane centré et discret derrière le contenu de chaque page.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className={labelClass} id="pdf-logo-size-label">Taille du logo sur le PDF</p>
            <p className="mb-2 text-xs text-[var(--muted)]">Les proportions de votre fichier sont conservées. Le logo se change dans <Link className="font-semibold text-[var(--primary)] underline" href="/parametres/entreprise">Entreprise</Link>.</p>
            <input type="hidden" name="pdf_logo_height" value={logoHeight} />
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="pdf-logo-size-label">
              {LOGO_HEIGHT_PRESETS.map((preset) => (
                <button key={preset.key} type="button" role="radio" aria-checked={logoHeight === preset.height} onClick={() => setLogoHeight(preset.height)}
                  className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${logoHeight === preset.height ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]" : "border-[var(--border)] bg-white"}`}>{preset.label}</button>
              ))}
            </div>
            <label className={`${labelClass} mt-3`} htmlFor="pdf_logo_height_slider">Hauteur : {logoHeight} px</label>
            <input id="pdf_logo_height_slider" type="range" min={32} max={96} step={1} value={logoHeight} aria-valuemin={32} aria-valuemax={96} aria-valuenow={logoHeight} aria-valuetext={`${logoHeight} pixels`} onChange={(event) => setLogoHeight(clampLogoHeight(event.target.value))} className="w-full accent-[var(--primary)]" data-testid="pdf-logo-height" />
            <div className="relative mt-2 overflow-hidden rounded-xl border border-[var(--border)] bg-white p-3" data-testid="pdf-logo-preview">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">Aperçu sur le document</p>
              <div className="mt-2 flex items-start gap-3">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="" className="object-contain object-left" style={{ height: logoFrameSize(logoHeight).height, width: logoFrameSize(logoHeight).width, maxWidth: "45%" }} />
                ) : (
                  <span className="flex shrink-0 items-center justify-center rounded-lg border border-[#dce3ed] bg-[#edf2ff] font-bold text-[#2454D8]" style={{ height: Math.round(logoHeight * 0.9), width: Math.round(logoHeight * 0.9), fontSize: Math.round(logoHeight * 0.32) }} aria-hidden="true">{companyName.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "E"}</span>
                )}
                <div className="min-w-0 pt-0.5">
                  <p className="text-sm font-semibold text-[#14213d]">{companyName}</p>
                  <p className="text-[11px] text-[var(--muted)]">{logoUrl ? "Ajustez la taille, les proportions restent les mêmes." : "Ajoutez un logo dans Entreprise pour le voir ici à l’échelle."}</p>
                </div>
              </div>
            </div>
          </div>
          <input type="hidden" name="watermark_mode" value={watermarkMode} />
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Filigrane">
            {WATERMARK_MODES.map((mode) => (
              <button key={mode.key} type="button" role="radio" aria-checked={watermarkMode === mode.key} onClick={() => setWatermarkMode(mode.key)}
                className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${watermarkMode === mode.key ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]" : "border-[var(--border)] bg-white"}`}>{mode.label}</button>
            ))}
          </div>
          {watermarkMode === "text" ? (
            <div>
              <label className={labelClass} htmlFor="watermark_text">Texte du filigrane</label>
              <Input id="watermark_text" name="watermark_text" maxLength={40} value={watermarkText} onChange={(event) => setWatermarkText(event.target.value)} placeholder="Ex. : ORIGINAL" />
            </div>
          ) : <input type="hidden" name="watermark_text" value={watermarkText} />}
          {watermarkMode !== "none" ? (
            <div>
              <label className={labelClass} htmlFor="watermark_opacity">Opacité : {Math.round(opacity * 100)} %</label>
              <input id="watermark_opacity" name="watermark_opacity" type="range" min={0.02} max={0.3} step={0.01} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="w-full accent-[var(--primary)]" />
              <div className="relative mt-2 flex h-24 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-white">
                <span className="select-none text-3xl font-black tracking-widest" style={{ color: titleColor, opacity, transform: "rotate(-24deg)" }}>{watermarkMode === "text" ? (watermarkText || "ORIGINAL") : companyName}</span>
              </div>
            </div>
          ) : <input type="hidden" name="watermark_opacity" value={opacity} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Colonnes affichées</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">La désignation et la quantité restent toujours visibles.</p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {DOCUMENT_COLUMNS.map((column) => (
            <label key={column.key} className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-3 text-sm">
              <span>{column.label}</span>
              <input type="checkbox" name={`column_${column.key}`} checked={columns[column.key]} onChange={(event) => setColumns({ ...columns, [column.key]: event.target.checked })} className="h-5 w-5 accent-[var(--primary)]" />
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Pied de page et conditions de règlement</h2>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="invoice_terms">Conditions de règlement par défaut</label>
            <textarea id="invoice_terms" name="invoice_terms" defaultValue={String(s.invoice_terms ?? "")} rows={3} placeholder="Ex. : Paiement à 30 jours fin de mois par virement." className={`${textareaClass} h-20`} />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="legal_mentions">Mentions légales</label>
            <textarea id="legal_mentions" name="legal_mentions" defaultValue={String(s.legal_mentions ?? "")} rows={3} className={`${textareaClass} h-20`} />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="footer_note">Notes et mention de bas de page</label>
            <textarea id="footer_note" name="footer_note" defaultValue={String(s.footer_note ?? "")} rows={2} maxLength={300} placeholder="Ex. : Société au capital de… · RIB…" className={`${textareaClass} h-16`} />
          </div>
          <div>
            <label className={labelClass} htmlFor="default_tax_rate">Taux de TVA proposé sur une nouvelle ligne</label>
            <select id="default_tax_rate" name="default_tax_rate" defaultValue={initial.defaultTaxRate === null ? "" : String(initial.defaultTaxRate)} className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-white px-3 text-sm">
              <option value="">Taux de l’article (inchangé)</option>
              {VAT_RATE_CHOICES.map((rate) => <option key={rate} value={rate}>{rate} %</option>)}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold">Affichage sur les documents</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="show_amount_in_words" checked={amountWords} onChange={(event) => setAmountWords(event.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
            Montant en lettres (« Arrêtée la présente facture à la somme de… »)
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="show_stamp_signature" checked={stamp} onChange={(event) => setStamp(event.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
            Emplacement cachet et signature
          </label>
          {stamp ? (
            <div className="pl-8">
              <label className={labelClass} htmlFor="stamp_signature_label">Libellé de l’emplacement</label>
              <Input id="stamp_signature_label" name="stamp_signature_label" maxLength={60} value={stampLabel} onChange={(event) => setStampLabel(event.target.value)} />
            </div>
          ) : <input type="hidden" name="stamp_signature_label" value={stampLabel} />}
          {/* ICE et RC restent toujours imprimés (mentions de l’article 145 du CGI) : valeurs conservées telles quelles. */}
          {s.show_ice !== false ? <input type="hidden" name="show_ice" value="on" /> : null}
          {s.show_rc !== false ? <input type="hidden" name="show_rc" value="on" /> : null}
        </CardContent>
      </Card>

      {state.success && (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
          {state.notice ?? "Paramètres documents enregistrés."}
        </p>
      )}
      {state.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {state.error}
        </p>
      )}

      <div className="erp-form-actions sticky bottom-0 flex justify-end bg-[var(--background)] py-3">
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending ? "Enregistrement..." : "Enregistrer les modifications"}
        </Button>
      </div>
    </form>
  );
}
