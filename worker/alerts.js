// Alert logic with no I/O: decode vault state, turn changes into events, and words for each event.
// Solana: we read each watched vault account (and its USDC token vault) and diff it against the last snapshot.
// Ethereum-style networks: we read the EcrinVault contract's event logs (every event carries the owner as topic 1;
// token events carry the token as topic 2). Events about a token carry `asset: { unit, decimals }`.

/** The networks alerts know, with their coin. */
export const NETS = {
  sol: { name: "Solana devnet", unit: "SOL", decimals: 9 },
  eth: { name: "Ethereum Sepolia", unit: "ETH", decimals: 18 },
  base: { name: "Base Sepolia", unit: "ETH", decimals: 18 },
  arb: { name: "Arbitrum Sepolia", unit: "ETH", decimals: 18 },
  op: { name: "Optimism Sepolia", unit: "ETH", decimals: 18 },
  pol: { name: "Polygon Amoy", unit: "POL", decimals: 18 },
  hoodi: { name: "Ethereum Hoodi", unit: "ETH", decimals: 18 },
  bnb: { name: "BNB Chain testnet", unit: "BNB", decimals: 18 },
  avax: { name: "Avalanche Fuji", unit: "AVAX", decimals: 18 },
  rh: { name: "Robinhood Chain testnet", unit: "ETH", decimals: 18 },
  hype: { name: "HyperEVM testnet", unit: "HYPE", decimals: 18 },
  // Main networks (real money): the early-access Safe on each
  ethm: { name: "Ethereum", unit: "ETH", decimals: 18 },
  basem: { name: "Base", unit: "ETH", decimals: 18 },
  arbm: { name: "Arbitrum", unit: "ETH", decimals: 18 },
  opm: { name: "Optimism", unit: "ETH", decimals: 18 },
  polm: { name: "Polygon", unit: "POL", decimals: 18 },
  bnbm: { name: "BNB Chain", unit: "BNB", decimals: 18 },
  avaxm: { name: "Avalanche", unit: "AVAX", decimals: 18 },
  hypem: { name: "HyperEVM", unit: "HYPE", decimals: 18 },
  // Sui: the Safe is read as an object (its state compared every minute, like Solana's)
  sui: { name: "Sui Testnet", unit: "SUI", decimals: 9 },
  suim: { name: "Sui", unit: "SUI", decimals: 9 },
  // Tron: amounts in sun (6 decimals); the Safe logs like the Ethereum one
  tron: { name: "Tron Nile", unit: "TRX", decimals: 6 },
  tronm: { name: "Tron", unit: "TRX", decimals: 6 },
};
/** Networks the /app page doesn't open: their alert buttons go to the wallet (which runs the same Cancel). */
export const WALLET_NETS = new Set(["sui", "suim", "tron", "tronm"]);

/** A Sui Safe object (its JSON from Sui's GraphQL) as a snapshot in the shape diffSol compares (amounts as strings). */
export function suiSnap(j) {
  if (!j) return null;
  const opt = (v) => (v == null ? null : Array.isArray(v) ? (v.length ? v[0] : null) : typeof v === "object" && "vec" in v ? (v.vec.length ? v.vec[0] : null) : v);
  const s = (v) => (v == null ? null : String(v));
  const variant = (c) => {
    if (!c || typeof c !== "object") return { kind: null, value: null };
    const kind = c["@variant"] || c.variant || c.$kind || Object.keys(c).find((k) => /^[A-Z]/.test(k));
    const rest = Object.entries(c).filter(([k]) => !["@variant", "variant", "$kind"].includes(k));
    let v = c[kind] !== undefined ? c[kind] : rest.length ? rest[0][1] : null;
    if (v && typeof v === "object" && !Array.isArray(v) && !("vec" in v)) { const vals = Object.values(v); if (vals.length === 1) v = vals[0]; }
    return { kind, value: v };
  };
  const p = j.policy || {};
  return {
    owner: s(j.owner), balance: s(typeof j.balance === "object" ? j.balance?.value : j.balance) || "0",
    withdrawDelay: s(p.withdraw_delay) || "0", ruleDelay: s(p.rule_delay) || "0", dailyLimit: s(opt(p.daily_limit)), lockedUntil: s(opt(p.locked_until)), guardian: s(opt(p.guardian)),
    trusted: (j.trusted || []).map(String),
    withdrawals: (j.withdrawals || []).map((w) => ({ id: Number(w.id), amount: String(w.amount), dest: String(w.dest), readyAt: String(w.ready_at) })),
    changes: (j.changes || []).map((c) => { const { kind, value } = variant(c.change); const v = kind === "AddTrusted" || kind === "RemoveTrusted" ? String(value) : s(opt(value)); return { id: Number(c.id), kind, value: v, readyAt: String(c.ready_at) }; }),
  };
}
export const USDC = { unit: "USDC", decimals: 6 };
// Solana's tags and the Ethereum contracts' Kind enum share this order; Safe v2 adds the last six.
const KINDS = ["SetWithdrawDelay", "SetRuleDelay", "SetDailyLimit", "SetLockedUntil", "SetGuardian", "AddTrusted", "RemoveTrusted", "SetTrustedWaits", "SetNoExit", "SetWatcher", "SetHeir", "SetRescueKey", "SetCommit"];

// ------------------------------------------------------------------ small helpers

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes) {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let out = "";
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; out = "1" + out; }
  return out;
}
export function unbase58(s) {
  let n = 0n;
  for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error("bad base58"); n = n * 58n + BigInt(i); }
  const out = [];
  while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; }
  for (const c of s) { if (c !== "1") break; out.unshift(0); }
  return Uint8Array.from(out);
}

// ed25519: is this 32-byte string a point on the curve? (A program address must not be.)
const P = 2n ** 255n - 19n, D = (-121665n * inv(121666n)) % P + P;
function pow(b, e) { let r = 1n; b %= P; while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n; } return r; }
function inv(x) { return pow(((x % P) + P) % P, P - 2n); }
export function onCurve(bytes) {
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(i === 31 ? bytes[i] & 0x7f : bytes[i]);
  if (y >= P) return false;
  const y2 = (y * y) % P, u = (y2 - 1n + P) % P, v = (D % P * y2 + 1n) % P;
  const x = (u * pow(v, 3n) % P) * pow(u * pow(v, 7n) % P, (P - 5n) / 8n) % P; // candidate square root of u/v (RFC 8032)
  const vx2 = (v * x % P) * x % P;
  return vx2 === u || vx2 === (P - u) % P;
}

/** Solana's findProgramAddress: the first bump from 255 down whose hash is off the curve. Returns base58. */
export async function findPda(seeds, programId) {
  const prog = unbase58(programId), tail = new TextEncoder().encode("ProgramDerivedAddress");
  for (let bump = 255; bump >= 0; bump--) {
    const parts = [...seeds, Uint8Array.of(bump), prog, tail], buf = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let i = 0; for (const p of parts) { buf.set(p, i); i += p.length; }
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
    if (!onCurve(h)) return base58(h);
  }
  throw new Error("no program address");
}
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", ATA_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
/** The owner's token vault for a mint, and the token account that holds its coins. */
export async function tokenVaultAddresses(owner, mint, programId) {
  const vault = await findPda([new TextEncoder().encode("tvault"), unbase58(owner), unbase58(mint)], programId);
  const holds = await findPda([unbase58(vault), unbase58(TOKEN_PROGRAM), unbase58(mint)], ATA_PROGRAM);
  return { vault, holds };
}
/** The amount in an SPL token account (u64 at byte 64). */
export const tokenAmount = (data) => new DataView(data.buffer, data.byteOffset, data.byteLength).getBigUint64(64, true).toString();

