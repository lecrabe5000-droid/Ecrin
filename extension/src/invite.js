// Inviting someone to watch your Safe (Safe v2), without any server: the owner sends a link, the friend accepts and sends
// one back that fills in their address. Everything travels in the part of the link after "#", which browsers never send
// to a website. A reply only counts on the device that made the invite, for that Safe, for seven days, and only when it
// is signed by the very wallet it names. It fills in a field: adding the watcher is still the owner's own step.
const DAY = 86400, LIFE = 7 * DAY;
const b64u = (s) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb = (s) => atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
const ADDR = /^0x[0-9a-f]{40}$/i, CODE = /^[0-9a-f]{32}$/, SIG = /^0x[0-9a-f]{130}$/i, NET = /^[a-z0-9]{1,16}$/;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export const INVITE_SITE = "https://ecrinprotocol.app/wallet/";
export const inviteLink = (code) => `${INVITE_SITE}?act=invite#${code}`;

/** A new invite, to keep on this device: its secret number, the Safe's owner and network, and when it was made. */
export function newInvite(owner, k, now, rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  if (!ADDR.test(owner) || !NET.test(k)) throw new Error("An invite needs a Safe.");
  return { c: [...rand(16)].map((x) => x.toString(16).padStart(2, "0")).join(""), o: owner.toLowerCase(), k, at: now };
}
export const inviteCode = (i) => "w1." + b64u(JSON.stringify([i.k, i.o, i.c, i.at]));

/** What the friend signs when they accept. The wallet shows the same facts on screen; nothing else is in it. */
export const replyText = (i, watcher) => `Ecrin: I agree to watch this Safe.\nSafe owner: ${i.o.toLowerCase()}\nNetwork: ${i.k}\nWatcher: ${watcher.toLowerCase()}\nInvite: ${i.c}\nThis moves no money.`;
export const replyCode = (i, watcher, sig) => "r1." + b64u(JSON.stringify([i.k, i.o, i.c, watcher.toLowerCase(), sig]));

/** Finds an invite or a reply in anything pasted or opened: a link, a code, or a whole message around one. */
export function readInvite(text) {
  const m = String(text || "").match(/(?:^|[^\w.-])([wr]1)\.([\w-]{40,900})/); if (!m) return null;
  let a; try { a = JSON.parse(unb(m[2])); } catch (_) { return null; }
  if (!Array.isArray(a) || !NET.test(a[0]) || !ADDR.test(a[1]) || !CODE.test(a[2])) return null;
  const base = { k: a[0], o: a[1].toLowerCase(), c: a[2] };
  if (m[1] === "w1") return Number.isInteger(a[3]) ? { kind: "invite", ...base, at: a[3] } : null;
  return ADDR.test(a[3]) && SIG.test(a[4]) ? { kind: "reply", ...base, w: a[3].toLowerCase(), s: a[4] } : null;
}
export const inviteLive = (i, now) => i.at <= now + DAY && now < i.at + LIFE;

/** Checks a reply against the invites this device made. Says why when it can't be used; `recover(text, sig)` gives the signer. */
export function checkReply(r, mine, owner, now, recover) {
  const i = (mine || []).find((x) => x.c === r.c);
  if (!i || !same(i.o, r.o) || i.k !== r.k || !same(owner, i.o)) return { err: "none" };
  if (!inviteLive(i, now)) return { err: "old" };
  if (same(r.w, i.o)) return { err: "self" };
  let who = ""; try { who = recover(replyText(i, r.w), r.s); } catch (_) {}
  return same(who, r.w) ? { ok: r.w, invite: i } : { err: "sig" };
}
