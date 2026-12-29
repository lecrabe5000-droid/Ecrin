// Tests for AlertHub.scan: reading a network's new blocks in windows its RPC accepts. Run: node worker/scan.test.mjs
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject {}", shortCircuit: true }; return n(s, c); }`));
const { AlertHub, CHECKS, runChecks } = await import("./hub.js");

let passed = 0, failed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { failed++; console.log("FAIL", name, "\n ", e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m || "expected true"); };

const HEAD = 5_000_000;
// An RPC like Arbitrum's free ones: logs for 100 blocks at most
function fakeRpc(limit) {
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    const { method, params } = JSON.parse(init.body);
    if (method === "eth_blockNumber") return { json: async () => ({ result: "0x" + HEAD.toString(16) }) };
    const span = parseInt(params[0].toBlock, 16) - parseInt(params[0].fromBlock, 16) + 1; calls.push(span);
    return { json: async () => (span > limit ? { error: { message: `ranges over ${limit} blocks are not supported on free plan` } } : { result: [] }) };
  };
  return calls;
}
const hub = (cursor) => { const kv = new Map(cursor ? [["c", String(cursor)]] : []); return { kv, get: (k) => kv.get(k) ?? null, set: (k, v) => kv.set(k, String(v)), health: AlertHub.prototype.health }; };
const E = { rpc: "https://rpc.example" }, head = HEAD - 2;
// the window's work: asks for its logs (like tickEvm does) and fails the way the RPC answers
const reader = (h, net) => AlertHub.prototype.scan.call(h, net, E, "c", async (from, to) => { return fetch(E.rpc, { method: "POST", body: JSON.stringify({ method: "eth_getLogs", params: [{ fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16) }] }) }).then((r) => r.json()).then((j) => { if (j.error) throw new Error("eth_getLogs: " + j.error.message); }); });
const hl = (h) => JSON.parse(h.kv.get("health:c"));

await test("Arbitrum: 100-block windows, 4 a minute, progress saved", async () => {
  const calls = fakeRpc(100), h = hub(head - 3000); await reader(h, "arbm");
  ok(calls.length === 4 && calls.every((s) => s === 100), `calls ${calls}`);
  ok(Number(h.kv.get("c")) === head - 3000 + 400, `cursor ${h.kv.get("c")}`); ok(hl(h).err === null, "no error left");
});
await test("Base, 1 request a minute: a refused 2,000 is halved within that minute until accepted", async () => {
  const calls = fakeRpc(100), h = hub(head - 400); await reader(h, "basem");
  ok(calls.at(-1) === 62 && Number(h.kv.get("span:c")) === 124, `calls ${calls}`); // (windows near the head are capped at it)
  const before = calls.length; await reader(h, "basem"); ok(calls.length - before <= 2, "the next minute starts near the size that worked");
  ok(Number(h.kv.get("c")) > head - 5000, "it moved forward"); ok(hl(h).err === null, "no error left");
});
await test("Never re-reads the same failing range forever: progress is kept window by window", async () => {
  fakeRpc(100); const h = hub(head - 3000); await reader(h, "arbm"); const c1 = Number(h.kv.get("c")); await reader(h, "arbm");
  ok(Number(h.kv.get("c")) === c1 + 400, "the second minute continues where the first stopped");
});
await test("Far behind (days): skips to the recent blocks and says so in health", async () => {
  fakeRpc(100); const h = hub(head - 3_000_000); await reader(h, "arbm");
  ok(head - Number(h.kv.get("c")) <= 2 * 3600 * 4, "now within 2 hours of Arbitrum"); ok(hl(h).skipped > 2_000_000, `skipped ${hl(h).skipped}`);
});
await test("Up to date: no request beyond the head", async () => {
  const calls = fakeRpc(100), h = hub(head); await reader(h, "arbm"); ok(calls.length === 0, `calls ${calls}`); ok(hl(h).behind === 0);
});
await test("Another kind of error stops the minute and keeps the cursor (that range is tried again next minute)", async () => {
  globalThis.fetch = async (_u, init) => { const { method } = JSON.parse(init.body); return { json: async () => (method === "eth_blockNumber" ? { result: "0x" + HEAD.toString(16) } : { error: { message: "internal server error" } }) }; };
  const h = hub(head - 500); await reader(h, "arbm"); ok(Number(h.kv.get("c")) === head - 500, "cursor unchanged"); ok(/internal/.test(hl(h).err), "error recorded");
});
await test("Rate limited: stops for this minute without shrinking windows or losing progress", async () => {
  let n = 0; globalThis.fetch = async (_u, init) => { const { method } = JSON.parse(init.body); return { json: async () => (method === "eth_blockNumber" ? { result: "0x" + HEAD.toString(16) } : ++n > 1 ? { error: { message: "rate limited" } } : { result: [] }) }; };
  const h = hub(head - 3000); await reader(h, "arbm"); ok(Number(h.kv.get("c")) === head - 3000 + 100, `cursor ${h.kv.get("c")}`); ok(n === 2, `requests ${n}`);
});
const E2 = { rpc: "https://one.example", rpc2: "https://two.example" };
const two = (h, net) => AlertHub.prototype.scan.call(h, net, E2, "c", async (from, to, url) => { const j = await (await fetch(url, { method: "POST", body: JSON.stringify({ method: "eth_getLogs", params: [{ fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16) }] }) })).json(); if (j.error) throw new Error(j.error.message); });
const pair = (one, head2 = HEAD) => { const seen = []; globalThis.fetch = async (u, init) => { const { method, params } = JSON.parse(init.body), second = u.includes("two");
  if (!second) { const e = one(method); if (e) return { json: async () => ({ error: { message: e } }) }; }
  if (method === "eth_blockNumber") return { json: async () => ({ result: "0x" + (second ? head2 : HEAD).toString(16) }) };
  const a = parseInt(params[0].fromBlock, 16), b = parseInt(params[0].toBlock, 16); if (second && b - a >= 100) return { json: async () => ({ error: { message: "ranges over 100 blocks are not supported" } }) };
  seen.push([a, b]); return { json: async () => ({ result: [] }) }; }; return seen; };
