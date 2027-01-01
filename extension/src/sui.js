// Sui for Ecrin Wallet: SUI and USDC, send and receive, on Sui Testnet and mainnet, and the Safe (sui/sources/safe.move)
// where it is published (Testnet for now).
// Keys: the recovery phrase at m/44'/784'/i'/0'/0' (ed25519, the path Sui Wallet and Slush use), so the same phrase
// works there. Every transaction is built and signed here, byte by byte (Sui's BCS format); the server only estimates
// gas and relays the signed bytes, so it can't change the receiver or the amount. The server is Sui's public GraphQL
// service (Sui switched off JSON-RPC on its public nodes in 2026).
import { ed25519 } from "@noble/curves/ed25519";
import { blake2b } from "@noble/hashes/blake2b";
import bs58 from "bs58";
import { emitSent, viaProxy, fetchFirst } from "./netmode.js";
import { SUI_SAFE } from "../../app/deployments-sui.js";

export const SUI = {
  key: "sui", fam: "sui", name: "Sui", net: "Testnet", unit: "SUI", cg: "sui", contract: SUI_SAFE.testnet?.package || null, safe: SUI_SAFE.testnet || null,
  api: "https://graphql.testnet.sui.io/graphql", faucet: "https://faucet.sui.io/?network=testnet",
  // Circle's test USDC on Sui Testnet (developers.circle.com, USDC contract addresses)
  usdc: "0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC",
  explorer: (k, id) => `https://suiscan.xyz/testnet/${k === "tx" ? "tx" : k === "token" ? "coin" : "account"}/${id}`,
};
// Mainnet, real money. USDC is Circle's (developers.circle.com), checked on-chain (symbol USDC, 6 decimals).
export const SUI_MAIN = {
  ...SUI, key: "suim", net: "Mainnet", real: true, api: "https://graphql.mainnet.sui.io/graphql", faucet: null, contract: SUI_SAFE.mainnet?.package || null, safe: SUI_SAFE.mainnet || null,
  noDeposits: true, // off until the next contract is live
  moveOld: true, // a Safe on an older package takes no new money: it moves to the newest one first (withdrawals, cancels and rules work as before)
  usdc: "0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC",
  explorer: (k, id) => `https://suiscan.xyz/mainnet/${k === "tx" ? "tx" : k === "token" ? "coin" : "account"}/${id}`,
};
export const SUI_COIN = "0x2::sui::SUI";
// Staking from the Safe: on networks where a package line has been upgraded with it (and its fee account set up).
const linesOf = (e) => (e ? [e, ...(e.older || [])] : []);
SUI.staking = linesOf(SUI_SAFE.testnet).some((x) => x.staking && x.fees); SUI_MAIN.staking = linesOf(SUI_SAFE.mainnet).some((x) => x.staking && x.fees);

const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (h) => Uint8Array.from(h.replace(/^0x/, "").match(/.{2}/g) || [], (b) => parseInt(b, 16));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const h256 = (u8) => blake2b(u8, { dkLen: 32 });

/** The 0x… address for an ed25519 public key: blake2b-256 of the scheme flag (0) and the key. */
export const suiAddress = (pub) => "0x" + hex(h256(cat(Uint8Array.of(0), pub)));
/** A 0x… address with 64 hex digits (shorter ones are zero-padded, like Sui does), or null. */
/** An address someone types or pastes: the full 64 hex digits. A shorter one is refused, so an Ethereum address
 *  (40 digits) can never be zero-padded into a Sui address that nobody holds the key to. */
export const fullSuiAddr = (s) => /^0x[0-9a-fA-F]{64}$/.test(String(s || "").trim());
export function normAddr(s) {
  const m = /^0x([0-9a-f]{1,64})$/i.exec(String(s || "").trim());
  return m ? "0x" + m[1].toLowerCase().padStart(64, "0") : null;
}

// ---- BCS, just the parts a transfer needs
export const uleb = (n) => { n = Number(n); const o = []; do { let b = n & 0x7f; n = Math.floor(n / 128); if (n) b |= 0x80; o.push(b); } while (n); return Uint8Array.from(o); };
export const u64 = (v) => { const o = new Uint8Array(8); new DataView(o.buffer).setBigUint64(0, BigInt(v), true); return o; };
const u16 = (v) => Uint8Array.of(v & 0xff, v >> 8);
const vec = (items) => cat(uleb(items.length), ...items);
const bytes = (b) => cat(uleb(b.length), b);
const str = (s) => bytes(new TextEncoder().encode(s));
const addr = (a) => { const n = normAddr(a); if (!n) throw new Error("That isn't a Sui address."); return unhex(n); };
const objRef = (o) => cat(addr(o.address), u64(o.version), bytes(bs58.decode(o.digest)));
// Argument: 0 gas coin, 1 input, 2 result, 3 nested result
const GAS = Uint8Array.of(0), input = (i) => cat(Uint8Array.of(1), u16(i)), nested = (c, i) => cat(Uint8Array.of(3), u16(c), u16(i));
// CallArg: 0 pure bytes, 1 object (0 = an object the sender owns), 2 a withdrawal from the sender's address balance
const pure = (b) => cat(Uint8Array.of(0), bytes(b)), owned = (o) => cat(Uint8Array.of(1, 0), objRef(o));
/** A coin type as a TypeTag (only plain `0x…::module::Name` structs are needed here). */
export function typeTag(t) {
  const m = /^(0x[0-9a-f]+)::(\w+)::(\w+)$/i.exec(t); if (!m) throw new Error("Unsupported coin type");
  return cat(Uint8Array.of(7), addr(m[1]), str(m[2]), str(m[3]), uleb(0));
}
// FundsWithdrawal { reservation: MaxAmountU64(amount), type_arg: Balance(T), withdraw_from: Sender }
const withdrawal = (amount, type) => cat(Uint8Array.of(2, 0), u64(amount), Uint8Array.of(0), typeTag(type), Uint8Array.of(0));
// Command: 0 MoveCall, 1 TransferObjects, 2 SplitCoins, 3 MergeCoins
const moveCall = (pkg, mod, fn, types, args) => cat(Uint8Array.of(0), addr(pkg), str(mod), str(fn), vec(types.map(typeTag)), vec(args));
const transferObjects = (objs, to) => cat(Uint8Array.of(1), vec(objs), to);
const splitCoins = (coin, amounts) => cat(Uint8Array.of(2), coin, vec(amounts));
const mergeCoins = (into, from) => cat(Uint8Array.of(3), into, vec(from));

