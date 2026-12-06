// Deploys the Tron Safe (contracts/EcrinVaultTron.sol, compiled by hardhat) and records it in app/deployments-tron.js.
// TRON_NET=nile (test) or mainnet. The deployer is DEPLOYER_KEY (the testnet key on Nile, MAINNET_DEPLOYER_KEY on
// mainnet), the same secp256k1 key as on the Ethereum-style networks, so it has a Tron address of its own.
// Mainnet runs only from the deploy-tron workflow with "TRON" typed to confirm (CONFIRM_MAINNET).
// Callers pay their own energy (userFeePercentage 100): the deployer never pays for other people's transactions.
const fs = require("fs");
const path = require("path");
const { TronWeb } = require("tronweb");

const NETS = {
  nile: { host: "https://nile.trongrid.io", explorer: "https://nile.tronscan.org/#/contract/", faucet: "https://nileex.io/join/getJoinPage", real: false },
  mainnet: { host: "https://api.trongrid.io", explorer: "https://tronscan.org/#/contract/", faucet: null, real: true },
};
const OUT = path.join(__dirname, "..", "..", "app", "deployments-tron.js");
const VERSION = 5;
const FEE_LIMIT_TRX = 1000; // the most this deploy may burn; it stops rather than spend more
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readOut() {
  if (!fs.existsSync(OUT)) return {};
  const t = fs.readFileSync(OUT, "utf8");
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
}
function writeOut(d) {
  fs.writeFileSync(OUT, "// Written by the deploy-tron workflow (evm/scripts/deploy-tron.js). Where the Tron Safe lives on each Tron network.\n" +
    `export const TRON_DEPLOYED = ${JSON.stringify(d, null, 2)};\n`);
}

async function main() {
  const name = process.env.TRON_NET || "nile", N = NETS[name];
  if (!N) throw new Error(`TRON_NET must be nile or mainnet, not ${name}`);
  if (N.real && process.env.CONFIRM_MAINNET !== "TRON") throw new Error("Mainnet deploys run only from the deploy-tron workflow, confirmed by typing TRON.");
  const key = (process.env.DEPLOYER_KEY || "").replace(/^0x/, "");
  if (!/^[0-9a-fA-F]{64}$/.test(key)) throw new Error("No deployer key (DEPLOYER_KEY).");
  const tw = new TronWeb({ fullHost: N.host, privateKey: key });
  const me = tw.address.fromPrivateKey(key);
  const all = readOut();
  if (all[name]?.v >= VERSION && process.env.REDEPLOY !== "1") { console.log(`Already live on Tron ${name} at ${all[name].address}; skipping.`); return; }

  // A mainnet deployer that already made a contract, with none recorded, may have deployed it in a run that failed later.
  if (N.real && !all[name] && process.env.DEPLOY_ANYWAY !== "1") {
    const r = await (await fetch(`${N.host}/v1/accounts/${me}/transactions?only_from=true&limit=200`)).json().catch(() => ({}));
    const made = (r.data || []).find((t) => t.raw_data?.contract?.[0]?.type === "CreateSmartContract");
    if (made) throw new Error(`The deployer already made a contract on Tron ${name} (transaction ${made.txID}), but no Safe is recorded. Check it on Tronscan first.`);
  }

  const balance = await tw.trx.getBalance(me);
  console.log(`Deployer ${me} has ${balance / 1e6} TRX on Tron ${name}.`);
  if (balance < 50e6) throw new Error(`Send TRX to ${me} first${N.faucet ? ` (free test TRX: ${N.faucet})` : ""}.`);

  const art = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "artifacts", "contracts", "EcrinVaultTron.sol", "EcrinVaultTron.json"), "utf8"));
  const tx = await tw.transactionBuilder.createSmartContract({
    abi: art.abi, bytecode: art.bytecode.replace(/^0x/, ""), name: "EcrinVaultTron",
    feeLimit: FEE_LIMIT_TRX * 1e6, callValue: 0, userFeePercentage: 100, originEnergyLimit: 10_000_000,
  }, tw.address.toHex(me));
  const signed = await tw.trx.sign(tx, key);
  const sent = await tw.trx.sendRawTransaction(signed);
  if (!sent.result) throw new Error(`Tron refused the deploy: ${JSON.stringify(sent).slice(0, 300)}`);
  console.log(`Sent ${signed.txID}; waiting for it to confirm…`);

  let info = {};
  for (let i = 0; i < 40 && !info.id; i++) { await sleep(3000); info = await tw.trx.getTransactionInfo(signed.txID).catch(() => ({})); }
  if (!info.id) throw new Error(`No confirmation for ${signed.txID} yet; check it on Tronscan, then record it.`);
  if (info.receipt?.result && info.receipt.result !== "SUCCESS") throw new Error(`The deploy failed on chain: ${info.receipt.result}`);
  const hex = info.contract_address, address = tw.address.fromHex(hex);
  const code = await tw.trx.getContract(address).catch(() => null);
  if (!code?.bytecode) throw new Error(`No contract at ${address} after the deploy.`);

  all[name] = { address, hex: "0x" + hex.replace(/^41/, ""), fromBlock: info.blockNumber, v: VERSION, tx: signed.txID };
  writeOut(all);
  const burned = (info.fee || 0) / 1e6, energy = info.receipt?.energy_usage_total || 0;
  console.log(`EcrinVaultTron deployed at ${address} (block ${info.blockNumber}). Energy ${energy}, ${burned} TRX burned.`);
  console.log(`${N.explorer}${address}`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
