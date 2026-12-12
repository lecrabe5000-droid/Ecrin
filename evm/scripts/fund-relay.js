// Tops up the Safe v2 rescue relay (worker/relay.js) with test ETH from the testnet deployer. TEST networks only.
// RELAY = the relay's public address (the live server shows it); AMOUNT = test ETH to reach (default 0.05).
// Sends only what's missing to reach AMOUNT, and never more than 0.1 per network per run.
const { ethers, network } = require("hardhat");
const path = require("path");

async function main() {
  const { EVM_NETS } = await import(path.join(__dirname, "..", "..", "app", "config-evm.js"));
  const cfg = Object.values(EVM_NETS).find((n) => n.hardhat === network.name);
  if (!cfg || cfg.real) throw new Error(`${network.name} isn't a test network`);
  const to = ethers.getAddress(String(process.env.RELAY || "").trim());
  const want = ethers.parseEther(process.env.AMOUNT || "0.05"), cap = ethers.parseEther("0.1");
  const have = await ethers.provider.getBalance(to);
  if (have >= want) return console.log(`${network.name}: the relay already has ${ethers.formatEther(have)} test ETH.`);
  const send = want - have > cap ? cap : want - have;
  const [deployer] = await ethers.getSigners();
  const left = await ethers.provider.getBalance(deployer.address);
  if (left < send + ethers.parseEther("0.005")) throw new Error(`${network.name}: the deployer has only ${ethers.formatEther(left)} test ETH.`);
  const tx = await deployer.sendTransaction({ to, value: send });
  await tx.wait();
  console.log(`${network.name}: sent ${ethers.formatEther(send)} test ETH to the relay (${tx.hash}).`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