/**
 * TransactionData::V1 with a programmable transaction.
 * gas = { payment: [coin refs], price, budget } pays with coins (no expiry);
 * gas = { payment: [], price, budget, epoch, chain, nonce } pays from the address balance, valid for this epoch and the next.
 */
export function txData({ sender, inputs, commands, gas }) {
  const kind = cat(Uint8Array.of(0), vec(inputs), vec(commands)); // ProgrammableTransaction
  const gasData = cat(vec(gas.payment.map(objRef)), addr(sender), u64(gas.price), u64(gas.budget));
  const exp = gas.payment.length ? Uint8Array.of(0) // None
    : cat(Uint8Array.of(2, 1), u64(gas.epoch), Uint8Array.of(1), u64(BigInt(gas.epoch) + 1n), Uint8Array.of(0, 0), bytes(bs58.decode(gas.chain)), (() => { const o = new Uint8Array(4); new DataView(o.buffer).setUint32(0, gas.nonce >>> 0, true); return o; })());
  return cat(Uint8Array.of(0), kind, addr(sender), gasData, exp);
}

/**
 * Sends `amount` of coin `type` to `to`. Funds can sit in coin objects, in the address balance, or both:
 * `coins` are the sender's coins of that type to use (merged), `fromBalance` is what to withdraw from the address balance.
 * For SUI paid with coins, the gas coin itself is the source (useGas).
 */
export function transfer({ sender, to, type, amount, coins = [], fromBalance = 0n, useGas = false, gas }) {
  const inputs = [], commands = [], add = (x) => (inputs.push(x), input(inputs.length - 1)), cmd = (x) => (commands.push(x), commands.length - 1);
  let base = useGas ? GAS : null;
  if (!useGas && coins.length) { base = add(owned(coins[0])); const rest = coins.slice(1).map((c) => add(owned(c))); if (rest.length) cmd(mergeCoins(base, rest)); }
  if (fromBalance > 0n) {
    const r = nested(cmd(moveCall("0x2", "coin", "redeem_funds", [type], [add(withdrawal(fromBalance, type))])), 0);
    if (base) cmd(mergeCoins(base, [r])); else base = r;
  }
  const recipient = add(pure(addr(to)));
  // Withdrawn exactly the amount and nothing else: hand that coin over as is.
  const out = !useGas && !coins.length && fromBalance === BigInt(amount) ? base : nested(cmd(splitCoins(base, [add(pure(u64(amount)))])), 0);
  cmd(transferObjects([out], recipient));
  return txData({ sender, inputs, commands, gas });
}

// ---- The Safe
// CallArg Object(SharedObject { id, initial_shared_version, mutability })
const shared = (o, mutable) => cat(Uint8Array.of(1, 1), addr(o.id), u64(o.isv), Uint8Array.of(mutable ? 1 : 0));
export const optU64 = (v) => (v == null ? Uint8Array.of(0) : cat(Uint8Array.of(1), u64(v)));
export const optAddr = (a) => (a == null ? Uint8Array.of(0) : cat(Uint8Array.of(1), addr(a)));
export const CLOCK = { id: "0x6", isv: 1 };
/**
 * One call to `<pkg>::safe::<fn><SUI>`. Each arg is { obj: { id, isv }, mut } for a shared object, { clock: true },
 * { pure: bytes }, or { deposit: amount }: a SUI coin of that amount, split from the gas coin when gas is paid with
 * coins, otherwise withdrawn from the address balance.
 */
export function safeTx({ sender, pkg, fn, args, gas }) {
  const inputs = [], commands = [], add = (x) => (inputs.push(x), input(inputs.length - 1)), cmd = (x) => (commands.push(x), commands.length - 1);
  const a = args.map((x) => {
    if (x.obj) return add(shared(x.obj, x.mut !== false));
    if (x.clock) return add(shared(CLOCK, false));
    if (x.pure) return add(pure(x.pure));
    if (x.deposit != null) return gas.payment.length
      ? nested(cmd(splitCoins(GAS, [add(pure(u64(x.deposit)))])), 0)
      : nested(cmd(moveCall("0x2", "coin", "redeem_funds", [SUI_COIN], [add(withdrawal(BigInt(x.deposit), SUI_COIN))])), 0);
    throw new Error("Unknown Safe argument");
  });
  cmd(moveCall(pkg, "safe", fn, [SUI_COIN], a));
  return txData({ sender, inputs, commands, gas });
}
/**
 * Several calls in one transaction (each { pkg, fn, types, args }, args as in safeTx, plus { idAddr } for an ID).
 * A shared object used by more than one call is one input.
 */
export function callsTx({ sender, calls, gas }) {
  const inputs = [], commands = [], add = (x) => (inputs.push(x), input(inputs.length - 1)), cmd = (x) => (commands.push(x), commands.length - 1), objs = {};
  for (const c of calls) {
    const a = c.args.map((x) => {
      if (x.obj) return (objs[x.obj.id] ||= add(shared(x.obj, x.mut !== false)));
      if (x.pure) return add(pure(x.pure));
      if (x.idAddr) return add(pure(addr(x.idAddr)));
      if (x.deposit != null) return gas.payment.length
        ? nested(cmd(splitCoins(GAS, [add(pure(u64(x.deposit)))])), 0)
        : nested(cmd(moveCall("0x2", "coin", "redeem_funds", [SUI_COIN], [add(withdrawal(BigInt(x.deposit), SUI_COIN))])), 0);
      throw new Error("Unknown Safe argument");
    });
    cmd(moveCall(c.pkg, "safe", c.fn, c.types || [], a));
  }
  return txData({ sender, inputs, commands, gas });
}
/** Sui's system state (staking goes through it). */
export const SUI_SYSTEM = { id: "0x5", isv: 1 };

