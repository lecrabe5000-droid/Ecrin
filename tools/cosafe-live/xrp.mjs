// A live run of the XRP Safe on the XRP Ledger testnet, against Ecrin's real co-signer.
// Keys are made fresh for this run and thrown away after; the coins come from the testnet faucet.
// 1. Two Safes of one recovery key (A and B), A funded from the faucet.
// 2. A's signer list (you, Ecrin, recovery, any two) and A's own key switched off: sealed.
// 3. Refusals: a stranger can't ask, an unsealed Safe isn't co-signed, a withdrawal can't leave early.
// 4. A withdrawal released at once by the recovery key with Ecrin (the emergency exit): it lands.
// 5. The recovery key rescues everything left in A into B: it lands.
import assert from "node:assert/strict";
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha512 } from "@noble/hashes/sha512";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import { encode, encodeForSigning } from "ripple-binary-codec";
import { signRequest, pubOf } from "../../app/cosafe/auth.js";
import * as X from "../../app/cosafe/xrp.js";

const API = process.env.COSAFE_API || "https://ecrinprotocol.app/api/cosafe";
const RPC = process.env.XRP_RPC || "https://s.altnet.rippletest.net:51234";
const FAUCET = "https://faucet.altnet.rippletest.net/accounts";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = () => secp256k1.utils.randomPrivateKey();
const H = (u) => bytesToHex(u).toUpperCase();
const xrp = (d) => `${Number(d) / 1e6} XRP`;

async function rpc(method, params) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, params: [params] }) });
    const j = await r.json().catch(() => null);
    if (j?.result && !/^(slowDown|tooBusy|noNetwork|noCurrent|noClosed)$/.test(j.result.error || "")) return j.result;
    await sleep(2000);
  }
  throw new Error(`XRP Ledger: ${method} gave no answer`);
}
const account = async (a) => { const r = await rpc("account_info", { account: a, ledger_index: "validated", signer_lists: true }); return r.error === "actNotFound" ? null : r; };
const balance = async (a) => BigInt((await account(a))?.account_data?.Balance ?? 0);
async function waitFor(what, ok, secs = 90) {
  for (let t = 0; t < secs; t += 3) { if (await ok()) return; await sleep(3000); }
  throw new Error(`Timed out waiting for ${what}`);
}

let last = 0;
async function ask(priv, body) {
  const ts = (last = Math.max(Date.now(), last + 1));
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(signRequest(priv, { ...body, ts })) });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error || r.status); e.code = j.code || String(r.status); throw e; }
  return j;
}
const refused = async (p, code) => { await assert.rejects(p, (e) => { assert.equal(e.code, code, `${e.code}: ${e.message}`); return true; }); console.log(`  refused as it should: ${code}`); };

/** Signs with an account's own key and submits; waits until validated. */
async function submitSingle(tx, priv) {
  const pub = H(secp256k1.getPublicKey(priv, true));
  const full = { ...tx, SigningPubKey: pub };
  const hash = sha512(hexToBytes(encodeForSigning(full))).slice(0, 32);
  return submitBlob(encode({ ...full, TxnSignature: secp256k1.sign(hash, priv, { lowS: true }).toDERHex().toUpperCase() }));
}
async function submitBlob(blob) {
  const r = await rpc("submit", { tx_blob: blob });
  const hash = r.tx_json?.hash;
  if (!/^(tesSUCCESS|terQUEUED)$/.test(r.engine_result)) throw new Error(`Submit: ${r.engine_result} ${r.engine_result_message || ""}`);
  let out;
  await waitFor(`transaction ${hash}`, async () => { const t = await rpc("tx", { transaction: hash }); if (t.validated) { out = t; return true; } return false; });
  const res = out.meta?.TransactionResult;
  if (res !== "tesSUCCESS") throw new Error(`Validated with ${res}`);
  console.log(`  validated: ${hash}`);
  return hash;
}
async function filled(tx) {
  const a = await account(tx.Account), l = await rpc("ledger_current", {});
  return { ...tx, Sequence: a.account_data.Sequence, Fee: tx.Fee || "5000", LastLedgerSequence: l.ledger_current_index + 40 };
}

// ---------------- 1. Two Safes, one recovery key
const me = rnd(), rec = rnd(), thief = rnd(), accA = rnd(), accB = rnd();
const A = X.addressOf(secp256k1.getPublicKey(accA, true)), Bacc = X.addressOf(secp256k1.getPublicKey(accB, true));
const DEST = X.addressOf(secp256k1.getPublicKey(rnd(), true));
console.log(`Safe A ${A}\nSafe B ${Bacc}\nDestination ${DEST}`);
const da = await ask(me, { op: "open", net: "xrp", owner: pubOf(me), recovery: pubOf(rec), account: A, preset: "Gentle" });
const me2 = rnd();
const db = await ask(me2, { op: "open", net: "xrp", owner: pubOf(me2), recovery: pubOf(rec), account: Bacc, preset: "Gentle" });
assert.equal(da.address, A); assert.equal(db.address, Bacc); assert.equal(da.signers.length, 3);
console.log("1. Both Safes opened with the co-signer");

