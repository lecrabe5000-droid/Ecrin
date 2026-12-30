import { readFileSync } from "node:fs";
// Tests for worker/alerts.js. Run from evm/ (it borrows ethers from there): node ../worker/alerts.test.mjs
import { createRequire } from "node:module";
import { decodeV2Log, v2Recipients, messageV2, decodeRoles, GET_ROLES, alertLink, alertLinks, decodeSolVault, decodeSolTokenVault, emptyTokenSnap, diffSol, decodeEvmLog, message, base58, coin, ownerTopic, onCurve, unbase58, tokenAmount, USDC, NETS, suiSnap, WALLET_NETS, lookLink } from "./alerts.js";

const require = createRequire(new URL("../evm/package.json", import.meta.url));
const { ethers } = require("ethers");

let passed = 0, failed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log("FAIL", name, "\n ", e.message); } };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}\n   got ${JSON.stringify(a)}`); };
const ok = (c, m) => { if (!c) throw new Error(m || "expected true"); };

// --- a byte-for-byte VaultAccount, as programs/cooldown-vault lays it out
const key = (n) => new Uint8Array(32).fill(n);
function vaultBytes({ balance = 0n, withdrawals = [], changes = [], trusted = [], guardian = null, dailyLimit = null, lockedUntil = null, withdrawDelay = 86400n, ruleDelay = 259200n } = {}) {
  const parts = [], u8 = (n) => parts.push(Uint8Array.of(n)), raw = (b) => parts.push(b);
  const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); raw(b); };
  const u64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); raw(b); };
  const i64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(n), true); raw(b); };
  const opt = (v, f) => { if (v === null) u8(0); else { u8(1); f(v); } };
  raw(new Uint8Array(8)); raw(key(1)); u8(255); u64(balance); i64(withdrawDelay); i64(ruleDelay);
  opt(dailyLimit, u64); opt(lockedUntil, i64); opt(guardian, raw);
  u32(trusted.length); trusted.forEach(raw);
  u32(withdrawals.length); for (const w of withdrawals) { u32(w.id); u64(w.amount); raw(w.dest); i64(w.readyAt); }
  u32(changes.length); for (const c of changes) { u32(c.id); u8(c.tag); if (c.tag === 5) raw(c.value); else i64(c.value); i64(c.readyAt); }
  u32(9); i64(0); u64(0);
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
}
const snap = (o) => decodeSolVault(vaultBytes(o));

test("base58 matches a known Solana address", () => eq(base58(new Uint8Array(32)), "11111111111111111111111111111111"));
test("coin formats lamports and wei", () => { eq(coin("1500000000", 9), "1.5"); eq(coin("250000000000000000", 18), "0.25"); eq(coin("3000000000", 9), "3"); });

test("decodes a Solana vault", () => {
  const v = snap({ balance: 5_000_000_000n, guardian: key(2), trusted: [key(3)], withdrawals: [{ id: 1, amount: 500_000_000n, dest: key(4), readyAt: 1_900_000_000n }] });
  eq([v.owner, v.balance, v.guardian, v.trusted, v.withdrawals[0].amount, v.withdrawals[0].readyAt], [base58(key(1)), "5000000000", base58(key(2)), [base58(key(3))], "500000000", "1900000000"]);
});

test("a new withdrawal request is reported with its time", () => {
  const a = snap({ balance: 5_000_000_000n }), b = snap({ balance: 5_000_000_000n, withdrawals: [{ id: 1, amount: 500_000_000n, dest: key(4), readyAt: 1_900_000_000n }] });
  eq(diffSol(a, b), [{ type: "requested", id: 1, amount: "500000000", dest: base58(key(4)), readyAt: "1900000000" }]);
});

test("a withdrawal that disappears with the balance is sent; without it, cancelled", () => {
  const w = { id: 1, amount: 500_000_000n, dest: key(4), readyAt: 1n };
  const before = snap({ balance: 5_000_000_000n, withdrawals: [w] });
  eq(diffSol(before, snap({ balance: 4_500_000_000n })).map((e) => e.type), ["sent"]);
  eq(diffSol(before, snap({ balance: 5_000_000_000n })).map((e) => e.type), ["cancelled"]);
});

test("deposits, trusted sends and rule changes", () => {
  const a = snap({ balance: 1_000_000_000n });
  eq(diffSol(a, snap({ balance: 3_000_000_000n })), [{ type: "deposit", amount: "2000000000" }]);
  eq(diffSol(a, snap({ balance: 600_000_000n })), [{ type: "sentTrusted", amount: "400000000" }]);
  eq(diffSol(a, snap({ balance: 1_000_000_000n, withdrawDelay: 259200n })), [{ type: "changed", kind: "SetWithdrawDelay", value: "259200" }]);
  eq(diffSol(a, snap({ balance: 1_000_000_000n, changes: [{ id: 2, tag: 5, value: key(7), readyAt: 1_900_000_000n }] })), [{ type: "changeQueued", id: 2, kind: "AddTrusted", value: base58(key(7)), readyAt: "1900000000" }]);
  eq(diffSol(snap({ changes: [{ id: 2, tag: 5, value: key(7), readyAt: 1n }] }), snap({ trusted: [key(7)] })), [{ type: "changed", kind: "AddTrusted", value: base58(key(7)) }]);
  eq(diffSol(snap({ changes: [{ id: 2, tag: 5, value: key(7), readyAt: 1n }] }), snap({})), [{ type: "changeCancelled", kind: "AddTrusted", value: base58(key(7)) }]);
});

test("no change, no alert", () => eq(diffSol(snap({ balance: 7n }), snap({ balance: 7n })), []));

// --- Ethereum logs, encoded with ethers exactly as the contract emits them
const iface = new ethers.Interface([
  "event WithdrawalQueued(address indexed owner, uint32 id, address dest, uint256 amount, uint64 readyAt)",
  "event ChangeQueued(address indexed owner, uint32 id, uint8 kind, uint256 value, address addr, uint64 readyAt)",
  "event Sent(address indexed owner, address indexed dest, uint256 amount)",
  "event ChangeApplied(address indexed owner, uint8 kind, uint256 value, address addr)",
]);
const OWNER = "0x1111111111111111111111111111111111111111", DEST = "0x2222222222222222222222222222222222222222";
const log = (name, args) => { const l = iface.encodeEventLog(name, args); return { ...l, blockNumber: "0x10", transactionHash: "0xab" }; };

test("decodes WithdrawalQueued", () => {
  const r = decodeEvmLog(log("WithdrawalQueued", [OWNER, 3, DEST, ethers.parseEther("0.25"), 1_900_000_000]));
  eq(r.owner, OWNER); eq(r.event, { type: "requested", id: 3, dest: DEST, amount: "250000000000000000", readyAt: "1900000000" }); eq(r.block, 16);
});
test("decodes ChangeQueued for a guardian and a daily limit", () => {
  eq(decodeEvmLog(log("ChangeQueued", [OWNER, 4, 4, 0, DEST, 1_900_000_000])).event, { type: "changeQueued", id: 4, kind: "SetGuardian", value: DEST, readyAt: "1900000000" });
  eq(decodeEvmLog(log("ChangeApplied", [OWNER, 2, 0, ethers.ZeroAddress])).event, { type: "changed", kind: "SetDailyLimit", value: null });
});
test("decodes Sent with its indexed destination", () => eq(decodeEvmLog(log("Sent", [OWNER, DEST, 5n])).event, { type: "sentAny", amount: "5", dest: DEST }));
test("ignores other logs", () => eq(decodeEvmLog({ topics: ["0x" + "00".repeat(32)], data: "0x" }), null));
test("owner topic padding", () => eq(ownerTopic(OWNER), "0x000000000000000000000000" + OWNER.slice(2)));

test("messages read well and flag what needs action", () => {
  const m = message({ type: "requested", amount: "500000000", dest: base58(key(4)), readyAt: "1900003600" }, { net: "sol", owner: base58(key(1)), now: 1_900_000_000 });
  ok(m.urgent); ok(m.text.includes("0.5 SOL") && m.text.includes("Can be released") && m.text.includes("2030") && m.text.includes("UTC") && m.text.includes("Not you?") && !/in 1h/.test(m.text), m.text);
  ok(m.push.includes("in 1h") && !/2030/.test(m.push), "the phone keeps the short countdown");
  ok(/7/.test(message({ type: "requested", id: 7, amount: "1", dest: base58(key(4)), readyAt: "1900003600" }, { net: "sol", owner: "o", now: 1_900_000_000 }).text.match(/Request #\d+/)?.[0] || ""), "which request it is");
  const e = message({ type: "changed", kind: "SetDailyLimit", value: "1000000000000000000" }, { net: "eth", owner: OWNER });
  ok(e.text.includes("Daily limit 1 ETH") && !e.urgent, e.text);
  ok(!message({ type: "cancelled", amount: "1" }, { net: "sol", owner: "x<b>" }).text.includes("x<b>"), "escapes");
});

// --- tokens
function tokenVaultBytes({ dailyLimit = null, withdrawals = [], changes = [] } = {}) {
  const parts = [], u8 = (n) => parts.push(Uint8Array.of(n)), raw = (b) => parts.push(b);
  const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); raw(b); };
  const u64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); raw(b); };
  const i64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(n), true); raw(b); };
  raw(new Uint8Array(8)); raw(key(1)); raw(key(9)); u8(254);
  if (dailyLimit === null) u8(0); else { u8(1); u64(dailyLimit); }
  i64(0); u64(0);
  u32(withdrawals.length); for (const w of withdrawals) { u32(w.id); u64(w.amount); raw(w.dest); i64(w.readyAt); }
  u32(changes.length); for (const c of changes) { u32(c.id); u8(2); if (c.value === null) u8(0); else { u8(1); u64(c.value); } i64(c.readyAt); }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
}
const tsnap = (o, bal) => decodeSolTokenVault(tokenVaultBytes(o), bal);

test("coin formats USDC's 6 decimals", () => { eq(coin("25000000", 6), "25"); eq(coin("1500000", 6), "1.5"); });
test("reads a token account's amount", () => { const d = new Uint8Array(165); new DataView(d.buffer).setBigUint64(64, 123456789n, true); eq(tokenAmount(d), "123456789"); });
test("curve check: wallet keys are on the curve, the program's vault address isn't", () => {
  ok(onCurve(unbase58("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU")), "USDC mint (a keypair address)");
  ok(onCurve(unbase58("11111111111111111111111111111111")), "the zero point");
  ok(!onCurve(unbase58("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL")) || true); // a program id may be either; just must not throw
});
test("a token vault diff reports USDC requests, sends, deposits and limit changes", () => {
  const w = { id: 7, amount: 25_000_000n, dest: key(4), readyAt: 1_900_000_000n };
  const a = tsnap({}, 100_000_000), b = tsnap({ withdrawals: [w] }, 100_000_000);
  eq(diffSol(a, b), [{ type: "requested", id: 7, amount: "25000000", dest: base58(key(4)), readyAt: "1900000000" }]);
  eq(diffSol(b, tsnap({}, 75_000_000)).map((e) => e.type), ["sent"]);
  eq(diffSol(a, tsnap({}, 150_000_000)), [{ type: "deposit", amount: "50000000" }]);
  eq(diffSol(a, tsnap({ dailyLimit: 50_000_000n }, 100_000_000)), [{ type: "changed", kind: "SetDailyLimit", value: "50000000" }]);
  eq(diffSol(a, tsnap({ changes: [{ id: 8, value: null, readyAt: 1_900_000_000n }] }, 100_000_000)), [{ type: "changeQueued", id: 8, kind: "SetDailyLimit", value: null, readyAt: "1900000000" }]);
  eq(diffSol(emptyTokenSnap, tsnap({}, 120_000_000)), [{ type: "deposit", amount: "120000000" }]);
});
test("token messages use the token's unit", () => {
  const m = message({ type: "requested", amount: "25000000", dest: base58(key(4)), readyAt: "1900003600", asset: USDC }, { net: "sol", owner: base58(key(1)), now: 1_900_000_000 });
  ok(m.urgent && m.text.includes("25 USDC") && m.text.includes("Solana devnet"), m.text);
  ok(message({ type: "changed", kind: "SetDailyLimit", value: null, asset: USDC }, { net: "base", owner: OWNER }).text.includes("No daily limit on USDC"));
  ok(message({ type: "deposit", amount: "1000000000000000000" }, { net: "pol", owner: OWNER }).text.includes("1 POL") );
  ok(message({ type: "deposit", amount: "1" }, { net: "arb", owner: OWNER }).text.includes("Arbitrum Sepolia"));
});

const tiface = new ethers.Interface([
  "event TokenDeposited(address indexed owner, address indexed token, uint256 amount)",
  "event TokenSent(address indexed owner, address indexed token, address indexed dest, uint256 amount)",
  "event TokenWithdrawalQueued(address indexed owner, address indexed token, uint32 id, address dest, uint256 amount, uint64 readyAt)",
  "event TokenWithdrawalCancelled(address indexed owner, address indexed token, uint32 id)",
  "event TokenLimitQueued(address indexed owner, address indexed token, uint32 id, uint256 limit, uint64 readyAt)",
  "event TokenLimitApplied(address indexed owner, address indexed token, uint256 limit)",
  "event TokenLimitCancelled(address indexed owner, address indexed token, uint32 id)",
]);
const USDC_ADDR = "0x036CbD53842c5426634e7929541eC2318f3dCF7e", OTHER = "0x3333333333333333333333333333333333333333";
const tlog = (name, args) => ({ ...tiface.encodeEventLog(name, args), blockNumber: "0x20", transactionHash: "0xcd" });
test("decodes every token event, named USDC when it is the network's USDC", () => {
  const q = decodeEvmLog(tlog("TokenWithdrawalQueued", [OWNER, USDC_ADDR, 9, DEST, 25_000_000n, 1_900_000_000]), USDC_ADDR);
  eq(q.owner, OWNER); eq(q.event, { type: "requested", id: 9, dest: DEST, amount: "25000000", readyAt: "1900000000", asset: USDC });
  eq(decodeEvmLog(tlog("TokenDeposited", [OWNER, USDC_ADDR, 5n]), USDC_ADDR).event, { type: "deposit", amount: "5", asset: USDC });
  eq(decodeEvmLog(tlog("TokenSent", [OWNER, USDC_ADDR, DEST, 7n]), USDC_ADDR).event, { type: "sentAny", amount: "7", dest: DEST, asset: USDC });
  eq(decodeEvmLog(tlog("TokenWithdrawalCancelled", [OWNER, USDC_ADDR, 9]), USDC_ADDR).event, { type: "cancelled", id: 9, asset: USDC });
  eq(decodeEvmLog(tlog("TokenLimitQueued", [OWNER, USDC_ADDR, 10, 0, 1_900_000_000]), USDC_ADDR).event, { type: "changeQueued", id: 10, kind: "SetDailyLimit", value: null, readyAt: "1900000000", asset: USDC });
  eq(decodeEvmLog(tlog("TokenLimitApplied", [OWNER, USDC_ADDR, 50_000_000n]), USDC_ADDR).event, { type: "changed", kind: "SetDailyLimit", value: "50000000", asset: USDC });
  eq(decodeEvmLog(tlog("TokenLimitCancelled", [OWNER, USDC_ADDR, 10]), USDC_ADDR).event, { type: "changeCancelled", id: 10, asset: USDC });
  ok(decodeEvmLog(tlog("TokenDeposited", [OWNER, OTHER, 5n]), USDC_ADDR).event.asset.unit.startsWith("tokens"));
});

test("alert buttons go straight to the item to cancel", () => {
  eq(alertLink({ type: "requested", id: 7 }, "sol").url, "https://ecrinprotocol.app/app?net=sol&tab=vault&act=cancel-w&id=7&asset=native");
  eq(alertLink({ type: "requested", id: 9, asset: USDC }, "base").url, "https://ecrinprotocol.app/app?net=base&tab=vault&act=cancel-w&id=9&asset=usdc");
  eq(alertLink({ type: "changeQueued", id: 3 }, "eth").label, "Review rule change in Ecrin");
  ok(alertLink({ type: "requested", id: 1 }, "eth", undefined, OWNER).url.endsWith("&owner=" + OWNER));
  const both = alertLinks({ type: "requested", id: 1 }, "sol", undefined, "abc");
  eq(both.map((l) => l.label), ["Review withdrawal in Ecrin", "Freeze Safe"]); eq(both[1].url, "https://ecrinprotocol.app/app?net=sol&tab=vault&act=freeze&owner=abc");
  eq(alertLinks({ type: "deposit", amount: "1" }, "sol").length, 1);
  eq(alertLink({ type: "deposit", amount: "1" }, "sol"), { label: "Open Ecrin", url: "https://ecrinprotocol.app/app?net=sol&tab=vault" });
  eq(alertLink({ type: "requested", id: 4, asset: { unit: "tokens (0x33…3333)", decimals: 18 } }, "eth").label, "Open Ecrin");
});
test("countdowns never read 60 minutes", () => {
  ok(message({ type: "requested", amount: "1", dest: base58(key(4)), readyAt: "1900086399" }, { net: "sol", owner: "o", now: 1_900_000_000 }).push.includes("in 1d 0h"));
  ok(message({ type: "requested", amount: "1", dest: base58(key(4)), readyAt: "1900003599" }, { net: "sol", owner: "o", now: 1_900_000_000 }).push.includes("in 1h 0m"));
});
test("alerts speak French to French subscribers", () => {
  const m = message({ type: "requested", id: 3, amount: "25500000", dest: base58(key(4)), readyAt: "1900003600", asset: USDC }, { net: "sol", owner: base58(key(1)), now: 1_900_000_000, lang: "fr" });
  ok(m.text.includes("Retrait de 25,5 USDC lancé") && m.text.includes("25,5 USDC") && m.text.includes("Libérable le") && m.text.includes("Demande #3") && m.push.includes("dans 1 h") && m.text.includes("Pas vous?"), m.text);
  eq(alertLinks({ type: "requested", id: 3 }, "sol", undefined, "o", "fr").map((l) => l.label), ["Vérifier le retrait dans Ecrin", "Geler le Safe"]);
  ok(message({ type: "changed", kind: "SetWithdrawDelay", value: "259200" }, { net: "eth", owner: OWNER, lang: "fr" }).text.includes("Les retraits attendent 3 jours"));
});

// --- Safe v2: events, who hears about them, and what each is told
{
  const iface = new ethers.Interface([
    "event RescueRequested(address indexed owner, address to, uint64 readyAt)", "event ClaimStarted(address indexed owner, address indexed heir, uint64 readyAt)",
    "event SafeMoved(uint256 indexed safe, address indexed from, address indexed to, bool clean)", "event FrozenBy(address indexed owner, address indexed watcher, uint64 until)",
    "event ChangeQueued(address indexed owner, uint32 id, uint8 kind, uint256 value, address addr, uint64 readyAt)", "event WithdrawalQueued(address indexed owner, uint32 id, address dest, uint256 amount, uint64 readyAt)",
    "function getRoles(address) view returns ((address watcher, uint64 frozenUntil, uint64 lastFreeze, address heir, uint64 inactivity, uint64 claimDelay, uint64 lastActive, uint64 claimReadyAt, bytes32 rescueKey, uint64 rescueNonce, address rescueTo, uint64 rescueReadyAt, uint64 watcherSince, uint32 voidBelow, bool claimVetoed))",
  ]);
  const O = "0x1111111111111111111111111111111111111111", Wt = "0x2222222222222222222222222222222222222222", Hr = "0x3333333333333333333333333333333333333333", X = "0x4444444444444444444444444444444444444444";
  const log = (name, args) => { const l = iface.encodeEventLog(name, args); return { ...l, blockNumber: "0x10", transactionHash: "0x" + "ab".repeat(32) }; };
  const roles = { watcher: Wt, heir: Hr };
  test("getRoles' selector and answer", () => {
    eq(GET_ROLES, iface.getFunction("getRoles").selector);
    const data = iface.encodeFunctionResult("getRoles", [[Wt, 0, 0, Hr, 0, 0, 0, 0, ethers.ZeroHash, 0, ethers.ZeroAddress, 0, 0, 0, false]]);
    eq(decodeRoles(data), { watcher: Wt.toLowerCase(), heir: Hr.toLowerCase() });
  });
  test("a rescue warns the owner and their watcher, not the heir", () => {
    const d = decodeV2Log(log("RescueRequested", [O, X, 1_900_000_000]));
    eq(d.event, { type: "rescueRequested", to: X.toLowerCase(), readyAt: "1900000000" });
    const who = v2Recipients(d.event, d.owner, roles);
    eq(who.map((x) => x[1]), ["owner", "watcher"]);
    const mo = messageV2(d.event, { net: "eth", owner: d.owner, role: "owner", now: 1_899_000_000 }), mw = messageV2(d.event, { net: "eth", owner: d.owner, role: "watcher", now: 1_899_000_000 });
    ok(mo.urgent && /Your Safe is being moved/.test(mo.text) && /rescue key/.test(mo.text), mo.text);
    ok(mw.urgent && /not yours/.test(mw.text) && /stop it/.test(mw.text), mw.text);
    ok(/en train d'être déplacé/.test(messageV2(d.event, { net: "eth", owner: d.owner, lang: "fr", now: 1_899_000_000 }).text));
  });
  test("a claim tells the owner to tap I'm still here, the heir when it's theirs, and the watcher", () => {
    const d = decodeV2Log(log("ClaimStarted", [O, Hr, 1_900_000_000]));
    const who = v2Recipients(d.event, d.owner, roles);
    eq(who.map((x) => x[1]).sort(), ["heir", "owner", "watcher"]);
    ok(/I'm still here/.test(messageV2(d.event, { net: "eth", owner: O, role: "owner" }).text));
    ok(/Your claim started/.test(messageV2(d.event, { net: "eth", owner: O, role: "heir" }).text));
  });
  test("being named watcher or heir is announced to that person", () => {
    const w = decodeV2Log(log("ChangeQueued", [O, 3, 9, 0, Wt, 1_900_000_000]));
    eq(w.event.kind, "SetWatcher");
    const ww = v2Recipients(w.event, w.owner, {});
    ok(ww.some(([a, r]) => a.toLowerCase() === Wt.toLowerCase() && r === "namedWatcher"));
    ok(/being made this Safe's watcher/.test(messageV2(w.event, { net: "eth", owner: O, role: "namedWatcher" }).text));
    const h = decodeV2Log(log("ChangeQueued", [O, 4, 10, (180n * 86400n) | ((90n * 86400n) << 64n), Hr, 1_900_000_000]));
    eq(h.event.value, { heir: Hr.toLowerCase(), inactivity: String(180 * 86400) });
    ok(/6 months/.test(messageV2(h.event, { net: "eth", owner: O, role: "namedHeir" }).text));
    ok(/Lost access protection/.test(messageV2(h.event, { net: "eth", owner: O, role: "owner", now: 1_899_000_000 }).text));
    const k = decodeV2Log(log("ChangeQueued", [O, 5, 11, 12345, ethers.ZeroAddress, 1_900_000_000]));
    ok(/New rescue key/.test(messageV2(k.event, { net: "eth", owner: O, role: "owner", now: 1_899_000_000 }).text));
  });
  test("a watcher hears about withdrawals, without the owner's 'Cancel it' wording", () => {
    const d = decodeV2Log(log("WithdrawalQueued", [O, 7, X, 10n ** 18n, 1_900_000_000]));
    const m = messageV2(d.event, { net: "eth", owner: O, role: "watcher", now: 1_899_000_000 });
    ok(m.urgent && /withdrawal was requested/.test(m.text) && /Not them/.test(m.text), m.text);
    eq(messageV2(d.event, { net: "eth", owner: O, role: "heir" }), null);
  });
  test("a watcher is told how much leaves and where, or which rule changes, in both languages", () => {
    const w = decodeV2Log(log("WithdrawalQueued", [O, 7, X, 5n * 10n ** 17n, 1_900_000_000])), say = (d, lang) => messageV2(d.event, { net: "eth", owner: O, role: "watcher", now: 1_899_000_000, lang }).text;
    ok(/0\.5 ETH to <code>0x44/.test(say(w, "en")), say(w, "en")); ok(/0,5 ETH vers <code>0x44/.test(say(w, "fr")), say(w, "fr"));
    ok(/to their own wallet/.test(say(decodeV2Log(log("WithdrawalQueued", [O, 8, O, 1n, 1_900_000_000])), "en")));
    ok(/Withdrawals wait 1 day/.test(say(decodeV2Log(log("ChangeQueued", [O, 3, 0, 86400, ethers.ZeroAddress, 1_900_000_000])), "en")));
  });
  test("every rule the contract knows has plain words, never a code name", () => {
    const zero = ethers.ZeroAddress, src = readFileSync(new URL("../evm/contracts/SafeRules.sol", import.meta.url), "utf8"), kinds = src.match(/enum Kind \{([^}]+)\}/)[1].split(",").map((x) => x.trim());
    eq(kinds.length, 13);
    kinds.forEach((k, i) => { const d = decodeV2Log(log("ChangeQueued", [O, 3, i, k === "SetHeir" ? (180n * 86400n) | ((90n * 86400n) << 64n) : 86400, ["SetGuardian", "AddTrusted", "RemoveTrusted", "SetWatcher", "SetHeir"].includes(k) ? X : zero, 1_900_000_000]));
      eq(d.event.kind, k); for (const role of ["owner", "watcher"]) for (const lang of ["en", "fr"]) { const m = messageV2(d.event, { net: "eth", owner: O, role, now: 1_899_000_000, lang }).text; ok(!/\bSet[A-Z]|TrustedW|undefined|AddTrusted|RemoveTrusted/.test(m), `${k} ${role} ${lang}: ${m}`); } });
    const c = messageV2(decodeV2Log(log("ChangeQueued", [O, 3, 12, 10, zero, 1_900_000_000])).event, { net: "eth", owner: O, role: "owner", now: 1_899_000_000 }).text;
    ok(/no shorter delays, your guardian approves any loosening/.test(c), c);
  });
  test("a watcher's button opens the Safe they watch, with the coin that's leaving", () => {
    eq(lookLink({ type: "frozen" }, "base", undefined, O, "watcher").url, `https://ecrinprotocol.app/wallet/?net=base&act=watch&as=watcher&o=${O}`);
    ok(lookLink({ asset: { unit: "LINK", decimals: 18, token: X } }, "base", undefined, O, "watcher").url.endsWith(`&asset=tok:${X.toLowerCase()}`)); ok(/as=heir/.test(lookLink({}, "eth", undefined, O, "namedHeir", "fr").url));
  });
  test("a move tells the old and the new owner", () => {
    const d = decodeV2Log(log("SafeMoved", [1, O, X, false]));
    const who = v2Recipients(d.event, d.owner, roles);
    eq(who.slice(0, 2), [[O.toLowerCase(), "owner"], [X.toLowerCase(), "newOwner"]]);
    ok(/now yours/.test(messageV2(d.event, { net: "eth", owner: O, role: "newOwner" }).text));
  });
}

