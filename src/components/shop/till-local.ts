"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { ShopLineDraft } from "@shop/core";

export type ShopModifier = { name: string; cents: number };
export type ShopDiscountPreset = { name: string; rate: number };
export type ParkedTicket = {
  id: string;
  name: string;
  lines: ShopLineDraft[];
  customerId: string;
  discount: string;
};

export const DEFAULT_MODIFIERS: ShopModifier[] = [
  { name: "Sans sucre", cents: 0 },
  { name: "Grand", cents: 200 },
];

export const DEFAULT_DISCOUNTS: ShopDiscountPreset[] = [
  { name: "5 %", rate: 5 },
  { name: "10 %", rate: 10 },
];

const listeners = new Set<() => void>();
let clientStoreReady = false;

/** localStorage is read only after hydration, so the server text and the first client text match. */
export function markShopLocalReady() {
  if (clientStoreReady || typeof window === "undefined") return;
  clientStoreReady = true;
  emitTillLocal();
}

export function useShopLocalValue<T>(read: () => T, serverValue: T): T {
  const value = useSyncExternalStore(
    subscribeTillLocal,
    () => (clientStoreReady ? read() : serverValue),
    () => serverValue,
  );
  useEffect(() => {
    markShopLocalReady();
  }, []);
  return value;
}

export function subscribeTillLocal(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitTillLocal() {
  listeners.forEach((listener) => listener());
}

const normalized = new Map<string, { raw: string | null; value: unknown }>();

function stable<T>(key: string, fallback: T, normalize: (value: unknown) => T): T {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(key);
  const hit = normalized.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let parsed: unknown = null;
  if (raw) {
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
  }
  const value = normalize(parsed);
  normalized.set(key, { raw, value });
  return value;
}

function writeJson(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  window.localStorage.setItem(key, raw);
  normalized.set(key, { raw, value });
  emitTillLocal();
}

export function favoriteKey(organizationId: string) {
  return `felexia-shop-fav:${organizationId}`;
}

const NO_IDS: string[] = [];

export function readFavorites(organizationId: string): string[] {
  return stable(favoriteKey(organizationId), NO_IDS, (value) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : NO_IDS);
}

export function writeFavorites(organizationId: string, ids: string[]) {
  writeJson(favoriteKey(organizationId), ids);
}

export function modifierKey(organizationId: string) {
  return `felexia-shop-modifiers:${organizationId}`;
}

export function readModifiers(organizationId: string): ShopModifier[] {
  return stable(modifierKey(organizationId), DEFAULT_MODIFIERS, (value) => {
    if (!Array.isArray(value)) return DEFAULT_MODIFIERS;
    const rows = value.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { name?: unknown; cents?: unknown };
      const name = typeof row.name === "string" ? row.name.trim() : "";
      const cents = Number(row.cents);
      if (!name || !Number.isFinite(cents)) return [];
      return [{ name, cents: Math.max(0, Math.round(cents)) }];
    });
    return rows;
  });
}

export function writeModifiers(organizationId: string, rows: ShopModifier[]) {
  writeJson(modifierKey(organizationId), rows);
}

export function discountKey(organizationId: string) {
  return `felexia-shop-discounts:${organizationId}`;
}

export function readDiscounts(organizationId: string): ShopDiscountPreset[] {
  return stable(discountKey(organizationId), DEFAULT_DISCOUNTS, (value) => {
    if (!Array.isArray(value)) return DEFAULT_DISCOUNTS;
    const rows = value.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { name?: unknown; rate?: unknown };
      const name = typeof row.name === "string" ? row.name.trim() : "";
      const rate = Number(row.rate);
      if (!name || !Number.isFinite(rate)) return [];
      return [{ name, rate }];
    });
    return rows;
  });
}

export function writeDiscounts(organizationId: string, rows: ShopDiscountPreset[]) {
  writeJson(discountKey(organizationId), rows);
}

export function parkedKey(organizationId: string) {
  return `felexia-shop-open:${organizationId}`;
}

const NO_TICKETS: ParkedTicket[] = [];

export function readParked(organizationId: string): ParkedTicket[] {
  return stable(parkedKey(organizationId), NO_TICKETS, (value) => {
    if (!Array.isArray(value)) return NO_TICKETS;
    return value.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Partial<ParkedTicket>;
      if (!row.id || !row.name || !Array.isArray(row.lines)) return [];
      return [{ id: row.id, name: row.name, lines: row.lines, customerId: row.customerId ?? "", discount: row.discount ?? "0" }];
    });
  });
}

export function writeParked(organizationId: string, rows: ParkedTicket[]) {
  writeJson(parkedKey(organizationId), rows);
}

export function tileColorKey(organizationId: string) {
  return `felexia-shop-colors:${organizationId}`;
}

const NO_COLORS: Record<string, string> = {};

export function readTileColors(organizationId: string): Record<string, string> {
  return stable(tileColorKey(organizationId), NO_COLORS, (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return NO_COLORS;
    return Object.fromEntries(Object.entries(value).filter((entry) => typeof entry[1] === "string" && /^#[0-9a-fA-F]{6}$/.test(entry[1])));
  });
}

export function writeTileColor(organizationId: string, id: string, color: string) {
  const current = { ...readTileColors(organizationId), [id]: color };
  writeJson(tileColorKey(organizationId), current);
}

export function cashSuggestions(dueCentimes: number): number[] {
  if (dueCentimes <= 0) return [0];
  const steps = [1000, 2000, 5000, 10000, 20000];
  const values = [dueCentimes, ...steps.map((step) => Math.ceil(dueCentimes / step) * step)];
  return [...new Set(values)];
}
