// Runs the browser client (app/evm.js) against Safe v2 on Hardhat's chain: reading roles, and the watcher and heir
// flows the app's screens use. The rescue key's signing has its own tests.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const path = require("path");
const { pathToFileURL } = require("url");
const DAY = 86400;

describe("app/evm.js client on Safe v2", () => {
  let mod, owner, watcher, heir, bank, me, wc, hc;
  before(async () => {
    mod = await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "evm.js")).href);
    [owner, watcher, heir, bank] = await ethers.getSigners();
    const lib = async (n) => (await (await ethers.getContractFactory(n)).deploy()).getAddress();
    const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await lib("Wots"), SafeStake: await lib("SafeStake") } });
    const address = await (await F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0)).getAddress();
    const EVM = { chainId: 31337, address, v2: true };
    const mk = (s) => mod.createEvmClient({ ethers, EVM, readProvider: ethers.provider, getSigner: async () => s });
    me = mk(owner); wc = mk(watcher); hc = mk(heir);
  });

  it("has no roles before a Safe exists, and none set after opening one", async () => {
    expect(await me.roles.fetch(owner.address)).to.equal(null);
    await me.ops.create({ kind: "gentle" });
    await me.ops.deposit(1e9);
    const r = await me.roles.fetch(owner.address);
    expect(r.watcher).to.equal(null);
    expect(r.heir).to.equal(null);
    expect(r.rescueKey).to.equal(null);
    expect(r.rescueReadyAt).to.equal(null);
  });

  it("proposes a watcher, an heir and a rescue key, shows them waiting, then applies them", async () => {
    await me.ops.proposeChange({ kind: "SetWatcher", value: watcher.address });
    await me.ops.proposeChange({ kind: "SetHeir", value: { heir: heir.address, inactivity: 180 * DAY, claimDelay: 90 * DAY } });
    const fp = ethers.keccak256(ethers.toUtf8Bytes("a rescue key fingerprint"));
    await me.ops.proposeChange({ kind: "SetRescueKey", value: fp });
    const v = await me.fetchVault(owner.address);
    const byKind = Object.fromEntries(v.changes.map((c) => [c.change.kind, c]));
    expect(byKind.SetWatcher.change.value.equals(watcher.address)).to.equal(true);
    expect(byKind.SetHeir.change.value.heir.equals(heir.address)).to.equal(true);
    expect(byKind.SetHeir.change.value.inactivity).to.equal(180 * DAY);
    expect(byKind.SetHeir.change.value.claimDelay).to.equal(90 * DAY);
    expect(byKind.SetRescueKey.change.value).to.equal(fp);
    // Gentle: roles wait the 3-day rule delay, the rescue key a full week.
    const now = await time.latest();
    expect(byKind.SetWatcher.readyAt - now).to.be.closeTo(3 * DAY, 5);
    expect(byKind.SetRescueKey.readyAt - now).to.be.closeTo(7 * DAY, 5);
    await time.increase(7 * DAY);
    for (const c of v.changes) await me.ops.applyChange(owner.address, c.id);
    const r = await me.roles.fetch(owner.address);
    expect(r.watcher.equals(watcher.address)).to.equal(true);
    expect(r.heir.equals(heir.address)).to.equal(true);
    expect(r.inactivity).to.equal(180 * DAY);
    expect(r.rescueKey).to.equal(fp);
  });

  it("finds the Safes someone watches or would inherit", async () => {
    const w = await wc.roles.findMine(watcher.address, 5), h = await hc.roles.findMine(heir.address, 5);
    expect(w).to.have.length(1); expect(w[0].as).to.equal("watcher"); expect(w[0].owner.equals(owner.address)).to.equal(true);
    expect(h).to.have.length(1); expect(h[0].as).to.equal("heir");
    expect(await me.roles.findMine(bank.address, 5)).to.have.length(0);
  });

  it("lets the watcher cancel a withdrawal and freeze the Safe", async () => {
    await me.ops.requestWithdrawal(bank.address, 0.5e9);
    let v = await me.fetchVault(owner.address);
    await wc.roles.ops.cancelWithdrawal(owner.address, v.withdrawals[0].id);
    v = await me.fetchVault(owner.address);
    expect(v.withdrawals).to.have.length(0);
    await wc.roles.ops.freeze(owner.address);
    const r = await me.roles.fetch(owner.address);
    expect(r.frozenUntil - (await time.latest())).to.be.closeTo(72 * 3600, 5);
  });

  it("shows the watcher every token in the Safe, and lets them stop each one leaving", async () => {
    const T = await ethers.getContractFactory("TestToken"), a = await T.deploy("AAA", 0), b = await T.deploy("BBB", 0), A = await a.getAddress(), B = await b.getAddress();
    for (const [t, ad, n] of [[a, A, 500n], [b, B, 70n]]) { await t.mint(owner.address, n); await me.token(ad).ops.deposit(n); }
    const seen = await wc.roles.tokensOf(owner.address);
    expect(seen.tokens.sort()).to.deep.equal([A, B].map((x) => x.toLowerCase()).sort());
    await time.increase(8 * DAY); // (the freeze of the test above is over)
    await me.token(A).ops.requestWithdrawal(bank.address, 200n);
    const v = await wc.roles.tokenVault(owner.address, A);
    expect(v.withdrawals.map((w) => [w.raw, String(w.dest)])).to.deep.equal([[200n, bank.address]]);
    await wc.roles.ops.cancelTokenWithdrawal(owner.address, A, v.withdrawals[0].id);
    expect((await wc.roles.tokenVault(owner.address, A)).withdrawals.length).to.equal(0);
    // a token limit being loosened, too
    await me.token(B).ops.proposeLimit(5n); await me.token(B).ops.proposeLimit(null);
    const c = (await wc.roles.tokenVault(owner.address, B)).changes; expect(c.length).to.equal(1);
    await wc.roles.ops.cancelTokenChange(owner.address, B, c[0].id);
    expect((await wc.roles.tokenVault(owner.address, B)).changes.length).to.equal(0);
    // asked again later, it reads only what's new and keeps what it knew
    const c2 = await T.deploy("CCC", 0), C = await c2.getAddress(); await c2.mint(owner.address, 3n); await me.token(C).ops.deposit(3n);
    const again = await wc.roles.tokensOf(owner.address, seen); expect(again.tokens.length).to.equal(3); expect(again.next).to.be.greaterThan(seen.next);
  });

  it("lets the heir claim after the inactivity period and take the Safe over", async () => {
    await time.increase(180 * DAY);
    await hc.roles.ops.startClaim(owner.address);
    let r = await me.roles.fetch(owner.address);
    expect(r.claimReadyAt).to.be.greaterThan(0);
    await time.increase(90 * DAY);
    const [, , , , , , claimTo] = await ethers.getSigners(), fresh = claimTo.address;
    await mod.createEvmClient({ ethers, EVM: { chainId: 31337, address: await me.roles.contract, v2: true }, readProvider: ethers.provider, getSigner: async () => claimTo }).roles.ops.accept(owner.address);
    await hc.roles.ops.finishClaim(owner.address, fresh);
    expect(await me.fetchVault(owner.address)).to.equal(null);
    const v = await me.fetchVault(fresh);
    expect(v.balance).to.equal(1e9);
  });
  it("still finds every token after the Safe moved to another wallet", async () => {
    const fresh = (await ethers.getSigners())[6], r = await wc.roles.tokensOf(fresh.address);
    expect(r.tokens.length).to.equal(3); expect(r.owners.map(String)).to.deep.equal([fresh.address, owner.address]);
  });

  it("reads the strict options and commitments, and sets them the way the wallet does", async () => {
    const [, , , , other] = await ethers.getSigners(), EVM = { chainId: 31337, address: await me.roles.contract, v2: true };
    const me2 = mod.createEvmClient({ ethers, EVM, readProvider: ethers.provider, getSigner: async () => other });
    await me2.ops.create({ kind: "gentle" });
    const who = other.address, meX = me2;
    expect((await meX.fetchVault(who)).strict).to.deep.equal({ trustedWaits: false, noExit: false });
    await meX.ops.proposeChange({ kind: "SetTrustedWaits", value: 1 }); // what opening a Safe now does: stricter, so at once
    expect((await meX.fetchVault(who)).strict.trustedWaits).to.equal(true);
    expect((await meX.roles.fetch(who)).commits).to.equal(0);
    await meX.ops.proposeChange({ kind: "SetCommit", value: 2 | 16 });
    expect((await meX.roles.fetch(who)).commits).to.equal(0); // it waits first
    const wait = (await meX.fetchVault(who)).changes.find((c) => c.change.kind === "SetCommit"); await time.increaseTo(wait.readyAt); await meX.ops.applyChange(who, wait.id);
    expect((await meX.roles.fetch(who)).commits).to.equal(18);
    let err; try { await meX.ops.proposeChange({ kind: "SetWithdrawDelay", value: 3600 }); } catch (e) { err = e; }
    expect(String(err?.message || err)).to.match(/Committed/);
    expect(mod.explainEvmError(err, new ethers.Interface([...mod.ABI, ...mod.ABI_V2])).message).to.match(/commitment on this Safe/i);
  });
});
