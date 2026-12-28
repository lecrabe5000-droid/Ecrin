// The watcher's alert amount, on the real AlertHub with a real SQLite and real signatures. Run: node worker/alertmin.test.mjs
import { register, createRequire } from "node:module"; import { DatabaseSync } from "node:sqlite";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }", shortCircuit: true }; return n(s, c); }`));
const { AlertHub } = await import("./hub.js"), { signerOf } = await import("./alertmin.js"), { setText, askText } = await import("../app/alert-amount.js"), { TOPICS, TOPICS_V2 } = await import("./alerts.js"), { EVM_NETS } = await import("../app/config-evm.js");
const { ethers } = createRequire(new URL("../evm/package.json", import.meta.url))("ethers");
let passed = 0, failed = 0; const test = async (n, f) => { try { await f(); passed++; } catch (e) { failed++; console.log("FAIL", n, "\n ", e.stack.split("\n").slice(0, 3).join("\n  ")); } };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}\n  got ${JSON.stringify(a)}`); };
const watcher = ethers.Wallet.createRandom(), owner = ethers.Wallet.createRandom(), T = 1_800_000_000, NET = Object.keys(EVM_NETS).find((k) => EVM_NETS[k].safeV2?.address && EVM_NETS[k].usdc && EVM_NETS[k].unit === "ETH");
const word = (x) => ethers.toBeHex(x, 32).slice(2), addrW = (a) => a.slice(2).toLowerCase().padStart(64, "0"), topic = (n) => Object.entries({ ...TOPICS, ...TOPICS_V2 }).find(([, v]) => v === n)[0];
let logs = [], id = 0, eth = 3000;
globalThis.fetch = async (u, init) => { u = String(u?.url || u); const R = (j) => new Response(JSON.stringify(j));
  if (/coingecko|coinbase|kraken|binance/i.test(u)) { if (!eth) throw new Error("down"); return R({ ethereum: { usd: eth }, solana: { usd: 170 } }); }
  const { method } = JSON.parse(init.body); if (method === "eth_getLogs") return R({ result: logs });
  return R({ result: "0x" + addrW(watcher.address) + word(0).repeat(17) }); };
const make = () => { const db = new DatabaseSync(":memory:"), sql = { exec: (q, ...a) => { if (!a.length && q.trim().replace(/;\s*$/, "").includes(";")) { db.exec(q); return { toArray: () => [] }; }
    const st = db.prepare(q), rows = /^\s*(SELECT|PRAGMA)/i.test(q) ? st.all(...a) : (st.run(...a), []); return { toArray: () => rows, one: () => rows[0] }; } };
  const h = new AlertHub({ storage: { sql } }, {}); h.told = []; h.scan = async (_n, E, _c, run) => run(1, 2, E.rpc); h.watched = () => [owner.address.toLowerCase(), watcher.address.toLowerCase()];
  h.notify = async (_net, m, render) => { h.told.push([m.val === owner.address.toLowerCase() ? "owner" : "watcher", render("en")?.text.match(/<b>([^<]*)<\/b>(?!.*Ecrin ·)/)?.[1] || "?"]); }; return h; };
const send = async (h, w, usd, at, extra = {}) => { const b = { watcher: watcher.address, owner: owner.address, at, ...(usd === undefined ? {} : { usd }) }; b.sig = await w.signMessage(usd === undefined ? askText(b.watcher, b.owner, at) : setText(b.watcher, b.owner, usd, at)); const r = h.watchMin({ ...b, ...extra }, T); return [r.status, await r.json()]; };
const wd = (ethAmt) => ({ blockNumber: "0x1", transactionHash: "0x1", topics: [topic("WithdrawalQueued"), "0x" + addrW(owner.address)], data: "0x" + word(++id) + addrW(owner.address) + word(ethers.parseEther(String(ethAmt))) + word(T + 86400) });
const tok = (a, n) => ({ blockNumber: "0x1", transactionHash: "0x1", topics: [topic("TokenWithdrawalQueued"), "0x" + addrW(owner.address), "0x" + addrW(a)], data: "0x" + word(++id) + addrW(owner.address) + word(n) + word(T + 86400) });
const run = async (h, l, now = T) => { h.told = []; logs = l; await h.tickEvmV2(NET, now); return h.told.map(([w]) => w); };
const both = ["owner", "watcher"];

await test("signatures read like the wallet's own", async () => { const s = await watcher.signMessage("héllo"); eq(signerOf("héllo", s), watcher.address.toLowerCase()); eq(signerOf("hello", s) === watcher.address.toLowerCase(), false); eq([signerOf("x", "0x12"), signerOf("x", "0x" + "00".repeat(65)), signerOf("x", null)], [null, null, null]); });
await test("it starts at every withdrawal", async () => { const h = make(); eq(await run(h, [wd(0.001)]), both); eq((await send(h, watcher, undefined, T))[1], { usd: 0 }); });
await test("only the watcher can set it: not the owner, not a changed amount, not an old or repeated request", async () => { const h = make();
  eq((await send(h, owner, 1000, T))[0], 400); eq((await send(h, watcher, 100, T, { usd: 1000 }))[0], 400); eq((await send(h, watcher, 1e9, T))[0], 400); eq((await send(h, watcher, 500, T - 700))[0], 400); eq((await send(h, owner, undefined, T))[0], 400);
  eq(await send(h, watcher, 500, T - 5), [200, { usd: 500 }]); eq(await send(h, watcher, 0, T), [200, { usd: 0 }]); eq((await send(h, watcher, 500, T - 5))[0], 409); eq((await send(h, watcher, undefined, T))[1], { usd: 0 }); });
await test("below the amount stays quiet, the owner still hears; small ones in a day add up", async () => { const h = make(); await send(h, watcher, 500, T);
  eq(await run(h, [wd(0.05)]), ["owner"]); eq(await run(h, [wd(0.05)]), ["owner"]); eq(await run(h, [wd(0.05)]), ["owner"]); eq(await run(h, [wd(0.02)]), both); eq(await run(h, [wd(0.001)]), both);
  eq(await run(h, [wd(0.05)], T + 90000), ["owner"]); eq(await run(h, [wd(1)], T + 90000), both); });
await test("the same blocks read twice count once", async () => { const h = make(); await send(h, watcher, 500, T); const a = wd(0.1); eq(await run(h, [a]), ["owner"]); eq(await run(h, [a]), ["owner"]); });
await test("USDC counts in dollars; any other coin, whatever its name, always alerts", async () => { const h = make(); await send(h, watcher, 500, T);
  eq(await run(h, [tok(EVM_NETS[NET].usdc, 200e6)]), ["owner"]); eq(await run(h, [tok("0x" + "12".repeat(20), 1)]), both); eq(await run(h, [tok(EVM_NETS[NET].usdc, 301e6)]), both); });
await test("a rule change always alerts, whatever the amount", async () => { const h = make(); await send(h, watcher, 1000, T);
  eq(await run(h, [{ ...wd(0), topics: [topic("ChangeQueued"), "0x" + addrW(owner.address)], data: "0x" + word(1) + word(0) + word(3600) + word(0) + word(T + 9) }]), both); });
await test("a withdrawal with no readable amount, or no price, alerts", async () => { const h = make(); await send(h, watcher, 1000, T); eth = 0; eq(await run(h, [wd(0.001)]), both); eth = 3000; eq(await run(h, [wd(0.001)]), ["owner"]); eq(h.watchQuiet({ type: "requested" }, owner.address, watcher.address, null, T), false); });
console.log(`${passed} passed, ${failed} failed`); if (failed) process.exit(1);
