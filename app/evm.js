// Ecrin on Ethereum-style networks (Sepolia, Base, Arbitrum, Optimism, Polygon): reads vaults and sends transactions to evm/contracts/EcrinVault.sol through ethers.
// Returns vaults in the same shape as chain.js so the app renders both networks with one set of views.
// Amounts use 1e9 base units per coin on both networks (lamports on Solana, gwei here), so the app's
// formatting is shared; conversions to wei happen only in this file.
// Works in the browser (ethers = window.ethers, wallet = window.ethereum) and in Node tests (pass a signer).
import { ERRORS } from "./chain.js";

// Safe v2 only (evm/contracts/EcrinSafe.sol): the watcher, the heir and the rescue key.
export const ABI_V2 = [
  "function getRoles(address owner) view returns ((address watcher, uint64 frozenUntil, uint64 lastFreeze, address heir, uint64 inactivity, uint64 claimDelay, uint64 lastActive, uint64 claimReadyAt, bytes32 rescueKey, uint64 rescueNonce, address rescueTo, uint64 rescueReadyAt, uint64 watcherSince, uint32 voidBelow, bool claimVetoed))",
  "function ping()",
  "function watcherCancelWithdrawal(address owner, uint32 id)", "function watcherCancelTokenWithdrawal(address owner, address token, uint32 id)",
  "function watcherCancelChange(address owner, uint32 id)", "function watcherCancelTokenChange(address owner, address token, uint32 id)",
  "function watcherFreeze(address owner)", "function watcherCancelClaim(address owner)", "function watcherCancelRescue(address owner)", "function watcherDisableRescueKey(address owner)",
  "function startClaim(address owner)", "function finishClaim(address owner, address to)",
  "function rescueDigest(address owner, uint8 action, address to, bytes32 next) view returns (bytes32)",
  "function rescue(address owner, uint8 action, address to, bytes32 next, bytes32 seed, bytes32[67] sig)",
  "function finishRescue(address owner)", "function accept(address owner)", "function acceptFor(address to, address owner, uint8 v, bytes32 r, bytes32 s)", "function safeOf(address) view returns (uint256)", "error NotAccepted()",
  // commitments (one-way switches); Safe v2 contracts deployed before them answer with an error, read as none
  "function commitsOf(address owner) view returns (uint8)", "function getStrict(address owner) view returns (bool trustedWaits, bool noExit)", "error Committed()", "error NeedsGuardian()",
  "event ChangeQueued(address indexed owner, uint32 id, uint8 kind, uint256 value, address addr, uint64 readyAt)",
  "event SafeMoved(uint256 indexed safe, address indexed from, address indexed to, bool clean)",
  "event ChangeApplied(address indexed owner, uint8 kind, uint256 value, address addr)",
];
export const ABI = [
  "function createVault(uint8 preset, address guardian, uint64 lockUntil) payable",
  "function deposit() payable",
  "function sendToTrusted(address dest, uint256 amount)",
  "function requestWithdrawal(address dest, uint256 amount) returns (uint32)",
  "function cancelWithdrawal(uint32 id)",
  "function proposeChange((uint8 kind, uint256 value, address addr) change) returns (uint32)",
  "function cancelChange(uint32 id)",
  "function executeWithdrawal(address owner, uint32 id)",
  "function applyChange(address owner, uint32 id)",
  "function guardianRelease(address owner, uint32 id)",
  "function guardianApproveChange(address owner, uint32 id)",
  "function hasVault(address owner) view returns (bool)",
  "function getVault(address owner) view returns (uint256 balance, uint64 withdrawDelay, uint64 ruleDelay, uint256 dailyLimit, uint64 lockedUntil, address guardian, uint64 spentDay, uint256 spentToday, address[] trusted, (uint32 id, uint256 amount, address dest, uint64 readyAt)[] withdrawals, (uint32 id, (uint8 kind, uint256 value, address addr) change, uint64 readyAt)[] changes)",
  ...ERRORS.map(([code]) => `error ${code}()`).filter((e) => !/Overflow|WrongDestination/.test(e)),
  "error VaultExists()", "error DepositsPaused()", "function depositsPaused() view returns (bool)", "error TransferFailed()", "error Reentered()",
  // staking (Lido), where the contract has it
  "function stakeEth(uint256 amount)", "function unstakeEth(uint256 wst) returns (uint256)", "function claimUnstaked(address owner, uint256 requestId)",
  "function getStake(address owner) view returns (uint256 wst, uint256[] requests)", "error StakingOff()",
  // Ecrin's share of staking rewards (contracts from v 5; older ones have none)
  "function rewardFeeBps() view returns (uint256)", "function getStakePrincipal(address owner) view returns (uint256)",
  // tokens
  "function depositToken(address token, uint256 amount)",
  "function sendTokenToTrusted(address token, address dest, uint256 amount)",
  "function requestTokenWithdrawal(address token, address dest, uint256 amount) returns (uint32)",
  "function cancelTokenWithdrawal(address token, uint32 id)",
  "function executeTokenWithdrawal(address owner, address token, uint32 id)",
  "function guardianReleaseToken(address owner, address token, uint32 id)",
  "function proposeTokenLimit(address token, uint256 limit) returns (uint32)",
  "function cancelTokenChange(address token, uint32 id)",
  "function applyTokenChange(address owner, address token, uint32 id)",
  "event TokenDeposited(address indexed owner, address indexed token, uint256 amount)",
  "function getTokenVault(address owner, address token) view returns (uint256 balance, uint256 dailyLimit, uint64 spentDay, uint256 spentToday, (uint32 id, uint256 amount, address dest, uint64 readyAt)[] withdrawals, (uint32 id, (uint8 kind, uint256 value, address addr) change, uint64 readyAt)[] changes)",
];

