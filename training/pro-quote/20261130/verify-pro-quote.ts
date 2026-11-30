import assert from "node:assert/strict";
import { handleProQuote } from "../../../src/lib/pro-quote/http";
import { parseProQuoteBody } from "../../../src/lib/pro-quote/validate";

const base = { fullName: "Salma Idrissi", company: "Atlas Négoce SARL", phone: "06 12 34 56 78" };
const ok = parseProQuoteBody(base);
assert.ok(ok.ok && !ok.honeypot && ok.lead.email === null);
assert.equal(parseProQuoteBody({ ...base, phone: "abc" }).ok, false);
assert.equal(parseProQuoteBody({ ...base, email: "pas-un-mail" }).ok, false);
assert.equal(parseProQuoteBody({ ...base, teamSize: "999" }).ok, false);
const hp = parseProQuoteBody({ fax_number: "x" });
assert.ok(hp.ok && hp.honeypot);

function req(body: unknown, headers: Record<string, string> = { origin: "https://www.felexia.pro", host: "www.felexia.pro" }) {
  return new Request("https://www.felexia.pro/api/pro-quote", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
}
const deps = { ip: () => "1.1.1.1", limit: () => ({ allowed: true, resetAt: Date.now() }) };

(async () => {
  let saved = 0;
  let r = await handleProQuote(req(base), async () => { saved++; }, deps);
  assert.equal(r.status, 200); assert.equal(saved, 1);
  r = await handleProQuote(req(base, { origin: "https://evil.example", host: "www.felexia.pro" }), async () => { saved++; }, deps);
  assert.equal(r.status, 403); assert.equal(saved, 1);
  r = await handleProQuote(req({ ...base, phone: "" }), async () => { saved++; }, deps);
  assert.equal(r.status, 400);
  r = await handleProQuote(req(base), async () => { const e = new Error("relation does not exist"); (e as { code?: string }).code = "42P01"; throw e; }, deps);
  assert.equal(r.status, 503); assert.equal((await r.json()).fallback, true);
  r = await handleProQuote(req(base), async () => { throw new Error("boom"); }, deps);
  assert.equal(r.status, 500); assert.equal((await r.json()).fallback, true);
  r = await handleProQuote(req(base), async () => { saved++; }, { ip: () => "1", limit: () => ({ allowed: false, resetAt: Date.now() + 5000 }) });
  assert.equal(r.status, 429);
  console.log(JSON.stringify({ passed: true }));
})();
