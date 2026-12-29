// Buy and sell crypto with MoonPay. MoonPay takes the payment and does the identity checks; Ecrin only builds the link
// to MoonPay's page with the user's own address filled in, and signs it (MoonPay requires a signature when a link
// carries a wallet address). The server never touches money, cards or keys.
//   GET  /api/buy/status                                      → { on, test, coins, testOn, liveOn, coinsTest, coinsLive }
//   GET  /api/buy?net=&addr=&coin=native|usdc&lang=&ext=      → { url, test }       (buy, coins sent to addr)
//   GET  /api/buy/sell?net=&addr=&coin=&lang=&ext=            → { url, test }       (sell: MoonPay pays out to a bank
//        account or card; the wallet then shows the send to MoonPay's deposit address, for the user to confirm)
//   GET  /api/buy/tx?ext=&kind=buy|sell&main=0|1              → { status, ... }     (a purchase's or sale's progress)
//   POST /api/buy/hook                                        MoonPay's webhooks (signed: Moonpay-Signature-V2)
// Cloudflare variables (Settings → Variables and Secrets). Test keys open MoonPay's sandbox, for Testnet only; live
// keys open the real MoonPay, for Mainnet only. Both can be set at once.
//   MOONPAY_PK_TEST, MOONPAY_SECRET_KEY_TEST (secret), MOONPAY_WEBHOOK_KEY_TEST (secret)
//   MOONPAY_PK_LIVE, MOONPAY_SECRET_KEY_LIVE (secret), MOONPAY_WEBHOOK_KEY_LIVE (secret)
//   (MOONPAY_PK and MOONPAY_SECRET_KEY still work: test or live by the key's prefix.)
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...CORS } });

// Ecrin network (without the mainnet "m") → MoonPay network codes, and the codes we expect for the coin and USDC.
export const NETS = {
  sol: { nc: ["solana"], native: "sol", usdc: "usdc_sol", fam: "sol" },
  eth: { nc: ["ethereum"], native: "eth", usdc: "usdc", fam: "evm" },
  base: { nc: ["base"], native: "eth_base", usdc: "usdc_base", fam: "evm" },
  arb: { nc: ["arbitrum"], native: "eth_arbitrum", usdc: "usdc_arbitrum", fam: "evm" },
  op: { nc: ["optimism"], native: "eth_optimism", usdc: "usdc_optimism", fam: "evm" },
  pol: { nc: ["polygon"], native: "pol_polygon", usdc: "usdc_polygon", fam: "evm" },
  bnb: { nc: ["bnb_chain", "binance_smart_chain", "bsc"], native: "bnb_bsc", usdc: "usdc_bsc", fam: "evm" },
  avax: { nc: ["avalanche_c_chain", "avalanche"], native: "avax_cchain", usdc: "usdc_cchain", fam: "evm" },
  sui: { nc: ["sui"], native: "sui", usdc: "usdc_sui", fam: "sui" },
  tron: { nc: ["tron"], native: "trx", usdc: null, fam: "tron" },
  btc: { nc: ["bitcoin"], native: "btc", usdc: null, fam: "btc" },
  xrp: { nc: ["ripple", "xrp", "xrp_ledger"], native: "xrp", usdc: null, fam: "xrp" },
};
const ADDR = { sol: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, evm: /^0x[0-9a-fA-F]{40}$/, sui: /^0x[0-9a-fA-F]{64}$/, tron: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  btc: /^(?:(?:bc1|tb1)[02-9ac-hj-np-z]{11,71}|[13mn2][1-9A-HJ-NP-Za-km-z]{25,34})$/, xrp: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/ };

/** "solm" → { base: "sol", main: true }; "sol" → { base: "sol", main: false }; unknown → null. */
export function parseNet(key) {
  const k = String(key || "");
  if (NETS[k]) return { base: k, main: false };
  if (k.endsWith("m") && NETS[k.slice(0, -1)]) return { base: k.slice(0, -1), main: true };
  return null;
}
export const keyMode = (env) => (/^pk_live_/.test(env.MOONPAY_PK || "") ? "live" : /^pk_test_/.test(env.MOONPAY_PK || "") ? "test" : null);
/** The keys for Mainnet (live) or Testnet (test): the _LIVE/_TEST ones, else MOONPAY_PK/SECRET_KEY if their prefix fits. */
export function keys(env, main) {
  const m = main ? "live" : "test", M = m.toUpperCase();
  const pk = env[`MOONPAY_PK_${M}`] || (keyMode(env) === m ? env.MOONPAY_PK : ""), sk = env[`MOONPAY_SECRET_KEY_${M}`] || (keyMode(env) === m ? env.MOONPAY_SECRET_KEY : "");
  return new RegExp(`^pk_${m}_`).test(pk || "") && sk ? { pk, sk, mode: m, hook: env[`MOONPAY_WEBHOOK_KEY_${M}`] || "" } : null;
}
export const buyOn = (env) => !!(keys(env, false) || keys(env, true));

