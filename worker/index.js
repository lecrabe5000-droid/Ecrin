// Serves the site from app/, keeps one official address, and runs Ecrin alerts.
// - www and the production workers.dev host redirect (301) to https://ecrinprotocol.app, path and query kept.
//   Version previews (<id>-solana-vault.<account>.workers.dev) are left alone.
// - /api/alerts/* (Telegram link, email sign-up, confirm, unsubscribe), /api/telegram, /api/waitlist and /api/stats go to the AlertHub
//   Durable Object; a cron runs its check every minute once a channel's secret is set.
import { AlertHub, runChecks } from "./hub.js";
import { handleSwap } from "./swap.js";
import { handleRpc } from "./rpc.js";
import { handleRpc2 } from "./rpc2.js";
import { handleTokens } from "./tokens.js";
import { handleTokenLogo } from "./tokenlogo.js";
import { handlePrices } from "./prices.js";
import { handleBuy } from "./buy.js";
import { handleBridge } from "./bridge.js";
import { handleErr, reportServerError } from "./sentry.js";
import { findToken, fromLifi, TOKEN_ADDR } from "./tokenfind.js";

export { AlertHub };

const CANONICAL = "ecrinprotocol.app";
const hub = (env) => env.HUB.get(env.HUB.idFromName("main"));

