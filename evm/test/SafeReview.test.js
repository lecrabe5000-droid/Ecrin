// Found in our own review of Dec 25, 2026. Each case is the attack as it worked before the fix; now it must fail.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { deployVault } = require("./vault");
const W = require("./wots");

const HOUR = 3600, DAY = 86400, ZERO = ethers.ZeroAddress, eth = (n) => ethers.parseEther(String(n));
const K = { SetWithdrawDelay: 0, SetRuleDelay: 1, SetDailyLimit: 2, SetLockedUntil: 3, SetGuardian: 4, AddTrusted: 5, RemoveTrusted: 6, SetTrustedWaits: 7, SetNoExit: 8, SetWatcher: 9, SetHeir: 10, SetRescueKey: 11, SetCommit: 12 };
const ch = (kind, value = 0, addr = ZERO) => ({ kind, value, addr });
const S1 = ethers.id("one"), S2 = ethers.id("two"), HEIR = BigInt(90 * DAY) + (BigInt(90 * DAY) << 64n);
async function deployV2() {
  const wots = await (await ethers.getContractFactory("Wots")).deploy(), stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  return (await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } })).deploy(ZERO, ZERO, ZERO, 0);
}
let v, owner, guardian, thief, out, fresh, heir;
const last = async (o = owner) => (await v.getVault(o.address)).changes.at(-1);
const propose = async (c, o = owner) => { await v.connect(o).proposeChange(c); return last(o); };
async function rescue(from, ownerAddr, to, k, seed) {
  const next = W.fingerprint(seed, k + 1), { pub, sig } = W.sign(seed, k, await v.rescueDigest(ownerAddr, 1, to, next));
  return v.connect(from).rescue(ownerAddr, 1, to, next, pub, sig);
}
async function rescueKey(o, seed) { const c = await propose(ch(K.SetRescueKey, W.fingerprint(seed, 0)), o); await time.increaseTo(c.readyAt); await v.applyChange(o.address, c.id); }

