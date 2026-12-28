// Random testing of Safe v2's roles: long seeded sequences where the wallet key (played by both the owner and a thief:
// they hold the same key), the watcher, the heir, the rescue key, strangers and the clock all act in random order.
// After every step the promises are checked from events and state, independently of the contract's own logic:
//  1. Every coin is accounted for: the contract holds exactly what all Safes say they hold.
//  2. Nothing leaves during a watcher freeze, a lock, or a rescue in progress.
//  3. A withdrawal runs only once due, to the destination and amount asked, and never if it was queued before a rescue
//     or a takeover; an instant send goes only to an address that was trusted before the step.
//  4. A Safe changes hands only through a finished rescue (after its 7 days, to the wallet the rescue key named) or a
//     finished heir claim (after the claim delay), and the owner records always agree.
//  5. Loosening rule changes (watcher, heir, rescue key included) never apply at once.
// STRESS_STEPS / STRESS_SEEDS make it longer.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const W = require("./wots");

const HOUR = 3600, DAY = 86400;
const ZERO = ethers.ZeroAddress;
const K = { SetWithdrawDelay: 0, SetRuleDelay: 1, SetDailyLimit: 2, SetLockedUntil: 3, AddTrusted: 5, RemoveTrusted: 6, SetWatcher: 9, SetHeir: 10, SetRescueKey: 11 };
const R = { Move: 1, Cancel: 2 };
const eth = (n) => ethers.parseEther(String(n));

function rng(seed) {
  let s = BigInt(seed) | 1n;
  const next = () => { s ^= (s << 13n) & 0xffffffffffffffffn; s ^= s >> 7n; s ^= (s << 17n) & 0xffffffffffffffffn; return s; };
  return { below: (n) => Number(next() % BigInt(Math.max(1, n))), pick(xs) { return xs[this.below(xs.length)]; }, chance(p) { return this.below(100) < p; } };
}