/** Picks MoonPay's currency code for a network and coin from MoonPay's own list (so a renamed code still works),
 *  falling back to the expected code when the list can't be read. */
export function pickCode(list, base, coin) {
  const n = NETS[base], want = coin === "usdc" ? n.usdc : n.native;
  if (!want) return null;
  const live = (Array.isArray(list) ? list : []).filter((c) => c?.type === "crypto" && !c.isSuspended && n.nc.includes(String(c.metadata?.networkCode || "").toLowerCase()));
  if (!live.length) return want;
  if (live.some((c) => c.code === want)) return want;
  const m = coin === "usdc" ? live.find((c) => /^usdc(_|$)/.test(c.code)) : live.find((c) => !c.metadata?.contractAddress);
  return m ? m.code : null;
}

let cache = { at: 0, list: null };
async function currencies() {
  if (cache.list && Date.now() - cache.at < 6 * 3600e3) return cache.list;
  try {
    const r = await fetch("https://api.moonpay.com/v3/currencies", { headers: { Accept: "application/json" } });
    if (r.ok) { const list = await r.json(); if (Array.isArray(list)) cache = { at: Date.now(), list }; }
  } catch (_) {}
  return cache.list;
}

/** Which coins MoonPay offers per network, right now: in test mode only those MoonPay marks as test-mode ready.
 *  { sol: { native: true, usdc: false }, ... }; unknown (list unreachable) is left out, and the wallet tries anyway. */
export async function coinSupport(mode, list) {
  list = list || (await currencies()); if (!Array.isArray(list)) return {};
  const out = {};
  for (const base of Object.keys(NETS)) {
    const row = {};
    for (const coin of ["native", "usdc"]) {
      const code = pickCode(list, base, coin), c = code && list.find((x) => x.code === code);
      row[coin] = !!c && !c.isSuspended && (mode !== "test" || c.supportsTestMode === true);
      if (coin === "native") row.sell = row.native && c.isSellSupported !== false; // selling: the network's own coin only
    }
    out[base] = row;
  }
  return out;
}

/** MoonPay's signature: base64 HMAC-SHA256 of the query string (with its "?"), keyed with the secret key. */
export async function sign(query, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(query)));
  return btoa(String.fromCharCode(...mac));
}

const EXT = /^ecr_[a-z0-9]{12,40}$/;
const HOSTS = { buy: { live: "https://buy.moonpay.com", test: "https://buy-sandbox.moonpay.com" }, sell: { live: "https://sell.moonpay.com", test: "https://sell-sandbox.moonpay.com" } };

/** A purchase or sale as the wallet shows it: MoonPay's fields, only those it needs (no names, emails or card data). */
export function slim(t, kind) {
  if (!t || typeof t !== "object") return null;
  const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const dep = t.depositWallet || {};
  return { kind, id: t.id || null, status: String(t.status || "pending"), failure: t.failureReason || null, updated: t.updatedAt || t.createdAt || null,
    coin: (kind === "sell" ? t.baseCurrency?.code || t.baseCurrencyCode : t.currency?.code || t.currencyCode) || null,
    crypto: num(kind === "sell" ? t.baseCurrencyAmount : t.quoteCurrencyAmount), fiat: num(kind === "sell" ? t.quoteCurrencyAmount : t.baseCurrencyAmount),
    fiatCode: (kind === "sell" ? t.quoteCurrency?.code || t.quoteCurrencyCode : t.baseCurrency?.code || t.baseCurrencyCode) || null,
    txHash: t.cryptoTransactionId || null,
    deposit: kind === "sell" ? (dep.walletAddress || t.depositWalletAddress || null) : null, depositTag: kind === "sell" ? (dep.walletAddressTag || t.depositWalletAddressTag || null) : null };
}

/** MoonPay's webhook signature: header "t=<time>,s=<hex HMAC-SHA256 of `${t}.${body}` with the webhook key>". */
export async function hookOk(header, body, key) {
  const parts = Object.fromEntries(String(header || "").split(",").map((x) => x.trim().split("=")).filter((x) => x.length === 2));
  if (!parts.t || !parts.s || !key) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${parts.t}.${body}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (mac.length !== parts.s.length) return false;
  let d = 0; for (let i = 0; i < mac.length; i++) d |= mac.charCodeAt(i) ^ parts.s.charCodeAt(i);
  return d === 0;
}

const hub = (env) => env.HUB?.get(env.HUB.idFromName("main"));

