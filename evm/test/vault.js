// The Safe contract the shared tests run against: EcrinVault (v1), the Tron version with VAULT=EcrinVaultTron, or the
// Safe v2 with VAULT=EcrinSafe (its libraries are deployed and linked first).
const { ethers } = require("hardhat");
const NAME = process.env.VAULT || "EcrinVault";
const V2_LIBS = ["Wots", "SafeStake", "SafeRules"];
const v2Libs = async () => Object.fromEntries(await Promise.all(V2_LIBS.map(async (n) => [n, await (await (await ethers.getContractFactory(n)).deploy()).getAddress()])));
const vaultFactory = async () => ethers.getContractFactory(NAME, NAME === "EcrinSafe" ? { libraries: await v2Libs() } : {});
module.exports.v2Libs = v2Libs;
module.exports.NAME = NAME;
module.exports.vaultFactory = vaultFactory;
module.exports.deployVault = async () => {
  const F = await vaultFactory();
  return NAME === "EcrinVaultTron" ? F.deploy() : F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0);
};
/** A Safe v2 without staking. */
module.exports.deployV2 = async () => {
  const F = await ethers.getContractFactory("EcrinSafe", { libraries: await v2Libs() }), Z = ethers.ZeroAddress;
  return F.deploy(Z, Z, Z, 0);
};
