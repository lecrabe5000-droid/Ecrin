// The Bitcoin and XRP Safe's co-signer: the rules, who may ask what, and that it signs only the payments they allow.
import assert from "node:assert/strict";
import { secp256k1 } from "@noble/curves/secp256k1";
import { bytesToHex } from "@noble/hashes/utils";
import * as btc from "@scure/btc-signer";
import { CoSafe, ecrinKey } from "./cosafe/core.js";
import { signRequest, pubOf } from "../app/cosafe/auth.js";
import * as B from "../app/cosafe/btc.js";
import * as X from "../app/cosafe/xrp.js";

const rnd = () => secp256k1.utils.randomPrivateKey();
const SEED = bytesToHex(rnd());
const mem = new Map(), store = { get: async (k) => (mem.has(k) ? structuredClone(mem.get(k)) : null), put: async (k, v) => mem.set(k, structuredClone(v)) };
const chain = { bal: {}, xrp: {}, btcBalance: async (n, a) => chain.bal[a] ?? 0, xrpAccount: async (n, a) => chain.xrp[a] ?? null };
const alerts = [];
const cs = new CoSafe({ seed: SEED, store, chain, alert: async (s, kind) => alerts.push(kind) });
let clock = Date.UTC(2026, 11, 7, 12);
const later = (s) => { clock += s * 1000; };
const ask = (priv, body) => cs.handle(signRequest(priv, { ts: ++clock, ...body }), clock);
const refused = async (p, code) => { await assert.rejects(p, (e) => { assert.equal(e.code, code, e.message); return true; }); };

// ---------------- Bitcoin
const me = rnd(), rec = rnd(), thief = rnd(), OWN = pubOf(me), REC = pubOf(rec);
const d = await cs.describe({ net: "btc", owner: OWN, recovery: REC });
assert.match(d.address, /^tb1q[0-9a-z]{58}$/); // a P2WSH testnet address
assert.equal(d.ecrin, pubOf(ecrinKey(SEED, "btc", OWN, REC))); // the same key every time, from the master secret
assert.notEqual((await cs.describe({ net: "btc", owner: OWN, recovery: pubOf(rnd()) })).address, d.address);
await refused(cs.describe({ net: "btcm", owner: OWN, recovery: REC }), "InvalidValue"); // mainnet not open yet
await refused(cs.handle(signRequest(thief, { op: "open", net: "btc", owner: OWN, recovery: REC, ts: ++clock }), clock), "NotOwner"); // only you open your Safe
let r = await ask(me, { op: "open", net: "btc", owner: OWN, recovery: REC, preset: "Gentle" });
assert.equal(r.safe.withdrawDelay, 86400); assert.equal(r.address, d.address);
const S = { net: "btc", safe: d.address };
{ const m = await ask(me, { op: "mine", net: "btc", owner: OWN }); assert.deepEqual(m.safes.map((x) => x.address), [d.address]); assert.equal(m.safes[0].recovery, REC); } // found again from the wallet key alone
await refused(ask(thief, { op: "mine", net: "btc", owner: OWN }), "NotOwner");
{ const m = await ask(rec, { op: "byRecovery", net: "btc", recovery: REC }); assert.deepEqual(m.safes.map((x) => x.address), [d.address]); }
await refused(ask(me, { op: "byRecovery", net: "btc", recovery: REC }), "NotGuardian");
chain.bal[d.address] = 100_000;
// a stranger can't ask anything, nor read it
await refused(ask(thief, { op: "info", ...S }), "NotOwner");
// an old request can't be sent again, and the clock must be about right
const old = signRequest(me, { op: "request", ...S, dest: "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx", amount: "1000", ts: clock + 1 });
await cs.handle(old, clock + 1); await refused(cs.handle(old, clock + 2), "Expired"); clock += 2;
await refused(cs.handle(signRequest(me, { op: "info", ...S, ts: clock - 3600_000 }), clock), "Expired");
r = await ask(me, { op: "cancel", ...S, id: 1 }); assert.equal(r.safe.withdrawals.length, 0);

