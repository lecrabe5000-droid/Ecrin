// A live run of the Bitcoin Safe on Testnet4, against Ecrin's real co-signer. Two steps, because the coins come by hand:
//   KEYS=/path/keys.json node tools/cosafe-live/btc.mjs setup   → makes throwaway keys, opens Safes A and B, prints A's address
//   (send a little Testnet4 bitcoin to that address from a faucet)
//   KEYS=/path/keys.json node tools/cosafe-live/btc.mjs run     → refusals, emergency exit, rescue into B; all broadcast for real
// The keys file holds test-network keys only; keep it out of the repository.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { secp256k1 } from "@noble/curves/secp256k1";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import * as btc from "@scure/btc-signer";
import { signRequest, pubOf } from "../../app/cosafe/auth.js";
import * as B from "../../app/cosafe/btc.js";

const API = process.env.COSAFE_API || "https://ecrinprotocol.app/api/cosafe";
const CHAIN = process.env.BTC_API || "https://ecrinprotocol.app/api/rpc/btc";
const KEYS = process.env.KEYS || (() => { throw new Error("Set KEYS to a file path outside the repository"); })();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = () => secp256k1.utils.randomPrivateKey();
const sat = (n) => `${Number(n) / 1e8} tBTC`;

let last = 0;
async function ask(priv, body) {
  const ts = (last = Math.max(Date.now(), last + 1));
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(signRequest(priv, { ...body, ts })) });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error || r.status); e.code = j.code || String(r.status); throw e; }
  return j;
}
const refused = async (p, code) => { await assert.rejects(p, (e) => { assert.equal(e.code, code, `${e.code}: ${e.message}`); return true; }); console.log(`  refused as it should: ${code}`); };
async function get(path) {
  for (let i = 0; i < 15; i++) { const r = await fetch(`${CHAIN}/${path}`, { signal: AbortSignal.timeout(8000) }).catch(() => null); if (r?.ok) return r.json(); await sleep(1000); }
  throw new Error(`Bitcoin: ${path} gave no answer`);
}
async function broadcast(hex) {
  let r, t;
  for (let i = 0; i < 15; i++) { r = await fetch(`${CHAIN}/tx`, { method: "POST", body: hex, signal: AbortSignal.timeout(8000) }).catch(() => null); if (r) { t = await r.text(); if (r.ok || r.status < 500) break; } await sleep(1000); }
  if (!r?.ok && !/already|known/i.test(t || "")) throw new Error(`Broadcast: ${t}`);
  console.log(`  broadcast: ${t}`); return t;
}
const utxos = async (a) => (await get(`address/${a}/utxo`)).map((u) => ({ txid: u.txid, vout: u.vout, value: u.value }));
const mine = (b64, priv) => B.signSafeTx(btc.Transaction.fromPSBT(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), priv);

if (process.argv[2] === "setup") {
  const k = { me: rnd(), rec: rnd(), me2: rnd(), thief: rnd() };
  const da = await ask(k.me, { op: "open", net: "btc", owner: pubOf(k.me), recovery: pubOf(k.rec), preset: "Gentle" });
  const db = await ask(k.me2, { op: "open", net: "btc", owner: pubOf(k.me2), recovery: pubOf(k.rec), preset: "Gentle" });
  writeFileSync(KEYS, JSON.stringify({ ...Object.fromEntries(Object.entries(k).map(([n, v]) => [n, bytesToHex(v)])), A: da.address, ecrinA: da.ecrin, Bsafe: db.address }, null, 1), { mode: 0o600 });
  console.log(`Safe A (fund this): ${da.address}\nSafe B: ${db.address}`);
  process.exit(0);
}

const K = JSON.parse(readFileSync(KEYS, "utf8")), me = hexToBytes(K.me), rec = hexToBytes(K.rec), thief = hexToBytes(K.thief);
const S = { net: "btc", safe: K.A }, safe = B.safeScript([pubOf(me), K.ecrinA, pubOf(rec)], false);
const DEST = btc.p2wpkh(secp256k1.getPublicKey(rnd(), true), btc.TEST_NETWORK).address;
const coins = await utxos(K.A), have = coins.reduce((a, u) => a + u.value, 0);
if (!have) { console.log(`Safe A ${K.A} has no coins yet.`); process.exit(2); }
console.log(`Safe A holds ${sat(have)} in ${coins.length} coin(s). Destination ${DEST}`);
const fees = await get("v1/fees/recommended").catch(() => ({})), rate = Math.min(20, Math.max(2, fees.halfHourFee || 2));

// 1. Refusals
let info = await ask(me, { op: "info", ...S }); assert.equal(BigInt(info.safe.balance), BigInt(have));
const amount = Math.max(1000, Math.min(20_000, Math.floor(have / 4)));
const w = await ask(me, { op: "request", ...S, dest: DEST, amount: String(amount) });
const build = (pays, changeTo = K.A) => B.toB64(B.buildSafeTx({ utxos: coins, safe, pays, changeTo, feeRate: rate, real: false }));
await refused(ask(thief, { op: "info", ...S }), "NotOwner");
await refused(ask(rec, { op: "request", ...S, dest: DEST, amount: "1000" }), "NotOwner");
await refused(ask(me, { op: "execute", ...S, id: w.id, psbt: mine(build([{ address: DEST, amount }]), me) }), "TooEarly");
await refused(ask(rec, { op: "release", ...S, id: w.id, psbt: mine(build([{ address: DEST, amount: amount + 500 }]), rec) }), "BadTx"); // more than asked
await refused(ask(rec, { op: "release", ...S, id: w.id, psbt: mine(build([{ address: DEST, amount }], DEST), rec) }), "BadTx"); // "change" to someone else
console.log("1. Strangers, early withdrawals and wrong payments refused");

// 2. Emergency exit: the recovery key and Ecrin release the waiting withdrawal now
const r2 = await ask(rec, { op: "release", ...S, id: w.id, psbt: mine(build([{ address: DEST, amount }]), rec) });
const t2 = B.finishSafeTx(r2.psbt); await broadcast(t2.hex);
const out2 = (await get(`tx/${t2.id}`)).vout.find((o) => o.scriptpubkey_address === DEST);
assert.equal(out2.value, amount);
console.log(`2. Released by the recovery key with Ecrin: ${sat(amount)} sent to ${DEST}`);

// 3. Rescue: everything left (the change, unconfirmed) into Safe B
const left = [{ txid: t2.id, vout: (await get(`tx/${t2.id}`)).vout.findIndex((o) => o.scriptpubkey_address === K.A), value: 0 }];
left[0].value = (await get(`tx/${t2.id}`)).vout[left[0].vout].value;
const sweep = (to) => B.toB64(B.buildSafeTx({ utxos: left, safe, pays: [], changeTo: to, feeRate: rate, real: false }));
await refused(ask(me, { op: "rescue", ...S, to: K.Bsafe, psbt: sweep(K.Bsafe) }), "NotGuardian");
await refused(ask(rec, { op: "rescue", ...S, to: DEST, psbt: sweep(DEST) }), "InvalidValue");
const r3 = await ask(rec, { op: "rescue", ...S, to: K.Bsafe, psbt: mine(sweep(K.Bsafe), rec) });
const t3 = B.finishSafeTx(r3.psbt); await broadcast(t3.hex);
const out3 = (await get(`tx/${t3.id}`)).vout; assert.equal(out3.length, 1); assert.equal(out3[0].scriptpubkey_address, K.Bsafe);
console.log(`3. Rescued into Safe B: ${sat(out3[0].value)}`);
console.log("\nBitcoin Safe live test passed on Testnet4.");
