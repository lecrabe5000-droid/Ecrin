// Ecrin Wallet background.
// 1. Auto-lock: wipes the unlocked phrase from memory after the chosen idle time (chrome.storage.session lives only
//    in memory and is cleared when the browser closes).
// 2. Websites: answers requests from the page (through content.js). It never holds keys: anything that needs your
//    approval opens an Ecrin window, which shows the site, what it asks and exactly what would leave, and signs
//    only if you approve. The site's address always comes from Chrome (sender.url), never from the page.
import { getMode, evmOfMode, solIsMain, solChainFor, SOL_RPC } from "./netmode.js";
import { typedRefusal } from "./typed.js";
import { check, refresh as refreshLists } from "./sitecheck.js";
import { applyOpenIn, openFullTab, FULL_URL } from "./openin.js";

const lock = () => chrome.storage.session.clear();

/* ---------- auto-lock ---------- */
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === "lists") return refreshLists().catch(() => {});
  if (a.name !== "lock") return;
  const { until } = await chrome.storage.session.get("until");
  if (!until || until <= Date.now() + 1000) lock(); else chrome.alarms.create("lock", { when: until });
});
// Only the wallet's own pages may read the unlocked phrase, never a web page or content script.
chrome.storage.session.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });
chrome.runtime.onStartup.addListener(lock);
chrome.runtime.onInstalled.addListener((d) => {
  refreshLists().catch(() => {}); chrome.alarms.create("lists", { periodInMinutes: 24 * 60 }); getSites().catch(() => {});
  if (d?.reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL(FULL_URL) }); // set-up opens in a full tab
});
// The toolbar button: side panel unless you chose otherwise (Settings, Preferences). Applied each time this starts.
chrome.storage.local.get("openIn").then(({ openIn }) => applyOpenIn(openIn)).catch(() => {});
chrome.action.onClicked.addListener(() => { openFullTab().catch(() => {}); });

// "Always" auto-lock: the popup keeps a connection open; when it closes, lock at once.
const windows = new Set();
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "approval") { port.onMessage.addListener(() => {}); return; } // keeps this worker awake while you decide
  if (port.name !== "popup") return;
  windows.add(port); // locks when the last one closes: locking also closes the others (see popup.js)
  port.onDisconnect.addListener(async () => { windows.delete(port); const { autolock } = await chrome.storage.local.get("autolock"); if (autolock === 0 && !windows.size) { chrome.alarms.clear("lock"); lock(); } });
});

/* ---------- websites ---------- */
const OWN = chrome.runtime.getURL("");
const fromWallet = (s) => typeof s.url === "string" && s.url.startsWith(OWN); // the popup and the approval window (which Chrome counts as a tab)
const err = (code, message) => Object.assign(new Error(message), { code });
const REJECT = () => err(4001, "You rejected the request in Ecrin Wallet.");
const hex = (n) => "0x" + Number(n).toString(16);

const setSites = (sites) => chrome.storage.local.set({ sites });
// A site is connected to the account that said yes, in the mode (Testnet or Mainnet) it was asked in: another account,
// or real money after a test, asks again. `ok` holds those yeses, e.g. "evm:test:0x12…".
const yes = (fam, mode, addr) => `${fam}:${mode}:${addr}`;
const okSite = (s, fam, mode, addr) => !!(addr && s?.[fam] && s.ok?.includes(yes(fam, mode, addr)));
const grant = (s, fam, mode, addr) => ({ ...(s || {}), [fam]: true, ok: [...new Set([...(s?.ok || []), yes(fam, mode, addr)])].slice(-40) });
const ungrant = (s, fam) => { s[fam] = false; s.ok = (s.ok || []).filter((x) => !x.startsWith(fam + ":")); };
async function getSites() {
  const { sites = {}, pub } = await chrome.storage.local.get(["sites", "pub"]);
  // Connected before 0.30.220: kept for the account and mode in use now.
  const old = Object.entries(sites).filter(([, s]) => (s.evm || s.sol) && !s.ok);
  if (old.length && pub) { const mode = await getMode(); for (const [o, s] of old) { let n = { ...s, ok: [] }; for (const f of ["evm", "sol"]) if (s[f] && pub[f]) n = grant(n, f, mode, pub[f]); sites[o] = n; } await setSites(sites); }
  return sites;
}
const pub = async () => (await chrome.storage.local.get("pub")).pub || null;

