// Is this site safe to deal with? Three checks, all on your computer:
// 1. Phishing lists: MetaMask's and ScamSniffer's public lists of scam domains, refreshed once a day. The phone apps and the
//    website version load the same lists in a small form from Ecrin (tools/scamlist), whole, so what's checked stays here.
// 2. Look-alikes: a name close to a well-known app (uniswaap.org, jup-claim.ag) or written with look-alike letters.
// 3. First visit: you have never connected this site to Ecrin.
const LISTS = [
  { url: "https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json", pick: (j) => ({ block: j.blacklist || [], allow: j.whitelist || [] }) },
  { url: "https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json", pick: (j) => ({ block: Array.isArray(j) ? j : [], allow: [] }) },
];
const DAY = 86400_000;

// Well-known apps people get phished for. A site that looks like one of these but isn't it gets a warning.
export const KNOWN = ["uniswap.org", "jup.ag", "raydium.io", "orca.so", "phantom.app", "phantom.com", "metamask.io", "opensea.io", "magiceden.io", "pump.fun",
  "aave.com", "curve.fi", "1inch.io", "lido.fi", "marginfi.com", "drift.trade", "tensor.trade", "ecrinprotocol.app", "solana.com", "ethereum.org", "coinbase.com",
  "binance.com", "kraken.com", "blur.io", "sushi.com", "pancakeswap.finance", "compound.finance", "arbitrum.io", "optimism.io", "base.org", "polygon.technology",
  "jito.network", "marinade.finance", "meteora.ag", "kamino.finance", "solflare.com", "backpack.app", "rabby.io", "etherscan.io", "solscan.io", "dexscreener.com",
  "birdeye.so", "hyperliquid.xyz", "eigenlayer.xyz", "ens.domains", "zora.co", "rainbow.me", "trustwallet.com", "ledger.com", "trezor.io"];

let mem = null; // { block: Set, allow: Set, at }

// A trailing dot ("uniswaap.org.") is the same site to DNS and the browser: drop it, or no list or look-alike would match.
export const clean = (d) => String(d || "").trim().toLowerCase().replace(/^\*\./, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").replace(/\.+$/, "");
/** example.co.uk → example.co.uk; a.b.example.com → example.com (good enough for the lists and look-alikes). */
export function base(host) {
  const p = host.split(".");
  if (p.length <= 2) return host;
  const two = p.slice(-2).join(".");
  return /^(co|com|org|net|gov|ac|edu)\.[a-z]{2}$/.test(two) ? p.slice(-3).join(".") : two;
}

const COMPACT = () => !!(globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO), LIST_URL = "https://ecrinprotocol.app/api/scamlist";
/** The small list, read: has(name) for the blocked and the allowed names (each kept as 5 bytes of its SHA-256). */
export function readCompact(buf) {
  const d = new Uint8Array(buf), v = new DataView(d.buffer, d.byteOffset, d.byteLength); if (d.length < 16 || String.fromCharCode(...d.subarray(0, 4)) !== "ECS1") return null;
  const set = (at, n) => { const from = new Uint32Array(65537); for (let i = 0; i < 65536; i++) from[i + 1] = from[i] + d[at + i]; if (from[65536] !== n) return null; const o = at + 65536;
    return { size: n, has: async (name) => { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(name))), b = (h[0] << 8) | h[1]; for (let i = from[b]; i < from[b + 1]; i++) if (d[o + i * 3] === h[2] && d[o + i * 3 + 1] === h[3] && d[o + i * 3 + 2] === h[4]) return true; return false; } }; };
  const nb = v.getUint32(8, true), na = v.getUint32(12, true); if (d.length !== 16 + 2 * 65536 + 3 * (nb + na)) return null;
  const block = set(16, nb), allow = set(16 + 65536 + nb * 3, na); return block && allow ? { block, allow, updated: v.getUint32(4, true) * 1000 } : null;
}
let asking = null;
async function loadCompact() {
  if (mem && Date.now() - mem.at < DAY / 2) return mem;
  const L = await (asking ||= fetch(LIST_URL, { signal: AbortSignal.timeout(20_000) }).then(async (r) => (r.ok ? readCompact(await r.arrayBuffer()) : null)).catch(() => null).finally(() => { asking = null; }));
  if (L) mem = { ...L, at: Date.now() }; else if (!mem) return { block: new Set(), allow: new Set(), at: 0, updated: 0 }; // (asked again next time)
  return mem;
}