await test("Base refused all day (Dec 21): the second RPC reads every block, none skipped", async () => {
  const h = hub(head - 90), seen = pair((m) => (m === "eth_getLogs" ? "Rate limit exceeded" : null)); await two(h, "basem");
  ok(Number(h.kv.get("c")) === head && hl(h).err === null && hl(h).skipped === 0, JSON.stringify(hl(h))); ok(seen[0][0] === head - 89 && seen.at(-1)[1] === head);
});
await test("The first RPC doesn't answer at all: the second still reads", async () => { const h = hub(head - 50); pair(() => "service unavailable"); await two(h, "ethm"); ok(Number(h.kv.get("c")) === head); });
await test("A second RPC that's a few blocks behind never marks unread blocks as read", async () => { const h = hub(head - 50); pair(() => "Rate limit exceeded", HEAD - 20); await two(h, "basem"); ok(Number(h.kv.get("c")) === head - 20, h.kv.get("c")); });
await test("An hour behind on Base: nothing skipped, back to current in one read", async () => { const h = hub(head - 1800); pair(() => null); await two(h, "basem"); ok(Number(h.kv.get("c")) === head && hl(h).skipped === 0); });
await test("Too old for the first RPC: straight to the second, window size untouched", async () => { const h = hub(head - 150); pair((m) => (m === "eth_getLogs" ? "Archive requests require a personal token" : null)); await two(h, "opm"); ok(Number(h.kv.get("c")) === head && !h.kv.has("span:c")); });
await test("Both refuse: the cursor stays put and the error shows", async () => { globalThis.fetch = async () => ({ json: async () => ({ error: { message: "Rate limit exceeded" } }) }); const h = hub(head - 50); await two(h, "basem"); ok(Number(h.kv.get("c")) === head - 50 && /Rate/.test(hl(h).err)); });
// Three sources: publicnode refuses, 48 Club answers its latest 250 blocks, dRPC mostly refuses
const bnb = (h, answers) => { const seen = []; globalThis.fetch = async (u, init) => { const { method, params } = JSON.parse(init.body), who = u.includes("48.club") ? "near" : u.includes("two") ? "two" : "one";
  const R = (x) => ({ json: async () => x }); if (!answers[who]) return R({ error: { message: "You reached Public endpoint rate limit, please upgrade to paid plan" } });
  if (method === "eth_blockNumber") return R({ result: "0x" + HEAD.toString(16) }); const a = parseInt(params[0].fromBlock, 16), b = parseInt(params[0].toBlock, 16);
  if (who === "near" && a < HEAD - 250) return R({ error: { message: `only the latest 250 blocks are served: fromBlock must be >= ${HEAD - 250}` } });
  if (who === "two" && b - a >= 100) return R({ error: { message: "ranges over 100 blocks are not supported on free plan" } }); seen.push([who, a, b]); return R({ result: [] }); }; return two(h, "bnbm").then(() => seen); };