/** The Safe's rules as the wallet's presets (the same as on Solana and the EVM networks). */
export const SUI_PRESETS = { gentle: [24 * 3600, 3 * 86400], strong: [72 * 3600, 7 * 86400], locked: [72 * 3600, 7 * 86400] };
// Move abort codes in sui/sources/safe.move, in vault-core's order.
const SAFE_ERRORS = ["Only the Safe's owner can do that.", "Only the guardian can do that.", "This Safe has no guardian.", "Enter an amount above zero.",
  "Not enough in the Safe (some may already be waiting to leave).", "That address isn't trusted yet.", "The Safe is locked until its unlock date.",
  "It isn't time yet.", "That's over the Safe's daily limit.", "That request isn't there anymore.", "Too many requests waiting: cancel or finish one first.",
  "You can trust at most 8 addresses.", "That value isn't allowed.", "That number is too large.", "This wallet already has a Safe on Sui.",
  "Trusted sends wait too in this Safe: request a withdrawal instead.", "This Safe has no emergency exit: the guardian can't release early."];
/** Turns "MoveAbort(... safe ..., 7)" into words. */
export function explainSuiSafe(text) {
  // Sui words it two ways: "MoveAbort(... name: Identifier("safe") ..., 7)" and "from '0x…::safe::create' (instruction 64), abort code: 14"
  const t = String(text || ""), m = /::safe::\w+'?[^]*?abort code:\s*(\d+)/.exec(t) || /MoveAbort[^]*?safe[^]*?,\s*(\d+)\)/.exec(t);
  return m && SAFE_ERRORS[Number(m[1])] ? SAFE_ERRORS[Number(m[1])] : null;
}
/** A Move enum or Option as GraphQL's JSON gives it, read leniently. */
const variantOf = (c) => {
  if (!c || typeof c !== "object") return { kind: null, value: null };
  const kind = c["@variant"] || c.variant || c.$kind || Object.keys(c).find((k) => /^[A-Z]/.test(k));
  const rest = Object.entries(c).filter(([k]) => !["@variant", "variant", "$kind"].includes(k));
  let v = c[kind] !== undefined ? c[kind] : rest.length ? rest[0][1] : null;
  if (v && typeof v === "object" && !Array.isArray(v)) { const vals = Object.values(v); if (vals.length === 1) v = vals[0]; }
  return { kind, value: v };
};
const opt = (v) => (v == null ? null : Array.isArray(v) ? (v.length ? v[0] : null) : typeof v === "object" && "vec" in v ? (v.vec.length ? v.vec[0] : null) : v);

/** Signs transaction bytes: ed25519 over blake2b-256(intent ‖ tx). Returns Sui's serialized signature (base64) and the digest. */
export function signTx(tx, priv) {
  const sig = ed25519.sign(h256(cat(Uint8Array.of(0, 0, 0), tx)), priv), pub = ed25519.getPublicKey(priv);
  return { signature: b64(cat(Uint8Array.of(0), sig, pub)), digest: txDigest(tx) };
}
export const txDigest = (tx) => bs58.encode(h256(cat(new TextEncoder().encode("TransactionData::"), tx)));

/** Coin types written one way: "0x2::sui::SUI" and the 64-digit form are the same coin. */
export const normType = (t) => String(t || "").replace(/^0x0*([0-9a-fA-F]*)::/, (_, a) => "0x" + a.toLowerCase().padStart(64, "0") + "::");
/** What a Sui bridge may take from this address: the chosen coin up to the chosen amount, and up to 0.5 SUI of fees.
 *  Returns why it's refused, or "" when it's fine. */
