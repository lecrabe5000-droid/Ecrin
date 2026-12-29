// Safe v2 reminders and the heads-up line, on the real AlertHub with a real SQLite. Run: node worker/remind.test.mjs
import { register, createRequire } from "node:module"; import { DatabaseSync } from "node:sqlite";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }", shortCircuit: true }; return n(s, c); }`));
const { AlertHub } = await import("./hub.js"), A = await import("./alerts.js"), { EVM_NETS } = await import("../app/config-evm.js");
const { ethers } = createRequire(new URL("../evm/package.json", import.meta.url))("ethers");
let passed = 0, failed = 0; const test = async (n, f) => { try { await f(); passed++; } catch (e) { failed++; console.log("FAIL", n, "\n ", e.stack.split("\n").slice(0, 4).join("\n  ")); } };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}\n  got ${JSON.stringify(a)}`); };
const D = 86400, T = 1_800_000_000, OWNER = "0x" + "a1".repeat(20), WATCHER = "0x" + "b2".repeat(20), HEIR = "0x" + "c3".repeat(20), PAL = "0x" + "d4".repeat(20), ZERO = "0x" + "0".repeat(40);
const NET = Object.keys(EVM_NETS).find((k) => EVM_NETS[k].safeV2?.address && EVM_NETS[k].usdc && EVM_NETS[k].unit === "ETH");
const ROLES = "tuple(address watcher,uint64 frozenUntil,uint64 lastFreeze,address heir,uint64 inactivity,uint64 claimDelay,uint64 lastActive,uint64 claimReadyAt,address rescueKey,uint64 rescueNonce,address rescueTo,uint64 rescueReadyAt,uint64 watcherSince,uint32 voidBelow,bool claimVetoed)", C = ethers.AbiCoder.defaultAbiCoder();
const enc = (r) => C.encode([ROLES], [[r.watcher || ZERO, 0, 0, r.heir || ZERO, r.inactivity || 0, 30 * D, r.lastActive || 0, r.claimReadyAt || 0, ZERO, 0, ZERO, 0, 0, 0, !!r.claimVetoed]]);
const word = (x) => ethers.toBeHex(x, 32).slice(2), addrW = (a) => a.slice(2).toLowerCase().padStart(64, "0"), topic = (n) => Object.entries({ ...A.TOPICS, ...A.TOPICS_V2 }).find(([, v]) => v === n)[0];
let roles = {}, held = {}, logs = [], down = false, id = 0;
globalThis.fetch = async (u, init) => { u = String(u?.url || u); const R = (j) => new Response(JSON.stringify(j));
  if (/coingecko|coinbase|kraken|binance/i.test(u)) return R({ ethereum: { usd: 3000 }, solana: { usd: 170 } });
  const { method, params } = JSON.parse(init.body); if (method === "eth_getLogs") return R({ result: logs });
  if (down) throw new Error("down");
  const d = params[0].data, who = "0x" + d.slice(34, 74);
  if (d.startsWith(A.GET_ROLES)) return roles[who] ? R({ result: enc(roles[who]) }) : R({ error: { code: 3, message: "execution reverted" } });
  if (d.startsWith(A.GET_VAULT)) return R({ result: "0x" + word(held.eth || 0) + word(0).repeat(10) });
  if (d.startsWith(A.GET_TOKEN_VAULT)) return R({ result: "0x" + word(held["0x" + d.slice(98, 138)] || 0) + word(0).repeat(5) });
  throw new Error("unexpected " + d); };
const make = (subs = [OWNER, WATCHER, HEIR]) => { const db = new DatabaseSync(":memory:"), sql = { exec: (q, ...a) => { if (!a.length && q.trim().replace(/;\s*$/, "").includes(";")) { db.exec(q); return { toArray: () => [] }; }
    const st = db.prepare(q), rows = /^\s*(SELECT|PRAGMA)/i.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows, one: () => rows[0] }; } };
  const h = new AlertHub({ storage: { sql } }, {}); h.told = []; h.subs = subs; h.watched = () => h.subs; h.scan = async (_n, E, _c, run) => run(1, 2, E.rpc);
  h.notify = async (_n, m, render) => { const en = render("en"), fr = render("fr"); if (!en?.text || !fr?.text || !en.links?.length) throw new Error("incomplete message"); h.told.push([{ [OWNER]: "owner", [WATCHER]: "watcher", [HEIR]: "heir" }[m.val], [...en.text.matchAll(/<b>([^<]*)<\/b>/g)].map((x) => x[1]).filter((x) => !/^Ecrin/.test(x)).at(-1), en.text, fr.text]); }; return h; };
/** What was told, looking every hour for some days: [[day, who, title]]. */
const days = async (h, from, to, each) => { const out = []; for (let t = from; t < to; t += 3600) { h.told = []; await each?.(t); await h.tickRemind(NET, t); for (const [w, title] of h.told) out.push([Math.floor((t - T) / D), w, title]); } return out; };
const setup = (x = {}) => { roles = { [OWNER]: { watcher: WATCHER, heir: HEIR, inactivity: 180 * D, lastActive: T, ...x } }; };

await test("the contract's own answer is read right", async () => { setup({ claimReadyAt: T + 5, claimVetoed: true }); eq(A.decodeRoleTimes(enc(roles[OWNER])), { watcher: WATCHER, heir: HEIR, inactivity: 180 * D, lastActive: T, claimReadyAt: T + 5, claimVetoed: true }); eq(A.decodeRoleTimes("0x"), null); });
await test("selectors match the contract", async () => { eq([A.GET_ROLES, A.GET_VAULT, A.GET_TOKEN_VAULT], ["getRoles(address)", "getVault(address)", "getTokenVault(address,address)"].map((f) => ethers.id(f).slice(0, 10))); });
await test("still here: 30, 7 and 1 days before, once each, to the owner only", async () => { setup(); const h = make(), out = await days(h, T, T + 185 * D);
  eq(out.map((x) => x.slice(1)), Array(3).fill(["owner", "Still here?"])); const left = out.map(([d]) => 180 - d); if (!(left[0] <= 30 && left[0] >= 28 && left[1] <= 7 && left[1] >= 5 && left[2] <= 2 && left[2] >= 0)) throw new Error("wrong days " + left); });
await test("using the Safe starts the count again", async () => { setup(); const h = make(), out = await days(h, T + 148 * D, T + 340 * D, (t) => { if (t >= T + 155 * D) roles[OWNER].lastActive = T + 155 * D; }); eq(out.map(([, w, t]) => [w, t]), Array(4).fill(["owner", "Still here?"])); });
await test("no heir, no Safe, or alerts off: nothing said, nothing kept", async () => { setup({ heir: null }); const h = make(); eq(await days(h, T + 170 * D, T + 182 * D), []); roles = {}; eq(await days(h, T + 170 * D, T + 172 * D), []); h.subs = []; await h.tickRemind(NET, T); eq(h.sql.exec("SELECT COUNT(*) AS n FROM v2_look").one().n, 0); });
await test("a short period still gets its last reminders", async () => { setup({ inactivity: 5 * D }); eq((await days(make(), T, T + 6 * D)).length, 2); });
const claimLog = (ready) => ({ blockNumber: "0x1", transactionHash: "0x1", topics: [topic("ClaimStarted"), "0x" + addrW(OWNER), "0x" + addrW(HEIR)], data: "0x" + word(ready) });
await test("during a claim: owner and watcher every 7 days, then the last day; the heir once it's ready", async () => { setup({ claimReadyAt: T + 30 * D }); const h = make(); logs = [claimLog(T + 30 * D)]; await h.tickEvmV2(NET, T); logs = []; h.told = [];
  const out = await days(h, T + 3600, T + 34 * D), by = (w) => out.filter((x) => x[1] === w).map((x) => x[2]);
  eq(by("owner"), [...Array(4).fill("Your heir is still claiming your Safe"), "Last day: your heir is claiming your Safe"]); eq(by("watcher"), [...Array(4).fill("Someone is still claiming this Safe"), "Last day of the claim on this Safe"]); eq(by("heir"), ["You can take over this Safe"]);
  const at = out.filter((x) => x[1] === "owner").map((x) => x[0]); if (at.at(-1) !== 29) throw new Error("last day told on day " + at); });
await test("a stopped claim: no more reminders", async () => { setup({ claimReadyAt: T + 30 * D }); const h = make(); logs = [claimLog(T + 30 * D)]; await h.tickEvmV2(NET, T); logs = []; roles[OWNER].claimReadyAt = 0; roles[OWNER].lastActive = T; eq(await days(h, T + 3600, T + 20 * D), []); });
await test("a claim that began before alerts were on is still followed", async () => { setup({ claimReadyAt: T + 10 * D }); eq((await days(make(), T, T + 12 * D)).map((x) => x[1]).sort(), ["heir", "owner", "owner", "watcher", "watcher"]); });
await test("a watcher who used their stop is told the truth", async () => { eq([/only its owner can stop it now/.test(A.reminder("claim", { net: NET, owner: OWNER, role: "watcher", at: T + D, vetoed: true, now: T }).text), /stop the claim once/.test(A.reminder("claim", { net: NET, owner: OWNER, role: "watcher", at: T + D, now: T }).text)], [true, true]); });
await test("a network that's down: nothing false, asked again within two hours", async () => { setup({ lastActive: T - 175 * D }); const h = make(); down = true; eq(await days(h, T, T + 5 * 3600), []); down = false; eq((await days(h, T + 5 * 3600, T + 8 * 3600)).length, 1); });
await test("many Safes: a few a minute, each about once a day", async () => { roles = {}; const many = Array.from({ length: 40 }, (_, i) => "0x" + (i + 1).toString(16).padStart(40, "0")); for (const o of many) roles[o] = { heir: HEIR, inactivity: 180 * D, lastActive: T - 160 * D }; const h = make(many); let calls = 0; const f = globalThis.fetch; globalThis.fetch = (...a) => { calls++; return f(...a); };
  for (let i = 0; i < 30; i++) await h.tickRemind(NET, T + i * 60); globalThis.fetch = f; eq([calls, h.told.length], [40, 40]); });

const wd = (n, dest) => ({ blockNumber: "0x1", transactionHash: "0x1", topics: [topic("WithdrawalQueued"), "0x" + addrW(OWNER)], data: "0x" + word(++id) + addrW(dest) + word(n) + word(T + D) });
const run = async (h, l) => { h.told = []; logs = l; await h.tickEvmV2(NET, T); logs = []; return Object.fromEntries(h.told.map(([w, , en, fr]) => [w, [en, fr]])); };
await test("heads-up: first time, almost everything, your own wallet, seen before", async () => { setup(); const h = make(), E = (x) => ethers.parseEther(String(x)); held = { eth: E(1) };
  let m = await run(h, [wd(E(0.95), PAL)]); eq([/first time Ecrin sees your Safe send to this address, and it's almost all of your Safe's ETH\./.test(m.owner[0]), /first time Ecrin sees this Safe send .*almost all of this Safe's ETH\./.test(m.watcher[0]), /première fois qu'Ecrin voit votre Safe envoyer à cette adresse, et ce sont presque tous les ETH de votre Safe\./.test(m.owner[1])], [true, true, true]);
  m = await run(h, [wd(E(0.1), PAL)]); eq([/first time/.test(m.owner[0]), /almost all/.test(m.owner[0])], [true, false]);
  m = await run(h, [wd(E(0.1), OWNER)]); eq([/It's going to your own Wallet\./.test(m.owner[0]), /own Wallet\./.test(m.watcher[0])], [true, false]);
  h.sql.exec("INSERT INTO v2_dest (net, owner, dest) VALUES (?, ?, ?)", NET, OWNER, PAL); m = await run(h, [wd(E(0.1), PAL)]); eq(/has sent to this address before\./.test(m.owner[0]), true); });
await test("a balance that can't be read adds nothing about the amount", async () => { setup(); held = {}; const m = await run(make(), [wd(1000, PAL)]); eq([/almost/.test(m.owner[0]), /first time/.test(m.owner[0])], [false, true]); });
if (process.argv[2] === "show") for (const lang of ["en", "fr"]) { for (const k of [["still"], ["claim"], ["claim", "watcher"], ["ready", "heir"]]) console.log(A.reminder(k[0], { net: NET, owner: OWNER, role: k[1], at: T + 6 * D + 7200, now: T, lang }).text.replace(/\n+/g, " / ").replace(/<[^>]+>/g, "")); }
console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
