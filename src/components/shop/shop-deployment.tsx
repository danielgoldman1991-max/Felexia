"use client";

import { useSyncExternalStore } from "react";

type TillCart = { onTill: boolean; lines: number };

let tillCart: TillCart = { onTill: false, lines: 0 };
const tillListeners = new Set<() => void>();

export function setShopTillCart(lines: number | null) {
  tillCart = lines == null ? { onTill: false, lines: 0 } : { onTill: true, lines };
  tillListeners.forEach((listener) => listener());
}

function subscribeTill(listener: () => void) {
  tillListeners.add(listener);
  return () => tillListeners.delete(listener);
}

function readTill(): TillCart {
  return tillCart;
}

const SERVER_TILL: TillCart = { onTill: false, lines: 0 };

export function useShopTillCart(): TillCart {
  return useSyncExternalStore(subscribeTill, readTill, () => SERVER_TILL);
}