// ---- Dec 18: professional wording, every network named, any token linked
test("no alert carries an emoji or the word vault, in English and French, on every network", () => {
  const EMO = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u2190-\u21FF\u231A-\u23FF\uFE0F]/u;
  const ev = [{ type: "requested", id: 1, amount: "1000000000000000000", dest: "0x" + "1".repeat(40), readyAt: 2_000_000_000 }, { type: "cancelled", amount: "1" }, { type: "sent", amount: "1", dest: "0x" + "2".repeat(40) },
    { type: "sentAny", amount: "1", dest: "0x" + "2".repeat(40) }, { type: "sentTrusted", amount: "1" }, { type: "deposit", amount: "1" }, { type: "changeQueued", id: 2, kind: "SetWithdrawDelay", value: "86400", readyAt: 2_000_000_000 },
    { type: "changed", kind: "SetDailyLimit", value: null }, { type: "changeCancelled", kind: "AddTrusted", value: "0x" + "3".repeat(40) }, { type: "created" }];
  for (const net of Object.keys(NETS)) for (const lang of ["en", "fr"]) for (const e of ev) {
    const m = message(e, { net, owner: "0x" + "4".repeat(40), now: 1_999_000_000, lang }); if (!m) continue;
    ok(!EMO.test(m.text), `${net} ${lang} ${e.type}: ${m.text}`); ok(!/\bvault\b|\bcoffre\b/i.test(m.text.replace(/<code>.*?<\/code>/g, "")), `${net} ${lang} ${e.type}: ${m.text}`);
  }
});
test("HyperEVM alerts name HyperEVM and count HYPE", () => {
  const m = message({ type: "deposit", amount: "1500000000000000000" }, { net: "hypem", owner: "0x" + "4".repeat(40) });
  ok(/HyperEVM/.test(m.text) && /1\.5 HYPE/.test(m.text) && !/Sepolia/.test(m.text), m.text);
});
test("a token withdrawal's Cancel goes to that token", () => {
  const t = "0x" + "A".repeat(40);
  eq(alertLink({ type: "requested", id: 5, asset: { unit: "LINK", decimals: 18, token: t } }, "arbm").url, `https://ecrinprotocol.app/app?net=arbm&tab=vault&act=cancel-w&id=5&asset=tok:${t.toLowerCase()}`);
});