/** Tell every open tab of this site (content.js filters by origin). */
async function broadcast(origin, fam, event, data) {
  const tabs = await chrome.tabs.query({}).catch(() => []);
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: "dapp-event", origin, fam, event, data }).catch(() => {});
}

// Requests waiting for you in an Ecrin window.
const pending = new Map();
// A small number on the toolbar icon while a site is waiting for you.
const badge = () => { chrome.action.setBadgeBackgroundColor?.({ color: "#2F5BFF" }).catch?.(() => {}); chrome.action.setBadgeText({ text: pending.size ? String(pending.size) : "" }).catch(() => {}); };
const settle = (id) => { pending.delete(id); badge(); };
/** Brings an open request's window to the front; false if that window is gone. */
async function raise(p) {
  if (!p.win) return true; // still opening
  try { await chrome.windows.update(p.win, { focused: true, drawAttention: true }); return true; } catch (_) { return false; }
}
// You just said no: the site waits a little before it can ask again, longer each time it insists.
const refused = new Map(); // origin → { n, at }
const said = (origin, ok) => { const r = refused.get(origin); if (ok) refused.delete(origin); else refused.set(origin, { n: r && Date.now() - r.at < 10 * 60_000 ? r.n + 1 : 1, at: Date.now() }); if (refused.size > 200) refused.delete(refused.keys().next().value); };
async function approve(req) {
  const no = refused.get(req.origin); if (no && Date.now() - no.at < [2, 10, 30, 60][Math.min(no.n, 4) - 1] * 1000) throw err(4001, "You just refused a request from this site. Wait a moment before trying again.");
  // One open request per site: a page can't flood the screen with approval windows. Clicking again brings the
  // waiting window to the front (it may have opened behind the browser); a request whose window is gone is dropped.
  for (const [oid, p] of pending) if (p.req.origin === req.origin) {
    if (await raise(p)) throw err(4001, "Ecrin Wallet already has a request open for this site. Answer it in the Ecrin window.");
    settle(oid); p.reject(REJECT());
  }
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    pending.set(id, { req, resolve: (v) => { settle(id); resolve(v); }, reject: (e) => { settle(id); reject(e); }, win: null }); badge();
    chrome.windows.getLastFocused().catch(() => null).then((w) => {
      const W = 380, H = 640;
      // In front of the browser, centred on it, so it can't open unseen behind it
      const pos = w && w.width ? { left: Math.max(0, Math.round((w.left || 0) + (w.width - W) / 2)), top: Math.max(0, Math.round((w.top || 0) + Math.max(40, (w.height - H) / 2))) } : {};
      const opts = { url: chrome.runtime.getURL(`popup.html#approve=${id}`), type: "popup", width: W, height: H, focused: true };
      return chrome.windows.create({ ...opts, ...pos }).catch(() => chrome.windows.create(opts));
    }).then((win) => { const p = pending.get(id); if (p) { p.win = win.id; chrome.windows.update(win.id, { focused: true, drawAttention: true }).catch(() => {}); } })
      .catch((e) => { settle(id); reject(err(4900, "Couldn't open Ecrin Wallet: " + e.message)); });
  });
}
chrome.windows.onRemoved.addListener((wid) => {
  for (const [id, p] of pending) if (p.win === wid) { said(p.req.origin, false); settle(id); p.reject(REJECT()); }
});