async function load() {
  if (COMPACT()) return loadCompact();
  if (mem && Date.now() - mem.at < DAY) return mem;
  const st = await chrome.storage.local.get(["phishList"]);
  let list = st.phishList;
  if (!list || Date.now() - list.at > DAY) {
    const fresh = await refresh().catch(() => null);
    if (fresh) list = fresh;
  }
  mem = { block: new Set((list?.block || "").split("\n").filter(Boolean)), allow: new Set((list?.allow || "").split("\n").filter(Boolean)), at: Date.now(), updated: list?.at || 0 };
  return mem;
}

/** Downloads the lists and keeps them on this computer. Returns what it saved, or null if every list failed. */
export async function refresh() {
  const block = new Set(), allow = new Set();
  let ok = 0;
  await Promise.all(LISTS.map(async (L) => {
    try {
      const r = await fetch(L.url, { cache: "no-store" });
      if (!r.ok) return;
      const { block: b, allow: a } = L.pick(await r.json());
      b.forEach((d) => { d = clean(d); if (d && d.includes(".")) block.add(d); });
      a.forEach((d) => { d = clean(d); if (d) allow.add(d); });
      ok++;
    } catch (_) {}
  }));
  if (!ok) return null;
  const saved = { at: Date.now(), block: [...block].join("\n"), allow: [...allow].join("\n"), count: block.size };
  await chrome.storage.local.set({ phishList: saved });
  mem = null;
  return saved;
}

const lev = (a, b) => {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};

/** Which well-known app this host imitates, if any. */
export function lookalike(host) {
  host = clean(host); const b = base(host);
  if (KNOWN.some((k) => b === k || host === k || host.endsWith("." + k))) return null;
  if (host.split(".").some((l) => l.startsWith("xn--"))) return { kind: "chars" };
  const label = b.split(".")[0];
  for (const k of KNOWN) {
    const kl = k.split(".")[0];
    if (kl.length >= 4 && label !== kl && (lev(label, kl) <= (kl.length >= 7 ? 2 : 1) || (label.includes(kl) && label.length > kl.length))) return { kind: "name", like: k };
  }
  return null;
}

/** Everything Ecrin knows about a site. `allowed` holds sites you chose to open despite a warning. */
export async function check(host) {
  host = clean(host);
  const { siteAllow = {} } = await chrome.storage.local.get("siteAllow");
  let phish = false, listed = false; // listed: a scam list was there to compare with (none on a first use offline)
  try {
    const L = await load(); listed = L.block.size > 0;
    const parts = host.split(".");
    const cands = parts.map((_, i) => parts.slice(i).join(".")).filter((h) => h.includes("."));
    const any = async (S) => (await Promise.all(cands.map((h) => S.has(h)))).some(Boolean);
    if (!(await any(L.allow))) phish = await any(L.block);
  } catch (_) {}
  // A test name so the warning can be tried safely (it never resolves to a real site).
  if (host === "phishing-test.ecrinprotocol.app") phish = true;
  return { host, phish, ignored: !!siteAllow[host], like: lookalike(host), listed };
}

export async function stats() {
  const { phishList } = await chrome.storage.local.get("phishList");
  return { at: phishList?.at || 0, count: phishList?.count || 0 };
}

// A new list (daily refresh, or "Update now") takes effect at once.
globalThis.chrome?.storage?.onChanged?.addListener((ch, area) => { if (area === "local" && ch.phishList) mem = null; });
