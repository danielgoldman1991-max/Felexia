import { getClientIp, isRateLimited } from "@/lib/rate-limit";
import { isUnavailableError, jsonHeaders } from "@/lib/newsletter/http";
import { parseProQuoteBody, type ProQuoteLead } from "@/lib/pro-quote/validate";

const WINDOW_MS = 15 * 60 * 1000;

function json(status: number, body: unknown, extra?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { ...jsonHeaders, ...extra } });
}

function sameOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.origin !== origin) return false;
    const forwarded = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0]?.trim();
    if (forwarded && forwarded === parsed.host) return true;
    return origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

type Deps = {
  ip?: (request: Request) => string;
  limit?: (key: string, max: number, windowMs: number) => { allowed: boolean; resetAt: number };
  /** Runs after the request is stored (e-mail alert). Never allowed to change the response. */
  notify?: (lead: ProQuoteLead) => Promise<unknown>;
  /** Defers work past the response (Next `after`). Defaults to fire-and-forget. */
  schedule?: (task: () => Promise<void>) => void;
};

/** `fallback: true` tells the form to offer the WhatsApp / e-mail links instead. */
export async function handleProQuote(request: Request, save: (lead: ProQuoteLead, request: Request) => Promise<void>, deps: Deps = {}): Promise<Response> {
  if (!sameOrigin(request)) return json(403, { ok: false, fallback: true, error: "Cette demande doit être envoyée depuis le site Felexia." });
  const ip = (deps.ip ?? getClientIp)(request);
  const limit = (deps.limit ?? isRateLimited)(`pro-quote:${ip}`, 5, WINDOW_MS);
  if (!limit.allowed) {
    const retry = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return json(429, { ok: false, fallback: true, error: "Trop de tentatives. Écrivez-nous plutôt sur WhatsApp." }, { "Retry-After": String(retry) });
  }
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > 8_000) return json(400, { ok: false, error: "Le message est trop long." });
  const text = await request.text();
  let body: unknown = null;
  try { body = text.length > 8_000 ? null : JSON.parse(text); } catch { body = null; }
  const parsed = parseProQuoteBody(body);
  if (!parsed.ok) return json(400, { ok: false, error: parsed.error });
  if (parsed.honeypot) return json(200, { ok: true });
  try {
    await save(parsed.lead, request);
  } catch (error) {
    if (isUnavailableError(error)) return json(503, { ok: false, fallback: true, error: "L’envoi en ligne est momentanément indisponible." });
    return json(500, { ok: false, fallback: true, error: "L’envoi n’a pas abouti." });
  }
  const notify = deps.notify;
  if (notify) {
    const lead = parsed.lead;
    const task = async () => {
      try { await notify(lead); } catch (error) { console.error("[pro-quote] alert failed", error instanceof Error ? error.message : "unknown"); }
    };
    try { (deps.schedule ?? ((run) => { void run(); }))(task); } catch { /* the request is already stored */ }
  }
  return json(200, { ok: true });
}
