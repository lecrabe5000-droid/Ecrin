// Safe v2: the watcher, the heir and the rescue key. Each rule is tested both ways (what a role can do, and what it is
// refused), and each attack from the design document has its own case. The v1 suites also run against v2:
// VAULT=EcrinSafe npx hardhat test test/EcrinVault.test.js test/Adversarial.test.js test/Stress.test.js test/Tokens.test.js test/Staking.test.js
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const W = require("./wots");

const eth = (n) => ethers.parseEther(String(n));
const HOUR = 3600, DAY = 86400;
const ZERO = ethers.ZeroAddress;
const [Gentle, Strong] = [0, 1];
const K = { SetWithdrawDelay: 0, SetRuleDelay: 1, SetDailyLimit: 2, SetLockedUntil: 3, SetGuardian: 4, AddTrusted: 5, RemoveTrusted: 6, SetTrustedWaits: 7, SetNoExit: 8, SetWatcher: 9, SetHeir: 10, SetRescueKey: 11 };
const R = { None: 0, Move: 1, Cancel: 2 };
const heirValue = (inactivity, claimDelay) => BigInt(inactivity) + (BigInt(claimDelay) << 64n);
const SEED = ethers.keccak256(ethers.toUtf8Bytes("test rescue seed"));
const OTHER_SEED = ethers.keccak256(ethers.toUtf8Bytes("someone else's seed"));

async function setup() {
  const [owner, watcher, heir, thief, guardian, newWallet, dest, anyone, heirNew] = await ethers.getSigners();
  const wots = await (await ethers.getContractFactory("Wots")).deploy();
  const stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } });
  const safe = await F.deploy(ZERO, ZERO, ZERO, 0);
  const usdc = await (await ethers.getContractFactory("TestToken")).deploy("USDC", 0);
  await usdc.mint(owner.address, 1_000_000n);
  await usdc.connect(owner).approve(await safe.getAddress(), 1_000_000n);
  await safe.connect(owner).createVault(Gentle, ZERO, 0, { value: eth(10) });
  await safe.connect(owner).depositToken(await usdc.getAddress(), 500_000n);
  for (const w of [newWallet, heirNew]) await safe.connect(w).accept(owner.address); // see SafeReview.test.js for refusing
  return { safe, wots, usdc, owner, watcher, heir, thief, guardian, newWallet, dest, anyone, heirNew };
}

const change = (kind, value = 0, addr = ZERO) => ({ kind, value, addr });
const later = async (s) => time.increase(s);

/** Sets a rescue key (key 0 of SEED): proposed, then applied after a week (rescue keys always wait at least 7 days). */
async function withRescueKey(c, seed = SEED) {
  await c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, W.fingerprint(seed, 0)));
  await later(7 * DAY);
  const [, , , , , , , , , , changes] = await c.safe.getVault(c.owner.address);
  await c.safe.applyChange(c.owner.address, changes[changes.length - 1].id);
}

/** Names a watcher: proposed, then applied after the rule delay (every watcher change waits). */
async function withWatcher(c, addr, who = c.owner) {
  await c.safe.connect(who).proposeChange(change(K.SetWatcher, 0, addr));
  await later(7 * DAY);
  const [, , , , , , , , , , changes] = await c.safe.getVault(who.address);
  await c.safe.applyChange(who.address, changes[changes.length - 1].id);
}

/** Signs and sends a rescue action with key `k` of `seed`, naming key k+1 as the next. */
async function useRescue(c, ownerAddr, action, to, k, seed = SEED, from = c.anyone) {
  const next = W.fingerprint(seed, k + 1);
  const digest = await c.safe.rescueDigest(ownerAddr, action, to, next);
  const { pub, sig } = W.sign(seed, k, digest);
  return c.safe.connect(from).rescue(ownerAddr, action, to, next, pub, sig);
}

