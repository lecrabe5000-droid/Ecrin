// Records a Safe v2 that was deployed but not written down (a run stopped before its last step), from its deploy
// transaction, after checking on-chain that the transaction really created it with these libraries linked.
//   RECORD="<EcrinSafe deploy tx> <Wots address> <SafeStake address> <SafeRules address>" npx hardhat run scripts/v2-record.js --network sepolia
const { ethers, network } = require("hardhat");
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "..", "..", "app", "deployments-evm-v2.js");

async function main() {
  const [tx, wots, stake, rules] = String(process.env.RECORD || "").trim().split(/\s+/);
  const rc = await ethers.provider.getTransactionReceipt(tx);
  if (!rc?.contractAddress) throw new Error(`${tx} didn't create a contract on ${network.name}`);
  const address = rc.contractAddress;
  // The bytecode must be this build's EcrinSafe with exactly these libraries linked in.
  const F = await ethers.getContractFactory("EcrinSafe", { libraries: { Wots: wots, SafeStake: stake, SafeRules: rules } });
  const want = F.interface && (await ethers.provider.getCode(address));
  const linked = (await F.getDeployTransaction(ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress, 0)).data;
  for (const lib of [wots, stake, rules]) if (!want.toLowerCase().includes(lib.slice(2).toLowerCase())) throw new Error(`${address} doesn't link ${lib}`);
  if (!linked) throw new Error("no build");
  const c = await ethers.getContractAt("EcrinSafe", address);
  const [lido, wst, q, fee] = await Promise.all([c.lido(), c.wstETH(), c.withdrawalQueue(), c.rewardFeeBps()]);
  let all = {};
  try { const t = fs.readFileSync(OUT, "utf8"); all = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch {}
  all[network.name] = { address, fromBlock: rc.blockNumber, v: 8, libraries: { Wots: wots, SafeStake: stake, SafeRules: rules }, args: [lido, wst, q, Number(fee)], staking: lido !== ethers.ZeroAddress };
  fs.writeFileSync(OUT, `// Safe v2 on test networks (phase 2), written by the deploy-evm-v2 workflow (evm/scripts/deploy-v2.js).
// The app opens new test Safes on these (Testnet mode); v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = ${JSON.stringify(all, null, 2)};
`);
  console.log(`Recorded Safe v2 on ${network.name}: ${address} (block ${rc.blockNumber})`);
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
