import { createHash } from "node:crypto";

export function hashShopPin(organizationId: string, pin: string): string {
  return createHash("sha256").update(`${organizationId}:${pin}`).digest("hex");
}

export function isShopPin(value: string): boolean {
  return /^\d{4,6}$/.test(value);
}