for (const [name, make] of [["EcrinVault", deployVault], ["EcrinSafe", deployV2]]) describe(`${name}: review`, () => {
  beforeEach(async () => { [owner, guardian, thief, out, fresh, heir] = await ethers.getSigners(); v = await make(); });

  it("no emergency exit: the guardian can't trust an address early, which would be an exit", async () => {
    await v.createVault(1, guardian.address, 0, { value: eth(10) });
    await v.proposeChange(ch(K.SetNoExit, 1));
    const c = await propose(ch(K.AddTrusted, 0, out.address));
    await expect(v.connect(guardian).guardianApproveChange(owner.address, c.id)).to.be.revertedWithCustomError(v, "NoExit");
    await time.increaseTo(c.readyAt); await v.applyChange(owner.address, c.id); // it still works after its wait
    await v.sendToTrusted(out.address, eth(1));
  });
  for (const [what, first, loose, strict, still] of [
    ["daily limit", ch(K.SetDailyLimit, eth(5)), ch(K.SetDailyLimit, eth(8)), ch(K.SetDailyLimit, eth(1)), async () => expect((await v.getVault(owner.address)).dailyLimit).to.equal(eth(1))],
    ["withdrawal delay", null, ch(K.SetWithdrawDelay, HOUR), ch(K.SetWithdrawDelay, 30 * DAY), async () => expect((await v.getVault(owner.address)).withdrawDelay).to.equal(30 * DAY)],
    ["rule delay", null, ch(K.SetRuleDelay, HOUR), ch(K.SetRuleDelay, 30 * DAY), async () => expect((await v.getVault(owner.address)).ruleDelay).to.equal(30 * DAY)],
    ["trusted sends wait", ch(K.SetTrustedWaits, 1), ch(K.SetTrustedWaits, 0), ch(K.SetTrustedWaits, 1), async () => expect((await v.getStrict(owner.address)).trustedWaits).to.equal(true)],
    ["no exit", ch(K.SetNoExit, 1), ch(K.SetNoExit, 0), ch(K.SetNoExit, 1), async () => expect((await v.getStrict(owner.address)).noExit).to.equal(true)],
  ]) it(`${what}: making it stricter ends an older change that would loosen it, and only that one`, async () => {
    await v.createVault(1, guardian.address, 0, { value: eth(10) });
    if (first) await v.proposeChange(first);
    const other = await propose(ch(K.SetGuardian, 0, heir.address)), c = await propose(loose);
    await expect(v.proposeChange(strict)).to.emit(v, "ChangeCancelled").withArgs(owner.address, c.id);
    await time.increaseTo(c.readyAt);
    await expect(v.connect(thief).applyChange(owner.address, c.id)).to.be.revertedWithCustomError(v, "NotFound");
    await still();
    expect((await v.getVault(owner.address)).changes.map((x) => x.id)).to.deep.equal([other.id]);
  });
  it("an address you stop trusting can't come back through an older request, and others still wait", async () => {
    await v.createVault(0, ZERO, 0, { value: eth(10) });
    const a = await propose(ch(K.AddTrusted, 0, thief.address)), b = await propose(ch(K.AddTrusted, 0, thief.address)), keep = await propose(ch(K.AddTrusted, 0, out.address));
    await time.increaseTo(keep.readyAt);
    // asking twice for the same address leaves one request, the newest
    await expect(v.applyChange(owner.address, a.id)).to.be.revertedWithCustomError(v, "NotFound");
    await v.applyChange(owner.address, b.id);
    await v.proposeChange(ch(K.RemoveTrusted, 0, thief.address));
    expect((await v.getVault(owner.address)).trusted).to.deep.equal([]);
    await v.applyChange(owner.address, keep.id);
    expect((await v.getVault(owner.address)).trusted).to.deep.equal([out.address]);
  });
  it("a new guardian request replaces the one waiting: an older one can't come back later", async () => {
    await v.createVault(0, ZERO, 0, { value: eth(10) });
    const old = await propose(ch(K.SetGuardian, 0, thief.address)), other = await propose(ch(K.AddTrusted, 0, out.address));
    const now = await propose(ch(K.SetGuardian, 0, out.address));
    expect((await v.getVault(owner.address)).changes.map((c) => c.id)).to.have.members([other.id, now.id]);
    await time.increaseTo(now.readyAt);
    await v.applyChange(owner.address, now.id);
    await expect(v.connect(thief).applyChange(owner.address, old.id)).to.be.revertedWithCustomError(v, "NotFound");
    expect((await v.getVault(owner.address)).guardian).to.equal(out.address);
  });
  it("waiting to loosen twice keeps the newest request, with its own full wait", async () => {
    await v.createVault(0, ZERO, 0, { value: eth(10) });
    const a = await propose(ch(K.SetWithdrawDelay, 7200)); await time.increase(3600);
    const b = await propose(ch(K.SetWithdrawDelay, 10800));
    expect(b.readyAt).to.be.greaterThan(a.readyAt);
    await time.increaseTo(b.readyAt);
    await expect(v.applyChange(owner.address, a.id)).to.be.revertedWithCustomError(v, "NotFound");
    await v.applyChange(owner.address, b.id);
    expect((await v.getVault(owner.address)).withdrawDelay).to.equal(10800n);
  });
  it("a token's limit: lowering it ends an older request to raise it", async () => {
    await v.createVault(0, ZERO, 0, { value: eth(1) });
    const t = ethers.Wallet.createRandom().address;
    await v.proposeTokenLimit(t, 5); await v.proposeTokenLimit(t, 9); await v.proposeTokenLimit(t, 2);
    const s = await v.getTokenVault(owner.address, t);
    expect(s.changes).to.have.length(0); expect(s.dailyLimit).to.equal(2n);
  });

  if (name === "EcrinSafe") {
    it("nobody can put a Safe they control on someone else's wallet", async () => {
      await v.connect(thief).createVault(0, ZERO, 0, { value: 1n }); await rescueKey(thief, S1);
      await rescue(thief, thief.address, out.address, 0, S1); await time.increase(7 * DAY + 1);
      for (const who of [thief, fresh]) await expect(v.connect(who).finishRescue(thief.address)).to.be.revertedWithCustomError(v, "NotAccepted");
      await v.connect(out).createVault(0, ZERO, 0, { value: eth(5) }); // the victim's own Safe opens as usual
      expect((await v.getRoles(out.address)).rescueKey).to.equal(ethers.ZeroHash);
    });
    it("an heir can't either", async () => {
      await v.createVault(0, ZERO, 0, { value: eth(1) });
      const c = await propose(ch(K.SetHeir, HEIR, heir.address)); await time.increaseTo(c.readyAt); await v.applyChange(owner.address, c.id);
      await time.increase(90 * DAY); await v.connect(heir).startClaim(owner.address); await time.increase(90 * DAY);
      await expect(v.connect(heir).finishClaim(owner.address, out.address)).to.be.revertedWithCustomError(v, "NotAccepted");
      await v.connect(out).accept(owner.address); await v.connect(heir).finishClaim(owner.address, out.address);
      expect(await v.hasVault(out.address)).to.equal(true);
    });
    it("a thief can't take the place a rescue is heading to", async () => {
      await v.createVault(0, ZERO, 0, { value: eth(5) }); await rescueKey(owner, S1);
      await v.connect(thief).createVault(0, ZERO, 0, { value: 1n }); await rescueKey(thief, S2);
      await rescue(thief, thief.address, fresh.address, 0, S2); await time.increase(3 * DAY); await rescue(out, owner.address, fresh.address, 0, S1);
      await time.increase(4 * DAY + 1); await expect(v.finishRescue(thief.address)).to.be.revertedWithCustomError(v, "NotAccepted");
      await time.increase(3 * DAY); await v.connect(fresh).finishRescue(owner.address);
      expect((await v.getVault(fresh.address)).balance).to.equal(eth(5));
    });
    it("accepting one Safe says nothing about another, and a signed yes is checked", async () => {
      await v.createVault(0, ZERO, 0, { value: eth(5) }); await rescueKey(owner, S1);
      await v.connect(thief).createVault(0, ZERO, 0, { value: 1n }); await rescueKey(thief, S2);
      const yes = async (who, to, id, chain = 31337n) => { const m = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["string", "uint256", "address", "uint256", "address"], ["Ecrin Safe accept v1", chain, await v.getAddress(), id, to]));
        const s = ethers.Signature.from(await who.signMessage(ethers.getBytes(m))); return [s.v, s.r, s.s]; };
      const id = await v.safeOf(owner.address);
      await expect(v.acceptFor(fresh.address, owner.address, ...(await yes(thief, fresh.address, id)))).to.be.revertedWithCustomError(v, "BadSignature");
      await expect(v.acceptFor(fresh.address, owner.address, ...(await yes(fresh, fresh.address, id, 1n)))).to.be.revertedWithCustomError(v, "BadSignature");
      await expect(v.acceptFor(fresh.address, thief.address, ...(await yes(fresh, fresh.address, id)))).to.be.revertedWithCustomError(v, "BadSignature");
      await expect(v.acceptFor(fresh.address, owner.address, 0, ethers.ZeroHash, ethers.ZeroHash)).to.be.revertedWithCustomError(v, "BadSignature");
      await v.connect(out).acceptFor(fresh.address, owner.address, ...(await yes(fresh, fresh.address, id)));
      await rescue(thief, thief.address, fresh.address, 0, S2); await rescue(out, owner.address, fresh.address, 0, S1); await time.increase(7 * DAY + 1);
      await expect(v.connect(thief).finishRescue(thief.address)).to.be.revertedWithCustomError(v, "NotAccepted");
      await v.connect(out).finishRescue(owner.address);
      expect((await v.getVault(fresh.address)).balance).to.equal(eth(5));
    });
    for (const [role, get] of [["guardian", async (a) => (await v.getVault(a)).guardian], ["watcher", async (a) => (await v.getRoles(a)).watcher], ["heir", async (a) => (await v.getRoles(a)).heir]])
      it(`a rescue into your ${role}'s wallet ends that role: nobody guards, watches or inherits their own Safe`, async () => {
        await v.createVault(1, role === "guardian" ? guardian.address : ZERO, 0, { value: eth(5) });
        if (role !== "guardian") { const c = await propose(ch(role === "watcher" ? K.SetWatcher : K.SetHeir, role === "heir" ? HEIR : 0, guardian.address)); await time.increaseTo(c.readyAt); await v.applyChange(owner.address, c.id); }
        else { const c = await propose(ch(K.SetCommit, 8)); await time.increaseTo(c.readyAt); await v.applyChange(owner.address, c.id); }
        await rescueKey(owner, S1).catch(async () => { const c = await last(); await v.connect(guardian).guardianApproveChange(owner.address, c.id); await v.applyChange(owner.address, c.id); });
        await rescue(out, owner.address, guardian.address, 0, S1); await time.increase(7 * DAY + 1);
        await v.connect(guardian).finishRescue(owner.address);
        expect(await get(guardian.address)).to.equal(ZERO);
        expect(await v.commitsOf(guardian.address)).to.equal(0); // and "the guardian approves" can't be left with no guardian
        await v.connect(guardian).requestWithdrawal(out.address, eth(1));
        await expect(v.connect(guardian).guardianRelease(guardian.address, (await v.getVault(guardian.address)).withdrawals[0].id)).to.be.reverted;
      });
    it("a stolen wallet key can't freeze the money for good: the commitment waits, and a rescue voids it", async () => {
      await v.createVault(0, ZERO, 0, { value: eth(5) }); await rescueKey(owner, S1);
      await v.proposeChange(ch(K.SetDailyLimit, 1n)); await v.proposeChange(ch(K.SetCommit, 4));
      expect(await v.commitsOf(owner.address)).to.equal(0);
      await rescue(out, owner.address, fresh.address, 0, S1); await time.increase(7 * DAY + 1); await v.connect(fresh).finishRescue(owner.address);
      const c = await propose(ch(K.SetDailyLimit, 0), fresh); await time.increaseTo(c.readyAt); await v.applyChange(fresh.address, c.id);
      await v.connect(fresh).requestWithdrawal(out.address, eth(5));
    });
  }
});
