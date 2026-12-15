import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { hmacSecretCandidates } from "@/lib/security/hmac-secret";

const COOKIE = "felexia_recovery";
const TTL_SECONDS = 600;

function signingSecrets() {
  return hmacSecretCandidates([process.env.RECOVERY_SIGNING_SECRET]);
}

function signature(payload: string) {
  const key = signingSecrets()[0];
  if (!key) throw new Error("Recovery signing configuration is unavailable");
  return createHmac("sha256", key).update(payload).digest("hex");
}

function signatures(payload: string) {
  const keys = signingSecrets();
  if (keys.length === 0) throw new Error("Recovery signing configuration is unavailable");
  return keys.map((key) => createHmac("sha256", key).update(payload).digest("hex"));
}

export async function allowPasswordRecovery(userId: string) {
  const payload = `${userId}.${Date.now()}`;
  (await cookies()).set(COOKIE, `${payload}.${signature(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: TTL_SECONDS,
  });
}

export async function canCompletePasswordRecovery(userId: string): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [id, timestamp, signed, extra] = value.split(".");
  const issuedAt = Number(timestamp);
  if (extra || id !== userId || !Number.isFinite(issuedAt) || issuedAt > Date.now() || Date.now() - issuedAt > TTL_SECONDS * 1000 || !/^[a-f0-9]{64}$/.test(signed ?? "")) return false;
  try {
    const expected = signatures(`${id}.${timestamp}`);
    return expected.some((value) => timingSafeEqual(Buffer.from(signed, "hex"), Buffer.from(value, "hex")));
  } catch { return false; }
}

export async function clearPasswordRecovery() {
  (await cookies()).delete(COOKIE);
}