export const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const short = (a) => { const s = String(a); return s.length > 12 ? s.slice(0, 4) + "…" + s.slice(-4) : s; };

/** Writes an amount of a coin. A token whose decimals couldn't be read shows no amount: a guess would be wrong. */
const fmtOf = (a, fr) => (u) => (a.decimals == null ? (fr ? a.unit.replace(/^tokens /, "jetons ") : a.unit) : `${fr ? coin(u, a.decimals).replace(".", ",") : coin(u, a.decimals)} ${fr ? a.unit.replace(/^tokens /, "jetons ") : a.unit}`);
/** Formats base units (lamports, wei, USDC's 1e-6) as a coin amount with up to 4 decimals. */
export function coin(units, decimals) {
  const one = 10n ** BigInt(decimals), v = BigInt(units);
  const whole = v / one, frac = ((v % one) * 10000n) / one;
  return frac ? `${whole}.${String(frac).padStart(4, "0").replace(/0+$/, "")}` : String(whole);
}
const words = (s, fr) => { s = Number(s); if (s % 86400 === 0) { const d = s / 86400; return fr ? `${d} jour${d === 1 ? "" : "s"}` : `${d} day${d === 1 ? "" : "s"}`; } return `${Math.round(s / 3600)} h`; };
export const when = (t, fr) => new Date(Number(t) * 1000).toLocaleString(fr ? "fr-CA" : "en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
/** The same with its year: a date that has to stay right in an inbox. */
export const whenFull = (t, fr) => new Date(Number(t) * 1000).toLocaleString(fr ? "fr-CA" : "en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).replace(/ h (?=\d)/, "\u00a0h\u00a0") + "\u00a0UTC";
/** "6 months" from seconds (an heir's inactivity period). */
const months = (sec, fr) => { const m = Math.round(Number(sec) / (30 * 86400)); return m >= 12 && m % 12 === 0 ? (fr ? `${m / 12} an${m > 12 ? "s" : ""}` : `${m / 12} year${m > 12 ? "s" : ""}`) : fr ? `${m} mois` : `${m} month${m === 1 ? "" : "s"}`; };
const inTime = (t, now, fr) => {
  const s = Number(t) - now; if (s <= 0) return fr ? "maintenant" : "now";
  const tm = Math.ceil(s / 60), d = Math.floor(tm / 1440), h = Math.floor((tm % 1440) / 60), m = tm % 60;
  return fr ? (d ? `dans ${d} j ${h} h` : h ? `dans ${h} h ${m} min` : `dans ${m} min`) : (d ? `in ${d}d ${h}h` : h ? `in ${h}h ${m}m` : `in ${m} min`);
};

// ------------------------------------------------------------------ Solana: decode and diff

class R {
  constructor(d) { this.d = d; this.v = new DataView(d.buffer, d.byteOffset, d.byteLength); this.i = 0; }
  u8() { return this.d[this.i++]; }
  u32() { const n = this.v.getUint32(this.i, true); this.i += 4; return n; }
  u64() { const n = this.v.getBigUint64(this.i, true); this.i += 8; return n; }
  i64() { const n = this.v.getBigInt64(this.i, true); this.i += 8; return n; }
  key() { const k = base58(this.d.subarray(this.i, this.i + 32)); this.i += 32; return k; }
  opt(f) { return this.u8() ? f() : null; }
  vec(f) { const n = this.u32(); return Array.from({ length: n }, f); }
}

/** Decodes a VaultAccount (after its 8-byte discriminator) into plain JSON-safe values (amounts as strings). */
export function decodeSolVault(data) {
  const r = new R(data.subarray(8));
  const v = { owner: r.key(), bump: r.u8(), balance: r.u64(), withdrawDelay: r.i64(), ruleDelay: r.i64(), dailyLimit: r.opt(() => r.u64()), lockedUntil: r.opt(() => r.i64()), guardian: r.opt(() => r.key()) };
  v.trusted = r.vec(() => r.key());
  v.withdrawals = r.vec(() => ({ id: r.u32(), amount: r.u64(), dest: r.key(), readyAt: r.i64() }));
  v.changes = r.vec(() => {
    const id = r.u32(), tag = r.u8(), kind = KINDS[tag];
    const value = tag <= 1 ? r.i64() : tag === 2 ? r.opt(() => r.u64()) : tag === 3 ? r.opt(() => r.i64()) : tag === 4 ? r.opt(() => r.key()) : r.key();
    return { id, kind, value, readyAt: r.i64() };
  });
  return JSON.parse(JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x)));
}

/** Decodes a TokenVaultAccount into the same shape as a vault snapshot, with the balance its token account holds.
 *  Fields a token vault doesn't have are fixed, so diffSol only reports this token's money and limit. */
export function decodeSolTokenVault(data, balance) {
  const r = new R(data.subarray(8));
  const t = { owner: r.key(), mint: r.key(), bump: r.u8(), dailyLimit: r.opt(() => r.u64()), spentDay: r.i64(), spentToday: r.u64() };
  t.withdrawals = r.vec(() => ({ id: r.u32(), amount: r.u64(), dest: r.key(), readyAt: r.i64() }));
  t.changes = r.vec(() => {
    const id = r.u32(), tag = r.u8(), kind = KINDS[tag];
    const value = tag <= 1 ? r.i64() : tag === 2 ? r.opt(() => r.u64()) : tag === 3 ? r.opt(() => r.i64()) : tag === 4 ? r.opt(() => r.key()) : r.key();
    return { id, kind, value, readyAt: r.i64() };
  });
  const v = { owner: t.owner, mint: t.mint, balance: String(balance), withdrawDelay: "0", ruleDelay: "0", dailyLimit: t.dailyLimit, lockedUntil: null, guardian: null, trusted: [], withdrawals: t.withdrawals, changes: t.changes };
  return JSON.parse(JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x)));
}
/** An empty token vault, to diff against when one appears (so its first deposit is reported). */
export const emptyTokenSnap = { balance: "0", withdrawDelay: "0", ruleDelay: "0", dailyLimit: null, lockedUntil: null, guardian: null, trusted: [], withdrawals: [], changes: [] };

