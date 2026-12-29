// The name of a token in alerts: known coins without reading, the second RPC when the first is down, a failure never
// remembered, and no made-up amount. Run: node worker/tokenname.test.mjs
import { register } from "node:module"; import assert from "node:assert";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { if (s === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject {}", shortCircuit: true }; return n(s, c); }`));
const { tokenAsset } = await import("./hub.js"), { message } = await import("./alerts.js");
const E = { rpc: "https://one.example", rpc2: "https://two.example" }, T = "0x" + "33".repeat(20), guess = (token) => ({ unit: `tokens (${token.slice(0, 4)}…${token.slice(-4)})`, decimals: 18, token });
const str = (s) => "0x" + "20".padStart(64, "0") + s.length.toString(16).padStart(64, "0") + Buffer.from(s).toString("hex").padEnd(64, "0");
let up = {}, calls = 0, NAME = "SHFL";
globalThis.fetch = async (url, init) => { calls++; if (!up[new URL(url).host]) throw new Error("down"); const { params } = JSON.parse(init.body); return { json: async () => ({ result: params[0].data === "0x95d89b41" ? str(NAME) : "0x" + (6).toString(16).padStart(64, "0") }) }; };
const wd = (asset, amount, lang = "en") => message({ type: "requested", id: 1, amount, dest: T, readyAt: 1000 + 259200, asset }, { net: "arbm", owner: T, now: 1000, lang });
const text = (m) => (typeof m === "string" ? m : m.text);

const ARB = "0x912CE59144191C1204E64559FE8253a0e49E6548", arb = await tokenAsset("arbm", E, guess(ARB));
assert.equal(calls, 0); assert.equal(arb.unit, "ARB"); assert.match(text(wd(arb, "12500000000000000000")), /12\.5 ARB/);
assert.deepEqual([(await tokenAsset("bnbm", E, guess("0x55d398326f99059fF775485246999027B3197955"))).decimals], [18]); // BNB Chain's USDT has 18, not 6

const none = await tokenAsset("arbm", E, guess(T)); // both down: no amount, in both languages
assert.equal(none.decimals, null); assert.match(text(wd(none, "5000000")), /Withdrawal of tokens \(0x33…3333\) started/); assert.match(text(wd(none, "5000000", "fr")), /jetons \(0x33…3333\)/); assert.doesNotMatch(text(wd(none, "5000000")), /0\.0/);
up = { "two.example": true }; // the first is still down: the second answers, and the earlier failure wasn't remembered
const got = await tokenAsset("arbm", E, guess(T)); assert.deepEqual([got.unit, got.decimals], ["SHFL", 6]); assert.match(text(wd(got, "5000000")), /5 SHFL/);
const n = calls; await tokenAsset("arbm", E, guess(T)); assert.equal(calls, n); // read once
// a token that borrows a known name, or uses look-alike letters, goes by its address
for (const [i, nm] of ["USDC", "usdc.", "ETH", "U\u0405DC"].entries()) { NAME = nm; const F = "0x" + String(i + 4).repeat(40), a = await tokenAsset("arbm", E, guess(F)); assert.match(a.unit, /^tokens \(0x/, nm); assert.match(text(wd(a, "5000000")), /5 tokens \(0x/); assert.match(text(wd(a, "5000000", "fr")), /5 jetons \(0x/); }
NAME = "USDC.e"; assert.equal((await tokenAsset("arbm", E, guess("0x" + "9".repeat(40)))).unit, "USDC.e");
console.log("ok: token names in alerts");
