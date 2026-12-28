// Safe v2 rescue relay: sends a rescue-key signature on-chain and pays its network fee, for someone rescuing their Safe
// from a new phone that holds no coins yet. Test networks only for now.
//
// What makes this safe to run with Ecrin's money:
// - The relay only ever calls rescue() on the Safe v2 contract of a known test network. The transaction is built here
//   from checked fields; nothing in the request is passed through as raw calldata, a destination or a value.
// - The rescue-key signature is verified here first, the same way the contract verifies it (Wots.sol), against the
//   fingerprint the Safe stores right now, and the request must be one the contract will act on (a Move when nothing is
//   moving, to a wallet with no Safe; a Cancel while a move is waiting). A bad or pointless request costs nothing.
// - The signature itself decides where the Safe goes: it covers the destination, the chain, the contract and the
//   key's position, so the relay can't change any of it, and neither can anyone watching the request.
// - Limits: per Safe, per sender (IP) and per network per day, a gas limit and a fee ceiling per transaction.
// The relay's key is the RELAY_EVM_KEY secret (hex). It should hold only a little test ETH on each test network.
import { keccak_256 } from "@noble/hashes/sha3";
import { secp256k1 } from "@noble/curves/secp256k1";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";

export const SEL = { acceptFor: "7253c124",  finishRescue: "e4572c79", rescue: "91224033", rescueDigest: "6340abd0", hasVault: "0d453efb", getRoles: "ce6ccfaf" };
export const LIMITS = { perSafe: 2, perSafeDays: 7, perIp: 5, perNetDay: 30, gas: 1_500_000n, maxFeeWei: 5n * 10n ** 16n }; // 0.05 test ETH per tx at most

const HEX32 = /^0x[0-9a-fA-F]{64}$/, ADDR = /^0x[0-9a-fA-F]{40}$/;
const word = (h) => h.replace(/^0x/, "").toLowerCase().padStart(64, "0");
const keccak = (bytes) => keccak_256(bytes);
const hx = (u8) => "0x" + bytesToHex(u8);

class RelayError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

/** Checks the request's shape. Returns it normalised (lowercase hex), or throws a RelayError a person can read. */
export function checkRequest(b) {
  const action = Number(b?.action);
  if (action !== 1 && action !== 2) throw new RelayError("Unknown rescue action.");
  for (const k of ["owner", "to"]) if (!ADDR.test(String(b?.[k] || ""))) throw new RelayError("That isn't a valid request.");
  for (const k of ["next", "seed"]) if (!HEX32.test(String(b?.[k] || ""))) throw new RelayError("That isn't a valid request.");
  if (!Array.isArray(b.sig) || b.sig.length !== 67 || !b.sig.every((x) => HEX32.test(String(x)))) throw new RelayError("That isn't a valid request.");
  const zero = /^0x0{40}$/i.test(b.to);
  if (action === 1 && zero) throw new RelayError("A rescue needs a new wallet to move to.");
  if (action === 2 && !zero) throw new RelayError("That isn't a valid request.");
  if (/^0x0{64}$/i.test(b.next)) throw new RelayError("That isn't a valid request.");
  // the new wallet's signed yes to receiving this Safe, so the relay can also finish the move for it (without one, that wallet finishes it itself)
  const a = b.accept, accept = action === 1 && a && (Number(a.v) === 27 || Number(a.v) === 28) && HEX32.test(String(a.r)) && HEX32.test(String(a.s)) ? { v: Number(a.v), r: a.r.toLowerCase(), s: a.s.toLowerCase() } : null;
  return { accept, net: String(b.net || ""), action, owner: b.owner.toLowerCase(), to: b.to.toLowerCase(), next: b.next.toLowerCase(), seed: b.seed.toLowerCase(), sig: b.sig.map((x) => x.toLowerCase()) };
}

