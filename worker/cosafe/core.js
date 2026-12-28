// Ecrin's co-signer for the Bitcoin and XRP Safes (the second of each Safe's three keys). It keeps each Safe's rules
// (./rules.js) and signs only what they allow: a withdrawal once its delay is over, a trusted send within the daily
// limit, what the recovery key releases, or, after a week, a rescue to another Safe of the same recovery key. It never starts a
// payment on its own and can't move anything alone: every Safe needs two of its three keys.
// Its key for each Safe comes from one master secret (the COSIGNER_SEED secret in Cloudflare) and the Safe's other
// two keys, so nothing secret is stored per Safe. Storage and the chains are passed in, so this is tested as is.
import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import { secp256k1 } from "@noble/curves/secp256k1";
import { verifyRequest, isPub } from "../../app/cosafe/auth.js";
import * as B from "../../app/cosafe/btc.js";
import * as X from "../../app/cosafe/xrp.js";
import * as R from "./rules.js";

export const NETS = { btc: { fam: "btc", real: false }, btcm: { fam: "btc", real: true }, xrp: { fam: "xrp", real: false }, xrpm: { fam: "xrp", real: true } };
const SKEW = 10 * 60 * 1000; // a request's time may be off by ten minutes
export const RESCUE_WAIT = 7 * 24 * 3600; // a rescue waits a week, with alerts: the recovery key alone must never empty a Safe
const RESIGN_FOR = 24 * 3600; // a signed payment may be signed again (a higher fee) for a day, only as a replacement

/** Ecrin's key for the Safe of these two keys on this network (the same every time, from the master secret). */
export function ecrinKey(seed, net, owner, recovery) {
  for (let n = 0; ; n++) {
    const k = hmac(sha256, utf8ToBytes(seed), utf8ToBytes(`ecrin-cosafe/v1|${net}|${owner}|${recovery}|${n}`));
    if (secp256k1.utils.isValidPrivateKey(k)) return k;
  }
}

export class CoSafe {
  /** store: { get(id) → state|null, put(id, state), byRecovery(net, pub) → [id] }; chain: { btcBalance(net, addr), xrpAccount(net, addr) } */
  constructor({ seed, store, chain, nets = ["btc", "xrp"], alert = async () => {} }) {
    if (!seed || seed.length < 32) throw new Error("The co-signer isn't set up yet.");
    Object.assign(this, { seed, store, chain, nets: new Set(nets), alert });
  }
  key(net, owner, recovery) { return ecrinKey(this.seed, net, owner, recovery); }

  /** The Safe's address and Ecrin's key for it, before opening (nothing is stored). */
  async describe({ net, owner, recovery, account }) {
    if (!this.nets.has(net)) throw new R.RuleError("InvalidValue", "The Safe isn't open on this network yet.");
    if (!isPub(owner) || !isPub(recovery) || owner === recovery) throw new R.RuleError("InvalidValue", "Two different keys are needed.");
    const ecrin = bytesToHex(secp256k1.getPublicKey(this.key(net, owner, recovery), true)), pubs = [owner, ecrin, recovery];
    if (NETS[net].fam === "btc") return { net, ecrin, address: B.safeScript(pubs, NETS[net].real).address, pubs };
    if (!account || !/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(account)) throw new R.RuleError("InvalidValue", "The XRP Safe needs its own account.");
    if (pubs.map(X.addressOf).includes(account)) throw new R.RuleError("InvalidValue", "The Safe's account must be new.");
    return { net, ecrin, address: account, pubs, signers: X.signerEntries(pubs) };
  }

  async balance(s) {
    if (NETS[s.net].fam === "btc") return BigInt(await this.chain.btcBalance(s.net, s.address));
    const a = await this.chain.xrpAccount(s.net, s.address);
    if (!a?.accountData) return 0n;
    // what can leave: the balance less the reserve the ledger keeps (base plus one object per signer list and other entries)
    const keep = BigInt(a.reserveBase ?? 1_000_000) + BigInt(a.reserveInc ?? 200_000) * BigInt(a.accountData.OwnerCount || 0);
    const b = BigInt(a.accountData.Balance) - keep; return b > 0n ? b : 0n;
  }

