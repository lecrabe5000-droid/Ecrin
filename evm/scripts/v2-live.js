// Safe v2 live run on a TEST network, on real clocks (phase 2). Each run looks at where the test Safe is and does
// what is due next, checking every promise on the way; run it once a day until it reports "complete":
//   day 0   open a Safe, deposit, request a withdrawal (an early payout must be refused); propose a watcher,
//           an heir and a rescue key (none may apply at once)
//   day 1   the withdrawal pays out after its 24 h; a second one is requested
//   day 7   the roles apply (the rescue key always waits a week); the watcher freezes (a payout must be refused); a real rescue request,
//           signed with a one-time hash key, freezes the old wallet and voids what it had waiting
//   day 14  the rescue finishes: a new wallet owns the Safe, every coin still inside
// The test wallets and the rescue seed are derived from the testnet deployer key; nothing here touches a real network.
//   npx hardhat run scripts/v2-live.js --network baseSepolia
const { ethers, network } = require("hardhat");
const fs = require("fs"), path = require("path");
const W = require("../test/wots");

const ZERO = ethers.ZeroAddress, DAY = 86400;
const K = { SetWatcher: 9, SetHeir: 10, SetRescueKey: 11 };
const R = { Move: 1 };
// What each test wallet gets, in the network's own coin: enough for a few transactions and a small deposit.
const GAS = { ETH: "0.004", POL: "0.15", BNB: "0.01", AVAX: "0.06", HYPE: "0.05" };
// The rollups (Base, Arbitrum, OP) cost a fraction of Ethereum: their wallets get less.
const CHEAP = new Set(["baseSepolia", "arbitrumSepolia", "optimismSepolia"]);

const lines = [];
const say = (s) => { console.log(s); lines.push(s); };
let failures = 0;
const check = (ok, what) => { say(`${ok ? "✓" : "✗"} ${what}`); if (!ok) failures++; };