// ---- WOTS+ verification, exactly as contracts/Wots.sol computes it
function digits(digest) {
  const n = BigInt(digest), d = []; let sum = 0;
  for (let k = 0; k < 64; k++) { const v = Number((n >> BigInt(252 - 4 * k)) & 15n); d.push(v); sum += 15 - v; }
  d.push((sum >> 8) & 15, (sum >> 4) & 15, sum & 15);
  return d;
}
/** The fingerprint a signature of `digest` leads to (compare with the one the Safe stores). */
export function wotsFingerprint(digest, seed, sig) {
  const d = digits(digest), s = hexToBytes(seed.slice(2)), ends = [];
  for (let i = 0; i < 67; i++) {
    let x = hexToBytes(sig[i].slice(2));
    for (let j = d[i]; j < 15; j++) { const m = new Uint8Array(96); m.set(s, 0); m.set(x, 32); m.set(hexToBytes(word(((BigInt(i) << 8n) | BigInt(j)).toString(16))), 64); x = keccak(m); }
    ends.push(x);
  }
  const all = new Uint8Array(32 * 68); all.set(s, 0); ends.forEach((e, i) => all.set(e, 32 * (i + 1)));
  return hx(keccak(all));
}

// ---- Calldata, built only from checked fields
export const rescueData = (r) => "0x" + SEL.rescue + word(r.owner) + word(r.action.toString(16)) + word(r.to) + word(r.next) + word(r.seed) + r.sig.map(word).join("");
const call = (sel, ...words) => "0x" + sel + words.map(word).join("");

// ---- A minimal signed EIP-1559 transaction
function rlp(x) {
  if (Array.isArray(x)) { const body = x.map(rlp).reduce((a, b) => concat(a, b), new Uint8Array(0)); return concat(len(body.length, 0xc0), body); }
  const b = x; if (b.length === 1 && b[0] < 0x80) return b;
  return concat(len(b.length, 0x80), b);
}
function len(n, off) { if (n < 56) return Uint8Array.of(off + n); const h = big(BigInt(n)); return concat(Uint8Array.of(off + 55 + h.length), h); }
function concat(a, b) { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
function big(n) { if (n === 0n) return new Uint8Array(0); let h = n.toString(16); if (h.length % 2) h = "0" + h; return hexToBytes(h); }
const bytes = (h) => hexToBytes(h.replace(/^0x/, ""));
export function signTx({ chainId, nonce, maxPriorityFeePerGas, maxFeePerGas, gas, to, data }, keyHex) {
  const fields = [big(BigInt(chainId)), big(BigInt(nonce)), big(maxPriorityFeePerGas), big(maxFeePerGas), big(gas), bytes(to), new Uint8Array(0), bytes(data), []];
  const unsigned = concat(Uint8Array.of(2), rlp(fields));
  const sig = secp256k1.sign(keccak(unsigned), bytes(keyHex));
  return hx(concat(Uint8Array.of(2), rlp([...fields, big(BigInt(sig.recovery)), big(sig.r), big(sig.s)])));
}
export const relayAddress = (keyHex) => hx(keccak(secp256k1.getPublicKey(bytes(keyHex), false).slice(1)).slice(12));

/**
 * Checks a rescue request against the chain and, if the contract will act on it, sends it with the relay's key.
 * `N` = { chainId, rpc, safe }; `rpc(method, params)`; `limits` = { ok(key, max, ms) -> bool, add(key) } (rate limits).
 * Returns { hash }.
 */
export async function relayRescue(req, { N, rpc, key, ip = "", limits, now = Date.now() }) {
  const r = req;
  const ethCall = (data) => rpc("eth_call", [{ to: N.safe, data }, "latest"]);
  // 1) the Safe, as it is now
  const roles = await ethCall(call(SEL.getRoles, r.owner)).catch(() => null); // reverts when that wallet has no Safe
  if (!roles || roles.length < 2 + 64 * 15) throw new RelayError("No Safe found for that wallet.", 404);
  const w = (i) => "0x" + roles.slice(2 + 64 * i, 2 + 64 * (i + 1));
  const rescueKey = w(8), rescueReadyAt = BigInt(w(11));
  if (/^0x0{64}$/.test(rescueKey)) throw new RelayError("This Safe has no rescue key.");
  if (r.next === rescueKey.toLowerCase()) throw new RelayError("That isn't a valid request.");
  if (r.action === 1) {
    if (rescueReadyAt !== 0n) throw new RelayError("This Safe is already moving.");
    if (r.to === r.owner || r.to === N.safe.toLowerCase()) throw new RelayError("A rescue needs a new wallet to move to.");
    if (BigInt(await ethCall(call(SEL.hasVault, r.to))) !== 0n) throw new RelayError("That wallet already has a Safe. Rescue into a wallet without one.");
  } else if (rescueReadyAt === 0n) throw new RelayError("Nothing is moving: there's nothing to stop.");
  // 2) the signature, checked here exactly as the contract will
  const digest = await ethCall(call(SEL.rescueDigest, r.owner, r.action.toString(16), r.to, r.next));
  if (wotsFingerprint(digest, r.seed, r.sig).toLowerCase() !== rescueKey.toLowerCase()) throw new RelayError("The rescue key's signature doesn't check out. Check the 12 words.");
  // 3) limits (after the checks: an invalid request never counts against a real one)
  const day = 86_400_000;
  if (!(await limits.ok(`safe:${N.chainId}:${r.owner}`, LIMITS.perSafe, LIMITS.perSafeDays * day))) throw new RelayError("This Safe was rescued through Ecrin recently. Try again later, or send it from a wallet with a little ETH.", 429);
  if (ip && !(await limits.ok(`ip:${ip}`, LIMITS.perIp, day))) throw new RelayError("Too many rescues from here today. Try again tomorrow.", 429);
  if (!(await limits.ok(`net:${N.chainId}`, LIMITS.perNetDay, day))) throw new RelayError("Ecrin's rescue relay is busy today on this network. Send it from a wallet with a little ETH, or try tomorrow.", 429);
  // 4) the transaction: gas from the node (it fails here if the contract would refuse), fees capped
  const hash = await sendCapped(rescueData(r), { N, rpc, key });
  await limits.add(`safe:${N.chainId}:${r.owner}`); if (ip) await limits.add(`ip:${ip}`); await limits.add(`net:${N.chainId}`);
  // 5) the new wallet's yes, right behind it (the node refuses a signature that isn't that wallet's, which costs nothing)
  let accepted = false;
  if (r.accept) try { await sendCapped(call(SEL.acceptFor, r.to, r.owner, r.accept.v.toString(16), r.accept.r, r.accept.s), { N, rpc, key }); accepted = true; } catch (e) { console.error("relay accept", e?.message); }
  return { hash, accepted, readyAt: r.action === 1 ? Number(BigInt(await rpc("eth_getBlockByNumber", ["latest", false]).then((b) => b.timestamp)) + 7n * 86400n) : null };
}

/** Finishes a rescue whose 7 days are over, once the wallet the rescue key named has accepted it. */
export async function relayFinish(owner, { N, rpc, key }) {
  if (!ADDR.test(String(owner))) throw new RelayError("That isn't a valid request.");
  const o = owner.toLowerCase();
  const roles = await rpc("eth_call", [{ to: N.safe, data: call(SEL.getRoles, o) }, "latest"]).catch(() => null);
  if (!roles || roles.length < 2 + 64 * 15) throw new RelayError("No Safe found for that wallet.", 404);
  const readyAt = BigInt("0x" + roles.slice(2 + 64 * 11, 2 + 64 * 12));
  if (readyAt === 0n) throw new RelayError("Nothing is moving.", 409);
  const now = BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).timestamp);
  if (now < readyAt) throw new RelayError("The 7 days aren't over yet.", 409);
  return { hash: await sendCapped(call(SEL.finishRescue, o), { N, rpc, key }) };
}

