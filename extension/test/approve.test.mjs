// What a website's request shows before you approve: a permission or a change of owner made deep inside another program
// must appear, in red, never as "Nothing". The networks are played by a small stand-in; nothing is sent anywhere.
import assert from "node:assert/strict";
import * as web3 from "@solana/web3.js";
import * as ethers from "ethers";
import { makeApprovals, solRights, plainSignIn } from "../src/approve.js";

const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", STAKE = "Stake11111111111111111111111111111111111111", SYS = "11111111111111111111111111111111";
const kp = web3.Keypair.generate(), me = kp.publicKey, evil = web3.Keypair.generate().publicKey, mint = web3.Keypair.generate().publicKey, acct = web3.Keypair.generate().publicKey, prog = web3.Keypair.generate().publicKey;
const w = new ethers.Wallet(ethers.id("approve test")), evilE = ethers.getAddress("0x" + "be".repeat(20)), tokenE = ethers.getAddress("0x" + "70".repeat(20));
const token = ({ owner = me, amount = 5_000_000n, spender = null, allowed = 0n, closer = null } = {}) => {
  const d = new Uint8Array(165), v = new DataView(d.buffer); d.set(mint.toBytes(), 0); d.set(owner.toBytes(), 32); v.setBigUint64(64, amount, true); d[108] = 1;
  if (spender) { v.setUint32(72, 1, true); d.set(spender.toBytes(), 76); v.setBigUint64(121, allowed, true); }
  if (closer) { v.setUint32(129, 1, true); d.set(closer.toBytes(), 133); }
  return { owner: TOKEN, lamports: 2039280, data: d };
};
const stake = (owner, lamports) => { const d = new Uint8Array(200); new DataView(d.buffer).setUint32(0, 2, true); d.set(me.toBytes(), 12); d.set(owner.toBytes(), 44); return { owner: STAKE, lamports, data: d }; };
const wallet = (lamports, owner = SYS) => ({ owner, lamports, data: new Uint8Array(0) });
const wire = (a) => (a ? { ...a, data: [Buffer.from(a.data).toString("base64"), "base64"], executable: false, rentEpoch: 0, space: a.data.length } : null);

let before = {}, after = {}, noAccounts = false, simErr = null, logs = [], allowance = 0n, noSim = false, asked = [];
globalThis.fetch = async (url, init) => {
  const q = JSON.parse(typeof init?.body === "string" ? init.body : new TextDecoder().decode(init?.body)), one = (m) => {
    const p = m.params, ctx = { apiVersion: "2", slot: 1 }, ok = (result) => ({ jsonrpc: "2.0", id: m.id, result });
    if (m.method === "getMultipleAccounts") return ok({ context: ctx, value: p[0].map((k) => wire(before[k])) });
    if (m.method === "simulateTransaction") { asked = p[1].accounts.addresses; return ok({ context: ctx, value: { err: simErr, logs: [], accounts: noAccounts ? null : asked.map((k) => wire(k in after ? after[k] : before[k])), unitsConsumed: 1, returnData: null } }); }
    if (m.method === "getFeeForMessage") return ok({ context: ctx, value: 5000 });
    if (m.method === "getAccountInfo") return ok({ context: ctx, value: { owner: TOKEN, lamports: 1, executable: false, rentEpoch: 0, space: 82, data: { program: "spl-token", space: 82, parsed: { type: "mint", info: { decimals: 6 } } } } });
    if (m.method === "eth_chainId") return ok("0x1"); if (m.method === "eth_blockNumber") return ok("0x1"); if (m.method === "eth_estimateGas") return ok("0x5208"); if (m.method === "eth_gasPrice" || m.method === "eth_maxPriorityFeePerGas") return ok("0x1");
    if (m.method === "eth_getBlockByNumber") return ok(null); if (m.method === "eth_getCode") return ok("0x60");
    if (m.method === "eth_simulateV1") return noSim ? { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "no" } } : ok([{ calls: [{ status: "0x1", logs }] }]);
    if (m.method === "eth_call") { const d = p[0].data, c = ethers.AbiCoder.defaultAbiCoder();
      if (d.startsWith("0x95d89b41")) return ok(c.encode(["string"], ["TST"])); if (d.startsWith("0x313ce567")) return ok(c.encode(["uint8"], [6]));
      if (d.startsWith("0xdd62ed3e")) return ok(c.encode(["uint256"], [allowance])); return ok(c.encode(["uint160", "uint48", "uint48"], [allowance, 0, 0])); }
    return { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "no " + m.method } };
  };
  return new Response(JSON.stringify(Array.isArray(q) ? q.map(one) : one(q)), { status: 200, headers: { "content-type": "application/json" } });
};
ethers.FetchRequest.registerGetUrl(async (req) => { const r = await globalThis.fetch(req.url, { body: new TextDecoder().decode(req.body) }); return { statusCode: 200, statusMessage: "OK", headers: {}, body: new Uint8Array(await r.arrayBuffer()) }; });
const AP = makeApprovals({ web3, ethers, getAcct: () => ({ sol: kp, evm: w }), getDev: async () => ({ evm: { ethereum: { rpc: "http://127.0.0.1:9" }, ethm: { rpc: "http://127.0.0.1:9" } } }) });

