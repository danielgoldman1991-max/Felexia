// Suivi des encaissements : calculs purs, rendu serveur et règles de navigation. Aucune donnée réelle, aucun réseau.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CollectionsBoardView } from "../src/components/collections/collections-board";
import { buildCollectionsBoard, collectHref, filterCollectionsRows, type CollectionsBoardInvoice } from "../src/lib/sales/collections-board";
import { isOperatorPathAllowed } from "../src/lib/auth/operator-access";
import { getLaunchDestination } from "../src/lib/launch-profile";
import { lightSections, sections } from "../src/components/layout/sidebar-data";

let checks = 0;
function check(condition: unknown, message: string) {
  assert.ok(condition, `ÉCHEC : ${message}`);
  checks += 1;
  console.log(`ok   ${message}`);
}

const base = { invoiceDate: "2026-11-01", status: "validated", paymentStatus: "unpaid" } as const;
const invoices: CollectionsBoardInvoice[] = [
  { ...base, id: "a", number: "FA-2026-0001", customer: "Atelier Test Fictif", dueDate: "2026-11-15", total: 1200, paid: 0, remaining: 1200 },
  { ...base, id: "b", number: "FA-2026-0002", customer: "Boulangerie Démo", dueDate: "2026-12-20", status: "partially_paid", paymentStatus: "partial", total: 3000.1, paid: 1000.05, remaining: 2000.05 },
  { ...base, id: "c", number: "FA-2026-0003", customer: "Café Exemple", dueDate: "2026-11-30", status: "paid", paymentStatus: "paid", total: 500, paid: 500, remaining: 0 },
  { ...base, id: "d", number: "FA-2026-0004", customer: "Brouillon Client", dueDate: null, status: "draft", total: 900, paid: 0, remaining: 900 },
  { ...base, id: "e", number: "FA-2026-0005", customer: "Annulée SARL", dueDate: null, status: "cancelled", total: 700, paid: 100, remaining: 600 },
  { ...base, id: "f", number: "FA-2026-0006", customer: "Dépôt Sans Échéance", dueDate: null, status: "partially_paid", paymentStatus: "partial", total: 250, paid: 50, remaining: 200 },
];
const board = buildCollectionsBoard(invoices, "2026-12-04");

check(board.totals.collected === 1550.05, "total encaissé = somme des règlements hors brouillons et annulées");
check(board.totals.outstanding === 3400.05, "reste à recouvrer = somme des restes ouverts");
check(board.totals.partialRemaining === 2200.05, "reste sur partiels = restes des factures partiellement réglées");
check(board.counts.open === 3 && board.counts.partial === 2 && board.counts.overdue === 1, "compteurs : 3 ouvertes, 2 partielles, 1 en retard");
check(!board.balances.some((row) => ["c", "d", "e"].includes(row.id)), "factures soldées, brouillons et annulées exclues de la liste");
check(board.balances[0].id === "a" && board.balances[0].overdueDays === 19, "la facture la plus en retard apparaît en premier");
check(board.balances.at(-1)?.id === "f", "les factures sans échéance passent en dernier");
check(board.partials.map((row) => row.id).join(",") === "b,f", "onglet partiels : seulement les factures partiellement réglées");
check(Math.abs(board.partials[0].paidRatio - 1000.05 / 3000.1) < 1e-6, "barre de progression = part déjà payée");
check(buildCollectionsBoard([], "2026-12-04").totals.outstanding === 0, "aucune facture : totaux à zéro");
check(filterCollectionsRows(board.balances, "boulangerie").length === 1 && filterCollectionsRows(board.balances, "0006").length === 1, "recherche par client ou numéro");
check(collectHref("b") === "/facturation/factures/b/paiement", "Encaisser ouvre l’écran de paiement existant");

const html = renderToStaticMarkup(createElement(CollectionsBoardView, { board, canCollect: true }));
for (const label of ["Total encaissé", "Reste à recouvrer", "Reste sur partiels", "Soldes restants", "Paiements partiels", "Encaisser"]) check(html.includes(label), `écran : « ${label} » affiché`);
check((html.match(/data-testid="collections-collect"/g) ?? []).length === 3, "un bouton Encaisser par facture ouverte");
check(html.includes('href="/facturation/factures/a/paiement"'), "lien Encaisser vers le paiement de la facture");
const readOnly = renderToStaticMarkup(createElement(CollectionsBoardView, { board, canCollect: false }));
check(!readOnly.includes("collections-collect"), "profil en lecture seule : pas de bouton Encaisser");
check(!/automatique|conforme DGI|OCR/i.test(html + readFileSync("src/app/facturation/encaissements/page.tsx", "utf8")), "aucun mot interdit dans l’interface");

check(getLaunchDestination("/facturation/encaissements") === null, "ESSENTIEL peut ouvrir le suivi des encaissements");
check(isOperatorPathAllowed("/facturation/encaissements"), "un opérateur peut ouvrir le suivi des encaissements");
check([...sections, ...lightSections].filter((section) => section.items?.some((item) => item.href === "/facturation/encaissements")).length === 2, "entrée de menu dans les deux navigations");
const page = readFileSync("src/app/facturation/encaissements/page.tsx", "utf8");
check(!/\.(insert|update|upsert|delete|rpc)\(/.test(page), "la page ne fait que lire les factures");

console.log(`\n${checks} contrôles PR B réussis.`);