await test("BNB refused by the first RPC: 48 Club reads that same minute, and health says so", async () => { const h = hub(head - 134), seen = await bnb(h, { near: true });
  ok(Number(h.kv.get("c")) === head && seen.length === 1 && seen[0][0] === "near", JSON.stringify(seen)); ok(hl(h).err === null && hl(h).via === 2 && /rate limit/.test(hl(h).refused), JSON.stringify(hl(h))); });
await test("BNB further behind than 48 Club goes: newest blocks now, the rest as soon as another answers, each block once", async () => { const h = hub(head - 700);
  const s1 = await bnb(h, { near: true }); ok(Number(h.kv.get("c")) === head && s1.length === 1 && s1[0][1] === head - 239 && s1[0][2] === head, JSON.stringify(s1)); ok(hl(h).holes === 460 && hl(h).skipped === 0 && hl(h).err === null, JSON.stringify(hl(h)));
  const s2 = await bnb(h, { near: true, two: true }); ok(s2.length === 1 && s2[0][1] === head - 699 && s2[0][2] === head - 600 && hl(h).holes === 360, JSON.stringify([s2, hl(h)]));
  const s3 = await bnb(h, { one: true }); ok(s3.length === 1 && s3[0][1] === head - 599 && s3[0][2] === head - 240 && hl(h).holes === 0, JSON.stringify([s3, hl(h)])); });
await test("A hole too old for any source is counted as skipped, not kept forever", async () => { const h = hub(head); h.kv.set("holes:c", JSON.stringify([[head - 9000, head - 8901]])); await bnb(h, { near: true }); ok(hl(h).skipped === 100 && hl(h).holes === 0, JSON.stringify(hl(h))); });
await test("BNB answered by the first RPC: the others aren't asked", async () => { const h = hub(head - 134), seen = await bnb(h, { one: true, near: true, two: true }); ok(seen.length === 1 && seen[0][0] === "one" && hl(h).via === 1); });
await test("BNB refused everywhere: the cursor stays put", async () => { const h = hub(head - 134); await bnb(h, {}); ok(Number(h.kv.get("c")) === head - 134 && /rate limit/.test(hl(h).err)); });
await test("Base refused for good (300 blocks a minute): the second RPC gains on it, no block skipped", async () => { const h = hub(head - 4200), seen = pair(() => "Rate limit exceeded"); await two(h, "basem");
  ok(Number(h.kv.get("c")) === head - 4200 + 600 && hl(h).skipped === 0, h.kv.get("c")); ok(seen[0][0] === head - 4199 && seen.every((x, i) => !i || x[0] === seen[i - 1][1] + 1), "contiguous"); });
