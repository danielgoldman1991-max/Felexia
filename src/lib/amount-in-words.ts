// Montant en lettres imprimé sous les totaux. Séparé du partage WhatsApp : seul le serveur et
// l’aperçu des réglages en ont besoin, les vues de facture reçoivent la phrase déjà calculée.
import { amountInWords } from "@shop/core";

/** « Arrêtée la présente facture à la somme de : … » (dirhams uniquement). */
export function amountInWordsSentence(total: number, currency: string | null | undefined, documentLabel = "facture"): string | null {
  if ((currency || "MAD").toUpperCase() !== "MAD" || !Number.isFinite(total)) return null;
  const words = amountInWords(Math.round(total * 100), "fr");
  const capitalized = words.charAt(0).toUpperCase() + words.slice(1);
  return `Arrêtée la présente ${documentLabel} à la somme de : ${capitalized} toutes taxes comprises.`;
}
