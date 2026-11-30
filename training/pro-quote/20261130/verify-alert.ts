import assert from "node:assert/strict";
import { alertText, readAlertConfig, sendProQuoteAlert } from "../../../src/lib/pro-quote/alert";
import { handleProQuote } from "../../../src/lib/pro-quote/http";

const lead = { fullName: "Salma Idrissi", company: "Atlas Négoce SARL", phone: "06 12 34 56 78", email: "salma@example.invalid", teamSize: "4 à 10", needs: "Stock et devis" };
const env = { RESEND_API_KEY: "test-key", PRO_QUOTE_ALERT_FROM: "Felexia <alertes@example.invalid>", PRO_QUOTE_ALERT_TO: "equipe@example.invalid" };

function req(body: unknown) {
  return new Request("https://www.felexia.pro/api/pro-quote", { method: "POST", headers: { "content-type": "application/json", origin: "https://www.felexia.pro", host: "www.felexia.pro" }, body: JSON.stringify(body) });
}
const base = { ip: () => "1.1.1.1", limit: () => ({ allowed: true, resetAt: Date.now() }) };

(async () => {
  assert.equal(readAlertConfig({}), null);
  assert.equal(readAlertConfig({ ...env, PRO_QUOTE_ALERT_TO: "" }), null);
  assert.deepEqual(readAlertConfig(env)?.to, ["equipe@example.invalid"]);
  const t = alertText(lead);
  assert.ok(t.subject.includes("Atlas Négoce SARL") && t.text.includes("06 12 34 56 78") && t.text.includes("Stock et devis"));

  let calls: { url: string; body: Record<string, unknown> }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(String(init.body)) }); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
  assert.equal(await sendProQuoteAlert(lead, { env: {}, fetcher }), "not_configured");
  assert.equal(calls.length, 0);
  assert.equal(await sendProQuoteAlert(lead, { env, fetcher }), "sent");
  assert.equal(calls[0].url, "https://api.resend.com/emails");
  assert.deepEqual(calls[0].body.to, ["equipe@example.invalid"]);
  assert.equal(calls[0].body.reply_to, "salma@example.invalid");
  const failing = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
  await assert.rejects(sendProQuoteAlert(lead, { env, fetcher: failing }));

  // The alert never changes the outcome: stored request => 200 even if the alert throws.
  const input = { fullName: lead.fullName, company: lead.company, phone: lead.phone };
  let saved = 0; let notified = 0; const tasks: (() => Promise<void>)[] = [];
  let r = await handleProQuote(req(input), async () => { saved++; }, { ...base, notify: async () => { notified++; throw new Error("smtp down"); }, schedule: (task) => { tasks.push(task); } });
  assert.equal(r.status, 200); assert.equal(saved, 1);
  await Promise.all(tasks.map((task) => task()));
  assert.equal(notified, 1);
  // No alert when the request could not be stored.
  r = await handleProQuote(req(input), async () => { throw new Error("boom"); }, { ...base, notify: async () => { notified++; } , schedule: (task) => { void task(); } });
  assert.equal(r.status, 500); assert.equal(notified, 1);
  // A throwing scheduler does not break the response either.
  r = await handleProQuote(req(input), async () => { saved++; }, { ...base, notify: async () => undefined, schedule: () => { throw new Error("no after"); } });
  assert.equal(r.status, 200);
  console.log(JSON.stringify({ passed: true }));
})();
