// The Safe's rules for Bitcoin and the XRP Ledger, where there is no contract to hold them: the same rules as
// evm/contracts/EcrinVault.sol (delays, cancel, trusted addresses, daily limit, lock, rule changes that wait),
// kept by Ecrin's co-signer, which signs the second of the Safe's three keys only when these rules allow it.
// Pure functions over a plain state object (amounts are strings of base units: satoshis or drops; times are
// seconds), so the same code is tested here and run in the Durable Object. The recovery key plays the guardian.
export const HOUR = 3600, DAY = 86400;
export const MAX_TRUSTED = 8, MAX_PENDING_WITHDRAWALS = 4, MAX_PENDING_CHANGES = 4, MAX_LOCK = 10 * 365 * DAY;
export const KINDS = ["SetWithdrawDelay", "SetRuleDelay", "SetDailyLimit", "SetLockedUntil", "SetGuardian", "AddTrusted", "RemoveTrusted", "SetTrustedWaits", "SetNoExit"];
export const PRESETS = ["Gentle", "Strong", "Locked", "LockedNoExit"];

/** A refusal the wallet can explain, named like the contract's errors. */
export class RuleError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const no = (code, msg) => { throw new RuleError(code, msg); };
const big = (x) => BigInt(x ?? 0);

/** A new Safe's rules. Gentle: 24 h / 3 days. Strong: 72 h / 7 days. The Locked kinds also hold everything until `lockUntil`. */
export function createSafe({ preset = "Gentle", lockUntil = 0, now }) {
  if (!PRESETS.includes(preset)) no("InvalidValue", "Unknown kind of Safe.");
  const s = { preset, withdrawDelay: 24 * HOUR, ruleDelay: 3 * DAY, dailyLimit: "0", lockedUntil: 0, trustedWaits: false, noExit: false,
    trusted: [], nextId: 1, spentDay: 0, spentToday: "0", withdrawals: [], changes: [], created: now };
  if (preset === "Gentle") { if (lockUntil) no("InvalidValue"); return s; }
  s.withdrawDelay = 72 * HOUR; s.ruleDelay = 7 * DAY;
  if (preset === "Locked" || preset === "LockedNoExit") {
    if (!(lockUntil > now) || lockUntil > now + MAX_LOCK) no("InvalidValue", "Pick a lock date in the future, within ten years.");
    s.lockedUntil = lockUntil; s.noExit = preset === "LockedNoExit";
  } else if (lockUntil) no("InvalidValue");
  return s;
}

export const isLocked = (s, now) => s.lockedUntil !== 0 && now < s.lockedUntil;
const queued = (s) => s.withdrawals.reduce((t, w) => t + big(w.amount), 0n);
/** What isn't promised to a queued withdrawal, out of `balance` (what the chain says the Safe holds). */
export const available = (s, balance) => { const b = big(balance), q = queued(s); return b > q ? b - q : 0n; };
const nextId = (s) => s.nextId++;

/** Counts `amount` against today's limit (UTC days, as on chain), or refuses. */
function spend(s, amount, now) {
  const day = Math.floor(now / DAY), after = (day === s.spentDay ? big(s.spentToday) : 0n) + big(amount);
  if (big(s.dailyLimit) !== 0n && after > big(s.dailyLimit)) no("DailyLimit", "That is over your daily limit.");
  s.spentDay = day; s.spentToday = after.toString();
}

/** Queues a withdrawal: it may run after the delay, or after the lock if that is later. */
export function requestWithdrawal(s, { dest, amount, tag = null }, { now, balance }) {
  const a = big(amount);
  if (a <= 0n) no("ZeroAmount");
  if (!dest) no("InvalidValue");
  if (a > available(s, balance)) no("InsufficientFunds", "There isn't that much free in your Safe.");
  if (big(s.dailyLimit) !== 0n && a > big(s.dailyLimit)) no("DailyLimit", "That is more than your daily limit, so it could never leave.");
  if (s.withdrawals.length >= MAX_PENDING_WITHDRAWALS) no("TooManyPending", "Four withdrawals are already waiting.");
  const w = { id: nextId(s), amount: a.toString(), dest, readyAt: Math.max(now + s.withdrawDelay, s.lockedUntil) };
  if (tag !== null) w.tag = tag;
  s.withdrawals.push(w);
  return w;
}

