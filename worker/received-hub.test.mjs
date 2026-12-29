// The whole path of "money received" on the real AlertHub with a real SQLite: subscribe, read, notify. Run: node worker/received-hub.test.mjs
import { register } from "node:module"; import { DatabaseSync } from "node:sqlite";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }", shortCircuit: true }; return n(s, c); }`));
const { AlertHub } = await import("./hub.js"), { RECV } = await import("./received.js");
import { createRequire } from "node:module"; import { generateKeyPairSync } from "node:crypto";
const { ethers } = createRequire(new URL("../evm/package.json", import.meta.url))("ethers");
const I = new ethers.Interface(["function getEthBalance(address) view returns (uint256)", "function balanceOf(address) view returns (uint256)", "function aggregate3((address target,bool allowFailure,bytes callData)[]) view returns ((bool success,bytes returnData)[])"]);
let passed = 0, failed = 0; const test = async (n, f) => { try { await f(); passed++; } catch (e) { failed++; console.log("FAIL", n, "\n ", e.stack.split("\n").slice(0, 3).join("\n  ")); } };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}\n  got ${JSON.stringify(a)}`); };
const W = "0x" + "ab".repeat(20), W2 = "0x" + "cd".repeat(20), DEV = "fcm:" + "a".repeat(150), DEV2 = "fcm:" + "b".repeat(150), sub = (e) => ({ endpoint: e, keys: { p256dh: "fcm", auth: "fcm" } });
const n = (v) => ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [v]);
let bal = {}, mails = [], sent = [], down = new Set(), gone = new Set(); // bal["arbm:0x…:usdc"] = units
const byRpc = Object.fromEntries(Object.entries(RECV).filter(([, x]) => x.fam === "evm").flatMap(([k, x]) => [[x.rpc, k], [x.rpc2, k]]));
let fcmDown = false;
globalThis.fetch = async (u, init) => { u = String(u?.url || u); const R = (j, s = 200) => new Response(JSON.stringify(j), { status: s });
  if (u.includes("api.resend.com")) { mails.push(JSON.parse(init.body)); return R({ id: "m" }); }
  if (u.includes("oauth2")) return R({ access_token: "t", expires_in: 3600 });
  if (u.includes("fcm.googleapis")) { const { message: m, validate_only } = JSON.parse(init.body); if (validate_only) { if (fcmDown) throw new Error("down"); return /^bad/.test(m.token) ? R({ error: { status: "INVALID_ARGUMENT", message: "The registration token is not a valid FCM registration token" } }, 400) : R({ name: "x" }); } if (gone.has("fcm:" + m.token)) return R({ error: { status: "NOT_FOUND" } }, 404); sent.push(`${m.token[0]}: ${m.notification.title} / ${m.notification.body}`); return R({ name: "x" }); }
  if (/coingecko|coinbase|kraken|binance/i.test(u)) return R({ ethereum: { usd: 3000 }, sui: { usd: 3 }, solana: { usd: 170 } });
  const net = byRpc[u]; if (!net || down.has(net)) throw new Error("down");
  const calls = I.decodeFunctionData("aggregate3", JSON.parse(init.body).params[0].data)[0];
  return R({ jsonrpc: "2.0", result: I.encodeFunctionResult("aggregate3", [calls.map((c) => { const key = Object.entries(RECV[net].toks).find(([, [t]]) => t.toLowerCase() === c.target.toLowerCase())?.[0] || "nat"; return [true, n(BigInt(bal[`${net}:0x${c.callData.slice(-40)}:${key}`] || 0))]; })]) }); };
const make = () => { const db = new DatabaseSync(":memory:"), sql = { exec: (q, ...a) => { if (!a.length && q.trim().replace(/;\s*$/, "").includes(";")) { db.exec(q); return { toArray: () => [] }; } const st = db.prepare(q), rows = /^\s*(SELECT|DELETE.*RETURNING)/is.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows.map((r) => ({ ...r })), one: () => ({ ...rows[0] }) }; } };
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
  return new AlertHub({ storage: { sql } }, { FCM_SERVICE_ACCOUNT: JSON.stringify({ client_email: "a", private_key: privateKey, project_id: "p" }) }); };
const hub = make(), evm = (a) => ({ fam: "evm", addr: a }), minute = async () => { sent = []; await hub.tickReceived(); return sent; }, put = async (b) => (await hub.recvSubscribe(b)).json();
await test("subscribe: only valid addresses, only a real device", async () => { eq(await put({ sub: sub(DEV), wallets: [evm(W.toUpperCase().replace("0X", "0x")), evm("nope"), { fam: "x", addr: "y" }] }), { ok: true, following: 1 }); eq((await hub.recvSubscribe({ sub: { endpoint: "https://evil.example/x" }, wallets: [evm(W)] })).status, 400); });
await test("300 USDC arrives on Arbitrum: one notification, once", async () => { eq(await minute(), []); bal[`arbm:${W}:usdc`] = 300e6; eq(await minute(), []); eq(await minute(), ["a: 300 USDC received / In your Wallet · Arbitrum"]); eq(await minute(), []); });
await test("two phones follow the wallet, one in French with balances hidden", async () => { await put({ sub: sub(DEV2), wallets: [evm(W)], lang: "fr", quiet: true }); bal[`basem:${W}:nat`] = 5n * 10n ** 17n; await minute(); eq((await minute()).sort(), ["a: 0.5 ETH received / In your Wallet · Base", "b: ETH : de l'argent est arrivé / Dans votre Wallet · Base"]); });
await test("a network that's down: nothing false, and the arrival is told when it's back", async () => { down.add("polm"); bal[`polm:${W}:usdc`] = 20e6; eq([...await minute(), ...await minute()], []); down.clear(); await minute(); eq((await minute()).length, 2); });
await test("a release from the owner's own Safe isn't announced twice", async () => { hub.noteRelease("arbm", W, { type: "sent", amount: "50000000", dest: W, asset: { unit: "USDC" } }); bal[`arbm:${W}:usdc`] = 350e6; eq([...await minute(), ...await minute()], []); });
await test("USDT and BNB Chain's USDC arrive; the Safe's own USDT release doesn't repeat", async () => {
  bal[`bnbm:${W}:usdc`] = 5n * 10n ** 18n; bal[`opm:${W}:usdtOld`] = 20e6; await minute(); eq((await minute()).filter((x) => x[0] === "a").sort(), ["a: 20 USDT received / In your Wallet · Optimism", "a: 5 USDC received / In your Wallet · BNB Chain"]);
  hub.noteRelease("arbm", W, { type: "sentAny", amount: "40000000", dest: W, asset: { unit: "USD₮0", decimals: 6, token: RECV.arbm.toks.usdt[0] } }); bal[`arbm:${W}:usdt`] = 40e6; eq([...await minute(), ...await minute()], []); });
await test("the app was open and showed it: not pushed again", async () => { bal[`arbm:${W}:usdc`] = 360e6; await minute(); await put({ sub: { endpoint: DEV }, shown: true, seen: [{ net: "arbm", addr: W, asset: "usdc", amount: "10000000" }] }); eq(await minute(), []); });
await test("an older app that says seen without having shown it: still pushed, and the reasons are counted", async () => { const c0 = JSON.parse(hub.get("health:received")).count; bal[`arbm:${W}:usdc`] = 365e6; await minute(); await put({ sub: { endpoint: DEV }, seen: [{ net: "arbm", addr: W, asset: "usdc", amount: "5000000" }] }); eq((await minute()).filter((x) => x[0] === "a"), ["a: 5 USDC received / In your Wallet · Arbitrum"]);
  bal[`arbm:${W}:usdc`] = 365050000; await minute(); eq(await minute(), []); const c = JSON.parse(hub.get("health:received")).count; eq([c.announced - c0.announced, (c.small || 0) - (c0.small || 0), c.known > 0], [1, 1, true]); });
await test("a stranger can't silence someone's alerts", async () => { bal[`arbm:${W}:usdc`] = 370e6; await minute(); await put({ sub: { endpoint: "fcm:" + "z".repeat(150) }, seen: [{ net: "arbm", addr: W, asset: "usdc", amount: "10000000" }] }); eq((await minute()).length, 2); });
await test("turned off, then on a month later: what came meanwhile isn't announced", async () => { await put({ sub: sub(DEV), wallets: [] }); await put({ sub: sub(DEV2), wallets: [] }); bal[`arbm:${W}:usdc`] = 9999e6; await minute(); await put({ sub: sub(DEV), wallets: [evm(W)] }); eq([...await minute(), ...await minute(), ...await minute()], []); });
await test("a phone that deleted the app is forgotten", async () => { gone.add(DEV); bal[`arbm:${W}:usdc`] = 10999e6; await minute(); await minute(); eq(hub.sql.exec("SELECT COUNT(*) AS n FROM recv_subs").one().n, 0); });
await test("by email: nothing before the click, then one email per arrival, French and hidden amounts, unsubscribe stops it", async () => {
  hub.env.RESEND_API_KEY = "k"; const W3 = "0x" + "ef".repeat(20), ask = async (b) => { const r = await hub.recvEmailSubscribe(b); return [r.status, await r.json()]; };
  eq((await ask({ email: "nope", wallets: [evm(W3)] }))[0], 400); eq((await ask({ email: "a@b.co", wallets: [evm("0x1")] }))[0], 400);
  mails = []; eq(await ask({ email: "A@b.co", wallets: [evm(W3)], lang: "en" }), [200, { ok: true, sent: true }]); eq([mails.length, mails[0].to[0]], [1, "a@b.co"]);
  await ask({ email: "a@b.co", wallets: [evm(W3)] }); eq(mails.length, 1); // asked again at once: no second email
  await minute(); bal[`arbm:${W3}:usdc`] = 100e6; await minute(); await minute(); eq(mails.length, 1);
  const t = /confirm\?t=([^"&]+)/.exec(mails[0].html)[1], req = (m, u = "https://hub/x") => new Request(u, { method: m });
  eq((await hub.confirmEmail(t, req("GET"))).status, 200); mails = [];
  await minute(); eq(mails, []); bal[`arbm:${W3}:usdc`] = 400e6; await minute(); await minute(); eq(mails.map((m) => m.subject), ["Ecrin · 300 USDC received"]);
  await minute(); eq(mails.length, 1); eq((await ask({ email: "a@b.co", wallets: [evm(W3)] }))[1].already, true);
  await ask({ email: "c@d.co", wallets: [evm(W3)], lang: "fr", quiet: true }); await hub.confirmEmail(/confirm\?t=([^"&]+)/.exec(mails.at(-1).html)[1], req("GET")); mails = [];
  bal[`arbm:${W3}:usdc`] = 500e6; await minute(); await minute(); eq(mails.map((m) => m.subject).sort(), ["Ecrin · 100 USDC received", "Ecrin · USDC : de l'argent est arrivé"]);
  const u = /unsub\?t=([^"&]+)/.exec(mails.find((m) => m.to[0] === "a@b.co").html)[1]; await hub.unsubscribe(u, req("GET")); eq(hub.sql.exec("SELECT COUNT(*) AS n FROM recv_emails").one().n, 2);
  await hub.unsubscribe(u, req("POST")); mails = []; bal[`arbm:${W3}:usdc`] = 600e6; await minute(); await minute(); eq(mails.map((m) => m.to[0]), ["c@d.co"]);
  hub.sql.exec("UPDATE recv_emails SET n = 20"); mails = []; bal[`arbm:${W3}:usdc`] = 700e6; await minute(); await minute(); eq(mails, []); // 20 a day at most
  hub.sql.exec("DELETE FROM recv_emails"); for (let i = 0; i < 8; i++) { await ask({ email: "v@v.co", wallets: [evm("0x" + String(i).repeat(40))] }); hub.sql.exec("UPDATE recv_emails SET created = created - 130000"); } eq(mails.length, 5); hub.sql.exec("DELETE FROM recv_emails"); });
await test("what was delivered and refused is counted, without any address", async () => { const a = JSON.parse(hub.get("health:push_app")), e = JSON.parse(hub.get("health:push_email")); eq([a.sent > 0, a.failed > 0, e.sent > 0, /@|fcm:|0x|aaaa/.test(JSON.stringify([a, e]))], [true, true, true, false]); });
await test("test alert works for a phone that only follows coins received", async () => { await put({ sub: sub(DEV2), wallets: [evm(W2)] }); eq((await (await hub.pushTest({ endpoint: DEV2 })).json()).ok, true); eq((await (await hub.pushTest({ endpoint: "fcm:" + "q".repeat(150) })).json()).why, "notsub"); });
await test("health shows it, without any address", async () => { await put({ sub: sub(DEV2), wallets: [evm(W2)] }); await minute(); const h = hub.get("health:received"); eq([JSON.parse(h).requests, /0x|fcm/.test(h)], [8, false]); });
await test("sign-up: made-up devices are refused, one connection can't fill the list, a known device always renews", async () => {
  const h = make(), dev = (i, x = "d") => "fcm:" + x + String(i).padStart(4, "0") + "k".repeat(145), post = async (path, body, ip = "1.1.1.1") => { const r = await h.fetch(new Request(`https://hub${path}`, { method: "POST", headers: { "cf-connecting-ip": ip }, body: JSON.stringify(body) })); return [r.status, await r.json()]; };
  const join = (e, ip) => post("/recvsub", { sub: sub(e), wallets: [evm(W)] }, ip), n = () => h.sql.exec("SELECT COUNT(*) AS n FROM recv_subs").one().n;
  eq((await join(dev(1, "bad")))[0], 400); eq(n(), 0);
  fcmDown = true; eq((await join(dev(2)))[0], 200); fcmDown = false; // Google can't answer: nobody loses alerts
  for (let i = 3; i < 61; i++) await join(dev(i)); eq((await join(dev(99)))[0], 429); eq((await join(dev(99), "2.2.2.2"))[0], 200); eq((await join(dev(2)))[0], 200);
  eq((await post("/pricealert", { sub: sub(dev(98)), cg: "bitcoin", dir: "above", price: 1 }))[0], 429);
  for (let i = 0; i < 60; i++) await join(dev(200 + i), `2001:db8:1:2::${i}`); eq((await join(dev(300), "2001:db8:1:2:9::1"))[0], 429); // one home's whole range counts once
  const t0 = h.sql.exec("SELECT created FROM recv_subs WHERE endpoint = ?", dev(2)).one().created; h.sql.exec("UPDATE recv_subs SET created = 5 WHERE endpoint = ?", dev(2)); await join(dev(2)); eq([t0 > 5, h.sql.exec("SELECT created FROM recv_subs WHERE endpoint = ?", dev(2)).one().created], [true, 5]);
  h.sql.exec("WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 50001) INSERT INTO recv_subs (endpoint, fam, addr) SELECT 'z' || x, 'evm', 'a' FROM c"); eq((await join(dev(400), "3.3.3.3"))[0], 429); eq((await join(dev(2)))[0], 200); });
await test("Safe emails: five confirmations a day to one address", async () => {
  const h = make(); h.env.RESEND_API_KEY = "k"; const NET = "arb", out = [];
  for (let i = 0; i < 7; i++) { const r = await h.subscribeEmail?.({ net: NET, owner: "0x" + String(i + 1).repeat(40), email: "v@v.co" }); if (!r) return; out.push(r.status); }
  eq(out.filter((x) => x === 200).length, 5); eq(out.at(-1), 429); });
await test("waitlist emails count in the same five a day", async () => {
  const h = make(); h.env.RESEND_API_KEY = "k"; const out = [];
  for (let i = 0; i < 7; i++) { const r = await h.joinWaitlist({ email: "w@v.co", lang: "en" }); out.push(r.status); h.sql.exec("UPDATE waitlist SET created = 0"); }
  eq(out, [200, 200, 200, 200, 200, 429, 429]); });
console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
