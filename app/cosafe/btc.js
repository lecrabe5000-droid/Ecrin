// The Bitcoin Safe: a native SegWit 2-of-3 multisig address (P2WSH, keys sorted as in BIP-67), the kind every major
// Bitcoin wallet and hardware device understands. Keys: yours (from the wallet's phrase), Ecrin's co-signer, and
// your recovery key. Any two move the coins; Ecrin alone never can. Shared by the wallet (build, sign, send) and
// Ecrin's co-signer (check that a transaction pays exactly what your rules allow, then add its signature).
import * as btc from "@scure/btc-signer";
import { hexToBytes, bytesToHex } from "@noble/hashes/utils";

export const netOf = (real) => (real ? btc.NETWORK : btc.TEST_NETWORK);
/** The most a Safe transaction may pay miners, per virtual byte: far above any normal fee, so a stolen key can't burn the Safe in fees. */
export const MAX_FEE_RATE = 500n;
/** A 2-of-3 P2WSH input (~104.5 vB) and an output (43 vB max), plus the transaction's own bytes. */
export const vbytes = (inputs, outputs) => Math.ceil(10.5 + inputs * 104.5 + outputs * 43);

const sortKeys = (pubs) => pubs.map((p) => (typeof p === "string" ? hexToBytes(p) : p)).sort((a, b) => (bytesToHex(a) < bytesToHex(b) ? -1 : 1));
/** The Safe's address and scripts for these three keys (in any order). */
export function safeScript(pubs, real) {
  if (pubs.length !== 3 || new Set(pubs.map(String)).size !== 3) throw new Error("A Safe has three different keys.");
  const pay = btc.p2wsh(btc.p2ms(2, sortKeys(pubs)), netOf(real));
  return { address: pay.address, script: pay.script, witnessScript: pay.witnessScript };
}
export const outScript = (address, real) => btc.OutScript.encode(btc.Address(netOf(real)).decode(address));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Reads a Safe transaction (a PSBT in base64) and checks it: every input is the Safe's own, nothing but `pays` and
 * change back to the Safe goes out, and the fee is sane. Returns what it spends and pays, or throws.
 * pays: [{ address, amount }] (bigint amounts); toSafe: the only address change may go to (the Safe itself, or the
 * new Safe a rescue moves everything to: then `pays` is empty and everything goes there).
 */
export function checkSafeTx(psbtB64, { safe, pays, toSafe, real }) {
  const tx = btc.Transaction.fromPSBT(Uint8Array.from(atob(psbtB64), (c) => c.charCodeAt(0)));
  if (tx.inputsLength < 1) throw new Error("No coins spent.");
  let total = 0n; const inputs = [];
  for (let i = 0; i < tx.inputsLength; i++) {
    const inp = tx.getInput(i);
    if (!inp.witnessUtxo || !same(inp.witnessUtxo.script, safe.script)) throw new Error("It spends coins that aren't the Safe's.");
    if (!inp.witnessScript || !same(inp.witnessScript, safe.witnessScript)) throw new Error("It doesn't show the Safe's script.");
    if (inp.sighashType !== undefined && inp.sighashType !== btc.SigHash.ALL) throw new Error("Only plain signatures (SIGHASH_ALL).");
    total += inp.witnessUtxo.amount; inputs.push(bytesToHex(inp.txid) + ":" + inp.index);
  }
  const want = pays.map((p) => ({ script: outScript(p.address, real), amount: BigInt(p.amount), seen: false })), back = outScript(toSafe, real);
  let out = 0n;
  for (let i = 0; i < tx.outputsLength; i++) {
    const o = tx.getOutput(i); out += o.amount;
    const w = want.find((x) => !x.seen && same(x.script, o.script) && x.amount === o.amount);
    if (w) { w.seen = true; continue; }
    if (!same(o.script, back)) throw new Error("It pays an address your Safe didn't approve.");
  }
  if (want.some((w) => !w.seen)) throw new Error("It doesn't pay what was approved.");
  if (tx.lockTime !== 0 && tx.lockTime > 500000000) throw new Error("Unexpected lock time.");
  const fee = total - out;
  if (fee < 0n) throw new Error("It pays out more than it spends.");
  if (fee > MAX_FEE_RATE * BigInt(vbytes(tx.inputsLength, tx.outputsLength))) throw new Error("Its network fee is far too high.");
  return { tx, inputs, fee, total };
}

/**
 * Builds a Safe transaction: pays `pays` ([{address, amount}], empty for "everything to `changeTo`") from the Safe's
 * coins (utxos: [{txid, vout, value}], largest first), change back to `changeTo` (the Safe, or the new Safe in a rescue).
 */
export function buildSafeTx({ utxos, safe, pays, changeTo, feeRate, real }) {
  const rate = BigInt(Math.max(1, Math.ceil(feeRate))), need = pays.reduce((t, p) => t + BigInt(p.amount), 0n), DUST = 546n;
  const coins = [...utxos].sort((a, b) => b.value - a.value), use = []; let sum = 0n;
  const fee = (n, outs) => rate * BigInt(vbytes(n, outs));
  for (const u of coins) {
    use.push(u); sum += BigInt(u.value);
    if (!pays.length) continue; // a sweep takes every coin
    if (sum >= need + fee(use.length, pays.length + 1)) break;
  }
  const tx = new btc.Transaction();
  for (const u of use) tx.addInput({ txid: u.txid, index: u.vout, witnessUtxo: { script: safe.script, amount: BigInt(u.value) }, witnessScript: safe.witnessScript });
  for (const p of pays) tx.addOutputAddress(p.address, BigInt(p.amount), netOf(real));
  let change = sum - need - fee(use.length, pays.length + 1);
  if (change < DUST) change = sum - need - fee(use.length, pays.length); // no change output: the rest goes to the fee
  if (change < 0n) throw new Error("There isn't enough in the Safe for this and its network fee.");
  if (change >= DUST) tx.addOutputAddress(changeTo, change, netOf(real));
  else if (!pays.length) throw new Error("There's too little in the Safe to move.");
  return tx;
}
export const toB64 = (tx) => btoa(String.fromCharCode(...tx.toPSBT()));

/** Adds a signature with `priv` to every input it can sign; returns the PSBT (base64). */
export function signSafeTx(tx, priv) {
  tx.sign(priv);
  return btoa(String.fromCharCode(...tx.toPSBT()));
}
/** Two signatures in: the finished transaction, ready to broadcast (hex) and its id. */
export function finishSafeTx(psbtB64) {
  const tx = btc.Transaction.fromPSBT(Uint8Array.from(atob(psbtB64), (c) => c.charCodeAt(0)));
  tx.finalize();
  return { hex: bytesToHex(tx.extract()), id: tx.id };
}
