// A security report of Dec 26, 2026: a rescue to the guardian's own address must never let one key skip the wait.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const W = require("./wots");
const DAY = 86400, ZERO = ethers.ZeroAddress, eth = (n) => ethers.parseEther(String(n)), S1 = ethers.id("one");
async function deployV2() {
  const wots = await (await ethers.getContractFactory("Wots")).deploy(), stake = await (await ethers.getContractFactory("SafeStake")).deploy();
  return (await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } })).deploy(ZERO, ZERO, ZERO, 0);
}
it("a rescue to the guardian's own address: report of Dec 26", async () => {
  const [owner, guardian, dest] = await ethers.getSigners(), v = await deployV2();
  await v.createVault(1, guardian.address, 0, { value: eth(10) });
  await v.proposeChange({ kind: 11, value: W.fingerprint(S1, 0), addr: ZERO });
  const c = (await v.getVault(owner.address)).changes.at(-1); await time.increaseTo(c.readyAt); await v.applyChange(owner.address, c.id);
  const lock = (await time.latest()) + 30 * DAY; await v.proposeChange({ kind: 3, value: lock, addr: ZERO });
  const next = W.fingerprint(S1, 1), { pub, sig } = W.sign(S1, 0, await v.rescueDigest(owner.address, 1, guardian.address, next));
  await v.rescue(owner.address, 1, guardian.address, next, pub, sig); await time.increase(7 * DAY + 1);
  await v.connect(guardian).finishRescue(owner.address);
  const s = await v.getVault(guardian.address);
  console.log("      owner is guardian:", s.guardian === guardian.address, "| locked days left:", ((Number(s.lockedUntil) - (await time.latest())) / DAY).toFixed(1));
  let how = "refused before a request"; const before = await ethers.provider.getBalance(dest.address);
  try { await v.connect(guardian).requestWithdrawal(dest.address, eth(10)); how = "requested"; const w = (await v.getVault(guardian.address)).withdrawals.at(-1); await v.connect(guardian).guardianRelease(guardian.address, w.id); how = "released at once"; } catch (e) { how += " / " + (e.message.match(/custom error '([^']+)'/) || [, e.message.slice(0, 120)])[1]; }
  const got = (await ethers.provider.getBalance(dest.address)) - before;
  console.log("      result:", how, "| paid out:", ethers.formatEther(got));
  expect(got, "money left early").to.equal(0n);
});
