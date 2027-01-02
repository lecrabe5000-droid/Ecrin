// Web demo only: the wallet's networks with pretend money. Same shape as chains.js, no blockchain involved:
// balances, the savings vault and its countdowns live in memory, and every action takes a moment like a real one.
import * as web3 from "@solana/web3.js";
import { ethers } from "ethers";
import { NETS, BASE, USDC_BASE, modeNets } from "./chains.js";
import { toTron, fromTron } from "./tron.js";
import { suiAddress, normAddr } from "./sui.js";
import { btcAddress, btcIsAddress } from "./btc.js";
import { xrpAddress, xrpParse } from "./xrp.js";
import { isRecoveryWords } from "./cosafe.js";
import { emitSent } from "./netmode.js";
import { ed25519 } from "@noble/curves/ed25519";
export { NETS, BASE, USDC_BASE, modeNets };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const books = {}; globalThis.__demoBooks = books; // demo only: lets a test simulate coins arriving
let skew = 0; // "Skip the wait": the demo's own clock, moved forward so a waiting change can be seen landing
const now = () => Math.floor(Date.now() / 1000) + skew;
globalThis.__demoSkip = () => { const m = (x) => [...(x?.v || x?.vault?.main)?.changes?.map((c) => c.readyAt) || [], x?.r?.claimReadyAt, x?.r?.rescueReadyAt];
  const at = [...Object.values(books), ...Object.values(others)].flatMap(m).filter(Boolean); if (at.length) skew += Math.max(0, Math.max(...at) - now()); return skew; };

// ---- Safe v2, pretend: the people and keys of your own Safe, one Safe you watch, one you'd inherit, and one to rescue.
const DAY = 86400, A = (a) => (a ? { toString: () => ethers.getAddress(String(a)), toJSON: () => ethers.getAddress(String(a)), equals: (b) => String(b).toLowerCase() === String(a).toLowerCase() } : null);
const WATCHED = "0x7a3c19e5b04d2f86c1a95e0b37d84f62a1c0e9d4", INHERIT = "0x4be82d60f7a91c35e8d02b64a7f3109cd5e681b2", LOST = "0x91f4d7a02c6be38510fa47d9c25e8b13f06a7dc5", SOMEONE = "0xd20b86f1493ae7c50d61b89e24f7a3c05e918b7f";
const noRoles = () => ({ watcher: null, watcherSince: null, frozenUntil: null, lastFreeze: null, heir: null, inactivity: null, claimDelay: null, lastActive: now(), claimReadyAt: null, claimVetoed: false, rescueKey: null, rescueNonce: 0, rescueTo: null, rescueReadyAt: null, voidBelow: 0, commits: 0 });
const others = {}; // the pretend people's Safes, made the first time you look
function other(owner, me) {
  const k = String(owner).toLowerCase(), t = now(); if (others[k]) return others[k];
  const v = (balance, x = {}) => ({ balance: balance * BASE, withdrawDelay: DAY, ruleDelay: 3 * DAY, dailyLimit: null, lockedUntil: null, withdrawals: [], trusted: [], changes: [], ...x }), H = 3600;
  if (k === WATCHED) return (others[k] = { v: v(3.2, { withdrawals: [{ id: 1, amount: 1.5 * BASE, dest: A(SOMEONE), readyAt: t + 21 * H }, { id: 2, amount: 0.2 * BASE, dest: A(WATCHED), readyAt: t + 5 * H }], changes: [{ id: 3, change: { kind: "SetWithdrawDelay", value: 3600 }, readyAt: t + 2 * DAY }] }), r: { ...noRoles(), watcher: A(me), watcherSince: t - 40 * DAY, rescueKey: "0x01" } });
  if (k === INHERIT) return (others[k] = { v: v(5), r: { ...noRoles(), heir: A(me), inactivity: 180 * DAY, claimDelay: 90 * DAY, lastActive: t - 200 * DAY } });
  if (k === LOST) return (others[k] = { v: v(2.4), r: noRoles() });
  return null;
}

