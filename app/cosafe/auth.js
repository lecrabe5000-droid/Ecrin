// How the wallet talks to Ecrin's co-signer: every request is signed by the Safe's own key (the owner's, or the
// recovery key for what only the guardian may do), over a fixed text and the request's fields in a fixed order, with
// a time in milliseconds that must always go up. So nobody else can ask on your behalf, and an old request can't be
// sent again. Shared by the wallet and the server.
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";

/** JSON with the keys in order, so both sides sign exactly the same bytes. */
export function canonical(v) {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
  return JSON.stringify(v);
}
export const authHash = (body) => sha256(utf8ToBytes("Ecrin Safe co-signer v1\n" + canonical(body)));

/** Signs a request: `body` holds op, safe, ts and the op's own fields. */
export function signRequest(priv, body) {
  return { body, sig: secp256k1.sign(authHash(body), priv, { lowS: true }).toCompactHex() };
}
export function verifyRequest(pubHex, body, sigHex) {
  try { return secp256k1.verify(sigHex, authHash(body), hexToBytes(pubHex), { lowS: true }); } catch { return false; }
}
export const pubOf = (priv) => bytesToHex(secp256k1.getPublicKey(priv, true));
export const isPub = (h) => { try { return /^0[23][0-9a-f]{64}$/.test(h) && !!secp256k1.ProjectivePoint.fromHex(h); } catch { return false; } };
