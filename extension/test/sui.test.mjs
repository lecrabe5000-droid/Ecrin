// Sui: the same phrase gives the same address as Sui's own SDK, transfers lay out the bytes Sui expects (checked
// against real testnet transactions and simulations), and signatures verify for the account's own key.
import assert from "node:assert/strict";
import { mnemonicToSeedSync } from "@scure/bip39";
import { ed25519 } from "@noble/curves/ed25519";
import { blake2b } from "@noble/hashes/blake2b";
import { slip10 } from "../src/keyring.js";
import { suiAddress, normAddr, transfer, signTx, txDigest, typeTag, SUI_COIN, SUI } from "../src/sui.js";

// Sui TypeScript SDK test vector (ed25519 keypair from mnemonic, m/44'/784'/0'/0'/0')
const m = "film crazy soon outside stand loop subway crumble thrive popular green nuclear struggle pistol arm wife phrase warfare march wheat nephew ask sunny firm";
const priv = slip10(mnemonicToSeedSync(m), "m/44'/784'/0'/0'/0'"), me = suiAddress(ed25519.getPublicKey(priv));
assert.equal(me, "0xa2d14fad60c56049ecf75246a481934691214ce413e6a8ae2fe6834c173a6133");

assert.equal(normAddr("0x2"), "0x" + "0".repeat(63) + "2");
assert.equal(normAddr("0xZZ"), null); assert.equal(normAddr("T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb"), null);
assert.equal(SUI.usdc, "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC");

const hex = (u8) => Buffer.from(u8).toString("hex"), to = "0x" + "ab".repeat(32), coin = { address: "0x" + "11".repeat(32), version: 7, digest: "11111111111111111111111111111111" };
// SUI paid with coins: split from the gas coin, transfer; no expiry
const t1 = transfer({ sender: me, to, type: SUI_COIN, amount: 1_250_000_000n, useGas: true, gas: { payment: [coin], price: 1000n, budget: 4_000_000n } });
assert.equal(t1[0], 0); assert.equal(t1[1], 0); // V1, programmable
assert.ok(hex(t1).includes("ab".repeat(32)) && hex(t1).includes("807c814a00000000")); // receiver, 1.25e9 LE
assert.equal(t1[t1.length - 1], 0); // TransactionExpiration::None
// From the address balance: empty payment, ValidDuring with this epoch and the next, chain id and nonce (bytes as decoded from real testnet transactions)
const t2 = transfer({ sender: me, to, type: SUI_COIN, amount: 5n, fromBalance: 5n, gas: { payment: [], price: 1000n, budget: 3_000_000n, epoch: "1283", chain: "69WiPg3DAQiwdxfncX6wYQ2siKwAe6L9BZthQea3JNMD", nonce: 405692858 } });
assert.ok(hex(t2).endsWith("02010305000000000000010405000000000000000020" + "4c78adacf2a2f5ad80f27ed7d54aa69d3a78f1ca67fdef9ecf5754f5b8bb77b0" + "ba612e18"));
assert.ok(hex(t2).includes("02000500000000000000" + "00" + hex(typeTag(SUI_COIN)) + "00")); // FundsWithdrawal(5 mist of SUI, from sender)
assert.equal(hex(typeTag(SUI_COIN)), "07" + "0".repeat(63) + "2" + "03737569" + "03535549" + "00");

// Signature: flag 0 ‖ ed25519(blake2b(intent ‖ tx)) ‖ public key
const { signature, digest } = signTx(t1, priv), raw = Buffer.from(signature, "base64");
assert.equal(raw.length, 97); assert.equal(raw[0], 0);
assert.ok(ed25519.verify(raw.subarray(1, 65), blake2b(Uint8Array.of(0, 0, 0, ...t1), { dkLen: 32 }), raw.subarray(65)));
assert.equal(digest, txDigest(t1));
console.log("sui ok");

// The Safe's errors in plain words, in both ways Sui words an abort (the second one seen live on testnet).
{
  const { explainSuiSafe } = await import("../src/sui.js");
  assert.equal(explainSuiSafe("Sui would refuse this: Error in 1st command, from '0x010f::safe::create' (instruction 64), abort code: 14"), "This wallet already has a Safe on Sui.");
  assert.equal(explainSuiSafe('MoveAbort(MoveLocation { module: ModuleId { address: 0x12, name: Identifier("safe") }, function: 9 }, 7) in command 0'), "It isn't time yet.");
  assert.equal(explainSuiSafe("Sui would refuse this: InsufficientGas"), null);
}