const findW = (s, id) => { const i = s.withdrawals.findIndex((w) => w.id === id); if (i < 0) no("NotFound", "That withdrawal isn't waiting any more."); return i; };
const findC = (s, id) => { const i = s.changes.findIndex((c) => c.id === id); if (i < 0) no("NotFound", "That change isn't waiting any more."); return i; };

export function cancelWithdrawal(s, id) { s.withdrawals.splice(findW(s, id), 1); }

/** May this queued withdrawal be signed now? Returns it, counted against the day; the caller removes it once signed. */
export function executeWithdrawal(s, id, { now }) {
  const w = s.withdrawals[findW(s, id)];
  if (now < w.readyAt) no("TooEarly", "Its waiting time isn't over yet.");
  if (isLocked(s, now)) no("Locked", "Your Safe is locked until then.");
  spend(s, w.amount, now);
  s.withdrawals.splice(findW(s, id), 1);
  return w;
}

/** The recovery key (the guardian) lets a withdrawal the owner already asked for go now, lock and delay included, unless "no emergency exit". */
export function guardianRelease(s, id, { now }) {
  if (s.noExit) no("NoExit", "This Safe has no emergency exit.");
  const w = s.withdrawals[findW(s, id)];
  spend(s, w.amount, now);
  s.withdrawals.splice(findW(s, id), 1);
  return w;
}

/** Instant send to an address trusted earlier: counts toward the daily limit, refused while locked or when trusted sends wait. */
export function sendToTrusted(s, { dest, amount }, { now, balance }) {
  const a = big(amount);
  if (a <= 0n) no("ZeroAmount");
  if (!s.trusted.includes(dest)) no("NotTrusted", "That address isn't trusted.");
  if (s.trustedWaits) no("TrustedWaits", "Trusted sends wait in this Safe.");
  if (isLocked(s, now)) no("Locked", "Your Safe is locked until then.");
  if (a > available(s, balance)) no("InsufficientFunds", "There isn't that much free in your Safe.");
  spend(s, a, now);
  return { amount: a.toString(), dest };
}

function checkChange(s, c, now) {
  if (!KINDS.includes(c.kind)) no("InvalidValue");
  if (c.kind === "SetWithdrawDelay" || c.kind === "SetRuleDelay") { if (!(c.value >= HOUR && c.value <= 365 * DAY)) no("InvalidValue", "Pick a delay between an hour and a year."); }
  else if (c.kind === "SetLockedUntil") { if (!(c.value >= 0) || c.value > now + MAX_LOCK) no("InvalidValue"); }
  else if (c.kind === "SetGuardian") no("InvalidValue", "Here your recovery key is the guardian; it can't be changed.");
  else if (c.kind === "AddTrusted") { if (!c.addr || s.trusted.includes(c.addr)) no("InvalidValue"); if (s.trusted.length >= MAX_TRUSTED) no("TooManyTrusted"); }
  else if (c.kind === "RemoveTrusted") { if (!s.trusted.includes(c.addr)) no("NotFound"); }
  else if (c.kind === "SetTrustedWaits" || c.kind === "SetNoExit") { if (c.value !== 0 && c.value !== 1) no("InvalidValue"); }
  else if (c.kind === "SetDailyLimit") { if (big(c.value) < 0n) no("InvalidValue"); }
}

const limitStricter = (old, next) => (next === 0n ? old === 0n : old === 0n || next <= old);
/** True when the change only makes the Safe harder to empty, so it applies at once. */
export function isStricter(s, c) {
  if (c.kind === "SetWithdrawDelay") return c.value >= s.withdrawDelay;
  if (c.kind === "SetRuleDelay") return c.value >= s.ruleDelay;
  if (c.kind === "SetDailyLimit") return limitStricter(big(s.dailyLimit), big(c.value));
  if (c.kind === "SetLockedUntil") return c.value === 0 ? s.lockedUntil === 0 : s.lockedUntil === 0 || c.value >= s.lockedUntil;
  if (c.kind === "RemoveTrusted") return true;
  if (c.kind === "SetTrustedWaits") return c.value === 1 || !s.trustedWaits;
  if (c.kind === "SetNoExit") return c.value === 1 || !s.noExit;
  return false;
}