const worker = {
  // Unexpected errors are reported to Sentry (the route only, nothing from the request), then answered with a plain 500.
  async fetch(request, env, ctx) {
    try { return await worker.__route(request, env); } catch (e) {
      ctx?.waitUntil?.(reportServerError(env, e, new URL(request.url).pathname));
      return Response.json({ error: "Something went wrong on Ecrin's server. Please try again." }, { status: 500 });
    }
  },
  async __route(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www." + CANONICAL || /^solana-vault\.[^.]+\.workers\.dev$/.test(url.hostname)) {
      url.protocol = "https:";
      url.hostname = CANONICAL;
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    // The old long "tour" pages are gone: their links land on the main page, in the same language.
    if (/^\/(tour(\.html)?|classic(\.html)?)\/?$/.test(url.pathname)) return Response.redirect(`https://${CANONICAL}/`, 301);
    if (/^\/fr\/visite(\/(index\.html)?)?$/.test(url.pathname)) return Response.redirect(`https://${CANONICAL}/fr/`, 301);
    if (url.pathname === "/api/swap" || url.pathname === "/api/swap/status") return handleSwap(request, env);
    if (url.pathname === "/api/rpc/sol") return handleRpc(request, env);
    if (url.pathname === "/api/rpc/solm") return handleRpc(request, env, "solm");
    if (url.pathname.startsWith("/api/rpc/")) return handleRpc2(request, env, url.pathname.slice(9));
    if (url.pathname === "/api/tokens") return handleTokens(request, env);
    // Where to reach Ecrin (set in Cloudflare): the wallet and the Support page read this, so a link can change without a release.
    if (url.pathname === "/api/links") {
      const ok = (v, re) => (re.test(String(v || "")) ? String(v) : null);
      return Response.json({
        email: ok(env.SUPPORT_EMAIL, /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i),
        telegram: ok(env.TELEGRAM_GROUP_URL, /^https:\/\/t\.me\/[\w+/-]+$/),
        telegramChannel: ok(env.TELEGRAM_CHANNEL_URL, /^https:\/\/t\.me\/[\w+/-]+$/),
        x: ok(env.X_URL, /^https:\/\/(x|twitter)\.com\/\w+\/?$/),
      }, { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
    }
    // The scam list for phones and the website version: the whole file, so what someone checks never leaves their device.
    // Made once a day by GitHub (.github/workflows/scam-list.yml), kept here six hours at a time.
    if (url.pathname === "/api/scamlist") {
      const r = await fetch("https://github.com/lecrabe5000-droid/Ecrin/releases/download/scam-list/scamlist.bin", { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 21600, "300-599": 0 } }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
      if (!r?.ok) return Response.json({ error: "The list isn't available right now." }, { status: 503, headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } });
      return new Response(r.body, { headers: { "content-type": "application/octet-stream", "cache-control": "public, max-age=43200", "access-control-allow-origin": "*" } });
    }
    if (url.pathname === "/api/prices") return handlePrices(request, env);
    // Any coin, for the wallet's search and coin pages: CoinGecko through Ecrin (phones are often refused directly), cached.
    if (url.pathname === "/api/coin-chart") {
      // Price history for a coin page, through Ecrin with the CoinGecko key, cached 10 minutes.
      const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600" };
      const cache = caches.default, key = new Request(url.toString()), hit = await cache.match(key); if (hit) return hit;
      const id = (url.searchParams.get("id") || "").trim().slice(0, 80), days = ["1", "7", "30", "365"].includes(url.searchParams.get("days")) ? url.searchParams.get("days") : "7";
      if (!/^[a-z0-9-]+$/.test(id)) return Response.json({ prices: [] }, { status: 400, headers: cors });
      const r = await fetch(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`, { headers: { accept: "application/json", ...(env.COINGECKO_KEY ? { "x-cg-demo-api-key": env.COINGECKO_KEY } : {}) } }).catch(() => null);
      if (!r || !r.ok) return Response.json({ prices: [] }, { status: 502, headers: { "Access-Control-Allow-Origin": "*" } });
      const j = await r.json(); const res = Response.json({ prices: j.prices || [] }, { headers: cors }); if ((j.prices || []).length > 2) await cache.put(key, res.clone()); return res;
    }
    if (url.pathname === "/api/token-logo") return handleTokenLogo(request, env);
    if (url.pathname === "/api/coin-by-contract") {
      // Any token by its contract: CoinGecko's id (for the chart), logo, price and market data, cached 15 minutes.
      const PLAT = { ethm: "ethereum", basem: "base", arbm: "arbitrum-one", opm: "optimistic-ethereum", polm: "polygon-pos", bnbm: "binance-smart-chain", avaxm: "avalanche", hypem: "hyperevm", solm: "solana", tronm: "tron", suim: "sui" };
      const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=900" };
      const cache = caches.default, key = new Request(url.toString()), hit = await cache.match(key); if (hit) return hit;
      const plat = PLAT[url.searchParams.get("net")], addr = (url.searchParams.get("addr") || "").trim().slice(0, 120);
      if (!plat || !/^[A-Za-z0-9:_]+$/.test(addr)) return Response.json({ error: "bad request" }, { status: 400, headers: cors });
      const r = await fetch(`https://api.coingecko.com/api/v3/coins/${plat}/contract/${plat === "solana" || plat === "sui" ? addr : addr.toLowerCase()}`, { headers: { accept: "application/json", ...(env.COINGECKO_KEY ? { "x-cg-demo-api-key": env.COINGECKO_KEY } : {}) } }).catch(() => null);
      if (r && r.status === 404) { const res = Response.json({ found: false }, { headers: cors }); await cache.put(key, res.clone()); return res; }
      if (!r || !r.ok) return Response.json({ found: false }, { status: 502, headers: { "Access-Control-Allow-Origin": "*" } });
      const j = await r.json(), m = j.market_data || {}, n = (x) => (typeof x === "number" && isFinite(x) ? x : null);
      const res = Response.json({ found: true, id: j.id, name: j.name, symbol: String(j.symbol || "").toUpperCase(), image: j.image?.large || j.image?.small || null,
        usd: n(m.current_price?.usd), usd_24h_change: n(m.price_change_percentage_24h), usd_market_cap: n(m.market_cap?.usd), usd_24h_vol: n(m.total_volume?.usd),
        about: String(j.description?.en || "").replace(/<[^>]+>/g, "").split(/\n\s*\n/)[0].slice(0, 600) }, { headers: cors });
      await cache.put(key, res.clone()); return res;
    }
    if (url.pathname === "/api/coin-search" || url.pathname === "/api/coin-price") {
      const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" };
      const cache = caches.default, key = new Request(`${url.origin}${url.pathname}?v=2&${url.searchParams}`), hit = await cache.match(key); if (hit) return hit; // v: raised when the shape of the answer changes
      const q = (url.searchParams.get("q") || url.searchParams.get("id") || "").trim().slice(0, 64);
      if (!q) return Response.json({ coins: [] }, { headers: cors });
      // a token's address, on whichever network it lives: see tokenfind.js
      if (url.pathname === "/api/coin-search" && TOKEN_ADDR.test(q)) {
        const coins = await findToken(q, () => fetch(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(4000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null), () => fromLifi(q, env));
        if (!coins) return Response.json({ error: "busy", coins: [] }, { status: 502, headers: { "Access-Control-Allow-Origin": "*" } });
        const res = Response.json({ coins, src: "address" }, { headers: cors }); await cache.put(key, res.clone()); return res;
      }
      const up = url.pathname === "/api/coin-search" ? `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}` : `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(q)}&vs_currencies=usd&include_24hr_change=true`;
      const r = await fetch(up, { headers: { accept: "application/json", ...(env.COINGECKO_KEY ? { "x-cg-demo-api-key": env.COINGECKO_KEY } : {}) } }).catch(() => null);
      if ((!r || !r.ok) && url.pathname === "/api/coin-search") {
        // CoinGecko refused: DexScreener covers tokens on every network, no key needed
        // 1) LI.FI's token list (every token on every network, the same service as the swaps), kept 6 hours
        const lk = new Request("https://cache.ecrin/lifi-tokens/v1"); let lt = await cache.match(lk);
        if (!lt) { const t = await fetch("https://li.quest/v1/tokens", { headers: env.LIFI_API_KEY ? { "x-lifi-api-key": env.LIFI_API_KEY } : {} }).catch(() => null);
          if (t?.ok) { lt = new Response(await t.text(), { headers: { "Cache-Control": "public, max-age=21600", "content-type": "application/json" } }); await cache.put(lk, lt.clone()); } }
        if (lt) { const all = (await lt.json()).tokens || {}, ql = q.toLowerCase(), hits = [];
          for (const [chain, list] of Object.entries(all)) for (const t of list) { const n = (t.name || "").toLowerCase(), sy = (t.symbol || "").toLowerCase();
            if (sy === ql || n === ql || n.startsWith(ql) || sy.startsWith(ql)) hits.push({ t, chain, score: (sy === ql || n === ql ? 3 : 1) + (t.priceUSD > 0 ? 1 : 0) + (t.logoURI ? 1 : 0) }); }
          hits.sort((a, b) => b.score - a.score); const seenL = new Set(), coinsL = [];
          for (const { t, chain } of hits) { const k = `${t.symbol}|${t.name}`.toLowerCase(); if (seenL.has(k)) continue; seenL.add(k);
            coinsL.push({ id: `lifi:${chain}:${t.address}`, name: t.name, symbol: t.symbol, thumb: t.logoURI || "", chain: t.coinKey ? undefined : chain, usd: Number(t.priceUSD) || null, usd_24h_change: null }); if (coinsL.length >= 12) break; }
          if (coinsL.length) { const res = Response.json({ coins: coinsL, src: "lifi" }, { headers: cors }); await cache.put(key, res.clone()); return res; } }
        // 2) DexScreener
        const d = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
        const seen = new Set(), coins = [];
        for (const pr of (d?.pairs || []).sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))) {
          const t = pr.baseToken, k = `${t?.symbol}`.toLowerCase(); if (!t || seen.has(k) || (t.name || "").length > 48) continue; seen.add(k);
          coins.push({ id: `dex:${pr.chainId}:${t.address}`, name: t.name, symbol: t.symbol, thumb: pr.info?.imageUrl || "", chain: pr.chainId, usd: Number(pr.priceUsd) || null, usd_24h_change: pr.priceChange?.h24 ?? null });
          if (coins.length >= 12) break;
        }
        const res = Response.json({ coins, src: "dexscreener", raw: (d?.pairs || []).length }, { headers: cors }); if (coins.length) await cache.put(key, res.clone()); return res;
      }
      if (!r || !r.ok) return Response.json({ error: "busy", coins: [] }, { status: 502, headers: { "Access-Control-Allow-Origin": "*" } });
      const j = await r.json();
      let body = j;
      if (url.pathname === "/api/coin-search") {
        // what was typed is a coin's symbol or name: that coin is never cut off by bigger ones
        const ql = q.toLowerCase(), exact = (c) => String(c.symbol || "").toLowerCase() === ql || String(c.name || "").toLowerCase() === ql;
        const list = [...(j.coins || [])].map((c, i) => [c, i]).sort((a, b) => exact(b[0]) - exact(a[0]) || a[1] - b[1]).slice(0, 12).map(([c]) => c);
        // each one's price, its day and the line of its last 24 hours, in one call; without it the names still come back
        const m = list.length ? await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(list.map((c) => c.id).join(","))}&sparkline=true`, { headers: { accept: "application/json", ...(env.COINGECKO_KEY ? { "x-cg-demo-api-key": env.COINGECKO_KEY } : {}) }, signal: AbortSignal.timeout(2500) }).then((x) => (x.ok ? x.json() : [])).catch(() => []) : [];
        const by = new Map((Array.isArray(m) ? m : []).map((x) => [x.id, x])), num = (x) => (typeof x === "number" && isFinite(x) ? x : null);
        body = { coins: list.map((c) => { const x = by.get(c.id), day = (x?.sparkline_in_7d?.price || []).slice(-25).filter((v) => num(v) != null); return { id: c.id, name: c.name, symbol: c.symbol, thumb: c.thumb || c.large, market_cap_rank: c.market_cap_rank, usd: num(x?.current_price), usd_24h_change: num(x?.price_change_percentage_24h), ...(day.length > 5 ? { day: day.map((v) => Number(v.toPrecision(6))) } : {}) }; }) };
      }
      const res = Response.json(body, { headers: cors }); await cache.put(key, res.clone()); return res;
    }
    if (url.pathname === "/api/err") return handleErr(request, env);
    if (url.pathname === "/api/buy" || url.pathname.startsWith("/api/buy/")) return handleBuy(request, env);
    if (url.pathname.startsWith("/api/bridge/")) return handleBridge(request, env);
    const route = { "/api/faucet": "/faucet", "/api/rescue/relay": "/relay", "/api/alerts/start": "/start", "/api/alerts/status": "/status", "/api/alerts/health": "/health", "/api/alerts/email": "/email", "/api/alerts/received-email": "/recvemail", "/api/alerts/confirm": "/confirm", "/api/alerts/unsub": "/unsub", "/api/telegram": "/telegram", "/api/waitlist": "/waitlist", "/api/waitlist/confirm": "/wconfirm", "/api/stats": "/stats", "/api/price-alert": "/pricealert", "/api/price-alert/remove": "/pricealertdel", "/api/price-alerts": "/pricealerts", "/api/push/key": "/pushkey", "/api/alerts/amount": "/watchmin", "/api/push/subscribe": "/pushsub", "/api/push/test": "/pushtest", "/api/push/private": "/pushprivate", "/api/push/received": "/recvsub", "/api/push/unsubscribe": "/pushunsub", "/api/report": "/report", "/api/cosafe": "/cosafe" }[url.pathname];
    if (route) {
      // The native iPhone and Android apps run the wallet from inside the app, so their requests come from another
      // origin: answer those two (and only those) with the headers a browser needs to let the app read the reply.
      const o = request.headers.get("origin"), app = o === "capacitor://localhost" || o === "https://localhost";
      const cors = app ? { "access-control-allow-origin": o, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", vary: "origin" } : null;
      if (cors && request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const res = await hub(env).fetch(new Request("https://hub" + route + url.search, request));
      if (!cors) return res;
      const out = new Response(res.body, res); for (const [k, v] of Object.entries(cors)) out.headers.set(k, v); return out;
    }
    // Pages, scripts and styles change with every deploy: browsers and Cloudflare must check for a newer copy each
    // time (a quick 304 when nothing changed). Fonts and images can stay cached.
    const res = await env.ASSETS.fetch(request);
    if (!/\.(woff2?|png|jpg|jpeg|webp|svg|ico|zip)$/i.test(url.pathname)) {
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "no-cache");
      return out;
    }
    return res;
  },

  async scheduled(event, env, ctx) {
    // Telegram and email need their secrets; phone notifications need nothing, so the checks always run.
    ctx.waitUntil(runChecks((path) => hub(env).fetch("https://hub" + path, { method: "POST" }), Math.floor((event?.scheduledTime || Date.now()) / 1000)));
  },
};
export default worker;
