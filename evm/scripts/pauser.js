// The deposit brake's holder (pauser) on one network: shows it, or offers it to a multisig.
//   PAUSER_ACTION=status  npx hardhat run scripts/pauser.js --network base     (read only, no key needed)
//   PAUSER_ACTION=propose PAUSER_NEXT=0x<Safe multisig> npx hardhat run scripts/pauser.js --network base
//   PAUSER_ACTION=pause    npx hardhat run scripts/pauser.js --network base     (stops NEW deposits; unpause opens them again)
// "propose" is step one of two: the multisig then calls acceptPauser() itself (a transaction in the Safe app), so a
// typo can never hand the brake to a wrong address. The brake only stops NEW deposits; it can never move or hold money.
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const net = hre.network.name, action = process.env.PAUSER_ACTION || "status";
  const t = fs.readFileSync(path.join(__dirname, "../../app/deployments-evm.js"), "utf8");
  const d = process.env.PAUSER_CONTRACT ? { address: process.env.PAUSER_CONTRACT } : JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1))[net]; // override: tests
  if (!d?.address) { console.log(`${net}: no Ecrin Safe contract`); return; }
  const v = await hre.ethers.getContractAt("EcrinVault", d.address);
  const [pauser, pending, paused] = await Promise.all([v.pauser(), v.pendingPauser(), v.depositsPaused()]);
  const kind = async (a) => (a === hre.ethers.ZeroAddress ? "none" : (await hre.ethers.provider.getCode(a)) === "0x" ? "a plain key" : "a contract (multisig)");
  console.log(`${net} ${d.address}: pauser ${pauser} (${await kind(pauser)}), offered to ${pending} (${await kind(pending)}), deposits ${paused ? "PAUSED" : "open"}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| ${net} | \`${pauser}\` (${await kind(pauser)}) | \`${pending}\` | ${paused ? "paused" : "open"} |\n`);
  // The fee address (only on contracts with staking fees, e.g. HyperEVM): shown, and offered the same way with PAUSER_ROLE=fee
  let fee = null; try { fee = await Promise.all([v.feeTo(), v.pendingFeeTo()]); } catch (_) {}
  if (fee) console.log(`${net}: fee address ${fee[0]} (${await kind(fee[0])}), offered to ${fee[1]}`);
  if (action === "pause" || action === "unpause") {
    const want = action === "pause";
    if (paused === want) { console.log(`${net}: deposits are already ${want ? "paused" : "open"}; nothing sent`); return; }
    const [me] = await hre.ethers.getSigners();
    if (!me) throw new Error("No deployer key (MAINNET_DEPLOYER_KEY)");
    if (pauser.toLowerCase() !== me.address.toLowerCase()) throw new Error(`${me.address} doesn't hold the brake on ${net} (it's ${pauser}); nothing sent`);
    const [gas, f, bal] = await Promise.all([v.setDepositsPaused.estimateGas(want), hre.ethers.provider.getFeeData(), hre.ethers.provider.getBalance(me.address)]);
    // Ethereum: the usual tip (1 gwei) can be ten times the network fee itself on a quiet day. A small one is mined within a few blocks.
    const over = {};
    if (net === "ethereum") {
      const base = (await hre.ethers.provider.getBlock("latest")).baseFeePerGas, tip = 100000000n; // 0.1 gwei
      over.maxFeePerGas = base * 2n + tip; over.maxPriorityFeePerGas = tip;
    }
    const need = (gas * (over.maxFeePerGas || f.maxFeePerGas || f.gasPrice || 0n) * 12n) / 10n;
    if (bal < need) throw new Error(`Not enough for the fee on ${net}: ${me.address} has ${hre.ethers.formatEther(bal)}, it needs about ${hre.ethers.formatEther(need)}; nothing sent`);
    const tx = await v.setDepositsPaused(want, over); console.log(`${net}: sent ${tx.hash}`); await tx.wait(1, 600000);
    if ((await v.depositsPaused()) !== want) throw new Error(`${net}: sent (${tx.hash}), but the contract still says ${want ? "open" : "paused"}. Check it.`);
    console.log(`${net}: new deposits are now ${want ? "PAUSED" : "open"} (tx ${tx.hash}). Withdrawals, cancels and rules work as before.`);
    return;
  }
  if (action !== "propose") return;
  const role = process.env.PAUSER_ROLE === "fee" ? "fee" : "pauser";
  if (role === "fee" && !fee) { console.log(`${net}: this contract has no fee address; nothing to hand over`); return; }

  const next = process.env.PAUSER_NEXT || "";
  if (!hre.ethers.isAddress(next) || next === hre.ethers.ZeroAddress) throw new Error("PAUSER_NEXT must be the multisig's address");
  // A multisig is a contract. A plain key here would put the brake back in one person's hands.
  if ((await hre.ethers.provider.getCode(next)) === "0x") throw new Error(`${next} has no code on ${net}: create the Safe multisig on this network first`);
  const [me] = await hre.ethers.getSigners();
  const [holder, offered] = role === "fee" ? fee : [pauser, pending], fn = role === "fee" ? "acceptFeeTo" : "acceptPauser";
  if (holder.toLowerCase() !== me.address.toLowerCase()) throw new Error(`The deployer ${me.address} doesn't hold the ${role} role on ${net} (it's ${holder}); nothing to hand over`);
  if (offered.toLowerCase() === next.toLowerCase()) { console.log(`${net}: ${role} already offered to ${next}; accept it from the multisig`); return; }
  const tx = role === "fee" ? await v.proposeFeeTo(next) : await v.proposePauser(next);
  await tx.wait();
  console.log(`${net}: ${role} offered to ${next} (tx ${tx.hash}). Next: in the Safe app on ${net}, call ${fn}() on ${d.address}.`);
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
