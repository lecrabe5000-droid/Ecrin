// The Bitcoin and XRP Safe in the wallet: a co-signed Safe of three keys, any two of which move it: this wallet's key,
// Ecrin's co-signer (which keeps the waiting time and the rules, ../worker/cosafe) and a recovery key of its own
// (12 words shown once, kept on paper; only its public key is ever stored or sent).
// - Bitcoin: a 2-of-3 multisig address (P2WSH). Protecting is a plain send to it.
// - XRP Ledger: an account of its own with a signer list (any two of the three) and its own key switched off. That
//   account's key comes from this wallet's key (so opening can resume after an interruption) and is useless once off.
// It gives the Safe the same shape and calls as the other networks' Safes, so the Safe screens work unchanged.
// Amounts in the wallet's common unit (1e9 per coin): 1 sat = 10 units, 1 drop = 1000 units.
import { secp256k1 } from "@noble/curves/secp256k1";
import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import { generateMnemonic, validateMnemonic, mnemonicToSeedSync } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english";

import { signRequest } from "../../app/cosafe/auth.js";
import * as CB from "../../app/cosafe/btc.js";
import * as CX from "../../app/cosafe/xrp.js";
import { xrpSign } from "./xrp.js";
import { emitSent } from "./netmode.js";

export const COSAFE_API = "https://ecrinprotocol.app/api/cosafe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = (u) => bytesToHex(u);

// ---------------- The recovery key: 12 words of its own (BIP-39), not the wallet's
export const newRecoveryWords = () => generateMnemonic(wordlist, 128);
export const normWords = (w) => String(w || "").trim().toLowerCase().split(/\s+/).join(" ");
export const isRecoveryWords = (w) => normWords(w).split(" ").length === 12 && validateMnemonic(normWords(w), wordlist);
/** The recovery key of 12 words: HMAC-SHA512 of their BIP-39 seed (Ecrin's own derivation, so it's never a wallet key). */
export function recoveryKey(words) {
  if (!isRecoveryWords(words)) throw new Error("Those aren't 12 valid recovery words. Check each word and its order.");
  const seed = mnemonicToSeedSync(normWords(words));
  for (let n = 0; ; n++) { const k = hmac(sha512, utf8ToBytes(`Ecrin Safe recovery key v1|${n}`), seed).slice(0, 32); if (secp256k1.utils.isValidPrivateKey(k)) return k; }
}
export const recoveryPub = (words) => H(secp256k1.getPublicKey(recoveryKey(words), true));