  /** One signed request from the wallet. Returns the answer, or throws a RuleError the wallet can show. */
  async handle({ body, sig }, nowMs = Date.now()) {
    if (!body || typeof body !== "object" || typeof body.op !== "string") throw new R.RuleError("InvalidValue", "Bad request.");
    const now = Math.floor(nowMs / 1000);
    if (body.op === "describe") return this.describe(body);
    if (!(Math.abs(nowMs - Number(body.ts)) < SKEW)) throw new R.RuleError("Expired", "Your device's clock seems off. Check its time and try again.");
    if (body.op === "open") return this.open(body, sig, now);
    if (body.op === "mine") { // your Safes on this network, found from your wallet key alone (a restored phone)
      if (!this.nets.has(body.net) || !isPub(body.owner) || !verifyRequest(body.owner, body, sig)) throw new R.RuleError("NotOwner", "That request wasn't signed by your wallet key.");
      const list = (await this.store.get(`owner:${body.net}:${body.owner}`)) || [];
      return { safes: await Promise.all(list.map(async (a) => { const s = await this.store.get(`${body.net}:${a}`); return { address: a, ecrin: s.ecrin, recovery: s.recovery }; })) };
    }
    if (body.op === "byRecovery") { // the Safes your recovery key guards on this network (to rescue them into a new one)
      if (!this.nets.has(body.net) || !isPub(body.recovery) || !verifyRequest(body.recovery, body, sig)) throw new R.RuleError("NotGuardian", "That request wasn't signed by your recovery key.");
      const list = (await this.store.get(`rec:${body.net}:${body.recovery}`)) || [];
      return { safes: await Promise.all(list.map(async (a) => { const s = await this.store.get(`${body.net}:${a}`); return { address: a, owner: s.owner, ecrin: s.ecrin }; })) };
    }
    const id = `${body.net}:${body.safe}`, s = await this.store.get(id);
    if (!s) throw new R.RuleError("NoVault", "There's no Safe at this address.");
    const who = verifyRequest(s.owner, body, sig) ? "owner" : verifyRequest(s.recovery, body, sig) ? "recovery" : null;
    if (!who) throw new R.RuleError("NotOwner", "That request wasn't signed by this Safe's keys.");
    const write = body.op !== "info";
    if (write) { if (!(Number(body.ts) > (s.lastTs || 0))) throw new R.RuleError("Expired", "That request was already used."); s.lastTs = Number(body.ts); }
    const need = (w) => { if (who !== w) throw new R.RuleError(w === "owner" ? "NotOwner" : "NotGuardian", w === "owner" ? "Only your wallet key can do this." : "Only your recovery key can do this."); };
    // While a rescue is under way nothing else leaves or loosens; either key can stop it.
    if (s.rescue && !["info", "rescue", "stopRescue"].includes(body.op)) throw new R.RuleError("RescuePending", "Your recovery key is moving this Safe. Stop the move first if it isn't you.");
    let out;
    switch (body.op) {
      case "info": break;
      case "stopRescue": if (!s.rescue) throw new R.RuleError("NotFound", "Nothing is moving."); delete s.rescue; await this.alert(s, "rescueStopped", { by: who }); break;
      case "request": need("owner"); out = R.requestWithdrawal(s.rules, { dest: this.dest(s, body.dest), amount: body.amount, tag: tagOf(s, body.tag) }, { now, balance: await this.balance(s) });
        await this.alert(s, "request", out); break;
      case "cancel": R.cancelWithdrawal(s.rules, body.id); await this.alert(s, "cancel", { id: body.id }); break; // either key: cancelling only keeps coins in
      case "propose": need("owner"); out = { id: R.proposeChange(s.rules, body.change, { now }) }; if (out.id) await this.alert(s, "change", body.change); break;
      case "cancelChange": R.cancelChange(s.rules, body.id); break;
      case "applyChange": R.applyChange(s.rules, body.id, { now }); break;
      case "approveChange": need("recovery"); R.guardianApproveChange(s.rules, body.id); break;
      case "execute": need("owner"); out = await this.pay(s, body, now, () => R.executeWithdrawal(s.rules, body.id, { now })); break;
      case "trusted": need("owner"); out = await this.pay(s, body, now, async () => R.sendToTrusted(s.rules, { dest: this.dest(s, body.dest), amount: body.amount }, { now, balance: await this.balance(s) }), true); break;
      case "release": need("recovery"); out = await this.pay(s, body, now, () => R.guardianRelease(s.rules, body.id, { now })); break;
      case "rescue": need("recovery"); out = await this.rescue(s, body, now); break;
      default: throw new R.RuleError("InvalidValue", "Unknown request.");
    }
    if (write) await this.store.put(id, s);
    return { ...(out || {}), safe: await this.view(s) };
  }