/** Compares two snapshots of one Solana vault and returns what happened, oldest first. */
export function diffSol(prev, next) {
  const ev = [];
  if (!prev && next) return [{ type: "created" }];
  if (!prev || !next) return ev;
  const pw = new Map(prev.withdrawals.map((w) => [w.id, w])), nw = new Map(next.withdrawals.map((w) => [w.id, w]));
  let explained = 0n;
  for (const [id, w] of pw) if (!nw.has(id)) {
    // Gone: it either ran (the balance dropped by its amount) or was cancelled.
    const dropped = BigInt(prev.balance) - BigInt(next.balance) - explained;
    if (dropped >= BigInt(w.amount)) { explained += BigInt(w.amount); ev.push({ type: "sent", amount: w.amount, dest: w.dest }); }
    else ev.push({ type: "cancelled", amount: w.amount, dest: w.dest });
  }
  for (const [id, w] of nw) if (!pw.has(id)) ev.push({ type: "requested", id, amount: w.amount, dest: w.dest, readyAt: w.readyAt });
  const delta = BigInt(next.balance) - BigInt(prev.balance) + explained;
  if (delta > 0n) ev.push({ type: "deposit", amount: String(delta) });
  else if (delta < 0n) ev.push({ type: "sentTrusted", amount: String(-delta) });
  const pc = new Set(prev.changes.map((c) => c.id));
  for (const c of next.changes) if (!pc.has(c.id)) ev.push({ type: "changeQueued", id: c.id, kind: c.kind, value: c.value, readyAt: c.readyAt });
  const field = (kind, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) ev.push({ type: "changed", kind, value: b }); };
  field("SetWithdrawDelay", prev.withdrawDelay, next.withdrawDelay);
  field("SetRuleDelay", prev.ruleDelay, next.ruleDelay);
  field("SetDailyLimit", prev.dailyLimit, next.dailyLimit);
  field("SetLockedUntil", prev.lockedUntil, next.lockedUntil);
  field("SetGuardian", prev.guardian, next.guardian);
  for (const a of next.trusted) if (!prev.trusted.includes(a)) ev.push({ type: "changed", kind: "AddTrusted", value: a });
  for (const a of prev.trusted) if (!next.trusted.includes(a)) ev.push({ type: "changed", kind: "RemoveTrusted", value: a });
  const nc = new Set(next.changes.map((c) => c.id)), applied = new Set(ev.filter((e) => e.type === "changed").map((e) => e.kind));
  for (const c of prev.changes) if (!nc.has(c.id) && !applied.has(c.kind)) ev.push({ type: "changeCancelled", kind: c.kind, value: c.value });
  return ev;
}

// ------------------------------------------------------------------ Ethereum: decode logs

export const TOPICS = {
  "0x597fbcb71eb7ed6d840f5b85c8b386c7a28ff717ed702eca46f373d330158bb4": "VaultCreated",
  "0x2da466a7b24304f47e87fa2e1e5a81b9831ce54fec19055ce277ca2f39ba42c4": "Deposited",
  "0x3990db2d31862302a685e8086b5755072a6e2b5b780af1ee81ece35ee3cd3345": "Sent",
  "0xad65ccfc174897eef69da71a716496cd0717964f56b90c4f4f0dbfedd0e0be17": "WithdrawalQueued",
  "0x48ef11f023d4c07a6e707086835ea4c9d2ce5857581b21807a19044a9c6d176d": "WithdrawalCancelled",
  "0x105e142ef20dc04ad8b73f1411f429aa7a948f6faedd138e78e8863b6d1efddd": "ChangeQueued",
  "0xa70cddd5e3d28d553f381a431e09db6e9b729e5b7920200ad5c7adacfbd81c3b": "ChangeApplied",
  "0xa8a15db10499efdfa37b2acfc2998e2fb9153427bfa22be6cee5a91afbf96209": "ChangeCancelled",
  "0xf1444b5cad7ce70cb018d1b8edc8618fe303f3c7f034d8d572a6e27facbf2bef": "TokenDeposited",
  "0xa4162acb2096ecf8e81304c656b4ff4eb143f95264f26ac3dad5a3b96bb68b53": "TokenSent",
  "0xdc93c532eacec4adb5024b65d8925519c461cfd05c189538676190c639dbb715": "TokenWithdrawalQueued",
  "0x90be254c081e9ef277f26fddb373a7861a21a21f4d2f7daa3efe223c2f55a6cb": "TokenWithdrawalCancelled",
  "0xceba88dfc113f090934b416532834c2e4f3ed8c5c316f0ba087ce4e952d0ba0f": "TokenLimitQueued",
  "0x07016a3b6ceb9ef4ff5cfccd13b4a259ff7e9d0cb395ede6a02642b77eae7542": "TokenLimitApplied",
  "0xe4d5f57d239eb4a4e157c64ac061be2686a10d372221d242e7bfd982ed2781bb": "TokenLimitCancelled",
};
export const ownerTopic = (addr) => "0x" + addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const word = (data, i) => data.slice(2 + i * 64, 2 + (i + 1) * 64);
const uint = (data, i) => BigInt("0x" + word(data, i)).toString();
const addr = (hex64) => "0x" + hex64.slice(24);

/** Turns one EcrinVault log into { owner, event } (event in the same shape as diffSol's), or null.
 *  `usdc` is this network's USDC address: token events for it say USDC; any other token is named by its address. */
export function decodeEvmLog(log, usdc = null) {
  const name = TOPICS[log.topics?.[0]?.toLowerCase()];
  if (!name) return null;
  const owner = addr(log.topics[1].slice(2)), d = log.data;
  const kindVal = (kIdx, vIdx, aIdx) => {
    const kind = KINDS[Number(uint(d, kIdx))], raw = uint(d, vIdx), a = addr(word(d, aIdx));
    const zero = /^0x0{40}$/.test(a);
    const value = kind === "SetGuardian" || kind === "SetWatcher" ? (zero ? null : a) : kind === "AddTrusted" || kind === "RemoveTrusted" ? a
      : kind === "SetHeir" ? (zero ? null : { heir: a, inactivity: (BigInt(raw) & ((1n << 64n) - 1n)).toString() })
      : kind === "SetRescueKey" ? (raw === "0" ? null : "set")
      : (kind === "SetDailyLimit" || kind === "SetLockedUntil") && raw === "0" ? null : raw;
    return { kind, value };
  };
  let event;
  switch (name) {
    case "VaultCreated": event = { type: "created" }; break;
    case "Deposited": event = { type: "deposit", amount: uint(d, 0) }; break;
    case "Sent": event = { type: "sentAny", amount: uint(d, 0), dest: addr(log.topics[2].slice(2)) }; break;
    case "WithdrawalQueued": event = { type: "requested", id: Number(uint(d, 0)), dest: addr(word(d, 1)), amount: uint(d, 2), readyAt: uint(d, 3) }; break;
    case "WithdrawalCancelled": event = { type: "cancelled", id: Number(uint(d, 0)) }; break;
    case "ChangeQueued": event = { type: "changeQueued", id: Number(uint(d, 0)), ...kindVal(1, 2, 3), readyAt: uint(d, 4) }; break;
    case "ChangeApplied": event = { type: "changed", ...kindVal(0, 1, 2) }; break;
    case "ChangeCancelled": event = { type: "changeCancelled", id: Number(uint(d, 0)) }; break;
  }
  if (name.startsWith("Token")) {
    const token = addr(log.topics[2].slice(2)), asset = usdc && token.toLowerCase() === usdc.toLowerCase() ? USDC : { unit: `tokens (${short(token)})`, decimals: 18, token }; // the hub reads its real symbol and decimals
    const limit = (i) => (uint(d, i) === "0" ? null : uint(d, i));
    switch (name) {
      case "TokenDeposited": event = { type: "deposit", amount: uint(d, 0) }; break;
      case "TokenSent": event = { type: "sentAny", amount: uint(d, 0), dest: addr(log.topics[3].slice(2)) }; break;
      case "TokenWithdrawalQueued": event = { type: "requested", id: Number(uint(d, 0)), dest: addr(word(d, 1)), amount: uint(d, 2), readyAt: uint(d, 3) }; break;
      case "TokenWithdrawalCancelled": event = { type: "cancelled", id: Number(uint(d, 0)) }; break;
      case "TokenLimitQueued": event = { type: "changeQueued", id: Number(uint(d, 0)), kind: "SetDailyLimit", value: limit(1), readyAt: uint(d, 2) }; break;
      case "TokenLimitApplied": event = { type: "changed", kind: "SetDailyLimit", value: limit(0) }; break;
      case "TokenLimitCancelled": event = { type: "changeCancelled", id: Number(uint(d, 0)) }; break;
    }
    event.asset = asset;
  }
  return { owner, event, block: parseInt(log.blockNumber, 16), tx: log.transactionHash };
}

