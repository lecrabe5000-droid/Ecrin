// The Safe contract the shared tests run against: EcrinVault, or the Tron version with VAULT=EcrinVaultTron.
const { ethers } = require("hardhat");
const NAME = process.env.VAULT || "EcrinVault";
module.exports.deployVault = async () => {
  const F = await ethers.getContractFactory(NAME);
  return NAME === "EcrinVaultTron" ? F.deploy() : F.deploy(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0);
};