// ---- Solana: one call to an unknown program that takes your signature and can write to your accounts
const call = (extra = []) => new web3.VersionedTransaction(new web3.TransactionMessage({ payerKey: me, recentBlockhash: SYS, instructions: [new web3.TransactionInstruction({ programId: prog, keys: [{ pubkey: me, isSigner: true, isWritable: true }, { pubkey: acct, isSigner: false, isWritable: true }], data: Buffer.from([9]) }), ...extra] }).compileToV0Message()).serialize();
const sol = async (b, a, extra) => { before = { [me]: wallet(1e9), [acct]: b }; after = { [me]: wallet(1e9 - 5000), ...a }; return AP.preview({ kind: "soltx", fam: "sol", chain: "solana:mainnet", txs: [Array.from(call(extra))] }); };
const K = String(acct), red = (o, re, n = 1) => { assert.equal(o.danger.length, n, JSON.stringify(o)); if (n) assert.match(o.danger[0], re); };

let o = await sol(token(), { [K]: token({ spender: evil, allowed: 2n ** 64n - 1n }) }); red(o, /spend tokens from your account/); assert.equal(o.leaves.length, 0); assert.equal(o.net, "Solana Mainnet");
red(await sol(token({ spender: evil, allowed: 5n }), { [K]: token({ spender: evil, allowed: 6n }) }), /spend tokens/);
red(await sol(token({ spender: evil, allowed: 5n }), { [K]: token({ spender: evil, allowed: 2n }) }), /x/, 0); // an older permission being used
red(await sol(token({ spender: evil, allowed: 5n }), { [K]: token() }), /x/, 0); // revoked
o = await sol(token(), { [K]: token({ owner: evil }) }); red(o, /Hands control of one of your token accounts/); assert.deepEqual(o.leaves.map((x) => x.amt), ["5"]); // and its coins count as gone
red(await sol(token(), { [K]: token({ closer: evil }) }), /close one of your token accounts/);
o = await sol(token(), { [me]: wallet(1e9 - 5000, String(evil)) }); red(o, /Gives your whole account/);
o = await sol(stake(me, 3e9), { [K]: stake(evil, 3e9) }); red(o, /control of your staked SOL/); assert.deepEqual(o.leaves, [{ amt: "3", unit: "staked SOL" }]);
o = await sol(stake(me, 3e9), { [K]: stake(me, 1e9) }); red(o, /x/, 0); assert.deepEqual(o.leaves, [{ amt: "2", unit: "staked SOL" }]); // staked SOL sent elsewhere shows as leaving
o = await sol(token(), { [K]: token({ amount: 1_000_000n }) }); red(o, /x/, 0); assert.deepEqual(o.leaves.map((x) => x.amt), ["4"]);
o = await sol(token({ owner: evil }), { [K]: token({ owner: evil, spender: prog, allowed: 9n }) }); red(o, /x/, 0); // someone else's account is their business
// a direct approve says it once, even though both readings see it; and still says it when the simulation fails
const direct = new web3.TransactionInstruction({ programId: new web3.PublicKey(TOKEN), keys: [{ pubkey: acct, isSigner: false, isWritable: true }, { pubkey: evil, isSigner: false, isWritable: false }, { pubkey: me, isSigner: true, isWritable: false }], data: Buffer.from([4, 1, 0, 0, 0, 0, 0, 0, 0]) });
red(await sol(token(), { [K]: token({ spender: evil, allowed: 1n }) }, [direct]), /spend tokens/);
simErr = { InstructionError: [0, "Custom"] }; o = await sol(token(), {}, [direct]); red(o, /spend tokens/); assert.ok(o.fail); simErr = null;
noAccounts = true; o = await sol(token(), {}); assert.ok(o.fail && o.unseen, "a server that hides the result is never read as Nothing"); noAccounts = false;
assert.ok(asked.length <= 4 && asked.includes(K), "only what the transaction can write to is asked for (servers refuse more accounts than the transaction has)");
assert.equal(solRights(web3, { owner: TOKEN, data: new Uint8Array(82) }).t, "mint"); // a mint is not an account
console.log("approve: Solana control changes seen through other programs ✓");

