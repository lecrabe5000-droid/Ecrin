// Safe v2 commitments (9c): one-way switches for people protecting themselves from their own urges. Each switch can be
// added (after a wait, for the three that could hold the money for good) and never removed; what it promises holds when a change is asked for and again when it applies.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const W = require("./wots");

const eth = (n) => ethers.parseEther(String(n));
const HOUR = 3600, DAY = 86400, SIX_MONTHS = 182 * DAY, NINETY = 90 * DAY;
const ZERO = ethers.ZeroAddress;
const [Gentle, Strong] = [0, 1];
const K = { SetWithdrawDelay: 0, SetRuleDelay: 1, SetDailyLimit: 2, SetLockedUntil: 3, SetGuardian: 4, AddTrusted: 5, RemoveTrusted: 6, SetTrustedWaits: 7, SetNoExit: 8, SetWatcher: 9, SetHeir: 10, SetRescueKey: 11, SetCommit: 12 };
const C = { TrustedWaits: 1, NoShorterDelay: 2, NoHigherLimit: 4, GuardianLoosens: 8, BettingWarning: 16 };
const R = { Move: 1 };
const SEED = ethers.keccak256(ethers.toUtf8Bytes("commit test seed"));
const change = (kind, value = 0, addr = ZERO) => ({ kind, value, addr });
const later = (s) => time.increase(s);

async function setup(preset = Gentle) {
  const [owner, guardian, guardian2, thief, heir, heirNew, newWallet, watcher, anyone] = await ethers.getSigners();
  const wots = await (await ethers.getContractFactory("Wots")).deploy();
  const stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } });
  const safe = await F.deploy(ZERO, ZERO, ZERO, 0);
  const usdc = await (await ethers.getContractFactory("TestToken")).deploy("USDC", 0);
  await usdc.mint(owner.address, 1_000_000n);
  await usdc.connect(owner).approve(await safe.getAddress(), 1_000_000n);
  await safe.connect(owner).createVault(preset, preset === Gentle ? ZERO : guardian.address, 0, { value: eth(10) });
  await safe.connect(owner).depositToken(await usdc.getAddress(), 500_000n);
  for (const w of [newWallet, heirNew]) await safe.connect(w).accept(owner.address);
  return { safe, usdc, token: await usdc.getAddress(), owner, guardian, guardian2, thief, heir, heirNew, newWallet, watcher, anyone };
}
const last = async (c, who = c.owner) => { const v = await c.safe.getVault(who.address); return v[10][v[10].length - 1].id; };
const ruleDelay = async (c) => Number((await c.safe.getVault(c.owner.address))[2]);
/** Turns commitments on: the ones that could hold the money for good wait the rule delay first. */
async function commit(c, bits) {
  await c.safe.connect(c.owner).proposeChange(change(K.SetCommit, bits));
  if ((Number(await c.safe.commitsOf(c.owner.address)) & bits) === bits) return;
  const id = await last(c); await later(await ruleDelay(c)); await c.safe.applyChange(c.owner.address, id);
}
async function queueAndWait(c, ch) { await c.safe.connect(c.owner).proposeChange(ch); const id = await last(c); await later(await ruleDelay(c)); return id; }

