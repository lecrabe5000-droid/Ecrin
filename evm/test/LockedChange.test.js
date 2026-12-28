// A lock added or extended after a rule change was queued holds that change back, on both contracts, for coins and tokens.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { deployVault } = require("./vault");

const DAY = 86400, Strong = 1, ZERO = ethers.ZeroAddress, ONE = ethers.parseEther("1");
const K = { SetLockedUntil: 3, SetGuardian: 4, AddTrusted: 5, RemoveTrusted: 6, SetNoExit: 8 };
const ch = (kind, value = 0, addr = ZERO) => ({ kind, value, addr });
async function deployV2() {
  const wots = await (await ethers.getContractFactory("Wots")).deploy(), stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  return (await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } })).deploy(ZERO, ZERO, ZERO, 0);
}

for (const [name, make] of [["EcrinVault", deployVault], ["EcrinSafe", deployV2]]) describe(`${name}: a later lock holds queued changes`, () => {
  let v, owner, guardian, evil, out;
  const last = async () => (await v.getVault(owner.address)).changes.at(-1);
  const lockYear = async () => { const t = (await time.latest()) + 365 * DAY - 60; await v.proposeChange(ch(K.SetLockedUntil, t)); return t; };
  beforeEach(async () => { [owner, guardian, evil, out] = await ethers.getSigners(); v = await make(); await v.createVault(Strong, guardian.address, 0, { value: ONE }); });

  it("a new guardian can't slip in, and the money stays", async () => {
    await v.proposeChange(ch(K.SetGuardian, 0, evil.address)); const c = await last();
    await v.requestWithdrawal(out.address, ONE); const w = (await v.getVault(owner.address)).withdrawals[0].id;
    const until = await lockYear();
    await time.increaseTo(c.readyAt + 60n);
    await expect(v.connect(evil).applyChange(owner.address, c.id)).to.be.revertedWithCustomError(v, "Locked");
    await expect(v.connect(evil).guardianRelease(owner.address, w)).to.be.reverted;
    await expect(v.executeWithdrawal(owner.address, w)).to.be.revertedWithCustomError(v, "Locked");
    await time.increaseTo(until);
    await v.applyChange(owner.address, c.id); // the lock is over: it applies as announced
    expect((await v.getVault(owner.address)).guardian).to.equal(evil.address);
  });
  it("the lock can't be removed by an older change", async () => {
    await v.proposeChange(ch(K.SetLockedUntil, (await time.latest()) + DAY)); await v.proposeChange(ch(K.SetLockedUntil, 0)); const c = await last();
    const until = await lockYear(); await time.increaseTo(c.readyAt + 60n);
    await expect(v.applyChange(owner.address, c.id)).to.be.revertedWithCustomError(v, "NotFound"); // the longer lock ended it
    expect((await v.getVault(owner.address)).lockedUntil).to.equal(until);
  });
  it("no-exit can't be switched off, nor a removed address trusted again", async () => {
    await v.proposeChange(ch(K.SetNoExit, 1)); await v.proposeChange(ch(K.SetNoExit, 0)); const a = await last();
    await v.proposeChange(ch(K.AddTrusted, 0, evil.address)); const b = await last();
    await lockYear(); await time.increaseTo(b.readyAt + 60n);
    for (const c of [a, b]) await expect(v.applyChange(owner.address, c.id)).to.be.revertedWithCustomError(v, "Locked");
  });
  it("a token's daily limit waits too", async () => {
    const t = ethers.Wallet.createRandom().address;
    await v.proposeTokenLimit(t, 5); await v.proposeTokenLimit(t, 9); const c = (await v.getTokenVault(owner.address, t)).changes[0];
    await lockYear(); await time.increaseTo(c.readyAt + 60n);
    await expect(v.applyTokenChange(owner.address, t, c.id)).to.be.revertedWithCustomError(v, "Locked");
  });
  it("cancelling still works during the lock, and a stricter rule still applies at once", async () => {
    await v.proposeChange(ch(K.SetGuardian, 0, evil.address)); const c = await last();
    await lockYear(); await v.cancelChange(c.id); expect((await v.getVault(owner.address)).changes).to.have.length(0);
    await v.proposeChange(ch(K.SetNoExit, 1)); expect((await v.getStrict(owner.address)).noExit).to.equal(true);
  });
});