const ERC20 = ["function balanceOf(address) view returns (uint256)", "function allowance(address owner, address spender) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"];

const LIDO_WST = ["function getStETHByWstETH(uint256) view returns (uint256)"];
const LIDO_QUEUE = ["function getWithdrawalStatus(uint256[] ids) view returns ((uint256 amountOfStETH, uint256 amountOfShares, address owner, uint256 timestamp, bool isFinalized, bool isClaimed)[])"];
// The order of EcrinSafe.sol's Kind enum. v1 contracts stop at RemoveTrusted; the rest are Safe v2's.
const KINDS = ["SetWithdrawDelay", "SetRuleDelay", "SetDailyLimit", "SetLockedUntil", "SetGuardian", "AddTrusted", "RemoveTrusted", "SetTrustedWaits", "SetNoExit", "SetWatcher", "SetHeir", "SetRescueKey", "SetCommit"];
const PRESETS = { gentle: 0, strong: 1, locked: 2 };
const GWEI = 1_000_000_000n;
const EXTRA_ERRORS = { NotAccepted: "The wallet receiving this Safe has to accept it first.", Committed: "A commitment on this Safe rules that out, for good.", NeedsGuardian: "Your guardian must approve this change first.", StakingOff: "Staking isn't available on this network.", VaultExists: "This wallet already has a Safe.", TransferFailed: "The destination refused the transfer.", Reentered: "That call was refused." };

