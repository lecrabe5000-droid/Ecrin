// "Show amounts" off: no alert on that phone holds an amount, a coin, a network or an address, in either language, and
// the other phones still get the full text. Run: node worker/private.test.mjs
import { register } from "node:module"; import { DatabaseSync } from "node:sqlite"; import { generateKeyPairSync } from "node:crypto";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }", shortCircuit: true }; return n(s, c); }`));
const { AlertHub } = await import("./hub.js"), { message, messageV2, reminder, alertLinks, lookLink, privateAlert } = await import("./alerts.js");
const { receivedPrivate } = await import("./received.js"), { priceAlertPrivate } = await import("./pricealert.js");
let passed = 0, failed = 0; const test = async (n, f) => { try { await f(); passed++; } catch (e) { failed++; console.log("FAIL", n, "\n ", e.stack.split("\n").slice(0, 3).join("\n  ")); } };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}\n  got ${JSON.stringify(a)}`); };
const O = "0x" + "4".repeat(40), W = "0x" + "a".repeat(40), H = "0x" + "b".repeat(40), now = 1_999_000_000, at = now + 86400, usdc = { unit: "USDC", decimals: 6, token: W };
const LEAK = /\d|0x|…|\b(ETH|USDC|BTC|XRP|SOL|SUI|Arbitrum|Ethereum|Bitcoin|Solana)\b/;
const EV = [{ type: "requested", id: 1, amount: "300000000", asset: usdc, dest: W, readyAt: at }, { type: "requested", id: 2, readyAt: at, dest: O }, { type: "cancelled", amount: "300000000", asset: usdc }, { type: "cancelled" },
  { type: "sent", amount: "300000000", asset: usdc, dest: W }, { type: "sentAny", amount: "300000000", asset: usdc, dest: O }, { type: "sentTrusted", amount: "300000000", asset: usdc, dest: W }, { type: "deposit", amount: "300000000", asset: usdc },
  { type: "changeQueued", id: 3, kind: "SetDailyLimit", value: "5000000", asset: usdc, readyAt: at }, { type: "changed", kind: "AddTrusted", value: W }, { type: "changeCancelled", kind: "AddTrusted", value: W }, { type: "created" }];
const V2 = [{ type: "rescueRequested", to: W, readyAt: at }, { type: "rescueCancelled" }, { type: "claimStarted", heir: H, readyAt: at }, { type: "claimCancelled" }, { type: "frozen", by: W, until: at }, { type: "watcherCancelled" }, { type: "rescueKeyDisabled" }, { type: "moved", from: O, to: W }];

await test("every Safe alert, for every role, in both languages", async () => {
  const seen = {}; let n = 0;
  for (const lang of ["en", "fr"]) for (const role of ["owner", "watcher", "heir", "newOwner"]) for (const e of role === "owner" ? [...EV, ...V2] : [...V2, EV[0], EV[8]]) {
    const m = role === "owner" && EV.includes(e) ? message(e, { net: "arbm", owner: O, now, lang }) : messageV2(e, { net: "arbm", owner: O, role, now, lang }); if (!m) continue;
    const links = role === "owner" ? alertLinks(e, "arbm", undefined, O, lang) : [lookLink(e, "arbm", undefined, O, role, lang)], full = AlertHub.pushPayload(m.push || m.text, links, "arbm"), p = privateAlert(full, lang);
    n++; if (LEAK.test(`${p.title} ${p.body}`)) throw new Error(`${lang} ${role} ${e.type}: ${p.title} / ${p.body}`); eq([p.url, p.category], [full.url, full.category]); if (role === "owner" && lang === "en") seen[`${e.type}${e.id || ""}`] = `${p.title} / ${p.body}`;
  }
  if (n < 50) throw new Error(`only ${n} checked`);
  eq(seen.requested1, "A withdrawal is waiting / Not you? Open Ecrin to cancel it."); eq(seen.changeQueued3, "A rule change is waiting / Not you? Open Ecrin to cancel it.");
  eq([seen.cancelled, seen.sent, seen.deposit].map((x) => x.split(" / ")[0]), ["Withdrawal cancelled", "Money left your Safe", "Money added to your Safe"]);
});
await test("reminders keep the title that says what to do", async () => {
  const p = (k, o, lang) => { const x = privateAlert(AlertHub.pushPayload(reminder(k, { net: "eth", owner: O, now, at: at + 5 * 86400, lang, ...o }).text, [], "eth"), lang); if (LEAK.test(`${x.title} ${x.body}`)) throw new Error(x.title + x.body); return `${x.title} / ${x.body}`; };
  eq(p("still", {}, "en"), "Confirm you're active / Open Ecrin to see the date."); eq(p("ready", { role: "heir" }, "en"), "Claim ready to review / Open Ecrin to see it."); eq(p("claim", { role: "watcher" }, "en"), "Review a claim / Open Ecrin to see it.");
  for (const k of ["still", "ready", "claim"]) for (const role of ["owner", "heir", "watcher"]) for (const last of [false, true]) p(k, { role, last }, "fr");
});
await test("a Bitcoin or XRP Safe: the title says what happened, and nothing leaks when hidden", async () => {
  const say = [], h = { notify: async (net, m, r) => { for (const l of ["en", "fr"]) { const x = r(l); if (x) say.push([l, AlertHub.pushPayload(x.push || x.text, x.links, net)]); } } };
  for (const k of ["request", "cancel", "change", "sent", "trusted", "rescue", "rescueStopped", "rescueDone"]) await AlertHub.prototype.cosafeAlert.call(h, { net: "btcm", address: "bc1q" + "x".repeat(38) }, k, { amount: "50000000", dest: "bc1q" + "z".repeat(38), to: "bc1q" + "z".repeat(38), readyAt: Date.now() / 1000 + 9e4 });
  eq(say.length, 16); eq(say[0][1].title, "Withdrawal requested"); if (!/^0\.5 BTC to bc1q/.test(say[0][1].body)) throw new Error(say[0][1].body);
  for (const [l, x] of say) { const p = privateAlert(x, l); if (LEAK.test(`${p.title} ${p.body}`) || /bc1/.test(p.title + p.body)) throw new Error(`${p.title} / ${p.body}`); }
});
await test("coins received and price alerts", async () => { for (const l of ["en", "fr"]) for (const f of [receivedPrivate, priceAlertPrivate]) { const p = f(l); if (LEAK.test(p.title + p.body)) throw new Error(p.title); } });

const sent = []; globalThis.fetch = async (u, init) => { u = String(u?.url || u); const R = (j, s = 200) => new Response(JSON.stringify(j), { status: s });
  if (u.includes("oauth2")) return R({ access_token: "t", expires_in: 3600 }); if (u.includes("fcm.googleapis")) { const { message: m, validate_only } = JSON.parse(init.body); if (!validate_only) sent.push(`${m.token[0]}: ${m.notification.title}`); return R({ name: "x" }); } throw new Error("offline"); };
const db = new DatabaseSync(":memory:"), sql = { exec: (q, ...a) => { if (!a.length && q.trim().replace(/;\s*$/, "").includes(";")) { db.exec(q); return { toArray: () => [] }; } const st = db.prepare(q); let rows = []; try { rows = st.all(...a); } catch (_) { st.run(...a); } return { toArray: () => rows, one: () => rows[0] }; } };
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const hub = new AlertHub({ storage: { sql } }, { FCM_SERVICE_ACCOUNT: JSON.stringify({ client_email: "a", private_key: privateKey, project_id: "p" }) }), A = "fcm:" + "a".repeat(150), B = "fcm:" + "b".repeat(150), sub = (e) => ({ endpoint: e, keys: { p256dh: "fcm", auth: "fcm" } }), J = async (r) => (await r).json();
const alert = async () => { sent.length = 0; await hub.notify("eth", { col: "owner", val: O }, (lang) => { const m = message(EV[0], { net: "eth", owner: O, now, lang }); return { ...m, links: alertLinks(EV[0], "eth", undefined, O, lang) }; }); return sent.sort(); };
await test("one phone hides them, the other doesn't; turning it back on, and a phone that renews without saying", async () => {
  eq((await J(hub.pushPrivate({ endpoint: A, on: true }))).ok, false); // a phone Ecrin doesn't know: nothing kept
  for (const e of [A, B]) eq((await J(hub.pushSubscribe({ net: "eth", owner: O, sub: sub(e), lang: "en" }))).ok, true);
  eq((await J(hub.pushPrivate({ endpoint: A, on: true }))).ok, true); eq(await alert(), ["a: A withdrawal is waiting", "b: Withdrawal ready in 1d 0h"]);
  hub.pushSubscribe({ net: "eth", owner: O, sub: sub(A), lang: "en" }); eq((await alert())[0], "a: A withdrawal is waiting"); // an older app renewing doesn't undo it
  await hub.pushPrivate({ endpoint: A, on: false }); eq((await alert())[0], "a: Withdrawal ready in 1d 0h");
  hub.pushSubscribe({ net: "eth", owner: O, sub: sub(A), lang: "en", hide: true }); eq((await alert())[0], "a: A withdrawal is waiting"); hub.forgetDevice(A); eq(hub.hides(A), false);
});
console.log(`${passed} passed, ${failed} failed`); if (failed) process.exit(1);
