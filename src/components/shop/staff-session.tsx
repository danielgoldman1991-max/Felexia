"use client";

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { setShopStaffSession, setShopTillLock } from "@/lib/shop/actions";

export type ShopStaffSession = { name: string; role: "cashier" | "server" | "manager" };

type ShopTillState = { session: ShopStaffSession | null; locked: boolean };

const STORAGE_KEY = "felexia-shop-staff-session";
const SERVER_STATE: ShopTillState = { session: null, locked: false };
const listeners = new Set<() => void>();
let ready = false;
let cachedRaw: string | null = null;
let cached: ShopTillState = SERVER_STATE;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((listener) => listener());
}

function parseState(raw: string | null): ShopTillState {
  if (!raw) return SERVER_STATE;
  try {
    const parsed = JSON.parse(raw) as { name?: unknown; role?: unknown; locked?: unknown };
    const name = typeof parsed.name === "string" ? parsed.name.trim() : "";
    const role: ShopStaffSession["role"] | null = parsed.role === "cashier" || parsed.role === "server" || parsed.role === "manager" ? parsed.role : null;
    const session: ShopStaffSession | null = name && role ? { name, role } : null;
    return { session, locked: parsed.locked === true };
  } catch {
    return SERVER_STATE;
  }
}

function readState(): ShopTillState {
  if (!ready || typeof window === "undefined") return SERVER_STATE;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  cached = parseState(raw);
  return cached;
}

function persist(next: ShopTillState) {
  const raw = next.session || next.locked ? JSON.stringify({ ...next.session, locked: next.locked }) : null;
  try {
    if (raw) window.sessionStorage.setItem(STORAGE_KEY, raw);
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // A private window can refuse storage. The open page still shares the session.
  }
  ready = true;
  cachedRaw = raw;
  cached = next;
  emit();
}

export function ShopStaffSessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    ready = true;
    cachedRaw = null;
    emit();
    const stored = readState();
    if (stored.session) void setShopStaffSession(stored.session.name, stored.session.role);
    if (stored.locked) void setShopTillLock(true);
  }, []);
  return children;
}

export function useShopStaffSession() {
  const state = useSyncExternalStore(subscribe, readState, () => SERVER_STATE);
  const setSession = useCallback((next: ShopStaffSession | null) => {
    persist({ session: next, locked: false });
    void setShopStaffSession(next?.name ?? null, next?.role ?? null);
    void setShopTillLock(false);
  }, []);
  const lockTill = useCallback(() => {
    const current = readState();
    persist({ session: current.session, locked: true });
    void setShopTillLock(true);
  }, []);
  return { session: state.session, locked: state.locked, setSession, lockTill };
}
