// The wallet's own Bitcoin/XRP Safe code (src/cosafe.js) for real, on a test network, against Ecrin's live co-signer.
// XRP: NET=xrp node test/cosafe-wallet.live.mjs   (a fresh wallet funded from the testnet faucet)
// Bitcoin: BTC_PRIV=<hex of a Testnet4 key holding coins> NET=btc node test/cosafe-wallet.live.mjs
// Steps: open the Safe with new recovery words (XRP: account, signer list, key off), protect, read it back in the
// wallet's shape, start a withdrawal, check the words, release it now with the words and Ecrin, and see it arrive.
import assert from "node:assert/strict";
import { secp256k1 } from "@noble/curves/secp256k1";
import { hexToBytes } from "@noble/hashes/utils";
import { XRP, xrpEngine, xrpAddressOf } from "../src/xrp.js";
import { BTC, btcEngine, btcAddress } from "../src/btc.js";
import { withCoSafe, newRecoveryWords, recoveryPub } from "../src/cosafe.js";

const NET = process.env.NET || "xrp", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pair = (priv) => ({ priv, pub: secp256k1.getPublicKey(priv, true) });
const acct = NET === "btc" ? { btcT: pair(hexToBytes(process.env.BTC_PRIV)) } : { xrp: pair(secp256k1.utils.randomPrivateKey()) };
const N = NET === "btc" ? { ...BTC, cosafe: true, apis: process.env.BTC_API ? [process.env.BTC_API] : BTC.apis } : { ...XRP, cosafe: true, apis: [process.env.XRP_RPC || "https://s.altnet.rippletest.net:51234"] };
const base = NET === "btc" ? btcEngine({ acct, N }) : xrpEngine({ acct, N });
const e = withCoSafe(base, { acct, N });
const unit = NET === "btc" ? 1e8 : 1e6, show = (u) => `${u / 1e9} ${N.unit}`;
const until = async (what, ok, secs = 180) => { for (let t = 0; t < secs; t += 4) { if (await ok().catch(() => false)) return; await sleep(4000); } throw new Error(`Timed out: ${what}`); };

if (NET === "xrp") {
  const a = xrpAddressOf(acct.xrp.pub);
  const f = await fetch("https://faucet.altnet.rippletest.net/accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ destination: a }) });
  if (!f.ok) throw new Error(`Faucet: ${f.status}`);
  await until("faucet coins", async () => (await base.balances()).native > 0);
} else console.log(`Wallet ${btcAddress(acct, N)}`);
console.log(`Wallet holds ${show((await base.balances()).native)}`);

assert.equal(await e.vault(), null);
const words = newRecoveryWords(), steps = [];
await e.createVault("gentle", { recovery: recoveryPub(words), onStep: (i) => steps.push(i) });
let v = await e.vault(); assert.ok(v.main.cosafe); assert.equal(v.main.withdrawDelay, 86400); assert.equal(v.main.sealed, true);
console.log(`1. Safe open at ${v.main.address}${NET === "xrp" ? ` (steps ${steps.join(",")})` : ""}`);

const put = NET === "btc" ? 60_000 * 10 : 20 * 1e9; // 60,000 sats or 20 XRP, in wallet units
await e.protect("native", put);
await until("the coins in the Safe", async () => (v = await e.vault()).main.balance >= (NET === "btc" ? put - 0 : put));
console.log(`2. Protected: Safe holds ${show(v.main.balance)}`);

const out = NET === "btc" ? 20_000 * 10 : 5 * 1e9;
await e.request("native", e.address, out);
v = await e.vault(); assert.equal(v.main.withdrawals.length, 1); assert.equal(v.main.withdrawals[0].amount, out);
await assert.rejects(e.execute("native", v.main.withdrawals[0].id), (x) => x.code === "TooEarly");
console.log(`3. Withdrawal of ${show(out)} waiting; leaving early refused`);

assert.equal(await e.recovery.check(words), true); assert.equal(await e.recovery.check(newRecoveryWords()), false);
const before = (await base.balances()).native;
await e.recovery.release(words, v.main.withdrawals[0].id);
v = await e.vault(); assert.equal(v.main.withdrawals.length, 0);
await until("the release to arrive", async () => (await base.balances()).native > before);
console.log(`4. Words checked; released now with the recovery key and Ecrin: wallet ${show(before)} → ${show((await base.balances()).native)}`);
console.log(`\nThe wallet's ${NET === "btc" ? "Bitcoin" : "XRP"} Safe works on the test network.`);
