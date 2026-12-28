// The rescue relay (worker/relay.js) against Safe v2 on Hardhat's chain: it sends real rescues and pays their fee, and
// refuses anything the contract wouldn't act on, before spending anything.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const path = require("path");
const { pathToFileURL } = require("url");
const DAY = 86400;
const RELAY_KEY = "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6"; // Hardhat's account #9

describe("worker/relay.js on Safe v2", () => {
  let R, RK, me, address, owner, fresh, words, N, limits, rpc, store;
  const reqFor = async (o, action, to) => {
    const roles = await me.roles.fetch(o);
    const p = await RK.prepare({ words, chainId: 31337, contract: address, roles, action, digestOf: (next) => me.roles.digest(o, action, to, next) });
    return { net: "local", action, owner: o, to, next: p.next, seed: p.pub, sig: p.sig };
  };
  const send = (req, ip = "1.2.3.4") => R.relayRescue(R.checkRequest(req), { N, rpc, key: RELAY_KEY, ip, limits });
  before(async () => {
    R = await import(pathToFileURL(path.join(__dirname, "..", "..", "worker", "relay.js")).href);
    RK = (await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "rescuekey.js")).href)).createRescueKey(ethers);
    const evm = await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "evm.js")).href);
    [owner] = await ethers.getSigners();
    const lib = async (n) => (await (await ethers.getContractFactory(n)).deploy()).getAddress();
    const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: await lib("Wots"), SafeStake: await lib("SafeStake") } });
    address = await (await F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0)).getAddress();
    me = evm.createEvmClient({ ethers, EVM: { chainId: 31337, address, v2: true }, readProvider: ethers.provider, getSigner: async () => owner });
    N = { chainId: 31337, safe: address };
    rpc = (m, p) => ethers.provider.send(m, p);
    store = {}; limits = { ok: async (k, max) => (store[k] || 0) < max, add: async (k) => { store[k] = (store[k] || 0) + 1; } };
    words = RK.newWords();
    fresh = ethers.Wallet.createRandom().address;
    await me.ops.create({ kind: "gentle" }); await me.ops.deposit(1e9);
    await me.ops.proposeChange({ kind: "SetRescueKey", value: RK.setupFingerprint(words, 31337, address) });
    await time.increase(7 * DAY);
    await me.ops.applyChange(owner.address, (await me.fetchVault(owner.address)).changes[0].id);
  });

  it("knows its own address from its key", () => {
    expect(R.relayAddress(RELAY_KEY).toLowerCase()).to.equal(new ethers.Wallet(RELAY_KEY).address.toLowerCase());
  });

  it("verifies a signature exactly as the contract does", async () => {
    const req = await reqFor(owner.address, 1, fresh), roles = await me.roles.fetch(owner.address);
    const digest = await me.roles.digest(owner.address, 1, fresh, req.next);
    expect(R.wotsFingerprint(digest, req.seed, req.sig)).to.equal(roles.rescueKey.toLowerCase());
  });

  it("refuses malformed requests", () => {
    expect(() => R.checkRequest({ action: 3 })).to.throw();
    expect(() => R.checkRequest({ action: 1, owner: owner.address, to: ethers.ZeroAddress, next: ethers.ZeroHash, seed: ethers.ZeroHash, sig: [] })).to.throw();
  });

  it("refuses a forged signature or a changed destination before spending anything", async () => {
    const before = await ethers.provider.getBalance(R.relayAddress(RELAY_KEY));
    const req = await reqFor(owner.address, 1, fresh);
    const forged = { ...req, sig: [...req.sig] }; forged.sig[5] = ethers.keccak256(forged.sig[5]);
    let e1; try { await send(forged); } catch (e) { e1 = e; }
    expect(e1.message).to.match(/doesn't check out/);
    let e2; try { await send({ ...req, to: ethers.Wallet.createRandom().address }); } catch (e) { e2 = e; }
    expect(e2.message).to.match(/doesn't check out/);
    expect(await ethers.provider.getBalance(R.relayAddress(RELAY_KEY))).to.equal(before);
    expect(Object.keys(store)).to.have.length(0); // nothing counted against the Safe
  });

  it("sends a real rescue and pays its fee; the Safe goes only where the signature says", async () => {
    const relayer = R.relayAddress(RELAY_KEY), before = await ethers.provider.getBalance(relayer);
    const { hash } = await send(await reqFor(owner.address, 1, fresh));
    const rc = await ethers.provider.getTransactionReceipt(hash);
    expect(rc.status).to.equal(1);
    expect(rc.to.toLowerCase()).to.equal(address.toLowerCase());
    const r = await me.roles.fetch(owner.address);
    expect(r.rescueTo.equals(fresh)).to.equal(true);
    expect(await ethers.provider.getBalance(relayer)).to.be.lessThan(before);
    expect(store[`safe:31337:${owner.address.toLowerCase()}`]).to.equal(1);
  });

  it("refuses a second move while one is waiting, and relays a Cancel signed by the key", async () => {
    let e; try { await send(await reqFor(owner.address, 1, ethers.Wallet.createRandom().address)); } catch (x) { e = x; }
    expect(e.message).to.match(/already moving/);
    const { hash } = await send(await reqFor(owner.address, 2, ethers.ZeroAddress));
    expect((await ethers.provider.getTransactionReceipt(hash)).status).to.equal(1);
    expect((await me.roles.fetch(owner.address)).rescueReadyAt).to.equal(null);
  });

  it("stops after its per-Safe limit", async () => {
    let e; try { await send(await reqFor(owner.address, 1, fresh)); } catch (x) { e = x; }
    expect(e.status).to.equal(429);
  });

  it("refuses moving into a wallet that already has a Safe", async () => {
    store = {}; limits.ok = async (k, max) => (store[k] || 0) < max;
    let e; try { await send(await reqFor(owner.address, 1, owner.address)); } catch (x) { e = x; }
    expect(e.message).to.match(/new wallet/);
  });
  it("without the new wallet's signed yes, or with someone else's, it starts the move but can't finish it", async () => {
    const snap = await ethers.provider.send("evm_snapshot", []);
    store = {};
    const w = ethers.Wallet.createRandom(), other = ethers.Wallet.createRandom();
    const bad = await me.roles.acceptSig(owner.address, other, w.address);
    expect((await send({ ...(await reqFor(owner.address, 1, w.address)), accept: bad })).accepted).to.equal(false);
    await time.increase(7 * DAY + 60);
    let e; try { await R.relayFinish(owner.address, { N, rpc, key: RELAY_KEY }); } catch (x) { e = x; }
    expect(e, "finished without the new wallet's yes").to.not.equal(undefined);
    expect((await me.fetchVault(owner.address)).balance).to.equal(1e9);
    await ethers.provider.send("evm_revert", [snap]);
  });
  it("finishes a move only once its 7 days are over, and only to the wallet the key named", async () => {
    store = {};
    const w = ethers.Wallet.createRandom(), to = w.address; // a new phone: no coins, it only signs
    const req = await reqFor(owner.address, 1, to), accept = await me.roles.acceptSig(owner.address, w, to);
    expect((await send({ ...req, accept })).accepted).to.equal(true);
    let e; try { await R.relayFinish(owner.address, { N, rpc, key: RELAY_KEY }); } catch (x) { e = x; }
    expect(e.status).to.equal(409);
    await time.increase(7 * DAY + 60);
    const { hash } = await R.relayFinish(owner.address, { N, rpc, key: RELAY_KEY });
    expect((await ethers.provider.getTransactionReceipt(hash)).status).to.equal(1);
    expect(await me.fetchVault(owner.address)).to.equal(null);
    expect((await me.fetchVault(to)).balance).to.equal(1e9);
    let e2; try { await R.relayFinish(owner.address, { N, rpc, key: RELAY_KEY }); } catch (x) { e2 = x; }
    expect(e2.message).to.match(/No Safe|Nothing is moving/);
  });

});