// The site's own icon, drawn small by content.js (a picture kept here: opening the wallet never contacts the site).
const iconOk = (x) => typeof x === "string" && x.length < 60_000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(x);
const icons = new Map(); // origin → icon, for the request being asked
const keepIcon = (origin) => (icons.has(origin) ? { icon: icons.get(origin) } : {});
async function siteInfo(origin) {
  const u = new URL(origin);
  const c = await check(u.hostname);
  const sites = await getSites();
  return { origin, host: u.hostname, https: u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1", phish: c.phish, like: c.like, first: !sites[origin]?.at, icon: icons.get(origin) || sites[origin]?.icon || null };
}

// Read-only calls a site may make through Ecrin's connection to the network.
const READ = new Set(["eth_blockNumber", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_getBalance", "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getCode",
  "eth_getLogs", "eth_getStorageAt", "eth_getTransactionByHash", "eth_getTransactionCount", "eth_getTransactionReceipt", "eth_feeHistory", "eth_maxPriorityFeePerGas", "eth_syncing", "net_listening", "web3_clientVersion"]);

async function evmRpc(net, method, params) {
  const { dev } = await chrome.storage.local.get("dev");
  const url = dev?.evm?.[net.key]?.rpc || net.rpc;
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw err(j.error.code ?? -32603, j.error.message || "Network error");
  return j.result;
}

async function handleEvm(origin, method, params) {
  const sites = await getSites(), site = sites[origin], p = await pub();
  // Only the networks of the chosen mode (Settings → Mainnet or Testnet): a site never reaches mainnet while you're on Testnet.
  const mode = await getMode(), EVMS = evmOfMode(mode), byChain = (id) => EVMS.find((n) => n.chainId === Number(id));
  const net = byChain(site?.chainId) || EVMS[0];
  const connected = okSite(site, "evm", mode, p?.evm);
  switch (method) {
    case "eth_chainId": return hex(net.chainId);
    case "net_version": return String(net.chainId);
    case "eth_accounts": return connected ? [p.evm] : [];
    case "eth_coinbase": return connected ? p.evm : null;
    case "eth_requestAccounts": case "wallet_requestPermissions": {
      if (!connected) {
        if (!p?.evm) throw err(4100, "Open Ecrin Wallet and create or import a wallet first.");
        await approve({ fam: "evm", kind: "connect", origin, site: await siteInfo(origin), chainId: net.chainId });
        const s = await getSites(); s[origin] = { ...grant(s[origin], "evm", mode, p.evm), chainId: net.chainId, at: Date.now(), ...keepIcon(origin) }; await setSites(s);
        broadcast(origin, "evm", "connect", { chainId: hex(net.chainId) });
      }
      return method === "wallet_requestPermissions" ? [{ parentCapability: "eth_accounts" }] : [p.evm];
    }
    case "wallet_getPermissions": return connected ? [{ parentCapability: "eth_accounts" }] : [];
    case "wallet_revokePermissions": { const s = await getSites(); if (s[origin]) { ungrant(s[origin], "evm"); await setSites(s); } broadcast(origin, "evm", "accountsChanged", []); return null; }
    case "wallet_switchEthereumChain": case "wallet_addEthereumChain": {
      let want = byChain(BigInt(params?.[0]?.chainId ?? "0x0"));
      const mainWant = !want && mode !== "main" && evmOfMode("main").find((n) => BigInt(n.chainId) === BigInt(params?.[0]?.chainId ?? "0x0"));
      if (mainWant) { // the site uses a real-money network while Ecrin is in Testnet mode: ask, rather than fail unseen
        await approve({ fam: "evm", kind: "mode", origin, site: await siteInfo(origin), chainId: mainWant.chainId, netName: mainWant.name });
        await chrome.storage.local.set({ netMode: "main" }); want = mainWant;
      }
      if (!want) throw err(4902, `Ecrin Wallet doesn't have that network in ${mode === "main" ? "Mainnet" : "Testnet"} mode. Networks: ${EVMS.map((n) => `${n.name}${mode === "main" ? "" : " " + n.net}`).join(", ")}.`);
      const s = await getSites(); s[origin] = { ...(s[origin] || {}), chainId: want.chainId }; await setSites(s);
      if (want.chainId !== net.chainId) broadcast(origin, "evm", "chainChanged", hex(want.chainId));
      return null;
    }
    case "personal_sign": case "eth_sign": case "eth_signTypedData_v4": case "eth_signTypedData_v3": case "eth_signTypedData": case "eth_sendTransaction": {
      if (!connected) throw err(4100, "Connect Ecrin Wallet to this site first.");
      const kind = method === "eth_sendTransaction" ? "tx" : method.startsWith("eth_signTypedData") ? "typed" : "sign";
      let body;
      const [x, y] = params || [], pick = String(x).toLowerCase() === p.evm.toLowerCase() ? y : x;
      if (JSON.stringify(params || []).length > 32_768) throw err(-32602, "That request is too large.");
      if (kind === "sign") body = { message: method === "eth_sign" ? y : pick };
      else if (kind === "typed") {
        body = { data: typeof pick === "string" ? pick : JSON.stringify(pick) };
        const why = typedRefusal(body.data, net.chainId); if (why) throw err(-32602, why);
      }
      else {
        const tx = params?.[0] || {};
        if (tx.from && String(tx.from).toLowerCase() !== p.evm.toLowerCase()) throw err(4100, "That isn't the connected address.");
        body = { tx };
      }
      return approve({ fam: "evm", kind, origin, site: await siteInfo(origin), chainId: net.chainId, ...body });
    }
    default:
      if (READ.has(method)) return evmRpc(net, method, params || []);
      throw err(4200, `Ecrin Wallet doesn't support ${method} yet.`);
  }
}

async function handleSol(origin, method, params) {
  const sites = await getSites(), site = sites[origin], p = await pub();
  const mode = await getMode(), connected = okSite(site, "sol", mode, p?.sol);
  switch (method) {
    case "connect": {
      if (connected) return p.sol;
      if (params?.silent) return null;
      if (!p?.sol) throw err(4100, "Open Ecrin Wallet and create or import a wallet first.");
      await approve({ fam: "sol", kind: "connect", origin, site: await siteInfo(origin) });
      const s = await getSites(); s[origin] = { ...grant(s[origin], "sol", mode, p.sol), at: Date.now(), ...keepIcon(origin) }; await setSites(s);
      return p.sol;
    }
    case "disconnect": { const s = await getSites(); if (s[origin]) { ungrant(s[origin], "sol"); await setSites(s); } return null; }
    case "signTransactions": case "signMessage": {
      if (!connected) throw err(4100, "Connect Ecrin Wallet to this site first.");
      if (method === "signTransactions") {
        const chain = String(params?.chain || solChainFor(mode));
        if (solIsMain(chain) !== (mode === "main")) throw err(4100, mode === "main" ? "Ecrin Wallet is on Mainnet. Switch to Testnet in Settings for test networks." : "Ecrin Wallet is on Testnet. Switch to Mainnet in Settings for Solana mainnet.");
        if (!Array.isArray(params?.txs) || !params.txs.length) throw err(-32602, "No transaction to sign.");
        if (params.txs.length > 8 || params.txs.some((t) => !Array.isArray(t) || t.length > 1232 || t.some((x) => !Number.isInteger(x) || x < 0 || x > 255))) throw err(-32602, "That transaction is malformed or too large.");
        return approve({ fam: "sol", kind: "soltx", origin, site: await siteInfo(origin), txs: params.txs, send: !!params.send, chain });
      }
      const msg = params?.message;
      if (!Array.isArray(msg) || !msg.length || msg.length > 4096 || msg.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) throw err(-32602, "That message is malformed or too long.");
      return approve({ fam: "sol", kind: "solmsg", origin, site: await siteInfo(origin), message: msg });
    }
    default: throw err(4200, `Ecrin Wallet doesn't support ${method} yet.`);
  }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || sender.id !== chrome.runtime.id) return;
  // From web pages (content.js).
  if (sender.tab && !fromWallet(sender) && m.type === "dapp") {
    let origin;
    try { origin = new URL(sender.url).origin; } catch (_) { reply({ error: { code: 4100, message: "Unknown page." } }); return; }
    if (!/^https?:/.test(origin)) { reply({ error: { code: 4100, message: "Ecrin Wallet only works on web pages." } }); return; }
    if (iconOk(m.icon)) { if (icons.size > 40) icons.clear(); icons.set(origin, m.icon); }
    (m.fam === "sol" ? handleSol : handleEvm)(origin, m.method, m.params)
      .then((result) => reply({ result }), (e) => reply({ error: { code: e.code ?? -32603, message: e.message } }));
    return true;
  }
  if (sender.tab && !fromWallet(sender) && m.type === "check-site") {
    let host; try { host = new URL(sender.url).hostname; } catch (_) { reply(null); return; }
    check(host).then((c) => reply({ phish: c.phish && !c.ignored, host })).catch(() => reply(null));
    return true;
  }
  if (sender.tab && !fromWallet(sender) && m.type === "allow-site") {
    let host; try { host = new URL(sender.url).hostname; } catch (_) { return; }
    chrome.storage.local.get("siteAllow").then(({ siteAllow = {} }) => chrome.storage.local.set({ siteAllow: { ...siteAllow, [host]: Date.now() } }));
    return;
  }
  // From the wallet's own pages only.
  if (!fromWallet(sender)) return;
  if (m.type === "autolock" && m.until) chrome.alarms.create("lock", { when: m.until });
  if (m.type === "lock") { chrome.alarms.clear("lock"); lock(); }
  if (m.type === "approval-waiting") { const p = [...pending.values()].find((x) => x.win); if (!p) { reply(false); return; } raise(p).then(reply); return true; }
  if (m.type === "approval-get") { const p = pending.get(m.id); reply(p ? { ...p.req, id: m.id } : null); return; }
  if (m.type === "approval-done") {
    const p = pending.get(m.id);
    if (p) { if (m.ok || !m.error) said(p.req.origin, !!m.ok); if (m.ok) p.resolve(m.result); else p.reject(m.error ? err(m.error.code ?? -32603, m.error.message) : REJECT()); }
    reply(true); return;
  }
  if (m.type === "site-disconnect") {
    getSites().then(async (s) => { delete s[m.origin]; await setSites(s); broadcast(m.origin, "evm", "accountsChanged", []); broadcast(m.origin, "sol", "accounts", []); reply(true); });
    return true;
  }
  if (m.type === "lists-refresh") { refreshLists().then((r) => reply(r ? { count: r.count, at: r.at } : null)); return true; }
  if (m.type === "site-check") { check(m.host).then(reply); return true; }
});