export async function handleBuy(request, env) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  // MoonPay's webhooks: checked against the live or test webhook key, then kept for the wallet to read.
  if (path === "/api/buy/hook") {
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const body = await request.text(), sig = request.headers.get("Moonpay-Signature-V2");
    // Which key signed it says whether it is real money: the two never mix.
    const from = (await hookOk(sig, body, keys(env, true)?.hook)) ? "live" : (await hookOk(sig, body, keys(env, false)?.hook)) ? "test" : null;
    if (!from) return json({ error: "Bad signature" }, 401);
    let ev; try { ev = JSON.parse(body); } catch { return json({ error: "Bad body" }, 400); }
    const t = ev?.data, kind = /sell/i.test(ev?.type || "") ? "sell" : "buy", ext = t?.externalTransactionId;
    if (ext && EXT.test(ext) && hub(env)) await hub(env).fetch("https://hub/rampset", { method: "POST", body: JSON.stringify({ ext: `${from}:${kind}:${ext}`, data: slim(t, kind) }) });
    return json({ ok: true });
  }
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const live = keys(env, true), test = keys(env, false);

  if (path === "/api/buy/status") {
    const list = live || test ? await currencies() : null;
    const coinsTest = test ? await coinSupport("test", list) : null, coinsLive = live ? await coinSupport("live", list) : null;
    // on/test/coins: what wallets before 0.30.91 read (one mode at a time; Testnet first, as before)
    return json({ on: !!(live || test), test: !!test || (!live && keyMode(env) === "test"), coins: test ? coinsTest : coinsLive, testOn: !!test, liveOn: !!live, coinsTest, coinsLive });
  }

  // A purchase's or sale's progress: from MoonPay's webhook when it came, else asked from MoonPay with the public key.
  if (path === "/api/buy/tx") {
    const ext = url.searchParams.get("ext") || "", kind = url.searchParams.get("kind") === "sell" ? "sell" : "buy", k = url.searchParams.get("main") === "1" ? live : test;
    if (!EXT.test(ext)) return json({ error: "Unknown purchase" }, 400);
    const kept = hub(env) ? await hub(env).fetch(`https://hub/rampget?ext=${url.searchParams.get("main") === "1" ? "live" : "test"}:${kind}:${ext}`).then((r) => r.json()).catch(() => null) : null;
    if (kept?.status && (Date.now() - kept.at < 60_000 || /completed|failed/.test(kept.status))) return json(kept);
    if (!k) return json(kept || { status: "unknown" });
    const api = kind === "sell" ? `https://api.moonpay.com/v3/sell_transactions/ext/${ext}` : `https://api.moonpay.com/v1/transactions/ext/${ext}`;
    const r = await fetch(`${api}?apiKey=${encodeURIComponent(k.pk)}`, { headers: { Accept: "application/json" } }).catch(() => null);
    if (!r || r.status === 404) return json(kept || { status: "waiting" }); // not created yet: the person is still on MoonPay's page
    if (!r.ok) return json(kept || { status: "unknown" });
    const j = await r.json().catch(() => null), t = Array.isArray(j) ? j[j.length - 1] : j;
    return json(slim(t, kind) || kept || { status: "waiting" });
  }

  if (!buyOn(env)) return json({ error: "Buying with a card is coming soon.", code: "BUY_SOON" }, 503);
  const sell = path === "/api/buy/sell", q = url.searchParams, net = parseNet(q.get("net")), addr = q.get("addr") || "", coin = q.get("coin") === "usdc" ? "usdc" : "native";
  if (!net) return json({ error: `This network can't be ${sell ? "sold from" : "bought on"} yet.` }, 400);
  const k = keys(env, net.main);
  if (!k) return json({ error: net.main ? `${sell ? "Selling" : "Buying"} on Mainnet opens soon.` : "Test purchases aren't open right now.", code: "BUY_SOON" }, 503);
  if (!ADDR[NETS[net.base].fam].test(addr)) return json({ error: "That address doesn't match this network." }, 400);
  const list = await currencies(), code = pickCode(list, net.base, coin);
  if (!code) return json({ error: "MoonPay doesn't offer this coin on this network." }, 400);
  const cur = Array.isArray(list) ? list.find((x) => x.code === code) : null;
  if (k.mode === "test" && cur && cur.supportsTestMode !== true) return json({ error: "MoonPay's test mode doesn't offer this coin. It opens with mainnet.", code: "BUY_NOT_IN_TEST" }, 400);
  if (sell && cur && cur.isSellSupported === false) return json({ error: "MoonPay doesn't buy this coin back yet." }, 400);
  const p = sell ? new URLSearchParams({ apiKey: k.pk, baseCurrencyCode: code, refundWalletAddress: addr, colorCode: "#2F5BFF", language: q.get("lang") === "fr" ? "fr" : "en" })
    : new URLSearchParams({ apiKey: k.pk, currencyCode: code, walletAddress: addr, colorCode: "#2F5BFF", language: q.get("lang") === "fr" ? "fr" : "en" });
  if (EXT.test(q.get("ext") || "")) p.set("externalTransactionId", q.get("ext"));
  if (sell) p.set("redirectURL", "https://ecrinprotocol.app/moonpay/"); // a page that says to go back to Ecrin
  if (q.get("theme") === "light" || q.get("theme") === "dark") p.set("theme", q.get("theme"));
  const query = "?" + p.toString();
  return json({ url: `${HOSTS[sell ? "sell" : "buy"][k.mode]}/${query}&signature=${encodeURIComponent(await sign(query, k.sk))}`, test: k.mode === "test", code });
}