describe("Safe v2: rescue key signatures (Winternitz)", () => {
  it("the contract and the app compute the same fingerprint", async () => {
    const { wots } = await setup();
    for (const msg of ["a", "b", "ecrin"]) {
      const digest = ethers.keccak256(ethers.toUtf8Bytes(msg));
      const { pub, sig } = W.sign(SEED, 3, digest);
      expect(await wots.fingerprint(digest, pub, sig)).to.equal(W.fingerprint(SEED, 3));
      expect(W.recover(digest, pub, sig)).to.equal(W.fingerprint(SEED, 3));
    }
  });

  it("a signature of one message proves nothing for another", async () => {
    const { wots } = await setup();
    const a = ethers.keccak256(ethers.toUtf8Bytes("move to A")), b = ethers.keccak256(ethers.toUtf8Bytes("move to B"));
    const s = W.sign(SEED, 0, a);
    expect(await wots.fingerprint(b, s.pub, s.sig)).to.not.equal(W.fingerprint(SEED, 0));
    // nor does the same signature under another key's public seed
    expect(await wots.fingerprint(a, W.pubSeed(SEED, 1), s.sig)).to.not.equal(W.fingerprint(SEED, 0));
  });

  it("the checksum stops raising a digit: pushing any chain forward breaks the signature", async () => {
    const { wots } = await setup();
    const digest = ethers.keccak256(ethers.toUtf8Bytes("checksum"));
    const { pub, sig } = W.sign(SEED, 0, digest), d = W.digits(digest);
    const i = d.findIndex((v) => v < 15);
    const forged = [...sig];
    forged[i] = W.step(pub, sig[i], i, d[i]); // what an attacker can compute from the public signature
    expect(await wots.fingerprint(digest, pub, forged)).to.not.equal(W.fingerprint(SEED, 0));
  });
});