function apply(s, c) {
  if (c.kind === "SetWithdrawDelay") s.withdrawDelay = c.value;
  else if (c.kind === "SetRuleDelay") s.ruleDelay = c.value;
  else if (c.kind === "SetDailyLimit") s.dailyLimit = big(c.value).toString();
  else if (c.kind === "SetLockedUntil") s.lockedUntil = c.value;
  else if (c.kind === "SetTrustedWaits") s.trustedWaits = c.value === 1;
  else if (c.kind === "SetNoExit") s.noExit = c.value === 1;
  else if (c.kind === "AddTrusted") { if (!s.trusted.includes(c.addr)) { if (s.trusted.length >= MAX_TRUSTED) no("TooManyTrusted"); s.trusted.push(c.addr); } }
  else if (c.kind === "RemoveTrusted") s.trusted = s.trusted.filter((a) => a !== c.addr);
}

/** Stricter changes apply now (returns 0); looser ones wait for the rule delay, and never before the lock ends. */
export function proposeChange(s, change, { now }) {
  const c = { kind: change.kind, value: change.kind === "SetDailyLimit" ? big(change.value).toString() : change.value ?? 0, addr: change.addr ?? null };
  checkChange(s, c, now);
  if (isStricter(s, c)) { apply(s, c); dropLooser(s, c); return 0; }
  if (s.changes.length >= MAX_PENDING_CHANGES) no("TooManyPending", "Four changes are already waiting.");
  const id = nextId(s);
  s.changes.push({ id, change: c, readyAt: Math.max(now + s.ruleDelay, s.lockedUntil) });
  return id;
}
export function cancelChange(s, id) { s.changes.splice(findC(s, id), 1); }
export function applyChange(s, id, { now }) {
  const i = findC(s, id), c = s.changes[i];
  if (now < c.readyAt) no("TooEarly", "Its waiting time isn't over yet.");
  // A lock added or extended after the change was queued still holds it back, as it does withdrawals.
  if (isLocked(s, now)) no("Locked", "Your Safe is locked until then.");
  s.changes.splice(i, 1); apply(s, c.change);
}
/** A stricter rule ends anything still waiting that would undo it: the same kind of change, or the same address waiting to be trusted again. */
function dropLooser(s, c) { s.changes = s.changes.filter(({ change: p }) => (c.kind === "RemoveTrusted" ? !(p.kind === "AddTrusted" && p.addr === c.addr) : p.kind !== c.kind)); }
/** The guardian may approve one kind of change early: adding a trusted address. Not with "no emergency exit": trusting an address early, then sending to it, would be one. */
export function guardianApproveChange(s, id) {
  if (s.noExit) no("NoExit", "This Safe has no emergency exit.");
  const i = findC(s, id), c = s.changes[i];
  if (c.change.kind !== "AddTrusted") no("InvalidValue", "Only a new trusted address can be approved early.");
  s.changes.splice(i, 1); apply(s, c.change);
}

/** The Safe as the wallet shows it, in the same shape as the contract Safes (amounts in base units). */
export function view(s, balance) {
  return { balance: big(balance).toString(), available: available(s, balance).toString(), withdrawDelay: s.withdrawDelay, ruleDelay: s.ruleDelay,
    dailyLimit: big(s.dailyLimit) === 0n ? null : s.dailyLimit, lockedUntil: s.lockedUntil || null, trustedWaits: s.trustedWaits, noExit: s.noExit,
    spentDay: s.spentDay, spentToday: s.spentToday, trusted: [...s.trusted], withdrawals: s.withdrawals.map((w) => ({ ...w })), changes: s.changes.map((c) => ({ ...c, change: { ...c.change } })) };
}