/** Signs and sends one call to the Safe contract with the relay's key: gas estimated (refused calls stop here), fees capped. */
async function sendCapped(data, { N, rpc, key }) {
  const from = relayAddress(key);
  const est = BigInt(await rpc("eth_estimateGas", [{ from, to: N.safe, data }]));
  const gas = (est * 13n) / 10n;
  if (gas > LIMITS.gas) throw new RelayError("This rescue needs more network fee than the relay sends. Send it from a wallet with a little ETH.", 503);
  const block = await rpc("eth_getBlockByNumber", ["latest", false]);
  const base = BigInt(block?.baseFeePerGas || "0x0"), tip = BigInt(await rpc("eth_maxPriorityFeePerGas", []).catch(() => "0x3b9aca00"));
  const maxFeePerGas = base * 2n + tip;
  if (gas * maxFeePerGas > LIMITS.maxFeeWei) throw new RelayError("Network fees are too high for the relay right now. Try again later, or send it from a wallet with a little ETH.", 503);
  const nonce = await rpc("eth_getTransactionCount", [from, "pending"]);
  const raw = signTx({ chainId: N.chainId, nonce, maxPriorityFeePerGas: tip, maxFeePerGas, gas, to: N.safe, data }, key);
  return rpc("eth_sendRawTransaction", [raw]);
}
export { RelayError };
