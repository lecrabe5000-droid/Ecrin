// Safe v2: the watcher's 30 days in the role, and what each piece of the contract may weigh and do.
const { expect } = require("chai");
const { ethers, artifacts } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { deployV2 } = require("./vault");
const W = require("./wots");

const ZERO = ethers.ZeroAddress, DAY = 86400, K = { SetWatcher: 9, SetRescueKey: 11 }, SEED = ethers.id("watcher rescue seed");
const ch = (kind, value = 0, addr = ZERO) => ({ kind, value, addr });
async function setup() {
  const [owner, watcher, other] = await ethers.getSigners(), safe = await deployV2();
  await safe.connect(owner).createVault(0, ZERO, 0);
  const err = (p, name) => expect(p).to.be.revertedWithCustomError(safe, name);
  const apply = async (c, wait = 7 * DAY) => { await safe.connect(owner).proposeChange(c); await time.increase(wait); const l = (await safe.getVault(owner.address)).changes; await safe.applyChange(owner.address, l[l.length - 1].id); };
  return { safe, owner, watcher, other, err, apply };
}

describe("Safe v2: the watcher's 30 days", () => {
  const since = async (c) => (await c.safe.getRoles(c.owner.address)).watcherSince;
  it("naming the same watcher again doesn't start their 30 days over", async () => {
    const c = await setup();
    await c.apply(ch(K.SetRescueKey, W.fingerprint(SEED, 0)));
    await c.apply(ch(K.SetWatcher, 0, c.watcher.address), 3 * DAY);
    const t = await since(c);
    await time.increase(25 * DAY);
    await c.apply(ch(K.SetWatcher, 0, c.watcher.address), 3 * DAY); // what a thief with the wallet key could try
    expect(await since(c)).to.equal(t);
    await time.increase(2 * DAY + 60);
    await c.safe.connect(c.watcher).watcherDisableRescueKey(c.owner.address);
  });
  it("a different watcher, or one removed and named again, starts from zero", async () => {
    const c = await setup();
    await c.apply(ch(K.SetRescueKey, W.fingerprint(SEED, 0)));
    await c.apply(ch(K.SetWatcher, 0, c.watcher.address), 3 * DAY);
    await time.increase(40 * DAY);
    await c.apply(ch(K.SetWatcher, 0, c.other.address), 3 * DAY);
    await c.err(c.safe.connect(c.other).watcherDisableRescueKey(c.owner.address), "TooSoon");
    await c.apply(ch(K.SetWatcher, 0, ZERO), 3 * DAY);
    await c.apply(ch(K.SetWatcher, 0, c.watcher.address), 3 * DAY);
    await c.err(c.safe.connect(c.watcher).watcherDisableRescueKey(c.owner.address), "TooSoon");
  });
});

describe("Safe v2: size and pieces", () => {
  it("every piece fits Ethereum's 24,576 bytes", async () => {
    for (const n of ["EcrinSafe", "SafeRules", "SafeStake", "Wots"]) expect((await artifacts.readArtifact(n)).deployedBytecode.length / 2 - 1, n).to.be.at.most(24576);
  });
  it("the rules library can only read: nothing in it writes, pays, creates or calls out", async () => {
    // walk the real instructions, skipping the data that follows each PUSH and the metadata at the end
    const code = ethers.getBytes((await artifacts.readArtifact("SafeRules")).deployedBytecode), end = code.length - 2 - (code[code.length - 2] * 256 + code[code.length - 1]);
    const bad = { 0x55: "SSTORE", 0x5d: "TSTORE", 0xf0: "CREATE", 0xf1: "CALL", 0xf2: "CALLCODE", 0xf4: "DELEGATECALL", 0xf5: "CREATE2", 0xfa: "STATICCALL", 0xff: "SELFDESTRUCT", 0xa0: "LOG0", 0xa1: "LOG1", 0xa2: "LOG2", 0xa3: "LOG3", 0xa4: "LOG4" };
    const found = [];
    for (let i = 0; i < end; i++) { const op = code[i]; if (bad[op]) found.push(bad[op]); if (op >= 0x60 && op <= 0x7f) i += op - 0x5f; }
    expect(found).to.deep.equal([]);
  });
});
