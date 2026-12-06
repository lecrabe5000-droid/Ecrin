// Crash reports: the privacy filter and the server's pass-through to Sentry.
import assert from "node:assert/strict";
import { parseDsn, rebuild, handleErr } from "./sentry.js";
import { scrubText } from "../extension/src/scrub.js";

const words = "abandon ability able about above absent absorb abstract absurd abuse access accident";
const t = scrubText(`Failed for ${words} at 0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2 to tb1qjkgw77vksc0acavakhknnjdxhun3vnjef7wpef, 9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin, 0.0006 BTC, 600000 sats, https://ecrinprotocol.app/api/rpc/btc/address/x`);
for (const bad of ["abandon", "0x27D2", "tb1qjk", "9xQeWv", "0.0006", "600000", "/api/rpc"]) assert.ok(!t.includes(bad), `${bad} left in: ${t}`);
assert.equal(scrubText("Cannot read properties of undefined (reading 'map')"), "Cannot read properties of undefined (reading 'map')");

const d = parseDsn("https://abc123@o42.ingest.sentry.io/7"); assert.equal(d.url, "https://o42.ingest.sentry.io/api/7/envelope/"); assert.equal(d.key, "abc123");
assert.equal(parseDsn("nope"), null); assert.equal(parseDsn(""), null);

const ev = { event_id: "a".repeat(32), release: "ecrin-wallet@0.30.90", environment: "ios", platform: "javascript", user: { ip_address: "1.2.3.4" }, request: { url: "https://x/wallet/#secret", headers: { a: 1 } },
  tags: { platform: "ios", screen: "send", extra: "x" }, extra: { phrase: words }, exception: { values: [{ type: "Error", value: `bad ${words}`, stacktrace: { frames: [{ filename: "capacitor://localhost/wallet.js", lineno: 1, colno: 2, vars: { k: 1 } }] } }] },
  breadcrumbs: [{ category: "ui.click", message: 'button.btn[aria-label="Copy 0xabc"]' }, { category: "fetch", data: { url: "https://x/?addr=1" } }] };
const env = [JSON.stringify({ event_id: ev.event_id, dsn: "https://ecrin@ecrinprotocol.app/1" }), JSON.stringify({ type: "event" }), JSON.stringify(ev), JSON.stringify({ type: "session" }), JSON.stringify({ sid: 1 })].join("\n");
const out = rebuild(env, d.dsn), [h, ih, body, more] = out.trim().split("\n");
assert.equal(JSON.parse(h).dsn, d.dsn); assert.equal(JSON.parse(ih).type, "event"); assert.equal(more, undefined); // the session item is dropped
const e = JSON.parse(body);
for (const k of ["user", "request", "extra"]) assert.equal(e[k], undefined, k);
assert.deepEqual(e.tags, { platform: "ios", screen: "send" });
assert.ok(!body.includes("abandon") && !body.includes("1.2.3.4") && !body.includes("secret") && !body.includes("Copy"));
assert.equal(e.exception.values[0].stacktrace.frames[0].abs_path, "app:///wallet.js"); assert.equal(e.exception.values[0].stacktrace.frames[0].vars, undefined);
assert.equal(e.breadcrumbs.length, 1);
assert.equal(rebuild(env.replace("ecrin-wallet@0.30.90", "other@1"), d.dsn), null); // not the wallet's report

// The route: nothing set → 204 and nothing sent; set → passed on to Sentry's endpoint with the key
let sent = null; globalThis.fetch = async (u, o) => { sent = { u, o }; return new Response(null, { status: 200 }); };
let r = await handleErr(new Request("https://x/api/err", { method: "POST", body: env }), {}); assert.equal(r.status, 204); assert.equal(sent, null);
r = await handleErr(new Request("https://x/api/err", { method: "POST", body: env }), { SENTRY_DSN: "https://abc123@o42.ingest.sentry.io/7" });
assert.equal(r.status, 204); assert.ok(sent.u.startsWith("https://o42.ingest.sentry.io/api/7/envelope/?sentry_key=abc123")); assert.ok(!sent.o.body.includes("abandon"));
console.log("sentry ok");