/** Turns a failed call into { code, message }. */
export function explainEvmError(err, iface) {
  const text0 = String(err?.shortMessage || err?.message || err);
  const data = [err?.data, err?.error?.data, err?.info?.error?.data, err?.info?.error?.data?.data].find((d) => typeof d === "string" && d.startsWith("0x"));
  let parsed = null;
  try { parsed = data && iface ? iface.parseError(data)?.name : null; } catch (_) {}
  const name = err?.revert?.name || err?.error?.revert?.name || parsed || (text0.match(/custom error '?(\w+)\(/) || [])[1];
  const hit = ERRORS.find(([c]) => c === name);
  if (hit) return { code: hit[0], message: hit[1] };
  if (EXTRA_ERRORS[name]) return { code: name, message: EXTRA_ERRORS[name] };
  const text = String(err?.shortMessage || err?.message || err);
  if (err?.code === "ACTION_REJECTED" || err?.code === 4001 || /user rejected|denied/i.test(text)) return { code: "Rejected", message: "You cancelled it in your wallet." };
  if (err?.code === -32002 || /already pending|resource not available|resource unavailable/i.test(text)) return { code: "Pending", message: "Your wallet already has a request waiting. Click its icon in the browser toolbar, approve or reject it, then try again." };
  if (err?.code === "INSUFFICIENT_FUNDS" || /insufficient funds/i.test(text)) return { code: "NoEth", message: "Your wallet doesn't have enough test coins for this (and the gas)." };
  return { code: "Unknown", message: text.slice(0, 200) };
}

/** Reading a contract's description is slow on a phone, and the wallet needs the same few for every network and token:
 *  each one is read once and kept. */
const ABIS = new Map();
export function abiOf(ethers, list) { const k = list.join("|"); let i = ABIS.get(k); if (!i) ABIS.set(k, i = new ethers.Interface(list)); return i; }

export function createEvmClient({ ethers, EVM, readProvider, getSigner }) {
  const read = readProvider || new ethers.JsonRpcProvider(EVM.rpc, new ethers.Network(`ecrin-${EVM.chainId}`, EVM.chainId), { staticNetwork: true });
  // Safe v2 contracts answer everything v1 does, plus the roles (EVM.v2 = true).
  const contract = new ethers.Contract(EVM.address, abiOf(ethers, EVM.v2 ? [...ABI, ...ABI_V2] : ABI), read);

  // Tron reuses this client: EVM.toHex turns its T… addresses into the 0x form the contract speaks, EVM.show turns
  // them back for display, EVM.decimals is 6 (TRX), and EVM.sendTx signs and sends a call the Tron way.
  // New deposits can be paused (never withdrawals): said before anything is signed, so no fee is spent finding out.
  const open = async () => { if (await contract.depositsPaused().catch(() => false)) throw Object.assign(new Error(ERRORS.find(([c]) => c === "DepositsPaused")[1]), { code: "DepositsPaused" }); };
  const toHex = EVM.toHex || ((a) => a), show = EVM.show || ((h) => h);
  const H = (a) => ethers.getAddress(toHex(String(a).trim()));
  class Addr {
    constructor(a) { this.a = H(a); }
    toBase58() { return show(this.a); }
    toString() { return show(this.a); }
    equals(o) { try { return !!o && H(o).toLowerCase() === this.a.toLowerCase(); } catch (_) { return false; } }
  }
  const key = (s) => { try { return s ? new Addr(s) : null; } catch (_) { return null; } };
  // The app counts 1e9 base units per coin everywhere; the chain counts 10^decimals (18 on Ethereum, 6 on Tron).
  const DEC = Number(EVM.decimals ?? 18), SCALE = 10n ** BigInt(Math.abs(DEC - 9));
  const toWei = (units) => (DEC >= 9 ? BigInt(Math.round(Number(units))) * SCALE : BigInt(Math.round(Number(units) / Number(SCALE))));
  const fromWei = (w) => (DEC >= 9 ? Number(BigInt(w) / SCALE) : Number(BigInt(w) * SCALE));
  const orNull = (v, f) => (BigInt(v) === 0n ? null : f(v));
  const addrOrNull = (a) => (BigInt(a) === 0n ? null : new Addr(a));

  function decodeChange(c) {
    const kind = KINDS[Number(c.kind)];
    const value = kind === "SetDailyLimit" ? orNull(c.value, fromWei)
      : kind === "SetLockedUntil" ? orNull(c.value, Number)
      : kind === "SetGuardian" ? addrOrNull(c.addr)
      : kind === "AddTrusted" || kind === "RemoveTrusted" ? new Addr(c.addr)
      : kind === "SetWatcher" ? addrOrNull(c.addr)
      : kind === "SetHeir" ? (BigInt(c.addr) === 0n ? null : { heir: new Addr(c.addr), inactivity: Number(BigInt.asUintN(64, BigInt(c.value))), claimDelay: Number(BigInt(c.value) >> 64n) })
      : kind === "SetRescueKey" ? (BigInt(c.value) === 0n ? null : ethers.toBeHex(c.value, 32))
      : Number(c.value);
    return { kind, value };
  }
  function encodeChange({ kind, value }) {
    const k = KINDS.indexOf(kind);
    if (k < 0) throw new Error("Unknown change " + kind);
    const zero = ethers.ZeroAddress;
    if (kind === "SetDailyLimit") return { kind: k, value: value === null ? 0n : toWei(value), addr: zero };
    if (kind === "SetLockedUntil") return { kind: k, value: BigInt(value ?? 0), addr: zero };
    if (kind === "SetGuardian") return { kind: k, value: 0n, addr: value ? H(value) : zero };
    if (kind === "AddTrusted" || kind === "RemoveTrusted") return { kind: k, value: 0n, addr: H(value) };
    if (kind === "SetWatcher") return { kind: k, value: 0n, addr: value ? H(value) : zero };
    // The heir: their address, and how long you must be inactive (seconds) and how long their claim then waits, packed in one number.
    if (kind === "SetHeir") return value ? { kind: k, value: BigInt(value.inactivity) | (BigInt(value.claimDelay) << 64n), addr: H(value.heir) } : { kind: k, value: 0n, addr: zero };
    if (kind === "SetRescueKey") return { kind: k, value: value ? BigInt(value) : 0n, addr: zero };
    return { kind: k, value: BigInt(value), addr: zero };
  }

  async function fetchVault(owner) {
    const o = H(owner);
    if (!(await contract.hasVault(o))) return null;
    const v = await contract.getVault(o);
    const withdrawals = v.withdrawals.map((w) => ({ id: Number(w.id), amount: fromWei(w.amount), dest: new Addr(w.dest), readyAt: Number(w.readyAt) }));
    const balance = fromWei(v.balance);
    return {
      owner: new Addr(o), address: new Addr(EVM.address), balance,
      available: Math.max(0, balance - withdrawals.reduce((s, w) => s + w.amount, 0)),
      withdrawDelay: Number(v.withdrawDelay), ruleDelay: Number(v.ruleDelay),
      dailyLimit: orNull(v.dailyLimit, fromWei), lockedUntil: orNull(v.lockedUntil, Number), guardian: addrOrNull(v.guardian),
      trusted: v.trusted.map((a) => new Addr(a)), withdrawals,
      changes: v.changes.map((c) => ({ id: Number(c.id), change: decodeChange(c.change), readyAt: Number(c.readyAt) })),
      // Safe v2 has the strict options (v1 contracts don't)
      ...(EVM.v2 ? { strict: await contract.getStrict(o).then((s) => ({ trustedWaits: s.trustedWaits, noExit: s.noExit })).catch(() => null) } : {}),
    };
  }

  /** Signs with the wallet, waits for the receipt, returns the transaction hash. */
  async function tx(fn) {
    if (EVM.sendTx) return EVM.sendTx(await fn(new Proxy({}, { get: (_, m) => (...a) => contract[m].populateTransaction(...a) })));
    const signer = await getSigner();
    const t = await fn(contract.connect(signer));
    const r = await t.wait();
    if (!r || r.status !== 1) throw new Error("The transaction failed on-chain.");
    return t.hash;
  }

  /** One token's side of the Safe. Amounts are the token's base units (1e6 per USDC), no conversion. */
  function token(tokenAddr) {
    const t = H(tokenAddr), erc = new ethers.Contract(t, abiOf(ethers, ERC20), read);
    async function fetch(owner) {
      const o = H(owner);
      if (!(await contract.hasVault(o))) return null;
      const r = await contract.getTokenVault(o, t);
      // Exact amounts (BigInt) sit in `raw`: an 18-decimal token passes 2^53 base units at about 0.009 tokens, so the
      // plain numbers are for display only. Anything sent or compared uses `raw`.
      const withdrawals = r.withdrawals.map((w) => ({ id: Number(w.id), amount: Number(w.amount), raw: BigInt(w.amount), dest: new Addr(w.dest), readyAt: Number(w.readyAt) }));
      const bal = BigInt(r.balance), out = withdrawals.reduce((s, w) => s + w.raw, 0n), avail = bal > out ? bal - out : 0n;
      const balance = Number(bal);
      return {
        address: new Addr(EVM.address), balance, available: Number(avail),
        raw: { balance: bal, available: avail, dailyLimit: BigInt(r.dailyLimit) === 0n ? null : BigInt(r.dailyLimit) },
        dailyLimit: BigInt(r.dailyLimit) === 0n ? null : Number(r.dailyLimit), spentDay: Number(r.spentDay), spentToday: Number(r.spentToday), withdrawals,
        changes: r.changes.map((c) => ({ id: Number(c.id), change: { kind: "SetDailyLimit", value: BigInt(c.change.value) === 0n ? null : Number(c.change.value) }, readyAt: Number(c.readyAt) })),
      };
    }
    return {
      fetch,
      walletBalance: async (owner) => Number(await erc.balanceOf(H(owner))),
      walletRaw: async (owner) => BigInt(await erc.balanceOf(H(owner))),
      ops: {
        // The Safe pulls the coins, so the wallet approves the amount first when it hasn't already.
        deposit: async (amount) => {
          await open(); // (before the approval, which costs a fee)
          const signer = await getSigner(), me = H(await signer.getAddress()), left = await erc.allowance(me, EVM.address);
          const approve = async (v) => { if (EVM.sendTx) await EVM.sendTx(await erc.approve.populateTransaction(EVM.address, v)); else await (await erc.connect(signer).approve(EVM.address, v)).wait(); };
          if (left < BigInt(amount)) {
            // USDT (and a few others) refuse to change an allowance from one non-zero amount to another: back to 0 first.
            if (left > 0n) await approve(0n);
            await approve(BigInt(amount));
          }
          return tx((c) => c.depositToken(t, BigInt(amount)));
        },
        sendToTrusted: (dest, amount) => tx((c) => c.sendTokenToTrusted(t, H(dest), BigInt(amount))),
        requestWithdrawal: (dest, amount) => tx((c) => c.requestTokenWithdrawal(t, H(dest), BigInt(amount))),
        cancelWithdrawal: (id) => tx((c) => c.cancelTokenWithdrawal(t, id)),
        executeWithdrawal: (owner, id) => tx((c) => c.executeTokenWithdrawal(H(owner), t, id)),
        guardianRelease: (owner, id) => tx((c) => c.guardianReleaseToken(H(owner), t, id)),
        proposeLimit: (limit) => tx((c) => c.proposeTokenLimit(t, limit === null ? 0n : BigInt(limit))),
        cancelChange: (id) => tx((c) => c.cancelTokenChange(t, id)),
        applyChange: (owner, id) => tx((c) => c.applyTokenChange(H(owner), t, id)),
      },
    };
  }

  /** Staking through Lido, on networks whose contract has it (deployment `staking: true`, `args` = Lido's stETH,
   *  wstETH, withdrawal queue). Amounts in the app's 1e9 units, except `wst` (raw, a string) for unstaking all. */
  const staking = EVM.staking && EVM.args?.[1] ? (() => {
    const wstC = new ethers.Contract(EVM.args[1], abiOf(ethers, LIDO_WST), read), queue = new ethers.Contract(EVM.args[2], abiOf(ethers, LIDO_QUEUE), read);
    return {
      async fetch(owner) {
        const o = H(owner);
        if (!(await contract.hasVault(o))) return null;
        const r = await contract.getStake(o), ids = [...r.requests];
        const [value, st, feeBps, principal] = await Promise.all([r.wst > 0n ? wstC.getStETHByWstETH(r.wst) : 0n, ids.length ? queue.getWithdrawalStatus(ids) : [],
          contract.rewardFeeBps().then(Number).catch(() => 0), contract.getStakePrincipal(o).catch(() => null)]);
        return {
          wst: r.wst.toString(), value: fromWei(value), feeBps, principal: principal == null ? null : fromWei(principal),
          requests: ids.map((id, i) => ({ id: id.toString(), amount: fromWei(st[i].amountOfStETH), at: Number(st[i].timestamp), status: st[i].isClaimed ? "done" : st[i].isFinalized ? "ready" : "cooling" })).filter((x) => x.status !== "done"),
        };
      },
      ops: {
        stake: (units) => tx((c) => c.stakeEth(toWei(units))),
        unstake: (wst) => tx((c) => c.unstakeEth(BigInt(wst))),
        claim: (owner, id) => tx((c) => c.claimUnstaked(H(owner), BigInt(id))),
      },
    };
  })() : null;

  /** Past events of the contract. Asks for the whole range first (events of one owner are few); a server that refuses
   *  a range that long is asked again in shorter ones. Throws when even short ranges fail: never a partial answer. */
  async function logsOf(filter, from, to) {
    const out = []; let step = Math.max(1, to - from + 1), at = from;
    while (at <= to) {
      const end = Math.min(to, at + step - 1);
      try { out.push(...(await contract.queryFilter(filter, at, end))); at = end + 1; }
      catch (e) { if (step <= 2000) throw e; step = step > 50_000 ? 50_000 : step > 10_000 ? 10_000 : 2000; }
    }
    return out;
  }

  /** Safe v2: the watcher, heir and rescue key of a Safe, and what each of them can do. Times in seconds. */
  const roles = EVM.v2 ? {
    chainId: Number(EVM.chainId), contract: EVM.address,
    vault: (owner) => fetchVault(owner),
    /** Every token that was ever put in this Safe, so someone watching it can see each one leave. The Safe keeps its
     *  tokens when it changes wallets, so what its earlier owners put in counts too. `known` = an earlier answer. */
    async tokensOf(owner, known = null) {
      const latest = await read.getBlockNumber(), born = Number(EVM.fromBlock || 0), from = known ? known.next : born;
      const tokens = new Set(known?.tokens || []); let owners = known?.owners || null;
      if (!owners) {
        owners = [H(owner)];
        for (let i = 0; i < 16; i++) { const m = (await logsOf(contract.filters.SafeMoved(null, null, owners.at(-1)), born, latest)).at(-1); if (!m || owners.includes(m.args.from)) break; owners.push(m.args.from); }
      }
      if (from <= latest) for (const o of owners) for (const l of await logsOf(contract.filters.TokenDeposited(o), from, latest)) tokens.add(String(l.args.token).toLowerCase());
      return { tokens: [...tokens], owners, next: Math.max(from, latest + 1) };
    },
    tokenVault: (owner, t) => token(t).fetch(owner),
    async fetch(owner) {
      const o = H(owner);
      if (!(await contract.hasVault(o))) return null;
      const r = await contract.getRoles(o), z = (x) => (BigInt(x) === 0n ? null : Number(x));
      return {
        watcher: addrOrNull(r.watcher), watcherSince: z(r.watcherSince), frozenUntil: z(r.frozenUntil), lastFreeze: z(r.lastFreeze),
        heir: addrOrNull(r.heir), inactivity: z(r.inactivity), claimDelay: z(r.claimDelay), lastActive: z(r.lastActive), claimReadyAt: z(r.claimReadyAt), claimVetoed: r.claimVetoed,
        rescueKey: BigInt(r.rescueKey) === 0n ? null : r.rescueKey, rescueNonce: Number(r.rescueNonce), rescueTo: addrOrNull(r.rescueTo), rescueReadyAt: z(r.rescueReadyAt), voidBelow: Number(r.voidBelow),
        commits: Number(await contract.commitsOf(o).catch(() => 0n)),
      };
    },
    /** This wallet's signed yes to receiving `owner`'s Safe (Wots.acceptSigner), so Ecrin's relay can finish a rescue for it. */
    acceptSig: async (owner, signer, to) => {
      const id = await contract.safeOf(H(owner)), m = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["string", "uint256", "address", "uint256", "address"], ["Ecrin Safe accept v1", EVM.chainId, EVM.address, id, H(to)]));
      const { v, r, s } = ethers.Signature.from(await signer.signMessage(ethers.getBytes(m)));
      return { v, r, s };
    },
    digest: async (owner, action, to, next) => contract.rescueDigest(H(owner), action, H(to), next),
    /** The wallet that owns the Safe whose rescue key was first set to `fp0` (key 0 of that network's chain), following
     *  any move since (a rescue or an heir's takeover). Null if none. Reads the contract's history in steps. */
    async findOwner(fp0, step = 9000) {
      const want = BigInt(fp0), latest = await read.getBlockNumber(), from = Number(EVM.fromBlock || 0);
      let owner = null;
      for (let a = from; a <= latest && !owner; a += step) {
        const logs = await contract.queryFilter(contract.filters.ChangeQueued(), a, Math.min(latest, a + step - 1));
        const hit = logs.find((l) => Number(l.args.kind) === KINDS.indexOf("SetRescueKey") && BigInt(l.args.value) === want);
        if (hit) owner = hit.args.owner;
      }
      if (!owner) return null;
      for (let hops = 0; hops < 16; hops++) {
        let moved = null;
        for (let a = from; a <= latest; a += step) { const m = await contract.queryFilter(contract.filters.SafeMoved(null, owner), a, Math.min(latest, a + step - 1)); if (m.length) moved = m.at(-1); }
        if (!moved) break;
        owner = moved.args.to;
      }
      return (await contract.hasVault(owner)) ? new Addr(owner) : null;
    },
    /** Safes where `me` is the watcher or the heir now: [{ owner, as: "watcher" | "heir" }]. Reads the contract's history. */
    async findMine(me) {
      const m = H(me).toLowerCase(), latest = await read.getBlockNumber(), from = Number(EVM.fromBlock || 0), seen = new Set();
      const W = KINDS.indexOf("SetWatcher"), Hk = KINDS.indexOf("SetHeir");
      for (const l of await logsOf(contract.filters.ChangeApplied(), from, latest)) if ([W, Hk].includes(Number(l.args.kind)) && String(l.args.addr).toLowerCase() === m) seen.add(l.args.owner);
      const out = [];
      for (let owner of seen) {
        // follow a move (rescue or takeover) to where the Safe is now
        for (let hops = 0; hops < 16; hops++) { const moved = (await logsOf(contract.filters.SafeMoved(null, owner), from, latest)).at(-1); if (!moved) break; owner = moved.args.to; }
        if (!(await contract.hasVault(owner))) continue;
        const r = await contract.getRoles(owner);
        if (String(r.watcher).toLowerCase() === m) out.push({ owner: new Addr(owner), as: "watcher" });
        if (String(r.heir).toLowerCase() === m) out.push({ owner: new Addr(owner), as: "heir" });
      }
      return out.filter((x, i, a) => a.findIndex((y) => y.as === x.as && y.owner.equals(x.owner.a)) === i);
    },
    ops: {
      ping: () => tx((c) => c.ping()),
      freeze: (owner) => tx((c) => c.watcherFreeze(H(owner))),
      cancelWithdrawal: (owner, id) => tx((c) => c.watcherCancelWithdrawal(H(owner), id)),
      cancelChange: (owner, id) => tx((c) => c.watcherCancelChange(H(owner), id)),
      cancelTokenWithdrawal: (owner, t, id) => tx((c) => c.watcherCancelTokenWithdrawal(H(owner), H(t), id)),
      cancelTokenChange: (owner, t, id) => tx((c) => c.watcherCancelTokenChange(H(owner), H(t), id)),
      cancelClaim: (owner) => tx((c) => c.watcherCancelClaim(H(owner))),
      cancelRescue: (owner) => tx((c) => c.watcherCancelRescue(H(owner))),
      disableRescueKey: (owner) => tx((c) => c.watcherDisableRescueKey(H(owner))),
      startClaim: (owner) => tx((c) => c.startClaim(H(owner))),
      finishClaim: (owner, to) => tx((c) => c.finishClaim(H(owner), H(to))),
      finishRescue: (owner) => tx((c) => c.finishRescue(H(owner))),
      accept: (owner) => tx((c) => c.accept(H(owner))),
      rescue: (owner, action, to, next, seed, sig) => tx((c) => c.rescue(H(owner), action, H(to), next, seed, sig)),
    },
  } : null;

  return {
    staking, roles,
    key, fromWei, toWei, fetchVault, token, encodeChange, decodeChange, iface: contract.interface,
    balance: async (k) => fromWei(await read.getBalance(H(k))),
    chainTime: async () => (await read.getBlock("latest")).timestamp,
    /** Every token `owner` has put in their Safe between two blocks (TokenDeposited events), as checksummed addresses. */
    async depositedTokens(owner, from, to) {
      const logs = await contract.queryFilter(contract.filters.TokenDeposited(H(owner)), from, to);
      return [...new Set(logs.map((l) => ethers.getAddress(l.args.token)))];
    },
    latestBlock: () => read.getBlockNumber(),
    depositsPaused: () => contract.depositsPaused(),
    ops: {
      create: async ({ kind, guardian, until }) => (await open(), tx((c) => c.createVault(PRESETS[kind], guardian ? H(guardian) : ethers.ZeroAddress, until || 0))),
      deposit: async (units) => (await open(), tx((c) => c.deposit({ value: toWei(units) }))),
      sendToTrusted: (dest, units) => tx((c) => c.sendToTrusted(H(dest), toWei(units))),
      requestWithdrawal: (dest, units) => tx((c) => c.requestWithdrawal(H(dest), toWei(units))),
      cancelWithdrawal: (id) => tx((c) => c.cancelWithdrawal(id)),
      executeWithdrawal: (owner, id) => tx((c) => c.executeWithdrawal(H(owner), id)),
      guardianRelease: (owner, id) => tx((c) => c.guardianRelease(H(owner), id)),
      proposeChange: (change) => tx((c) => c.proposeChange(encodeChange(change))),
      cancelChange: (id) => tx((c) => c.cancelChange(id)),
      applyChange: (owner, id) => tx((c) => c.applyChange(H(owner), id)),
      guardianApproveChange: (owner, id) => tx((c) => c.guardianApproveChange(H(owner), id)),
    },
  };
}
