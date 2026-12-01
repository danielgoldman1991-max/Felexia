"use client";

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { setShopStaffSession } from "@/lib/shop/actions";

export type ShopStaffSession = { name: string; role: "cashier" | "server" | "manager" };

const STORAGE_KEY = "felexia-shop-staff-session";
const listeners = new Set<() => void>();
let ready = false;
let cachedRaw: string | null = null;
let cached: ShopStaffSession | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((listener) => listener());
}

function parseSession(raw: string | null): ShopStaffSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { name?: unknown; role?: unknown };
    const name = typeof parsed.name === "string" ? parsed.name.trim() : "";
    const role = parsed.role === "cashier" || parsed.role === "server" || parsed.role === "manager" ? parsed.role : null;
    if (!name || !role) return null;
    return { name, role };
  } catch {
    return null;
  }
}

function readSession(): ShopStaffSession | null {
  if (!ready || typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  cached = parseSession(raw);
  return cached;
}

function writeSession(next: ShopStaffSession | null) {
  const raw = next ? JSON.stringify(next) : null;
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
  void setShopStaffSession(next?.name ?? null, next?.role ?? null);
}

export function ShopStaffSessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    ready = true;
    cachedRaw = null;
    emit();
    const stored = readSession();
    if (stored) void setShopStaffSession(stored.name, stored.role);
  }, []);
  return children;
}

export function useShopStaffSession() {
  const session = useSyncExternalStore(subscribe, readSession, () => null);
  const setSession = useCallback((next: ShopStaffSession | null) => {
    writeSession(next);
  }, []);
  return { session, setSession };
}