// a withdrawal waits its delay, then Ecrin co-signs exactly that payment
const DEST = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";
r = await ask(me, { op: "request", ...S, dest: DEST, amount: "40000" });
const wid = r.id; assert.equal(r.readyAt - Math.floor(clock / 1000), 86400); assert.ok(alerts.includes("request"));
await refused(ask(me, { op: "request", ...S, dest: DEST, amount: "70000" }), "InsufficientFunds"); // 40 000 of 100 000 is promised
const safe = B.safeScript([OWN, d.ecrin, REC], false);
const utxos = [{ txid: "aa".repeat(32), vout: 0, value: 60_000 }, { txid: "bb".repeat(32), vout: 1, value: 40_000 }];
const build = (pays, changeTo = d.address, rate = 5) => B.toB64(B.buildSafeTx({ utxos, safe, pays, changeTo, feeRate: rate, real: false }));
const mine = (b64) => { const t = btc.Transaction.fromPSBT(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); return B.signSafeTx(t, me); };
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 40000 }])) }), "TooEarly");
later(86400);
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 45000 }])) }), "BadTx"); // more than asked
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: "tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7", amount: 40000 }])) }), "BadTx"); // somewhere else
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(B.toB64(B.buildSafeTx({ utxos: [{ txid: "dd".repeat(32), vout: 0, value: 900_000 }], safe, pays: [{ address: DEST, amount: 40000 }], changeTo: d.address, feeRate: 800, real: false }))) }), "BadTx"); // burning it in fees
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 40000 }], DEST)) }), "BadTx"); // "change" to someone else
r = await ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 40000 }])) });
{ const { hex, id } = B.finishSafeTx(r.psbt); assert.ok(hex.length > 400 && id.length === 64); } // two signatures: a complete transaction
assert.equal(r.safe.withdrawals.length, 0);
assert.equal(alerts.filter((k) => k === "sent").length, 1); // released: alerted once
// a higher fee for the same payment may be signed again, as a replacement only
r = await ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 40000 }], d.address, 20)) }); assert.ok(r.psbt);
assert.equal(alerts.filter((k) => k === "sent").length, 1); // a fee bump: no second alert
const other = B.toB64(B.buildSafeTx({ utxos: [{ txid: "cc".repeat(32), vout: 0, value: 90_000 }], safe, pays: [{ address: DEST, amount: 40000 }], changeTo: d.address, feeRate: 5, real: false }));
await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(other) }), "BadTx"); // other coins: it could pay twice
later(86400 * 2); await refused(ask(me, { op: "execute", ...S, id: wid, psbt: mine(build([{ address: DEST, amount: 40000 }])) }), "NotFound");

// rules: looser waits, stricter is instant; trusted is instant within the limit
r = await ask(me, { op: "propose", ...S, change: { kind: "SetDailyLimit", value: "50000" } }); assert.equal(r.id, 0); assert.equal(r.safe.dailyLimit, "50000");
r = await ask(me, { op: "propose", ...S, change: { kind: "AddTrusted", addr: DEST } }); assert.ok(r.id > 0); assert.equal(r.safe.trusted.length, 0);
await refused(ask(me, { op: "applyChange", ...S, id: r.id }), "TooEarly");
const addId = r.id; later(3 * 86400); await ask(me, { op: "applyChange", ...S, id: addId });
await refused(ask(me, { op: "trusted", ...S, dest: DEST, amount: "60000", psbt: mine(build([{ address: DEST, amount: 60000 }])) }), "DailyLimit");
r = await ask(me, { op: "trusted", ...S, dest: DEST, amount: "30000", psbt: mine(build([{ address: DEST, amount: 30000 }])) }); assert.ok(r.psbt);
await refused(ask(me, { op: "trusted", ...S, dest: DEST, amount: "30000", psbt: mine(build([{ address: DEST, amount: 30000 }])) }), "DailyLimit"); // 60 000 today
r = await ask(me, { op: "propose", ...S, change: { kind: "SetDailyLimit", value: "0" } }); assert.ok(r.id > 0); // removing the limit waits
await refused(ask(me, { op: "propose", ...S, change: { kind: "SetGuardian", addr: DEST } }), "InvalidValue");

