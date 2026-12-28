// A token from its address, on whichever network it lives. Two sources: DexScreener's markets, then LI.FI
// (tokens only ever used to price others, like Tether, and moments when the first one is down).
export const TOKEN_ADDR = /^(0x[0-9a-fA-F]{40}|0x[0-9a-fA-F]{1,64}::\w+::\w+|[1-9A-HJ-NP-Za-km-z]{32,44})$/;
const DEX = { ethereum: "ethm", base: "basem", arbitrum: "arbm", optimism: "opm", polygon: "polm", bsc: "bnbm", avalanche: "avaxm", hyperevm: "hypem", solana: "solm", tron: "tronm", sui: "suim" };
const LIFI = { 1: "ethereum", 8453: "base", 42161: "arbitrum", 10: "optimism", 137: "polygon", 56: "bsc", 43114: "avalanche", 999: "hyperevm", 1151111081099710: "solana" };
// Solana, Sui and Tron addresses mean something else with another letter case; 0x ones don't
const same = (a, b) => (/^0x[0-9a-f]{40}$/i.test(b) ? String(a).toLowerCase() === b.toLowerCase() : String(a) === b);
const coin = (chain, address, t) => ({ id: `dex:${chain}:${address}`, name: String(t.name || "").slice(0, 48), symbol: String(t.symbol || "").slice(0, 16), thumb: t.thumb || "", chain, net: DEX[chain], address, usd: Number(t.usd) || null, usd_24h_change: t.day ?? null });

/** Up to three networks, the deepest market first. */
export function fromMarkets(d, q) {
  const out = new Map(), pairs = (Array.isArray(d?.pairs) ? d.pairs : []).slice().sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));
  for (const p of pairs) {
    const t = p.baseToken; if (!t || !same(t.address, q) || !DEX[p.chainId] || out.has(p.chainId)) continue;
    out.set(p.chainId, coin(p.chainId, t.address, { name: t.name, symbol: t.symbol, thumb: p.info?.imageUrl, usd: p.priceUsd, day: p.priceChange?.h24 }));
  }
  return [...out.values()].slice(0, 3);
}
/** LI.FI, asked about this one token on each network: the coins it knows, or null when it answers nowhere. */
export async function fromLifi(q, env = {}, get = fetch) {
  const evm = /^0x[0-9a-f]{40}$/i.test(q), nets = Object.entries(LIFI).filter(([, c]) => (c === "solana") !== evm); if (/::/.test(q)) return [];
  const got = await Promise.all(nets.map(async ([id, chain]) => {
    const r = await get(`https://li.quest/v1/token?chain=${id}&token=${encodeURIComponent(evm ? q.toLowerCase() : q)}`, { headers: env.LIFI_API_KEY ? { "x-lifi-api-key": env.LIFI_API_KEY } : {}, signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (r?.status === 400 || r?.status === 404) return false; // not a token there
    const t = r?.ok ? await r.json().catch(() => null) : null; if (!t) return null;
    return same(t.address, q) ? coin(chain, t.address, { name: t.name, symbol: t.symbol, thumb: t.logoURI, usd: t.priceUSD }) : false;
  }));
  return got.every((x) => x === null) ? null : got.filter(Boolean).slice(0, 3);
}
/** markets() gives DexScreener's JSON and lifi() the coins above, or null when they can't answer. null: nobody could. */
export async function findToken(q, markets, lifi) {
  const d = await markets(), a = fromMarkets(d, q); if (a.length) return a;
  const b = await lifi(); return b?.length ? b : d || b ? [] : null;
}