describe("Safe v2: watcher", () => {
  it("every watcher change waits the rule delay, the first one included", async () => {
    const c = await setup();
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.watcher.address));
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(ZERO);
    await later(3 * DAY);
    const [, , , , , , , , , , ch0] = await c.safe.getVault(c.owner.address);
    await c.safe.applyChange(c.owner.address, ch0[0].id);
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(c.watcher.address);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.thief.address));
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(c.watcher.address); // queued, not applied
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, ZERO));
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(c.watcher.address);
  });

  it("refuses the owner as watcher, and anyone who isn't the watcher", async () => {
    const c = await setup();
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.owner.address))).to.be.revertedWithCustomError(c.safe, "InvalidValue");
    await withWatcher(c, c.watcher.address);
    await expect(c.safe.connect(c.thief).watcherFreeze(c.owner.address)).to.be.revertedWithCustomError(c.safe, "NotWatcher");
    await expect(c.safe.connect(c.owner).watcherFreeze(c.owner.address)).to.be.revertedWithCustomError(c.safe, "NotWatcher");
  });

  it("cancels waiting withdrawals and rule changes, ETH and tokens", async () => {
    const c = await setup();
    const usdc = await c.usdc.getAddress();
    await withWatcher(c, c.watcher.address);
    await c.safe.connect(c.owner).requestWithdrawal(c.dest.address, eth(1));
    await c.safe.connect(c.owner).requestTokenWithdrawal(usdc, c.dest.address, 100n);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWithdrawDelay, HOUR));
    await c.safe.connect(c.owner).proposeTokenLimit(usdc, 1000n); // stricter: applies at once
    await c.safe.connect(c.owner).proposeTokenLimit(usdc, 0n); // looser: waits
    const [, , , , , , , , , w, ch] = await c.safe.getVault(c.owner.address);
    const [, , , , tw, tc] = await c.safe.getTokenVault(c.owner.address, usdc);
    await c.safe.connect(c.watcher).watcherCancelWithdrawal(c.owner.address, w[0].id);
    await c.safe.connect(c.watcher).watcherCancelTokenWithdrawal(c.owner.address, usdc, tw[0].id);
    await c.safe.connect(c.watcher).watcherCancelChange(c.owner.address, ch[0].id);
    await c.safe.connect(c.watcher).watcherCancelTokenChange(c.owner.address, usdc, tc[0].id);
    const after = await c.safe.getVault(c.owner.address), tAfter = await c.safe.getTokenVault(c.owner.address, usdc);
    expect(after[9].length + after[10].length + tAfter[4].length + tAfter[5].length).to.equal(0);
    expect(after[0]).to.equal(eth(10)); // nothing moved
  });

  it("can't cancel a change that removes or replaces the watcher, so a hostile watcher can always be removed", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, ZERO));
    const [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    await expect(c.safe.connect(c.watcher).watcherCancelChange(c.owner.address, ch[0].id)).to.be.revertedWithCustomError(c.safe, "WatcherChange");
    await later(3 * DAY);
    await c.safe.applyChange(c.owner.address, ch[0].id);
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(ZERO);
  });

  it("a freeze stops everything leaving for 72 hours, and only once every 7 days", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await c.safe.connect(c.owner).proposeChange(change(K.AddTrusted, 0, c.dest.address));
    await later(3 * DAY);
    let [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    await c.safe.applyChange(c.owner.address, ch[0].id);
    await c.safe.connect(c.owner).requestWithdrawal(c.dest.address, eth(1));
    await later(DAY);
    await c.safe.connect(c.watcher).watcherFreeze(c.owner.address);
    const [, , , , , , , , , w] = await c.safe.getVault(c.owner.address);
    await expect(c.safe.executeWithdrawal(c.owner.address, w[0].id)).to.be.revertedWithCustomError(c.safe, "Frozen");
    await expect(c.safe.connect(c.owner).sendToTrusted(c.dest.address, eth(1))).to.be.revertedWithCustomError(c.safe, "Frozen");
    await expect(c.safe.connect(c.watcher).watcherFreeze(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooSoon");
    await later(72 * HOUR);
    await c.safe.executeWithdrawal(c.owner.address, w[0].id);
    await expect(c.safe.connect(c.watcher).watcherFreeze(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooSoon");
    await later(4 * DAY);
    await c.safe.connect(c.watcher).watcherFreeze(c.owner.address);
  });

  it("a freeze also stops the guardian's emergency release", async () => {
    const [owner, watcher, guardian, dest] = await ethers.getSigners();
    const c = await setup();
    const safe = c.safe;
    await safe.connect(guardian).createVault(Strong, owner.address, 0, { value: eth(2) });
    await withWatcher(c, watcher.address, guardian);
    await safe.connect(guardian).requestWithdrawal(dest.address, eth(1));
    await safe.connect(watcher).watcherFreeze(guardian.address);
    const [, , , , , , , , , w] = await safe.getVault(guardian.address);
    await expect(safe.connect(owner).guardianRelease(guardian.address, w[0].id)).to.be.revertedWithCustomError(safe, "Frozen");
  });
});

describe("Safe v2: heir", () => {
  const SIX_MONTHS = 182 * DAY, NINETY = 90 * DAY;

  async function withHeir(c) {
    await c.safe.connect(c.owner).proposeChange(change(K.SetHeir, heirValue(SIX_MONTHS, NINETY), c.heir.address));
    await later(3 * DAY);
    const [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    await c.safe.applyChange(c.owner.address, ch[0].id);
  }

  it("naming an heir and removing one both wait the rule delay", async () => {
    const c = await setup();
    await c.safe.connect(c.owner).proposeChange(change(K.SetHeir, heirValue(SIX_MONTHS, NINETY), c.heir.address));
    expect((await c.safe.getRoles(c.owner.address)).heir).to.equal(ZERO);
    await later(3 * DAY);
    const [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    await c.safe.applyChange(c.owner.address, ch[0].id);
    expect((await c.safe.getRoles(c.owner.address)).heir).to.equal(c.heir.address);
    await c.safe.connect(c.owner).proposeChange(change(K.SetHeir, 0, ZERO)); // a thief can't quietly remove the heir
    expect((await c.safe.getRoles(c.owner.address)).heir).to.equal(c.heir.address);
  });

  it("refuses periods outside the limits", async () => {
    const c = await setup();
    for (const [a, b] of [[30 * DAY, NINETY], [SIX_MONTHS, 30 * DAY], [6 * 365 * DAY, NINETY], [SIX_MONTHS, 400 * DAY]])
      await expect(c.safe.connect(c.owner).proposeChange(change(K.SetHeir, heirValue(a, b), c.heir.address))).to.be.revertedWithCustomError(c.safe, "InvalidValue");
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetHeir, heirValue(SIX_MONTHS, NINETY), c.owner.address))).to.be.revertedWithCustomError(c.safe, "InvalidValue");
  });

  it("a claim can't start while the owner is active", async () => {
    const c = await setup();
    await withHeir(c);
    await later(SIX_MONTHS - 10 * DAY);
    await expect(c.safe.connect(c.heir).startClaim(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooEarly");
    await expect(c.safe.connect(c.thief).startClaim(c.owner.address)).to.be.revertedWithCustomError(c.safe, "NotHeir");
  });

  it("any owner action cancels a claim, and the watcher can cancel it too", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await withHeir(c);
    await later(SIX_MONTHS);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await c.safe.connect(c.owner).ping();
    expect((await c.safe.getRoles(c.owner.address)).claimReadyAt).to.equal(0);
    await later(SIX_MONTHS);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await c.safe.connect(c.watcher).watcherCancelClaim(c.owner.address);
    expect((await c.safe.getRoles(c.owner.address)).claimReadyAt).to.equal(0);
  });

  it("attack: a watcher who turned against the heir can cancel a claim only once", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await withHeir(c);
    await later(SIX_MONTHS);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await c.safe.connect(c.watcher).watcherCancelClaim(c.owner.address);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await expect(c.safe.connect(c.watcher).watcherCancelClaim(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooSoon");
    await later(NINETY);
    await c.safe.connect(c.heir).finishClaim(c.owner.address, c.heirNew.address);
    expect(await c.safe.hasVault(c.heirNew.address)).to.equal(true);
  });

  it("after inactivity and the claim delay, the heir takes over a clean Safe with every coin still inside", async () => {
    const c = await setup();
    const usdc = await c.usdc.getAddress();
    await withWatcher(c, c.watcher.address);
    await c.safe.connect(c.owner).proposeChange(change(K.AddTrusted, 0, c.dest.address));
    await withRescueKey(c);
    await withHeir(c);
    let [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    for (const x of ch) await c.safe.applyChange(c.owner.address, x.id); // the trusted address
    await later(SIX_MONTHS);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await later(NINETY - DAY);
    await expect(c.safe.connect(c.heir).finishClaim(c.owner.address, c.heirNew.address)).to.be.revertedWithCustomError(c.safe, "TooEarly");
    await later(DAY);
    await expect(c.safe.connect(c.heir).finishClaim(c.owner.address, c.owner.address)).to.be.revertedWithCustomError(c.safe, "InvalidValue");
    await c.safe.connect(c.heir).finishClaim(c.owner.address, c.heirNew.address);
    expect(await c.safe.hasVault(c.owner.address)).to.equal(false);
    const v = await c.safe.getVault(c.heirNew.address);
    expect(v[0]).to.equal(eth(10));
    expect(v[5]).to.equal(ZERO); // no guardian
    expect(v[8].length).to.equal(0); // no trusted addresses
    expect((await c.safe.getTokenVault(c.heirNew.address, usdc))[0]).to.equal(500_000n);
    const r = await c.safe.getRoles(c.heirNew.address);
    expect([r.watcher, r.heir, r.rescueKey]).to.deep.equal([ZERO, ZERO, ethers.ZeroHash]);
    // The old owner has no way in any more, and the heir still waits the delay like anyone.
    await expect(c.safe.connect(c.owner).requestWithdrawal(c.dest.address, 1n)).to.be.revertedWithCustomError(c.safe, "NotFound");
    await c.safe.connect(c.heirNew).requestWithdrawal(c.dest.address, eth(1));
    const [, , , , , , , , , w] = await c.safe.getVault(c.heirNew.address);
    await expect(c.safe.executeWithdrawal(c.heirNew.address, w[0].id)).to.be.revertedWithCustomError(c.safe, "TooEarly");
  });

  it("the heir can't take over to an address that already has a Safe", async () => {
    const c = await setup();
    await withHeir(c);
    await c.safe.connect(c.heirNew).createVault(Gentle, ZERO, 0);
    await later(SIX_MONTHS);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await later(NINETY);
    await expect(c.safe.connect(c.heir).finishClaim(c.owner.address, c.heirNew.address)).to.be.revertedWithCustomError(c.safe, "InvalidValue");
  });
});

describe("Safe v2: rescue key", () => {
  it("setting, replacing and removing the rescue key all wait a full week, even with a shorter rule delay", async () => {
    const c = await setup();
    await c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, W.fingerprint(SEED, 0)));
    expect((await c.safe.getRoles(c.owner.address)).rescueKey).to.equal(ethers.ZeroHash);
    const [, , , , , , , , , , ch0] = await c.safe.getVault(c.owner.address);
    await later(3 * DAY); // the Gentle rule delay is over, the week isn't
    await expect(c.safe.applyChange(c.owner.address, ch0[0].id)).to.be.revertedWithCustomError(c.safe, "TooEarly");
    await c.safe.connect(c.owner).cancelChange(ch0[0].id);
    await withRescueKey(c, SEED);
    expect((await c.safe.getRoles(c.owner.address)).rescueKey).to.equal(W.fingerprint(SEED, 0));
    await c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, 0));
    expect((await c.safe.getRoles(c.owner.address)).rescueKey).to.equal(W.fingerprint(SEED, 0));
  });

  it("moves the Safe to a new wallet after 7 days, and the wallet key can't stop it or race it", async () => {
    const c = await setup();
    const usdc = await c.usdc.getAddress();
    await withRescueKey(c);
    // The thief (holding the wallet key) has things waiting.
    await c.safe.connect(c.owner).requestWithdrawal(c.thief.address, eth(5));
    await c.safe.connect(c.owner).requestTokenWithdrawal(usdc, c.thief.address, 400_000n);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWithdrawDelay, HOUR));
    const before = await c.safe.getTokenVault(c.owner.address, usdc);
    await expect(useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0)).to.emit(c.safe, "RescueRequested");
    // Everything waiting is void; the wallet can start nothing new.
    let v = await c.safe.getVault(c.owner.address);
    expect(v[9].length + v[10].length).to.equal(0);
    await later(3 * DAY);
    await expect(c.safe.executeTokenWithdrawal(c.owner.address, usdc, before[4][0].id)).to.be.revertedWithCustomError(c.safe, "Voided");
    await expect(c.safe.connect(c.owner).requestWithdrawal(c.thief.address, eth(1))).to.be.revertedWithCustomError(c.safe, "RescuePending");
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, W.fingerprint(OTHER_SEED, 0)))).to.be.revertedWithCustomError(c.safe, "RescuePending");
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.thief.address))).to.be.revertedWithCustomError(c.safe, "RescuePending");
    await expect(c.safe.connect(c.owner).requestTokenWithdrawal(usdc, c.thief.address, 1n)).to.be.revertedWithCustomError(c.safe, "RescuePending");
    await expect(c.safe.finishRescue(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooEarly");
    await later(4 * DAY);
    await c.safe.connect(c.anyone).finishRescue(c.owner.address);
    expect(await c.safe.hasVault(c.owner.address)).to.equal(false);
    v = await c.safe.getVault(c.newWallet.address);
    expect(v[0]).to.equal(eth(10));
    const t = await c.safe.getTokenVault(c.newWallet.address, usdc);
    expect(t[0]).to.equal(500_000n);
    expect(await c.safe.availableToken(c.newWallet.address, usdc)).to.equal(500_000n); // the voided one doesn't count
    await c.safe.sweepVoided(c.newWallet.address, usdc);
    expect((await c.safe.getTokenVault(c.newWallet.address, usdc))[4].length).to.equal(0);
    // The rules came along (Gentle: 24 h), so the new wallet waits like before.
    await c.safe.connect(c.newWallet).requestWithdrawal(c.dest.address, eth(1));
    await expect(c.safe.connect(c.owner).requestWithdrawal(c.thief.address, 1n)).to.be.revertedWithCustomError(c.safe, "NotFound");
  });

  it("a used signature can't be replayed, and a key from someone else is refused", async () => {
    const c = await setup();
    await withRescueKey(c);
    const next = W.fingerprint(SEED, 1);
    const digest = await c.safe.rescueDigest(c.owner.address, R.Move, c.newWallet.address, next);
    const { pub, sig } = W.sign(SEED, 0, digest);
    await c.safe.rescue(c.owner.address, R.Move, c.newWallet.address, next, pub, sig);
    await expect(c.safe.rescue(c.owner.address, R.Move, c.newWallet.address, W.fingerprint(SEED, 5), pub, sig)).to.be.revertedWithCustomError(c.safe, "BadSignature");
    await expect(useRescue(c, c.owner.address, R.Cancel, ZERO, 0, OTHER_SEED)).to.be.revertedWithCustomError(c.safe, "BadSignature");
    // A valid signature for one destination doesn't move the Safe somewhere else.
    const d2 = await c.safe.rescueDigest(c.owner.address, R.Cancel, ZERO, W.fingerprint(SEED, 2));
    const s2 = W.sign(SEED, 1, d2);
    await expect(c.safe.rescue(c.owner.address, R.Move, c.thief.address, W.fingerprint(SEED, 2), s2.pub, s2.sig)).to.be.revertedWithCustomError(c.safe, "BadSignature");
  });

  it("a signature for one Safe doesn't work on another", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.guardian).createVault(Gentle, ZERO, 0, { value: eth(1) });
    await c.safe.connect(c.guardian).proposeChange(change(K.SetRescueKey, W.fingerprint(SEED, 0)));
    await later(7 * DAY);
    const [, , , , , , , , , , ch] = await c.safe.getVault(c.guardian.address);
    await c.safe.applyChange(c.guardian.address, ch[0].id);
    const next = W.fingerprint(SEED, 1);
    const digest = await c.safe.rescueDigest(c.owner.address, R.Move, c.newWallet.address, next);
    const s0 = W.sign(SEED, 0, digest);
    await expect(c.safe.rescue(c.guardian.address, R.Move, c.newWallet.address, next, s0.pub, s0.sig)).to.be.revertedWithCustomError(c.safe, "BadSignature");
  });

  it("a request that can't happen still uses the key up, so it never signs twice", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.newWallet).createVault(Gentle, ZERO, 0);
    await expect(useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0)).to.emit(c.safe, "RescueRefused");
    const r = await c.safe.getRoles(c.owner.address);
    expect(r.rescueKey).to.equal(W.fingerprint(SEED, 1));
    expect(r.rescueReadyAt).to.equal(0);
    await useRescue(c, c.owner.address, R.Move, c.dest.address, 1);
    expect((await c.safe.getRoles(c.owner.address)).rescueTo).to.equal(c.dest.address);
  });

  it("only the rescue key or the watcher can cancel a rescue", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await withRescueKey(c);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await c.safe.connect(c.watcher).watcherCancelRescue(c.owner.address);
    expect((await c.safe.getRoles(c.owner.address)).rescueReadyAt).to.equal(0);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 1);
    await useRescue(c, c.owner.address, R.Cancel, ZERO, 2);
    expect((await c.safe.getRoles(c.owner.address)).rescueReadyAt).to.equal(0);
  });

  it("attack: a thief plants their own rescue key; the owner's rescue voids it", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, W.fingerprint(OTHER_SEED, 0))); // the thief, with the wallet key
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await later(7 * DAY);
    await c.safe.finishRescue(c.owner.address);
    expect((await c.safe.getRoles(c.newWallet.address)).rescueKey).to.equal(W.fingerprint(SEED, 1));
    expect((await c.safe.getVault(c.newWallet.address))[10].length).to.equal(0);
  });

  it("attack: a thief with the wallet key tries to name themselves watcher; the owner's rescue voids it", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetWatcher, 0, c.thief.address)); // waits, with an alert
    expect((await c.safe.getRoles(c.owner.address)).watcher).to.equal(ZERO);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    expect((await c.safe.getVault(c.owner.address))[10].length).to.equal(0);
    await expect(c.safe.connect(c.thief).watcherCancelRescue(c.owner.address)).to.be.revertedWithCustomError(c.safe, "NotWatcher");
    await later(7 * DAY);
    await c.safe.finishRescue(c.owner.address);
    expect((await c.safe.getRoles(c.newWallet.address)).watcher).to.equal(ZERO);
  });

  it("attack: a stolen paper key with a watcher in place: the watcher cancels and switches the key off", async () => {
    const c = await setup();
    await withWatcher(c, c.watcher.address);
    await withRescueKey(c);
    await later(30 * DAY);
    await useRescue(c, c.owner.address, R.Move, c.thief.address, 0); // the paper thief
    await c.safe.connect(c.watcher).watcherDisableRescueKey(c.owner.address);
    const r = await c.safe.getRoles(c.owner.address);
    expect([r.rescueReadyAt, r.rescueKey]).to.deep.equal([0n, ethers.ZeroHash]);
    await expect(useRescue(c, c.owner.address, R.Move, c.thief.address, 1)).to.be.revertedWithCustomError(c.safe, "NoRescue");
  });

  it("a watcher of less than 30 days can cancel a rescue but not switch the rescue key off", async () => {
    const c = await setup();
    await withRescueKey(c);
    await withWatcher(c, c.watcher.address);
    await later(20 * DAY);
    await expect(c.safe.connect(c.watcher).watcherDisableRescueKey(c.owner.address)).to.be.revertedWithCustomError(c.safe, "TooSoon");
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await c.safe.connect(c.watcher).watcherCancelRescue(c.owner.address);
    await later(10 * DAY);
    await c.safe.connect(c.watcher).watcherDisableRescueKey(c.owner.address);
  });

  it("the documented limit: a stolen paper key and no watcher, the thief takes the Safe after 7 days", async () => {
    const c = await setup();
    await withRescueKey(c);
    await useRescue(c, c.owner.address, R.Move, c.thief.address, 0);
    await expect(c.safe.connect(c.owner).proposeChange(change(K.SetRescueKey, 0))).to.be.revertedWithCustomError(c.safe, "RescuePending");
    await later(7 * DAY);
    await c.safe.connect(c.thief).finishRescue(c.owner.address);
    expect(await c.safe.hasVault(c.thief.address)).to.equal(true);
    // Even then, the coins still wait the Safe's withdrawal delay: the alerts give one more chance to act off-chain.
    await c.safe.connect(c.thief).requestWithdrawal(c.thief.address, eth(1));
    const [, , , , , , , , , w] = await c.safe.getVault(c.thief.address);
    await expect(c.safe.executeWithdrawal(c.thief.address, w[0].id)).to.be.revertedWithCustomError(c.safe, "TooEarly");
  });

  it("attack: a thief raising the rule delay to a year doesn't stretch the rescue", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetRuleDelay, 365 * DAY)); // stricter: applies at once
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await later(7 * DAY);
    await c.safe.finishRescue(c.owner.address);
    expect(await c.safe.hasVault(c.newWallet.address)).to.equal(true);
  });

  it("a rescue cancels an heir's claim, and a claim can't start during a rescue", async () => {
    const c = await setup();
    await withRescueKey(c);
    await c.safe.connect(c.owner).proposeChange(change(K.SetHeir, heirValue(90 * DAY, 90 * DAY), c.heir.address));
    await later(3 * DAY);
    const [, , , , , , , , , , ch] = await c.safe.getVault(c.owner.address);
    await c.safe.applyChange(c.owner.address, ch[0].id);
    await later(91 * DAY);
    await c.safe.connect(c.heir).startClaim(c.owner.address);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    expect((await c.safe.getRoles(c.owner.address)).claimReadyAt).to.equal(0);
    await expect(c.safe.connect(c.heir).startClaim(c.owner.address)).to.be.revertedWithCustomError(c.safe, "RescuePending");
  });

  it("refuses naming the key in use as the next one, so a key can never sign twice", async () => {
    const c = await setup();
    await withRescueKey(c);
    const cur = W.fingerprint(SEED, 0);
    const digest = await c.safe.rescueDigest(c.owner.address, R.Cancel, ZERO, cur);
    const { pub, sig } = W.sign(SEED, 0, digest);
    await expect(c.safe.rescue(c.owner.address, R.Cancel, ZERO, cur, pub, sig)).to.be.revertedWithCustomError(c.safe, "InvalidValue");
  });

  it("nothing new during a rescue, stricter rules included; cancelling still works", async () => {
    const c = await setup();
    const usdc = await c.usdc.getAddress();
    await withRescueKey(c);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    const before = await c.safe.getVault(c.owner.address), pending = (tx) => expect(tx).to.be.revertedWithCustomError(c.safe, "RescuePending");
    for (const [k, x] of [[K.SetDailyLimit, 1n], [K.SetDailyLimit, 0], [K.SetLockedUntil, BigInt(await time.latest()) + 3000n * 86400n], [K.SetWithdrawDelay, 300n * 86400n], [K.SetRuleDelay, 300n * 86400n], [K.SetNoExit, 1], [K.SetTrustedWaits, 1], [12, 17]])
      await pending(c.safe.connect(c.owner).proposeChange(change(k, x)));
    await pending(c.safe.connect(c.owner).proposeTokenLimit(usdc, 10n));
    await pending(c.safe.connect(c.owner).proposeTokenLimit(usdc, 0n));
    await later(7 * DAY);
    await c.safe.finishRescue(c.owner.address);
    const after = await c.safe.getVault(c.newWallet.address);
    for (const i of [0, 1, 2, 3, 4, 5]) expect(after[i]).to.equal(before[i]); // the Safe arrives as it was
    await c.safe.connect(c.newWallet).proposeChange(change(K.SetDailyLimit, eth(1))); // and its new wallet sets the rules again
  });

  it("voided token withdrawals don't block the new wallet's own requests", async () => {
    const c = await setup();
    const usdc = await c.usdc.getAddress();
    await withRescueKey(c);
    for (let i = 0; i < 4; i++) await c.safe.connect(c.owner).requestTokenWithdrawal(usdc, c.thief.address, 1000n);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await later(7 * DAY);
    await c.safe.finishRescue(c.owner.address);
    await c.safe.connect(c.newWallet).requestTokenWithdrawal(usdc, c.dest.address, 1000n);
    expect((await c.safe.getTokenVault(c.newWallet.address, usdc))[4].length).to.equal(1);
  });

  it("if the new wallet opened its own Safe meanwhile, finishing ends the rescue instead of leaving the Safe frozen", async () => {
    const c = await setup();
    await withRescueKey(c);
    await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    await c.safe.connect(c.newWallet).createVault(Gentle, ZERO, 0);
    await later(7 * DAY);
    await expect(c.safe.finishRescue(c.owner.address)).to.emit(c.safe, "RescueRefused");
    expect((await c.safe.getRoles(c.owner.address)).rescueReadyAt).to.equal(0);
    await c.safe.connect(c.owner).requestWithdrawal(c.dest.address, eth(1)); // no longer frozen
  });

  it("costs: one rescue signature check", async () => {
    const c = await setup();
    await withRescueKey(c);
    const tx = await useRescue(c, c.owner.address, R.Move, c.newWallet.address, 0);
    const gas = (await tx.wait()).gasUsed;
    console.log(`      rescue request gas: ${gas}`);
    expect(gas).to.be.lessThan(400_000n);
  });
});

