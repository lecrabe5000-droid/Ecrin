// GET /api/token-logo?net=arbm&addr=0x… → the token's own logo, as a picture the wallet can keep on the device.
// The address decides (never the name, so a copy can't borrow a real coin's logo): Ecrin's coin list first, then
// CoinGecko and LI.FI. The wallet asks Ecrin instead of a dozen picture hosts: one fast, cached place to load from.
import { BRIDGE_NETS } from "./bridge.js";
import { logoFor } from "./tokens.js";
const CHAIN = { ethm: "ethereum", basem: "base", arbm: "arbitrum", opm: "optimism", polm: "polygon", bnbm: "bsc", avaxm: "avalanche", hypem: "hyperevm", solm: "solana" };
const ADDR = { evm: /^0x[0-9a-fA-F]{40}$/, sol: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ };
const PIC = /^image\/(png|jpe?g|webp|gif|avif|svg\+xml)\b/i, MAX = 600_000;
// (sandbox: a drawing opened on its own can never run anything on Ecrin's address)
const HEAD = { "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" };
const none = (status, age) => new Response(null, { status, headers: { ...HEAD, "Cache-Control": age ? `public, max-age=${age}` : "no-store" } });
let list = null, listAt = 0;
async function listed(env, origin, k, addr) {
  if (!list || Date.now() - listAt > 6 * 3600_000) {
    const d = await env.ASSETS?.fetch(new Request(`${origin}/coins.json`)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (d?.coins) { list = new Map(); listAt = Date.now(); for (const c of d.coins) if (/^https:\/\//.test(c.l || "")) for (const [n, v] of Object.entries(c.on || {})) list.set(`${n}:${String(v[0]).toLowerCase()}`, c.l); }
  }
  return list?.get(`${k}:${addr.toLowerCase()}`) || null;
}
export async function handleTokenLogo(request, env = {}, get = fetch) {
  if (request.method !== "GET") return none(405);
  const url = new URL(request.url), k = url.searchParams.get("net") || "", addr = url.searchParams.get("addr") || "";
  if (!CHAIN[k] || !ADDR[BRIDGE_NETS[k]?.fam]?.test(addr)) return none(400);
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request(`https://cache.ecrin/token-logo/${k}/${BRIDGE_NETS[k].fam === "evm" ? addr.toLowerCase() : addr}`);
  const hit = cache && (await cache.match(key)); if (hit) return hit;
  const tried = new Set();
  for (const find of [() => listed(env, url.origin, k, addr), () => logoFor(CHAIN[k], addr, env, get)]) {
    const src = await find().catch?.(() => null); if (!src || tried.has(src)) continue; tried.add(src);
    const r = await get(src, { headers: { accept: "image/*" }, signal: AbortSignal.timeout(6000) }).catch(() => null);
    if (!r?.ok || !PIC.test(r.headers.get("content-type") || "") || Number(r.headers.get("content-length") || 0) > MAX) continue;
    const pic = await r.arrayBuffer().catch(() => null); if (!pic?.byteLength || pic.byteLength > MAX) continue;
    const res = new Response(pic, { headers: { ...HEAD, "Content-Type": r.headers.get("content-type"), "Cache-Control": "public, max-age=604800" } });
    if (cache) await cache.put(key, res.clone()); return res;
  }
  return tried.size ? none(502) : none(404, 600); // found but not reachable: ask again; no logo known: not before 10 minutes
}