async function main() {
  const { EVM_NETS } = await import(path.join(__dirname, "..", "..", "app", "config-evm.js"));
  // "localhost" is a local test chain (npx hardhat node), for trying the scripts before a real test network.
  const cfg = network.name === "localhost" ? { name: "Local", net: "chain", unit: "ETH", explorer: "" } : Object.values(EVM_NETS).find((n) => n.hardhat === network.name);
  if (!cfg || cfg.real) throw new Error(`${network.name} isn't a test network`);
  // The live run keeps testing the contracts it started on (deployments-evm-v2-live.js) while newer ones are deployed for the app.
  const pinned = path.join(__dirname, "..", "..", "app", "deployments-evm-v2-live.js");
  const t = fs.readFileSync(fs.existsSync(pinned) ? pinned : path.join(__dirname, "..", "..", "app", "deployments-evm-v2.js"), "utf8");
  const dep = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1))[network.name];
  if (!dep) throw new Error(`No Safe v2 on ${network.name} yet: run deploy-evm-v2 first.`);
  const [deployer] = await ethers.getSigners();
  const key = process.env.DEPLOYER_KEY.startsWith("0x") ? process.env.DEPLOYER_KEY : "0x" + process.env.DEPLOYER_KEY;
  const derive = (label) => ethers.keccak256(ethers.concat([key, ethers.toUtf8Bytes(label)]));
  const wallet = (label) => new ethers.Wallet(derive("ecrin v2 live " + label), ethers.provider);
  const owner = wallet("owner"), watcher = wallet("watcher"), heir = wallet("heir"), fresh = wallet("new wallet");
  const SEED = derive("ecrin v2 live rescue seed");
  const safe = (await ethers.getContractAt("EcrinSafe", dep.address)).connect(deployer);
  const as = (w) => safe.connect(w);
  const gasLog = [];
  // Public test-network servers can lag a block behind and under-estimate gas (Arbitrum adds its Ethereum fee):
  // every transaction gets 50% more gas than estimated, and waits 2 blocks before anything is checked.
  const confirmations = network.name === "localhost" ? 1 : 2;
  // Polygon Amoy ignores tips under about 25 gwei: 30 there. Each signer counts from its last MINED transaction, so
  // one stuck from an earlier run is replaced rather than queued behind.
  const nonces = {};
  const feeOv = async () => (network.name === "polygonAmoy" ? { maxPriorityFeePerGas: ethers.parseUnits("30", "gwei"), maxFeePerGas: ((await ethers.provider.getBlock("latest")).baseFeePerGas || 0n) * 2n + ethers.parseUnits("30", "gwei") } : {});
  const nextNonce = async (addr) => {
    if (nonces[addr] === undefined) nonces[addr] = await ethers.provider.getTransactionCount(addr, "latest");
    return nonces[addr]++;
  };
  const send = async (what, c, method, args = [], ov = {}) => {
    const est = await c[method].estimateGas(...args, ov);
    const from = await c.runner.getAddress();
    const tx = await c[method](...args, { ...ov, ...(await feeOv()), nonce: await nextNonce(from), gasLimit: (est * 3n) / 2n });
    console.log(`  … ${what}: sent ${tx.hash} (nonce ${tx.nonce}), waiting`);
    const rc = await tx.wait(confirmations);
    gasLog.push(`${what}: ${rc.gasUsed} gas`);
    return rc;
  };
  const refusedWith = async (p, name, what) => {
    try { await p; check(false, `${what} (it went through)`); }
    catch (e) {
      // The revert data sits in different places depending on the node; find it and decode the contract's error.
      const data = [e.data?.data, e.data, e.info?.error?.data?.data, e.info?.error?.data, e.error?.data].find((x) => typeof x === "string" && x.startsWith("0x"));
      const err = e.revert?.name || (data ? safe.interface.parseError(data)?.name : null);
      check(err === name, `${what} (${err || e.shortMessage || e.message})`);
    }
  };
  const now = BigInt((await ethers.provider.getBlock("latest")).timestamp);
  const proposeRoles = async () => {
    await send("propose a watcher", as(owner), "proposeChange", [{ kind: K.SetWatcher, value: 0, addr: watcher.address }]);
    await send("propose an heir", as(owner), "proposeChange", [{ kind: K.SetHeir, value: BigInt(90 * DAY) + (BigInt(90 * DAY) << 64n), addr: heir.address }]);
    await send("propose a rescue key", as(owner), "proposeChange", [{ kind: K.SetRescueKey, value: W.fingerprint(SEED, 0), addr: ZERO }]);
    const r = await safe.getRoles(owner.address);
    check(r.watcher === ZERO && r.heir === ZERO && r.rescueKey === ethers.ZeroHash, "watcher, heir and rescue key all wait the rule delay");
  };
  const budget = ethers.parseEther(GAS[cfg.unit]) / (CHEAP.has(network.name) ? 4n : 1n);
  const DEP = budget / 4n; // what goes into the Safe
  say(`Safe v2 live run on ${cfg.name} ${cfg.net}, contract ${dep.address}`);

  const idOld = await safe.safeOf(owner.address), idNew = await safe.safeOf(fresh.address);
  if (idOld === 0n && idNew === 0n) {
    say("Day 0: opening the test Safe");
    for (const [w, share] of [[owner, 1n], [watcher, 4n], [heir, 8n], [fresh, 4n]]) {
      const want = budget / share;
      if ((await ethers.provider.getBalance(w.address)) < want / 2n) { const rc = await (await deployer.sendTransaction({ to: w.address, value: want, ...(await feeOv()), nonce: await nextNonce(deployer.address) })).wait(confirmations); gasLog.push(`fund a test wallet: ${rc.gasUsed} gas`); }
    }
    await send("open a Safe (Gentle) with a deposit", as(owner), "createVault", [0, ZERO, 0], { value: DEP });
    await send("request a withdrawal", as(owner), "requestWithdrawal", [deployer.address, DEP / 4n]);
    const v = await safe.getVault(owner.address);
    await refusedWith(safe.executeWithdrawal.staticCall(owner.address, v[9][0].id), "TooEarly", "a payout before its 24 h is refused");
    await proposeRoles();
    say("Next: day 1 (the withdrawal is due in 24 h)");
  } else if (idOld !== 0n) {
    let v = await safe.getVault(owner.address), r = await safe.getRoles(owner.address);
    if (r.rescueReadyAt !== 0n) {
      if (now < r.rescueReadyAt) { say(`Waiting: the rescue finishes in ${((r.rescueReadyAt - now) / 3600n)} h`); }
      else {
        say("Day 14: finishing the rescue");
        const bal = v[0];
        await send("finish the rescue", safe, "finishRescue", [owner.address]);
        check(await safe.safeOf(fresh.address) === idOld, "the new wallet owns the Safe");
        check(await safe.safeOf(owner.address) === 0n, "the old wallet has no way in");
        check((await safe.getVault(fresh.address))[0] === bal, "every coin is still inside");
        await refusedWith(as(owner).requestWithdrawal.staticCall(deployer.address, 1n), "NotFound", "the old wallet can't request anything");
        say("complete");
      }
    } else if (v[10].length && v[10].every((c) => c.readyAt <= now)) {
      say("Day 7: roles, freeze and rescue");
      for (const c of v[10]) await send("apply a waiting change", safe, "applyChange", [owner.address, c.id]);
      r = await safe.getRoles(owner.address);
      check(r.watcher === watcher.address && r.heir === heir.address && r.rescueKey === W.fingerprint(SEED, 0), "the watcher, heir and rescue key applied after the rule delay");
      v = await safe.getVault(owner.address);
      if (v[9].length) {
        await send("watcher: freeze 72 h", as(watcher), "watcherFreeze", [owner.address]);
        if (v[9][0].readyAt <= now) await refusedWith(safe.executeWithdrawal.staticCall(owner.address, v[9][0].id), "Frozen", "nothing leaves during the freeze");
      }
      await refusedWith(as(heir).startClaim.staticCall(owner.address), "TooEarly", "the heir can't claim while the owner is active");
      const k = Number(r.rescueNonce), next = W.fingerprint(SEED, k + 1);
      check(W.fingerprint(SEED, k) === r.rescueKey, "the paper key matches the Safe's fingerprint");
      const digest = await safe.rescueDigest(owner.address, R.Move, fresh.address, next);
      const { pub, sig } = W.sign(SEED, k, digest);
      await send("rescue key: request a rescue (one-time hash signature)", safe, "rescue", [owner.address, R.Move, fresh.address, next, pub, sig]);
      r = await safe.getRoles(owner.address);
      check(r.rescueTo === fresh.address && r.rescueReadyAt > 0n, "the rescue is on its way, 7 days");
      check((await safe.getVault(owner.address))[9].length === 0, "everything the old wallet had waiting is void");
      await refusedWith(as(owner).requestWithdrawal.staticCall(deployer.address, 1n), "RescuePending", "the old wallet can't start anything new");
      say("Next: day 14 (the rescue finishes after 7 days)");
    } else {
      let did = false;
      // Day 0, resumed if a run stopped half-way: the three roles proposed, none applied at once.
      if (!v[10].length && r.watcher === ZERO && r.rescueKey === ethers.ZeroHash) {
        await proposeRoles();
        did = true;
      }
      // Day 1: a due withdrawal pays out exactly as asked; then a second one is queued (voided later by the rescue).
      const dueNow = v[9].filter((w) => w.readyAt <= now);
      if (dueNow.length && !(v[10].length && v[10].every((c) => c.readyAt <= now))) {
        say("Day 1: payout after the delay");
        const w = dueNow[0];
        const rc = await send("run the due withdrawal", safe, "executeWithdrawal", [owner.address, w.id]);
        // Balances read at the blocks around the payout (not "latest", which a load-balanced node can serve late), and the
        // whole fee: OP-stack networks charge an extra L1 data fee that isn't in gasUsed × gasPrice.
        const before = await ethers.provider.getBalance(deployer.address, rc.blockNumber - 1), after = await ethers.provider.getBalance(deployer.address, rc.blockNumber);
        const raw = await ethers.provider.send("eth_getTransactionReceipt", [rc.hash]), l1Fee = raw?.l1Fee ? BigInt(raw.l1Fee) : 0n;
        check(after - before + rc.gasUsed * rc.gasPrice + l1Fee === w.amount, "it paid exactly the amount asked, to the address asked");
        if ((await safe.getVault(owner.address))[9].length === 0) await send("request a second withdrawal", as(owner), "requestWithdrawal", [deployer.address, DEP / 4n]);
        say("Next: day 7 (the roles apply; a rescue key always waits a week)");
        did = true;
      }
      if (!did) say("Waiting: nothing is due yet");
    }
  } else say("complete (the Safe already belongs to the new wallet)");

  if (gasLog.length) say("Gas: " + gasLog.join(" · "));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${cfg.name} ${cfg.net}\n\n${lines.map((l) => "- " + l).join("\n")}\n\n`);
  if (failures) throw new Error(`${failures} check(s) failed on ${network.name}`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