  async open(body, sig, now) {
    const d = await this.describe(body), id = `${body.net}:${d.address}`;
    if (!verifyRequest(body.owner, body, sig)) throw new R.RuleError("NotOwner", "That request wasn't signed by your wallet key.");
    const had = await this.store.get(id);
    if (had) { if (had.owner !== body.owner || had.recovery !== body.recovery) throw new R.RuleError("VaultExists"); return { ...d, safe: await this.view(had) }; }
    const s = { v: 1, net: body.net, address: d.address, owner: body.owner, recovery: body.recovery, ecrin: d.ecrin, lastTs: Number(body.ts), done: {},
      rules: R.createSafe({ preset: body.preset || "Gentle", lockUntil: Number(body.lockUntil || 0), now }) };
    await this.store.put(id, s);
    const ix = `owner:${body.net}:${body.owner}`, list = (await this.store.get(ix)) || [];
    if (!list.includes(d.address)) await this.store.put(ix, [...list, d.address]);
    const rx = `rec:${body.net}:${body.recovery}`, rl = (await this.store.get(rx)) || [];
    if (!rl.includes(d.address)) await this.store.put(rx, [...rl, d.address]);
    return { ...d, safe: await this.view(s) };
  }

  async view(s) {
    const sealed = NETS[s.net].fam === "xrp" ? await this.sealed(s).catch(() => false) : true;
    return { net: s.net, address: s.address, ecrin: s.ecrin, sealed, ...(s.rescue ? { rescue: { ...s.rescue } } : {}), ...R.view(s.rules, await this.balance(s).catch(() => 0n)) };
  }
  async sealed(s) { const a = await this.chain.xrpAccount(s.net, s.address); return X.isSealed(a?.accountData, a?.signerLists, [s.owner, s.ecrin, s.recovery]); }
  dest(s, d) {
    if (typeof d !== "string" || !d) throw new R.RuleError("InvalidValue", "Enter an address.");
    if (d === s.address) throw new R.RuleError("InvalidValue", "That's the Safe itself.");
    if (NETS[s.net].fam === "btc") { try { B.outScript(d, NETS[s.net].real); } catch { throw new R.RuleError("InvalidValue", "That isn't a Bitcoin address for this network."); } }
    else if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(d)) throw new R.RuleError("InvalidValue", "That isn't an XRP Ledger address.");
    return d;
  }

  /** Checks the payment the wallet built against what the rules allow, then adds Ecrin's signature. */
  async pay(s, body, now, allow, trusted = false) {
    const fam = NETS[s.net].fam, ecrin = this.key(s.net, s.owner, s.recovery);
    // A payment already signed may be signed again (say, with a higher fee) only as a replacement of the same one.
    const prior = !trusted && body.id != null ? s.done[body.id] : null;
    let w;
    if (prior) { if (now - prior.at > RESIGN_FOR) throw new R.RuleError("NotFound", "That withdrawal already left."); w = prior; }
    else w = await allow();
    if (fam === "btc") {
      const safe = B.safeScript([s.owner, s.ecrin, s.recovery], NETS[s.net].real);
      let c; try { c = B.checkSafeTx(body.psbt, { safe, pays: [{ address: w.dest, amount: BigInt(w.amount) }], toSafe: s.address, real: NETS[s.net].real }); }
      catch (e) { throw new R.RuleError("BadTx", e.message); }
      if (prior && !prior.versions.every((v) => v.some((i) => c.inputs.includes(i)))) throw new R.RuleError("BadTx", "A new version must replace the one already signed.");
      this.remember(s, body.id, w, now, c.inputs, trusted);
      const psbt = B.signSafeTx(c.tx, ecrin);
      if (!prior) await this.alert(s, trusted ? "trusted" : "sent", { amount: w.amount, dest: w.dest }); // once, not for a fee bump
      return { psbt };
    }
    if (!(await this.sealed(s))) throw new R.RuleError("NotSealed", "This XRP Safe isn't finished: its signer list or the switched-off key is missing.");
    const tx = body.tx;
    try { X.checkSafePayment(tx, { safe: s.address, dest: w.dest, amount: BigInt(w.amount), tag: w.tag ?? null }); } catch (e) { throw new R.RuleError("BadTx", e.message); }
    if (prior && !prior.versions.every((v) => v === tx.Sequence)) throw new R.RuleError("BadTx", "A new version must replace the one already signed.");
    this.remember(s, body.id, w, now, tx.Sequence, trusted);
    const signed = X.multisign(tx, ecrin);
    if (!prior) await this.alert(s, trusted ? "trusted" : "sent", { amount: w.amount, dest: w.dest });
    return signed;
  }
  remember(s, id, w, now, version, trusted) {
    if (trusted || id == null) return;
    const d = s.done[id] || { ...w, at: now, versions: [] }; d.versions.push(version); s.done[id] = d;
    for (const [k, v] of Object.entries(s.done)) if (now - v.at > RESIGN_FOR) delete s.done[k];
  }

  /**
   * The recovery key moves everything to another Safe that the same recovery key protects (a lost or stolen phone).
   * Asked once, it starts a 7-day wait (longer if the Safe is locked: never before the lock ends): whoever holds only the recovery words can open a Safe of their own with them,
   * and there they would hold two of the three keys, so a rescue at once would let one stolen key take everything.
   * Asked again once the wait is over, it signs. Meanwhile the wallet key or the recovery key can stop it.
   */
  async rescue(s, body, now) {
    const to = await this.store.get(`${s.net}:${body.to}`);
    if (!to || to.recovery !== s.recovery || to.address === s.address) throw new R.RuleError("InvalidValue", "A rescue goes only to another Safe of the same recovery key.");
    if (!s.rescue) {
      s.rules.withdrawals = []; s.rules.changes = []; // nothing else leaves from here
      s.rescue = { to: to.address, readyAt: Math.max(now + RESCUE_WAIT, s.rules.lockedUntil || 0) }; // a lock holds a rescue too, as it holds withdrawals
      await this.alert(s, "rescue", s.rescue); return { rescue: { ...s.rescue } };
    }
    if (s.rescue.to !== to.address) throw new R.RuleError("RescuePending", "This Safe is already moving somewhere else. Stop that move first.");
    if (now < s.rescue.readyAt) throw new R.RuleError("TooEarly", "Its waiting time isn't over yet.");
    const ecrin = this.key(s.net, s.owner, s.recovery);
    if (NETS[s.net].fam === "btc") {
      const safe = B.safeScript([s.owner, s.ecrin, s.recovery], NETS[s.net].real);
      let c; try { c = B.checkSafeTx(body.psbt, { safe, pays: [], toSafe: to.address, real: NETS[s.net].real }); } catch (e) { throw new R.RuleError("BadTx", e.message); }
      await this.alert(s, "rescueDone", { to: to.address }); return { psbt: B.signSafeTx(c.tx, ecrin) };
    }
    if (!(await this.sealed(s))) throw new R.RuleError("NotSealed", "This XRP Safe isn't finished.");
    try { X.checkSafePayment(body.tx, { safe: s.address, dest: to.address, amount: BigInt(body.tx?.Amount ?? -1), tag: null }); } catch (e) { throw new R.RuleError("BadTx", e.message); }
    await this.alert(s, "rescueDone", { to: to.address }); return X.multisign(body.tx, ecrin);
  }
}
const tagOf = (s, t) => { if (NETS[s.net].fam !== "xrp" || t === undefined || t === null || t === "") return null; const n = Number(t); if (!(Number.isInteger(n) && n >= 0 && n <= 4294967295)) throw new R.RuleError("InvalidValue", "A destination tag is a whole number."); return n; };
export { hexToBytes };
