// Tries the Tron Safe for real on Nile with the deployer's own test TRX and USDT. Safe to run again and again:
// - first run: opens a Gentle Safe, deposits, checks Tron's clock counts in seconds (a 24 h delay must be ~86 400 s
//   away), checks an early payout is refused, cancels one withdrawal and leaves one TRX and one USDT withdrawal queued;
// - a run 24 h later pays those out and checks the coins really arrived (Tron USDT's "false" answer included).
const fs = require("fs");
const path = require("path");
const { TronWeb } = require("tronweb");
const { Interface } = require("ethers");

const HOST = "https://nile.trongrid.io", USDT = "TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const art = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "artifacts", "contracts", "EcrinVaultTron.sol", "EcrinVaultTron.json"), "utf8"));
const I = new Interface(art.abi);
const E = new Interface(["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"]);
let ok = true;
const check = (cond, what) => { console.log(`${cond ? "✓" : "✗"} ${what}`); if (!cond) ok = false; };

async function main() {
  const t = fs.readFileSync(path.join(__dirname, "..", "..", "app", "deployments-tron.js"), "utf8");
  const dep = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)).nile;
  if (!dep) throw new Error("No Tron Safe recorded for Nile yet.");
  const key = (process.env.DEPLOYER_KEY || "").replace(/^0x/, "");
  const tw = new TronWeb({ fullHost: HOST, privateKey: key });
  const me = tw.address.fromPrivateKey(key), me20 = "0x" + tw.address.toHex(me).slice(2);
  const usdt20 = "0x" + tw.address.toHex(USDT).slice(2);

  async function view(to, iface, fn, args = []) {
    let r;
    try { r = await tw.transactionBuilder.triggerConstantContract(to, "", { rawParameter: "", input: iface.encodeFunctionData(fn, args).slice(2) }, [], me); }
    catch (e) { return { error: String(e?.message || e) }; } // TronWeb throws when the contract refuses
    if (!r.result?.result) return { error: r.result?.message ? Buffer.from(r.result.message, "hex").toString() : "refused" };
    const out = "0x" + (r.constant_result?.[0] || "");
    try { return { value: iface.decodeFunctionResult(fn, out) }; } catch { return { error: "reverted " + out.slice(0, 10) }; }
  }
  async function send(to, iface, fn, args = [], callValue = 0) {
    const r = await tw.transactionBuilder.triggerSmartContract(to, "", { feeLimit: 200e6, callValue, input: iface.encodeFunctionData(fn, args).slice(2) }, [], me);
    const s = await tw.trx.sign(r.transaction, key);
    const sent = await tw.trx.sendRawTransaction(s);
    if (!sent.result) throw new Error(`${fn} refused: ${JSON.stringify(sent).slice(0, 200)}`);
    let info = {};
    for (let i = 0; i < 30 && !info.id; i++) { await sleep(3000); info = await tw.trx.getTransactionInfo(s.txID).catch(() => ({})); }
    const good = info.receipt?.result === "SUCCESS";
    console.log(`  ${fn}: ${good ? "ok" : "FAILED " + (info.receipt?.result || "no receipt")} (energy ${info.receipt?.energy_usage_total || 0}, ${(info.fee || 0) / 1e6} TRX)`);
    if (!good) throw new Error(`${fn} failed on chain`);
    return info;
  }
  const vaultOf = async () => (await view(dep.address, I, "getVault", [me20])).value;

  console.log(`Safe ${dep.address}, deployer ${me}, ${(await tw.trx.getBalance(me)) / 1e6} TRX`);
  const has = (await view(dep.address, I, "hasVault", [me20])).value?.[0];
  if (!has) await send(dep.address, I, "createVault", [0, "0x0000000000000000000000000000000000000000", 0], 2e6);
  check((await view(dep.address, I, "hasVault", [me20])).value?.[0] === true, "the Safe exists");

  // Pay out whatever has matured (from an earlier run).
  let v = await vaultOf();
  const now = Math.floor(Date.now() / 1000);
  for (const w of v.withdrawals.filter((w) => Number(w.readyAt) <= now)) {
    // The fee for this call comes out of the same account, so judge by the Safe's books and the internal transfer.
    const b0 = (await vaultOf()).balance;
    const info = await send(dep.address, I, "executeWithdrawal", [me20, w.id]);
    const moved = (info.internal_transactions || []).some((x) => (x.callValueInfo || []).some((c) => BigInt(c.callValue || 0) === w.amount));
    check(b0 - (await vaultOf()).balance === w.amount && moved, `TRX withdrawal #${w.id} paid out after its delay`);
  }
  const tv = (await view(dep.address, I, "getTokenVault", [me20, usdt20])).value;
  for (const w of (tv?.withdrawals || []).filter((w) => Number(w.readyAt) <= now)) {
    const b0 = (await view(USDT, E, "balanceOf", [me20])).value[0];
    await send(dep.address, I, "executeTokenWithdrawal", [me20, usdt20, w.id]);
    const b1 = (await view(USDT, E, "balanceOf", [me20])).value[0];
    check(b1 - b0 === w.amount, `USDT withdrawal #${w.id} paid out in full (Tron USDT's "false" answer handled)`);
  }

  // Deposit, then check the clock and the delay.
  const bal0 = (await vaultOf()).balance;
  await send(dep.address, I, "deposit", [], 1e6);
  check((await vaultOf()).balance - bal0 === 1_000_000n, "a 1 TRX deposit is booked exactly");
  await send(dep.address, I, "requestWithdrawal", [me20, 300_000]);
  v = await vaultOf();
  const w = v.withdrawals[v.withdrawals.length - 1], wait = Number(w.readyAt) - Math.floor(Date.now() / 1000);
  check(wait > 86_000 && wait <= 86_400, `the 24 h delay is counted in seconds (${wait} s to go)`);
  const early = await view(dep.address, I, "executeWithdrawal", [me20, w.id]);
  check(!!early.error, "paying it out early is refused");
  await send(dep.address, I, "cancelWithdrawal", [w.id]);
  check(!(await vaultOf()).withdrawals.some((x) => x.id === w.id), "the owner can cancel it");
  if ((await vaultOf()).withdrawals.length < 2) await send(dep.address, I, "requestWithdrawal", [me20, 200_000]);
  console.log("  left a TRX withdrawal queued: run this again in 24 h to see it paid out");

  // USDT, if the deployer has test USDT (the Nile faucet gives some).
  const usd = (await view(USDT, E, "balanceOf", [me20])).value?.[0] || 0n;
  if (usd >= 2_000_000n) {
    await send(USDT, E, "approve", [dep.hex, 2_000_000]);
    const t0 = (await view(dep.address, I, "getTokenVault", [me20, usdt20])).value?.[0] || 0n;
    await send(dep.address, I, "depositToken", [usdt20, 2_000_000]);
    const t1 = (await view(dep.address, I, "getTokenVault", [me20, usdt20])).value[0];
    check(t1 - t0 === 2_000_000n, "a 2 USDT deposit is booked exactly");
    await send(dep.address, I, "requestTokenWithdrawal", [usdt20, me20, 1_000_000]);
    console.log("  left a USDT withdrawal queued: run this again in 24 h to see Tron USDT paid out");
  } else console.log(`  no test USDT on ${me} (has ${Number(usd) / 1e6}); the Nile faucet gives some. USDT part skipped.`);

  if (!ok) throw new Error("Some checks failed (see ✗ above).");
  console.log("All checks passed.");
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