await test("The minute's checks run one at a time, real money first, and one that fails doesn't stop the rest", async () => {
  let live = 0, most = 0; const order = [];
  await runChecks(async (path) => { live++; most = Math.max(most, live); order.push(path); await new Promise((r) => setTimeout(r, 1)); live--; if (path.includes("bnbm")) throw new Error("down"); }, 1200);
  ok(most === 1, `at once: ${most}`); ok(order.length === CHECKS.length && new Set(order).size === order.length && order.every((p) => p.includes("at=1200")));
  const i = (k) => order.findIndex((p) => p.includes(k)); ok(["ethm", "basem", "arbm", "opm", "polm", "bnbm", "avaxm", "hypem"].every((k) => i(`net=${k}&`) >= 0 && i(`net=${k}&`) < i("/tick?")), order.join(" ")); ok(i("/recv") > 0 && i("/tickrelay") > 0 && i("net=hoodi&") > 0);
});
await test("A real-money network every source refused is tried once more at the end of the round, never a third time", async () => {
  const order = [], R = (x) => ({ json: async () => x }); await runChecks(async (p) => { order.push(p); return R({ ok: true, again: p.includes("net=basem&") }); }, 60);
  ok(order.length === CHECKS.length + 1 && order.at(-1).includes("net=basem&") && order.filter((p) => p.includes("net=basem&")).length === 2, order.join(" "));
});
await test("The hub asks for that second try only when a real-money network ends with an error", async () => {
  const ask = async (net, err, real = true) => { const h = Object.create(AlertHub.prototype); Object.assign(h, { env: {}, get: (k) => (k === `health:cursor_${net}` ? JSON.stringify({ err }) : null), tickNet: async () => {} });
    return (await (await h.fetch(new Request(`https://hub/ticknet?net=${net}&at=60`, { method: "POST" }))).json()); };
  ok((await ask("basem", "Rate limit exceeded")).again === true); ok((await ask("basem", null)).again === false); ok((await ask("base", "Rate limit exceeded")).again === false);
});
await test("A check still going from the minute before isn't started twice; it can run again after, even if it failed", async () => {
  const h = {}, once = AlertHub.prototype.once; let n = 0, free; const gate = new Promise((r) => (free = r));
  const first = once.call(h, "net:ethm", async () => { n++; await gate; }); ok((await once.call(h, "net:ethm", async () => { n++; })) === false && n === 1); ok(await once.call(h, "net:basem", async () => {}));
  free(); ok(await first); ok((await once.call(h, "net:ethm", async () => { throw new Error("test: expected"); })) === false); ok(await once.call(h, "net:ethm", async () => { n++; }) && n === 2);
});
await test("Test networks: v1 on even minutes, v2 on odd; main networks every minute", async () => {
  const seen = [], h = { tickEvm: async (k) => seen.push("v1:" + k), tickEvmV2: async (k) => seen.push("v2:" + k), tickRemind: async () => {} }, T = AlertHub.prototype.tickNet;
  for (const at of [1200, 1260]) for (const k of ["hypem", "arb", "nope"]) await T.call(h, k, at); ok(seen.join() === "v1:hypem,v1:arb,v1:hypem,v2:arb", seen.join());
});
await test("First run on a network: starts at the head", async () => {
  fakeRpc(100); const h = hub(0); await reader(h, "arbm"); ok(Number(h.kv.get("c")) === head);
});
await test("After a replacement, the old Safe contract keeps being watched, and its withdrawal numbers don't mix with the new one's", async () => {
  const E = (await import("../app/config-evm.js")).EVM_MAIN.arbm, was = { address: E.address, prev: E.prev }, NEW = "0x" + "12".repeat(20), OLD = "0x" + "34".repeat(20), who = "0x" + "ab".repeat(20);
  E.address = NEW; E.prev = [{ address: OLD, fromBlock: 1, v: 4 }];
  try {
    let asked = null; const notes = [], saved = new Map();
    const w = (v) => BigInt(v).toString(16).padStart(64, "0"), log = (address, amount) => ({ address, topics: ["0xad65ccfc174897eef69da71a716496cd0717964f56b90c4f4f0dbfedd0e0be17", "0x" + w(who)], data: "0x" + w(1) + w(who) + w(amount) + w(9) }); // WithdrawalQueued
    globalThis.fetch = async (_u, init) => { asked = JSON.parse(init.body).params[0]; return { json: async () => ({ result: [log(OLD, 5n), log(NEW, 7n)] }) }; };
    const h = { watched: () => [who], scan: async (_n, _E, _c, run) => run(1, 2, "https://rpc.example"), noteRelease() {}, notify: async (n, w) => notes.push(w.val), sql: { exec: (q, net, k, d) => { if (/INSERT/.test(q)) saved.set(k, d); return { toArray: () => [] }; } } };
    await AlertHub.prototype.tickEvm.call(h, "arbm", 0);
    ok(JSON.stringify(asked.address) === JSON.stringify([NEW, OLD]), "asks both contracts: " + JSON.stringify(asked.address)); ok(notes.length === 2, "both alert"); ok(saved.size === 2, "one entry each: " + [...saved.keys()]);
  } finally { Object.assign(E, was); }
});

console.log(`${passed} passed, ${failed} failed`); if (failed) process.exit(1);
