// The XRP Safe: an XRP Ledger account of its own whose list of signers is your key, Ecrin's co-signer and your
// recovery key, any two of them (a native SignerList, quorum 2), and whose own key is switched off afterwards
// (DisableMaster), so only the list can move it. Shared by the wallet and Ecrin's co-signer: building, checking and
// multi-signing transactions (each signer signs "SMT\0" + the transaction + its own account, DER, low-S).
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import { ripemd160 } from "@noble/hashes/ripemd160";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import { encode, encodeForMultisigning, decode } from "ripple-binary-codec";
import { encodeAccountID, decodeAccountID } from "ripple-address-codec";

export const addressOf = (pub) => encodeAccountID(ripemd160(sha256(typeof pub === "string" ? hexToBytes(pub) : pub)));
const H = (u) => bytesToHex(u).toUpperCase();
/** The account flag that says the account's own key is off. */
export const LSF_DISABLE_MASTER = 0x00100000;
const TF_PARTIAL_PAYMENT = 0x00020000;
/** The most fee a Safe transaction may carry (in drops): 0.01 XRP, a hundred times a busy ledger's fee for three signers. */
export const MAX_FEE = 10_000n;

/** The signer list the Safe must carry: three keys, weight 1 each, any two. */
export function signerEntries(pubs) {
  return pubs.map((p) => ({ SignerEntry: { Account: addressOf(p), SignerWeight: 1 } }));
}
/** Is this ledger account really a sealed Safe for these keys? (signer list right, own key off) */
export function isSealed(accountData, signerLists, pubs) {
  if (!accountData || !(Number(accountData.Flags) & LSF_DISABLE_MASTER)) return false;
  if (accountData.RegularKey) return false;
  const l = (signerLists || [])[0]; if (!l || Number(l.SignerQuorum) !== 2 || (l.SignerEntries || []).length !== 3) return false;
  const want = new Set(pubs.map(addressOf));
  return l.SignerEntries.every((e) => want.has(e.SignerEntry.Account) && Number(e.SignerEntry.SignerWeight) === 1);
}

/**
 * Checks a Safe payment before co-signing: from the Safe, exactly this amount of XRP to this address (and tag),
 * nothing that could pay less (no partial payments, paths or other currencies) and a sane fee.
 */
export function checkSafePayment(tx, { safe, dest, amount, tag = null }) {
  const allowed = new Set(["TransactionType", "Account", "Destination", "Amount", "Fee", "Sequence", "Flags", "LastLedgerSequence", "SigningPubKey", "DestinationTag", "NetworkID", "Signers"]);
  for (const k of Object.keys(tx)) if (!allowed.has(k)) throw new Error(`Unexpected field ${k}.`);
  if (tx.TransactionType !== "Payment") throw new Error("Only a payment.");
  if (tx.Account !== safe) throw new Error("It isn't from your Safe.");
  if (tx.Destination !== dest) throw new Error("It doesn't go where you asked.");
  if (typeof tx.Amount !== "string" || BigInt(tx.Amount) !== BigInt(amount)) throw new Error("It doesn't pay the amount you asked.");
  if ((tx.DestinationTag ?? null) !== (tag ?? null)) throw new Error("Its destination tag doesn't match.");
  if (Number(tx.Flags || 0) & TF_PARTIAL_PAYMENT) throw new Error("No partial payments.");
  if (tx.SigningPubKey !== "") throw new Error("A Safe payment is multi-signed.");
  if (!/^\d+$/.test(String(tx.Fee)) || BigInt(tx.Fee) > MAX_FEE) throw new Error("Its network fee is far too high.");
  if (!Number.isInteger(tx.Sequence)) throw new Error("No sequence number.");
  return true;
}

/** One signer's signature for a multi-signed transaction. */
export function multisign(tx, priv) {
  const pub = secp256k1.getPublicKey(priv, true), account = addressOf(pub);
  const hash = sha512(hexToBytes(encodeForMultisigning({ ...tx, SigningPubKey: "" }, account))).slice(0, 32);
  return { Signer: { Account: account, SigningPubKey: H(pub), TxnSignature: secp256k1.sign(hash, priv, { lowS: true }).toDERHex().toUpperCase() } };
}
/** Puts the signatures together (the ledger wants them sorted by account) into the blob to submit. */
export function combine(tx, signers) {
  const key = (s) => bytesToHex(decodeAccountID(s.Signer.Account));
  const Signers = signers.map((s) => ({ Signer: s.Signer })).sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return encode({ ...tx, SigningPubKey: "", Signers });
}
export { decode, encode };