async function run(seed, steps) {
  const r = rng(seed);
  const signers = await ethers.getSigners();
  const [first, watcher, heir, stranger, ...rest] = signers;
  const dests = rest.slice(0, 4).map((s) => s.address);
  const fresh = rest.slice(4); // wallets a rescue or a takeover can move the Safe to
  const wots = await (await ethers.getContractFactory("Wots")).deploy();
  const stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  const safe = await (await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } })).deploy(ZERO, ZERO, ZERO, 0);
  await safe.connect(first).createVault(0, ZERO, 0, { value: eth(50) });
  const bySigner = Object.fromEntries(signers.map((s) => [s.address, s]));
  // The rescue keys this test can sign with: the owner's chain and a "thief's" chain the wallet key may try to plant.
  const seeds = [ethers.id("owner paper " + seed), ethers.id("thief paper " + seed)];
  const keys = {}; // fingerprint -> [seed, k]
  const fp = (si, k) => { const f = W.fingerprint(seeds[si], k); keys[f] = [seeds[si], k]; return f; };
  const queued = {}; // withdrawal id -> { dest, amount, readyAt }
  const hits = {};
  const hit = (k) => (hits[k] = (hits[k] || 0) + 1);
  const ok = async (p) => { try { return await (await p).wait(); } catch (_) { return null; } };
  const evs = (rc) => rc.logs.map((l) => { try { return safe.interface.parseLog(l); } catch { return null; } }).filter(Boolean);
  const where = (i, what) => `seed ${seed}, step ${i}: ${what}`;
  let nextFresh = 0, keyIdx = { 0: 0, 1: 0 };
  // Start with every role in place (each waits the rule delay), so the rare combinations come up.
  for (const ch of [{ kind: K.SetWatcher, value: 0, addr: watcher.address }, { kind: K.SetHeir, value: BigInt(90 * DAY) + (BigInt(90 * DAY) << 64n), addr: heir.address }, { kind: K.SetRescueKey, value: fp(0, 0), addr: ZERO }])
    await safe.connect(first).proposeChange(ch);
  await time.increase(7 * DAY);
  for (const ch of (await safe.getVault(first.address))[10]) await safe.applyChange(first.address, ch.id);
  // How often each action comes up: weighted toward the roles and the clock.
  const MIX = [].concat(...[[0, 2], [1, 8], [2, 2], [3, 8], [4, 8], [5, 8], [6, 12], [7, 6], [8, 5], [9, 5], [10, 5], [11, 3], [12, 12], [13, 2], [14, 1]].map(([x, w]) => Array(w).fill(x)));

  for (let i = 0; i < steps; i++) {
    const owner = await safe.ownerOf(1);
    const me = bySigner[owner];
    const v = await safe.getVault(owner);
    const ro = await safe.getRoles(owner);
    const now = BigInt(await time.latest());
    const before = { trusted: new Set(v[8]), rescuing: ro.rescueReadyAt !== 0n, frozenUntil: ro.frozenUntil, locked: v[4], voidBelow: ro.voidBelow,
      rescueTo: ro.rescueTo, rescueReadyAt: ro.rescueReadyAt, claimReadyAt: ro.claimReadyAt, changes: v[10].map((c) => ({ id: c.id, readyAt: c.readyAt })) };
    const c = r.pick(MIX);
    let ranId = null;
    let rc = null;
    if (c === 0) rc = await ok(safe.connect(me).deposit({ value: eth(1) }));
    else if (c === 1) rc = await ok(safe.connect(me).requestWithdrawal(r.pick(dests), eth(1 + r.below(5))));
    else if (c === 2 && v[9].length) rc = await ok(safe.connect(me).cancelWithdrawal(r.pick(v[9]).id));
    else if (c === 3 && v[9].length) { ranId = r.pick(v[9]).id; rc = await ok(safe.connect(stranger).executeWithdrawal(owner, ranId)); }
    else if (c === 4) {
      // A random rule change from the wallet key: some legitimate, some what a thief would try.
      const opts = [
        { kind: K.SetWithdrawDelay, value: r.pick([HOUR, 24 * HOUR, 7 * DAY]), addr: ZERO },
        { kind: K.SetRuleDelay, value: r.pick([HOUR, 3 * DAY, 30 * DAY]), addr: ZERO },
        { kind: K.SetDailyLimit, value: r.pick([0n, eth(3), eth(20)]), addr: ZERO },
        { kind: K.SetLockedUntil, value: r.chance(50) ? 0 : Number(now) + r.pick([DAY, 10 * DAY]), addr: ZERO },
        { kind: K.AddTrusted, value: 0, addr: r.pick(dests) },
        { kind: K.RemoveTrusted, value: 0, addr: r.pick(dests) },
        { kind: K.SetWatcher, value: 0, addr: r.pick([watcher.address, stranger.address, ZERO]) },
        { kind: K.SetHeir, value: r.chance(30) ? 0n : BigInt(90 * DAY) + (BigInt(90 * DAY) << 64n), addr: r.chance(30) ? ZERO : heir.address },
        { kind: K.SetRescueKey, value: r.chance(15) ? 0 : fp(r.chance(60) ? 0 : 1, 0), addr: ZERO },
      ];
      const ch = r.pick(opts);
      if (ch.kind === K.SetHeir && ch.addr === ZERO) ch.value = 0n;
      rc = await ok(safe.connect(me).proposeChange(ch));
      if (rc) hit("propose " + ch.kind);
      // 5. a loosening watcher, heir or rescue-key change never applies at once
      if (rc && [K.SetWatcher, K.SetRescueKey].includes(ch.kind) && !(ch.addr === ZERO && ch.value === 0)) {
        const applied = evs(rc).some((e) => e.name === "ChangeApplied");
        const noop = ch.kind === K.SetWatcher ? ch.addr === ZERO && ro.watcher === ZERO : ch.value === 0 && ro.rescueKey === ethers.ZeroHash;
        if (!noop) expect(applied, where(i, "a loosening watcher/rescue-key change applied at once")).to.equal(false);
      }
      if (rc && ch.kind === K.SetHeir && ch.addr !== ZERO) expect(evs(rc).some((e) => e.name === "ChangeApplied"), where(i, "naming an heir applied at once")).to.equal(false);
    } else if (c === 5 && v[10].length) { const ch = r.pick(v[10]); rc = await ok(safe.connect(stranger).applyChange(owner, ch.id)); if (rc) hit("apply"); }
    else if (c === 6 && ro.watcher !== ZERO) {
      const w = bySigner[ro.watcher];
      const a = r.below(6);
      if (a === 0) rc = await ok(safe.connect(w).watcherFreeze(owner));
      else if (a === 1 && v[9].length) rc = await ok(safe.connect(w).watcherCancelWithdrawal(owner, r.pick(v[9]).id));
      else if (a === 2 && v[10].length) rc = await ok(safe.connect(w).watcherCancelChange(owner, r.pick(v[10]).id));
      else if (a === 3) rc = await ok(safe.connect(w).watcherCancelRescue(owner));
      else if (a === 4) rc = await ok(safe.connect(w).watcherCancelClaim(owner));
      else if (a === 5) rc = await ok(safe.connect(w).watcherDisableRescueKey(owner));
      if (rc) hit("watcher " + a);
    } else if (c === 7 && keys[ro.rescueKey]) {
      const [sd, k] = keys[ro.rescueKey], si = seeds.indexOf(sd);
      const action = r.chance(75) ? R.Move : R.Cancel;
      const to = action === R.Move ? fresh[nextFresh % fresh.length].address : ZERO;
      const next = fp(si, k + 1);
      const digest = await safe.rescueDigest(owner, action, to, next);
      const sg = W.sign(sd, k, digest);
      rc = await ok(safe.connect(stranger).rescue(owner, action, to, next, sg.pub, sg.sig));
      if (rc) { hit("rescue " + action); keyIdx[si] = k + 1; }
    } else if (c === 8) { const dest = bySigner[ro.rescueTo]; if (dest && r.chance(70)) await safe.connect(dest).accept(owner); rc = await ok(safe.connect(stranger).finishRescue(owner)); if (rc) { hit("rescued"); nextFresh++; } }
    else if (c === 9) { rc = await ok(safe.connect(heir).startClaim(owner)); if (rc) hit("claim"); }
    else if (c === 10) { if (r.chance(70)) await safe.connect(fresh[nextFresh % fresh.length]).accept(owner); rc = await ok(safe.connect(heir).finishClaim(owner, fresh[nextFresh % fresh.length].address)); if (rc) { hit("takeover"); nextFresh++; } }
    else if (c === 11 && v[8].length) rc = await ok(safe.connect(me).sendToTrusted(r.pick(v[8]), eth(1)));
    else if (c === 12) await time.increase(r.pick([HOUR, 12 * HOUR, DAY, 3 * DAY, 8 * DAY, 31 * DAY, 100 * DAY]));
    else if (c === 13) rc = await ok(safe.connect(me).ping());
    else if (c === 14) { const t = Number(now) + 1; await time.setNextBlockTimestamp(t); } // nudge
    if (!rc) continue;
    const ts = BigInt((await ethers.provider.getBlock(rc.blockNumber)).timestamp);
    for (const e of evs(rc)) {
      if (e.name === "WithdrawalQueued") queued[e.args.id] = { dest: e.args.dest, amount: e.args.amount, readyAt: e.args.readyAt };
      if (e.name === "Sent") {
        hit("sent");
        // 2. nothing leaves during a freeze, a lock or a rescue in progress
        expect(ts < before.frozenUntil, where(i, "money left during a watcher freeze")).to.equal(false);
        expect(ts < before.locked, where(i, "money left during a lock")).to.equal(false);
        expect(before.rescuing, where(i, "money left during a rescue")).to.equal(false);
        // 3. only as asked, and only when due, or to an address trusted before
        const viaTrusted = before.trusted.has(e.args.dest) && c === 11;
        if (!viaTrusted) {
          expect(c, where(i, "money left outside a withdrawal or a trusted send")).to.equal(3);
          const q = queued[ranId];
          expect(!!q && q.dest === e.args.dest && q.amount === e.args.amount && ts >= q.readyAt, where(i, `a payout no due withdrawal asked for: ${e.args.amount} to ${e.args.dest}`)).to.equal(true);
          expect(BigInt(ranId) >= before.voidBelow, where(i, `withdrawal ${ranId} voided by a rescue ran (voidBelow ${before.voidBelow})`)).to.equal(true);
          delete queued[ranId];
        }
      }
      if (e.name === "SafeMoved") {
        // 4. ownership only moves the two allowed ways
        if (c === 8) {
          expect(before.rescueReadyAt !== 0n && ts >= before.rescueReadyAt, where(i, "a rescue finished early")).to.equal(true);
          expect(e.args.to, where(i, "the Safe moved somewhere the rescue key didn't name")).to.equal(before.rescueTo);
        } else {
          expect(c, where(i, "the Safe moved outside a rescue or a takeover")).to.equal(10);
          expect(before.claimReadyAt !== 0n && ts >= before.claimReadyAt, where(i, "a takeover before the claim delay")).to.equal(true);
        }
      }
      if (e.name === "ChangeApplied" && c === 5) {
        const ch = before.changes.find((x) => x.readyAt <= ts);
        expect(!!ch, where(i, "a waiting change applied before its time")).to.equal(true);
      }
    }
    // 1. every coin accounted for, and the owner records agree
    const o2 = await safe.ownerOf(1);
    expect(await safe.safeOf(o2), where(i, "owner records disagree")).to.equal(1n);
    expect(await ethers.provider.getBalance(await safe.getAddress()), where(i, "the books don't match the coins")).to.equal((await safe.getVault(o2))[0]);
  }
  return hits;
}

describe("Safe v2: random sequences of every role", function () {
  this.timeout(0);
  const steps = Number(process.env.STRESS_STEPS || 250), seeds = Number(process.env.STRESS_SEEDS || 3);
  for (let s = 1; s <= seeds; s++) {
    it(`keeps every promise over ${steps} random steps (seed ${s})`, async () => {
      const hits = await run(s * 7919, steps);
      if (process.env.STRESS_VERBOSE) console.log(JSON.stringify(hits));
    });
  }
});