describe("Safe v2: staked ETH follows the Safe", () => {
  it("after a rescue, the new wallet owns the stake and Lido's payout lands in the same Safe", async () => {
    const [owner, other, newWallet, thief] = await ethers.getSigners();
    const st = await (await ethers.getContractFactory("MockStETH")).deploy();
    const wst = await (await ethers.getContractFactory("MockWstETH")).deploy(await st.getAddress());
    const q = await (await ethers.getContractFactory("MockQueue")).deploy(await st.getAddress(), await wst.getAddress());
    const wots = await (await ethers.getContractFactory("Wots")).deploy();
    const stake = await (await ethers.getContractFactory("SafeStake")).deploy();
    const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } });
    const safe = await F.deploy(await st.getAddress(), await wst.getAddress(), await q.getAddress(), 500);
    await st.connect(other).submit(ZERO, { value: eth(100) });
    await safe.connect(owner).createVault(Gentle, ZERO, 0, { value: eth(10) });
    await safe.connect(owner).stakeEth(eth(6));
    const c = { safe, owner, anyone: other };
    await withRescueKey(c);
    await useRescue(c, owner.address, R.Move, newWallet.address, 0);
    // The thief holding the old wallet key can still unstake (harmless: it can only come back inside), never take.
    await later(7 * DAY);
    await safe.connect(newWallet).finishRescue(owner.address);
    const [w] = await safe.getStake(newWallet.address);
    expect(w).to.be.gt(0n);
    expect((await safe.getStake(owner.address))[0]).to.equal(0n);
    await expect(safe.connect(owner).unstakeEth(1)).to.be.revertedWithCustomError(safe, "NotFound");
    const id = await safe.connect(newWallet).unstakeEth.staticCall(w);
    await safe.connect(newWallet).unstakeEth(w);
    const [amount] = await q.reqs(id);
    await q.finalize(id, { value: amount });
    const before = (await safe.getVault(newWallet.address))[0];
    await safe.connect(thief).claimUnstaked(newWallet.address, id);
    expect((await safe.getVault(newWallet.address))[0]).to.be.gt(before);
    expect(await ethers.provider.getBalance(await safe.getAddress())).to.equal((await safe.getVault(newWallet.address))[0] + (await safe.feesOwed()));
  });
});