/* ---------- incoming coins: a notification when your balance goes up (every 5 minutes) ---------- */
chrome.alarms.create("recv", { periodInMinutes: 5 });
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== "recv") return;
  const { pub, recvNotify, dev, seenBal = {} } = await chrome.storage.local.get(["pub", "recvNotify", "dev", "seenBal"]);
  if (!pub || recvNotify === false) return;
  const rpc = (url, method, params) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((r) => r.json()).then((j) => j.result);
  const mode = await getMode();
  const checks = [[mode === "main" ? "solm" : "sol", "Solana", "SOL", 1e9, () => rpc(dev?.solRpc || SOL_RPC[mode], "getBalance", [pub.sol]).then((r) => r?.value)],
    ...evmOfMode(mode).map((n) => [n.key, n.name, n.unit, 1e18, () => rpc(dev?.evm?.[n.key]?.rpc || n.rpc, "eth_getBalance", [pub.evm, "latest"]).then((r) => (r ? Number(BigInt(r)) : null))])];
  const next = { ...seenBal };
  await Promise.all(checks.map(async ([k, name, unit, base, get]) => {
    const v = await get().catch(() => null); if (v == null) return;
    const key = `${k}:${k === "sol" || k === "solm" ? pub.sol : pub.evm}`, was = seenBal[key];
    if (was != null && v > was) chrome.notifications?.create(`recv-${key}-${Date.now()}`, { type: "basic", iconUrl: "icons/128.png", title: "Ecrin Wallet", message: `Received ${+((v - was) / base).toFixed(6)} ${unit} on ${name}` });
    next[key] = v;
  }));
  await chrome.storage.local.set({ seenBal: next });
});