/** Adds the Safe to a Bitcoin or XRP engine (`base`, from btc.js / xrp.js). */
export function withCoSafe(base, { acct, N, dev = {} }) {
  const fam = N.fam, net = N.key, real = !!N.real, api = dev.cosafeApi || COSAFE_API, apis = dev.btcApi ? [dev.btcApi] : dev.xrpApi ? [dev.xrpApi] : N.apis;
  const key = fam === "btc" ? (real ? acct.btc : acct.btcT) : acct.xrp, owner = H(key.pub);
  const F = fam === "btc" ? 10n : 1000n, toU = (x) => Number(BigInt(x ?? 0) * F), fromU = (n) => (BigInt(Math.round(Number(n))) / F).toString();
  let safe = null, lastTs = 0; // { address, ecrin, recovery }

  async function ask(priv, body) {
    const ts = (lastTs = Math.max(Date.now(), lastTs + 1));
    let r; try { r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(signRequest(priv, { net, ...body, ts })) }); } catch (_) { throw new Error("Ecrin's co-signer can't be reached right now. Try again in a moment."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || "Ecrin's co-signer couldn't answer right now."); e.code = j.code; throw e; }
    return j;
  }
  // The chain, for the Safe's own coins and transactions (through Ecrin's server first, like the rest of the wallet)
  async function btcGet(path) {
    // a few rounds of every server, a few seconds each: Bitcoin's test network often lets a request hang
    let last; for (let i = 0; i < 3; i++) for (const a of apis) { try { const r = await fetch(a + path, { cache: "no-store", signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`Bitcoin server error (${r.status})`); return r.json(); } catch (e) { last = e; } }
    throw last || new Error("Bitcoin servers are unreachable right now.");
  }
  async function btcPush(raw) {
    let last; for (let i = 0; i < 3; i++) for (const a of apis) { try { const r = await fetch(a + "/tx", { method: "POST", body: raw, signal: AbortSignal.timeout(10_000) }); const t = await r.text(); if (!r.ok) { if (r.status < 500) throw Object.assign(new Error(t || `refused (${r.status})`), { final: true }); throw new Error(t); } emitSent(t.trim()); return t.trim(); } catch (e) { last = e; if (e.final) break; } }
    throw new Error(`Bitcoin refused the transaction: ${String(last?.message || last).slice(0, 160)}`);
  }
  async function btcRate() { try { const f = await btcGet("/v1/fees/recommended"); if (f?.halfHourFee) return Math.min(200, Math.max(1, Number(f.halfHourFee))); } catch (_) {} return 5; }
  async function rpc(method, params = {}) {
    let last;
    for (const a of apis) {
      try { const r = await fetch(a, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, params: [params] }) }); const j = await r.json();
        if (/^(slowDown|tooBusy|noNetwork|noCurrent|noClosed)$/.test(j?.result?.error || "")) throw new Error("busy"); return j.result; } catch (e) { last = e; }
    }
    throw new Error("XRP Ledger servers are unreachable right now.");
  }
  const xrpInfo = (a) => rpc("account_info", { account: a, ledger_index: "validated", signer_lists: true });
  async function xrpSubmit(blob) {
    const r = await rpc("submit", { tx_blob: blob }), code = r?.engine_result || r?.error;
    if (!/^(tesSUCCESS|terQUEUED)$/.test(code || "")) throw new Error(`The XRP Ledger refused it: ${r?.engine_result_message || code}`);
    const id = r.tx_json?.hash; emitSent(id);
    for (let i = 0; i < 40; i++) { await sleep(1500); const t = await rpc("tx", { transaction: id }).catch(() => null); if (t?.validated) { if (t.meta?.TransactionResult !== "tesSUCCESS") throw new Error(`The XRP Ledger didn't apply it: ${t.meta?.TransactionResult}`); return id; } }
    return id;
  }
  async function xrpPayment(from, dest, drops, tag) {
    const [a, cur] = await Promise.all([xrpInfo(from), rpc("ledger_current")]);
    if (!a?.account_data) throw new Error("Your XRP Safe can't be read right now.");
    return { TransactionType: "Payment", Account: from, Destination: dest, Amount: String(drops), Fee: "1000", Flags: 0, Sequence: a.account_data.Sequence, LastLedgerSequence: Number(cur.ledger_current_index) + 40, SigningPubKey: "", ...(tag != null ? { DestinationTag: tag } : {}) };
  }

  /** The XRP Safe's own account key: from this wallet's key, so the same every time. */
  const xrpSafeKey = () => { for (let n = 0; ; n++) { const k = hmac(sha256, key.priv, utf8ToBytes(`Ecrin XRP Safe account v1|${n}`)); if (secp256k1.utils.isValidPrivateKey(k)) return k; } };
  const xrpSafeAddr = () => CX.addressOf(secp256k1.getPublicKey(xrpSafeKey(), true));

  async function find() {
    if (safe) return safe;
    const r = await ask(key.priv, { op: "mine", owner });
    safe = r.safes?.[0] || null; return safe;
  }
  const pubs = () => [owner, safe.ecrin, safe.recovery];
  const S = () => ({ safe: safe.address });
  function shape(v) {
    return { main: { cosafe: fam, address: safe.address, sealed: v.sealed !== false, balance: toU(v.balance), available: toU(v.available), withdrawDelay: v.withdrawDelay, ruleDelay: v.ruleDelay,
      dailyLimit: v.dailyLimit == null ? null : toU(v.dailyLimit), lockedUntil: v.lockedUntil || null, guardian: null, noExit: !!v.noExit, trusted: v.trusted || [], rescue: v.rescue || null,
      withdrawals: (v.withdrawals || []).map((w) => ({ id: w.id, amount: toU(w.amount), dest: w.dest, tag: w.tag ?? null, readyAt: w.readyAt })),
      changes: (v.changes || []).map((c) => ({ id: c.id, readyAt: c.readyAt, change: { kind: c.change.kind, value: c.change.kind === "SetDailyLimit" ? (BigInt(c.change.value) === 0n ? null : toU(c.change.value)) : c.change.addr ?? c.change.value } })) }, usdc: null };
  }
  const info = async () => (await ask(key.priv, { op: "info", ...S() })).safe;

  /** A payment from the Safe, signed by `priv` (this wallet's key, or the recovery key) and then by Ecrin. */
  async function paySafe(priv, op, extra, dest, amountRaw, tag = null) {
    if (fam === "btc") {
      const sc = CB.safeScript(pubs(), real), utxos = await btcGet(`/address/${safe.address}/utxo`);
      const tx = CB.buildSafeTx({ utxos, safe: sc, pays: dest ? [{ address: dest, amount: BigInt(amountRaw) }] : [], changeTo: dest ? safe.address : extra.to, feeRate: await btcRate(), real });
      const r = await ask(priv, { op, ...S(), ...extra, psbt: CB.signSafeTx(tx, priv) });
      return btcPush(CB.finishSafeTx(r.psbt).hex);
    }
    let tx = await xrpPayment(safe.address, dest || extra.to, amountRaw, tag);
    if (!dest) { // everything that can leave: the balance less the reserve the ledger keeps, less the fee
      const [a, s] = await Promise.all([xrpInfo(safe.address), rpc("server_state")]), v = s?.state?.validated_ledger || {};
      const keep = BigInt(v.reserve_base ?? 1_000_000) + BigInt(v.reserve_inc ?? 200_000) * BigInt(a.account_data.OwnerCount || 0) + 1000n;
      const all = BigInt(a.account_data.Balance) - keep; if (all <= 0n) throw new Error("There's nothing to move in this Safe.");
      tx = { ...tx, Amount: all.toString() };
    }
    const r = await ask(priv, { op, ...S(), ...extra, tx });
    return xrpSubmit(CX.combine(tx, [CX.multisign(tx, priv), r]));
  }

  /** Opening an XRP Safe, step by step (each is skipped if already done, so it resumes): fund, signer list, key off. */
  async function sealXrp(onStep = () => {}) {
    const sk = xrpSafeKey(), addr = safe.address, signOwn = async (tx) => { const a = await xrpInfo(addr), cur = await rpc("ledger_current");
      return xrpSubmit(xrpSign({ ...tx, Account: addr, Fee: "100", Flags: 0, Sequence: a.account_data.Sequence, LastLedgerSequence: Number(cur.ledger_current_index) + 40, SigningPubKey: H(secp256k1.getPublicKey(sk, true)).toUpperCase() }, sk).blob); };
    let a = await xrpInfo(addr);
    if (a?.error === "actNotFound") {
      onStep(0);
      const s = await rpc("server_state"), v = s?.state?.validated_ledger || {}, need = Number(v.reserve_base ?? 1_000_000) + Number(v.reserve_inc ?? 200_000) + 50_000;
      await base.send("native", addr, need * 1000);
      for (let i = 0; i < 40 && (a = await xrpInfo(addr))?.error === "actNotFound"; i++) await sleep(1500);
      if (a?.error) throw new Error("Your XRP Safe's account didn't appear yet. Open the Safe again in a minute to finish.");
    }
    const lists = a.signer_lists || a.account_data?.signer_lists || [];
    onStep(1);
    if (!lists.length) await signOwn({ TransactionType: "SignerListSet", SignerQuorum: 2, SignerEntries: CX.signerEntries(pubs()) });
    onStep(2);
    a = await xrpInfo(addr);
    if (!(Number(a.account_data.Flags) & CX.LSF_DISABLE_MASTER)) await signOwn({ TransactionType: "AccountSet", SetFlag: 4 });
    onStep(3);
  }

  return {
    ...base, cosafe: fam,
    async vault() {
      if (!(await find())) return null;
      return shape(await info());
    },
    /** opts.recovery: the recovery key's public key (from the words you wrote down); opts.onStep(i) for the XRP steps. */
    async createVault(kind, opts = {}) {
      if (!opts.recovery) throw new Error("A Bitcoin or XRP Safe needs its recovery key first.");
      const r = await ask(key.priv, { op: "open", owner, recovery: opts.recovery, preset: kind === "gentle" ? "Gentle" : "Strong", ...(fam === "xrp" ? { account: xrpSafeAddr() } : {}) });
      safe = { address: r.address, ecrin: r.ecrin, recovery: opts.recovery };
      if (fam === "xrp") await sealXrp(opts.onStep);
      return safe.address;
    },
    /** An XRP Safe whose opening was interrupted: finish it. */
    finishSetup: (onStep) => (fam === "xrp" && safe ? sealXrp(onStep) : null),
    protect: async (asset, amount) => { await find(); if (!safe) throw new Error("Open your Safe first."); return base.send("native", safe.address, amount); },
    request: async (asset, dest, amount) => { await find(); const r = await ask(key.priv, { op: "request", ...S(), dest: String(dest), amount: fromU(amount) }); return `request-${r.id}`; },
    cancel: async (asset, id) => { await find(); await ask(key.priv, { op: "cancel", ...S(), id: Number(id) }); return `cancel-${id}`; },
    async execute(asset, id) {
      await find(); const w = (await info()).withdrawals.find((x) => x.id === Number(id)); if (!w) throw new Error("That withdrawal isn't waiting any more.");
      return paySafe(key.priv, "execute", { id: w.id }, w.dest, w.amount, w.tag ?? null);
    },
    chainTime: async () => Math.floor(Date.now() / 1000),
    async propose(c) {
      await find();
      const v = c.kind === "SetDailyLimit" ? (c.value == null ? "0" : fromU(c.value)) : c.value;
      const change = c.kind === "AddTrusted" || c.kind === "RemoveTrusted" ? { kind: c.kind, addr: String(c.value) } : { kind: c.kind, value: v };
      const r = await ask(key.priv, { op: "propose", ...S(), change }); return `change-${r.id}`;
    },
    cancelChange: async (id) => { await find(); await ask(key.priv, { op: "cancelChange", ...S(), id: Number(id) }); return `cancel-${id}`; },
    /** Stops a move your recovery key started (it waits 7 days). */
    stopRescue: async () => { await find(); await ask(key.priv, { op: "stopRescue", ...S() }); return "stop-rescue"; },
    applyChange: async (id) => { await find(); await ask(key.priv, { op: "applyChange", ...S(), id: Number(id) }); return `apply-${id}`; },
    // The recovery key's three jobs (the words are used here, on this device, and forgotten)
    recovery: {
      async check(words) { await find(); return !!safe && recoveryPub(words) === safe.recovery; },
      async release(words, id) {
        await find(); const rk = recoveryKey(words); if (H(secp256k1.getPublicKey(rk, true)) !== safe.recovery) throw new Error("Those words aren't this Safe's recovery key.");
        const w = (await info()).withdrawals.find((x) => x.id === Number(id)); if (!w) throw new Error("That withdrawal isn't waiting any more.");
        return paySafe(rk, "release", { id: w.id }, w.dest, w.amount, w.tag ?? null);
      },
      /**
       * Moves everything from the other Safes this recovery key guards on this network into this wallet's Safe: the
       * first time it starts each one's 7-day wait, after that it moves the coins. Returns { done: [ids], waiting: [times] }.
       */
      async rescueInto(words) {
        await find(); if (!safe) throw new Error("Open a Safe here first, with the same recovery words.");
        const rk = recoveryKey(words), rp = H(secp256k1.getPublicKey(rk, true)); if (rp !== safe.recovery) throw new Error("Open this Safe with the same recovery words as the old one.");
        const list = (await ask(rk, { op: "byRecovery", recovery: rp })).safes.filter((x) => x.address !== safe.address), done = [], waiting = [], mine = safe;
        for (const o of list) {
          safe = { address: o.address, ecrin: o.ecrin, recovery: rp };
          const ownerOld = o.owner, sc = fam === "btc" ? CB.safeScript([ownerOld, o.ecrin, rp], real) : null;
          try {
            const v = (await ask(rk, { op: "info", safe: o.address })).safe; if (!(BigInt(v.balance) > 0n)) continue;
            const mv = v.rescue || (await ask(rk, { op: "rescue", safe: o.address, to: mine.address })).rescue, now = Math.floor(Date.now() / 1000);
            if (mv.to !== mine.address) throw new Error("Your old Safe is already moving somewhere else. Stop that move first.");
            if (mv.readyAt > now) { waiting.push(mv.readyAt); continue; }
            if (fam === "btc") {
              const utxos = await btcGet(`/address/${o.address}/utxo`); if (!utxos.length) continue;
              const tx = CB.buildSafeTx({ utxos, safe: sc, pays: [], changeTo: mine.address, feeRate: await btcRate(), real });
              const r = await ask(rk, { op: "rescue", safe: o.address, to: mine.address, psbt: CB.signSafeTx(tx, rk) });
              done.push(await btcPush(CB.finishSafeTx(r.psbt).hex));
            } else done.push(await paySafe(rk, "rescue", { to: mine.address }, null, 0));
          } catch (e) { if (!/nothing to move|too little/i.test(e.message)) throw e; } finally { safe = mine; }
        }
        return { done, waiting };
      },
    },
  };
}