export function suiBridgeCheck(changes, me, fromToken, fromAmount) {
  const SUI_T = normType("0x2::sui::SUI"), from = normType(fromToken), want = BigInt(fromAmount), GAS = 500_000_000n, mine = normAddr(me);
  const out = {};
  for (const c of changes) {
    if (normAddr(c.owner?.address || "") !== mine) continue;
    const a = BigInt(c.amount || 0); if (a >= 0n) continue;
    const t = normType(c.coinType?.repr); out[t] = (out[t] || 0n) - a;
  }
  for (const [t, v] of Object.entries(out)) {
    const cap = (t === from ? want : 0n) + (t === SUI_T ? GAS : 0n);
    if (cap === 0n) return "This bridge would also take another coin from your wallet. Ecrin refused it.";
    if (v > cap) return "This bridge would take more than you chose. Ecrin refused it.";
  }
  return "";
}
const STALE = /needs to be rebuilt|not available for consumption|ObjectVersionUnavailable/i;
export function suiEngine({ acct, dev = {}, N = SUI }) {
  const apis = dev.suiApi ? [dev.suiApi] : viaProxy(N.key, N.api), priv = acct.sui, me = dev.as || suiAddress(ed25519.getPublicKey(priv));
  async function gql(query, variables = {}) {
    const r = await fetchFirst(apis, "", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, variables }) });
    if (!r.ok) throw new Error(`Sui network error (${r.status})`);
    const j = await r.json();
    if (j.errors?.length) throw new Error(`Sui: ${j.errors[0].message}`);
    return j.data;
  }
  async function coins(type) {
    const out = []; let after = null;
    for (let page = 0; page < 5; page++) {
      const d = await gql(`query($o:SuiAddress!,$t:String!,$a:String){address(address:$o){objects(first:50,after:$a,filter:{type:$t}){nodes{address version digest contents{json}} pageInfo{hasNextPage endCursor}}}}`, { o: me, t: `0x2::coin::Coin<${type}>`, a: after });
      const c = d.address?.objects; if (!c) break;
      for (const o of c.nodes) out.push({ address: o.address, version: o.version, digest: o.digest, balance: BigInt(o.contents?.json?.balance ?? 0) });
      if (!c.pageInfo.hasNextPage) break; after = c.pageInfo.endCursor;
    }
    return out.sort((a, b) => (b.balance > a.balance ? 1 : -1));
  }
  async function balance(type) {
    const d = await gql(`query($o:SuiAddress!,$t:String!){address(address:$o){balance(coinType:$t){totalBalance coinBalance addressBalance}}}`, { o: me, t: type });
    const b = d.address?.balance || {};
    return { total: BigInt(b.totalBalance ?? 0), inCoins: BigInt(b.coinBalance ?? 0), inBalance: BigInt(b.addressBalance ?? 0) };
  }
  const CAP = 50_000_000n; // the most a send may spend on fees: 0.05 SUI
  /**
   * Plans a send and builds it. Pays the fee from the address balance when it holds enough SUI (no coin objects
   * needed), otherwise from SUI coins. The amount comes from coins first, then the address balance.
   */
  async function plan(type, to, amount) {
    const isSui = type === SUI_COIN;
    const [sc, sb, tc, tb, ep] = await Promise.all([coins(SUI_COIN), balance(SUI_COIN), isSui ? null : coins(type), isSui ? null : balance(type),
      gql(`{epoch{epochId referenceGasPrice} chainIdentifier}`)]);
    const price = BigInt(ep.epoch.referenceGasPrice), epoch = ep.epoch.epochId, chain = ep.chainIdentifier, nonce = crypto.getRandomValues(new Uint32Array(1))[0];
    const tCoins = isSui ? sc : tc, tBal = isSui ? sb.inBalance : tb.inBalance;
    const pick = (list, want) => { const use = []; let sum = 0n; for (const c of list) { if (sum >= want) break; use.push(c); sum += c.balance; } return { use, sum }; };
    const coinTotal = (list) => list.reduce((n, c) => n + c.balance, 0n);
    let build;
    // 1) fee from the address balance
    { const { use, sum } = pick(tCoins.slice(0, 200), amount), fromBalance = sum >= amount ? 0n : amount - sum;
      const feeRoom = sb.inBalance - (isSui ? fromBalance : 0n);
      if (fromBalance <= tBal && feeRoom >= 2_000_000n) {
        const cap = feeRoom < CAP ? feeRoom : CAP;
        build = (budget) => transfer({ sender: me, to, type, amount, coins: use, fromBalance, gas: { payment: [], price, budget, epoch, chain, nonce } });
        return finish(build, cap);
      } }
    // 2) fee from SUI coins (for SUI, the gas coin is also where the amount comes from)
    if (!sc.length) throw new Error("You need a little SUI to pay the network fee.");
    const payment = sc.slice(0, 200), held = coinTotal(payment);
    if (isSui) {
      const fromBalance = held >= amount + 2_000_000n ? 0n : amount + 2_000_000n - held;
      if (fromBalance > tBal) throw new Error("Not enough SUI for this amount and the network fee.");
      const room = held + fromBalance - amount, cap = room < CAP ? room : CAP;
      build = (budget) => transfer({ sender: me, to, type, amount, useGas: true, fromBalance, gas: { payment, price, budget } });
      return finish(build, cap);
    }
    const { use, sum } = pick(tCoins.slice(0, 200), amount), fromBalance = sum >= amount ? 0n : amount - sum;
    if (fromBalance > tBal) throw new Error("Not enough of that coin.");
    const cap = held < CAP ? held : CAP;
    build = (budget) => transfer({ sender: me, to, type, amount, coins: use, fromBalance, gas: { payment, price, budget } });
    return finish(build, cap);
  }
  // A dry run at the highest budget tells the real cost; the signed budget is that plus a margin.
  async function finish(build, cap) {
    const sim = await gql(`query($t:JSON!){simulateTransaction(transaction:$t){effects{status executionError{message} gasEffects{gasSummary{computationCost storageCost storageRebate}}}}}`,
      { t: { bcs: { value: b64(build(cap)) } } });
    const e = sim.simulateTransaction?.effects;
    if (!e) throw new Error("Sui couldn't check this transaction. Try again in a moment.");
    if (e.status !== "SUCCESS") throw new Error(`Sui would refuse this: ${e.executionError?.message || e.status}`);
    const g = e.gasEffects?.gasSummary, cost = BigInt(g.computationCost) + BigInt(g.storageCost);
    let budget = (cost * 13n) / 10n + 1_000_000n; if (budget > cap) budget = cap;
    return build(budget);
  }
  // ---- The Safe on Sui
  // The newest package opens new Safes. Older ones (SAFE.older) still hold Safes opened before it: a Safe is always
  // run by the package it was opened on, since Sui keeps every package callable and they don't share a registry.
  const SAFE = N.safe, pkg = SAFE?.package;
  const PKGS = SAFE ? [{ ...SAFE, older: undefined }, ...(SAFE.older || [])].filter((x) => x?.package) : [];
  // New deposits can be off on a network (never withdrawals): said before anything is signed, so no fee is spent.
  const open = async () => {
    if (N.moveOld && !forced) { await findSafe(); if (onOld()) throw Object.assign(new Error("New deposits go to your new Safe. Move your Safe first."), { code: "DepositsPaused" }); }
    if (N.noDeposits) throw Object.assign(new Error("New deposits are paused for now. Your Safe still works: withdrawals, cancels and rules are unaffected."), { code: "DepositsPaused" });
  };
  const onOld = () => !!safePkg && safePkg !== pkg;
  let foundAt = 0, forced = false; // moving to the newest package: from then on, only that one is read
  let safeId = null, safePkg = null, safeStrict = false, strictIds = new Set(), safeLine = null;
  const isvCache = {};
  async function sharedRef(id) {
    if (isvCache[id]) return isvCache[id];
    const d = await gql(`query($a:SuiAddress!){object(address:$a){owner{... on Shared{initialSharedVersion}}}}`, { a: id });
    const isv = d.object?.owner?.initialSharedVersion; if (isv == null) throw new Error("Sui couldn't find the Safe.");
    return (isvCache[id] = { id, isv: Number(isv) });
  }
  /** This wallet's Safe: found from the SafeCreated event it emitted (one Safe per owner and coin). */
  async function findSafe() {
    // (an older Safe is looked up again after a few seconds: the new one may have opened since, here or on another device)
    if (!pkg || (safeId && !(N.moveOld && onOld() && Date.now() - foundAt > 4000))) return safeId;
    const hits = [];
    for (const P of forced ? PKGS.slice(0, 1) : PKGS) {
      const d = await gql(`query($t:String!,$s:SuiAddress!){events(last:20,filter:{type:$t,sender:$s}){nodes{contents{json}}}}`, { t: `${P.package}::safe::SafeCreated`, s: me });
      const hit = (d.events?.nodes || []).map((n) => n.contents?.json).find((j) => j && normAddr(j.owner) === normAddr(me) && /::sui::SUI$/.test(String(j.coin?.name || j.coin || "")));
      if (hit) hits.push({ P, id: normAddr(hit.safe) });
      if (hit && !N.moveOld) break;
    }
    if (!hits.length) return null;
    // the newest one, unless an older one still holds something: that money is never out of sight
    let at = hits[0];
    for (const h of hits.slice(1)) {
      const d = await gql(`query($a:SuiAddress!){object(address:$a){asMoveObject{contents{json}}}}`, { a: h.id }), j = d.object?.asMoveObject?.contents?.json;
      if (num(j?.balance) > 0) { at = h; break; }
    }
    safePkg = at.P.package; safeStrict = !!at.P.strict; safeLine = at.P; foundAt = Date.now(); return (safeId = at.id);
  }
  /** The strict options, kept in a dynamic field of the Safe (none yet = both off). */
  async function readStrict(id) {
    const d = await gql(`query($a:SuiAddress!,$n:DynamicFieldName!){object(address:$a){dynamicField(name:$n){value{... on MoveValue{json}}}}}`,
      { a: id, n: { type: `${safePkg}::safe::StrictKey`, bcs: "AA==" } }); // an empty Move struct is one dummy bool
    const j = d.object?.dynamicField?.value?.json;
    return { trustedWaits: !!j?.trusted_waits, noExit: !!j?.no_exit, pending: (j?.pending || []).map((c) => ({ id: Number(c.id), change: { kind: Number(c.which) === 0 ? "SetTrustedWaits" : "SetNoExit", value: !!c.on }, readyAt: Number(c.ready_at) })) };
  }
  const num = (x) => (x == null ? 0 : Number(typeof x === "object" ? x.value ?? 0 : x));
  async function readSafe() {
    const id = await findSafe(); if (!id) return null;
    const d = await gql(`query($a:SuiAddress!){object(address:$a){asMoveObject{contents{json}}}}`, { a: id });
    const j = d.object?.asMoveObject?.contents?.json; if (!j) return null;
    const p = j.policy || {}, A = (a) => ({ a: normAddr(a), toBase58() { return this.a; }, toString() { return this.a; }, equals(o) { return !!o && normAddr(String(o)) === this.a; } });
    const withdrawals = (j.withdrawals || []).map((w) => ({ id: Number(w.id), amount: Number(w.amount), dest: A(w.dest), readyAt: Number(w.ready_at) }));
    const balance = num(j.balance);
    const strict = safeStrict ? await readStrict(id) : null;
    strictIds = new Set((strict?.pending || []).map((c) => c.id));
    const change = (c) => {
      const { kind, value } = variantOf(c);
      const v = kind === "SetDailyLimit" ? (opt(value) == null ? null : Number(opt(value)))
        : kind === "SetLockedUntil" ? (opt(value) == null ? null : Number(opt(value)))
        : kind === "SetGuardian" ? (opt(value) ? A(opt(value)) : null)
        : kind === "AddTrusted" || kind === "RemoveTrusted" ? A(value) : Number(value);
      return { kind, value: v };
    };
    return {
      owner: A(j.owner), address: A(id), balance, available: Math.max(0, balance - withdrawals.reduce((s, w) => s + w.amount, 0)),
      withdrawDelay: Number(p.withdraw_delay), ruleDelay: Number(p.rule_delay),
      dailyLimit: opt(p.daily_limit) == null ? null : Number(opt(p.daily_limit)), lockedUntil: opt(p.locked_until) == null ? null : Number(opt(p.locked_until)),
      guardian: opt(p.guardian) ? A(opt(p.guardian)) : null,
      trusted: (j.trusted || []).map(A), withdrawals,
      changes: [...(j.changes || []).map((c) => ({ id: Number(c.id), change: change(c.change), readyAt: Number(c.ready_at) })), ...(strict?.pending || [])],
      // null: this Safe's package predates the strict options
      strict: strict && { trustedWaits: strict.trustedWaits, noExit: strict.noExit },
      spentDay: Number(j.spent_day || 0), spentToday: Number(j.spent_today || 0),
    };
  }
  // Right after a transaction, the public servers can still list a coin or the Safe as it was before it. Sui refuses
  // what is built on that, before anything runs: built again from a fresh reading, up to 6 times.
  const fresh = async (go) => { for (let i = 0; ; i++) { try { return await go(); } catch (e) { if (!e?.stale || i >= 5) throw e; await new Promise((ok) => setTimeout(ok, 1500)); } } };
  /** Builds, checks (dry run), signs and sends one Safe call. Gas from the address balance when it can, else SUI coins. */
  const safeRun = (fn, args, dep) => (fn === "send_to_trusted" ? safeRun1(fn, args, dep) : fresh(() => safeRun1(fn, args, dep))); // (money going out to someone is never sent twice on a guess)
  async function safeRun1(fn, args, depositAmount = 0n) {
    if (!pkg) throw new Error("The Safe isn't on this Sui network yet.");
    const [sc, sb, ep] = await Promise.all([coins(SUI_COIN), balance(SUI_COIN), gql(`{epoch{epochId referenceGasPrice} chainIdentifier}`)]);
    const price = BigInt(ep.epoch.referenceGasPrice), dep = BigInt(depositAmount);
    let gas, cap;
    if (sb.inBalance >= dep + 2_000_000n) {
      const room = sb.inBalance - dep; cap = room < CAP ? room : CAP;
      gas = { payment: [], price, epoch: ep.epoch.epochId, chain: ep.chainIdentifier, nonce: crypto.getRandomValues(new Uint32Array(1))[0] };
    } else {
      const payment = sc.slice(0, 200), held = payment.reduce((n, c) => n + c.balance, 0n);
      if (held < dep + 2_000_000n) throw new Error(dep ? "Not enough SUI for this amount and the network fee." : "You need a little SUI to pay the network fee.");
      const room = held - dep; cap = room < CAP ? room : CAP; gas = { payment, price };
    }
    const target = fn === "create" ? pkg : safePkg || pkg; // a Safe is run by the package it was opened on
    const build = (budget) => safeTx({ sender: me, pkg: target, fn, args: typeof args === "function" ? args() : args, gas: { ...gas, budget } });
    try { return await execute(await finish(build, cap)); }
    catch (e) { const w = !e?.stale && explainSuiSafe(e?.message); if (w) throw new Error(w); throw e; }
  }
  /** Like safeRun, for several calls in one transaction (staking). */
  const callsRun = (calls, dep) => fresh(() => callsRun1(calls, dep));
  async function callsRun1(calls, depositAmount = 0n) {
    const [sc, sb, ep] = await Promise.all([coins(SUI_COIN), balance(SUI_COIN), gql(`{epoch{epochId referenceGasPrice} chainIdentifier}`)]);
    const price = BigInt(ep.epoch.referenceGasPrice), dep = BigInt(depositAmount);
    let gas, cap;
    if (sb.inBalance >= dep + 2_000_000n) {
      const room = sb.inBalance - dep; cap = room < CAP ? room : CAP;
      gas = { payment: [], price, epoch: ep.epoch.epochId, chain: ep.chainIdentifier, nonce: crypto.getRandomValues(new Uint32Array(1))[0] };
    } else {
      const payment = sc.slice(0, 200), held = payment.reduce((n, c) => n + c.balance, 0n);
      if (held < dep + 2_000_000n) throw new Error(dep ? "Not enough SUI for this amount and the network fee." : "You need a little SUI to pay the network fee.");
      const room = held - dep; cap = room < CAP ? room : CAP; gas = { payment, price };
    }
    const build = (budget) => callsTx({ sender: me, calls: typeof calls === "function" ? calls() : calls, gas: { ...gas, budget } });
    try { return await execute(await finish(build, cap)); }
    catch (e) { const w = !e?.stale && explainSuiSafe(e?.message); if (w) throw new Error(w); throw e; }
  }
  /** The Safe's stakes: its Stakes record and each StakedSui, read from the Safe's dynamic fields. */
  async function readStakes() {
    const id = await findSafe(); if (!id) return null;
    const d = await gql(`query($a:SuiAddress!){epoch{epochId} object(address:$a){dynamicFields(first:20){nodes{name{type{repr}} value{__typename ... on MoveValue{json} ... on MoveObject{address contents{json}}}}}}}`, { a: id });
    const nodes = d.object?.dynamicFields?.nodes || [], epoch = Number(d.epoch?.epochId || 0);
    const rec = nodes.find((n) => /::safe::StakesKey$/.test(n.name?.type?.repr || ""))?.value?.json?.items || [];
    const objs = Object.fromEntries(nodes.filter((n) => n.value?.__typename === "MoveObject").map((n) => [normAddr(n.value.address), n.value.contents?.json || {}]));
    return rec.map((r) => { const o = objs[normAddr(r.id)] || {}, act = Number(o.stake_activation_epoch ?? 0);
      return { id: normAddr(r.id), principal: Number(r.principal), validator: normAddr(r.validator), status: act > epoch ? "activating" : "active" }; });
  }
  /** A validator to stake with: the best yield among those keeping 5% or less commission. */
  async function pickValidator() {
    try {
      const d = await gql(`{epoch{validatorSet{activeValidators(first:50){nodes{address{address} name commissionRate apy}}}}}`);
      const v = (d.epoch?.validatorSet?.activeValidators?.nodes || []).filter((x) => Number(x.commissionRate) <= 500).sort((a, b) => Number(b.apy) - Number(a.apy));
      if (v[0]) return { addr: normAddr(v[0].address.address), name: v[0].name };
    } catch (_) {}
    const d = await gql(`{epoch{validatorSet{activeValidators(first:1){nodes{address{address} name}}}}}`);
    const x = d.epoch?.validatorSet?.activeValidators?.nodes?.[0]; if (!x) throw new Error("Sui didn't list any validator right now. Try again in a minute.");
    return { addr: normAddr(x.address.address), name: x.name };
  }
  /** Whether a waiting change is a strict-option one (read fresh: this connection may not have read the Safe yet). */
  const isStrictId = async (id) => { await findSafe(); if (safeStrict) await readSafe(); return strictIds.has(Number(id)); };
  const safeObj = async () => { const id = await findSafe(); if (!id) throw new Error("Open your Safe on Sui first."); return { obj: await sharedRef(id) }; };
  const toSecs = (v) => BigInt(Math.round(Number(v)));
  async function propose(c) {
    // Only the requested change is encoded (each kind takes a different value type).
    const v = c.value, make = {
      SetWithdrawDelay: () => ["set_withdraw_delay", u64(toSecs(v))], SetRuleDelay: () => ["set_rule_delay", u64(toSecs(v))],
      SetDailyLimit: () => ["set_daily_limit", optU64(v == null ? null : BigInt(Math.round(Number(v))))], SetLockedUntil: () => ["set_locked_until", optU64(v == null ? null : toSecs(v))],
      SetGuardian: () => ["set_guardian", optAddr(v == null ? null : String(v))], AddTrusted: () => ["add_trusted", addr(String(v))], RemoveTrusted: () => ["remove_trusted", addr(String(v))],
      SetTrustedWaits: () => ["set_trusted_waits", Uint8Array.of(v ? 1 : 0)], SetNoExit: () => ["set_no_exit", Uint8Array.of(v ? 1 : 0)],
    }[c.kind];
    if (!make) throw new Error("Unknown rule change " + c.kind);
    if ((c.kind === "AddTrusted" || (c.kind === "SetGuardian" && v != null)) && !fullSuiAddr(String(v))) throw new Error("That isn't a full Sui address (64 characters after 0x).");
    const s = await safeObj(), [fn, arg] = make();
    if (/^Set(TrustedWaits|NoExit)$/.test(c.kind) && !safeStrict) throw new Error("Your Sui Safe was opened before strict options existed, so it can't use them.");
    return safeRun(fn, [s, { pure: arg }, { clock: true }]);
  }

  async function execute(tx) {
    const { signature, digest } = signTx(tx, priv);
    emitSent(digest);
    let d; try { d = await gql(`mutation($t:Base64!,$s:[Base64!]!){executeTransaction(transactionDataBcs:$t,signatures:$s){effects{digest status executionError{message}}}}`, { t: b64(tx), s: [signature] }); }
    catch (e) {
      if (!STALE.test(String(e?.message))) throw e;
      // refused as out of date: make sure this very transaction didn't go through before anything is built again
      await new Promise((ok) => setTimeout(ok, 1500));
      const t = await gql(`query($d:String!){transaction(digest:$d){effects{status}}}`, { d: digest });
      if (t.transaction?.effects) { if (t.transaction.effects.status === "SUCCESS") return digest; throw e; }
      throw Object.assign(new Error("Sui's servers were a few seconds behind. Nothing was sent: try again."), { stale: true });
    }
    const e = d.executeTransaction?.effects;
    if (e?.status && e.status !== "SUCCESS") throw new Error(`Sui refused the transaction: ${e.executionError?.message || e.status}`);
    return e?.digest || digest;
  }
  return {
    N, address: me, key: (s) => normAddr(s),
    isAddress: (s) => fullSuiAddr(s),
    explain: (e) => ({ message: String(e?.message || e) }),
    // Balances in the wallet's common units: the coin in 1e9 (mist already is), USDC in 1e6.
    async balances() {
      const [s, u] = await Promise.all([balance(SUI_COIN), balance(N.usdc).catch(() => ({ total: 0n }))]);
      return { native: Number(s.total), usdc: Number(u.total) };
    },
    hasVaults: !!pkg,
    /** Staking SUI from the Safe (one shape with the other networks). Unstaking brings it straight back into the Safe. */
    staking: N.staking ? {
      kind: "sui", apy: "about 3%", unstakeTime: "right away",
      async fetch() {
        await findSafe();
        if (!safeLine?.staking || !safeLine.fees) return { open: false, staked: 0, rewards: 0, items: [], room: false };
        const list = (await readStakes()) || [];
        const items = list.map((x) => ({ id: x.id, amount: x.principal, principal: x.principal, rewards: 0, status: x.status, eta: 0, who: x.validator }));
        return { open: true, staked: items.reduce((t, x) => t + x.amount, 0), rewards: null, items, room: items.length < 4, feePct: 8 };
      },
      async stake(amount, from = "safe") {
        if (from === "wallet") await open();
        const s = await safeObj(); if (!safeLine?.staking) throw new Error("Staking isn't on for this Safe yet.");
        if (amount < 1e9) throw new Error("Sui stakes 1 SUI or more.");
        const v = await pickValidator(), at = safeLine.latest || safeLine.package;
        const calls = [...(from === "wallet" ? [{ pkg: at, fn: "deposit", types: [SUI_COIN], args: [s, { deposit: BigInt(amount) }] }] : []),
          { pkg: at, fn: "stake", args: [s, { obj: SUI_SYSTEM }, { idAddr: v.addr }, { pure: u64(amount) }] }];
        return callsRun(calls, from === "wallet" ? BigInt(amount) : 0n);
      },
      async unstake(item) {
        const s = await safeObj(), at = safeLine.latest || safeLine.package;
        return callsRun([{ pkg: at, fn: "unstake", args: [s, { obj: SUI_SYSTEM }, { obj: await sharedRef(normAddr(safeLine.fees)) }, { idAddr: item.id }] }]);
      },
      async reclaim() { throw new Error("On Sui, unstaking already brings it back into your Safe."); },
    } : null,
    async vault() { const v = pkg ? await readSafe() : null; return v ? { main: v, usdc: null, renew: !!N.moveOld && onOld() } : null; },
    vaultAddress: () => safeId,
    get safeAt() { return safePkg ? { address: safePkg } : null; },
    /** Is this wallet's Safe on an older package, which takes no new money? */
    depPaused: N.moveOld ? async () => { await findSafe(); return !forced && onOld(); } : null,
    /** Moving to the newest package: from now on this network's Safe actions go there (the older Safe is being emptied into it). */
    useNew() { forced = true; safeId = null; safePkg = null; safeStrict = false; safeLine = null; return PKGS.length > 1; },
    async createVault(kind = "strong", { guardian = null, until = null } = {}) {
      await open();
      // one Safe per wallet: an older package's Safe counts too (each package has its own registry)
      safeId = null; if (await findSafe()) throw new Error(SAFE_ERRORS[14]);
      const [wd, rd] = SUI_PRESETS[kind] || SUI_PRESETS.strong;
      const r = await safeRun("create", [{ obj: await sharedRef(normAddr(SAFE.registry)) }, { pure: u64(wd) }, { pure: u64(rd) }, { pure: optU64(null) }, { pure: optU64(until) }, { pure: optAddr(guardian) }, { clock: true }]);
      // Sui's index lists the new Safe a few seconds after it opens: wait for it, so what comes next (your rules, a deposit) goes into it
      safeId = null; for (let i = 0; i < 16; i++) { if (await findSafe().catch(() => null)) break; await new Promise((ok) => setTimeout(ok, 1500)); }
      // A new Safe starts with "Trusted sends also wait" on, where the package has the strict options: stricter, so at once.
      if (safeStrict) await propose({ kind: "SetTrustedWaits", value: true }).catch((e) => console.warn("trusted waits", e));
      return r;
    },
    async protect(asset, amount) { if (asset !== "native") throw new Error("On Sui, the Safe holds SUI for now."); await open(); return safeRun("deposit", [await safeObj(), { deposit: BigInt(Math.round(amount)) }], BigInt(Math.round(amount))); },
    async request(asset, dest, amount) { if (!fullSuiAddr(dest)) throw new Error("That isn't a full Sui address (64 characters after 0x)."); if (asset !== "native") throw new Error("On Sui, the Safe holds SUI for now."); return safeRun("request_withdrawal", [await safeObj(), { pure: addr(String(dest)) }, { pure: u64(BigInt(Math.round(amount))) }, { clock: true }]); },
    async sendTrusted(asset, dest, amount) { if (!fullSuiAddr(dest)) throw new Error("That isn't a full Sui address (64 characters after 0x)."); return safeRun("send_to_trusted", [await safeObj(), { pure: addr(String(dest)) }, { pure: u64(BigInt(Math.round(amount))) }, { clock: true }]); },
    async cancel(asset, id) { return safeRun("cancel_withdrawal", [await safeObj(), { pure: u64(id) }]); },
    async execute(asset, id) { return safeRun("execute_withdrawal", [await safeObj(), { pure: u64(id) }, { clock: true }]); },
    propose,
    // strict-option changes have their own queue in the Safe
    async cancelChange(id) { const s = await safeObj(); return safeRun((await isStrictId(id)) ? "cancel_strict_change" : "cancel_change", [s, { pure: u64(id) }]); },
    async applyChange(id) { const s = await safeObj(); return safeRun((await isStrictId(id)) ? "apply_strict_change" : "apply_change", [s, { pure: u64(id) }, { clock: true }]); },
    async chainTime() { const d = await gql(`{checkpoint{timestamp}}`); return Math.floor(Date.parse(d.checkpoint.timestamp) / 1000); },
    reserve: (asset) => (asset === "native" ? 10_000_000 : 0), // keep 0.01 SUI for fees
    feeText: () => "≈ 0.002 SUI",
    async send(asset, to, amount) {
      if (!fullSuiAddr(to)) throw new Error(/^0x[0-9a-fA-F]{40}$/.test(String(to).trim()) ? "That's an Ethereum address, not a Sui one. Sui addresses have 64 characters after 0x." : "That isn't a Sui address.");
      if (asset === "usdc") return execute(await plan(N.usdc, to, BigInt(Math.round(amount))));
      return execute(await plan(SUI_COIN, to, BigInt(Math.round(amount))));
    },
    /** Bridges (LI.FI) from Sui: LI.FI's transaction runs first on a copy of the chain. Only the coin you chose may
     *  leave this address, at most the amount you chose, plus a little SUI for the network fee. Anything else, and
     *  Ecrin refuses to sign. Returns the digest. */
    async bridgeSend({ tx, fromToken, fromAmount }, dry = false) {
      const bytes = Uint8Array.from(atob(String(tx?.sui || "")), (c) => c.charCodeAt(0));
      if (!bytes.length) throw new Error("This bridge sent a Sui transaction Ecrin can't read. Ecrin refused it.");
      const shortSui = async (why) => { if (!/insufficient ?gas|gas ?balance ?too ?low|balance of gas object|insufficient ?coin ?balance|insufficientbalance/i.test(why)) return; const s = await balance(SUI_COIN).catch(() => null), have = s ? Number(s.total) / 1e9 : 0;
        throw Object.assign(new Error("Not enough SUI for the network fee. Keep about 0.02 SUI in this Wallet."), { gas: { short: true, need: 0.02, have } }); };
      const sim = await gql(`query($t:JSON!){simulateTransaction(transaction:$t){effects{status executionError{message} balanceChanges{nodes{owner{address} amount coinType{repr}}}}}}`, { t: { bcs: { value: b64(bytes) } } }).catch(async (x) => { await shortSui(String(x?.message || x)); throw x; });
      const e = sim.simulateTransaction?.effects;
      if (!e) throw new Error("Sui couldn't check this bridge. Try again in a moment.");
      if (e.status !== "SUCCESS") await shortSui(String(e.executionError?.message || ""));
      if (e.status !== "SUCCESS") throw new Error(`This bridge would fail right now: ${e.executionError?.message || e.status}`);
      const refused = suiBridgeCheck(e.balanceChanges?.nodes || [], me, fromToken, fromAmount);
      if (refused) throw new Error(refused);
      return dry ? { short: false } : execute(bytes);
    },
    /** Before you confirm: would this swap run short of SUI for its fee? The same simulation, nothing signed. null: couldn't tell. */
    async bridgeCheck(d) { try { return await this.bridgeSend(d, true); } catch (e) { return e.gas || null; } },
    async listTokens() { return []; },
    async sendToken(t, to, raw) {
      if (!fullSuiAddr(to)) throw new Error(/^0x[0-9a-fA-F]{40}$/.test(String(to).trim()) ? "That's an Ethereum address, not a Sui one. Sui addresses have 64 characters after 0x." : "That isn't a Sui address.");
      return execute(await plan(t.mint, to, BigInt(raw)));
    },
    plan, // for tests
    // Recent activity: transactions that touched this address, newest first.
    async history(n = 20) {
      const d = await gql(`query($o:SuiAddress!,$n:Int){transactions(last:$n,filter:{affectedAddress:$o}){nodes{digest sender{address} effects{status timestamp balanceChangesJson}}}}`, { o: me, n });
      return (d.transactions?.nodes || []).reverse().map((t) => ({ sig: t.digest, from: t.sender?.address, ok: t.effects?.status === "SUCCESS", time: t.effects?.timestamp ? Date.parse(t.effects.timestamp) / 1000 : null, changes: t.effects?.balanceChangesJson }));
    },
  };
}