// ------------------------------------------------------------------ Safe v2: the watcher, the heir and the rescue key

export const TOPICS_V2 = {
  "0x452505bbc564d3c602052ff7445e4dc7fb9a4487bb997141d9e13afd2c32188f": "SafeMoved",
  "0x27b3e9d3ea7fb4897e014574fdd1ccb090fe295b107f982b0ef80c185c89c4f6": "WatcherCancelled",
  "0x4e0164846b7402e5b71dc1a15f7c27b8c28eaf376f159029fe88cddbcbb6b9f6": "FrozenBy",
  "0x28b83a8941555e4d1ec0add7ea8fd815f082bf71ec6a4328f7d9ca2bd6dd719c": "ClaimStarted",
  "0xff2bc0fbf2411b5aae782ce283e11a5f48456f2dfa4f052ee31b91d8698d8010": "ClaimCancelled",
  "0xe97231d4e629b5e2e4b451d94636618613b13d9a7bd5a4643a3b565be4216c2a": "RescueRequested",
  "0x4f1fdfc7f46782301e5022fc97f9df6f9b7f80a8a5bfc78eeaef4de1845b628a": "RescueCancelled",
  "0xa3357b122b242b67317a2557ba965e0f5741247a9dba7b9cc13535086432aebc": "RescueKeyDisabled",
};
/** getRoles(address): its selector, and the two fields of its answer alerts need (one 32-byte word each, inline). */
export const GET_ROLES = "0xce6ccfaf";
export const decodeRoles = (data) => (!data || data.length < 2 + 64 * 15 ? null : { watcher: addr(word(data, 0)), heir: addr(word(data, 3)) });
/** The same answer with what reminders need: the inactivity clock, a claim in progress, and whether the watcher already used their one stop. */
export const decodeRoleTimes = (data) => { const r = decodeRoles(data), none = (a) => (/^0x0{40}$/i.test(a) ? null : a); return r && { watcher: none(r.watcher), heir: none(r.heir), inactivity: Number(uint(data, 4)), lastActive: Number(uint(data, 6)), claimReadyAt: Number(uint(data, 7)), claimVetoed: data.length >= 2 + 15 * 64 && uint(data, 14) !== "0" }; };
/** getVault(address) and getTokenVault(address, address): the first word of both answers is what the Safe holds of that coin. */
export const GET_VAULT = "0x0eb9af38", GET_TOKEN_VAULT = "0x6a9aeaca";
export const heldNow = (data) => (!data || data.length < 66 ? null : BigInt("0x" + word(data, 0)));

/** The heads-up under a waiting withdrawal: one plain sentence about where it goes and how much of the Safe it is.
 *  up = { dest: "own" | "new" | "seen", most: almost all of that coin }, worked out from the contract. Empty when there's
 *  nothing to add. them: written for a watcher, who already reads where it goes. */
