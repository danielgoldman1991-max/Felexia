"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HandCoins, Search, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/format";
import { collectHref, filterCollectionsRows, type CollectionsBoard, type CollectionsBoardRow } from "@/lib/sales/collections-board";
import { cn } from "@/lib/utils";

type Tab = "balances" | "partials";

function formatDate(value: string | null) {
  if (!value) return "Sans échéance";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function SummaryCard({ label, value, hint, tone }: { label: string; value: number; hint: string; tone: "success" | "warning" | "info" }) {
  const color = tone === "success" ? "text-[var(--success)]" : tone === "warning" ? "text-[var(--warning)]" : "text-[#2454D8]";
  return (
    <div className="min-w-0 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
      <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
      <p className={cn("mt-1 truncate text-lg font-semibold tabular-nums", color)} data-testid={`collections-${tone}`}>{formatMoney(value)}</p>
      <p className="mt-0.5 text-[11px] text-[var(--muted)]">{hint}</p>
    </div>
  );
}

function InvoiceCard({ row, canCollect }: { row: CollectionsBoardRow; canCollect: boolean }) {
  return (
    <li className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3" data-testid="collections-row">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/facturation/factures/${row.id}`} className="text-sm font-semibold text-[var(--foreground)] hover:underline">{row.number}</Link>
          <p className="truncate text-sm text-[var(--muted)]">{row.customer}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] text-[var(--muted)]">Reste à payer</p>
          <p className="text-base font-semibold tabular-nums">{formatMoney(row.remaining)}</p>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted,#EEF2F8)]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#2454D8]" style={{ width: `${Math.round(row.paidRatio * 100)}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
        <span>Payé {formatMoney(row.paid)} sur {formatMoney(row.total)}</span>
        <span className={row.overdueDays > 0 ? "font-medium text-[var(--danger)]" : undefined}>
          {row.overdueDays > 0 ? `En retard de ${row.overdueDays} j` : `Échéance ${formatDate(row.dueDate)}`}
        </span>
      </div>
      {canCollect ? (
        <Button asChild className="mt-3 w-full">
          <Link href={collectHref(row.id)} data-testid="collections-collect"><HandCoins className="h-4 w-4" />Encaisser</Link>
        </Button>
      ) : null}
    </li>
  );
}

export function CollectionsBoardView({ board, canCollect }: { board: CollectionsBoard; canCollect: boolean }) {
  const [tab, setTab] = useState<Tab>("balances");
  const [search, setSearch] = useState("");
  const rows = useMemo(() => filterCollectionsRows(tab === "balances" ? board.balances : board.partials, search), [board, tab, search]);
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "balances", label: "Soldes restants", count: board.counts.open },
    { key: "partials", label: "Paiements partiels", count: board.counts.partial },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1"><SummaryCard label="Total encaissé" value={board.totals.collected} hint="Règlements reçus sur vos factures" tone="success" /></div>
        <SummaryCard label="Reste à recouvrer" value={board.totals.outstanding} hint={`${board.counts.open} facture${board.counts.open > 1 ? "s" : ""} ouverte${board.counts.open > 1 ? "s" : ""}`} tone="info" />
        <SummaryCard label="Reste sur partiels" value={board.totals.partialRemaining} hint={`${board.counts.partial} paiement${board.counts.partial > 1 ? "s" : ""} partiel${board.counts.partial > 1 ? "s" : ""}`} tone="warning" />
      </div>

      <div role="tablist" aria-label="Suivi des encaissements" className="grid grid-cols-2 gap-1 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-1">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              "rounded-[var(--radius-md)] px-3 py-2 text-sm font-semibold transition-colors",
              tab === item.key ? "bg-[#2454D8] text-white" : "text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            {item.label} <span className="tabular-nums opacity-80">({item.count})</span>
          </button>
        ))}
      </div>

      <label className="relative block">
        <span className="sr-only">Rechercher une facture ou un client</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Facture ou client" className="pl-9" />
      </label>

      {rows.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted)]">
          <WalletCards className="mx-auto mb-2 h-6 w-6" />
          {search ? "Aucune facture ne correspond à votre recherche." : tab === "balances" ? "Toutes vos factures sont réglées." : "Aucun paiement partiel en cours."}
        </div>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {rows.map((row) => <InvoiceCard key={row.id} row={row} canCollect={canCollect} />)}
        </ul>
      )}
    </div>
  );
}
