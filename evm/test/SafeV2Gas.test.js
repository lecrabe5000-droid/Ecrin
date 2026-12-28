// What each Safe v2 action costs in gas (printed; the report turns it into dollars per network).
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const W = require("./wots");
const ZERO = ethers.ZeroAddress, DAY = 86400, eth = (n) => ethers.parseEther(String(n));

describe("Safe v2: gas per action", () => {
  it("measures", async () => {
    const [owner, watcher, heir, newWallet, dest, heirNew] = await ethers.getSigners();
    const wots = await (await ethers.getContractFactory("Wots")).deploy();
    const stake = await (await ethers.getContractFactory("SafeStake")).deploy();
    const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await wots.getAddress(), SafeStake: await stake.getAddress() } });
    const safe = await F.deploy(ZERO, ZERO, ZERO, 0);
    const rows = [];
    const g = async (name, p) => { const rc = await (await p).wait(); rows.push([name, rc.gasUsed]); return rc; };
    const applyAll = async (who) => { for (const ch of (await safe.getVault(who))[10]) await g("apply a waiting change", safe.applyChange(who, ch.id)); };
    await g("open a Safe (with a deposit)", safe.connect(owner).createVault(0, ZERO, 0, { value: eth(10) }));
    await g("request a withdrawal", safe.connect(owner).requestWithdrawal(dest.address, eth(1)));
    await time.increase(DAY);
    await g("run a due withdrawal", safe.executeWithdrawal(owner.address, (await safe.getVault(owner.address))[9][0].id));
    await g("propose a watcher", safe.connect(owner).proposeChange({ kind: 9, value: 0, addr: watcher.address }));
    await g("propose an heir", safe.connect(owner).proposeChange({ kind: 10, value: BigInt(90 * DAY) + (BigInt(90 * DAY) << 64n), addr: heir.address }));
    await g("propose a rescue key", safe.connect(owner).proposeChange({ kind: 11, value: W.fingerprint(ethers.id("s"), 0), addr: ZERO }));
    await time.increase(7 * DAY);
    await applyAll(owner.address);
    await g("watcher: freeze 72 h", safe.connect(watcher).watcherFreeze(owner.address));
    await g("owner: I'm here", safe.connect(owner).ping());
    const next = W.fingerprint(ethers.id("s"), 1);
    const digest = await safe.rescueDigest(owner.address, 1, newWallet.address, next);
    const { pub, sig } = W.sign(ethers.id("s"), 0, digest);
    await g("rescue key: request a rescue", safe.rescue(owner.address, 1, newWallet.address, next, pub, sig));
    await g("watcher: cancel the rescue", safe.connect(watcher).watcherCancelRescue(owner.address));
    const next2 = W.fingerprint(ethers.id("s"), 2);
    const d2 = await safe.rescueDigest(owner.address, 1, newWallet.address, next2);
    const s2 = W.sign(ethers.id("s"), 1, d2);
    await safe.rescue(owner.address, 1, newWallet.address, next2, s2.pub, s2.sig);
    await time.increase(7 * DAY);
    await g("finish a rescue", safe.connect(newWallet).finishRescue(owner.address));
    await time.increase(91 * DAY);
    await g("heir: start a claim", safe.connect(heir).startClaim(newWallet.address));
    await time.increase(90 * DAY);
    await safe.connect(heirNew).accept(newWallet.address);
    await g("heir: take over", safe.connect(heir).finishClaim(newWallet.address, heirNew.address));
    console.log("\n" + rows.map(([n, gas]) => `      ${n.padEnd(34)} ${gas}`).join("\n"));
  });
});
