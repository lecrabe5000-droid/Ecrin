// The app's rescue key (app/rescuekey.js) against Safe v2 on Hardhat's chain: set up from 12 words, rescue to a new
// wallet, and the safety properties the app relies on.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const path = require("path");
const { pathToFileURL } = require("url");
const DAY = 86400;

describe("app/rescuekey.js on Safe v2", () => {
  let RK, RESCUE, me, anyone, address, owner, relayer, fresh, words, freshW, evm2;
  const deploy = async () => {
    const lib = async (n) => (await (await ethers.getContractFactory(n)).deploy()).getAddress();
    const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await lib("Wots"), SafeStake: await lib("SafeStake") } });
    return (await F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0)).getAddress();
  };
  before(async () => {
    const m = await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "rescuekey.js")).href);
    const evm = await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "evm.js")).href); evm2 = evm;
    RK = m.createRescueKey(ethers); RESCUE = m.RESCUE;
    [owner, relayer, freshW] = await ethers.getSigners();
    fresh = freshW.address;
    address = await deploy();
    const EVM = { chainId: 31337, address, v2: true };
    me = evm.createEvmClient({ ethers, EVM, readProvider: ethers.provider, getSigner: async () => owner });
    anyone = evm.createEvmClient({ ethers, EVM, readProvider: ethers.provider, getSigner: async () => relayer });
    words = RK.newWords();
  });

  it("makes 12 valid words, and refuses a typo or a wrong count", () => {
    expect(words.split(" ")).to.have.length(12);
    expect(() => RK.root(words.split(" ").slice(0, 11).join(" "))).to.throw("12 words");
    const w = words.split(" "); w[3] = "abandonn"; // not a word
    expect(() => RK.root(w.join(" "))).to.throw(/valid rescue key/);
    // two words swapped: a valid word list, but the built-in checksum catches it (fixed example, checksum known to fail)
    expect(() => RK.root("legal winner thank year wave sausage worth useful legal winner thank yellow".split(" ").reverse().join(" "))).to.throw(/valid rescue key/);
    // spaces and capitals don't matter
    expect(RK.root("  " + words.toUpperCase().replace(/ /g, "   ") + " ")).to.equal(RK.root(words));
  });

  it("gives unrelated keys on each network and contract from the same words", () => {
    const a = RK.setupFingerprint(words, 1, address), b = RK.setupFingerprint(words, 8453, address), c = RK.setupFingerprint(words, 1, relayer.address);
    expect(new Set([a, b, c]).size).to.equal(3);
    const s1 = RK.netSeed(RK.root(words), 1, address), s2 = RK.netSeed(RK.root(words), 8453, address);
    expect(RK.sign(s1, 0, ethers.ZeroHash).sig[0]).to.not.equal(RK.sign(s2, 0, ethers.ZeroHash).sig[0]);
  });

  it("sets the key up, then anyone can send the signed rescue and only the named wallet gets the Safe", async () => {
    await me.ops.create({ kind: "gentle" });
    await me.ops.deposit(2e9);
    await me.ops.proposeChange({ kind: "SetRescueKey", value: RK.setupFingerprint(words, 31337, address) });
    await time.increase(7 * DAY);
    const v = await me.fetchVault(owner.address);
    await me.ops.applyChange(owner.address, v.changes[0].id);
    const roles = await me.roles.fetch(owner.address);
    const p = await RK.prepare({ words, chainId: 31337, contract: address, roles, action: RESCUE.Move, digestOf: (next) => me.roles.digest(owner.address, RESCUE.Move, fresh, next) });
    // sent by someone else (the relay): the signature decides where the Safe goes, not the sender
    await anyone.roles.ops.rescue(owner.address, p.action, fresh, p.next, p.pub, p.sig);
    let r = await me.roles.fetch(owner.address);
    expect(r.rescueTo.equals(fresh)).to.equal(true);
    expect(r.rescueReadyAt - (await time.latest())).to.be.closeTo(7 * DAY, 5);
    // the key moved on: the same words now sign with key 1
    const seed = RK.netSeed(RK.root(words), 31337, address);
    expect(RK.indexOf(seed, r.rescueKey)).to.equal(1);
    await time.increase(7 * DAY);
    await expect(anyone.roles.ops.finishRescue(owner.address)).to.be.rejected; // the new wallet hasn't accepted
    await evm2.createEvmClient({ ethers, EVM: { chainId: 31337, address, v2: true }, readProvider: ethers.provider, getSigner: async () => freshW }).roles.ops.finishRescue(owner.address);
    expect(await me.fetchVault(owner.address)).to.equal(null);
    expect((await me.fetchVault(fresh)).balance).to.equal(2e9);
  });

  it("finds the Safe from the words alone, even after it moved to a new wallet", async () => {
    const fp0 = RK.setupFingerprint(words, 31337, address);
    const found = await anyone.roles.findOwner(fp0, 3);
    expect(found.equals(fresh)).to.equal(true);
    expect(await anyone.roles.findOwner(RK.setupFingerprint(RK.newWords(), 31337, address), 3)).to.equal(null);
  });

  it("can't be redirected: changing the destination breaks the signature", async () => {
    const roles = await me.roles.fetch(fresh);
    const p = await RK.prepare({ words, chainId: 31337, contract: address, roles, action: RESCUE.Move, digestOf: (next) => me.roles.digest(fresh, RESCUE.Move, relayer.address, next) });
    const thief = ethers.Wallet.createRandom().address;
    await expect(anyone.roles.ops.rescue(fresh, p.action, thief, p.next, p.pub, p.sig)).to.be.rejected;
  });

  it("refuses words that aren't this Safe's key, before anything is sent", async () => {
    const roles = await me.roles.fetch(fresh);
    let err; try { await RK.prepare({ words: RK.newWords(), chainId: 31337, contract: address, roles, action: RESCUE.Move, digestOf: async () => ethers.ZeroHash }); } catch (e) { err = e; }
    expect(err.message).to.match(/aren't this Safe's rescue key/);
  });
});
