import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { parseNet, pickCode, sign, handleBuy, keyMode } from "./buy.js";
assert.deepEqual(parseNet("solm"), { base: "sol", main: true }); assert.deepEqual(parseNet("base"), { base: "base", main: false }); assert.equal(parseNet("hype"), null);
// signature matches MoonPay's documented Node recipe
const q = "?apiKey=pk_test_x&currencyCode=sol&walletAddress=abc";
assert.equal(await sign(q, "sk_test_y"), createHmac("sha256", "sk_test_y").update(q).digest("base64"));
// codes: the expected one when listed, a renamed one found by network, fallback when the list is missing
const L = [{ type: "crypto", code: "matic_polygon", metadata: { networkCode: "polygon", contractAddress: null } }, { type: "crypto", code: "usdc_polygon", metadata: { networkCode: "polygon", contractAddress: "0x1" } }];
assert.equal(pickCode(L, "pol", "native"), "matic_polygon"); assert.equal(pickCode(L, "pol", "usdc"), "usdc_polygon"); assert.equal(pickCode(null, "sol", "usdc"), "usdc_sol"); assert.equal(pickCode(null, "tron", "usdc"), null);
// modes: a test key opens the sandbox on Testnet only; nothing without the secret
const env = { MOONPAY_PK: "pk_test_abc", MOONPAY_SECRET_KEY: "sk_test_s" }; assert.equal(keyMode(env), "test");
globalThis.fetch = async () => { throw new Error("offline"); };
const get = (path, e = env) => handleBuy(new Request("https://ecrinprotocol.app" + path), e).then(async (r) => [r.status, await r.json()]);
{ const b = (await get("/api/buy/status"))[1]; assert.equal(b.on, true); assert.equal(b.test, true); assert.deepEqual(b.coins, {}); assert.equal(b.testOn, true); assert.equal(b.liveOn, false); }
{ const b = (await get("/api/buy/status", { MOONPAY_PK: "pk_test_abc" }))[1]; assert.equal(b.on, false); assert.equal(b.test, true); assert.equal(b.coins, null); }
const [s1, b1] = await get("/api/buy?net=sol&addr=9FV9MRrSvGHxyuvAeLKZ7MYs3XCL5mppCjzf4tXzrdx");
assert.equal(s1, 200); assert.ok(b1.url.startsWith("https://buy-sandbox.moonpay.com/?apiKey=pk_test_abc&currencyCode=sol&walletAddress=9FV9")); assert.match(b1.url, /&signature=[^&]+$/);
const u = new URL(b1.url), sig = u.searchParams.get("signature"); u.searchParams.delete("signature"); assert.equal(sig, createHmac("sha256", "sk_test_s").update(u.search).digest("base64"));
assert.equal((await get("/api/buy?net=solm&addr=9FV9MRrSvGHxyuvAeLKZ7MYs3XCL5mppCjzf4tXzrdx"))[0], 503); // mainnet needs a live key
assert.equal((await get("/api/buy?net=eth&addr=9FV9MRrSvGHxyuvAeLKZ7MYs3XCL5mppCjzf4tXzrdx"))[0], 400); // wrong address kind
assert.equal((await get("/api/buy?net=ethm&addr=0x" + "a".repeat(40), { MOONPAY_PK: "pk_live_x", MOONPAY_SECRET_KEY: "s" }))[1].url.slice(0, 26), "https://buy.moonpay.com/?a");
import { coinSupport } from "./buy.js";
const CL = [{ type: "crypto", code: "eth", supportsTestMode: true, metadata: { networkCode: "ethereum", contractAddress: null } }, { type: "crypto", code: "sol", supportsTestMode: false, metadata: { networkCode: "solana", contractAddress: null } }];
const cs = await coinSupport("test", CL); assert.equal(cs.eth.native, true); assert.equal(cs.sol.native, false);
const cl = await coinSupport("live", CL); assert.equal(cl.sol.native, true);

