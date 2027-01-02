// What a token send costs, before you confirm: Solana (the receiver's account for that coin may have to be opened) and
// Tron (energy), and which addresses are contracts. The networks are played by a small local server; nothing is sent.
import http from "node:http"; import assert from "node:assert/strict";
import * as web3 from "@solana/web3.js"; import * as ethers from "ethers";
import { engine } from "../src/chains.js"; import { toTron } from "../src/tron.js";
const w = new ethers.Wallet(ethers.id("token fee test")), acct = { sol: web3.Keypair.generate(), evm: w, tron: w };
let account = null, energy = 64_285, res = {}, code = "0x", revert = false, asked = null;
const srv = http.createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)).on("end", () => {
  const j = JSON.parse(b || "{}"), ok = (x) => { r.setHeader("content-type", "application/json"); r.end(JSON.stringify(x)); };
  if (q.url.startsWith("/wallet/")) {
    if (q.url.endsWith("triggerconstantcontract")) { asked = j; return ok(revert ? { result: { result: true, message: "52" }, energy_used: 900, constant_result: [""] } : { result: { result: true }, energy_used: energy, constant_result: ["1"] }); }
    if (q.url.endsWith("getaccountresource")) return ok(res);
    if (q.url.endsWith("getchainparameters")) return ok({ chainParameter: [{ key: "getTransactionFee", value: 1000 }, { key: "getEnergyFee", value: 100 }] });
  }
  const one = (m) => ({ jsonrpc: "2.0", id: m.id, result: m.method === "getAccountInfo" ? { context: { slot: 1 }, value: account } : m.method === "eth_chainId" ? "0xa4b1" : m.method === "eth_getCode" ? code : m.method === "eth_blockNumber" ? "0x1" : null });
  ok(Array.isArray(j) ? j.map(one) : one(j)); }); });
await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const u = `http://127.0.0.1:${srv.address().port}`;

// Solana: a new person's account for the coin is paid once, 0.00203928 SOL
const so = engine({ web3, ethers, acct, net: "solm", dev: { solRpc: u } }), to = web3.Keypair.generate().publicKey.toBase58(), T = { mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", prog: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", dec: 6 };
assert.deepEqual(await so.tokenFee(T, to), { fee: 2_044_280, open: 2_039_280, keep: 890_880 });
account = { owner: T.prog, lamports: 2_039_280, data: ["", "base64"], executable: false, rentEpoch: 0 };
assert.deepEqual(await so.tokenFee(T, to), { fee: 5_000, open: 0, keep: 890_880 }); assert.deepEqual(await so.tokenFee(null, to), { fee: 5_000, open: 0, keep: 890_880 });

// Tron: the energy this transfer uses, less what the account has; 0.35 TRX more without free bandwidth
const tr = engine({ web3, ethers, acct, net: "tronm", dev: { tronApi: u } }), them = toTron(ethers.Wallet.createRandom().address), U = { mint: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", dec: 6 };
res = { freeNetLimit: 600 }; assert.equal((await tr.tokenFee(U, them, 1n)).fee, 6_428_500 * 1000);
assert.equal(asked.function_selector, "transfer(address,uint256)"); assert.equal(asked.parameter.length, 128); assert.ok(asked.parameter.endsWith("1"));
res = { freeNetLimit: 600, freeNetUsed: 500 }; assert.equal((await tr.tokenFee(U, them, 1n)).fee, (6_428_500 + 350_000) * 1000);
res = { freeNetLimit: 600, EnergyLimit: 70_000 }; assert.equal((await tr.tokenFee(U, them, 1n)).fee, 0);
revert = true; await assert.rejects(tr.tokenFee(U, them, 1n), /no estimate/); // never a made-up number

// A contract, a plain wallet, and a wallet with delegated code (EIP-7702), which is still a person's
const A = () => ethers.Wallet.createRandom().address, ar = engine({ web3, ethers, acct, net: "arbm", dev: { evm: { arbm: { rpc: u } } } });
assert.equal(await ar.isContract(A()), false); code = "0xef0100" + "ab".repeat(20); assert.equal(await ar.isContract(A()), false); code = "0x6080"; assert.equal(await ar.isContract(A()), true);
console.log("token fees on Solana and Tron, contracts told from wallets ✓"); process.exit(0);