export function headsUp(up, unit, { them = false, fr = false } = {}) {
  if (!up) return "";
  const T = (en, f) => (fr ? f : en), safe = them ? T("this Safe", "ce Safe") : T("your Safe", "votre Safe"), of = them ? T("this Safe's", "de ce Safe") : T("your Safe's", "de votre Safe");
  const all = T(`almost all of ${of} ${unit}`, `presque tous les ${unit} ${of}`);
  if (up.dest === "new") return T(`It's the first time Ecrin sees ${safe} send to this address${up.most ? `, and it's ${all}` : ""}.`, `C'est la première fois qu'Ecrin voit ${safe} envoyer à cette adresse${up.most ? `, et ce sont ${all}` : ""}.`);
  if (up.dest === "own" && !them) return up.most ? T(`It's going to your own Wallet, and it's ${all}.`, `Il va vers votre propre Wallet, et ce sont ${all}.`) : T("It's going to your own Wallet.", "Il va vers votre propre Wallet.");
  if (up.most) return T(`It's ${all}.`, `Ce sont ${all}.`);
  return up.dest === "seen" ? T(`${them ? "This Safe" : "Your Safe"} has sent to this address before.`, `${them ? "Ce Safe" : "Votre Safe"} a déjà envoyé à cette adresse.`) : "";
}

/** When the owner hasn't used their Safe for long: which reminder is due (30, 7 or 1 day before their heir could start a claim), or null. */
export function stillHereDue(r, now) {
  if (!r?.heir || !r.inactivity || r.claimReadyAt) return null;
  const left = r.lastActive + r.inactivity - now;
  return left <= 0 ? null : left <= 86400 ? 1 : left <= 7 * 86400 ? 7 : left <= 30 * 86400 ? 30 : null;
}

/** The reminders, written for who receives them. kind: "still" (owner), "claim" (owner or watcher; last: its final day),
 *  "ready" (the heir). at: when the claim can start, or finish. */
export function reminder(kind, { net, owner, role = "owner", at, last = false, vetoed = false, now = Math.floor(Date.now() / 1000), lang = "en" }) {
  const fr = lang === "fr", T = (en, f) => (fr ? f : en), n = esc((NETS[net] || NETS.eth).name), them = role !== "owner";
  const head = them ? `<b>Ecrin · ${n}</b> · Safe <code>${esc(short(owner))}</code>${T(" (not yours)", " (pas le vôtre)")}\n\n` : "", days = Math.round((Number(at) - now) / 86400), soon = `${Number(at) - now >= 2 * 86400 ? T(`in ${days} days`, `dans ${days} jours`) : inTime(at, now, fr)} (${when(at, fr)})`;
  if (kind === "still") return { icon: "time", text: T(`<b>Confirm you're active</b>\nYour heir could start a claim on your Safe ${soon}. Open Ecrin and tap I'm still here: it starts the count again. · ${n}`, `<b>Confirmez que vous êtes actif</b>\nVotre héritier pourrait commencer à réclamer votre Safe ${soon}. Ouvrez Ecrin et touchez Je suis toujours là : le compte repart. · ${n}`) };
  if (kind === "ready") return { icon: "check", text: head + T("<b>Claim ready to review</b>\nThe wait is over and its owner didn't stop your claim. Open Ecrin to take over the Safe.", "<b>Réclamation prête à vérifier</b>\nL'attente est terminée et son propriétaire n'a pas arrêté votre réclamation. Ouvrez Ecrin pour reprendre le Safe.") };
  if (!them) return { urgent: true, text: T(`<b>${last ? "Last day: your heir is claiming your Safe" : "Your heir is still claiming your Safe"}</b>\nThey can take it over ${soon}. Open Ecrin and tap I'm still here: it stops the claim. · ${n}`, `<b>${last ? "Dernier jour : votre héritier réclame votre Safe" : "Votre héritier réclame toujours votre Safe"}</b>\nIl pourra le reprendre ${soon}. Ouvrez Ecrin et touchez Je suis toujours là : la réclamation s'arrête. · ${n}`) };
  return { urgent: true, text: head + T(`<b>${last ? "Last day to review a claim" : "Review a claim"}</b>\nIts heir can take it over ${soon}. ${vetoed ? "You've already used your one stop: only its owner can stop it now, in Ecrin." : "If its owner is still here, tell them. You can also stop the claim once, in Ecrin."}`,
    `<b>${last ? "Dernier jour pour vérifier une réclamation" : "Vérifiez une réclamation"}</b>\nSon héritier pourra le reprendre ${soon}. ${vetoed ? "Vous avez déjà utilisé votre seul arrêt : seul son propriétaire peut encore l'arrêter, dans Ecrin." : "Si son propriétaire est toujours là, prévenez-le. Vous pouvez aussi arrêter la réclamation une fois, dans Ecrin."}`) };
}

/** Turns one Safe v2 log into { owner, event }: the v1-style events through decodeEvmLog, the v2 ones here. Null otherwise. */
export function decodeV2Log(log, usdc = null) {
  const name = TOPICS_V2[log.topics?.[0]?.toLowerCase()];
  if (!name) return decodeEvmLog(log, usdc);
  const t = (i) => addr(log.topics[i].slice(2)), d = log.data;
  const owner = name === "SafeMoved" ? t(2) : t(1);
  let event;
  switch (name) {
    case "SafeMoved": event = { type: "moved", from: t(2), to: t(3) }; break;
    case "WatcherCancelled": event = { type: "watcherCancelled", id: Number(uint(d, 0)) }; break;
    case "FrozenBy": event = { type: "frozen", by: t(2), until: uint(d, 0) }; break;
    case "ClaimStarted": event = { type: "claimStarted", heir: t(2), readyAt: uint(d, 0) }; break;
    case "ClaimCancelled": event = { type: "claimCancelled", by: addr(word(d, 0)) }; break;
    case "RescueRequested": event = { type: "rescueRequested", to: addr(word(d, 0)), readyAt: uint(d, 1) }; break;
    case "RescueCancelled": event = { type: "rescueCancelled", by: addr(word(d, 0)) }; break;
    case "RescueKeyDisabled": event = { type: "rescueKeyDisabled", by: addr(word(d, 0)) }; break;
  }
  return { owner, event, block: parseInt(log.blockNumber, 16), tx: log.transactionHash };
}

/**
 * Who hears about a Safe v2 event: its owner; its watcher for anything they can act on; its heir for claims; and the
 * person a role change names (being made someone's watcher or heir is never a surprise).
 * `roles` = { watcher, heir } of the Safe now. Returns [[address, role]], each address once.
 */
export function v2Recipients(event, owner, roles) {
  const out = [];
  const add = (a, role) => { if (a && !/^0x0{40}$/i.test(a) && !out.some(([x]) => x.toLowerCase() === a.toLowerCase())) out.push([a, role]); };
  if (event.type === "moved") { add(event.from, "owner"); add(event.to, "newOwner"); } else add(owner, "owner");
  const named = (k) => (event.type === "changeQueued" || event.type === "changed") && event.kind === k && event.value;
  if (named("SetWatcher")) add(event.value, "namedWatcher");
  if (named("SetHeir")) add(event.value.heir, "namedHeir");
  if (event.type === "claimStarted") add(event.heir, "heir");
  const forWatcher = ["requested", "changeQueued", "frozen", "claimStarted", "claimCancelled", "rescueRequested", "rescueCancelled", "rescueKeyDisabled", "moved"];
  if (forWatcher.includes(event.type)) add(roles?.watcher, "watcher");
  if (["claimStarted", "claimCancelled", "moved"].includes(event.type)) add(roles?.heir, "heir");
  return out;
}

/** The message for a Safe v2 event, written for who receives it (role from v2Recipients). Null: nothing to say to them. */
export function messageV2(event, { net, owner, role = "owner", now = Math.floor(Date.now() / 1000), lang = "en" }) {
  const fr = lang === "fr", n = NETS[net] || NETS.eth, e = event, them = role !== "owner" && role !== "newOwner";
  const head = `<b>Ecrin · ${n.name}</b> · Safe <code>${esc(short(owner))}</code>${them ? (fr ? " (pas le vôtre)" : " (not yours)") : ""}\n\n`;
  const at = (x) => `${inTime(x, now, fr)} (${when(x, fr)})`, T = (en, f) => (fr ? f : en);
  if (role === "namedWatcher") {
    if (e.type === "changeQueued") return { text: head + T(`<b>You're being made this Safe's watcher</b>\nFrom ${when(e.readyAt)}, you'll get its alerts and can stop withdrawals or freeze it. You can never move its money.`, `<b>Vous devenez le veilleur de ce Safe</b>\nÀ partir du ${when(e.readyAt, true)}, vous recevrez ses alertes et pourrez arrêter un retrait ou le geler. Vous ne pourrez jamais déplacer ses fonds.`) };
    if (e.type === "changed") return { text: head + T("<b>You're now this Safe's watcher</b>\nOpen Ecrin to see it under Safes you look after.", "<b>Vous êtes maintenant le veilleur de ce Safe</b>\nOuvrez Ecrin pour le voir parmi les coffres dont vous vous occupez.") };
    return null;
  }
  if (role === "namedHeir") return e.type === "changeQueued" ? { text: head + T(`<b>You're being named for this Safe's lost access protection</b>\nIf its owner stops using it for ${months(e.value.inactivity)}, you can claim it.`, `<b>Vous êtes désigné pour la protection en cas de perte d'accès de ce Safe</b>\nSi son propriétaire ne l'utilise plus pendant ${months(e.value.inactivity, true)}, vous pourrez le réclamer.`) } : null;
  switch (e.type) {
    case "rescueRequested":
      return { urgent: true, text: head + (them
        ? T(`<b>A rescue is moving this Safe</b>\nTo <code>${esc(short(e.to))}</code> ${at(e.readyAt)}, with the owner's rescue key.\n\nIf they didn't ask for it, open Ecrin and stop it.`, `<b>Une récupération déplace ce Safe</b>\nVers <code>${esc(short(e.to))}</code> ${at(e.readyAt)}, avec la clé de secours du propriétaire.\n\nS'il ne l'a pas demandé, ouvrez Ecrin et arrêtez-la.`)
        : T(`<b>Your Safe is being moved</b>\nTo <code>${esc(short(e.to))}</code> ${at(e.readyAt)}, with your rescue key. Your wallet is frozen meanwhile.\n\n<b>Not you?</b> Ask your watcher to stop it, or stop it yourself with your rescue key in Ecrin.`, `<b>Votre Safe est en train d'être déplacé</b>\nVers <code>${esc(short(e.to))}</code> ${at(e.readyAt)}, avec votre clé de secours. Votre portefeuille est gelé d'ici là.\n\n<b>Pas vous?</b> Demandez à votre veilleur de l'arrêter, ou arrêtez-la avec votre clé de secours dans Ecrin.`)) };
    case "rescueCancelled": return { text: head + T("<b>The rescue was stopped</b>\nThe Safe stays where it was.", "<b>La récupération a été arrêtée</b>\nLe Safe reste où il était.") };
    case "claimStarted":
      if (role === "heir") return { text: head + T(`<b>Your claim started</b>\nYou can take this Safe over ${at(e.readyAt)}, unless its owner shows up.`, `<b>Votre réclamation a commencé</b>\nVous pourrez reprendre ce Safe ${at(e.readyAt)}, sauf si son propriétaire se manifeste.`) };
      return { urgent: true, text: head + (them
        ? T(`<b>Someone is claiming this Safe</b>\nIts heir can take it over ${at(e.readyAt)}. You can stop the claim once, in Ecrin.`, `<b>Quelqu'un réclame ce Safe</b>\nSon héritier pourra le reprendre ${at(e.readyAt)}. Vous pouvez arrêter la réclamation une fois, dans Ecrin.`)
        : T(`<b>Your heir started a claim</b>\nThey can take your Safe over ${at(e.readyAt)}.\n\n<b>Still here?</b> Open Ecrin and tap I'm still here: it stops the claim.`, `<b>Votre héritier a commencé une réclamation</b>\nIl pourra reprendre votre Safe ${at(e.readyAt)}.\n\n<b>Toujours là ?</b> Ouvrez Ecrin et touchez Je suis toujours là : ça arrête la réclamation.`)) };
    case "claimCancelled": return { text: head + T("<b>The claim was stopped</b>", "<b>La réclamation a été arrêtée</b>") };
    case "frozen": return { text: head + (them ? T(`<b>Frozen</b>\nNothing can leave this Safe until ${when(e.until)}.`, `<b>Gelé</b>\nRien ne peut sortir de ce Safe avant le ${when(e.until, true)}.`) : T(`<b>Your watcher froze your Safe</b>\nNothing can leave it until ${when(e.until)}.`, `<b>Votre veilleur a gelé votre Safe</b>\nRien ne peut en sortir avant le ${when(e.until, true)}.`)) };
    case "watcherCancelled": return them ? null : { text: head + T("<b>Your watcher stopped a withdrawal</b>\nThe money stays in your Safe.", "<b>Votre veilleur a arrêté un retrait</b>\nL'argent reste dans votre Safe.") };
    case "rescueKeyDisabled": return { urgent: !them, text: head + T("<b>The rescue key was switched off</b>\nBy the watcher. Set new rescue words in Ecrin.", "<b>La clé de secours a été désactivée</b>\nPar le veilleur. Créez une nouvelle clé de secours dans Ecrin.") };
    case "moved":
      if (role === "newOwner") return { text: head + T("<b>This Safe is now yours</b>\nEverything in it came with its rules.", "<b>Ce Safe est maintenant à vous</b>\nTout ce qu'il contient est arrivé avec ses règles.") };
      return { text: head + T(`<b>The Safe moved</b>\nIt now belongs to <code>${esc(short(e.to))}</code>.`, `<b>Le Safe a changé de propriétaire</b>\nIl appartient maintenant à <code>${esc(short(e.to))}</code>.`) };
  }
  // Withdrawals and rule changes, for a watcher: the same news, about someone else's Safe, with what they can do.
  if (them) {
    if (role !== "watcher" || (e.type !== "requested" && e.type !== "changeQueued")) return null;
    // what's leaving and where to, or which rule: enough to know whether to ask them about it
    const a = e.asset || n, fmt = fmtOf(a, fr); if (e.asset) fmt.unit = a.unit;
    const own = e.dest && String(e.dest).toLowerCase() === String(owner).toLowerCase();
    const what = e.type === "requested" ? `${T("<b>A withdrawal was requested</b>", "<b>Un retrait a été demandé</b>")}\n${esc(fmt(e.amount))} ${own ? T("to their own wallet", "vers son propre portefeuille") : `${T("to", "vers")} <code>${esc(short(e.dest))}</code>`}`
      : `${T("<b>A rule change was requested</b>", "<b>Un changement de règle a été demandé</b>")}\n${esc(changeWords(e.kind, e.value, fmt, fr))}`;
    const up = e.type === "requested" ? headsUp(e.up, esc(fmt.unit || a.unit || n.unit), { them: true, fr }) : "";
    return { urgent: true, text: head + `${what}\n${e.id != null ? `${T("Request", "Demande")} #${esc(e.id)}. ` : ""}${T(`It can happen ${at(e.readyAt)}.`, `Il peut avoir lieu ${at(e.readyAt)}.`)}${up ? ` ${up}` : ""}\n\n<b>${T("Not them?", "Pas eux?")}</b> ${T("Open Ecrin to stop it.", "Ouvrez Ecrin pour l'arrêter.")}` };
  }
  return message(e, { net, owner, now, lang });
}

// ------------------------------------------------------------------ words

const COMMITS = [[1, "trusted sends always wait", "les envois de confiance attendent toujours"], [2, "no shorter delays", "pas de délais plus courts"], [4, "no higher daily limits", "pas de limites quotidiennes plus hautes"],
  [8, "your guardian approves any loosening", "votre gardien approuve tout assouplissement"], [16, "betting-site warning always on", "alerte sur les sites de paris toujours active"]];

function changeWords(kind, value, fmt, fr) {
  const w = (v) => words(v, fr);
  switch (kind) {
    case "SetWithdrawDelay": return fr ? `Les retraits attendent ${w(value)}` : `Withdrawals wait ${w(value)}`;
    case "SetRuleDelay": return fr ? `Les assouplissements attendent ${w(value)}` : `Looser rules wait ${w(value)}`;
    case "SetDailyLimit": return value ? (fr ? `Limite quotidienne de ${fmt(value)}` : `Daily limit ${fmt(value)}`) : fr ? `Aucune limite quotidienne${fmt.unit ? ` en ${fmt.unit}` : ""}` : `No daily limit${fmt.unit ? ` on ${fmt.unit}` : ""}`;
    case "SetLockedUntil": return value ? (fr ? `Verrouillé jusqu'au ${when(value, fr)} : rien ne peut sortir d'ici là` : `Locked until ${when(value)}: nothing can leave before then`) : fr ? "Verrou terminé" : "Lock ended";
    case "SetGuardian": return value ? (fr ? `Gardien changé pour ${short(value)}` : `Guardian set to ${short(value)}`) : fr ? "Gardien retiré" : "Guardian removed";
    case "AddTrusted": return fr ? `Adresse de confiance ajoutée : ${short(value)}` : `Trusted address added: ${short(value)}`;
    case "RemoveTrusted": return fr ? `Adresse de confiance retirée : ${short(value)}` : `Trusted address removed: ${short(value)}`;
    case "SetTrustedWaits": return value !== "0" ? (fr ? "Les envois de confiance attendent aussi" : "Trusted sends also wait") : fr ? "Les envois de confiance redeviennent immédiats" : "Trusted sends are instant again";
    case "SetNoExit": return value !== "0" ? (fr ? "Aucune sortie d'urgence" : "No emergency exit") : fr ? "Sortie d'urgence rétablie" : "Emergency exit back on";
    case "SetWatcher": return value ? (fr ? `Veilleur : ${short(value)}` : `Watcher: ${short(value)}`) : fr ? "Veilleur retiré" : "Watcher removed";
    case "SetHeir": return value ? (fr ? `Protection en cas de perte d'accès : ${short(value.heir)}, après ${months(value.inactivity, fr)} sans activité` : `Lost access protection: ${short(value.heir)}, after ${months(value.inactivity)} without activity`) : fr ? "Protection en cas de perte d'accès retirée" : "Lost access protection removed";
    case "SetRescueKey": return value ? (fr ? "Nouvelle clé de secours" : "New rescue key") : fr ? "Clé de secours retirée" : "Rescue key removed";
    case "SetCommit": { // the switches that can never be undone, as the contract packs them (one bit each)
      const on = COMMITS.filter(([bit]) => Number(value) & bit).map((x) => (fr ? x[2] : x[1])).join(", ");
      return fr ? `Règles définitives : ${on || "aucune"}` : `Rules for good: ${on || "none"}`;
    }
  }
  return fr ? "Une règle de votre Safe" : "A rule of your Safe"; // never a code name
}

/**
 * The Telegram message for one event: { text, urgent }. HTML parse mode; every value we insert is an
 * address, a number or a fixed phrase, so there is nothing to escape beyond what esc() covers.
 */
/** Where an alert's button should take the person: straight to the item to cancel when there is one. */
export function alertLink(event, net, site = "https://ecrinprotocol.app", owner = "", lang = "en") {
  const fr = lang === "fr", open = fr ? "Ouvrir Ecrin" : "Open Ecrin";
  const base = WALLET_NETS.has(net) ? `${site}/wallet/?net=${net}&go=vault` : `${site}/app?net=${net}&tab=vault`, who = owner ? `&owner=${encodeURIComponent(owner)}` : "", asset = event.asset ? (event.asset.unit === "USDC" ? "usdc" : event.asset.token ? `tok:${String(event.asset.token).toLowerCase()}` : null) : "native";
  if (event.id == null || !asset) return { label: open, url: base };
  if (event.type === "requested") return { label: fr ? "Vérifier le retrait dans Ecrin" : "Review withdrawal in Ecrin", url: `${base}&act=cancel-w&id=${event.id}&asset=${asset}${who}` };
  if (event.type === "changeQueued") return { label: fr ? "Vérifier la modification dans Ecrin" : "Review rule change in Ecrin", url: `${base}&act=cancel-c&id=${event.id}&asset=${asset}${who}` };
  return { label: open, url: base };
}

/** For a watcher or an heir: the wallet's own page about the Safe they look after, where they can stop what's waiting. */
export function lookLink(event, net, site = "https://ecrinprotocol.app", owner = "", role = "watcher", lang = "en") {
  const t = event.asset?.token && event.asset.unit !== "USDC" ? `&asset=tok:${String(event.asset.token).toLowerCase()}` : "";
  return { label: lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", url: `${site}/wallet/?net=${net}&act=watch&as=${/heir/i.test(role) ? "heir" : "watcher"}&o=${encodeURIComponent(owner)}${t}` };
}

/** The buttons under an alert: the item itself, and for anything that could be an attack, a freeze. */
export function alertLinks(event, net, site = "https://ecrinprotocol.app", owner = "", lang = "en") {
  const first = alertLink(event, net, site, owner, lang);
  if (event.type !== "requested" && event.type !== "changeQueued") return [first];
  if (WALLET_NETS.has(net)) return [first]; // freezing is a Safe v2 action on Ethereum-style networks
  const who = owner ? `&owner=${encodeURIComponent(owner)}` : "";
  return [first, { label: lang === "fr" ? "Geler le Safe" : "Freeze Safe", url: `${site}/app?net=${net}&tab=vault&act=freeze${who}`,
    note: lang === "fr" ? "Geler bloque tout le Safe, pas seulement cette demande : rien ne peut en sortir avant la date que vous choisissez, et un gel ne peut pas être raccourci." : "Freezing blocks the whole Safe, not just this request: nothing can leave until the date you pick, and a freeze can't be ended early." }];
}

export function message(event, { net, owner, now = Math.floor(Date.now() / 1000), lang = "en" }) {
  // As short as a phone notification: a bold first line that says what happened (the notification's title), then one
  // line with when, where and what to do. "Withdrawal of 300 SUI started", "300 SUI kept in your Safe".
  const fr = lang === "fr", n = NETS[net] || NETS.eth, a = event.asset || n;
  const fmt = fmtOf(a, fr);
  if (event.asset) fmt.unit = a.unit;
  const e = event, cw = () => esc(changeWords(e.kind, e.value, fmt, fr)), net_ = esc(n.name), T = (en, f) => (fr ? f : en);
  const mine = (d) => d && String(d).toLowerCase() === String(owner).toLowerCase();
  const to = (d) => (!d || mine(d) ? T("To your Wallet", "Vers votre Wallet") : `${T("To", "Vers")} <code>${esc(short(d))}</code>`);
  const notYou = WALLET_NETS.has(net) ? T("Not you? Cancel it.", "Pas vous? Annulez-le.") : T("Not you? Cancel it, or freeze your Safe.", "Pas vous? Annulez-le, ou gelez votre Safe.");
  // An email or a chat message is read hours later: it carries the date itself, which request it is and where to stop it.
  // A phone notification is read as it lands: `push` keeps the short countdown.
  const due = (word) => `${word} <b>${whenFull(e.readyAt, fr)}</b>`, ref = e.id != null ? ` · ${T("Request", "Demande")} #${esc(e.id)}` : "", at = ` · ${whenFull(now, fr)}`;
  const stop = T("Not you? Open Ecrin and cancel it before that date.", "Pas vous? Ouvrez Ecrin et annulez avant cette date.");
  const own = T("To your Wallet", "Vers votre Wallet") + (owner ? ` <code>${esc(short(owner))}</code>` : ""), toWho = (d) => (!d || mine(d) ? own : to(d));
  // the email's symbol: waiting, confirmed good news, money moved, or plain news
  const icon = { requested: "time", changeQueued: "time", cancelled: "back", deposit: "check", changeCancelled: "check", created: "check", sent: "transfer", sentAny: "transfer", sentTrusted: "transfer" }[e.type] || "mail";
  const L = (title, body, urgent, push, pushTitle = title) => ({ ...(urgent ? { urgent: true } : {}), icon, text: `<b>${title}</b>\n${body}`, ...(push ? { push: `<b>${pushTitle}</b>\n${push}` } : {}) });
  // an email has room: the event first, then the amount, then one thing per line (never a sentence to pick apart)
  const amt = e.amount ? fmt(e.amount) : "", where = (d) => (!d || mine(d) ? `${T("Your Wallet", "Votre Wallet")}${owner ? ` <code>${esc(short(owner))}</code>` : ""}` : `<code>${esc(short(d))}</code>`);
  const R = { net: [T("Network", "Réseau"), net_], to: [T("To", "Vers"), where(e.dest)], date: ["Date", whenFull(now, fr)], due: (k) => [k, whenFull(e.readyAt, fr)], ref: e.id != null && [T("Request", "Demande"), `#${esc(e.id)}`], still: [T("Money", "Fonds"), T("Still in your Safe", "Toujours dans votre Safe")] };
  const M = (m, title, lead, rows, body = "") => m && { ...m, mail: { title, lead, rows: rows.filter(Boolean), body } };
  switch (e.type) {
    case "requested": return M(L(e.amount ? T(`Withdrawal of ${fmt(e.amount)} started`, `Retrait de ${fmt(e.amount)} lancé`) : T("Withdrawal started", "Retrait lancé"),
      `${toWho(e.dest)} · ${net_}${ref}\n${due(T("Can be released", "Libérable le"))}\n${e.up ? `${headsUp(e.up, esc(a.unit), { fr })} ` : ""}${stop}`, true,
      // on the phone: how long is left first, then what to do, then what's leaving and where to
      `${notYou} ${e.amount ? `${fmt(e.amount)} ` : ""}${mine(e.dest) || !e.dest ? (e.amount ? T("to your Wallet", "vers votre Wallet") : T("To your Wallet", "Vers votre Wallet")) : `${e.amount ? T("to", "vers") : T("To", "Vers")} <code>${esc(short(e.dest))}</code>`} · ${net_}.${e.up ? ` ${headsUp(e.up, esc(a.unit), { fr })}` : ""}`,
      `${T("Withdrawal ready", "Retrait prêt")} ${inTime(e.readyAt, now, fr)}`),
      T("Withdrawal requested", "Retrait demandé"), amt, [R.to, R.net, R.due(T("Can be released", "Libérable le")), R.ref], `${e.up ? `${headsUp(e.up, esc(a.unit), { fr })} ` : ""}${stop}`);
    case "cancelled": return M(L(e.amount ? T(`${fmt(e.amount)} kept in your Safe`, `${fmt(e.amount)} reste dans votre Safe`) : T("Withdrawal cancelled", "Retrait annulé"),
      `${e.amount ? T("Withdrawal cancelled", "Retrait annulé") : T("The money stays in your Safe", "L'argent reste dans votre Safe")} · ${net_}`), T("Withdrawal cancelled", "Retrait annulé"), amt, [R.still, R.net, R.date]);
    case "sent": case "sentAny": return M(L(T(`${fmt(e.amount)} left your Safe`, `${fmt(e.amount)} est sorti de votre Safe`), `${toWho(e.dest)} · ${net_}${at}`, false, `${to(e.dest)} · ${net_}`), T("Withdrawal completed", "Retrait effectué"), amt, [R.to, R.net, R.date]);
    case "sentTrusted": return M(L(T(`${fmt(e.amount)} sent to a trusted address`, `${fmt(e.amount)} envoyé à une adresse de confiance`), `${e.dest ? `${to(e.dest)} · ` : ""}${net_}${at}`, false, net_), T("Sent to a trusted address", "Envoyé à une adresse de confiance"), amt, [e.dest && R.to, R.net, R.date]);
    case "deposit": return M(L(T(`${fmt(e.amount)} protected`, `${fmt(e.amount)} protégé`), `${T("Added to your Safe", "Ajouté à votre Safe")} · ${net_}`), T("Added to your Safe", "Dépôt dans le Safe"), amt, [R.net, R.date]);
    case "changeQueued": return M(L(T("Safe rule change started", "Changement de règle lancé"), `${cw()} · ${net_}${ref}\n${due(T("Applies", "S'applique le"))}\n${stop}`, true, `${cw()} · ${T("applies", "s'applique")} ${inTime(e.readyAt, now, fr)} · ${net_}. ${notYou}`), T("Safe rule change requested", "Changement de règle demandé"), "", [[T("Change", "Changement"), cw()], R.net, R.due(T("Applies", "S'applique le")), R.ref], stop);
    case "changed": return M(L(T("Safe rule changed", "Règle du Safe modifiée"), `${cw()} · ${net_}`), T("Safe rule changed", "Règle du Safe modifiée"), "", [[T("New rule", "Nouvelle règle"), cw()], R.net, R.date]);
    case "changeCancelled": return M(L(T("Rule change cancelled", "Changement de règle annulé"), `${e.kind ? `${cw()}${T(" won't happen", " n'aura pas lieu")} · ` : ""}${net_}`), T("Rule change cancelled", "Changement de règle annulé"), "", [e.kind && [T("Won't happen", "N'aura pas lieu"), cw()], R.net, R.date]);
    case "created": return L(T("Safe opened", "Safe ouvert"), `${T("Ecrin watches it from now on", "Ecrin le surveille dès maintenant")} · ${net_}`);
  }
  return null;
}

/**
 * The same phone alert with "Show amounts" off: what kind of news it is, never an amount, a coin, a network or an
 * address (the Lock Screen is read by whoever picks the phone up). `p` = the notification as it would have gone out.
 */
export function privateAlert(p, lang = "en") {
  const fr = lang === "fr", T = (en, f) => (fr ? f : en), t = String(p.title || "").split(/[.:](?:\s|$)/)[0].trim(), is = (re) => re.test(t);
  const out = (title, body = T("Open Ecrin to see it.", "Ouvrez Ecrin pour voir.")) => ({ ...p, title, body }), stop = T("Not you? Open Ecrin to cancel it.", "Pas vous ? Ouvrez Ecrin pour l'annuler.");
  if (p.category === "SAFE_W" || is(/^(withdrawal (ready|requested|of|started)|retrait (prêt|demandé|de|lancé))/i)) return out(T("A withdrawal is waiting", "Un retrait est en attente"), stop);
  if (p.category === "SAFE_C") return out(T("A rule change is waiting", "Un changement de règle est en attente"), stop);
  if (is(/recovery key|clé de récupération/i)) return out(T("Your recovery key was used", "Votre clé de récupération a servi"), stop);
  if (is(/kept in your safe|reste dans votre safe/i)) return out(T("A withdrawal was cancelled", "Un retrait a été annulé"));
  if (is(/protected$|protégés?$/i)) return out(T("Money added to your Safe", "De l'argent est arrivé dans votre Safe"));
  if (is(/left your safe|sorti de votre safe|trusted address|adresse de confiance|^withdrawal released|^retrait libéré/i)) return out(T("Money left your Safe", "De l'argent est sorti de votre Safe"));
  if (is(/^(confirm you're active|confirmez que vous êtes actif)/i)) return out(t, T("Open Ecrin to see the date.", "Ouvrez Ecrin pour voir la date."));
  return t && !/\d|…|0x/i.test(t) ? out(t) : out(T("News about a Safe", "Du nouveau pour un Safe"));
}

export const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