// the recovery key: can't ask for a withdrawal, can cancel one, can release one early
await refused(ask(rec, { op: "request", ...S, dest: DEST, amount: "1000" }), "NotOwner");
later(86400); r = await ask(me, { op: "request", ...S, dest: DEST, amount: "5000" });
await refused(ask(thief, { op: "release", ...S, id: r.id, psbt: mine(build([{ address: DEST, amount: 5000 }])) }), "NotOwner");
r = await ask(rec, { op: "release", ...S, id: r.id, psbt: mine(build([{ address: DEST, amount: 5000 }])) }); assert.ok(r.psbt);

// a rescue goes only to another Safe of the same recovery key, everything there
const me2 = rnd(); const d2 = await ask(me2, { op: "open", net: "btc", owner: pubOf(me2), recovery: REC });
const d3 = await ask(thief, { op: "open", net: "btc", owner: pubOf(thief), recovery: pubOf(rnd()) });
const sweep = (to) => B.toB64(B.buildSafeTx({ utxos, safe, pays: [], changeTo: to, feeRate: 5, real: false }));
await refused(ask(rec, { op: "rescue", ...S, to: d3.address, psbt: sweep(d3.address) }), "InvalidValue");
await refused(ask(me, { op: "rescue", ...S, to: d2.address, psbt: sweep(d2.address) }), "NotGuardian");
// it waits a week, with an alert: the recovery key alone (a stolen paper) must never empty a Safe at once
await ask(me, { op: "request", ...S, dest: DEST, amount: "1000" });
r = await ask(rec, { op: "rescue", ...S, to: d2.address, psbt: sweep(d2.address) });
assert.equal(r.psbt, undefined); assert.equal(r.rescue.readyAt - Math.floor(clock / 1000), 7 * 86400); assert.equal(alerts.at(-1), "rescue");
assert.equal(r.safe.withdrawals.length, 0); assert.deepEqual(r.safe.rescue, r.rescue);
await refused(ask(me, { op: "request", ...S, dest: DEST, amount: "1000" }), "RescuePending"); // nothing else leaves meanwhile
await refused(ask(rec, { op: "release", ...S, id: 1, psbt: "" }), "RescuePending");
later(7 * 86400 - 60); await refused(ask(rec, { op: "rescue", ...S, to: d2.address, psbt: sweep(d2.address) }), "TooEarly");
// the wallet key stops it; asked again, the week starts again
await ask(me, { op: "stopRescue", ...S }); assert.equal(alerts.at(-1), "rescueStopped"); await refused(ask(me, { op: "stopRescue", ...S }), "NotFound");
await refused(ask(thief, { op: "stopRescue", ...S }), "NotOwner");
await ask(rec, { op: "rescue", ...S, to: d2.address }); later(60); await refused(ask(rec, { op: "rescue", ...S, to: d2.address, psbt: sweep(d2.address) }), "TooEarly");
later(7 * 86400);
const d5 = await ask(thief, { op: "open", net: "btc", owner: pubOf(thief), recovery: REC }); // same words, a thief's wallet
await refused(ask(rec, { op: "rescue", ...S, to: d5.address, psbt: sweep(d5.address) }), "RescuePending"); // the wait was for d2, not for this one
await refused(ask(rec, { op: "rescue", ...S, to: d2.address, psbt: sweep(d3.address) }), "BadTx");
r = await ask(rec, { op: "rescue", ...S, to: d2.address, psbt: sweep(d2.address) }); assert.equal(alerts.at(-1), "rescueDone");
{ const t = btc.Transaction.fromPSBT(Uint8Array.from(atob(r.psbt), (c) => c.charCodeAt(0))); t.sign(rec); t.finalize(); assert.equal(t.outputsLength, 1); }

// a lock holds everything, and "no emergency exit" stops the recovery key too
const me4 = rnd(); const lockAt = Math.floor(clock / 1000) + 30 * 86400;
const d4 = await ask(me4, { op: "open", net: "btc", owner: pubOf(me4), recovery: REC, preset: "LockedNoExit", lockUntil: lockAt });
chain.bal[d4.address] = 50_000; const S4 = { net: "btc", safe: d4.address };
r = await ask(me4, { op: "request", ...S4, dest: DEST, amount: "1000" }); assert.equal(r.readyAt, lockAt);
await refused(ask(rec, { op: "release", ...S4, id: r.id, psbt: "" }), "NoExit");