describe("Safe v2: commitments", () => {
  it("can only grow, and can never be removed; the ones that could hold the money wait first", async () => {
    const c = await setup(Strong);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetCommit, C.TrustedWaits | C.BettingWarning))).to.emit(c.safe, "ChangeApplied");
    for (const b of [C.NoShorterDelay, C.NoHigherLimit, C.GuardianLoosens]) {
      await expect(c.safe.connect(c.owner).proposeChange(change(K.SetCommit, 17 | b))).to.emit(c.safe, "ChangeQueued");
      await expect(c.safe.applyChange(c.owner.address, await last(c))).to.be.revertedWithCustomError(c.safe, "TooEarly");
      await c.safe.connect(c.owner).cancelChange(await last(c)); // changed your mind, or it wasn't you
    }
    expect(await c.safe.commitsOf(c.owner.address)).to.equal(17);
  });

  it("two waiting commitments add up, whichever applies first, and one that needs a guardian isn't blocked by them", async () => {
    const c = await setup(Strong);
    await c.safe.connect(c.owner).proposeChange(change(K.SetCommit, C.GuardianLoosens)); const a = await last(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetCommit, C.NoHigherLimit)); const b = await last(c);
    await later(7 * DAY); await c.safe.applyChange(c.owner.address, a); await c.safe.applyChange(c.owner.address, b);
    expect(await c.safe.commitsOf(c.owner.address)).to.equal(C.GuardianLoosens | C.NoHigherLimit);
  });

  it("once on, are never removed", async () => {
    const c = await setup();
    await commit(c, C.NoShorterDelay);
    expect(await c.safe.commitsOf(c.owner.address)).to.equal(C.NoShorterDelay);
    await commit(c, C.NoShorterDelay | C.NoHigherLimit);
    expect(await c.safe.commitsOf(c.owner.address)).to.equal(C.NoShorterDelay | C.NoHigherLimit);
    for (const v of [0, C.NoHigherLimit, C.NoShorterDelay, 32, 255])
      await expect(c.safe.connect(c.owner).proposeChange(change(K.SetCommit, v))).to.be.revertedWithCustomError(c.safe, "Committed");
    expect((await c.safe.getVault(c.owner.address))[10].length).to.equal(0); // nothing queued: a removal is refused, not delayed
  });

  it("trusted sends always wait: turning it off is refused, even after the rule delay", async () => {
    const c = await setup();
    await commit(c, C.TrustedWaits);
    expect((await c.safe.getStrict(c.owner.address)).trustedWaits).to.equal(true);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetTrustedWaits, 0))).to.be.revertedWithCustomError(c.safe, "Committed");
  });

  it("no shorter delay: both delays can only go up", async () => {
    const c = await setup();
    await commit(c, C.NoShorterDelay);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetWithdrawDelay, HOUR))).to.be.revertedWithCustomError(c.safe, "Committed");
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetRuleDelay, DAY))).to.be.revertedWithCustomError(c.safe, "Committed");
    await c.safe.connect(c.owner).proposeChange(change(K.SetWithdrawDelay, 48 * HOUR)); // longer: applies at once
    expect((await c.safe.getVault(c.owner.address))[1]).to.equal(48 * HOUR);
  });

  it("no higher limit: the Safe's and every token's daily limit can only go down", async () => {
    const c = await setup();
    await c.safe.connect(c.owner).proposeChange(change(K.SetDailyLimit, eth(2)));
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 1000n);
    await commit(c, C.NoHigherLimit);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetDailyLimit, eth(3)))).to.be.revertedWithCustomError(c.safe, "Committed");
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetDailyLimit, 0))).to.be.revertedWithCustomError(c.safe, "Committed"); // 0 = no limit
    await expect(c.safe.connect(c.owner).proposeTokenLimit(c.token, 2000n)).to.be.revertedWithCustomError(c.safe, "Committed");
    // lower can never be undone, so it waits the rule delay, and can be cancelled
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 500n);
    expect((await c.safe.getTokenVault(c.owner.address, c.token))[1]).to.equal(1000n);
    const id = (await c.safe.getTokenVault(c.owner.address, c.token))[5][0].id;
    await later(await ruleDelay(c)); await c.safe.applyTokenChange(c.owner.address, c.token, id);
    expect((await c.safe.getTokenVault(c.owner.address, c.token))[1]).to.equal(500n);
  });

  // Reported Dec 27: a tiny limit, then "never a higher one", held the money for good with one stolen wallet key.
  it("attack: a stolen wallet key can't hold the money for good with a tiny limit and a commitment", async () => {
    const c = await setup(Strong), T = c.safe.connect(c.owner); // the thief signs with the owner's key
    await T.requestWithdrawal(c.owner.address, eth(5)); const w = (await c.safe.getVault(c.owner.address))[9][0].id;
    await T.proposeChange(change(K.SetDailyLimit, 1n));
    await expect(T.proposeChange(change(K.SetCommit, C.TrustedWaits | C.NoShorterDelay | C.NoHigherLimit))).to.emit(c.safe, "ChangeQueued");
    expect(await c.safe.commitsOf(c.owner.address)).to.equal(0);
    await T.cancelChange(await last(c)); // the owner, warned, cancels it, and puts the limit back after the rule delay
    await c.safe.applyChange(c.owner.address, await queueAndWait(c, change(K.SetDailyLimit, 0)));
    await c.safe.executeWithdrawal(c.owner.address, w);
    expect((await c.safe.getVault(c.owner.address))[0]).to.equal(eth(5));
  });
  it("attack: nor when the owner had already committed to never raise it: a lower limit waits", async () => {
    const c = await setup(Strong), T = c.safe.connect(c.owner);
    await T.proposeChange(change(K.SetDailyLimit, eth(2)));
    await commit(c, C.NoHigherLimit);
    await expect(T.proposeChange(change(K.SetDailyLimit, 1n))).to.emit(c.safe, "ChangeQueued");
    await expect(c.safe.applyChange(c.owner.address, await last(c))).to.be.revertedWithCustomError(c.safe, "TooEarly");
    expect((await c.safe.getVault(c.owner.address))[3]).to.equal(eth(2));
    await T.cancelChange(await last(c));
    await expect(T.proposeTokenLimit(c.token, 1n)).to.emit(c.safe, "TokenLimitQueued");
    expect((await c.safe.getTokenVault(c.owner.address, c.token))[1]).to.equal(0n);
    // still allowed on purpose, after the wait
    await c.safe.applyChange(c.owner.address, await queueAndWait(c, change(K.SetDailyLimit, eth(1))));
    expect((await c.safe.getVault(c.owner.address))[3]).to.equal(eth(1));
  });

  it("attack: a loosening queued before the commitment can't slip through after it", async () => {
    const c = await setup();
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 1000n);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWithdrawDelay, HOUR));
    const wid = await last(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetTrustedWaits, 1));
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 9000n);
    const tid = (await c.safe.getTokenVault(c.owner.address, c.token))[5][0].id;
    await commit(c, C.NoShorterDelay | C.NoHigherLimit | C.TrustedWaits);
    await expect(c.safe.applyChange(c.owner.address, wid)).to.be.revertedWithCustomError(c.safe, "Committed");
    await expect(c.safe.applyTokenChange(c.owner.address, c.token, tid)).to.be.revertedWithCustomError(c.safe, "Committed");
    expect((await c.safe.getVault(c.owner.address))[1]).to.equal(24 * HOUR);
  });

  it("the guardian must approve any loosening, on top of the rule delay", async () => {
    const c = await setup(Strong);
    await commit(c, C.GuardianLoosens);
    const id = await queueAndWait(c, change(K.SetWithdrawDelay, 24 * HOUR));
    await expect(c.safe.applyChange(c.owner.address, id)).to.be.revertedWithCustomError(c.safe, "NeedsGuardian");
    await expect(c.safe.connect(c.thief).guardianApproveChange(c.owner.address, id)).to.be.revertedWithCustomError(c.safe, "NotGuardian");
    await c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, id);
    await c.safe.applyChange(c.owner.address, id);
    expect((await c.safe.getVault(c.owner.address))[1]).to.equal(24 * HOUR);
  });

  it("the guardian's approval never skips the delay, and can't be given for a change nobody asked for", async () => {
    const c = await setup(Strong);
    await commit(c, C.GuardianLoosens);
    await c.safe.connect(c.owner).proposeChange(change(K.AddTrusted, 0, c.anyone.address));
    const id = await last(c);
    await c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, id); // approved, not applied
    expect((await c.safe.getVault(c.owner.address))[8].length).to.equal(0);
    await expect(c.safe.applyChange(c.owner.address, id)).to.be.revertedWithCustomError(c.safe, "TooEarly");
    await expect(c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, Number(id) + 5)).to.be.revertedWithCustomError(c.safe, "NotFound");
    await later(7 * DAY);
    await c.safe.applyChange(c.owner.address, id);
    expect((await c.safe.getVault(c.owner.address))[8]).to.deep.equal([c.anyone.address]);
  });

  it("token limits need the guardian too", async () => {
    const c = await setup(Strong);
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 1000n);
    await commit(c, C.GuardianLoosens);
    await c.safe.connect(c.owner).proposeTokenLimit(c.token, 5000n);
    const tid = (await c.safe.getTokenVault(c.owner.address, c.token))[5][0].id;
    await later(7 * DAY);
    await expect(c.safe.applyTokenChange(c.owner.address, c.token, tid)).to.be.revertedWithCustomError(c.safe, "NeedsGuardian");
    await c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, tid);
    await c.safe.applyTokenChange(c.owner.address, c.token, tid);
    expect((await c.safe.getTokenVault(c.owner.address, c.token))[1]).to.equal(5000n);
  });

  it("needs a guardian to turn on; the guardian can be replaced with their approval, never removed", async () => {
    const g = await setup(Gentle);
    await expect(g.safe.connect(g.owner).proposeChange(change(K.SetCommit, C.GuardianLoosens))).to.be.revertedWithCustomError(g.safe, "NoGuardian");
    const c = await setup(Strong);
    await commit(c, C.GuardianLoosens);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetGuardian, 0, ZERO))).to.be.revertedWithCustomError(c.safe, "Committed");
    const id = await queueAndWait(c, change(K.SetGuardian, 0, c.guardian2.address));
    await expect(c.safe.applyChange(c.owner.address, id)).to.be.revertedWithCustomError(c.safe, "NeedsGuardian");
    await c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, id);
    await c.safe.applyChange(c.owner.address, id);
    expect((await c.safe.getVault(c.owner.address))[5]).to.equal(c.guardian2.address);
  });

  // Reported privately on Dec 22, 2026: these three kinds used to skip the guardian, whatever they did.
  const THIEF_SEED = ethers.keccak256(ethers.toUtf8Bytes("thief seed"));
  const HEIR = BigInt(NINETY) + (BigInt(NINETY) << 64n);
  const committed = async (...first) => {
    const c = await setup(Strong);
    for (const mk of first) await c.safe.applyChange(c.owner.address, await queueAndWait(c, mk(c)));
    await commit(c, C.GuardianLoosens);
    return c;
  };
  const watcher = (c) => change(K.SetWatcher, 0, c.watcher.address), heir = (c) => change(K.SetHeir, HEIR, c.heir.address), key = () => change(K.SetRescueKey, W.fingerprint(SEED, 0));

  it("naming a first watcher never needs the guardian", async () => {
    const c = await committed();
    await c.safe.applyChange(c.owner.address, await queueAndWait(c, watcher(c)));
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(c.watcher.address);
  });

  for (const [name, first, next] of [
    ["removing the watcher", [watcher], () => change(K.SetWatcher)],
    ["replacing the watcher", [watcher], (c) => change(K.SetWatcher, 0, c.thief.address)],
    ["removing the heir", [heir], () => change(K.SetHeir)],
    ["replacing the heir", [heir], (c) => change(K.SetHeir, HEIR, c.thief.address)],
    ["naming a first heir", [], heir],
    ["removing the rescue key", [key], () => change(K.SetRescueKey)],
    ["replacing the rescue key", [key], () => change(K.SetRescueKey, W.fingerprint(THIEF_SEED, 0))],
    ["setting a first rescue key", [], key],
  ]) it(`attack: ${name} needs the guardian, on top of the wait`, async () => {
    const c = await committed(...first), before = await c.safe.getRoles(c.owner.address);
    const id = await queueAndWait(c, next(c));
    await expect(c.safe.connect(c.thief).applyChange(c.owner.address, id)).to.be.revertedWithCustomError(c.safe, "NeedsGuardian");
    const same = await c.safe.getRoles(c.owner.address);
    for (const f of ["watcher", "heir", "rescueKey"]) expect(same[f]).to.equal(before[f]);
    await c.safe.connect(c.guardian).guardianApproveChange(c.owner.address, id);
    await c.safe.applyChange(c.owner.address, id);
    const after = await c.safe.getRoles(c.owner.address);
    expect(["watcher", "heir", "rescueKey"].filter((f) => after[f] !== before[f]).length).to.equal(1);
  });

  it("attack: a watcher change queued before the first watcher was named can't replace them after", async () => {
    const c = await committed();
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.thief.address)); const bad = await last(c);
    await c.safe.connect(c.owner).proposeChange(watcher(c)); const good = await last(c); // the newest request replaces the older one
    await later(await ruleDelay(c));
    await expect(c.safe.applyChange(c.owner.address, bad)).to.be.revertedWithCustomError(c.safe, "NotFound");
    await c.safe.applyChange(c.owner.address, good);
    // and once a watcher is named, replacing them needs the guardian
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.thief.address)); const late = await last(c);
    await later(await ruleDelay(c));
    await expect(c.safe.applyChange(c.owner.address, late)).to.be.revertedWithCustomError(c.safe, "NeedsGuardian");
  });

  it("a rescue to a new wallet keeps the commitments; the heir's takeover starts clean", async () => {
    const r = await setup();
    await commit(r, C.NoShorterDelay | C.BettingWarning);
    await r.safe.connect(r.owner).proposeChange(change(K.SetRescueKey, W.fingerprint(SEED, 0)));
    await later(7 * DAY);
    await r.safe.applyChange(r.owner.address, await last(r));
    const next = W.fingerprint(SEED, 1), digest = await r.safe.rescueDigest(r.owner.address, R.Move, r.newWallet.address, next);
    const { pub, sig } = W.sign(SEED, 0, digest);
    await r.safe.connect(r.anyone).rescue(r.owner.address, R.Move, r.newWallet.address, next, pub, sig);
    await later(7 * DAY);
    await r.safe.finishRescue(r.owner.address);
    expect(await r.safe.commitsOf(r.newWallet.address)).to.equal(C.NoShorterDelay | C.BettingWarning);

    const h = await setup();
    await commit(h, C.NoShorterDelay);
    await h.safe.connect(h.owner).proposeChange(change(K.SetHeir, BigInt(SIX_MONTHS) + (BigInt(NINETY) << 64n), h.heir.address));
    await later(3 * DAY);
    await h.safe.applyChange(h.owner.address, await last(h));
    await later(SIX_MONTHS);
    await h.safe.connect(h.heir).startClaim(h.owner.address);
    await later(NINETY);
    await h.safe.connect(h.heir).finishClaim(h.owner.address, h.heirNew.address);
    expect(await h.safe.commitsOf(h.heirNew.address)).to.equal(0);
  });
});