// You switched accounts, or went from Testnet to Mainnet: a site sees the address in use only if that account said yes
// to it in that mode. Otherwise it sees no wallet, and has to ask.
const tell = (origin, s, mode, pub) => { if (s.evm) broadcast(origin, "evm", "accountsChanged", okSite(s, "evm", mode, pub?.evm) ? [pub.evm] : []); if (s.sol) broadcast(origin, "sol", "accounts", okSite(s, "sol", mode, pub?.sol) ? [pub.sol] : []); };
chrome.storage.onChanged.addListener(async (ch, area) => {
  // Settings → Mainnet or Testnet changed: connected sites move to that mode's first network.
  if (area === "local" && ch.netMode) {
    const sites = await getSites(), mode = await getMode(), first = evmOfMode(mode)[0], p = await pub();
    for (const [origin, s] of Object.entries(sites)) if (s.evm) { s.chainId = first.chainId; broadcast(origin, "evm", "chainChanged", hex(first.chainId)); }
    await setSites(sites); for (const [origin, s] of Object.entries(sites)) tell(origin, s, mode, p);
  }
  if (area !== "local" || !ch.pub) return;
  const was = ch.pub.oldValue || {}, now = ch.pub.newValue || {}; if (was.evm === now.evm && was.sol === now.sol) return;
  const mode = await getMode(); for (const [origin, s] of Object.entries(await getSites())) tell(origin, s, mode, now);
});
