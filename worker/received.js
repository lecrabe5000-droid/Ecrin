// "700 SUI received": money arriving in someone's Wallet. Every minute each network's balances (its coin, USDC and USDT) are
// read for many wallets in one request and compared with the last reading. Plan: docs/plan/received-alerts.md.
import { EVM_MAIN } from "../app/config-evm.js";
import { SOL_USDC, RECV_TOKENS, recvTokenKey } from "../app/config-tokens.js";
import { coin, findPda, unbase58 } from "./alerts.js";

const SUI_USDC = "0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC";
/** Networks read: family (whose address), names, the coin, its dollar coins (toks: key → [address, decimals]) and how
 *  many wallets fit in one request. */
// dRPC's free plan refuses most BNB requests: BNB Chain's own public server is the backup there.
const BACKUP = { bnbm: "https://bsc-dataseed.bnbchain.org" };
const toks = (net, usdc) => ({ ...(usdc ? { usdc: [usdc, 6] } : {}), ...RECV_TOKENS[net] });
export const RECV = {
  ...Object.fromEntries(Object.entries(EVM_MAIN).map(([k, n]) => [k, { fam: "evm", name: n.name, unit: n.unit, dec: 18, cg: n.cg, toks: toks(k, n.usdc), rpc: n.rpc, rpc2: BACKUP[k] || n.rpc2, batch: 100 }])),
  suim: { fam: "sui", name: "Sui", unit: "SUI", dec: 9, cg: "sui", toks: toks("suim", SUI_USDC), rpc: "https://graphql.mainnet.sui.io/graphql", batch: 7 },
  solm: { fam: "sol", name: "Solana", unit: "SOL", dec: 9, cg: "solana", toks: toks("solm", SOL_USDC.mainnet), batch: 33 },
};
// (Sui answers 21 balances a request at most, Solana 100 accounts: three per wallet, so 7 and 33 wallets)
/** The key of a Safe's asset in a wallet's balances: "nat", "usdc", "usdt"…, or null when it isn't watched. */
export const assetKey = (net, asset) => (!asset ? "nat" : asset.token ? recvTokenKey(net, asset.token) : asset.unit === "USDC" ? "usdc" : null);
export const goodAddr = (fam, a) => (fam === "evm" ? /^0x[0-9a-f]{40}$/ : fam === "sui" ? /^0x[0-9a-f]{64}$/ : fam === "sol" ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ : /$^/).test(a);

const post = async (url, body) => {
  const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(12000), headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json(); if (j.error) throw new Error(String(j.error.message || "refused").slice(0, 120)); return j;
};
// Multicall3 (the same address on every one of these networks): many balance questions in one eth_call
const MC = "ca11bde05977b3631167028862be2a173976ca11", w = (n) => BigInt(n).toString(16).padStart(64, "0"), pad = (a) => a.replace(/^0x/, "").toLowerCase().padStart(64, "0");
export function encodeBalances(addrs, tokens = []) {
  const calls = addrs.flatMap((a) => [[MC, "4d2301cc" + pad(a)], ...tokens.map((t) => [t, "70a08231" + pad(a)])]); // getEthBalance, balanceOf
  // aggregate3((address target, bool allowFailure, bytes callData)[]): each element is 6 words (36 bytes of call data)
  const el = calls.map(([to, d]) => pad(to) + w(1) + w(96) + w(36) + d.padEnd(128, "0"));
  return "0x82ad56cb" + w(32) + w(calls.length) + calls.map((_, i) => w(calls.length * 32 + i * 192)).join("") + el.join("");
}
/** Each answer as a string of units, or null when that one question failed (never read as zero). */
export function decodeBalances(hex) {
  const h = hex.replace(/^0x/, ""), at = (byte) => h.slice(byte * 2, byte * 2 + 64), num = (byte) => Number(BigInt("0x" + at(byte)));
  const arr = num(0), n = num(arr), base = arr + 32, out = [];
  for (let i = 0; i < n; i++) { const e = base + num(base + i * 32), good = num(e) === 1, d = e + num(e + 32), len = num(d); out.push(good && len >= 32 ? String(BigInt("0x" + at(d + 32))) : null); }
  return out;
}
async function readEvm(n, addrs) {
  const body = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: "0x" + MC, data: encodeBalances(addrs, Object.values(n.toks).map(([a]) => a)) }, "latest"] };
  let j; try { j = await post(n.rpc, body); } catch (e) { if (!n.rpc2) throw e; j = await post(n.rpc2, body); }
  const v = decodeBalances(j.result), keys = ["nat", ...Object.keys(n.toks)], k = keys.length; if (v.length !== addrs.length * k) throw new Error("short answer");
  return addrs.map((_, i) => Object.fromEntries(keys.map((x, y) => [x, v[i * k + y]])));
}
async function readSui(n, addrs) {
  const ks = Object.entries(n.toks), q = "{" + addrs.map((a, i) => `a${i}:address(address:"${a}"){n:balance(coinType:"0x2::sui::SUI"){totalBalance} ${ks.map(([k, [c]]) => `${k}:balance(coinType:"${c}"){totalBalance}`).join(" ")}}`).join(" ") + "}";
  const j = await post(n.rpc, { query: q }); if (!j.data) throw new Error("no data");
  return addrs.map((_, i) => ({ nat: j.data["a" + i]?.n?.totalBalance ?? null, ...Object.fromEntries(ks.map(([k]) => [k, j.data["a" + i]?.[k]?.totalBalance ?? null])) }));
}
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", ATA = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", ATAS = new Map();
export async function ataOf(owner, mint) { const k = owner + mint; if (!ATAS.has(k)) ATAS.set(k, await findPda([unbase58(owner), unbase58(TOKEN), unbase58(mint)], ATA)); return ATAS.get(k); }
async function readSol(n, addrs, solRpc) {
  const ks = Object.entries(n.toks), atas = await Promise.all(ks.flatMap(([, [mint]]) => addrs.map((a) => ataOf(a, mint))));
  const j = await post(solRpc, { jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [[...addrs, ...atas], { encoding: "base64", dataSlice: { offset: 64, length: 8 } }] });
  const v = j.result?.value; if (v?.length !== addrs.length * (1 + ks.length)) throw new Error("short answer");
  const amount = (acc) => { if (!acc) return "0"; const b = Uint8Array.from(atob(acc.data[0]), (c) => c.charCodeAt(0)); return b.length < 8 ? null : String(new DataView(b.buffer).getBigUint64(0, true)); };
  return addrs.map((_, i) => ({ nat: String(v[i]?.lamports ?? 0), ...Object.fromEntries(ks.map(([k], y) => [k, amount(v[addrs.length * (y + 1) + i])])) }));
}
/** The balances of `addrs` on one network, in order. Throws when the network didn't answer. */
export const readBalances = (net, addrs, solRpc) => { const n = RECV[net]; return n.fam === "evm" ? readEvm(n, addrs) : n.fam === "sui" ? readSui(n, addrs) : readSol(n, addrs, solRpc); };

