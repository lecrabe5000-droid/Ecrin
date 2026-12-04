// Token search by name for the wallet's "Add a token" screen: GET /api/tokens?q=pepe&chain=base
// Looks the name up on DexScreener (public, no key), keeps the chain asked for, one entry per token (its most liquid
// market), and returns the price, 24h volume, market cap and liquidity so a person can tell the real token from copies with the same name.
// Cached for a minute per query. Test networks have no markets: the wallet uses its own checked list there.
const CHAINS = new Set(["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche", "solana"]);
// chain=all: every Ecrin network that holds tokens, answered with Ecrin's network key (for Swap's coin search).
export const DS_NETS = { ethereum: "ethm", base: "basem", arbitrum: "arbm", optimism: "opm", polygon: "polm", bsc: "bnbm", avalanche: "avaxm", solana: "solm", hyperevm: "hypem" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };
const out = (body, status = 200, maxAge = 0) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store", ...CORS } });

/** One row per token, most liquid first; pure, so it can be tested without the network. */
export function pickTokens(pairs, chain, limit = 8) {
  const best = new Map(), all = chain === "all";
  for (const p of Array.isArray(pairs) ? pairs : []) {
    if ((all ? !DS_NETS[p?.chainId] : p?.chainId !== chain) || !p.baseToken?.address) continue;
    const key = `${p.chainId}:${String(p.baseToken.address).toLowerCase()}`, liq = Number(p.liquidity?.usd) || 0;
    const row = { address: String(p.baseToken.address), name: String(p.baseToken.name || "").slice(0, 40), symbol: String(p.baseToken.symbol || "").slice(0, 12),
      price: Number(p.priceUsd) || null, liq, vol: Number(p.volume?.h24) || 0, mcap: Number(p.marketCap) || Number(p.fdv) || 0, icon: /^https:\/\//.test(p.info?.imageUrl || "") ? p.info.imageUrl : null, ...(all ? { net: DS_NETS[p.chainId] } : {}) };
    Object.defineProperty(row, "chain", { value: p.chainId, enumerable: false }); // for the logo lookup, not sent
    const was = best.get(key); if (was) { row.vol += was.vol; row.mcap = Math.max(row.mcap, was.mcap); } // volume adds up across the token's markets
    if (!was || liq > was.liq) best.set(key, row); else { was.vol = row.vol; was.mcap = row.mcap; }
  }
  // Most traded first (24h volume), then the biggest market cap, then liquidity. Copies often show huge liquidity or a
  // made-up market cap in pools nobody trades; real coins are the ones traded, so volume leads.
  return [...best.values()].sort((a, b) => b.vol - a.vol || b.mcap - a.mcap || b.liq - a.liq).slice(0, limit);
}

// A token without a logo gets its own one, looked up by its address (never by name, so a copy can't borrow the real
// coin's logo): CoinGecko first, then LI.FI. Each answer is kept a day.
const CG_PLAT = { ethereum: "ethereum", base: "base", arbitrum: "arbitrum-one", optimism: "optimistic-ethereum", polygon: "polygon-pos", bsc: "binance-smart-chain", avalanche: "avalanche", solana: "solana", hyperevm: "hyperevm" };
const LIFI_CHAIN = { ethereum: 1, base: 8453, arbitrum: 42161, optimism: 10, polygon: 137, bsc: 56, avalanche: 43114, solana: 1151111081099710, hyperevm: 999 };
const https = (u) => (/^https:\/\//.test(u || "") ? u : null);
export async function logoFor(chain, address, env = {}, get = fetch) {
  if (CG_PLAT[chain]) {
    const r = await get(`https://api.coingecko.com/api/v3/coins/${CG_PLAT[chain]}/contract/${encodeURIComponent(address)}`, { headers: { accept: "application/json", ...(env.COINGECKO_KEY ? { "x-cg-demo-api-key": env.COINGECKO_KEY } : {}) } }).catch(() => null);
    if (r?.ok) { const j = await r.json().catch(() => null), u = https(j?.image?.small) || https(j?.image?.thumb); if (u && !/missing_/.test(u)) return u; }
  }
  if (LIFI_CHAIN[chain]) {
    const r = await get(`https://li.quest/v1/token?chain=${LIFI_CHAIN[chain]}&token=${encodeURIComponent(address)}`, { headers: env.LIFI_API_KEY ? { "x-lifi-api-key": env.LIFI_API_KEY } : {} }).catch(() => null);
    if (r?.ok) { const j = await r.json().catch(() => null), u = https(j?.logoURI); if (u) return u; }
  }
  return null;
}
async function fillIcons(rows, env, cache) {
  await Promise.all(rows.filter((t) => !t.icon && t.chain).slice(0, 10).map(async (t) => {
    const key = new Request(`https://cache.ecrin/logo/${t.chain}/${String(t.address).toLowerCase()}`), hit = cache && (await cache.match(key));
    if (hit) { t.icon = https(await hit.text()); return; }
    t.icon = await logoFor(t.chain, t.address, env).catch(() => null);
    if (cache) await cache.put(key, new Response(t.icon || "", { headers: { "cache-control": "public, max-age=86400" } }));
  }));
  return rows;
}

export async function handleTokens(request, env = {}) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") return out({ error: "GET only" }, 405);
  const url = new URL(request.url), q = (url.searchParams.get("q") || "").trim().slice(0, 40), chain = url.searchParams.get("chain") || "";
  if (q.length < 2 || !(CHAINS.has(chain) || chain === "all")) return out({ error: "Give a name (2+ letters) and a known chain." }, 400);
  const cacheKey = new Request(`https://cache.ecrin/tokens?chain=${chain}&q=${encodeURIComponent(q.toLowerCase())}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = cache && (await cache.match(cacheKey)); if (hit) return hit;
  let pairs = [];
  try {
    // DexScreener now and then answers 5xx/429 for a moment: one quiet retry before telling the wallet it's busy.
    const get = () => fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`, { headers: { accept: "application/json" } });
    let r = await get();
    if (!r.ok) { await new Promise((ok) => setTimeout(ok, 400)); r = await get(); }
    if (!r.ok) return out({ error: "Market data is busy. Try again in a moment." }, 502);
    pairs = (await r.json())?.pairs || [];
  } catch (_) { return out({ error: "Market data is unreachable right now." }, 502); }
  const res = out({ tokens: await fillIcons(pickTokens(pairs, chain, chain === "all" ? 20 : 8), env, cache) }, 200, 60);
  if (cache) await cache.put(cacheKey, res.clone());
  return res;
}
