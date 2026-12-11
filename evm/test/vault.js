// The Safe contract the shared tests run against: EcrinVault (v1), the Tron version with VAULT=EcrinVaultTron, or the
// Safe v2 with VAULT=EcrinSafe (its two libraries are deployed and linked first).
const { ethers } = require("hardhat");
const NAME = process.env.VAULT || "EcrinVault";
const vaultFactory = async () => {
  if (NAME !== "EcrinSafe") return ethers.getContractFactory(NAME);
  const lib = async (n) => (await (await ethers.getContractFactory(n)).deploy()).getAddress();
  return ethers.getContractFactory(NAME, { libraries: { Wots: await lib("Wots"), SafeStake: await lib("SafeStake") } });
};
module.exports.NAME = NAME;
module.exports.vaultFactory = vaultFactory;
module.exports.deployVault = async () => {
  const F = await vaultFactory();
  return NAME === "EcrinVaultTron" ? F.deploy() : F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0);
};