// the recovery key alone can't get round the lock by opening a Safe of its own and rescuing into it
{ const th = rnd(), dT = await ask(th, { op: "open", net: "btc", owner: pubOf(th), recovery: REC }), go = { op: "rescue", ...S4, to: dT.address };
  r = await ask(rec, go); assert.equal(r.psbt, undefined); assert.equal(r.rescue.readyAt, lockAt);
  later(8 * 86400); await refused(ask(rec, { ...go, psbt: "" }), "TooEarly"); // a week later the lock still holds
  await ask(me4, { op: "stopRescue", ...S4 }); }

// a lock extended after a rule change was queued holds the change back too
{ const me5 = rnd(), d5 = await ask(me5, { op: "open", net: "btc", owner: pubOf(me5), recovery: REC }), S5 = { net: "btc", safe: d5.address };
  const q = await ask(me5, { op: "propose", ...S5, change: { kind: "AddTrusted", addr: DEST } }); assert.ok(q.id > 0);
  await ask(me5, { op: "propose", ...S5, change: { kind: "SetLockedUntil", value: Math.floor(clock / 1000) + 300 * 86400 } });
  later(8 * 86400); await refused(ask(me5, { op: "applyChange", ...S5, id: q.id }), "Locked"); }

// ---------------- XRP
const xme = rnd(), xrec = rnd(), ACC = X.addressOf(secp256k1.getPublicKey(rnd(), true)), XD = "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh";
const xd = await ask(xme, { op: "open", net: "xrp", owner: pubOf(xme), recovery: pubOf(xrec), account: ACC });
assert.equal(xd.address, ACC); assert.equal(xd.signers.length, 3);
const XS = { net: "xrp", safe: ACC };
chain.xrp[ACC] = { accountData: { Balance: "30000000", OwnerCount: 1, Flags: 0 }, signerLists: [] }; // funded, not sealed yet
r = await ask(xme, { op: "info", ...XS }); assert.equal(r.safe.sealed, false); assert.equal(r.safe.balance, "28800000"); // less the 1.2 XRP reserve
r = await ask(xme, { op: "request", ...XS, dest: XD, amount: "5000000", tag: 7 }); const xw = r.id; later(86400);
const ptx = (amount, dest = XD, tag = 7) => ({ TransactionType: "Payment", Account: ACC, Destination: dest, Amount: String(amount), Fee: "36", Sequence: 3, Flags: 0, SigningPubKey: "", DestinationTag: tag });
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: ptx(5000000) }), "NotSealed"); // its own key still on: not a Safe yet
chain.xrp[ACC] = { accountData: { Balance: "30000000", OwnerCount: 1, Flags: X.LSF_DISABLE_MASTER }, signerLists: [{ SignerQuorum: 2, SignerEntries: xd.signers }] };
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: ptx(6000000) }), "BadTx");
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: ptx(5000000, XD, 8) }), "BadTx"); // another tag
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: { ...ptx(5000000), Flags: 0x00020000 } }), "BadTx"); // partial payment
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: { ...ptx(5000000), SendMax: "9000000" } }), "BadTx");
r = await ask(xme, { op: "execute", ...XS, id: xw, tx: ptx(5000000) });
assert.equal(r.Signer.Account, X.addressOf(xd.ecrin));
const blob = X.combine(ptx(5000000), [r, X.multisign(ptx(5000000), xme)]);
assert.equal(X.decode(blob).Signers.length, 2);
await refused(ask(xme, { op: "execute", ...XS, id: xw, tx: { ...ptx(5000000), Sequence: 4 } }), "BadTx"); // a second payment, not a replacement
// a sealed Safe is recognised only with exactly its three keys, quorum 2, own key off
assert.ok(X.isSealed(chain.xrp[ACC].accountData, chain.xrp[ACC].signerLists, xd.pubs));
assert.ok(!X.isSealed({ Flags: X.LSF_DISABLE_MASTER, RegularKey: XD }, chain.xrp[ACC].signerLists, xd.pubs));
assert.ok(!X.isSealed(chain.xrp[ACC].accountData, [{ SignerQuorum: 1, SignerEntries: xd.signers }], xd.pubs));

// state survives as plain JSON (what the Durable Object stores)
assert.doesNotThrow(() => JSON.stringify([...mem.values()]));
console.log("cosafe ok");
