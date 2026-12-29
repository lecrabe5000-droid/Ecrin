// Ecrin Wallet on phones (ecrinprotocol.app/wallet/): the same wallet as the browser extension, running as a web
// app you add to your home screen. This file stands in for the chrome.* APIs the extension uses:
// - storage.local → this browser's localStorage (key "ecrin-wallet-web"). It holds the recovery phrase only
//   encrypted (PBKDF2-SHA256 600,000 rounds + AES-256-GCM), plus settings and public addresses.
// - storage.session → memory only: the unlocked phrase disappears when the page closes or auto-lock runs.
// - auto-lock → a timer in the page instead of the extension's background alarm.
const KEY = "ecrin-wallet-web";
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// Developer overrides (a test network, another program) only work on a developer's own machine, so a script that
// ever ran on the website couldn't quietly point the wallet at a fake network.
const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (!LOCAL) delete o.dev; return o; } catch (_) { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} };
const pick = (o, k) => (k == null ? o : Object.fromEntries((Array.isArray(k) ? k : [k]).filter((x) => x in o).map((x) => [x, o[x]])));
let mem = {}, timer = 0;
const lockNow = () => { const had = !!mem.phrase; mem = {}; clearTimeout(timer); if (had) location.reload(); };
// Lock in one tab locks the wallet in every tab.
const others = typeof BroadcastChannel === "function" ? new BroadcastChannel("ecrin-lock") : null;
if (others) others.onmessage = (e) => { if (e.data === "lock") lockNow(); };
globalThis.ECRIN_WEB = true;
// Inside the native iPhone/Android app the wallet runs from the app itself (capacitor://localhost), not from the
// website, so its short server addresses ("/api/…") are sent to ecrinprotocol.app in full.
if (globalThis.Capacitor?.isNativePlatform?.()) {
  document.documentElement.classList.add("native");
  // Push notifications in the app: stand-ins for the browser's Notification / service worker / PushManager that go
  // through Firebase Cloud Messaging, so the wallet's alert code works unchanged. The "subscription" is the phone's
  // Firebase token ("fcm:…"), which the server sends notifications to.
  const FM = globalThis.Capacitor?.Plugins?.FirebaseMessaging;
  if (FM) {
    let perm = "default";
    const map = (r) => (r === "granted" ? "granted" : r === "denied" ? "denied" : "default");
    FM.checkPermissions().then((r) => { perm = map(r?.receive); }).catch(() => {});
    const N = function () {}; Object.defineProperty(N, "permission", { get: () => perm });
    N.requestPermission = async () => { try { perm = map((await FM.requestPermissions())?.receive); } catch (_) {} return perm; };
    globalThis.Notification = N; globalThis.PushManager = function () {};
    let sub = null;
    // iPhone: Firebase can only give its token once Apple has given the phone its push address, which arrives a moment
    // after the app starts. Wait for it (about 10 s at most) instead of failing at once; if Apple refused, say so plainly.
    let apns = false; FM.addListener?.("apnsTokenReceived", () => { apns = true; });
    const isIos = globalThis.Capacitor?.getPlatform?.() === "ios";
    const token = async () => {
      for (let i = 0; ; i++) {
        try { const { token: t } = await FM.getToken(); if (t) return t; } catch (e) {
          if (!isIos || !/apns/i.test(String(e?.message || e)) || i >= 10) {
            const why = globalThis.__apnsErr ? ` (${globalThis.__apnsErr})` : "";
            throw new Error(isIos && /apns/i.test(String(e?.message || e)) ? `Apple didn't give this phone a notification address yet${why}. Check that notifications are on for Ecrin in the iPhone's Settings, then try again in a minute.` : "Notifications couldn't be turned on. Try again.");
          }
        }
        if (i >= 10) return "";
        await new Promise((ok) => setTimeout(ok, apns ? 400 : 1000));
      }
    };
    const mk = (token) => ({ endpoint: "fcm:" + token, toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "fcm", auth: "fcm" } }; }, unsubscribe: async () => { try { await FM.deleteToken(); } catch (_) {} sub = null; return true; } });
    const pushManager = {
      getSubscription: async () => { if (sub) return sub; if (perm !== "granted") return null; try { const { token: t } = await FM.getToken(); return t ? (sub = mk(t)) : null; } catch (_) { return null; } },
      subscribe: async () => { const t = await token(); if (!t) throw new Error("Notifications couldn't be turned on. Try again."); return (sub = mk(t)); },
    };
    const reg = { pushManager, active: { postMessage() {} }, showNotification: async () => {} };
    const sw = { register: async () => reg, getRegistration: async () => reg, ready: Promise.resolve(reg), controller: null, addEventListener() {} };
    try { Object.defineProperty(navigator, "serviceWorker", { value: sw, configurable: true }); } catch (_) {}
    // Tapping a notification opens the wallet (already here); a notification arriving while the app is open shows as a banner.
    FM.addListener?.("notificationReceived", () => {});
    FM.addListener?.("notificationActionPerformed", (e) => { const url = e?.notification?.data?.url; if (!url) return;
      if (globalThis.ecrinOpenLink) globalThis.ecrinOpenLink(url); else globalThis.__ecrinLink = url; });
  }
  const f0 = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (u, o) => f0(typeof u === "string" && u.startsWith("/api/") ? "https://ecrinprotocol.app" + u : u, o);
}
// Keep the app upright when the phone turns sideways (see the phone stylesheet). Phones only, never a computer.
const keepUpright = () => {
  // The phone's real orientation (its angle), not the page's shape: on Android the keyboard shrinks the page until it is
  // wider than tall, and that must not turn the app sideways while you type.
  const touch = matchMedia("(pointer: coarse)").matches, a = Number(screen.orientation?.angle ?? (typeof window.orientation === "number" ? window.orientation : 0));
  const turned = a === 90 || a === -90 || a === 270;
  const side = touch && Math.min(screen.width, screen.height) < 600 && turned && innerWidth > innerHeight ? (a === -90 || a === 270 ? "-90" : "90") : null;
  if (side) document.documentElement.dataset.rot = side; else delete document.documentElement.dataset.rot;
};
// Phones report the new angle at slightly different moments (iPhone often after the resize), so look again a few times.
const recheck = () => { keepUpright(); for (const ms of [60, 200, 450, 800]) setTimeout(keepUpright, ms); };
keepUpright(); addEventListener("resize", recheck); addEventListener("orientationchange", recheck);
screen.orientation?.addEventListener?.("change", recheck);
document.addEventListener("visibilitychange", () => { if (!document.hidden) recheck(); }); // back from the background: the phone may have turned meanwhile
// Like a native app, the phone wallet never zooms: a pinch or a double tap used to leave it zoomed in and shifted
// sideways. Block the pinch (iPhone), and undo any zoom or sideways shift that is already there.
document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
const unzoom = () => {
  const m = document.querySelector('meta[name="viewport"]');
  if (m && globalThis.visualViewport && visualViewport.scale > 1.01) { const c = m.content; m.content = c.replace(/,\s*maximum-scale=[\d.]+/, "") + ", maximum-scale=1"; }
  if (scrollX) scrollTo(0, scrollY);
};
unzoom(); addEventListener("resize", unzoom);
// The app's frames never stay shifted sideways (a focused field or something too wide can scroll them): put them back at once.
document.addEventListener("scroll", (e) => { const t = e.target === document ? document.scrollingElement : e.target; if (t?.scrollLeft && t.matches?.("html, body, .device, #root, .home, #panel .pane")) t.scrollLeft = 0; }, { capture: true, passive: true }); globalThis.visualViewport?.addEventListener?.("resize", unzoom);
document.addEventListener("visibilitychange", () => { if (!document.hidden) unzoom(); });
// Where the system allows it (an installed app on Android), lock portrait outright; iPhone ignores this, the turn-back above covers it.
try { screen.orientation?.lock?.("portrait")?.catch?.(() => {}); } catch (_) {}
// On touch screens a tapped button must not stay "hovered" or outlined afterwards. Drop every :hover style on devices
// that can't hover (phones), and let go of the focus after a tap on a button (keyboard focus rings still show).
const noHover = () => { try { for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (_) { continue; } for (let i = rules.length - 1; i >= 0; i--) { const r = rules[i]; if (r.selectorText && r.selectorText.includes(":hover")) { const keep = r.selectorText.split(",").filter((x) => !x.includes(":hover")); if (keep.length) r.selectorText = keep.join(","); else sh.deleteRule(i); } else if (r.cssRules && r.media) { for (let j = r.cssRules.length - 1; j >= 0; j--) { const q = r.cssRules[j]; if (q.selectorText && q.selectorText.includes(":hover")) { const keep = q.selectorText.split(",").filter((x) => !x.includes(":hover")); if (keep.length) q.selectorText = keep.join(","); else r.deleteRule(j); } } } } } } catch (_) {} };
if (matchMedia("(hover: none)").matches) {
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", noHover); else noHover();
  addEventListener("load", noHover);
  document.addEventListener("touchend", (e) => { if (e.target.closest?.("input, textarea, select, [contenteditable]")) return; const b = e.target.closest?.("button, a, [role=button], .row, [data-act]"); if (b) setTimeout(() => { if (document.activeElement === b || b.contains(document.activeElement)) document.activeElement.blur(); }, 0); }, { passive: true, capture: true });
}
globalThis.chrome = {
  storage: {
    local: { get: async (k) => pick(read(), k), set: async (o) => write({ ...read(), ...o }), remove: async (k) => { const o = read(); [].concat(k).forEach((x) => delete o[x]); write(o); }, clear: async () => write({}) },
    session: { get: async (k) => pick(mem, k), set: async (o) => { mem = { ...mem, ...o }; }, clear: async () => { mem = {}; }, setAccessLevel: () => {} },
  },
  runtime: {
    getManifest: () => ({ version: __ECRIN_VERSION__ }),
    sendMessage: async (m) => {
      if (m?.type === "autolock" && m.until) { clearTimeout(timer); timer = setTimeout(lockNow, Math.max(0, m.until - Date.now())); }
      if (m?.type === "lock") { others?.postMessage("lock"); lockNow(); }
      return null;
    },
    connect: () => ({ onDisconnect: { addListener() {} }, postMessage() {} }),
  },
};
// "Always" auto-lock: lock as soon as the app goes to the background.
document.addEventListener("visibilitychange", () => { if (document.hidden && read().autolock === 0) lockNow(); });
export {};