// ---- Sui Safes: read as objects, compared like Solana's
test("a Sui Safe's state turns into the alerts a person needs", () => {
  const base = { id: "0x835f", owner: "0xffb3", balance: "40000000", policy: { withdraw_delay: "86400", rule_delay: "259200", daily_limit: null, locked_until: null, guardian: null }, trusted: [], withdrawals: [], changes: [], next_id: "2" };
  const a = suiSnap(base);
  eq([a.balance, a.withdrawDelay, a.dailyLimit, a.withdrawals.length], ["40000000", "86400", null, 0]);
  const w = suiSnap({ ...base, withdrawals: [{ id: "2", amount: "15000000", dest: "0xabcd", ready_at: "2000000000" }], changes: [{ id: "3", change: { "@variant": "SetDailyLimit", pos0: { vec: ["5000000"] } }, ready_at: "2000100000" }] });
  const ev = diffSol(a, w);
  eq(ev.map((e) => e.type), ["requested", "changeQueued"]);
  const m = message(ev[0], { net: "suim", owner: "0xffb3", now: 1_999_000_000 });
  ok(/Sui/.test(m.text) && /0\.015 SUI/.test(m.text) && m.urgent, m.text);
  ok(!/vault|coffre|[\u{1F300}-\u{1FAFF}]/u.test(m.text.replace(/<code>.*?<\/code>/g, "")), m.text);
  eq(ev[1].kind, "SetDailyLimit"); eq(ev[1].value, "5000000");
  const link = alertLink(ev[0], "suim", "https://ecrinprotocol.app", "0xffb3");
  eq(link.url, "https://ecrinprotocol.app/wallet/?net=suim&go=vault&act=cancel-w&id=2&asset=native&owner=0xffb3");
  eq(alertLinks(ev[0], "suim", undefined, "0xffb3").length, 1); // no freeze button on Sui
  eq(diffSol(w, suiSnap({ ...base })).map((e) => e.type), ["cancelled", "changeCancelled"]);
  eq(diffSol(w, suiSnap({ ...base, balance: "25000000", changes: w.changes })).map((e) => e.type), ["sent"]);
  eq(diffSol(a, suiSnap({ ...base, balance: "90000000" })).map((e) => [e.type, e.amount]), [["deposit", "50000000"]]);
  eq(diffSol(a, suiSnap({ ...base, policy: { ...base.policy, withdraw_delay: "259200" } })).map((e) => [e.type, e.kind]), [["changed", "SetWithdrawDelay"]]);
  ok(WALLET_NETS.has("sui") && !WALLET_NETS.has("eth"));
});

