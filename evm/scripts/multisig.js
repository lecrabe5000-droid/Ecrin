// Ecrin's admin multisig: a standard Safe{Wallet} account (Safe 1.4.1, the canonical contracts deployed on every
// network), 2 of 3, made the same way on each network so it has the SAME address everywhere.
//   MS_ACTION=address npx hardhat run scripts/multisig.js --network base   (read only: where it is / will be)
//   MS_ACTION=create  npx hardhat run scripts/multisig.js --network base   (creates it there if it isn't yet)
// Owners and threshold come from MS_OWNERS (comma-separated, order matters for the address) and MS_THRESHOLD (2).
// The multisig only ever receives roles that can't touch anyone's money (the deposit brake, the fee address).
const hre = require("hardhat");
const fs = require("fs");

const FACTORY = "0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67"; // SafeProxyFactory 1.4.1
const SINGLETON = "0x29fcB43b46531BcA003ddC8FCB67FFE91900C762"; // SafeL2 1.4.1
const FALLBACK = "0xfd0732Dc9E303f09fCEf3a7388Ad10A83459Ec99"; // CompatibilityFallbackHandler 1.4.1
const SALT = BigInt(hre.ethers.id("Ecrin admin multisig v1")); // fixed, so every network gives the same address

async function main() {
  const { ethers } = hre, net = hre.network.name, action = process.env.MS_ACTION || "address";
  const owners = String(process.env.MS_OWNERS || "").split(",").map((x) => x.trim()).filter(Boolean);
  const threshold = Number(process.env.MS_THRESHOLD || 2);
  if (owners.length < 2 || !owners.every((a) => ethers.isAddress(a))) throw new Error("MS_OWNERS must be the owners' addresses, comma-separated");
  if (new Set(owners.map((a) => a.toLowerCase())).size !== owners.length) throw new Error("An owner is listed twice");
  if (!(threshold >= 2 && threshold <= owners.length)) throw new Error("The threshold must be at least 2 and at most the number of owners");
  for (const [n, a] of [["factory", FACTORY], ["Safe", SINGLETON], ["fallback handler", FALLBACK]]) {
    if ((await ethers.provider.getCode(a)) === "0x") throw new Error(`${net}: the canonical Safe 1.4.1 ${n} isn't deployed here`);
  }
  const safeI = new ethers.Interface(["function setup(address[] _owners,uint256 _threshold,address to,bytes data,address fallbackHandler,address paymentToken,uint256 payment,address paymentReceiver)"]);
  const init = safeI.encodeFunctionData("setup", [owners, threshold, ethers.ZeroAddress, "0x", FALLBACK, ethers.ZeroAddress, 0, ethers.ZeroAddress]);
  const factory = new ethers.Contract(FACTORY, ["function proxyCreationCode() view returns (bytes)", "function createProxyWithNonce(address,bytes,uint256) returns (address)"], ethers.provider);
  const code = ethers.concat([await factory.proxyCreationCode(), ethers.zeroPadValue(SINGLETON, 32)]);
  const salt = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ethers.keccak256(init), SALT]);
  const addr = ethers.getCreate2Address(FACTORY, salt, ethers.keccak256(code));
  const exists = (await ethers.provider.getCode(addr)) !== "0x";
  const line = `${net}: multisig ${addr} (${threshold} of ${owners.length}) ${exists ? "exists" : "not created yet"}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| ${net} | \`${addr}\` | ${exists ? "exists" : "not yet"} |\n`);
  if (action !== "create" || exists) return;

  const [me] = await ethers.getSigners();
  const tx = await factory.connect(me).createProxyWithNonce(SINGLETON, init, SALT);
  await tx.wait();
  if ((await ethers.provider.getCode(addr)) === "0x") throw new Error(`${net}: created, but not at the expected address. Stop and check tx ${tx.hash}`);
  // Read it back: the owners and threshold it actually has
  const safe = new ethers.Contract(addr, ["function getOwners() view returns (address[])", "function getThreshold() view returns (uint256)"], ethers.provider);
  const [got, th] = await Promise.all([safe.getOwners(), safe.getThreshold()]);
  console.log(`${net}: created ${addr} (tx ${tx.hash}): owners ${got.join(", ")}, ${th} needed`);
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
