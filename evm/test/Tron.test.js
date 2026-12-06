// The Tron Safe with Tether's USDT as it behaves on Tron: transfers go through but answer `false`.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const HOUR = 3600, DAY = 86400, Gentle = 0, Strong = 1, AddTrusted = 5;
const ZERO = ethers.ZeroAddress;
const usd = (n) => ethers.parseUnits(String(n), 6);

async function deploy() {
  const [owner, guardian, bank, shop, thief] = await ethers.getSigners();
  const vault = await (await ethers.getContractFactory("EcrinVaultTron")).deploy();
  const old = await (await ethers.getContractFactory("EcrinVault")).deploy(ZERO, ZERO, ZERO, 0);
  const usdt = await (await ethers.getContractFactory("TronUsdt")).deploy();
  await usdt.mint(owner.address, usd(1000));
  for (const v of [vault, old]) await usdt.approve(v.target, ethers.MaxUint256);
  return { vault, old, usdt, owner, guardian, bank, shop, thief };
}
const ev = async (tx, vault, name) => (await (await tx).wait()).logs.map((l) => { try { return vault.interface.parseLog(l); } catch { return null; } }).find((e) => e?.name === name)?.args;
async function trust(f, v, who) {
  const { id } = await ev(v.proposeChange({ kind: AddTrusted, value: 0, addr: who }), v, "ChangeQueued");
  await time.increase(8 * DAY); await v.applyChange(f.owner.address, id);
}

describe("EcrinVaultTron (Tron USDT)", () => {
  it("the Ethereum contract can't pay out Tron's USDT: that's why the Tron version exists", async () => {
    const f = await loadFixture(deploy);
    await f.old.createVault(Gentle, ZERO, 0);
    await f.old.depositToken(f.usdt.target, usd(100));
    const { id } = await ev(f.old.requestTokenWithdrawal(f.usdt.target, f.bank.address, usd(10)), f.old, "TokenWithdrawalQueued");
    await time.increase(DAY + 1);
    await expect(f.old.executeTokenWithdrawal(f.owner.address, f.usdt.target, id)).to.be.revertedWithCustomError(f.old, "TransferFailed");
  });

  it("deposits, waits, pays out, and books every unit", async () => {
    const f = await loadFixture(deploy);
    await f.vault.createVault(Strong, f.guardian.address, 0, { value: 1_000_000n });
    await f.vault.depositToken(f.usdt.target, usd(300));
    expect(await f.usdt.balanceOf(f.vault.target)).to.equal(usd(300));
    const { id } = await ev(f.vault.requestTokenWithdrawal(f.usdt.target, f.bank.address, usd(120)), f.vault, "TokenWithdrawalQueued");
    await expect(f.vault.connect(f.thief).executeTokenWithdrawal(f.owner.address, f.usdt.target, id)).to.be.revertedWithCustomError(f.vault, "TooEarly");
    await time.increase(3 * DAY + 1);
    await expect(f.vault.connect(f.thief).executeTokenWithdrawal(f.owner.address, f.usdt.target, id)).to.emit(f.vault, "TokenSent");
    expect(await f.usdt.balanceOf(f.bank.address)).to.equal(usd(120));
    expect((await f.vault.getTokenVault(f.owner.address, f.usdt.target)).balance).to.equal(usd(180));
  });

  it("trusted sends and guardian releases pay out too", async () => {
    const f = await loadFixture(deploy);
    await f.vault.createVault(Strong, f.guardian.address, 0);
    await f.vault.depositToken(f.usdt.target, usd(300));
    await trust(f, f.vault, f.shop.address);
    await f.vault.sendTokenToTrusted(f.usdt.target, f.shop.address, usd(25));
    expect(await f.usdt.balanceOf(f.shop.address)).to.equal(usd(25));
    const { id } = await ev(f.vault.requestTokenWithdrawal(f.usdt.target, f.bank.address, usd(40)), f.vault, "TokenWithdrawalQueued");
    await f.vault.connect(f.guardian).guardianReleaseToken(f.owner.address, f.usdt.target, id);
    expect(await f.usdt.balanceOf(f.bank.address)).to.equal(usd(40));
  });

  it("a token that says it paid but moved nothing is refused, and the balance stays booked", async () => {
    const f = await loadFixture(deploy);
    await f.vault.createVault(Gentle, ZERO, 0);
    await f.vault.depositToken(f.usdt.target, usd(100));
    const { id } = await ev(f.vault.requestTokenWithdrawal(f.usdt.target, f.bank.address, usd(10)), f.vault, "TokenWithdrawalQueued");
    await time.increase(DAY + 1);
    await f.usdt.setLiar(true);
    await expect(f.vault.executeTokenWithdrawal(f.owner.address, f.usdt.target, id)).to.be.revertedWithCustomError(f.vault, "TransferFailed");
    await f.usdt.setLiar(false);
    await f.vault.executeTokenWithdrawal(f.owner.address, f.usdt.target, id);
    expect(await f.usdt.balanceOf(f.bank.address)).to.equal(usd(10));
  });

  it("TRX works like ETH, and staking is off", async () => {
    const f = await loadFixture(deploy);
    await f.vault.createVault(Gentle, ZERO, 0, { value: 5_000_000n });
    expect(await f.vault.available(f.owner.address)).to.equal(5_000_000n);
    await expect(f.vault.stakeEth(1)).to.be.revertedWithCustomError(f.vault, "StakingOff");
    expect(await f.vault.rewardFeeBps()).to.equal(0n);
  });
});
