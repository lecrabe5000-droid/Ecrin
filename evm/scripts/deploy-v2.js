// Deploys Safe v2 (EcrinSafe and its libraries: Wots, SafeStake, SafeRules) to a TEST network and records it in
// app/deployments-evm-v2.js: the app opens new test Safes there (Testnet mode); v1 Safes are untouched.
//   npx hardhat run scripts/deploy-v2.js --network baseSepolia
// Refuses every real network: Safe v2 reaches mainnet only through its own, confirmed workflow (phase 5).
const { ethers, network } = require("hardhat");
const fs = require("fs"), path = require("path");

const OUT = path.join(__dirname, "..", "..", "app", "deployments-evm-v2.js");
const LOCATOR = ["function lido() view returns (address)", "function withdrawalQueue() view returns (address)"];
const QUEUE = ["function WSTETH() view returns (address)", "function STETH() view returns (address)"];

const read = () => { try { const t = fs.readFileSync(OUT, "utf8"); return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch { return {}; } };

async function main() {
  const { EVM_NETS, EVM_MAIN } = await import(path.join(__dirname, "..", "..", "app", "config-evm.js"));
  if (Object.values(EVM_MAIN).some((n) => n.hardhat === network.name)) throw new Error(`${network.name} is a real network: Safe v2 goes to test networks only in this phase.`);
  // "localhost" is a local test chain (npx hardhat node), for trying the scripts before a real test network.
  const cfg = network.name === "localhost" ? { name: "Local", net: "chain", unit: "ETH", explorer: "" } : Object.values(EVM_NETS).find((n) => n.hardhat === network.name);
  if (!cfg || cfg.real) throw new Error(`${network.name} isn't one of the test networks in app/config-evm.js`);
  const have = read()[network.name];
  if (have && process.env.REDEPLOY !== "1") { console.log(`Safe v2 already on ${network.name} at ${have.address}; skipping (REDEPLOY=1 replaces it).`); return; }
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployer key. Set the EVM_DEPLOYER_KEY secret.");

  let lidoArgs = [ethers.ZeroAddress, ethers.ZeroAddress, ethers.ZeroAddress];
  if (cfg.lidoLocator) {
    const loc = new ethers.Contract(cfg.lidoLocator, LOCATOR, ethers.provider);
    const [lido, queue] = await Promise.all([loc.lido(), loc.withdrawalQueue()]);
    const q = new ethers.Contract(queue, QUEUE, ethers.provider);
    const [wst, st] = await Promise.all([q.WSTETH(), q.STETH()]);
    if (st.toLowerCase() !== lido.toLowerCase()) throw new Error(`Lido's withdrawal queue ${queue} doesn't point at stETH ${lido}`);
    lidoArgs = [lido, wst, queue];
  }
  const feeBps = lidoArgs[0] === ethers.ZeroAddress ? 0 : 500;
  const bal = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer ${deployer.address} has ${ethers.formatEther(bal)} ${cfg.unit} on ${network.name}`);

  // Start from the last MINED transaction count, so a transaction stuck from an earlier run is replaced rather than
  // queued behind; Polygon Amoy also refuses tips under about 25 gwei, so it gets 30.
  let nonce = await ethers.provider.getTransactionCount(deployer.address, "latest");
  const fee = await ethers.provider.getFeeData();
  const tip = network.name === "polygonAmoy" ? ethers.parseUnits("30", "gwei") : (fee.maxPriorityFeePerGas || 0n);
  const fees = fee.maxFeePerGas ? { maxPriorityFeePerGas: tip, maxFeePerGas: fee.maxFeePerGas * 2n + tip } : { gasPrice: (fee.gasPrice * 3n) / 2n };
  const deploy = async (name, opts, ...args) => {
    const F = await ethers.getContractFactory(name, opts);
    // Some servers (Polygon Amoy) under-estimate what storing a large contract costs: 30% more than the estimate.
    const est = await ethers.provider.estimateGas({ ...(await F.getDeployTransaction(...args)), from: deployer.address });
    const gasLimit = (est * 13n) / 10n;
    let ov = { ...fees };
    // Never ask for a fee cap the wallet can't cover (the cap counts in full, though the fee charged is usually far
    // lower): cap it at what 90% of the balance pays for, as long as that still covers the current base fee and tip.
    if (ov.maxFeePerGas) {
      const afford = ((await ethers.provider.getBalance(deployer.address)) * 9n) / 10n / gasLimit;
      const base = (await ethers.provider.getBlock("latest")).baseFeePerGas || 0n;
      if (afford < base + ov.maxPriorityFeePerGas) throw new Error(`Not enough ${cfg.unit} on ${network.name} to deploy ${name} now: send some test ${cfg.unit} to ${deployer.address}.`);
      if (ov.maxFeePerGas > afford) ov.maxFeePerGas = afford;
    }
    const c = await F.deploy(...args, { nonce: nonce++, gasLimit, ...ov });
    const rc = await c.deploymentTransaction().wait(network.name === "localhost" ? 1 : 2); // a local chain only mines when asked
    console.log(`${name} at ${await c.getAddress()} (gas ${rc.gasUsed}, tx ${rc.hash})`);
    return { c, rc };
  };
  const wots = await deploy("Wots", {});
  const stake = await deploy("SafeStake", {});
  const rules = await deploy("SafeRules", {});
  const libraries = { Wots: await wots.c.getAddress(), SafeStake: await stake.c.getAddress(), SafeRules: await rules.c.getAddress() };
  const safe = await deploy("EcrinSafe", { libraries }, ...lidoArgs, feeBps);
  const address = await safe.c.getAddress();
  if ((await safe.c.safeCount()) !== 0n) throw new Error("Unexpected Safe on a fresh contract");

  const all = read();
  all[network.name] = { address, fromBlock: safe.rc.blockNumber, v: 8, libraries, args: [...lidoArgs, feeBps], staking: !!cfg.lidoLocator };
  fs.writeFileSync(OUT, `// Safe v2 on test networks (phase 2), written by the deploy-evm-v2 workflow (evm/scripts/deploy-v2.js).
// The app opens new test Safes on these (Testnet mode); v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = ${JSON.stringify(all, null, 2)};
`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Safe v2 on ${cfg.name} ${cfg.net}\n\nEcrinSafe [\`${address}\`](${cfg.explorer}/address/${address}) · Wots \`${libraries.Wots}\` · SafeStake \`${libraries.SafeStake}\` · SafeRules \`${libraries.SafeRules}\`\n\n`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