// Each rule change encodes only its own value (a number for delays/limits, an address for guardians and trusted).
{
  const { suiEngine } = await import("../src/sui.js");
  const e = suiEngine({ acct: { sui: new Uint8Array(32).fill(7) }, dev: { suiApi: "http://127.0.0.1:9/none" }, N: { ...SUI, safe: { package: "0x2", registry: "0x3" } } });
  for (const c of [{ kind: "SetDailyLimit", value: 5 }, { kind: "SetWithdrawDelay", value: 3600 }, { kind: "AddTrusted", value: "0x" + "ab".repeat(32) }]) {
    await assert.rejects(e.propose(c), (err) => !/isn't a Sui address/.test(err.message), `${c.kind} must not fail while encoding`);
  }
}

// An Ethereum address (40 hex digits) is never taken as a Sui address: zero-padded, it would be an address nobody
// holds the key to, and the coins would be lost.
{
  const { suiEngine, SUI, fullSuiAddr } = await import("../src/sui.js");
  const eth = "0xeF28981Dc9D5D7FfF7ed8075Ad8F990d9D8C3BCB", sui = "0x" + "ab".repeat(32);
  assert.equal(fullSuiAddr(eth), false); assert.equal(fullSuiAddr(sui), true); assert.equal(fullSuiAddr("0x2"), false);
  const e = suiEngine({ acct: { sui: new Uint8Array(32).fill(7) }, dev: { suiApi: "http://127.0.0.1:9/none" }, N: { ...SUI, safe: { package: "0x2", registry: "0x3" } } });
  assert.equal(e.isAddress(eth), false); assert.equal(e.isAddress(sui), true);
  await assert.rejects(e.send("native", eth, 1), /Ethereum address, not a Sui one/);
  await assert.rejects(e.request("native", eth, 1), /full Sui address/);
  await assert.rejects(e.propose({ kind: "AddTrusted", value: eth }), /full Sui address/);
  console.log("sui: Ethereum addresses refused ✓");
}

// Sui mainnet: a Safe on an older package takes no new money and moves to the newest one first. Taking money out and
// managing it never depend on that, and money still in an older Safe is never out of sight.
{
  const { suiEngine, SUI_MAIN } = await import("../src/sui.js"), { createServer } = await import("node:http");
  const NEW = "0x" + "c1".repeat(32), OLD = "0x" + "b2".repeat(32), ad = "0x" + "ab".repeat(32), idN = "0x" + "11".repeat(32), idO = "0x" + "22".repeat(32);
  let has = {}, bal = {};
  const srv = createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)).on("end", () => {
    const { query, variables: v = {} } = JSON.parse(b); let data = {};
    if (/events\(/.test(query)) { const p = v.t.split("::")[0]; data = { events: { nodes: has[p] ? [{ contents: { json: { owner: v.s, safe: has[p], coin: { name: "0x2::sui::SUI" } } } }] : [] } }; }
    else if (/asMoveObject/.test(query)) data = { object: { asMoveObject: { contents: { json: { owner: ad, balance: String(bal[v.a] || 0), policy: { withdraw_delay: "259200", rule_delay: "604800" }, withdrawals: [], changes: [], trusted: [] } } } } };
    r.setHeader("content-type", "application/json"); r.end(JSON.stringify({ data })); }); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const mk = (N = SUI_MAIN) => suiEngine({ acct: { sui: new Uint8Array(32).fill(7) }, dev: { suiApi: `http://127.0.0.1:${srv.address().port}/` }, N: { ...N, noDeposits: false, safe: { package: NEW, registry: "0x3", strict: true, older: [{ package: OLD, registry: "0x4" }] } } });
  const move = /Move your Safe first/;
  assert.equal(SUI_MAIN.moveOld, true);
  let e = mk(); assert.equal(await e.vault(), null); assert.equal(await e.depPaused(), false); // no Safe yet: free to open one
  has = { [OLD]: idO }; e = mk();
  let v = await e.vault(); assert.equal(v.main.address.toBase58(), idO); assert.equal(v.renew, true); assert.equal(await e.depPaused(), true); assert.equal(e.safeAt.address, OLD);
  await assert.rejects(e.protect("native", 1e9), move); await assert.rejects(e.createVault("strong"), move); await assert.rejects(mk().protect("native", 1e9), move);
  for (const [n, f] of [["withdraw", () => e.request("native", ad, 1)], ["cancel", () => e.cancel("native", 1)], ["release", () => e.execute("native", 1)], ["rules", () => e.propose({ kind: "SetWithdrawDelay", value: 3600 })]])
    await assert.rejects(f(), (x) => !move.test(x.message), `${n} must not be paused`);
  e.useNew(); assert.equal(await e.vault(), null); assert.equal(await e.depPaused(), false); // moving: the newest package only
  await assert.rejects(e.createVault("strong"), (x) => !move.test(x.message));
  has = { [OLD]: idO, [NEW]: idN }; e = mk(); v = await e.vault(); // moved: the new one shows
  assert.equal(v.main.address.toBase58(), idN); assert.equal(v.renew, false); assert.equal(await e.depPaused(), false);
  { // opened meanwhile, on another device or just now: a connection that saw the older one finds the new one by itself
    const T = Date.now; has = { [OLD]: idO }; e = mk(); assert.equal((await e.vault()).renew, true); has = { [OLD]: idO, [NEW]: idN };
    Date.now = () => T() + 5000; assert.equal((await e.vault()).main.address.toBase58(), idN); assert.equal(await e.depPaused(), false); Date.now = T; }
  bal = { [idO]: 5e9 }; e = mk(); v = await e.vault(); assert.equal(v.main.address.toBase58(), idO); assert.equal(v.main.balance, 5e9); assert.equal(v.renew, true); // money left in the older one: shown
  has = { [OLD]: idO }; e = mk(SUI); assert.equal((await e.vault()).renew, false); await assert.rejects(e.protect("native", 1e9), (x) => !move.test(x.message)); // the test network keeps its older Safes as they are
  srv.close(); console.log("sui: an older Safe moves first, its money always shows ✓");
}