// ---- Ethereum
const pad = (a) => ethers.zeroPadValue(a, 32), P2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3", c = ethers.AbiCoder.defaultAbiCoder();
const evm = (data = "0x12345678", to = tokenE) => AP.preview({ kind: "tx", fam: "evm", chainId: 1, tx: { to, data, value: "0x0" } });
const appr = (v, to = evilE) => ({ address: tokenE, topics: [ethers.id("Approval(address,address,uint256)"), pad(w.address), pad(to)], data: c.encode(["uint256"], [v]) });
logs = [appr(ethers.MaxUint256)]; red(await evm(), /take ALL your TST/);
logs = [appr(5_000_000n)]; red(await evm(), /up to 5 TST/); allowance = 9_000_000n; red(await evm(), /x/, 0); allowance = 0n; // going down: being used
logs = [appr(7n), appr(0n)]; red(await evm(), /x/, 0); // given and taken back
logs = [{ ...appr(9n), topics: [appr(9n).topics[0], pad(evilE), pad(w.address)] }]; red(await evm(), /x/, 0); // someone else's
logs = [{ address: tokenE, topics: [ethers.id("ApprovalForAll(address,address,bool)"), pad(w.address), pad(evilE)], data: c.encode(["bool"], [true]) }]; red(await evm(), /EVERY item/);
logs = [{ address: P2, topics: [ethers.id("Approval(address,address,address,uint160,uint48)"), pad(w.address), pad(tokenE), pad(evilE)], data: c.encode(["uint160", "uint48"], [2n ** 160n - 1n, 99]) }]; red(await evm(), /take ALL your TST/);
const p2 = "0x87517c45" + c.encode(["address", "address", "uint160", "uint48"], [tokenE, evilE, 2n ** 160n - 1n, 99]).slice(2); red(await evm(p2, P2), /take ALL your TST/); // said once
noSim = true; red(await evm(p2, P2), /take ALL your TST/); o = await evm(); assert.ok(o.unseen && !o.simulated);
const ap = "0x095ea7b3" + c.encode(["address", "uint256"], [evilE, ethers.MaxUint256]).slice(2); red(await evm(ap), /take ALL/); noSim = false; logs = [appr(ethers.MaxUint256)]; red(await evm(ap), /take ALL/);
console.log("approve: Ethereum permissions seen inside other contracts, Permit2 included ✓");

// A sign-in is shown short only when it is in the standard form, for this very site and wallet, with nothing added.
{
  const A = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", H = "app.uniswap.org", S = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
  const m = ({ h = H, a = A, says = "Sign in to Uniswap.", end = "", uri = `https://${H}` } = {}) => `${h} wants you to sign in with your Ethereum account:\n${a}\n\n${says ? says + "\n\n" : ""}URI: ${uri}\nVersion: 1\nChain ID: 1\nNonce: 8fj2k1\nIssued At: 2026-12-27T20:00:00Z${end}`;
  assert.equal(plainSignIn(m(), H, A).says, "Sign in to Uniswap."); assert.equal(plainSignIn(m({ says: "", a: A.toLowerCase() }), H, A).says, "");
  assert.ok(plainSignIn(m({ end: "\nExpiration Time: 2026-12-28T00:00:00Z" }), H, A)); assert.ok(plainSignIn(`jup.ag wants you to sign in with your Solana account:\n${S}\n\nHello`, "jup.ag", S));
  for (const o of [{ h: "evil.example" }, { uri: "https://evil.example" }, { a: "0x" + "1".repeat(40) }, { says: "One\nTwo" }, { end: "\nSomething more" }, { end: "\nNonce: again" }, { end: "\nResources:\n- urn:recap:x" }]) assert.equal(plainSignIn(m(o), H, A), null, JSON.stringify(o));
}
console.log("approve: only a plain sign-in for this site and wallet is shown short ✓");
process.exit(0);