// Test and live keys side by side: Testnet → sandbox, Mainnet → real MoonPay
import { keys, hookOk, slim } from "./buy.js";
const both = { MOONPAY_PK_TEST: "pk_test_t", MOONPAY_SECRET_KEY_TEST: "sk_t", MOONPAY_PK_LIVE: "pk_live_l", MOONPAY_SECRET_KEY_LIVE: "sk_l", MOONPAY_WEBHOOK_KEY_LIVE: "wh_l" };
assert.equal(keys(both, true).pk, "pk_live_l"); assert.equal(keys(both, false).pk, "pk_test_t"); assert.equal(keys({ MOONPAY_PK_LIVE: "pk_test_wrong", MOONPAY_SECRET_KEY_LIVE: "x" }, true), null);
{ const b = (await get("/api/buy/status", both))[1]; assert.equal(b.testOn, true); assert.equal(b.liveOn, true); }
const SOL = "9FV9MRrSvGHxyuvAeLKZ7MYs3XCL5mppCjzf4tXzrdx";
assert.ok((await get(`/api/buy?net=solm&addr=${SOL}`, both))[1].url.startsWith("https://buy.moonpay.com/?apiKey=pk_live_l"));
assert.ok((await get(`/api/buy?net=sol&addr=${SOL}`, both))[1].url.startsWith("https://buy-sandbox.moonpay.com/?apiKey=pk_test_t"));
// Bitcoin and XRP
assert.ok((await get("/api/buy?net=btcm&addr=bc1qjkgw77vksc0acavakhknnjdxhun3vnjelv0sx3", both))[1].url.includes("currencyCode=btc&walletAddress=bc1q"));
assert.ok((await get("/api/buy?net=xrpm&addr=rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh", both))[1].url.includes("currencyCode=xrp&walletAddress=rHb9"));
assert.equal((await get("/api/buy?net=btcm&addr=0xabc", both))[0], 400);
// The purchase id goes along; selling opens MoonPay's sell page, signed, with the refund address and the way back
const ext = "ecr_abcdefghijkl12";
{ const b = (await get(`/api/buy?net=solm&addr=${SOL}&ext=${ext}`, both))[1]; assert.match(b.url, /externalTransactionId=ecr_abcdefghijkl12/); }
{ const b = (await get(`/api/buy?net=solm&addr=${SOL}&ext=bad`, both))[1]; assert.ok(!b.url.includes("externalTransactionId")); }
{ const [st, b] = await get(`/api/buy/sell?net=solm&addr=${SOL}&ext=${ext}`, both); assert.equal(st, 200);
  const u2 = new URL(b.url); assert.equal(u2.origin, "https://sell.moonpay.com"); assert.equal(u2.searchParams.get("baseCurrencyCode"), "sol"); assert.equal(u2.searchParams.get("refundWalletAddress"), SOL);
  assert.equal(u2.searchParams.get("redirectURL"), "https://ecrinprotocol.app/moonpay/");
  const sg = u2.searchParams.get("signature"); u2.searchParams.delete("signature"); assert.equal(sg, createHmac("sha256", "sk_l").update(u2.search).digest("base64")); }
assert.ok((await get(`/api/buy/sell?net=sol&addr=${SOL}`, both))[1].url.startsWith("https://sell-sandbox.moonpay.com/"));
// Webhooks: only MoonPay's signature passes
const body = JSON.stringify({ type: "transaction_updated", data: { externalTransactionId: ext, status: "completed", quoteCurrencyAmount: 0.5, currency: { code: "sol" }, cryptoTransactionId: "5xyz", email: "x@y.z", cardDetails: { last4: "4242" } } });
const t0 = "1700000000", good = `t=${t0},s=${createHmac("sha256", "wh_l").update(`${t0}.${body}`).digest("hex")}`;
assert.equal(await hookOk(good, body, "wh_l"), true); assert.equal(await hookOk(good, body + " ", "wh_l"), false); assert.equal(await hookOk(good, body, "other"), false); assert.equal(await hookOk("", body, "wh_l"), false);
let stored = null; const hubEnv = { ...both, HUB: { idFromName: () => 1, get: () => ({ fetch: async (u, o) => { if (u.includes("rampset")) stored = JSON.parse(o.body); return new Response(JSON.stringify(stored && { ...stored.data, at: Date.now() })); } }) } };
const post = (h) => handleBuy(new Request("https://ecrinprotocol.app/api/buy/hook", { method: "POST", body, headers: h ? { "Moonpay-Signature-V2": h } : {} }), hubEnv);
assert.equal((await post("t=1,s=00")).status, 401); assert.equal(stored, null);
assert.equal((await post(good)).status, 200); assert.equal(stored.ext, "live:buy:" + ext); assert.equal(stored.data.status, "completed"); assert.equal(stored.data.crypto, 0.5);
{ // a sandbox purchase is never kept as a real one, and each is asked for by its own name
  const e2 = { ...hubEnv, MOONPAY_WEBHOOK_KEY_TEST: "wh_t" }, asked = []; e2.HUB = { idFromName: () => 1, get: () => ({ fetch: async (u, o) => { asked.push(o?.body ? JSON.parse(o.body).ext : new URL(u).searchParams.get("ext")); return new Response("null"); } }) };
  const sg = `t=${t0},s=${createHmac("sha256", "wh_t").update(`${t0}.${body}`).digest("hex")}`;
  assert.equal((await handleBuy(new Request("https://ecrinprotocol.app/api/buy/hook", { method: "POST", body, headers: { "Moonpay-Signature-V2": sg } }), e2)).status, 200);
  await handleBuy(new Request(`https://ecrinprotocol.app/api/buy/tx?ext=${ext}&kind=sell&main=1`), e2); assert.deepEqual(asked, ["test:buy:" + ext, "live:sell:" + ext]); }
assert.ok(!JSON.stringify(stored).includes("x@y.z") && !JSON.stringify(stored).includes("4242")); // no personal data kept
{ const r = await handleBuy(new Request(`https://ecrinprotocol.app/api/buy/tx?ext=${ext}&kind=buy&main=1`), hubEnv); const b = await r.json(); assert.equal(b.status, "completed"); assert.equal(b.txHash, "5xyz"); }
// Sale details: MoonPay's deposit address and tag (XRP needs the tag)
const sd = slim({ status: "waitingForDeposit", baseCurrencyAmount: "25", baseCurrency: { code: "xrp" }, depositWallet: { walletAddress: "rDep", walletAddressTag: "123" } }, "sell");
assert.deepEqual([sd.status, sd.crypto, sd.coin, sd.deposit, sd.depositTag], ["waitingForDeposit", 25, "xrp", "rDep", "123"]);
console.log("buy ok");
