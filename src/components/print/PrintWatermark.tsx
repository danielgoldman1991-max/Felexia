import type { WatermarkMode } from "@/lib/document-presentation";

/** Filigrane centré derrière le contenu (logo ou texte). Opacité : variable --doc-watermark-opacity. */
export function PrintWatermark({ mode, text, logoUrl, fallback }: { mode: WatermarkMode; text: string | null; logoUrl: string | null; fallback: string }) {
  if (mode === "none") return null;
  if (mode === "logo" && logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <div className="print-watermark print-watermark-logo" aria-hidden="true"><img src={logoUrl} alt="" /></div>;
  }
  const label = (mode === "text" ? text : null) || fallback;
  if (!label) return null;
  return <div className="print-watermark print-watermark-text" aria-hidden="true"><span>{label}</span></div>;
}
