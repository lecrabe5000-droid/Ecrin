// The watcher's alert amount: checked signatures, and what stays quiet. Everything doubtful alerts.
import { keccak_256 } from "@noble/hashes/sha3";
import { secp256k1 } from "@noble/curves/secp256k1";
import { AMOUNTS, setText, askText } from "../app/alert-amount.js";
import { EVM_MAIN } from "../app/config-evm.js";

const ADDR = /^0x[0-9a-f]{40}$/i;
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

/** The wallet that signed a plain message (personal_sign), in lower case, or null. */
export function signerOf(text, sig) {
  if (!/^0x[0-9a-f]{130}$/i.test(sig || "")) return null;
  try {
    const m = new TextEncoder().encode(text), pre = new TextEncoder().encode(`\x19Ethereum Signed Message:\n${m.length}`);
    const all = new Uint8Array(pre.length + m.length); all.set(pre); all.set(m, pre.length);
    const v = parseInt(sig.slice(130), 16);
    const pub = secp256k1.Signature.fromCompact(sig.slice(2, 130)).addRecoveryBit(v >= 27 ? v - 27 : v).recoverPublicKey(keccak_256(all)).toRawBytes(false);
    return "0x" + hex(keccak_256(pub.slice(1)).slice(12));
  } catch (_) { return null; }
}

/** Checks a request to set (usd given) or read (no usd) an alert amount. Returns { watcher, owner, usd, at } or { error }. */
export function readAmount(b, now) {
  const w = String(b?.watcher || "").toLowerCase(), o = String(b?.owner || "").toLowerCase(), at = Number(b?.at), set = b?.usd !== undefined;
  if (!ADDR.test(w) || !ADDR.test(o) || !Number.isInteger(at)) return { error: "That request isn't valid." };
  if (Math.abs(now - at) > 600) return { error: "Check that your phone's date and time are right, then try again." };
  if (set && !AMOUNTS.includes(b.usd)) return { error: "Pick one of the amounts." };
  if (signerOf(set ? setText(w, o, b.usd, at) : askText(w, o, at), b.sig) !== w) return { error: "Only the watcher can change this." };
  return { watcher: w, owner: o, usd: set ? b.usd : undefined, at };
}

const CG = Object.fromEntries(Object.values(EVM_MAIN).map((n) => [n.unit, n.cg]));
/** What a withdrawal is worth in US dollars, or null when that isn't known for sure (then it always alerts). */
export function usdOfEvent(e, unit, prices) {
  if (!e?.amount) return null;
  if (e.asset) return e.asset.unit === "USDC" && !e.asset.token ? Number(e.amount) / 10 ** e.asset.decimals : null;
  const p = prices?.[CG[unit]]?.usd;
  return typeof p === "number" && p > 0 ? (Number(e.amount) / 1e18) * p : null;
}

/** Quiet only when: a withdrawal, a known worth, below the amount, and the last 24 hours together still below it. */
export const staysQuiet = (e, min, usd, dayTotal) => e.type === "requested" && min > 0 && usd != null && usd < min && dayTotal != null && dayTotal < min;