export function engine({ acct, net }) {
  const N = NETS[net], sol = N.fam === "sol";
  const address = sol ? acct.sol.publicKey.toBase58() : N.fam === "btc" ? btcAddress(acct, N) : N.fam === "xrp" ? xrpAddress(acct) : N.fam === "tron" ? toTron(acct.tron.address) : N.fam === "sui" ? suiAddress(ed25519.getPublicKey(acct.sui)) : acct.evm.address;
  const B = (books[net] ||= { native: sol ? 24.5 * BASE : N.fam === "btc" ? 0.042 * BASE : N.fam === "xrp" ? 850 * BASE : 1.8 * BASE, usdc: N.usdc || sol || N.fam === "tron" ? 1250 * USDC_BASE : 0, vault: null, id: 1 }); // no test USDC where the real network has none
  const side = (a) => (a === "usdc" ? B.vault.usdc : B.vault.main);
  const free = (t) => t.balance - t.withdrawals.reduce((s, w) => s + w.amount, 0);
  // Safe v2 where the real test networks have it
  const has2 = N.fam === "evm" && !N.real && !!N.E?.safeV2?.address, R = () => (B.roles ||= noRoles());
  const v2 = has2 ? {
    chainId: N.E.chainId, contract: N.E.safeV2.address,
    async fetch(o) { if (String(o).toLowerCase() === address.toLowerCase()) return B.vault ? R() : null; return other(o, address)?.r || null; },
    async vault(o) { return other(o, address)?.v || null; },
    findMine: async () => (net === "eth" && B.vault ? [{ owner: A(WATCHED), as: "watcher" }, ...(others[INHERIT]?.gone ? [] : [{ owner: A(INHERIT), as: "heir" }])] : []),
    tokensOf: async (o) => ({ tokens: [], owners: [String(o)], next: 0 }), tokenVault: async () => null, tokInfo: async () => ({ sym: "TOKEN", dec: 18 }),
    // any 12 valid words find the same pretend Safe, left on a wallet you lost
    findOwner: async (fp) => { await wait(900); if (others[LOST]?.gone) return null; const x = other(LOST, address); x.r.rescueKey = fp; return A(LOST); },
    digest: async (o, action, to, next) => ethers.keccak256(ethers.toUtf8Bytes([o, action, to, next].join())),
    ops: {
      ping: () => act(() => { R().lastActive = now(); }),
      freeze: (o) => act(() => { const x = other(o, address); x.r.frozenUntil = now() + 3 * DAY; x.r.lastFreeze = now(); for (const w of x.v.withdrawals) w.readyAt = Math.max(w.readyAt, x.r.frozenUntil); }),
      cancelWithdrawal: (o, id) => act(() => { const x = other(o, address); x.v.withdrawals = x.v.withdrawals.filter((w) => w.id !== id); }),
      cancelChange: (o, id) => act(() => { const x = other(o, address); x.v.changes = x.v.changes.filter((c) => c.id !== id); }),
      cancelRescue: (o) => act(() => { Object.assign(other(o, address).r, { rescueTo: null, rescueReadyAt: null }); }),
      cancelClaim: (o) => act(() => { Object.assign(other(o, address).r, { claimReadyAt: null, claimVetoed: true }); }),
      disableRescueKey: (o) => act(() => { other(o, address).r.rescueKey = null; }),
      startClaim: (o) => act(() => { const x = other(o, address); x.r.claimReadyAt = now() + x.r.claimDelay; }),
      finishClaim: (o) => act(() => { const x = others[String(o).toLowerCase()]; x.gone = true; x.r.claimReadyAt = null; if (B.vault) B.vault.main.balance += x.v.balance; }),
      rescue: (o, action, to) => act(() => { const x = other(o, address); if (action === 1) Object.assign(x.r, { rescueTo: A(to), rescueReadyAt: now() + 7 * DAY }); }),
      finishRescue: (o) => act(() => { const x = other(o, address); Object.assign(x.r, { rescueReadyAt: null }); x.gone = true; if (B.vault) B.vault.main.balance += x.v.balance; }),
    },
  } : null;
  const view = () => B.vault && { ...(v2 ? { v2: true, roles: { ...R() } } : {}), main: { ...B.vault.main, available: free(B.vault.main) }, usdc: { ...B.vault.usdc, available: free(B.vault.usdc) } };
  // Like a real network: a moment to reach it, then a moment to confirm.
  const act = async (fn) => { await wait(450 + Math.random() * 300); const id = "demo" + Math.random().toString(36).slice(2, 10); emitSent(id); await wait(700 + Math.random() * 600); fn(); return id; };
  return {
    N, address, v2, roles: v2, explain: (e) => ({ message: e.message }),
    isAddress: (s) => { if (N.fam === "btc") return btcIsAddress(s, N); if (N.fam === "xrp") return !!xrpParse(s); if (N.fam === "tron") return !!fromTron(s); if (N.fam === "sui") return !!normAddr(s); try { if (sol) new web3.PublicKey(String(s).trim()); else ethers.getAddress(String(s).trim()); return true; } catch (_) { return false; } },
    balances: async () => ({ native: B.native, usdc: B.usdc }),
    // Test switch only (localStorage "ecrin-demo-tokens"): a couple of held tokens on Arbitrum, to check the token page.
    ...(net === "arbm" && globalThis.localStorage?.getItem("ecrin-demo-tokens") ? { listTokens: async () => [
      { mint: "0x912CE59144191C1204E64559FE8253a0e49E6548", symbol: "ARB", name: "Arbitrum", dec: 18, raw: "1013327000000000000" },
      { mint: "0xf97f4df75117a78c1A5a0DBb814Af92458539FB4", symbol: "LINK", name: "Chainlink", dec: 18, raw: "12500000000000000000" }] } : {}),
    vault: async () => view(),
    reserve: (a) => (a === "native" ? (sol ? 10_000 : 30_000) : 0),
    feeText: () => (sol ? "≈ 0.000005 SOL" : `a little ${N.unit} for the network`) + " · demo",
    opFee: async () => 0.00042, // a Safe operation's fee, for the review screens (demo)
    send: (a, to, amount) => act(() => { B[a] -= amount; }),
    sendToken: () => act(() => {}), // (a token held only by the test switch above)
    bridgeSend: ({ asset, units }) => act(() => { B[asset] = Math.max(0, B[asset] - Math.round(units)); }),
    // Staking, pretend: a stake activates in ~20 s, earns at Solana's ~6.5% a year sped up so it visibly grows, and
    // comes back ~30 s after unstaking. Only where the real wallet has staking (Solana, Ethereum Hoodi).
    staking: sol || N.key === "hoodi" ? {
      kind: sol ? "sol" : "lido", apy: sol ? "6–7%" : "3%", unstakeTime: sol ? "about 2 to 3 days" : "about 1 to 5 days",
      async fetch() {
        const t = Date.now() / 1000, list = (B.stakes ||= []);
        const items = list.map((x) => {
          const on = t >= x.at + 20, earned = x.off ? x.earned : on ? Math.floor(x.principal * 0.065 * ((t - x.at - 20) * 3600) / (365 * 86400)) : 0;
          const status = x.off ? (t >= x.off + 30 ? "ready" : "cooling") : on ? "active" : "activating";
          return { id: x.id, amount: x.principal + earned, principal: x.principal, rewards: earned, status, eta: status === "cooling" ? Math.ceil(x.off + 30 - t) : status === "activating" ? Math.ceil(x.at + 20 - t) : 0, who: sol ? "Demo validator" : "Lido", wst: "1" };
        });
        return { open: !!B.stakesOpen, staked: items.reduce((q, x) => q + x.amount, 0), rewards: items.reduce((q, x) => q + x.rewards, 0), items, room: list.length < 4 };
      },
      stake: (amount, from = "safe") => act(() => { const m = B.vault.main; if (from === "wallet") { B.native -= amount; m.balance += amount; } if (amount > free(m)) throw new Error("Not enough funds that aren't already queued"); m.balance -= amount; B.stakesOpen = true; (B.stakes ||= []).push({ id: B.id++, principal: amount, at: Date.now() / 1000 }); }),
      unstake: (item) => act(() => { const x = B.stakes.find((y) => y.id === item.id), t = Date.now() / 1000; x.earned = Math.floor(x.principal * 0.065 * (Math.max(0, t - x.at - 20) * 3600) / (365 * 86400)); x.off = t; }),
      reclaim: (item, to = "safe") => act(() => { const x = B.stakes.find((y) => y.id === item.id), back = x.principal + (x.earned || 0); B.vault.main.balance += back; B.stakes = B.stakes.filter((y) => y.id !== item.id);
        if (to === "wallet") B.vault.main.withdrawals.push({ id: B.id++, amount: back, dest: address, readyAt: now() + B.vault.main.withdrawDelay }); }),
    } : null,
    createVault: async (kind, opts = {}) => { if (N.cosafe && N.fam === "xrp") for (const i of [0, 1, 2]) { opts.onStep?.(i); await wait(900); } opts.onStep?.(3); return act(() => {
      const d = kind === "gentle" ? 24 * 3600 : 72 * 3600;
      B.vault = { main: { balance: 0, withdrawDelay: d, ruleDelay: 7 * 86400, dailyLimit: null, lockedUntil: null, withdrawals: [], trusted: [], changes: [] }, usdc: { balance: 0, dailyLimit: null, withdrawals: [], changes: [] } };
    }); },
    depPaused: async () => { const d = globalThis.__depPaused; if (d === "fail") throw new Error("no answer"); return d === "all" || !!d?.includes(N.key); }, // (tests only: what a paused network looks like)
    protect: (a, amount) => act(() => { B[a] -= amount; side(a).balance += amount; }),
    // like the contracts: a withdrawal can start while the Safe is frozen, but it can't be ready before the freeze ends
    request: (a, dest, amount) => act(() => { side(a).withdrawals.push({ id: B.id++, amount, dest, readyAt: Math.max(now() + B.vault.main.withdrawDelay, B.vault.main.lockedUntil || 0) }); }),
    cancel: (a, id) => act(() => { const t = side(a); t.withdrawals = t.withdrawals.filter((w) => w.id !== id); }),
    execute: (a, id) => act(() => { const t = side(a), w = t.withdrawals.find((x) => x.id === id); t.withdrawals = t.withdrawals.filter((x) => x.id !== id); t.balance -= w.amount; B[a] += w.amount; }),
    chainTime: async () => now(),
    // Rule changes, like the real program: stricter applies now, looser waits the rule delay.
    propose: (c) => act(() => {
      const m = B.vault.main, strict = (c.kind === "SetWithdrawDelay" && c.value >= m.withdrawDelay) || (c.kind === "SetDailyLimit" && c.value != null && (m.dailyLimit == null || c.value <= m.dailyLimit)) || (c.kind === "SetLockedUntil" && c.value > (m.lockedUntil || 0)) || c.kind === "RemoveTrusted" || (c.kind === "SetCommit" && !((c.value & ~R().commits) & 14)); // (the commitments that could hold money for good wait first)
      const apply = () => { if (c.kind === "SetWithdrawDelay") m.withdrawDelay = c.value; else if (c.kind === "SetDailyLimit") m.dailyLimit = c.value; else if (c.kind === "SetLockedUntil") m.lockedUntil = c.value; else if (c.kind === "SetGuardian") m.guardian = c.value; else if (c.kind === "AddTrusted") m.trusted.push(c.value); else if (c.kind === "RemoveTrusted") m.trusted = m.trusted.filter((t) => String(t) !== String(c.value));
        else if (c.kind === "SetWatcher") Object.assign(R(), { watcher: A(c.value), watcherSince: c.value ? now() : null }); else if (c.kind === "SetHeir") Object.assign(R(), { heir: A(c.value?.heir), inactivity: c.value?.inactivity || null, claimDelay: c.value?.claimDelay || null, lastActive: now() });
        else if (c.kind === "SetRescueKey") R().rescueKey = c.value; else if (c.kind === "SetCommit") R().commits = c.value; };
      if (strict) apply(); else m.changes.push({ id: B.id++, change: { kind: c.kind, value: c.value }, readyAt: now() + m.ruleDelay, apply });
    }),
    cancelChange: (id) => act(() => { B.vault.main.changes = B.vault.main.changes.filter((x) => x.id !== id); }),
    applyChange: (id) => act(() => { const m = B.vault.main, x = m.changes.find((y) => y.id === id); if (x && x.readyAt <= now()) { x.apply?.(); m.changes = m.changes.filter((y) => y.id !== id); } }),
    // Bitcoin and XRP: the co-signed Safe, pretend (any 12 valid words are the recovery key here)
    ...(N.cosafe ? { cosafe: N.fam, finishSetup: async () => null, recovery: {
      check: async (w) => isRecoveryWords(w),
      release: (w, id) => { if (!isRecoveryWords(w)) throw new Error("Those aren't 12 valid recovery words. Check each word and its order."); return act(() => { const t = B.vault.main, x = t.withdrawals.find((y) => y.id === Number(id)); t.withdrawals = t.withdrawals.filter((y) => y.id !== Number(id)); t.balance -= x.amount; B.native += x.amount; }); },
      rescueInto: async (w) => { if (!isRecoveryWords(w)) throw new Error("Those aren't 12 valid recovery words. Check each word and its order."); return { done: [], waiting: [] }; },
    }, stopRescue: () => act(() => { B.vault.main.rescue = null; }) } : {}),
  };
}

/** The demo sends nothing real: nothing to follow. */
export const setPendingHook = () => {};
export const setSafeTokens = () => {}; // the demo has no token Safes