const f = await fetch(FAUCET, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ destination: A }) });
if (!f.ok) throw new Error(`Faucet: ${f.status} ${await f.text()}`);
await waitFor("faucet coins", async () => (await balance(A)) > 0n, 120);
console.log(`   A funded: ${xrp(await balance(A))}`);

// ---------------- 2. Seal A
const S = { net: "xrp", safe: A };
let info = await ask(me, { op: "info", ...S }); assert.equal(info.safe.sealed, false);
const reqEarly = await ask(me, { op: "request", ...S, dest: DEST, amount: "5000000" }); // a withdrawal may start before sealing
const pay = async (amount, extra = {}) => filled({ TransactionType: "Payment", Account: A, Destination: DEST, Amount: String(amount), SigningPubKey: "", Flags: 0, ...extra });
await refused(ask(me, { op: "execute", ...S, id: reqEarly.id, tx: await pay(5000000) }), "TooEarly");
await submitSingle(await filled({ TransactionType: "SignerListSet", Account: A, SignerQuorum: 2, SignerEntries: da.signers, Flags: 0 }), accA);
await refused(ask(rec, { op: "release", ...S, id: reqEarly.id, tx: await pay(5000000) }), "NotSealed"); // own key still on
await submitSingle(await filled({ TransactionType: "AccountSet", Account: A, SetFlag: 4, Flags: 0 }), accA); // asfDisableMaster
const a = await account(A);
assert.ok(X.isSealed(a.account_data, a.signer_lists || a.account_data.signer_lists, da.pubs));
info = await ask(me, { op: "info", ...S }); assert.equal(info.safe.sealed, true);
console.log(`2. Safe A sealed: signer list set, its own key off. Spendable ${xrp(info.safe.balance)}`);

// ---------------- 3. Refusals
await refused(ask(thief, { op: "info", ...S }), "NotOwner");
await refused(ask(thief, { op: "request", ...S, dest: DEST, amount: "1000000" }), "NotOwner");
await refused(ask(rec, { op: "request", ...S, dest: DEST, amount: "1000000" }), "NotOwner");
await refused(ask(me, { op: "execute", ...S, id: reqEarly.id, tx: await pay(5000000) }), "TooEarly");
await refused(ask(rec, { op: "release", ...S, id: reqEarly.id, tx: await pay(6000000) }), "BadTx"); // more than asked
await refused(ask(rec, { op: "release", ...S, id: reqEarly.id, tx: await pay(5000000, { Flags: 0x00020000 }) }), "BadTx"); // partial payment
console.log("3. Strangers, early withdrawals and wrong payments refused");

// ---------------- 4. Emergency exit: recovery key + Ecrin release the waiting withdrawal now
const tx4 = await pay(5000000);
const ecrinSig = await ask(rec, { op: "release", ...S, id: reqEarly.id, tx: tx4 });
assert.equal(ecrinSig.Signer.SigningPubKey, da.ecrin.toUpperCase());
await submitBlob(X.combine(tx4, [ecrinSig, X.multisign(tx4, rec)]));
assert.equal(await balance(DEST), 5000000n);
console.log(`4. Released by the recovery key with Ecrin: ${xrp(await balance(DEST))} arrived`);
info = await ask(me, { op: "info", ...S }); assert.equal(info.safe.withdrawals.length, 0);

// ---------------- 5. Rescue everything into B
const keep = 1_000_000n + 200_000n * BigInt((await account(A)).account_data.OwnerCount) + 10_000n; // the reserve, plus room for the fee
const all = (await balance(A)) - keep;
const tx5 = await filled({ TransactionType: "Payment", Account: A, Destination: Bacc, Amount: String(all), SigningPubKey: "", Flags: 0 });
await refused(ask(me, { op: "rescue", ...S, to: Bacc, tx: tx5 }), "NotGuardian");
await refused(ask(rec, { op: "rescue", ...S, to: DEST, tx: { ...tx5, Destination: DEST } }), "InvalidValue"); // not a Safe of this key
const r5 = await ask(rec, { op: "rescue", ...S, to: Bacc, tx: tx5 });
await submitBlob(X.combine(tx5, [r5, X.multisign(tx5, rec)]));
assert.equal(await balance(Bacc), all);
console.log(`5. Rescued into Safe B: ${xrp(all)}`);
console.log("\nXRP Safe live test passed on the testnet.");