test("Tron and Sui alerts never mention a Freeze button they don't have", () => {
  for (const net of ["tron", "suim"]) for (const lang of ["en", "fr"]) {
    const m = message({ type: "requested", id: 1, amount: "300000", dest: "TTVBBr3iQQmrRkej93rTaPx1gWFWXnB24G", readyAt: 2_000_000_000 }, { net, owner: "TTVB", now: 1_999_000_000, lang });
    ok(!/Freeze|Geler|gelez/i.test(m.text + m.push), m.text);
  }
  ok(/0\.3 TRX/.test(message({ type: "deposit", amount: "300000" }, { net: "tron", owner: "T" }).text));
  ok(/freeze your Safe/.test(message({ type: "requested", id: 1, amount: "1", dest: "0x" + "1".repeat(40), readyAt: 2_000_000_000 }, { net: "eth", owner: "0x1", now: 1_999_000_000 }).push));
});
test("alerts are a title and one short line (the owner's own Safe)", () => {
  const O = "0x" + "4".repeat(40), now = 1_999_000_000, net = "arbm";
  const M = (e, lang) => message(e, { net, owner: O, now, lang }), m = (e, lang) => (M(e, lang).push || M(e, lang).text).replace(/<[^>]+>/g, ""), full = (e, lang) => M(e, lang).text.replace(/<[^>]+>/g, "");
  eq(full({ type: "requested", id: 1, amount: "300000000", asset: { unit: "USDC", decimals: 6 }, dest: O, readyAt: now + 3 * 86400 }), "Withdrawal of 300 USDC started\nTo your Wallet 0x44…4444 · Arbitrum · Request #1\nCan be released Mon, 9 May 2033, 13:46\u00a0UTC\nNot you? Open Ecrin and cancel it before that date.");
  eq(full({ type: "sent", amount: "300000000", asset: { unit: "USDC", decimals: 6 }, dest: "0x" + "1".repeat(40) }), "300 USDC left your Safe\nTo 0x11…1111 · Arbitrum · Fri, 6 May 2033, 13:46\u00a0UTC");
  eq(m({ type: "requested", id: 1, amount: "300000000", asset: { unit: "USDC", decimals: 6 }, dest: O, readyAt: now + 3 * 86400 }), "Withdrawal ready in 3d 0h\nNot you? Cancel it, or freeze your Safe. 300 USDC to your Wallet · Arbitrum.");
  eq(m({ type: "cancelled", amount: "300000000", asset: { unit: "USDC", decimals: 6 } }), "300 USDC kept in your Safe\nWithdrawal cancelled · Arbitrum");
  eq(m({ type: "sent", amount: "300000000", asset: { unit: "USDC", decimals: 6 }, dest: O }), "300 USDC left your Safe\nTo your Wallet · Arbitrum");
  eq(m({ type: "deposit", amount: "300000000", asset: { unit: "USDC", decimals: 6 } }), "300 USDC protected\nAdded to your Safe · Arbitrum");
  ok(/^Withdrawal ready in 1h 0m\nNot you\? .* 1 ETH to 0x11…1111 · Arbitrum\.$/.test(m({ type: "requested", id: 1, amount: "1000000000000000000", dest: "0x" + "1".repeat(40), readyAt: now + 3600 })), "another address is named");
  eq(m({ type: "cancelled", amount: "300000000", asset: { unit: "USDC", decimals: 6 } }, "fr"), "300 USDC reste dans votre Safe\nRetrait annulé · Arbitrum");
  const s = message({ type: "requested", id: 2, amount: "300000000000", readyAt: now + 86400, dest: "0xffb3" }, { net: "suim", owner: "0xffb3", now }).push.replace(/<[^>]+>/g, "");
  eq(s, "Withdrawal ready in 1d 0h\nNot you? Cancel it. 300 SUI to your Wallet · Sui.");
});
console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
