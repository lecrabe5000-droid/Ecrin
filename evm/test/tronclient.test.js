// The wallet's Tron Safe path: app/evm.js in Tron mode (6 decimals, T… addresses, calls sent through sendTx the way
// the Tron engine sends them) against EcrinVaultTron and a USDT that answers false, on Hardhat's chain.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const path = require("path");
const { pathToFileURL } = require("url");
const { TronWeb } = require("tronweb");

const T = (h) => TronWeb.address.fromHex("41" + h.slice(2).toLowerCase());
const toHex = (a) => (/^0x/.test(a) ? a : "0x" + TronWeb.address.toHex(a).slice(2));

describe("Tron Safe through the wallet client", () => {
  let client, owner, bank, usdt, vault, sent;
  before(async () => {
    const mod = await import(pathToFileURL(path.join(__dirname, "..", "..", "app", "evm.js")).href);
    [owner, bank] = await ethers.getSigners();
    vault = await (await ethers.getContractFactory("EcrinVaultTron")).deploy();
    usdt = await (await ethers.getContractFactory("TronUsdt")).deploy();
    await usdt.mint(owner.address, 50_000_000n);
    sent = [];
    const sendTx = async (t) => { sent.push(t); const r = await (await owner.sendTransaction({ to: t.to, data: t.data, value: t.value || 0n })).wait(); return r.hash; };
    client = mod.createEvmClient({ ethers, EVM: { chainId: 31337, address: vault.target, decimals: 6, toHex, show: T, sendTx }, readProvider: ethers.provider, getSigner: async () => ({ getAddress: async () => T(owner.address) }) });
  });

  it("opens a Safe and books TRX in the app's units (1e9 per coin), sending sun on chain", async () => {
    await client.ops.create({ kind: "gentle" });
    await client.ops.deposit(2.5e9); // 2.5 TRX
    expect(sent.at(-1).value).to.equal(2_500_000n); // sun
    expect(await ethers.provider.getBalance(vault.target)).to.equal(2_500_000n);
    const v = await client.fetchVault(T(owner.address));
    expect(v.balance).to.equal(2.5e9);
    expect(String(v.owner)).to.equal(T(owner.address));
  });

  it("takes and shows T… addresses, and the delay counts", async () => {
    await client.ops.requestWithdrawal(T(bank.address), 1e9);
    const v = await client.fetchVault(T(owner.address));
    expect(String(v.withdrawals[0].dest)).to.equal(T(bank.address));
    expect(v.withdrawals[0].dest.equals(bank.address)).to.equal(true);
    expect(v.available).to.equal(1.5e9);
    await time.increase(24 * 3600 + 1);
    const before = await ethers.provider.getBalance(bank.address);
    await client.ops.executeWithdrawal(T(owner.address), v.withdrawals[0].id);
    expect((await ethers.provider.getBalance(bank.address)) - before).to.equal(1_000_000n);
  });

  it("rule changes take T… addresses", async () => {
    await client.ops.proposeChange({ kind: "AddTrusted", value: T(bank.address) });
    const v = await client.fetchVault(T(owner.address));
    expect(String(v.changes[0].change.value)).to.equal(T(bank.address));
  });

  it("USDT: approve and deposit through sendTx, payout despite Tron USDT's false answer", async () => {
    const t = client.token(T(usdt.target));
    await t.ops.deposit(10_000_000);
    expect(sent.at(-2).to.toLowerCase()).to.equal(usdt.target.toLowerCase()); // the approval went to USDT
    expect((await t.fetch(T(owner.address))).balance).to.equal(10_000_000);
    await t.ops.requestWithdrawal(T(bank.address), 4_000_000);
    await time.increase(24 * 3600 + 1);
    const w = (await t.fetch(T(owner.address))).withdrawals[0];
    await t.ops.executeWithdrawal(T(owner.address), w.id);
    expect(await usdt.balanceOf(bank.address)).to.equal(4_000_000n);
  });
});