const usdOf = (net, asset, units, prices) => { const n = RECV[net]; const t = n.toks[asset]; if (t) return Number(units) / 10 ** t[1]; const p = prices?.[n.cg]?.usd; return p ? (Number(units) / 10 ** n.dec) * p : null; };
/**
 * One wallet on one network: the last state, this reading → the next state and what to announce (gains, in units).
 * A gain is held for one more reading before it's announced: that rules out one the chain takes back, and gives the Safe
 * watcher time to report a release to this wallet. Silent: the first reading,
 * a release from the person's own Safe (`outs`: amounts it sent here), and anything under 10 cents (scam dust).
 */
export function step(net, prev, cur, { prices = {}, outs = [] } = {}) {
  const next = { b: {}, p: {} }, say = [];
  for (const k of Object.keys(cur)) next.b[k] = cur[k] ?? prev?.b?.[k] ?? null; // unread: keep what we knew
  if (!prev) return { next, say, used: [], quiet: [] };
  const used = [], quiet = [], d = {}; // quiet: why a gain wasn't announced
  for (const k of Object.keys(cur)) d[k] = cur[k] == null || prev.b?.[k] == null ? 0n : BigInt(cur[k]) - BigInt(prev.b[k]);
  for (const k of Object.keys(cur)) {
    const held = BigInt(prev.p?.[k] || 0);
    if (held > 0n) {
      if (cur[k] == null) next.p[k] = String(held); // not read this time: decide next minute
      else if (d[k] !== -held) {
        // the release's network fee, when this wallet paid it, comes off the coin's gain
        const i = outs.findIndex((o, x) => !used.includes(o.id ?? x) && o.asset === k && held * 1000n <= BigInt(o.amount) * 1001n && held * 100n >= BigInt(o.amount) * 97n);
        if (i >= 0) { used.push(outs[i].id ?? i); quiet.push("known"); } else { const usd = usdOf(net, k, held, prices); if (usd == null || usd >= 0.1) say.push({ asset: k, amount: String(held) }); else quiet.push("small"); }
      }
    }
    if (d[k] > 0n) {
      // A swap's result is announced too. It used to be guessed from the other coins falling in the same minute, and the
      // guess silenced real money (Dec 23): a missed alert is worse than an extra one. Only counted now, to learn from it.
      const fell = Object.keys(d).reduce((n, x) => n + (d[x] < 0n ? usdOf(net, x, -d[x], prices) || 0 : 0), 0), gain = usdOf(net, k, d[k], prices);
      if (gain != null && fell > 0 && fell >= gain * 0.5) quiet.push(`swaplike ${net} ${k}<${Object.keys(d).filter((x) => d[x] < 0n).join("+")}`);
      next.p[k] = String(d[k]);
    }
  }
  return { next, say, used, quiet };
}
/** The notification: "300 USDC received" / "In your Wallet · Arbitrum". quiet (balances hidden in the app): no amount. */
export function receivedText(net, { asset, amount }, lang, quiet) {
  const n = RECV[net], fr = lang === "fr", t = n.toks[asset], dec = t ? t[1] : n.dec, unit = !t ? n.unit : asset === "usdc" ? "USDC" : "USDT";
  let v = coin(amount, dec); if (v === "0") v = Number((Number(amount) / 10 ** dec).toPrecision(2)).toFixed(Math.min(dec, 8)).replace(/\.?0+$/, "");
  if (quiet) return { title: fr ? `${unit} : de l'argent est arrivé` : `${unit} received`, body: `${fr ? "Dans votre Wallet" : "In your Wallet"} · ${n.name}` };
  return { title: fr ? `${v.replace(".", ",")} ${unit} ${t || Number(v) >= 2 ? "reçus" : "reçu"}` : `${v} ${unit} received`, body: `${fr ? "Dans votre Wallet" : "In your Wallet"} · ${n.name}` };
}
/** The same news with "Show amounts" off on that phone: no coin, amount or network. */
export const receivedPrivate = (lang) => (lang === "fr" ? { title: "Cryptos reçues", body: "Ouvrez Ecrin pour voir." } : { title: "Coins received", body: "Open Ecrin to see them." });
