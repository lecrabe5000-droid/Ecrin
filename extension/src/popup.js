// Ecrin Wallet popup. Two accounts on every network: Wallet (spend instantly) and Safe (the
// Ecrin vault: anything leaving waits its delay and can be cancelled). One recovery phrase, encrypted on disk;
// while unlocked it sits only in the browser's memory (chrome.storage.session) and is wiped by auto-lock.
import { recvTokenKey } from "../../app/config-tokens.js";
import { startCrashReports, reportMessage } from "./crash.js";
import { usedIndexes } from "./discover.js";
import * as web3 from "@solana/web3.js";
import { ethers } from "ethers";
import qrcode from "qrcode-generator";
import { newPhrase, isPhrase, normalize, seal, open, deriveAccount, strength, WORDS } from "./keyring.js";
import { NETS, BASE, USDC_BASE, engine as engine0, modeNets, setPendingHook, setSafeTokens } from "./chains.js";
import { txEvents, setPrivate, PROXY, solIsMain, evmOfMode } from "./netmode.js";
import { SOL_USDC } from "../../app/config-tokens.js";
import { makeApprovals } from "./approve.js";
import { mountVault3d } from "./vault3d.js";
import { bioEnable, bioUnlock, bioName, bioPossible, bioForget } from "./bio.js";
import { sealKeys, openKeys, parseKey, keysFor, COLORS, b58 } from "./accounts.js";
import { translate, trText, LANGS } from "./i18n.js";
import { toTron } from "./tron.js";
import { btcAddress } from "./btc.js";
import { xrpAddress } from "./xrp.js";
import { newRecoveryWords, isRecoveryWords, normWords, recoveryPub } from "./cosafe.js";
import * as btcLib from "@scure/btc-signer";
import { suiAddress } from "./sui.js";
import { createRescueKey } from "../../app/rescuekey.js";
import { startOrbits, watchMoving } from "./orbits.js";
import { ed25519 } from "@noble/curves/ed25519";
import { bech32 } from "@scure/base";
import { LOGOS } from "./logos.js";
import { createNotices, copiedIn, diamond } from "./notices.js";
import { applyOpenIn, openFullTab, openIn, hasSide } from "./openin.js";
import { fold as plainTxt, knownCoin, sentence, secretLike, addressKind, pageHit, copycat } from "./smart.js";
import { CARDS, CARD_SETS, cardId, cardLight, cardFace, cardVars, warmCard, playCard, keepCard, isLive } from "./card.js";

const VERSION = chrome.runtime.getManifest().version;
// The browser extension can also run as a full page (set-up opens there, like other serious wallets): the same wallet,
// framed in the middle of a lit page. Everything inside works exactly as in the popup.
const IS_EXT = !globalThis.ECRIN_WEB && !globalThis.ECRIN_DEMO && !!globalThis.chrome?.tabs;
const FULL = (IS_EXT && new URLSearchParams(location.search).has("full")) || globalThis.ECRIN_FULL === true; // (ECRIN_FULL: our own screen checks)
// Chrome's side panel: the same wallet, docked beside the website you're on (it stays open while you click around).
const SIDE = IS_EXT && new URLSearchParams(location.search).has("side");
if (SIDE) document.documentElement.dataset.side = "1";
const sideOk = () => IS_EXT && hasSide();
const openFull = () => { openFullTab().catch(() => {}).then(() => { if (!FULL) window.close(); }); };
/** Opens the side panel next to the page (Chrome allows it right after a click). false: it couldn't. */
async function openSide() { try { const w = await chrome.windows.getCurrent(); await chrome.sidePanel.open({ windowId: w.id }); return true; } catch (_) { return false; } }
const WIDE = 1000; // from this width, the full-screen wallet is a desktop layout; under it, one centred column
if (FULL) addEventListener("resize", () => {
  const d = S.screen === "home" && innerWidth >= WIDE ? "1" : "", H = document.documentElement;
  if (H.dataset.fpDash !== d) { H.dataset.fpDash = d; $("#root").dataset.shown = ""; render(); if (S.panel) renderPanel(); }
  else if (d) { clearTimeout(S.dkT); S.dkT = setTimeout(() => deskFit($("#root")), 60); }
});
if (FULL) {
  document.documentElement.dataset.full = "1";
  const box = document.createElement("div"); box.className = "device fp-frame";
  for (const id of ["root", "panel", "toast"]) { const el = document.getElementById(id); if (el) box.append(el); }
  document.body.prepend(box);
  queueMicrotask(() => { // after the rest of the module has loaded (the logo is defined below)
  const mainNets = Object.keys(NETS).filter((k) => !NETS[k].test), safeNets = mainNets.filter((k) => NETS[k].contract);
  const FI = { shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg>', clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/></svg>', scan: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>' };
  // One tile per welcome slide: the tile for the slide on screen lights up, and a tile jumps to its slide.
  const tiles = [["shield", "Two places for your money", "Spend from your Wallet. Keep the rest in a Safe."], ["clock", "Every withdrawal waits", "A delay you set, on-chain. Cancel it any time."],
    ["swap", "Swap anything, anywhere", "Any coin you hold, even across networks, in one step."], ["scan", "Scams caught before you sign", "Scam sites blocked, look-alike addresses flagged."]];
  document.body.insertAdjacentHTML("afterbegin", `<aside class="fp-side"><p class="fp-eyebrow"><span class="fp-live"></span>Now on the Chrome Web Store</p><h2>A wallet with a Safe nobody can rush.</h2>
    <p class="fp-lead">Spend from your Wallet like any other. Keep the rest in your Safe, where every withdrawal waits for a delay you choose, and you can stop it.</p>
    <div class="fp-feat">${tiles.map(([ic, h, t], i) => `<button class="fp-ft" data-act="tour-go" data-v="${i}" data-ti="${i}"><i>${FI[ic]}</i><span><b>${h}</b>${t}</span></button>`).join("")}</div>
    <div class="fp-nets"><span class="fp-logos">${mainNets.map((k) => coin(k)).join("")}</span><span><b>${mainNets.length} networks</b>Bitcoin, Ethereum, Solana, Sui, XRP and more</span></div>
    <p class="fp-fine">The Safe is in early access on ${safeNets.length} networks and not audited yet.</p></aside>`);
  document.body.insertAdjacentHTML("afterbegin", `<header class="fp-h">${WORDMARK("md")}<b class="fp-sub">Wallet</b><span class="fp-tag">Beta</span><nav><a href="https://ecrinprotocol.app/how-it-works/" target="_blank">How it works</a><a href="https://ecrinprotocol.app/security/" target="_blank">Security</a><a href="https://ecrinprotocol.app/" target="_blank">ecrinprotocol.app</a></nav></header>`);
  });
}
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const local = { get: (k) => chrome.storage.local.get(k), set: (o) => chrome.storage.local.set(o), remove: (k) => chrome.storage.local.remove(k) };
const session = { get: (k) => chrome.storage.session.get(k), set: (o) => chrome.storage.session.set(o), clear: () => chrome.storage.session.clear() };
const short = (a) => (a ? `${String(a).slice(0, 4)}…${String(a).slice(-4)}` : "");
const now = () => Math.floor(Date.now() / 1000);

const S = { screen: "loading", net: "sol", theme: "dark", autolock: 15, panel: null, prices: {}, bal: null, vault: undefined, busy: false, hide: false, range: "7", series: {}, nums: { face: "sans", weight: "500", cents: "dim" }, tab: "tokens" };
if (globalThis.ECRIN_DEMO) globalThis.__S = S; // demo only: lets tests read the wallet's state
const NUM_FACES = [["display", "Display"], ["sans", "Sans"], ["serif", "Serif"], ["mono", "Mono"]];
const NUM_WEIGHTS = [["400", "Light"], ["500", "Regular"], ["600", "Bold"]];
const NUM_CENTS = [["dim", "Dimmed"], ["full", "Full"], ["hide", "Hidden"]];
/** The numbers' look, applied to the whole wallet through attributes on <html>. */
function applyNums() { const r = document.documentElement; r.dataset.numFace = S.nums.face; r.dataset.numWeight = S.nums.weight; r.dataset.cents = S.nums.cents; }

// ------------------------------------------------------------------ icons and coins

const I = {
  nodes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M10.7 7.2 6.3 15.8M13.3 7.2l4.4 8.6M7.5 18h9"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/></svg>',
  bars: '<svg viewBox="0 0 24 24"><path d="M4 20h16"/><path d="M7.5 16v-4M12 16V7M16.5 16v-6"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  sort: '<svg viewBox="0 0 24 24"><path d="M4 7h16M7 12h10M10 17h4"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24"><path d="M12 3.5l1.7 5L19 10.2l-5.3 1.7L12 17l-1.7-5.1L5 10.2l5.3-1.7z"/><path d="M18.5 16.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 17.2h.01"/></svg>',
  msg: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9.5L5 19.5V16H4z"/><path d="M8 9h8M8 12.5h5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M4 13l2.5-7h11L20 13v6H4z"/><path d="M4 13h4.5l1 2h5l1-2H20"/></svg>',
  words: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h3M13 9h3M8 12.5h3M13 12.5h3M8 16h3M13 16h3"/></svg>',
  coinD: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.7 9.3c-.5-.9-1.5-1.4-2.7-1.4-1.6 0-2.7.8-2.7 2s1.1 1.6 2.7 1.9c1.6.3 2.7.9 2.7 2.1s-1.1 2.1-2.7 2.1c-1.3 0-2.3-.5-2.8-1.4M12 6v1.9M12 16.1V18"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/></svg>',
  side: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M14.5 4.5v15"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg>',
  ban: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>',
  swap: '<svg viewBox="0 0 24 24"><path d="M7 4v14M3.5 14.5L7 18l3.5-3.5M17 20V6M13.5 9.5L17 6l3.5 3.5"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/></svg>',
  face: '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16a3.5 3.5 0 0 0 5 0"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>',
  recv: '<svg viewBox="0 0 24 24"><path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/></svg>',
  protect: '<svg viewBox="0 0 24 24"><path d="M12 2.5l7.5 3v6c0 4.6-3.2 8.6-7.5 10-4.3-1.4-7.5-5.4-7.5-10v-6z"/><path d="M12 8v7M9 12l3 3 3-3"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M12 2.5l7.5 3v6c0 4.6-3.2 8.6-7.5 10-4.3-1.4-7.5-5.4-7.5-10v-6z"/><path d="M12 15V8M9 11l3-3 3 3"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2.5l7.5 3v6c0 4.6-3.2 8.6-7.5 10-4.3-1.4-7.5-5.4-7.5-10v-6z"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  // Solid shapes (no outlines): stays crisp at small sizes on every screen.
  qr: '<svg viewBox="0 0 24 24" class="ic-solid" style="stroke:none"><path fill="currentColor" fill-rule="evenodd" d="M4 5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zm2 1v3h3V6zm7-1a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1zm2 1v3h3V6zM4 14a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zm2 1v3h3v-3z"/><path fill="currentColor" d="M13 13h3v3h-3zM17 13h3v2h-3zM16 16h2v2h-2zM13 18h3v2h-3zM18 18h2v2h-2z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M4 4l16 16M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.3 7.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  paste: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="17" rx="2.5"/><path d="M9 4h6v3H9z"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-8 8M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
};
// The website's lockup: the blue outlined mark and "Ecrin" in Unbounded (the curved E).
// The Ecrin gem: a faceted kite cut lit from the top left, sitting in its case (the rounded square). "Écrin" is the
// case that holds a jewel: the gem is what the Safe protects. One drawing for every size; facets read from 24 px up.
const GEM_FILL = ["#c9d5ff", "#3b55c9", "#6f8dff", "#1d2c86", "#3f62f0", "#14206a", "#8ea6ff", "#2a3fa8", "#e8eeff"];
function gemPolys(cx, cy, r, k = 0.46) {
  const O = [[cx, cy - r * 1.18], [cx + r, cy], [cx, cy + r * 1.18], [cx - r, cy]], T = O.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]), P = (a) => a.map((q) => q.map((v) => +v.toFixed(2)).join(",")).join(" ");
  let f = 0, out = "";
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; out += `<polygon points="${P([O[i], O[n], T[i]])}" fill="${GEM_FILL[f++]}"/><polygon points="${P([O[n], T[n], T[i]])}" fill="${GEM_FILL[f++]}"/>`; }
  return `<g class="gem-f" stroke="rgba(214,226,255,.35)" stroke-width="${(r / 40).toFixed(2)}" stroke-linejoin="round">${out}<polygon class="gem-t" points="${P(T)}" fill="${GEM_FILL[8]}"/></g>`;
}
const GEM = (cls = "") => `<svg viewBox="-100 -100 200 200" class="gem ${cls}" aria-hidden="true"><defs><radialGradient id="gemg"><stop offset="0" stop-color="#4b74ff" stop-opacity=".55"/><stop offset="1" stop-color="#4b74ff" stop-opacity="0"/></radialGradient></defs><circle class="gem-halo" r="96" fill="url(#gemg)"/>${gemPolys(0, 0, 58)}<polygon class="gem-glint" points="-40,-80 -16,-80 -56,80 -80,80" fill="#fff" opacity="0"/></svg>`;
// The Ecrin logo: the white line diamond (the case, with the gem inside) on an Ecrin-blue tile, the same as the app icon.
const MARK = `<svg viewBox="0 0 32 32" class="wm-mark" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="7.5" fill="#2F5BFF"/><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="#fff"/></svg>`;
// On loading screens the logo is the diamond alone (the outline and the gem, no blue tile), in the screen's ink colour.
const BOOT_MARK = `<span class="wm lg"><svg viewBox="0 0 32 32" class="wm-mark boot-line" aria-hidden="true"><polygon points="16,3.02 27,16 16,28.98 5,16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><polygon points="16,10.57 20.6,16 16,21.43 11.4,16" fill="currentColor"/></svg><b>Ecrin</b></span>`;
const WORDMARK = (cls = "") => `<span class="wm ${cls}">${MARK}<b>Ecrin</b></span>`;
const LOGO = `<svg viewBox="0 0 32 32" class="logo" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="7.5" fill="#2F5BFF"/><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="#fff"/></svg>`;
const SOLP = "M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1zM64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1zM333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1z";
let gid = 0;
// A network's logo: mainnet keys are the test key plus "m" (solm, basem…) and share its logo.
const logoKey = (k) => (LOGOS[k] ? k : NETS[k]?.real && LOGOS[k.slice(0, -1)] ? k.slice(0, -1) : k);
// The coin's own mark, exactly as in its official logo, without the logo's background: the background colour becomes
// a soft glow behind it (dark backgrounds use the brand's accent instead, so the glow stays visible).
const MARK_TINT = { sol: "#9945FF", xrp: "#C9D4FF", hype: "#50D2C1", rh: "#CCFF00", arb: "#28A0F0" };
const coinMark = (k) => { const L = logoKey(k), src = LOGOS[L] || LOGOS.eth;
  const bg = src.match(/<circle cx="(?:16|32)" cy="(?:16|32)" r="(?:16|32)" fill="(#[0-9A-Fa-f]{3,6})"\/>|<path fill="(#[0-9A-Fa-f]{3,6})" d="M24 0H0v24h24z"\/>/);
  const svg = bg ? src.replace(bg[0], "") : src;
  return { svg, bg: (bg && (bg[1] || bg[2])) || "#5B84FF", tint: MARK_TINT[L] || (bg && (bg[1] || bg[2])) || "#5B84FF" }; };
const coin = (k, cls = "") => { if (typeof k === "string" && k.startsWith("x:")) return tokCoinFace(k, cls); const L = logoKey(k); return `<span class="coin logo c-${L} ${cls}" aria-hidden="true">${LOGOS[L] || LOGOS.eth}</span>`; };
const netCoin = (n = S.net) => coin(n);
/** The small network logo on a coin's own: only where it says something. SOL on Solana, or ARB on Arbitrum, carries none. */
const NET_OWN = { arbm: "0x912ce59144191c1204e64559fe8253a0e49e6548", opm: "0x4200000000000000000000000000000000000042" };
const netMini = (c, k, ad = "") => (logoKey(c) === logoKey(k) || (ad && NET_OWN[k] === String(ad).toLowerCase()) ? "" : `<span class="cmini">${coin(k)}</span>`);
// Any token in the Safe: asset "tok:<address>" (lowercase); its coin key "x:<network>:<address>" draws its logo or letter.
const isTokA = (a) => typeof a === "string" && a.startsWith("tok:");
const tokAddrOf = (a) => String(a).slice(4).toLowerCase();
const tokKey = (k, a) => `x:${k}:${tokAddrOf(a)}`;
/** A token's symbol, decimals and logo on a network: from the wallet's tokens, the Safe, or the coin list. */
function tokMeta(k, ad) {
  ad = String(ad).toLowerCase();
  const x = (S.extra || []).find((t) => t.k === k && String(t.mint).toLowerCase() === ad);
  const row = (S.all || []).find((r) => r.k === k), sv = (k === S.net && S.vault !== undefined ? S.vault : row?.v || row?.sv)?.toks?.[ad];
  if (!S.tokLogoIx && S.coinIx) { S.tokLogoIx = new Map(); for (const c of S.coinIx) for (const [n, v] of Object.entries(c.on || {})) S.tokLogoIx.set(`${n}:${String(v[0]).toLowerCase()}`, c); }
  const c = S.tokLogoIx?.get(`${k}:${ad}`);
  // names and symbols come from the token itself (anyone can write them): letters, digits and a few signs only
  // once seen, a token's symbol and decimals are kept: it can leave the Wallet and the Safe (a release, a cancel)
  const seen = ((S.tokSeen ||= {})[`${k}:${ad}`] ||= {}), sym0 = x?.symbol || sv?.sym || c?.s || seen.sym, dec0 = x?.dec ?? sv?.dec ?? c?.on?.[k]?.[1] ?? seen.dec;
  if (x || sv || c) { if (sym0) seen.sym = sym0; if (dec0 != null) seen.dec = Number(dec0); }
  const sym = String(sym0 || "").replace(/[^\p{L}\p{N}._-]/gu, "").slice(0, 12) || "?";
  const name = String(c?.n || x?.name || sym).replace(/[<>&"'`]/g, "").slice(0, 40).trim() || sym;
  return { sym, dec: Number(dec0 ?? 18), name, logo: safeImg(c?.l || S.tokLogos?.[`${k}:${ad}`] || S.nftMeta?.[x?.mint]?.img || ""), x, sv };
}
/** Tokens whose logo the app already carries, by their real contract (never by name). */
const OWN_LOGO = {
  "arbm:0x912ce59144191c1204e64559fe8253a0e49e6548": "arb", "ethm:0xb50721bcf8d664c30412cfbc6cf7a15145234ad1": "arb", "bnbm:0x0acdb582c1d5512ea31fd64b9c07882cb31e494d": "arb",
  "opm:0x4200000000000000000000000000000000000042": "op", "arbm:0xac800fd6159c2a2cb8fc31ef74621eb430287a5a": "op", "ethm:0x455e53cbb86018ac2b8092fdcd39d8444affc3f6": "pol",
  "ethm:0xdac17f958d2ee523a2206206994597c13d831ec7": "usdt", "basem:0xfde4c96c8593536e31f229ea8f37b2ada2699bb2": "usdt", "arbm:0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9": "usdt", "opm:0x94b008aa00579c1307b0ef2c499ad98a8ce58e58": "usdt",
  "polm:0xc2132d05d31c914a87c6611c10748aeb04b58e8f": "usdt", "bnbm:0x55d398326f99059ff775485246999027b3197955": "usdt", "avaxm:0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7": "usdt", "solm:es9vmfrzacermjfrf4h2fyd4kconky11mcce8benwnyb": "usdt",
};
const LOGO_API = "https://ecrinprotocol.app/api/token-logo", LOGO_BAD = new Set(), LOGO_OK = new Set(); // pictures that didn't load this time (never tried on every redraw)
const logoKeyOf = (k, ad) => `${k}:${String(ad).toLowerCase()}`;
/** A token's face: the logo the app carries, then the one kept on this device (both there at once), then the web, over
 *  a calm shimmer while it arrives. Its first letter only when it turns out to have no logo anywhere. */
function tokPic(k, ad, sym, img = "", cls = "", web = false) {
  const key = logoKeyOf(k, ad), own = OWN_LOGO[key]; if (own) return coin(own, cls);
  const kept = S.tokPics?.[key]?.d, api = NETS[k]?.real && BR_TOKNETS.includes(k) ? `${LOGO_API}?net=${k}&addr=${encodeURIComponent(ad)}` : "";
  const ch = esc((String(sym || "").replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "?").toUpperCase());
  const src = S.tokPics?.[key]?.d === "" && !safeImg(img) ? [] : kept ? [kept] : (web === "list" ? [safeImg(img)] : web ? [safeImg(img), api] : [api, safeImg(img)]).filter((u) => u && !LOGO_BAD.has(u));
  const now = kept || LOGO_OK.has(src[0]); // (seen already: no shimmer on a redraw)
  return src.length ? `<span class="coin img${now ? "" : " ld"} ${cls}" aria-hidden="true"><img src="${esc(src[0])}" alt="" data-l="${ch}"${src[1] ? ` data-u2="${esc(src[1])}"` : ""} decoding="${now ? "sync" : "async"}" referrerpolicy="no-referrer"/></span>`
    : `<span class="coin letter ${cls}" style="--h:${[...String(ad)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)}" aria-hidden="true">${ch}</span>`;
}
function tokCoinFace(k, cls = "") { const [, n, ad] = k.split(":"), m = tokMeta(n, ad); return tokPic(n, m.x?.mint || ad, m.sym, m.logo, cls); }
const assetCoin = (a) => (a === "usdc" ? coin("usdc") : isTokA(a) ? coin(tokKey(S.net, a)) : netCoin());
/** The coin itself (USDC, or ETH on every Ethereum network), with the network as a small badge when they differ. */
const coinOn = (a, n = S.net) => { const m = a === "usdc" ? "usdc" : isTokA(a) ? tokKey(n, a) : NETS[n].unit === "ETH" ? "eth" : n; const b = netMini(m, n, isTokA(a) ? tokAddrOf(a) : ""); return b ? `<span class="cstack">${coin(m)}${b}</span>` : coin(m); };
function avatar(addr) {
  let h = 0; for (const c of String(addr)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = h % 360, b = (a + 70 + (h >> 9) % 80) % 360;
  return `<span class="ava" style="background:conic-gradient(from ${h % 360}deg, hsl(${a} 85% 62%), hsl(${b} 90% 56%), hsl(${a} 85% 62%))"></span>`;
}

// ------------------------------------------------------------------ amounts

const A = (a) => (a === "usdc" ? { id: "usdc", unit: "USDC", base: USDC_BASE, dec: 2 } : isTokA(a) ? (() => { const m = tokMeta(S.net, tokAddrOf(a)); return { id: a, unit: m.sym, base: 10 ** m.dec, dec: Math.min(m.dec, 6), d: m.dec, tok: true }; })() : { id: "native", unit: NETS[S.net].unit, base: BASE, dec: NETS[S.net].unit === "SOL" ? 4 : 5 });
// Amounts read the way your language writes numbers (1,531 in French, 1.531 in English).
const numLoc = () => (S.lang === "fr" ? "fr-CA" : "en-US");
// Percentages the way the language writes them: 9.90% / 9,90 % (French puts a thin space before the sign).
const pctTxt = (n, d = 2) => `${Number(n).toLocaleString(numLoc(), { minimumFractionDigits: d, maximumFractionDigits: d })}${S.lang === "fr" ? "\u202f%" : "%"}`;
const amt = (units, a) => { const x = A(a), v = units / x.base; return v.toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { minimumFractionDigits: x.dec === 2 ? 2 : 0, maximumFractionDigits: x.dec }); };
/** A token's price in US dollars on this network, or null. */
const tokUsd = (a, k = S.net) => { const p = S.tokPx?.[brTokId(k, tokAddrOf(a))] ?? S.tokPx?.[brTokId(k, ethers.getAddress(tokAddrOf(a)))]; return p != null && isFinite(p) ? Number(p) : null; };
const usdOf = (units, a) => (a === "usdc" ? units / USDC_BASE : isTokA(a) ? (tokUsd(a) != null ? (units / A(a).base) * tokUsd(a) : null) : S.prices[NETS[S.net].cg]?.usd != null ? (units / BASE) * S.prices[NETS[S.net].cg].usd : null);
// Amounts are kept in US dollars and shown in the currency you pick (Settings → Currency), at today's rate.
const CURS = [["USD", "US dollar"], ["EUR", "Euro"], ["CAD", "Canadian dollar"], ["GBP", "British pound"], ["CHF", "Swiss franc"], ["AUD", "Australian dollar"], ["JPY", "Japanese yen"]];
const curRate = () => (S.cur && S.cur !== "USD" && S.fx?.[S.cur] ? S.fx[S.cur] : 1);
const curCode = () => (curRate() === 1 && S.cur !== "USD" ? "USD" : S.cur || "USD");
/** Tiny prices read like major wallets: $0.0₆12 means 0.000000 then 12 (six zeros after the point). */
const SUBD = "₀₁₂₃₄₅₆₇₈₉";
const money = (n, opt = {}) => { const v = n * curRate(), a = Math.abs(v);
  if (a > 0 && a < 0.01 && !Object.keys(opt).length) { const z = Math.ceil(-Math.log10(a) - 1e-9) - 1, sig = String(Math.round(a * 10 ** (z + 4))).slice(0, 4).replace(/0+$/, "") || "0";
    const sym = money0(0).replace(/[\d.,\s]/g, ""), body = z >= 4 ? `0.0${String(z).split("").map((d) => SUBD[d]).join("")}${sig}` : `0.${"0".repeat(z)}${sig}`;
    return (v < 0 ? "−" : "") + (S.lang === "fr" ? `${body.replace(".", ",")} ${sym}` : `${sym}${body}`); }
  return money0(n, opt); };
const money0 = (n, opt = {}) => (n * curRate()).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { style: "currency", currency: curCode(), currencyDisplay: "narrowSymbol", ...opt }); // "$" / "€", never "CA$" or "US$"
async function loadFx() {
  if (S.mock) { S.fx = { EUR: 0.92, CAD: 1.37, GBP: 0.79, CHF: 0.88, AUD: 1.52, JPY: 152 }; return; }
  const { fx } = await local.get("fx"); if (fx?.r) S.fx = fx.r; // last known rates at once, even if old
  if (fx && Date.now() - fx.at < 12 * 3600_000 && CURS.slice(1).every(([c]) => fx.r?.[c] > 0)) return;
  // Three free sources, one after the other: CoinGecko is often busy (it also serves prices and charts).
  const want = CURS.slice(1).map(([c]) => c), pick = (get) => Object.fromEntries(want.map((c) => [c, Number(get(c))]).filter(([, v]) => v > 0));
  const srcs = [
    async () => { const t = (await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd,${want.join(",").toLowerCase()}`))?.tether; return t?.usd ? pick((c) => t[c.toLowerCase()] / t.usd) : {}; },
    async () => { const r = (await getJSON("https://api.coinbase.com/v2/exchange-rates?currency=USD"))?.data?.rates || {}; return pick((c) => r[c]); },
    async () => { const r = (await getJSON("https://open.er-api.com/v6/latest/USD"))?.rates || {}; return pick((c) => r[c]); },
  ];
  for (const src of srcs) {
    try { const r = await src(); if (Object.keys(r).length >= want.length - 1) { S.fx = r; await local.set({ fx: { at: Date.now(), r } }); if (S.screen === "home") render(); return; } } catch (_) {}
  }
  if (S.cur && S.cur !== "USD" && !S.fx?.[S.cur]) setTimeout(loadFx, 60_000); // nothing yet: try again in a minute
}
// Decimals dimmed; dollar cents also carry "cents" so the Numbers setting can hide them without touching coin amounts.
const fig = (str) => {
  // Splits "−$3,948.00" / "3 948,00 $ US" into sign, currency mark, whole part and decimals, so each can be styled.
  // Decimals: the last "." (en), or a "," when it can't be a thousands comma ("1,234" in English stays whole).
  const s = String(str), m = s.match(/^([^\d]*?)(\d(?:[\d\s\u00a0\u202f.,]*\d)?)([^\d]*)$/);
  if (!m) return esc(s);
  const [, pre, num, suf] = m, sg = (pre.match(/^[−-]\s?/) || [""])[0], sym = pre.slice(sg.length), money = !!(sym.trim() || suf.trim());
  const di = num.includes(".") ? num.lastIndexOf(".") : num.includes(",") && (/[\s\u00a0\u202f]/.test(num) || !/,\d{3}$/.test(num)) ? num.lastIndexOf(",") : -1;
  const whole = di < 0 ? num : num.slice(0, di), dec = di < 0 ? "" : num.slice(di);
  return `${esc(sg)}${sym ? `<span class="cur">${esc(sym)}</span>` : ""}${esc(whole)}${dec ? `<span class="dec${money ? " cents" : ""}">${esc(dec)}</span>` : ""}${suf ? `<span class="cur suf">${esc(suf)}</span>` : ""}`;
};
/** A countdown people read at a glance: "6 d 23 h" while it's days away, then 05:42:10 on the last day. */
// 23:40:17 with the seconds quieter (the minutes are what matter; the seconds show it's alive)
const dimSec = (t) => /^\d\d:\d\d:\d\d$/.test(t) ? `${t.slice(0, 5)}<s>${t.slice(5)}</s>` : esc(t);
// Calm countdown for the Safe's rows: "2 d 4 h", "23 h 40 m", "12 m" (no ticking seconds).
const hmTxt = (sec) => { sec = Math.max(0, Math.floor(sec)); const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.max(1, Math.ceil((sec % 3600) / 60) % 60 || (sec % 3600 ? 60 : 0)), fr = S.lang === "fr";
  if (d) return h ? `${d} ${fr ? "j" : "d"} ${h} h` : `${d} ${fr ? "j" : "d"}`; if (h) return `${h} h ${Math.floor((sec % 3600) / 60)} ${fr ? "min" : "m"}`; return `${Math.max(1, Math.ceil(sec / 60))} ${fr ? "min" : "m"}`; };
const clockTxt = (sec) => { sec = Math.max(0, Math.floor(sec)); const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
  return d ? `${d}${S.lang === "fr" ? "j" : "d"} ${h}h` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`; };
// One coin in your chosen currency (USD, EUR, …), or null when there's no price yet.
const fxRate = (a) => { if (a === "usdc") return curRate(); if (isTokA(a)) { const t = tokUsd(a); return t != null ? t * curRate() : null; } const px = S.prices[NETS[S.net].cg]?.usd; return px != null ? px * curRate() : null; };
// Currency typing is offered when there's a price, and for USDC only when your currency isn't the dollar.
const fiatOk = (a) => fxRate(a) != null && !(a === "usdc" && curCode() === "USD");
const inFiat = (P, a) => !!P.fiat && fiatOk(a);
const trimNum = (n, d) => { const t = (Math.floor(n * 10 ** d) / 10 ** d).toFixed(d).replace(/\.?0+$/, ""); return t === "0" ? "" : t; };
// What you typed in currency → the coin amount, rounded down so it never asks for more than you typed.
const fiatToCoin = (P, a) => { const f = Number(P.famt || 0), r = fxRate(a); P.amount = f > 0 && r ? trimNum(f / r, Math.min(A(a).dec + 3, a === "usdc" ? 6 : isTokA(a) ? A(a).dec : 9)) : ""; };
const coinToFiat = (P, a) => { const r = fxRate(a), n = Number(P.amount || 0); P.famt = n > 0 && r ? trimNum(n * r, 2) : ""; };
const amtShown = (P, a) => (inFiat(P, a) ? P.famt || "" : P.amount || "");
const amtUnit = (P, a) => (inFiat(P, a) ? curCode() : A(a).unit);
// The little switch under the amount: shows what you'd switch to.
const fiatSw = (P, a) => (fiatOk(a) ? `<button class="fx-sw" data-act="fx-sw" aria-label="${inFiat(P, a) ? `Type in ${A(a).unit}` : `Type in ${curCode()}`}"><svg viewBox="0 0 24 24"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg>${inFiat(P, a) ? A(a).unit : curCode()}</button>` : "");
// Under the amount: its value in the other unit.
const amtOther = (P, a, units) => (inFiat(P, a) ? `≈ ${amt(units, a)} ${A(a).unit}` : usdOf(units, a) != null ? money(usdOf(units, a)) : "");
/** A typed or pasted number, as a plain decimal string ("1,234.56", "1 234,56" and "0,5" all read right). Typing passes
    here at every key, so a comma alone is a decimal comma; only a paste can hold a full "1,234" (thousands, in English). */
const numIn = (t, fr = S.lang === "fr") => {
  let v = String(t ?? "").replace(/[^\d.,]/g, ""); if (/[.,].*[.,]$/.test(v)) v = v.replace(/[.,]+$/, ""); // a second separator just typed: ignored
  const c = v.lastIndexOf(","), p = v.lastIndexOf(".");
  if (c >= 0 && p >= 0) v = c > p ? v.replace(/\./g, "").replace(/,(?=.*,)/g, "").replace(",", ".") : v.replace(/,/g, "");
  else if (c >= 0) v = v.indexOf(",") !== c || (!fr && /^[1-9]\d{0,2},\d{3}$/.test(v)) ? v.replace(/,/g, "") : v.replace(",", ".");
  const a = v.split("."); return a.length > 2 ? (/^\d{1,3}(\.\d{3}){2,}$/.test(v) ? a.join("") : a[0] + "." + a.slice(1).join("")) : v;
};
/** The same string as shown: French writes a comma. */
const numShow = (v) => (S.lang === "fr" ? String(v ?? "").replace(".", ",") : String(v ?? ""));
const parseAmt = (s, a) => { const v = Number(String(s).replace(/,/g, "")); return Number.isFinite(v) && v > 0 ? Math.round(v * A(a).base) : 0; };
// Tokens move in exact base units (BigInt). An 18-decimal token passes 2^53 base units at about 0.009 tokens, so plain
// numbers are only for display and prices; what is sent, Max and the "not enough" checks use these.
const assetDec = (a) => (a === "usdc" ? 6 : A(a).d ?? 6);
const rawStr = (r, dec, frac = dec) => { const s = BigInt(r).toString().padStart(dec + 1, "0"), w = s.slice(0, s.length - dec), f = s.slice(s.length - dec).slice(0, frac).replace(/0+$/, ""); return f ? `${w}.${f}` : w; };
const rawOf = (side, k) => { const r = side?.raw?.[k]; return r != null ? BigInt(r) : BigInt(Math.round(Number(side?.[k] || 0))); };
const tokWalletRaw = (a = "usdc") => (isTokA(a) ? BigInt(tokMeta(S.net, tokAddrOf(a)).x?.raw || 0) : BigInt(S.bal?.usdcRaw ?? Math.round(Number(S.bal?.usdc || 0))));
/** This network's Safe side for an asset: the coin, USDC, or another token. */
const safeSide = (a, v = S.vault) => (a === "native" ? v?.main : a === "usdc" ? v?.usdc : isTokA(a) ? v?.toks?.[tokAddrOf(a)] : null);
/** What an asset is called: the network's coin, USDC, or the token's symbol. */
const unitOfA = (a, k = S.net) => (a === "usdc" ? "USDC" : isTokA(a) ? tokMeta(k, tokAddrOf(a)).sym : NETS[k].unit);
/** Is this address this account's own, on the network in use? */
const isOwnAddress = (d) => { const m = [ENG?.address, ACCT?.sol?.publicKey?.toBase58?.(), ACCT?.evm?.address].filter(Boolean).map(String); return m.includes(String(d)) || (/^0x/i.test(String(d)) && m.some((x) => x.toLowerCase() === String(d).toLowerCase())); };
/** Everything waiting to leave one network's Safe (its coin, USDC, other tokens), each tagged with its asset. */
const pendIn = (v, r) => [...(v?.main?.withdrawals || []).map((x) => ({ ...x, a: "native", r })), ...(v?.usdc?.withdrawals || []).map((x) => ({ ...x, a: "usdc", r })),
  ...Object.entries(v?.toks || {}).flatMap(([ad, t]) => (t.withdrawals || []).map((x) => ({ ...x, a: `tok:${ad}`, r })))];
/** An amount on a given network as shown: tokens use their own decimals there. */
const amtOn = (units, a, k = S.net) => { if (!isTokA(a)) return amt(units, a); const m = tokMeta(k, tokAddrOf(a)); return (Number(units) / 10 ** m.dec).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumFractionDigits: Math.min(m.dec, 6) }); };
/** The exact amount typed (or picked with Max) for a token, in base units. */
const sendRaw = (P, a) => (P.exact && P.exact.s === P.amount ? P.exact.raw : toRaw(String(P.amount || "").replace(/,/g, ""), assetDec(a)));
/** Most that can move for a token: the Wallet's balance (protect, send) or what can leave the Safe (withdraw). */
const tokMaxRaw = (P) => (P.p === "withdraw" ? rawOf(safeSide(P.asset), "available") : tokWalletRaw(P.asset));
/** What the engine gets: exact BigInt on Ethereum-style networks, a plain number elsewhere (USDC there is 6 decimals). */
const engAmt = (P, a, units) => (a === "native" ? units : NETS[S.net]?.fam === "evm" && !globalThis.ECRIN_DEMO ? sendRaw(P, a) : Number(sendRaw(P, a)));
const mask = (s) => (S.hide ? "••••" : s);

// ------------------------------------------------------------------ state

let ENG = null, ACCT = null, PHRASE = null;
const DEF_ACCTS = [{ id: "hd0", kind: "hd", i: 0, name: "Account 1", c: 0 }];
/** The networks the current account can use: all of them, or one family for an imported private key. */
// Sui: the account address, and its private key in Sui's export format (suiprivkey…, which Slush and the Sui CLI import).
const suiOf = (A) => (A?.sui ? suiAddress(ed25519.getPublicKey(A.sui)) : null);
const suiKeyHex = (k) => bech32.encode("suiprivkey", bech32.toWords(Uint8Array.of(0, ...k)));
// Networks, like any major wallet: Mainnet (real money) or Testnet, chosen in Settings → Networks. Testnet stays the
// default until mainnet launches; DEFAULT_MODE flips it.
// The iPhone App Store build (native/build-www.mjs with ECRIN_STORE=1) is mainnet only, with no test features and no
// exchange features (Swap, Bridge, Buy) until their licensing is settled. TestFlight builds keep everything.
const STORE = !!globalThis.ECRIN_STORE;
const DEFAULT_MODE = STORE ? "main" : "test";
const isMain = () => S.mode === "main";
/** A network's name, with its test network added when two shown networks share a name (Ethereum Sepolia, Ethereum Hoodi). */
const nname = (N) => (netKeys().some((k) => k !== N.key && NETS[k].name === N.name) ? `${N.name} ${N.net}` : N.name);
const netKeys = () => modeNets(S.mode || DEFAULT_MODE).filter((k) => !ACCT?.only || NETS[k].fam === ACCT.only);
/** "Account 2" in the wallet's language; a name you chose stays as you wrote it. */
/** The phone's own yes/no box, in the wallet's language. */
const yesNo = (t) => confirm(trText(t, S.lang));
/** Numbers inside a ready-made text ("0.00042 ETH") the way French writes them. */
const frNum = (t) => (S.lang === "fr" ? String(t || "").replace(/(\d)\.(\d)/g, "$1,$2") : String(t || ""));
const acNm = (n) => (S.lang === "fr" ? String(n || "").replace(/^Account (\d+)$/, "Compte $1") : String(n || ""));
const curAcct = () => (S.accts || DEF_ACCTS).find((a) => a.id === S.sel) || (S.accts || DEF_ACCTS)[0];
async function useAccount(phrase) {
  PHRASE = normalize(phrase);
  const st = await local.get(["accts", "acctSel", "keysBox"]);
  S.accts = st.accts?.length ? st.accts : DEF_ACCTS; S.sel = st.acctSel || S.accts[0].id;
  let imported = {}; try { imported = await openKeys(st.keysBox, PHRASE); } catch (_) {}
  try { ACCT = keysFor(curAcct(), PHRASE, imported, { web3, ethers }); }
  catch (_) { S.sel = S.accts[0].id; ACCT = keysFor(S.accts[0], PHRASE, imported, { web3, ethers }); }
  ENG = null;
  if (!netKeys().includes(S.net)) S.net = netKeys()[0];
  // Public addresses only, so websites you connected can see your address while the wallet is locked.
  await local.set({ pub: { sol: ACCT.sol?.publicKey.toBase58() || null, evm: ACCT.evm?.address || null } });
}
async function switchAccount(id) {
  S.sel = id; await local.set({ acctSel: id });
  await useAccount(PHRASE);
  Object.assign(S, { bal: null, vault: undefined, all: null, extra: null, extraSnap: false, extraPart: false, delegs: [], series: {}, drawChart: true }); // (one account's tokens never count in another's total)
  closePanel(); await home();
}
async function eng() {
  if (!ENG || ENG.N.key !== S.net) {
    const { dev } = await local.get("dev");
    ENG = engine({ web3, ethers, acct: ACCT, net: S.net, dev: dev || {} });
  }
  return ENG;
}

async function boot() {
  const pr = await local.get(["book", "hideSmall", "order", "recvNotify", "sentNotify", "guard", "alertsOn", "showNfts", "goal", "cur", "palerts", "sounds", "haptics", "obHide", "earlySafe", "noCrash", "ramp", "openIn"]); S.noCrash = !!pr.noCrash; S.openIn = pr.openIn; S.ramp = Array.isArray(pr.ramp) ? pr.ramp : []; S.haptics = pr.haptics !== false; S.obHide = !!pr.obHide; S.earlySafe = STORE || !!pr.earlySafe; S.palerts = pr.palerts || {}; S.sounds = !!pr.sounds; S.showNfts = !!pr.showNfts; S.goal = pr.goal || null; S.cur = pr.cur || "USD"; Object.assign(S, { book: pr.book || {}, hideSmall: !!pr.hideSmall, order: pr.order || "value", recvNotify: pr.recvNotify, guard: { auto: 0, daily: 0, cool: 0, coolOver: 500, late: 1, bet: 0, ...(pr.guard || {}) }, alertsOn: !!pr.alertsOn });
  const st = await local.get(["box", "net", "theme", "autolock", "hide", "nums", "range", "dev", "prices", "bio", "lang", "netMode", "rescues", "upgrades", "pendingTx", "card"]);
  S.devEvm = st.dev?.evm || null; S.rescues = Array.isArray(st.rescues) ? st.rescues : [];
  S.upgrades = Array.isArray(st.upgrades) ? st.upgrades : [];
  S.pendingTx = Array.isArray(st.pendingTx) ? st.pendingTx : [];
  setPendingHook((r) => { S.pendingTx = [...(S.pendingTx || []).filter((x) => x.hash !== r.hash), r].slice(-20); local.set({ pendingTx: S.pendingTx }); });
  S.mode = STORE ? "main" : st.netMode === "main" || st.netMode === "test" ? st.netMode : DEFAULT_MODE;
  // Which mainnet networks have a private server at Ecrin: the last known list now, a fresh one in the background (hourly).
  local.get("privRpc").then(({ privRpc }) => { setPrivate(privRpc?.list); if (privRpc && Date.now() - privRpc.at < 3600_000) return;
    fetch(PROXY + "status").then((r) => r.json()).then((d) => { setPrivate(d.private); local.set({ privRpc: { at: Date.now(), list: d.private || [] } }); }).catch(() => {}); }).catch(() => {});
  S.lang = st.lang || "en"; /* English unless French is chosen in Settings */ document.documentElement.lang = S.lang;
  S.bio = globalThis.ECRIN_WEB && st.bio ? st.bio : null;
  if (st.prices?.p && Date.now() - st.prices.at < 86400_000) S.prices = st.prices.p;
  if (st.nums) S.nums = { ...S.nums, ...st.nums };
  if (["1", "7", "30", "365"].includes(st.range)) S.range = st.range;
  S.mock = !!st.dev?.mockPrices;
  applyNums();
  // a new wallet on Testnet starts on Ethereum Sepolia (Safe v2 and the rescue relay run there), not the first network listed
  S.net = NETS[st.net] && netKeys().includes(st.net) ? st.net : !isMain() && netKeys().includes("eth") ? "eth" : netKeys()[0];
  S.theme = ["auto", "ecrin", "dark", "light"].includes(st.theme) ? st.theme : "ecrin"; // Ecrin is the default look
  S.autolock = st.autolock ?? 15;
  S.card = cardId(st.card); setTimeout(() => warmCard(S.card), 600);
  try { chrome.runtime.connect?.({ name: "popup" }); } catch (_) {}
  if (!AP.id && !globalThis.ECRIN_DEMO) { try { if (await chrome.runtime.sendMessage({ type: "approval-waiting" })) return window.close(); } catch (_) {} }
  S.hide = !!st.hide;
  applyTheme();
  // Crash reports (private: see crash.js), loaded after the wallet has drawn; never in the demo.
  startOrbits(); watchMoving(); // the lights around the diamonds, drawn so they never break up; glass paused while pages slide
  if (!globalThis.ECRIN_DEMO) setTimeout(() => startCrashReports({ version: VERSION, platform: globalThis.Capacitor?.isNativePlatform?.() ? globalThis.Capacitor.getPlatform() : IS_EXT ? "extension" : "web", mode: () => S.mode, screen: () => S.panel?.p || "", allowed: () => !S.noCrash }), 2500);
  if (!st.box) { if (AP.id) { S.req = { gone: true, nowallet: true }; return go("approve"); } if (!(await local.get("toured")).toured && !globalThis.ECRIN_DEMO) S.tour = 0; return go("welcome"); }
  const ses = await session.get(["phrase", "until"]);
  if (ses.phrase && ses.until > Date.now()) { await useAccount(ses.phrase); await touch(); return AP.id ? startApproval() : home(); }
  await session.clear();
  if (S.bio) { S.bioBusy = "scan"; go("unlock"); return actions["bio-unlock"](); }
  go("unlock");
}

/** Keeps the wallet unlocked while it's being used; the background locks it after the chosen idle time. */
async function touch() {
  // "Always" (0): stays unlocked while open, locks the moment the window closes (the background sees it go).
  const until = Date.now() + (S.autolock === 0 ? 12 * 3600_000 : S.autolock * 60_000);
  await session.set({ until });
  chrome.runtime.sendMessage({ type: "autolock", until }).catch(() => {});
}

function readyView() {
  return `<div class="fp-ready"><div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
    <span class="fp-dck">${dcheck()}</span>
    <h1>You're all set</h1><p>${sideOk() ? "Your wallet is ready. Pin Ecrin to your toolbar: it opens beside the page you're on." : "Your wallet is ready. Pin Ecrin to your toolbar, then open it as a popup from any page."}</p>
    <ol class="fp-pin"><li><span class="fp-k"><svg viewBox="0 0 24 24"><path d="M10 4h4v4h3a2 2 0 0 1 2 2v3h-2.5a2 2 0 1 0 0 4H19v3a2 2 0 0 1-2 2h-3v-2.5a2 2 0 1 0-4 0V21H7a2 2 0 0 1-2-2v-3h2.5a2 2 0 1 0 0-4H5V10a2 2 0 0 1 2-2h3z"/></svg></span><span>Click the puzzle piece at the top right of Chrome</span></li>
      <li><span class="fp-k"><svg viewBox="0 0 24 24"><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3zM12 14v6"/></svg></span><span>Pin <b>Ecrin Wallet</b></span></li></ol>
    <button class="btn primary xl" data-act="ready-go">Open my wallet</button>
    ${sideOk() ? `<button class="btn ghost xl" data-act="open-side">Open the side panel</button>` : `<button class="btn ghost xl" data-act="open-popup">Open as popup</button>`}</div>`;
}
async function home() {
  if (FULL && S.setupFlow) { S.setupFlow = false; S.screen = "ready"; render(); return; }
  checkUpdate(); loadBackup(); applyPendingLimit(); loadFx(); local.get(["safeToks", "safeScan"]).then((o) => { S.safeToks = o.safeToks || {}; S.safeScan = o.safeScan || {}; syncSafeToks(); }).catch(() => {});
  globalThis.__pm?.("home0"); S.screen = "home"; tokWait(); await restoreSnap(); heldSoon(); globalThis.__pm?.("home:snap"); await eng(); globalThis.__pm?.("home:eng"); S.histAt = 0; S.hist = []; render(); loadActivity();
  loadAll();
  refresh();
  rampWatch();
  loadPrices();
  // Phone app shortcuts (long-press the icon): Send, Receive, Freeze.
  const go = !S.wentTo && new URLSearchParams(location.search).get("go"); S.wentTo = true;
  if (go && ["send", "receive", "safety", "vault"].includes(go)) setTimeout(() => (go === "send" ? actions.panel({ dataset: { p: go } }) : openPanel(go)), 400);
  // a Safe alert's link (a notification's Cancel button, or the link in an email): opened once the wallet is unlocked
  if (globalThis.__ecrinLink) { S.pendingLink = globalThis.__ecrinLink; globalThis.__ecrinLink = null; }
  if (!S.linkRead) { S.linkRead = true; const ql = new URLSearchParams(location.search); if (ql.get("act")) S.pendingLink = location.href; }
  if (S.pendingLink) setTimeout(runLink, 500);
  if (globalThis.ECRIN_WEB) pushCheck();
  if (S.offerBio) { S.offerBio = false; if (globalThis.ECRIN_WEB && bioPossible() && !S.bio) setTimeout(offerBio, 1400); }
}
/** iPhone: the Lock Screen / Dynamic Island Live Activity follows the Safe's earliest waiting withdrawal, and ends
 *  when none is left. Only what the banner shows is sent: amount, network, short recipient, times. Never balances. */
let liveKey = "";
function liveSync() {
  const LP = globalThis.Capacitor?.Plugins?.EcrinLive; if (!LP || globalThis.Capacitor?.getPlatform?.() !== "ios" || globalThis.ECRIN_DEMO) return;
  const mine = [ACCT?.sol?.publicKey?.toBase58?.(), ACCT?.evm?.address?.toLowerCase?.()].filter(Boolean);
  const pend = openRows().flatMap((r) => pendIn(r.v, r))
    .filter((x) => x.readyAt != null).sort((x, y) => x.readyAt - y.readyAt || x.id - y.id);
  const x = pend[0]; let item = null;
  if (x) {
    const N = NETS[x.r.k], unit = unitOfA(x.a, x.r.k), d = String(x.dest || ""), own = mine.includes(d) || mine.includes(d.toLowerCase());
    const name = !own && d ? nameFor(x.r.k, d) : null, fr = S.lang === "fr";
    item = { amount: S.hide ? "•••" : `${amtOn(x.amount, x.a, x.r.k)} ${unit}`, network: N.name, dest: own ? (fr ? "votre Wallet" : "your Wallet") : name || (d.length > 12 ? `${d.slice(0, 6)}…${d.slice(-4)}` : d),
      destIsName: own || !!name, start: x.readyAt - (x.r.v.main.withdrawDelay || 86400), readyAt: x.readyAt, count: pend.length, link: `ecrin://cancel?net=${x.r.k}&id=${x.id}&asset=${x.a}` };
    // the next one waiting, shown under the first on the Lock Screen
    const y = pend[1]; if (y) { item.nextAmount = S.hide ? "•••" : `${amtOn(y.amount, y.a, y.r.k)} ${unitOfA(y.a, y.r.k)}`; item.nextReadyAt = y.readyAt; }
  }
  const key = JSON.stringify([item, S.lang]); if (key === liveKey) return; liveKey = key;
  LP.sync({ item, lang: S.lang === "fr" ? "fr" : "en", beta: !STORE }).catch(() => { liveKey = ""; });
}
globalThis.ecrinOpenLink = (url) => { S.pendingLink = url; if (S.screen === "home") runLink(); };
/** Opens what a Safe alert points at: the Safe, then "Cancel this withdrawal?" for that one withdrawal (or the rules
 *  for a waiting rule change). Cancelling is always one more tap here, never automatic from the notification. */
async function runLink() {
  const url = S.pendingLink; if (!url || S.screen !== "home") return; S.pendingLink = null;
  let q; try { q = new URL(url, location.href).searchParams; } catch (_) { return; }
  const k = q.get("net"), act = q.get("act"), id = Number(q.get("id")), qa = String(q.get("asset") || ""), a = qa === "usdc" ? "usdc" : /^tok:0x[0-9a-f]{40}$/i.test(qa) ? qa.toLowerCase() : "native";
  if (act === "cancel-c") return openPanel("rules");
  if (act === "watch") { const o = String(q.get("o") || ""), as = q.get("as") === "heir" ? "heir" : "watcher"; if (NETS[k]?.fam !== "evm" || !validFor("evm", o)) return openPanel("vault"); return openPanel("watch", { k, o, as, t: a.startsWith("tok:") ? tokAddrOf(a) : null }); }
  openPanel("vault");
  if (act !== "cancel-w" || !k || !NETS[k] || !Number.isFinite(id)) return;
  let w = null;
  for (let i = 0; i < 40 && !w; i++) { const row = openRows().find((r) => r.k === k), list = safeSide(a, row?.v)?.withdrawals; w = (list || []).find((x) => x.id === id) || null; if (!w) await new Promise((r) => setTimeout(r, 250)); }
  if (!w) return toast("This withdrawal was already released or cancelled.", "info");
  const unit = unitOfA(a, k);
  if (await ask(`${amtOn(w.amount, a, k)} ${unit} on ${NETS[k].name} is waiting to leave your Safe. Cancel it? The money stays in your Safe.`, { title: "Cancel this withdrawal?", ok: "Cancel withdrawal", danger: true }))
    actions["cancel-w"]({ dataset: { n: k, a, id: String(id) } });
}
// ---- Safe alerts as notifications on this phone (Web Push from Ecrin's server, the same alerts as Telegram and email).
// Every network where your Safe is open is followed: a withdrawal starting, a rule change waiting, money moving.
// Tapping one opens the Safe screen here (the service worker remembers that the wallet turned them on).
const pushPossible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64uBytes = (x) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((x.length + 3) % 4)), (c) => c.charCodeAt(0));
/** The Safes to follow, in the server's shape: one Solana, one Ethereum-style (the server follows its whole family). */
function pushTargets() {
  const rows = openRows(), out = [];
  // Test networks, or the early-access Safe on main networks (the server follows an Ethereum address on every network).
  const sol = rows.find((r) => NETS[r.k].fam === "sol" && NETS[r.k].test), evm = rows.find((r) => NETS[r.k].fam === "evm");
  if (sol && ACCT?.sol) out.push({ net: sol.k, owner: ACCT.sol.publicKey.toBase58(), vault: sol.v.main.address?.toBase58?.() || ENG?.vaultAddress?.() || "" });
  if (evm && ACCT?.evm) out.push({ net: evm.k, owner: ACCT.evm.address });
  // a watcher or an heir with no Safe of their own: their address, for the Safes they look after (Safe v2)
  else if (ACCT?.evm && S.people?.list?.length) out.push({ net: S.people.list[0].k, owner: ACCT.evm.address });
  // Sui (each network's Safe: owner and Safe), Bitcoin and XRP (each Safe by its own address), Tron (the owner)
  for (const r of rows) {
    const fam = NETS[r.k].fam, m = r.v?.main;
    if (fam === "sui" && m?.address && m.owner) out.push({ net: r.k, owner: String(m.owner).toLowerCase(), vault: String(m.address).toLowerCase() });
    if ((fam === "btc" || fam === "xrp") && m?.address) out.push({ net: r.k, owner: String(m.address) });
    if (fam === "tron" && m && ACCT?.tron?.address) out.push({ net: r.k, owner: String(ACCT.tron.address).toLowerCase() }); // in hex; alerts show it as T…
  }
  return out.filter((t) => t.net !== "sol" || t.vault).slice(0, 9);
}
async function pushCheck() {
  if (!pushPossible() || Notification.permission !== "granted") { S.pushOn = false; return; }
  try { const reg = await navigator.serviceWorker.getRegistration("/"); S.pushOn = !!(await reg?.pushManager.getSubscription()) && !!(await local.get("pushOn")).pushOn; } catch (_) { S.pushOn = false; }
  recvSoon();
}
async function pushSub() {
  if ((await Notification.requestPermission()) !== "granted") throw new Error(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? "On iPhone, add Ecrin to your Home Screen first (Share → Add to Home Screen), then turn this on from there." : "Notifications are blocked for this site. Allow them in your browser's settings, then try again.");
  const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
  const { key } = await fetch("/api/push/key").then((r) => r.json());
  return (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(key) }));
}
// Price alerts (phone app): kept on the server, which checks prices every 5 minutes and sends one notification.
const paOk = () => !!globalThis.ECRIN_WEB && pushPossible() && !globalThis.ECRIN_DEMO;
async function paLoad() {
  try { const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription(); if (!sub) { S.pxAl = []; return; }
    const j = await fetch("/api/price-alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).then((r) => r.json());
    S.pxAl = Array.isArray(j?.alerts) ? j.alerts : []; } catch (_) { if (!Array.isArray(S.pxAl)) S.pxAl = []; }
}
/** The phone's "moves more than 5 / 10% in a day" setting, kept on the server too (only once notifications are allowed). */
async function paSyncMove(cg, v) {
  if (!paOk() || window.Notification?.permission !== "granted") return;
  try { const sub = await pushSub(); (await navigator.serviceWorker.ready).active?.postMessage({ type: "ecrin-open", app: "wallet" });
    if (v) await fetch("/api/price-alert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON(), lang: S.lang, cg, dir: "move", price: v }) });
    else for (const pc of [5, 10]) await fetch("/api/price-alert/remove", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, cg, dir: "move", price: pc }) });
  } catch (_) {}
}
async function pushStart() {
  const t = pushTargets();
  if (!t.length) throw new Error("Open your Safe first: alerts follow what's in it.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? "On iPhone, add Ecrin to your Home Screen first (Share → Add to Home Screen), then turn this on from there." : "Notifications are blocked for this site. Allow them in your browser's settings, then try again.");
  const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
  const { key } = await fetch("/api/push/key").then((r) => r.json());
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(key) }));
  const [first, ...also] = t;
  const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...first, lang: S.lang, sub: sub.toJSON(), also }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Alerts aren't available right now. Try again in a minute.");
  reg.active?.postMessage({ type: "ecrin-open", app: "wallet" }); // taps open the wallet's Safe screen
  await local.set({ pushOn: true }); S.pushOn = true;
}
/** "Coins received" with Ecrin closed: the server watches this wallet's public addresses on the main networks and pushes
 *  what arrives. On only where the person chose it: the switch turned on, or phone alerts already on. Each account
 *  opened on this phone is followed. Called whenever something it depends on changes; it only sends what's new. */
const recvAddrs = () => [ACCT?.evm && { fam: "evm", addr: ACCT.evm.address.toLowerCase() }, ACCT?.sui && { fam: "sui", addr: suiOf(ACCT).toLowerCase() }, ACCT?.sol && { fam: "sol", addr: ACCT.sol.publicKey.toBase58() }].filter(Boolean);
const recvWanted = () => S.recvNotify !== false && (S.recvNotify === true || !!S.pushOn);
/** The "Coins received" switch as it really is: on a phone it's on only when the server follows this wallet. */
const recvShown = () => (globalThis.ECRIN_WEB && pushPossible() ? Notification.permission === "granted" && recvWanted() : S.recvNotify !== false);
const recvPost = (body) => fetch("/api/push/received", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
async function recvSync() {
  if (!globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO || !pushPossible() || Notification.permission !== "granted" || !ACCT) return;
  const st = await local.get(["recvWallets", "recvSig"]), on = recvWanted();
  if (!on && !st.recvSig) return;
  const list = on ? [...new Map([...(st.recvWallets || []), ...recvAddrs()].map((x) => [x.fam + x.addr, x])).values()].slice(-30) : [];
  const sub = on ? await pushSub() : await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  const sig = on ? JSON.stringify([sub.endpoint, S.lang, !!S.hide, list, Math.floor(Date.now() / 604_800_000)]) : ""; if (sig === (st.recvSig || "")) return; // (renewed weekly)
  if (sub) { const r = await recvPost({ sub: sub.toJSON(), wallets: list, lang: S.lang, quiet: !!S.hide }); if (!r.ok) throw new Error("Alerts aren't available right now. Try again in a minute."); }
  await local.set({ recvWallets: list, recvSig: sig });
}
const recvSoon = () => recvSync().catch((e) => console.warn("received alerts", e));
/** You're looking at Ecrin and it just showed this arrival: the server doesn't push the same money a minute later. */
async function recvSeen(got) {
  if (document.hidden || S.screen !== "home" || S.panel || !recvWanted() || !(await local.get("recvSig")).recvSig) return;
  const keyOf = (i) => (i.a === "usdc" ? "usdc" : i.a === "native" ? "nat" : isTokA(i.a) ? recvTokenKey(i.k, tokAddrOf(i.a)) : null);
  const seen = got.filter((x) => keyOf(x.i)).map((x) => { const fam = NETS[x.i.k]?.fam, dec = x.i.a === "usdc" ? 6 : isTokA(x.i.a) ? tokMeta(x.i.k, tokAddrOf(x.i.a)).dec : fam === "evm" ? 18 : 9;
    return { net: x.i.k, addr: recvAddrs().find((y) => y.fam === fam)?.addr, asset: keyOf(x.i), amount: String(toRaw(x.d.toFixed(Math.min(dec, 9)), dec)) }; }).filter((x) => x.addr && x.amount !== "0");
  if (seen.length) await recvPost({ sub: { endpoint: (await pushSub()).endpoint }, seen, shown: true });
}
async function pushStop() {
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await fetch("/api/push/unsubscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); if (!S.pxAl?.length && !Object.values(S.palerts || {}).some(Boolean) && S.recvNotify !== true) await sub.unsubscribe().catch(() => {}); } } catch (_) {}
  await local.set({ pushOn: false }); S.pushOn = false;
}
async function offerBio() {
  const c = await choose({ icon: I.face, title: `Unlock with ${bioName()}?`, text: `<p>Open Ecrin with a glance instead of typing your password. Your recovery phrase stays encrypted on this device.</p>`, safe: "Turn on", go: "Not now", fine: "You can change this any time in Settings." });
  if (c === "safe") actions["bio-toggle"]();
}

async function refresh() {
  try {
    syncSafeToks();
    const e = await eng(), net = S.net, acct = ACCT;
    // A Safe that can't be read right now is not a Safe that doesn't exist: keep the last reading (never count it as
    // empty, never offer to open a new one) and read it again shortly.
    const FAIL = {}, [bal, vault] = await Promise.all([e.balances(), e.vault().catch((err) => (console.warn(err), FAIL))]);
    if (S.net !== net || ACCT !== acct) return; // switched network or account while this was loading
    S.bal = bal; S.err = null; S.errSince = 0; S.errLong = false; S.balAt = Date.now();
    if (vault === FAIL) { if (S.vault === undefined) { const r = (S.all || []).find((x) => x.k === net && x.ok); if (r && (r.v || r.sv)) S.vault = r.v || r.sv; } setTimeout(() => { if (S.net === net) refresh(); }, 8000); }
    else S.vault = vault;
    autoProtect(bal); queueMicrotask(checkIncoming);
  } catch (err) { console.warn(err); S.err = `Can't reach ${NETS[S.net].name} right now. Retrying…`; S.errSince ||= Date.now(); S.errLong = Date.now() - S.errSince > 15_000; setTimeout(refresh, 6000); }
  // Redraw only when something you can see changed: a rebuild every 15s for nothing makes the page jolt.
  let sig = Math.random(); try { sig = JSON.stringify([S.bal, S.vault, S.err, S.errLong, S.net, S.sel], (k, v) => (typeof v === "bigint" ? v.toString() : v && v.toBase58 ? v.toBase58() : v)); } catch (_) {}
  if (sig === S.refreshSig && !S.forceDraw) return; S.refreshSig = sig; S.forceDraw = false;
  if (S.screen === "home") bgDraw("root", () => S.screen === "home" && render());
  if (S.panel) bgDraw("panel", () => S.panel && renderPanel());
}

// Background redraws (balances, prices, tokens arriving) never take what you're doing. While you type in a field, the
// part of the screen holding it waits and redraws when you leave the field, so the text, cursor, dictation and accent
// typing are untouched. Fields you typed in but left keep their text, and the control you were on keeps focus.
const TEXT_FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]), textarea, [contenteditable="true"]';
const BG_LATER = new Map();
function fieldSel(el) {
  return el.tagName.toLowerCase() + ["data-act", "data-k", "data-d", "data-n", "data-p", "data-v", "data-m", "name", "id", "placeholder", "aria-label", "type"]
    .map((a) => (el.hasAttribute(a) ? `[${a}="${CSS.escape(el.getAttribute(a))}"]` : "")).join("");
}
// A redraw keeps keyboard focus on the button you were on (a chart range, a switch, a tab), if it's still there.
function keepFocus(box) {
  const a = document.activeElement;
  if (!a || a === document.body || !box.contains(a) || a.matches(TEXT_FIELD)) return () => {};
  const sel = fieldSel(a), i = [...box.querySelectorAll(sel)].indexOf(a);
  return () => { if (document.activeElement && document.activeElement !== document.body && box.contains(document.activeElement)) return; const b = box.querySelectorAll(sel)[i] || box.querySelector(sel); if (b && !b.disabled) b.focus({ preventScroll: true }); };
}
// Updates that arrive in the background (balances, prices, tokens, Safe readings) are drawn together, at most once a
// frame, instead of one full redraw each. Right after Home appears they wait for its arrival motion to finish
// (at launch five of them used to land on top of it, one after another, and made the diamond's drawing stutter).
function arrivalLeft() {
  const slide = 420 - (performance.now() - (S.slideT ?? -1e9)); if (slide > 16) return slide; // a page is sliding in or out: it gets the phone to itself
  const since = S.screen === "home" && S.homeT0 ? performance.now() - S.homeT0 : 1e9; if (since > 2000) return 0;
  let left = 0; // until Home's opening animations end (they're timed, not looping), at most 2 s after it appeared
  for (const a of document.getElementById("root")?.getAnimations({ subtree: true }) || []) {
    const t = a.effect?.getComputedTiming?.(); if (a.playState !== "running" || !t || t.endTime === Infinity) continue;
    left = Math.max(left, t.endTime - (a.currentTime || 0));
  }
  return Math.min(left, 2000 - since);
}
const BG_Q = new Map(); let bgPending = false;
function bgDraw(which, draw) {
  BG_Q.set(which, draw); if (bgPending) return; bgPending = true;
  const wait = arrivalLeft();
  const run = () => { const w = arrivalLeft(); if (w > 16) return setTimeout(run, w); // (checked again: more may have started)
    requestAnimationFrame(() => { bgPending = false; const q = [...BG_Q]; BG_Q.clear(); for (const [w, d] of q) bgDrawNow(w, d); }); };
  if (wait > 16) setTimeout(run, wait); else run();
}
function bgDrawNow(which, draw) {
  const box = document.getElementById(which), a = document.activeElement;
  if (!box) return draw();
  // Home fully covered by a page: no redraw nobody can see. Closing the page brings Home up to date (closePanel).
  if (which === "root" && !FULL && S.screen === "home" && S.panel && !S.fly && document.querySelector("#panel.in > .pane:not(.as-sheet)")) return;
  if (a && box.contains(a) && a.matches(TEXT_FIELD)) { BG_LATER.set(which, draw); return; }
  const vals = [...box.querySelectorAll(TEXT_FIELD)].filter((f) => "value" in f && f.value !== f.defaultValue)
    .map((f) => { const sel = fieldSel(f); return { sel, i: [...box.querySelectorAll(sel)].indexOf(f), v: f.value }; });
  const foc = a && a !== document.body && box.contains(a) ? (() => { const sel = fieldSel(a); return { sel, i: [...box.querySelectorAll(sel)].indexOf(a) }; })() : null;
  draw();
  for (const x of vals) { const f = box.querySelectorAll(x.sel)[x.i]; if (f && f.value !== x.v && f.value === f.defaultValue) f.value = x.v; }
  if (foc && (!document.activeElement || document.activeElement === document.body)) { const el = box.querySelectorAll(foc.sel)[foc.i]; if (el && !el.disabled) el.focus({ preventScroll: true }); }
}
// Leaving a field is often a tap on a button (Continue, Review): the waiting redraw runs only once that tap has landed,
// so it can never swap the button out from under the finger.
let bgDown = 0;
document.addEventListener("pointerdown", () => { bgDown++; }, true);
const bgFlush = () => setTimeout(() => {
  if (!BG_LATER.size || bgDown > 0 || document.activeElement?.matches?.(TEXT_FIELD)) return;
  const later = [...BG_LATER]; BG_LATER.clear(); for (const [w, d] of later) bgDrawNow(w, d);
}, 60);
for (const ev of ["pointerup", "pointercancel"]) document.addEventListener(ev, () => { bgDown = Math.max(0, bgDown - 1); if (!bgDown) setTimeout(bgFlush, 0); }, true);
document.addEventListener("focusout", bgFlush);

// Prices come from CoinGecko first, then Binance, then Coinbase: if one is down or rate-limits us, the next answers.
const SYM = { solana: "SOL", ethereum: "ETH", "polygon-ecosystem-token": "POL", binancecoin: "BNB", "avalanche-2": "AVAX", tron: "TRX", hyperliquid: "HYPE", sui: "SUI", bitcoin: "BTC", ripple: "XRP" };
// An address that is valid somewhere else: say where, so nobody sends across networks (those coins are lost).
const ADDR_SHAPES = [["evm", "Ethereum-style", /^0x[0-9a-fA-F]{40}$/], ["sui", "Sui", /^0x[0-9a-fA-F]{64}$/], ["tron", "Tron", /^T[1-9A-HJ-NP-Za-km-z]{33}$/],
  ["btc", "Bitcoin", /^(bc1[02-9ac-hj-np-z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,33})$/], ["xrp", "XRP", /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/], ["sol", "Solana", /^[1-9A-HJ-NP-Za-km-z]{32,44}$/]];
function otherAddr(v) {
  const here = NETS[S.net].fam, hit = ADDR_SHAPES.find(([, , re]) => re.test(v)); if (!hit || hit[0] === here) return "";
  const [f, name] = hit, can = Object.values(NETS).some((N) => N.fam === f);
  const an = /^[AEIOUX]/.test(name) ? "an" : "a";
  return can ? `That's ${an} ${name} address, not ${NETS[S.net].name}. Pick a coin on ${name === "Ethereum-style" ? "an Ethereum-style network" : name} to send there.` : `That's ${an} ${name} address. Ecrin can't send to ${name} yet.`;
}
/** Send: an address from another kind of network (a Solana address while you're on Base…) moves Send to that network,
 *  the one where you hold the most of that coin (or most money), instead of refusing it. */
async function sendFollowAddr(v) {
  const P = S.panel; if (!P || P.p !== "send" || P.whoDone || !v) return false;
  const hit = ADDR_SHAPES.find(([, , re]) => re.test(v)); if (!hit || hit[0] === NETS[S.net].fam) return false;
  const f = hit[0], ks = netKeys().filter((k) => NETS[k].fam === f && (f !== "btc" || NETS[k].real)); if (!ks.length) return false; // a bc1… address is not a testnet one
  const w = worth(), held = (k, a) => w.items.filter((i) => i.k === k && (!a || i.a === a)).reduce((t, i) => t + (i.usd || 0) + (i.chq && i.usd == null ? 1e-9 : 0), 0);
  const want = P.asset === "usdc" ? "usdc" : null, byCoin = want ? ks.filter((k) => NETS[k].usdc).sort((x, y) => held(y, want) - held(x, want)) : [];
  const k = byCoin.length && held(byCoin[0], want) > 0 ? byCoin[0] : [...ks].sort((x, y) => held(y) - held(x))[0];
  const a = want && NETS[k].usdc ? "usdc" : "native", name = hit[1], an = /^[AEIOUX]/.test(name) ? "an" : "a";
  await useNet(k);
  S.panel = { ...P, asset: a, to: v, switched: `${an} ${name}`, named: null };
  const e = await eng(); S.panel.reserve = await e.reserve(a);
  // keys typed while the network switched went into the box: keep them (the address may have been half typed)
  const typed = $("#panel [data-to]")?.value.trim(); if (typed && typed.startsWith(v)) S.panel.to = typed;
  renderPanel();
  const n = $("#panel [data-to]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  return true;
}
const addrHint = (N) => (N.fam === "btc" ? (N.real ? "Bitcoin address (bc1…, 1… or 3…)" : "Bitcoin testnet address (tb1…)") : N.fam === "xrp" ? "XRP address (r… or X…)" : N.fam === "sol" ? "Solana address" : N.fam === "tron" ? "Tron address (T…)" : N.fam === "sui" ? "Sui address (0x…, 64 characters)" : "0x… address");
const getJSON = async (url) => { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(r.status); return r.json(); };

async function spotPrices() {
  // Ecrin's own feed first: fetched once a minute for everyone, so nobody gets rate-limited into "no 24h change".
  try {
    const j = await getJSON("https://ecrinprotocol.app/api/prices");
    if (j?.prices?.solana?.usd) {
      // a coin the feed couldn't price this minute (XRP, say): ask Coinbase for that one directly, so it never goes blank
      const miss = Object.keys(SYM).filter((cg) => !(j.prices[cg]?.usd > 0));
      await Promise.all(miss.map(async (cg) => { try { const t = await getJSON(`https://api.exchange.coinbase.com/products/${SYM[cg]}-USD/stats`); const last = Number(t.last), open = Number(t.open); if (last > 0) j.prices[cg] = { usd: last, usd_24h_change: open > 0 ? ((last - open) / open) * 100 : null }; } catch (_) {} }));
      return j.prices;
    }
  } catch (_) {}
  try { const j = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${Object.keys(SYM).join(",")}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true&include_24hr_vol=true`); if (j?.solana?.usd) return j; } catch (_) {}
  try {
    const j = await getJSON(`https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(Object.values(SYM).map((x) => x + "USDT")))}`);
    const out = {}; for (const [cg, x] of Object.entries(SYM)) { const t = j.find((r) => r.symbol === x + "USDT"); if (t) out[cg] = { usd: Number(t.lastPrice), usd_24h_change: Number(t.priceChangePercent) }; }
    if (out.solana) return out;
  } catch (_) {}
  const out = {};
  await Promise.all(Object.entries(SYM).map(async ([cg, x]) => { try { const t = await getJSON(`https://api.exchange.coinbase.com/products/${x}-USD/stats`); out[cg] = { usd: Number(t.last), usd_24h_change: ((t.last - t.open) / t.open) * 100 }; } catch (_) {} }));
  return out.solana ? out : null;
}

// One price request at a time, shared by Home and the Safe, and one pending retry after a failure.
let pricesBusy = null, pricesRetry = 0;
function loadPrices() { if (!S.pxDone) setTimeout(pricesDone, 6000); return (pricesBusy ||= loadPricesNow().finally(() => { pricesBusy = null; pricesDone(); })); }
async function loadPricesNow() {
  if (S.mock) { S.prices = { solana: { usd: 172.4, usd_24h_change: 2.31 }, binancecoin: { usd: 612.5, usd_24h_change: 0.6 }, "avalanche-2": { usd: 28.4, usd_24h_change: -1.4 }, hyperliquid: { usd: 38.2, usd_24h_change: 3.1 }, tron: { usd: 0.24, usd_24h_change: 0.9 }, sui: { usd: 1.92, usd_24h_change: -2.1 }, ethereum: { usd: 3410, usd_24h_change: -0.84 }, "polygon-ecosystem-token": { usd: 0.42, usd_24h_change: 1.2 } }; if (S.screen === "home" && !S.mockDrawn) { S.mockDrawn = true; render(); } return loadSeries(); }
  const p = await spotPrices().catch(() => null);
  if (p) { const was = JSON.stringify(S.prices); S.prices = { ...S.prices, ...p }; local.set({ prices: { at: Date.now(), p: S.prices } }); if (S.screen === "home" && JSON.stringify(S.prices) !== was) bgDraw("root", () => S.screen === "home" && render()); paintExplore(); checkPriceAlerts(); }
  await loadSeries();
  // No spot price anywhere: use the last point of the history instead.
  let filled = false;
  for (const cg of Object.keys(SYM)) { const h = S.series[`${cg}:${S.range}`]; if (!S.prices[cg]?.usd && h) { S.prices[cg] = { usd: h.pts[h.pts.length - 1][1] }; filled = true; } }
  if (filled && S.screen === "home") bgDraw("root", () => S.screen === "home" && render());
  fillChanges();
  clearTimeout(pricesRetry); if (!p) pricesRetry = setTimeout(loadPrices, 30_000);
}
// A source without a 24h change (or a price taken from the chart) must not read as "+0.00%": work the change out
// from the last day of prices instead. One fetch per coin every 10 minutes at most.
async function fillChanges() {
  if (S.mock) return; S.chg1 ||= {};
  const todo = Object.keys(SYM).filter((cg) => S.prices[cg]?.usd != null && S.prices[cg].usd_24h_change == null && !(Date.now() - (S.chg1[cg] || 0) < 600_000));
  if (!todo.length) return;
  let changed = false;
  await Promise.all(todo.map(async (cg) => {
    S.chg1[cg] = Date.now();
    // any loaded chart that reaches back a day will do (the week chart has hourly points); else fetch the day
    const cover = (k) => { const q = S.series[`${cg}:${k}`]?.pts; return q?.length > 2 && q[0][0] <= Date.now() - 86400_000 ? q : null; };
    const pts = cover(1) || cover(7) || (await historyFrom(cg, 1).catch(() => null));
    if (!(pts?.length > 2)) return;
    const cut = Date.now() - 86400_000, from = pts.find(([t]) => t >= cut) || pts[0], last = S.prices[cg]?.usd ?? pts[pts.length - 1][1];
    if (from[1] > 0 && S.prices[cg]) { S.prices[cg] = { ...S.prices[cg], usd_24h_change: ((last - from[1]) / from[1]) * 100 }; changed = true; }
  }));
  if (changed && S.screen === "home" && !S.scrubbing) bgDraw("root", () => S.screen === "home" && !S.scrubbing && render());
}

/** Price history for the chart, one fetch per coin and range, kept for five minutes and saved, so the last chart
 *  shows at once next time (even offline) while a fresh one loads. Every source is tried before giving up. */
async function loadSeries() {
  if (!S.seriesLoaded) { S.seriesLoaded = true; try { const st = await local.get("series"); for (const [k, v] of Object.entries(st.series || {})) if (!S.series[k]) S.series[k] = v; } catch (_) {} }
  const w = worth(), cgs = [...new Set([NETS[S.net].cg, ...Object.keys(w.coins), ...w.hist.map((h) => S.tokCg?.[tokCgKey(h)]).filter(Boolean), ...MARKET.map(([cg]) => cg)])];
  const ok = await Promise.all(cgs.map((cg) => loadSeriesFor(cg)));
  if (![1, 7].includes(Number(S.range))) await Promise.all(cgs.map((cg) => loadSeriesFor(cg, 7)));
  if (ok.includes(false)) { clearTimeout(S.seriesRetry); S.seriesRetry = setTimeout(loadSeries, 20_000); }
}
/** Which price history a token has (its CoinGecko id), found once by its contract and kept: the biggest ten you hold. */
const tokCgKey = (h) => `${h.k}:${String(h.ad).toLowerCase()}`;
let tokCgBusy = false;
async function loadTokCg() {
  if (tokCgBusy || S.mock || globalThis.ECRIN_DEMO || !isMain()) return; tokCgBusy = true;
  try {
    S.tokCg ||= (await local.get("tokCg")).tokCg || {}; let got = false;
    for (const h of worth().hist.filter((x) => NETS[x.k]?.real).sort((x, y) => y.n * y.px - x.n * x.px).slice(0, 10)) {
      const key = tokCgKey(h); if (key in S.tokCg) continue;
      try { const j = await getJSON(`https://ecrinprotocol.app/api/coin-by-contract?net=${h.k}&addr=${encodeURIComponent(h.ad)}`); S.tokCg[key] = j?.found && /^[a-z0-9-]+$/.test(j.id || "") ? j.id : ""; got = true; } catch (_) {} // no answer: asked again at the next refresh
    }
    if (got) await local.set({ tokCg: S.tokCg });
  } finally { tokCgBusy = false; }
  loadSeries();
}
const RANGE = { 1: ["15m", 96, 900], 7: ["1h", 168, 3600], 30: ["6h", 120, 21600], 365: ["1d", 365, 86400] };
async function historyFrom(cg, days) {
  try { const j = await getJSON(`https://ecrinprotocol.app/api/coin-chart?id=${encodeURIComponent(cg)}&days=${days}`); if (j.prices?.length > 2) return j.prices; } catch (_) {}
  try { const j = await getJSON(`https://api.coingecko.com/api/v3/coins/${cg}/market_chart?vs_currency=usd&days=${days}`); if (j.prices?.length > 2) return j.prices; } catch (_) {}
  const x = SYM[cg], [iv, n, g] = RANGE[days] || RANGE[7];
  if (!x) return null;
  try { const j = await getJSON(`https://api.binance.com/api/v3/klines?symbol=${x}USDT&interval=${iv}&limit=${n}`); if (j.length > 2) return j.map((k) => [k[0], Number(k[4])]); } catch (_) {}
  try {
    // Coinbase returns at most 300 candles per call, newest first: ask in slices and stitch them together.
    const end = Math.floor(Date.now() / 1000), start = end - days * 86400, out = [];
    for (let a = start; a < end; a += g * 300) {
      const b = Math.min(end, a + g * 300);
      const j = await getJSON(`https://api.exchange.coinbase.com/products/${x}-USD/candles?granularity=${g}&start=${new Date(a * 1000).toISOString()}&end=${new Date(b * 1000).toISOString()}`);
      out.push(...j.map((k) => [k[0] * 1000, Number(k[4])]));
    }
    out.sort((p, q) => p[0] - q[0]);
    if (out.length > 2) return out;
  } catch (_) {}
  return null;
}
function fakeHistory(cg, days, last) {
  const n = 80, now = Date.now(), span = days * 86400_000; let v = 100, seed = days * 7 + cg.length;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const pts = Array.from({ length: n }, (_, i) => { v *= 1 + (rnd() - 0.47) * 0.035; return [now - span + (span * i) / (n - 1), v]; });
  const f = (last || 100) / pts[n - 1][1]; return pts.map(([t, y]) => [t, y * f]);
}
async function loadSeriesFor(cg, range = S.range) {
  if (!cg) return true; // a token without a price feed has no history to load
  const k = `${cg}:${range}`, hit = S.series[k];
  if (hit && Date.now() - hit.at < 300_000) return true;
  const days = Number(range);
  let pts = S.mock ? fakeHistory(cg, days, S.prices[cg]?.usd) : await historyFrom(cg, days);
  // The web demo runs on pretend money: if every price server is out of reach, it draws a pretend history too.
  if (!pts && globalThis.ECRIN_DEMO) pts = fakeHistory(cg, days, S.prices[cg]?.usd || { solana: 170, ethereum: 3400, hyperliquid: 38, binancecoin: 600, "avalanche-2": 25, tron: 0.24, sui: 1.9, "polygon-ecosystem-token": 0.4, bitcoin: 95000, ripple: 2.2, tether: 1 }[cg] || 1);
  if (!(pts?.length > 2)) return false;
  S.series[k] = { at: Date.now(), pts }; S.drawChart = true;
  try { const st = await local.get("series"); local.set({ series: { ...(st.series || {}), [k]: { at: Date.now(), pts: pts.length > 200 ? pts.filter((_, i) => i % Math.ceil(pts.length / 200) === 0 || i === pts.length - 1) : pts } } }); } catch (_) {}
  if (S.screen === "home" && !S.scrubbing) bgDraw("root", () => S.screen === "home" && !S.scrubbing && render());
  paintExplore(); return true;
}

/** Net worth across every network: what each holds in chequing and savings, priced. The current network's own
 *  reading is the freshest, so it wins over the background sweep. */
function worth() {
  // Until the current network's live balance arrives, its row from the last visit stands in (no empty home on open).
  // A network that can't be reached right now counts at its last reading (r.last), so the total never drops for it.
  const rows = (S.all || []).map((r) => (r.ok ? r : r.last)).filter((r) => r && (r.k !== S.net || (!S.bal && (r.snap || S.err))));
  // the current network's Safe: its live reading, or (until that arrives) the sweep's
  if (S.bal) { const r = (S.all || []).find((x) => x.k === S.net && x.ok); rows.push({ k: S.net, b: S.bal, v: S.vault !== undefined ? S.vault : r?.v || r?.sv || null, ok: true }); }
  const items = [], coins = {}, hist = []; let usdc = 0, chq = 0, sav = 0, leaving = 0, vaults = 0; const leaveAmt = {};
  for (const r of rows) {
    // Staked coins are still yours and still in your Safe: they count in the Safe's share and in every total.
    const stk = Math.max(0, S.stakes?.[r.k]?.staked || 0);
    const V = r.v || r.sv; // r.sv: the Safe's amounts from the last visit, until the live Safe loads
    const N = NETS[r.k], px = S.prices[N.cg]?.usd, natC = r.b.native || 0, natS = (V?.main?.balance || 0) + stk, uC = r.b.usdc || 0, uS = V?.usdc?.balance || 0;
    if (V) vaults++;
    leaving += (V?.main?.withdrawals?.length || 0) + (V?.usdc?.withdrawals?.length || 0);
    for (const x of V?.main?.withdrawals || []) leaveAmt[N.unit] = (leaveAmt[N.unit] || 0) + x.amount / BASE;
    for (const x of V?.usdc?.withdrawals || []) leaveAmt.USDC = (leaveAmt.USDC || 0) + x.amount / USDC_BASE;
    if (natC + natS > 0) {
      coins[N.cg] = (coins[N.cg] || 0) + (natC + natS) / BASE;
      const c = px != null ? (natC / BASE) * px : 0, v = px != null ? (natS / BASE) * px : 0; chq += c; sav += v;
      items.push({ k: r.k, a: "native", coin: N.unit === "ETH" ? "eth" : r.k === "solm" ? "sol" : r.k, cg: N.cg, unit: N.unit, name: COIN_NAME[N.unit] || N.unit, net: nname(N), real: !!N.real, chq: natC / BASE, sav: natS / BASE, stk: stk / BASE, usd: px != null ? c + v : null, dec: N.unit === "SOL" ? 4 : 5 });
    }
    // Other tokens in this Safe (LINK, ARB…): one row each, with what the Wallet holds of it too. Both parts count.
    for (const [ad, t] of Object.entries(V?.toks || {})) {
      const a = `tok:${ad}`, m = tokMeta(r.k, ad), base = 10 ** m.dec, px = tokUsd(a, r.k);
      const inSafe = Number(t.raw?.balance ?? t.balance) / base, inWal = m.x ? Number(BigInt(m.x.raw || 0)) / base : 0;
      leaving += t.withdrawals?.length || 0;
      for (const x of t.withdrawals || []) leaveAmt[m.sym] = (leaveAmt[m.sym] || 0) + Number(x.raw ?? x.amount) / base;
      if (inSafe + inWal <= 0) continue;
      if (px != null) { sav += inSafe * px; chq += inWal * px; hist.push({ k: r.k, ad, n: inSafe + inWal, px }); }
      // a token named like a real coin (a fake "USDC" or "ETH") never merges with it: its unit carries its address
      const unit = MAIN_UNITS().has(m.sym.toUpperCase()) ? `${m.sym}·${ad.slice(2, 6)}` : m.sym;
      items.push({ k: r.k, a, coin: tokKey(r.k, a), cg: null, tcg: S.tokCg?.[tokCgKey({ k: r.k, ad })] || null, unit, name: m.name, net: nname(N), real: !!N.real, chq: inWal, sav: inSafe, usd: px != null ? (inSafe + inWal) * px : null, dec: 4, tok: true });
    }
    if (uC + uS > 0) {
      usdc += (uC + uS) / USDC_BASE; chq += uC / USDC_BASE; sav += uS / USDC_BASE;
      items.push({ k: r.k, a: "usdc", coin: "usdc", cg: "usdc", unit: "USDC", name: "USD Coin", net: nname(N), real: !!N.real, chq: uC / USDC_BASE, sav: uS / USDC_BASE, usd: (uC + uS) / USDC_BASE, dec: 2 });
    }
  }
  // Tokens only the Wallet holds (SHFL, a coin you swapped into…): counted too when they have a price and are known (tokCounts).
  const inSafe = new Set(items.filter((i) => i.tok).map((i) => `${i.k}:${tokAddrOf(i.a)}`)), nets = new Set(netKeys()), toks = [];
  if (rows.length) for (const t of S.extra || []) {
    if (t.nft || !nets.has(t.k) || tokHidden(t) || inSafe.has(`${t.k}:${String(t.mint).toLowerCase()}`)) continue;
    const m = tokFace1(t), n = tokAmt(t), px = tokPxOf(t), on = px != null && tokCounts(t);
    toks.push({ k: t.k, t, unit: MAIN_UNITS().has(m.sym.toUpperCase()) ? `${m.sym}·${String(t.mint).slice(2, 6)}` : m.sym, name: m.name, amt: n, usd: px != null ? n * px : null, on });
    if (on) { chq += n * px; hist.push({ k: t.k, ad: String(t.mint), n, px }); }
  }
  items.sort((x, y) => (y.usd || 0) - (x.usd || 0));
  const lv = Object.entries(leaveAmt), leavingText = lv.length ? `${lv[0][1].toLocaleString(numLoc(), { maximumFractionDigits: lv[0][0] === "USDC" ? 2 : 4 })} ${lv[0][0]}${lv.length > 1 ? ` +${lv.length - 1} more` : ""}` : "";
  return { items, toks, hist, coins, usdc, chq, sav, total: chq + sav, leaving, leavingText, vaults, ready: rows.length > 0, all: !!S.all };
}

// ------------------------------------------------------------------ screens

function go(screen, extra = {}) { Object.assign(S, { screen }, extra); render(); }

// Anything that fails without its own message (a network out of reach, a timeout) still tells you what happened.
addEventListener("unhandledrejection", (e) => { const m = String(e.reason?.message || e.reason || ""); if (!m) return; e.preventDefault?.();
  toast(/fetch|network|timeout|ECONN|503|502|429/i.test(m) ? "Can't reach that network right now. Check your connection and try again." : errText(e.reason), "err"); });

// The lock screen shows your account (logo and name) before anything is unlocked: only public details are kept for it.
local.get(["accts", "acctSel", "addrCache"]).then((st) => { S.lockInfo = { ...st, addrCache: { ...(st.addrCache || {}), ...(S.lockInfo?.addrCache || {}) } }; if (S.screen === "unlock") render(); }).catch(() => {});

// Offline: say so, keep the last balances on screen, and refresh the moment the connection is back.
S.offline = !navigator.onLine;
addEventListener("offline", () => { S.offline = true; if (S.screen === "home") render(); });
addEventListener("online", () => { S.offline = false; if (S.screen === "home") { render(); refresh?.(); loadPrices?.(); } });

// Reading down Home, the total stays with you in a slim bar at the top (tap it to go back up).
const MINI_AT = 150;
document.addEventListener("scroll", (ev) => { if (ev.target?.id === "root") syncMini(ev.target.scrollTop); }, { capture: true, passive: true });
function syncMini(y = document.getElementById("root")?.scrollTop || 0) {
  // under the phone's clock: the page fades out there as soon as it scrolls, so no words run into the clock
  document.getElementById("stb")?.classList.toggle("on", y > 4 && S.screen === "home" && !S.panel);
  const m = document.getElementById("mini"); if (!m) return;
  const on = y > MINI_AT && S.screen === "home" && !S.panel; if (m.classList.contains("on") === on) return;
  m.classList.toggle("on", on); m.inert = !on;
}
/** The slim bar's words: the same total and change as the big ones, hidden when balances are. */
function miniHTML(w) {
  const c = chartData(), d = c && !c.coinOnly && w.total ? c.vals[c.vals.length - 1] - c.vals[0] : null, pc = d == null ? NaN : (d / (c.vals[0] || 1)) * 100;
  return `<button class="mi-r" data-act="panel" data-p="accts" aria-label="Your accounts">${acctIc(curAcct())}</button><button class="mi-t" data-act="tb-home" aria-label="Back to top"><b data-notr>${mask(money(w.total))}</b>${Number.isFinite(pc) ? `<small class="${pc >= 0 ? "up" : "dn"}" data-notr>${pc >= 0 ? "+" : "−"}${pctTxt(Math.abs(pc), 2)}</small>` : ""}</button><button class="mi-r" data-act="settings" aria-label="Settings">${I.gear}</button>`;
}
// ------------------------------------------------------------------ getting started
// For a new wallet: three steps that show what Ecrin is for, with progress. Gone once done or dismissed.
// Test coins straight from Ecrin's faucet on Solana devnet; other networks link to their public faucet.
const FAUCET_URL = "https://ecrinprotocol.app/api/faucet";
const faucetBtn = (N, cls = "link", label = `Get free test ${N.unit}`) => N.real || !N.faucet && N.key !== "sol" ? "" : N.key === "sol" ? `<button class="${cls} fau-b" data-act="faucet">${label}</button>` : `<a class="${cls}" href="${N.faucet}" target="_blank">${label} ${I.ext}</a>`;
/** Testnet: where to get free test coins, Ethereum Sepolia first (Safe v2 and the rescue relay run there). */
function testcoinsView() {
  const ks = netKeys().filter((k) => !NETS[k].real && (NETS[k].faucet || k === "sol"));
  const order = (k) => (k === "eth" ? 0 : NETS[k].fam === "evm" ? 1 : 2);
  ks.sort((a, b) => order(a) - order(b));
  return `${phead("Get free test coins")}<div class="pad-x">
    <p class="p-intro">Test coins are free and have no value. Pick a network: Ecrin copies your address, then opens its faucet, where you paste it.</p>
    <div class="sets">${ks.map((k) => { const N = NETS[k], v2 = !!(N.E?.safeV2?.address || S.devEvm?.[k]?.safeV2?.address);
      return `<button class="srow" data-act="tc-go" data-k="${k}"><span>${coin(k)}<span class="ar-t"><b>${esc(N.net ? `${N.name} ${N.net}` : N.name)}</b><small>${esc(N.unit)}${k === "sol" ? " · sent straight to your Wallet" : ""}</small></span>${v2 ? `<i class="qr-badge">Safe v2</i>` : ""}</span><span class="sv">${I.ext}</span></button>`; }).join("")}</div>
    <p class="fine">When the coins arrive, Protect opens your Safe on that network.</p></div>`;
}
/** Nothing in the wallet yet (balances loaded, every one zero): home leads with one clear way in. */
const isEmpty = (w) => !!w.ready && !w.total && !(w.items || []).length && !(S.extra || []).length;
function addMoney() {
  const test = !isMain(), canBuy = buyOpen();
  const art = `<svg class="am-art" viewBox="0 0 64 64" aria-hidden="true"><rect class="am-o" x="14" y="14" width="36" height="36" rx="9" transform="rotate(45 32 32)"/><rect class="am-i" x="25" y="25" width="14" height="14" rx="3.5" transform="rotate(45 32 32)"/><path class="am-p" d="M32 26v12M26 32h12"/></svg>`;
  const a = test ? [["Free test coins", I.spark, 'data-act="panel" data-p="testcoins"', true], ["Receive", I.qr || I.recv, 'data-act="panel" data-p="receive"']]
    : [...(canBuy ? [["Buy", I.card, 'data-act="panel" data-p="buy"', true]] : []), ["Receive", I.recv, 'data-act="panel" data-p="receive"', !canBuy]];
  return `<section class="addm">${art}<b>${test ? "Get some test coins" : "Add money to get started"}</b>
    <span>${test ? "Test coins are free and have no value. Use them to try sending and the Safe." : canBuy ? "Buy crypto with a card, or move coins in from an exchange or another wallet." : "Move coins in from an exchange or another wallet: share your address."}</span>
    <div class="am-b">${a.map(([t, ic, at, pri]) => `<button class="btn${pri ? " primary" : ""}" ${at}>${ic}${t}</button>`).join("")}</div></section>`;
}
/** On Testnet, the one thing worth trying next, as a few words on the Safe card itself. Gone once done. */
function nextStep(w) {
  if (S.obHide || !w.ready || isMain() || isEmpty(w)) return "";
  const did = (t) => (S.activity || []).some((e) => t.includes(e.t));
  if (!(w.sav > 0)) return did(["protect"]) ? "" : "Protect some to try it";
  return did(["cancel", "withdraw", "release"]) ? "" : "Try a withdrawal";
}

// ------------------------------------------------------------------ the entrance
// Opening the wallet, home arrives in order: each section rises a few pixels and fades in, 55ms after the one before,
// on a soft ease-out. It is timed from the moment you arrived, so a redraw in the middle (balances refresh every 15s)
// carries on where it was instead of restarting. Only opacity and position move, so it stays smooth on phones.
const INTRO_MS = 420, TAB_MS = 420; // Astra: the opening is one 280 ms settle
const introLeft = () => (S.homeT0 ? performance.now() - S.homeT0 : 1e9);
const introCls = () => (introLeft() < INTRO_MS ? " intro" : "") + (S.tabT0 && performance.now() - S.tabT0 < TAB_MS ? " tab-in" : "");
const introVar = () => ` style="--ht:${-Math.round(Math.min(introLeft(), 1e6))}ms;--tt:${-Math.round(S.tabT0 ? Math.min(performance.now() - S.tabT0, 1e6) : 1e6)}ms"`;
function stageHome(root) {
  const h = root.querySelector(".home.intro, .home.tab-in"); if (!h) return;
  // The browser starts the animation when it can (the first frames after unlocking are busy). Anchor to when it really
  // started, so a redraw later lines up frame for frame instead of jumping ahead.
  // (read a frame later: asking for the animations right away forced the whole page's styles mid-render)
  const sync = (sel, key, flag, v) => { if (S[flag]) return; S[flag] = true; requestAnimationFrame(() => { const a = h.isConnected && h.querySelector(sel)?.getAnimations?.()[0]; if (!a) return;
    const used = parseFloat(h.style.getPropertyValue(v)) || 0; a.ready.then(() => { if (a.startTime != null) S[key] = a.startTime + used; }).catch(() => {}); }); };
  if (h.classList.contains("intro")) sync(":scope > .top", "homeT0", "homeSynced", "--ht");
  if (h.classList.contains("tab-in")) sync(":scope > .tab-body", "tabT0", "tabSynced", "--tt");
  let i = 0; for (const c of h.children) if (!c.classList.contains("aura")) c.style.setProperty("--i", Math.min(i++, 9));
  h.querySelectorAll(".tab-body > .list > .arow").forEach((r, j) => r.style.setProperty("--j", Math.min(j, 6)));
}
/** Safe and Search are places, like Home: they open at once and the bar stays. Anything opened from them is a page. */
const isTab = (p) => p === "vault" || p === "search" || (p === "hist" && wide()); // (on a phone Activity is a page, behind the clock on Home)
const wide = () => document.documentElement.dataset.fpDash === "1"; // the wide desktop layout has its own menu instead of the bar
const atTab = (P = S.panel) => !!P?.tab && !S.pstack?.length;
function syncTabbar() {
  const tb = document.getElementById("tb"); if (!tb) return;
  if (S.typing && !document.activeElement?.matches?.("#panel [data-srch]")) { S.typing = false; document.body.classList.remove("typing"); } // the field left with its page (iPhone says nothing then)
  const P = S.panel, el = document.getElementById("panel"), cur = P ? P.p : "home";
  // hidden on pages, under a sheet, next to a page's own button, and while the phone's keyboard is up
  const show = S.screen === "home" && !S.typing && (!P || (atTab() && !el.querySelector(":scope > .sheet, :scope > .pane:not(.pg-g) .pfoot")));
  if (show && tb.hidden && !tb.classList.contains("enter")) { tb.classList.add("back-in"); clearTimeout(tb._bi); tb._bi = setTimeout(() => tb.classList.remove("back-in"), 420); }
  // a page opening covers the bar as it arrives; from a tab, the bar sinks away with that tab
  clearTimeout(tb._go); tb.classList.remove("under", "sink"); tb.inert = !show;
  if (!show && !tb.hidden && S.pg && S.screen === "home" && !S.typing) { tb.classList.add(S.pg.kind === "home" ? "under" : "sink"); tb._go = setTimeout(() => { tb.hidden = true; tb.classList.remove("under", "sink"); }, S.pg.kind === "home" ? PG.in : 170); return; }
  tb.hidden = !show; tb.classList.toggle("over", !!P); syncMini(); syncDesk(); NT.place(); NT.wake();
  const bs = [...tb.querySelectorAll("button")], ti = bs.findIndex((b) => b.dataset.tab === cur); if (ti >= 0) tb.style.setProperty("--ti", ti);
  bs.forEach((b) => { const on = b.dataset.tab === cur; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
}
if (matchMedia("(pointer: coarse)").matches) { // a field in Search has the keyboard: the bar and Cancel trade places
  let t = 0; const set = (v) => { clearTimeout(t); t = setTimeout(() => { if (!!S.typing === v) return; S.typing = v; document.body.classList.toggle("typing", v); if (S.panel?.p === "search" && !S.panel.q) { const p = document.querySelector("#panel .pane"); if (v) p?.scrollTo({ top: 0, behavior: "instant" }); paintSearch(true); } syncTabbar(); }, v ? 0 : 140); };
  document.addEventListener("focusin", (e) => { if (e.target.matches?.("#panel [data-srch]")) set(true); });
  document.addEventListener("focusout", (e) => { if (e.target.matches?.("#panel [data-srch]")) set(false); });
}
/** What a tab looked like when you left it: the same page, at the same place, for ten minutes. */
function keepTab() { const P = S.panel; if (atTab(P)) (S.tabs ||= {})[P.p] = { P, y: $("#panel .pane")?.scrollTop || 0, at: Date.now(), sel: S.sel }; }
function openTab(p) {
  if (S.panel?.p === p && atTab()) { $("#panel .pane")?.scrollTo({ top: 0, behavior: "smooth" }); if (p === "search") $("#panel [data-srch]")?.focus({ preventScroll: true }); return; }
  pgEnd(); keepTab(); const k = S.tabs?.[p], back = k && k.sel === S.sel && Date.now() - k.at < 600_000 ? k : null;
  S.pstack = []; S.panel = back?.P || { p, step: "form", asset: "native", amount: "", to: "", tab: true }; S.panel.picking = false;
  renderPanel(true);
  const pane = $("#panel .pane"), P = S.panel;
  if (back?.y && pane) { const at = () => { if (S.panel === P && pane.isConnected) { pane.scrollTo({ top: back.y, behavior: "instant" }); pane.classList.toggle("scrolled", back.y > 6); if (p === "vault") vtSync(pane, back.y); } }; at(); requestAnimationFrame(at); }
  if (p === "hist") loadActivity();
  if (p === "vault" && back && back.y < 40 && Date.now() - back.at > 20_000) playCard($("#panel"), S.card, 200);
}
/** Back to Wallet: Home was there all along, exactly where you left it. */
function leaveTab() {
  keepTab(); const el = $("#panel"); S.panel = null; S.pstack = []; S.cardFrom = null; S.closeGen = (S.closeGen || 0) + 1; document.activeElement?.blur?.();
  el.classList.remove("in", "tabbed", "sheeted"); el.innerHTML = ""; document.body.classList.remove("stacked"); keepCard(null); guardScreen(); syncTabbar();
  requestAnimationFrame(() => { if (!S.panel && S.screen === "home" && viewSig(homeView()) !== S.homeSig) render(); });
}
/** Tapping the Safe on Home: its strip opens out into the full card, in one movement. Moves and clips only. */
function growCard(el) {
  const from = S.cardFrom; S.cardFrom = null; const card = el.querySelector(".vt-stage"); if (!from || !card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = card.getBoundingClientRect(); if (!r.width || !from.width) return;
  const k = from.width / r.width, full = r.height * k, cut = Math.max(0, full - from.height), y = CARDS[S.card].img ? CARDS[S.card].y / 100 : 0.5, top = cut * y;
  const E = { duration: 420, easing: "cubic-bezier(.2, .85, .2, 1)", fill: "backwards" };
  card.animate([{ transform: `translate(${from.left - r.left}px, ${from.top - r.top - top}px) scale(${k})`, clipPath: `inset(${top / k}px 0 ${(cut - top) / k}px 0 round 16px)` }, { transform: "none", clipPath: "inset(0 0 0 0 round 18px)" }], { ...E, id: "grow" }).effect && (card.style.transformOrigin = "0 0");
  // fresh balances arriving in these few frames wait for the end: redrawing the page now would cut the movement
  S.holdPanel = true; setTimeout(() => { S.holdPanel = false; if (S.panelDirty) { S.panelDirty = false; if (S.panel) renderPanel(); } }, 460);
  card.style.zIndex = 5; setTimeout(() => { card.style.zIndex = ""; card.style.transformOrigin = ""; }, 440);
  card.querySelector(".vt-in")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], E);
  const hero = card.parentElement; for (const e of [...hero.children, ...[...hero.parentElement.children].filter((x) => !x.contains(card) && !x.matches(".vt-hd"))]) if (e !== card) e.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { ...E, duration: 360, delay: 90 });
}

// ------------------------------------------------------------------ light on the lozenge
// A thin highlight slides across the rings as the phone tilts (or the pointer moves on a computer), and the engraved
// rosette behind the total catches that same light. Values are -1..1; idle, the light rests at the top left.
const ROSETTE = (() => { let d = ""; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; d += `<ellipse cx="110" cy="110" rx="58" ry="20" transform="rotate(${((a * 180) / Math.PI).toFixed(1)} 110 110)"/>`; } for (let r = 14; r <= 62; r += 6) d += `<circle cx="110" cy="110" r="${r}"/>`; return d; })();
const lit = () => S.lit || { x: -0.45, y: -0.55 };
function litDefs(L) {
  const px = 0.5 + L.x * 0.55, py = 0.5 + L.y * 0.55;
  return `<linearGradient id="lzsh" gradientUnits="objectBoundingBox" x1="${(px - 0.42).toFixed(3)}" y1="${(py - 0.42).toFixed(3)}" x2="${(px + 0.42).toFixed(3)}" y2="${(py + 0.42).toFixed(3)}"><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="lzgg" cx="${(0.5 + L.x * 0.32).toFixed(3)}" cy="${(0.5 + L.y * 0.32).toFixed(3)}" r=".42"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <mask id="lzgm" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="220"><rect width="220" height="220" fill="url(#lzgg)"/></mask>`;
}
let litRaf = 0;
let litAt = 0;
function setLit(x, y) {
  // Only while home is in front and the diamond is on screen; at most ~30 times a second; tiny tremors ignored.
  if (S.panel || document.hidden) return;
  const c = (v) => Math.max(-1, Math.min(1, v)), nx = c(x), ny = c(y), o = S.lit || { x: 0, y: 0 };
  if (Math.abs(nx - o.x) < .02 && Math.abs(ny - o.y) < .02) return;
  const now = performance.now(); if (now - litAt < 33) return; litAt = now;
  const z = document.querySelector(".lz"); if (z) { const r = z.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; }
  S.lit = { x: nx, y: ny };
  if (litRaf) return;
  litRaf = requestAnimationFrame(() => {
    litRaf = 0; const L = lit(), d = document.querySelector(".lz defs"); if (d) d.innerHTML = litDefs(L);
  });
}
addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && S.screen === "welcome" && !S.panel) setLit((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); }, { passive: true });
// No motion sensors: the wallet never asks for motion access and never moves with the phone.

// ------------------------------------------------------------------ money moves
// After protecting or withdrawing, a small diamond travels between the Wallet side and the Safe ring, and the ring beats.
function flyFx(kind) {
  if (document.documentElement.dataset.rot) return; // sideways: skip the flourish
  const w = document.querySelector(".home .nw .big"), z = document.querySelector(".home .hs b"); if (!w || !z) return;
  const a = w.getBoundingClientRect(), b = z.getBoundingClientRect();
  const from = { x: a.left + a.width / 2, y: a.top + a.height / 2 }, to = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  const [p0, p1] = kind === "protect" ? [from, to] : [to, from], mid = { x: (p0.x + p1.x) / 2 + 40, y: Math.min(p0.y, p1.y) - 30 };
  document.querySelectorAll(".fly-d").forEach((x) => x.remove());
  const d = document.createElement("i"); d.className = "fly-d"; (w.closest(".home") || document.body).append(d);
  setTimeout(() => d.remove(), 1100); // gone even if the phone paused the animation
  const at = (p, s) => `translate(${p.x - 7}px, ${p.y - 7}px) rotate(45deg) scale(${s})`;
  const an = d.animate([{ transform: at(p0, 0.4), opacity: 0 }, { transform: at(p0, 1), opacity: 1, offset: 0.12 }, { transform: at(mid, 1.15), offset: 0.5 }, { transform: at(p1, 0.7), opacity: 1, offset: 0.9 }, { transform: at(p1, 0.2), opacity: 0 }], { duration: 900, easing: "cubic-bezier(.5, 0, .3, 1)" });
  an.onfinish = () => { d.remove(); 
    (kind === "released" ? w : z).animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", color: "#9db0ff", offset: 0.35 }, { transform: "scale(1)" }], { duration: 650, easing: "cubic-bezier(.2, .8, .2, 1)" });
    haptic("medium"); };
}

// ------------------------------------------------------------------ sheets
// The browser's grey confirm box, replaced by a sheet from the bottom: a handle, the question, and two clear buttons.
/** A gentle sheet: the calm choice is the big button, the other is always one tap away. Resolves "safe" or "go". */
function choose({ icon = "", title, text = "", safe, go, fine = "" }) {
  return new Promise((done) => {
    const w = document.createElement("div"); w.className = "ask-w care";
    w.innerHTML = `<div class="ask-bg"></div><div class="ask" role="dialog" aria-modal="true"><i class="sheet-h"></i>${icon ? `<span class="care-ic">${icon}</span>` : ""}<b class="ask-t">${esc(trText(title, S.lang))}</b>${text}
      <button class="btn xl primary" data-safe>${esc(trText(safe, S.lang))}</button><button class="btn xl ghost" data-go>${esc(trText(go, S.lang))}</button>${fine ? `<p class="care-fine">${esc(trText(fine, S.lang))}</p>` : ""}</div>`;
    (document.querySelector(".device") || document.body).append(w); haptic();
    requestAnimationFrame(() => w.classList.add("in"));
    const end = (v) => { w.classList.remove("in"); setTimeout(() => w.remove(), 320); done(v); };
    w.querySelector("[data-safe]").onclick = () => end("safe"); w.querySelector("[data-go]").onclick = () => end("go"); w.querySelector(".ask-bg").onclick = () => end("safe");
  });
}
const careP = (t) => `<p>${esc(trText(t, S.lang))}</p>`;
// Late-night pause: between midnight and 6 AM, starting a withdrawal from the Safe first offers to sleep on it.
const isLate = () => new Date().getHours() < 6;
// Commitments (Safe v2): one-way switches written in the contract. Once on, nothing turns them off for that Safe.
const COMMIT = { tw: 1, delay: 2, limit: 4, guardian: 8, bet: 16 };
const COMMIT_LIST = [[1, "Trusted sends always wait", "Your trusted addresses lose their instant send for good. Everything leaving waits for your withdrawal delay."],
  [2, "No shorter delays", "Your withdrawal delay and rule delay can only go up."],
  [4, "No higher daily limits", "Your daily limits, for every coin, can only go down."],
  [8, "My guardian approves any loosening", "Anything looser also needs your guardian's approval, on top of the wait. Your guardian can be replaced with their approval, never removed."],
  [16, "Betting-site warning, for good", "Ecrin always warns you before a betting site connects. The warning can't be switched off."]];
const COMMIT_WAITS = 2 | 4 | 8;
/** Is this commitment on for any of your Safes? */
const committed = (bit) => openVaults().some((r) => ((r.v?.roles?.commits) || 0) & bit);
// Betting sites: a short list of the big crypto casinos plus the words they use. Only checked when you turn the warning on.
const BET_HOSTS = ["stake.com", "stake.us", "rollbit.com", "bc.game", "roobet.com", "shuffle.com", "gamdom.com", "duelbits.com", "bets.io", "sportsbet.io", "cloudbet.com", "bitstarz.com", "fortunejack.com", "bitcasino.io", "metaspins.com", "betfury.io", "betpanda.io", "wild.io", "lucky.io", "bustabit.com", "primedice.com", "winr.games"];
const isBetting = (host) => { const h = String(host || "").toLowerCase().replace(/\.+$/, "").replace(/^www\./, ""); return BET_HOSTS.some((d) => h === d || h.endsWith("." + d)) || /casino|poker|slots?\b|roulette|blackjack|sportsbook|gambl|jackpot|plinko|(^|[.-])bet(s|ting|way|fair|365|online)?([.-]|$)/.test(h); };
const I_DICE = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.1"/><circle cx="15" cy="15" r="1.1"/><circle cx="15" cy="9" r="1.1"/><circle cx="9" cy="15" r="1.1"/></svg>';
async function betCheck(host) {
  const { betWait = {} } = await local.get("betWait"), left = (betWait[host] || 0) - Date.now();
  const text = `<div class="care-host">${esc(host)}</div>` + careP(left > 0 ? `You chose to wait before connecting. ${Math.ceil(left / 60000)} min left.` : "You asked Ecrin to warn you about betting sites. Take 10 minutes before connecting? If you still want to, it'll be one tap.");
  const c = await choose({ icon: I_DICE, title: left > 0 ? "Still waiting on this one" : "This looks like a betting site", text, safe: left > 0 ? "Keep waiting" : "Wait 10 minutes", go: "Connect anyway", fine: "Betting-site warnings are on. Change it in Settings → Safety." });
  if (c === "go") return true;
  if (left <= 0) { betWait[host] = Date.now() + 600_000; await local.set({ betWait }); }
  return false;
}
function askName(title, { ok = "Save", place = "Name" } = {}) {
  return new Promise((done) => {
    const w = document.createElement("div"); w.className = "ask-w";
    w.innerHTML = `<div class="ask-bg"></div><div class="ask" role="dialog" aria-modal="true"><i class="sheet-h"></i><b class="ask-t">${esc(trText(title, S.lang))}</b>
      <input class="ask-in" maxlength="24" autocomplete="off" placeholder="${esc(trText(place, S.lang))}"/>
      <button class="btn xl primary" data-ok>${esc(trText(ok, S.lang))}</button><button class="btn xl ghost" data-no>${esc(trText("Cancel", S.lang))}</button></div>`;
    (document.querySelector(".device") || document.body).append(w); haptic();
    const inp = w.querySelector(".ask-in"); requestAnimationFrame(() => { w.classList.add("in"); setTimeout(() => inp.focus(), 250); });
    const end = (v) => { w.classList.remove("in"); setTimeout(() => w.remove(), 320); done(v); };
    const submit = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return haptic("err"); } end(v); };
    w.querySelector("[data-ok]").onclick = submit; inp.onkeydown = (e) => { if (e.key === "Enter") submit(); };
    w.querySelector("[data-no]").onclick = () => end(null); w.querySelector(".ask-bg").onclick = () => end(null);
  });
}
function ask(text, { ok = "Continue", no = "Cancel", danger = false, title = "" } = {}) {
  return new Promise((done) => {
    const w = document.createElement("div"); w.className = "ask-w";
    w.innerHTML = `<div class="ask-bg"></div><div class="ask" role="dialog" aria-modal="true"><i class="sheet-h"></i>${title ? `<b class="ask-t">${esc(trText(title, S.lang))}</b>` : ""}<p>${esc(trText(text, S.lang))}</p>
      <button class="btn xl ${danger ? "danger danger-f" : "primary"}" data-ok>${esc(trText(ok, S.lang))}</button><button class="btn xl ghost" data-no>${esc(trText(no, S.lang))}</button></div>`;
    (document.querySelector(".device") || document.body).append(w); haptic();
    requestAnimationFrame(() => w.classList.add("in"));
    const end = (v) => { w.classList.remove("in"); setTimeout(() => w.remove(), 320); done(v); };
    w.querySelector("[data-ok]").onclick = () => end(true); w.querySelector("[data-no]").onclick = () => end(false); w.querySelector(".ask-bg").onclick = () => end(false);
  });
}

// ------------------------------------------------------------------ "Saved by Ecrin"
// After a cancel: a card worth posting. Drawn on the spot in Ecrin's own type, nothing leaves the device unless you share.
// Ecrin mode is built on dark mode (white text, same contrast rules) with its own skin on top.
// Four appearances: Automatic (follows the phone or computer: Ecrin when it's dark, Light when it's light), Ecrin (deep
// navy and Ecrin blue, the default), Dark (true black, easy on OLED screens) and Light.
const SYS_LIGHT = globalThis.matchMedia?.("(prefers-color-scheme: light)");
const look = () => (S.theme === "auto" ? (SYS_LIGHT?.matches ? "light" : "ecrin") : S.theme || "ecrin");
function applyTheme() {
  const r = document.documentElement, L = look(); r.dataset.theme = L === "light" ? "light" : "dark";
  if (L === "ecrin") r.dataset.skin = "ecrin"; else delete r.dataset.skin;
  try { globalThis.Capacitor?.Plugins?.EcrinReview?.setLook?.({ look: L })?.catch?.(() => {}); } catch (_) {} // iPhone app: the app-switcher cover follows the theme
  try { if (globalThis.Capacitor?.getPlatform?.() === "android") globalThis.Capacitor.Plugins?.EcrinSecure?.setLook?.({ look: L })?.catch?.(() => {}); } catch (_) {} // Android: the next opening screen does
  syncChrome();
}
SYS_LIGHT?.addEventListener?.("change", () => { if (S.theme === "auto") applyTheme(); });
function syncChrome() {
  // keep the iPhone status-bar area and browser tint in step with the theme
  const c = { light: "#e4eaf6", ecrin: "#152c86", dark: "#12141a" }[look()] || "#152c86";
  const bb = document.getElementById("boot-bg"); if (bb) bb.textContent = `html,body{background:${c};height:100%}`;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", c));
  try { const raw = localStorage.getItem("ecrin-theme"); if (raw !== S.theme) localStorage.setItem("ecrin-theme", S.theme); } catch (_) {}
}
async function shareCard(amt) {
  try { await Promise.all(['500 46px "Unbounded"', '400 150px "Geist"', '600 50px "IBM Plex Sans"', '500 28px "IBM Plex Sans"'].map((f) => document.fonts.load(f))); } catch (_) {}
  const c = document.createElement("canvas"); c.width = 1200; c.height = 675; const x = c.getContext("2d");
  x.fillStyle = "#0c0d0f"; x.fillRect(0, 0, 1200, 675);
  let g = x.createRadialGradient(900, 330, 20, 900, 330, 520); g.addColorStop(0, "rgba(47,91,255,.42)"); g.addColorStop(.55, "rgba(47,91,255,.08)"); g.addColorStop(1, "rgba(47,91,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 1200, 675);
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); };
  // the lockup, as on the website
  x.strokeStyle = "#2F5BFF"; x.lineWidth = 3.4; rr(76, 70, 46, 46, 13); x.stroke();
  x.fillStyle = "#2F5BFF"; x.beginPath(); x.moveTo(99, 80); x.lineTo(108, 93); x.lineTo(99, 106); x.lineTo(90, 93); x.closePath(); x.fill();
  x.fillStyle = "#f3f3ef"; x.font = '500 40px "Unbounded", sans-serif'; x.textBaseline = "middle"; x.fillText("Ecrin", 138, 95);
  // the moment
  x.textBaseline = "alphabetic"; let fs = 132; do { x.font = `400 ${fs}px "Geist", sans-serif`; } while (x.measureText(amt).width > 700 && (fs -= 6) > 60); x.fillStyle = "#f3f3ef"; x.fillText(amt, 72, 330);
  x.font = '600 50px "IBM Plex Sans", sans-serif'; x.fillStyle = "#8ea4ff"; x.fillText("kept in my Safe.", 76, 400);
  x.font = '500 28px "IBM Plex Sans", sans-serif'; x.fillStyle = "#9a9da6"; x.fillText("A withdrawal was cancelled before it ever left.", 76, 460);
  x.font = '500 22px "IBM Plex Sans", sans-serif'; x.fillStyle = "#6f727a"; x.fillText("ecrinprotocol.app  ·  the on-chain Safe for your crypto", 76, 600);
  // the confirmation diamond
  x.save(); x.translate(960, 330); x.rotate(Math.PI / 4); x.shadowColor = "rgba(47,91,255,.8)"; x.shadowBlur = 60;
  x.fillStyle = "#2f5bff"; rr(-92, -92, 184, 184, 48); x.fill(); x.shadowBlur = 0; x.strokeStyle = "#7d97ff"; x.lineWidth = 4; rr(-112, -112, 224, 224, 58); x.stroke(); x.restore();
  x.strokeStyle = "#fff"; x.lineWidth = 16; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(918, 334); x.lineTo(948, 364); x.lineTo(1006, 302); x.stroke();
  return await new Promise((r) => c.toBlob(r, "image/png"));
}
async function offerShare(amt) {
  const blob = await shareCard(amt); if (!blob) return; const url = URL.createObjectURL(blob);
  const post = `Just stopped a withdrawal with @ecrinprotocol: ${amt} kept in my Safe.\n\nAn on-chain Safe where money waits before it leaves, and you can cancel. ecrinprotocol.app`;
  const w = document.createElement("div"); w.className = "ask-w";
  w.innerHTML = `<div class="ask-bg"></div><div class="ask share-s"><i class="sheet-h"></i><b class="ask-t">${esc(trText("Saved by Ecrin", S.lang))}</b><img class="sc-img" src="${url}" alt=""/>
    <button class="btn xl primary" data-x>${esc(trText("Share on X", S.lang))}</button><button class="btn xl" data-save>${esc(trText("Save image", S.lang))}</button><button class="btn xl ghost" data-no>${esc(trText("Not now", S.lang))}</button></div>`;
  (document.querySelector(".device") || document.body).append(w); requestAnimationFrame(() => w.classList.add("in"));
  const end = () => { w.classList.remove("in"); setTimeout(() => { w.remove(); URL.revokeObjectURL(url); }, 320); };
  w.querySelector(".ask-bg").onclick = end; w.querySelector("[data-no]").onclick = end;
  w.querySelector("[data-x]").onclick = () => { window.open(`https://x.com/intent/post?text=${encodeURIComponent(post)}`, "_blank"); end(); };
  w.querySelector("[data-save]").onclick = async () => {
    const file = new File([blob], "saved-by-ecrin.png", { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: post }); return end(); } } catch (_) { return; }
    const a = document.createElement("a"); a.href = url; a.download = "saved-by-ecrin.png"; a.click(); toast("Image saved", "win"); setTimeout(end, 300);
  };
}

// ------------------------------------------------------------------ kept safe
// Cancelling a withdrawal: the card confirms with a drawn check, a diamond carries the money back up into the Safe
// (which answers with a pulse), and the card folds away. Everything is on transforms and opacity; skipped with Reduce
// Motion. Resolves once it's all settled, so the page refreshes only after.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function flyHome(p0, p1) {
  const mid = { x: (p0.x + p1.x) / 2 + 80, y: (p0.y + p1.y) / 2 + 10 }, N = 16;
  const pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, u = 1 - t; return { x: u * u * p0.x + 2 * u * t * mid.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * mid.y + t * t * p1.y }; });
  const one = (delay, size, op) => { const d = document.createElement("i"); d.className = "keep-d"; document.body.append(d);
    const a = d.animate(pts.map((p, i) => { const k = i / N, sc = size * (k < .12 ? .4 + k * 5 : k > .9 ? 1 - (k - .9) * 7 : 1 + .2 * Math.sin(Math.PI * k));
      return { transform: `translate(${p.x - 8}px, ${p.y - 8}px) rotate(${45 + k * 90}deg) scale(${sc})`, opacity: k === 0 ? 0 : k === 1 ? 0 : op, offset: k }; }),
      { duration: 820, delay, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "both" });
    return a.finished.catch(() => {}).then(() => d.remove()); };
  return Promise.all([one(0, 1, 1), one(60, .72, .45), one(120, .5, .22)]);
}
async function keepFx(btn) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.rot) return false;
  const card = btn.closest(".sf-alert, .sf-w, .arow") || btn.parentElement?.parentElement; if (!card) return false;
  S.holdPanel = true;
  try { return await keepRun(btn, card); } finally { S.holdPanel = false; if (S.panelDirty) { S.panelDirty = false; renderPanel(); } }
}
async function keepRun(btn, card) {
  card.classList.add("kept-card");
  card.insertAdjacentHTML("beforeend", `<div class="kept-ov">${dcheck("sm")}<b>${trText("Kept in your Safe", S.lang)}</b></div>`);
  haptic("success"); await wait(420);
  let arrive = Promise.resolve();
  const stage = document.querySelector("#panel .sf-stage"), r = card.getBoundingClientRect();
  if (stage) { const s = stage.getBoundingClientRect();
    if (s.bottom > 40 && s.top < innerHeight - 40) arrive = flyHome({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, { x: s.left + s.width / 2, y: s.top + s.height / 2 }).then(() => {
      stage.classList.remove("kept"); void stage.offsetWidth; stage.classList.add("kept"); haptic("medium");
      stage.insertAdjacentHTML("beforeend", `<i class="kept-rip"></i><i class="kept-rip r2"></i>`); }); }
  await wait(300);
  const cs = getComputedStyle(card); card.style.overflow = "hidden";
  const fold = card.animate([{ height: `${card.offsetHeight}px`, opacity: 1, marginTop: cs.marginTop, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
    { height: "0px", opacity: 0, marginTop: "0px", marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px" }], { duration: 560, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "forwards" });
  await Promise.all([fold.finished.catch(() => {}), arrive]); await wait(1050);
  return true;
}

// ------------------------------------------------------------------ rolling digits
// When a balance changes, only the digits that changed roll into place, right to left. Plain text, no clipping tricks.
function rollDigits(el, prev) {
  const now = el.textContent; if (!prev || prev === now) return;
  const pad = Math.max(prev.length, now.length), P = prev.padStart(pad), N = now.padStart(pad);
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; let n; while ((n = walk.nextNode())) nodes.push(n);
  let i = pad - now.length;
  for (const t of nodes) {
    const frag = document.createDocumentFragment();
    for (const ch of t.textContent) {
      if (/\d/.test(ch) && P[i] !== N[i]) { const sp = document.createElement("span"); sp.className = "dg"; sp.style.setProperty("--d", `${(pad - i) * 28}ms`); sp.textContent = ch; frag.append(sp); }
      else frag.append(ch);
      i++;
    }
    t.replaceWith(frag);
  }
}

/** A small physical tap: "light" for keys, "medium" for confirms, "success" / "warning" for outcomes. */
/** Ecrin's haptic language, the same everywhere. A "select" tick when you pick something (a tab, a range, a key on
 *  the keypad, an account); "light" for opening and ordinary buttons; "medium" when you commit (Confirm, Cancel a
 *  withdrawal); "heavy" when a hold-to-confirm completes; and the system's own success / warning / error patterns for
 *  outcomes. In the app they're the phone's real haptics; on Android's browser, short tuned vibrations; on an iPhone
 *  home-screen app (no vibration in Safari), the tick of a system switch. Settings → Haptics turns them off. */
const HAPTIC = {
  select: { sel: 1, imp: "LIGHT", web: 6 }, light: { imp: "LIGHT", web: 9 }, edge: { imp: "LIGHT", web: 5 },
  medium: { imp: "MEDIUM", web: 16 }, heavy: { imp: "HEAVY", web: 26 },
  success: { note: "SUCCESS", web: [10, 55, 18] }, warning: { note: "WARNING", web: [20, 80, 20] }, error: { note: "ERROR", web: [26, 50, 26, 50, 30] },
};
const HAPTIC_RANK = { select: 0, edge: 0, light: 1, medium: 2, heavy: 3, warning: 3, error: 4, success: 4 };
function haptic(kind = "light") {
  if (S.haptics === false) return;
  const h = HAPTIC[kind] || HAPTIC.light, t = performance.now(), L = haptic.last;
  // never two at once: a stronger one may follow a weaker one at once, otherwise wait a moment (no buzzing on fast taps)
  if (L && t - L.t < (kind === "select" ? 35 : 60) && (HAPTIC_RANK[kind] ?? 1) <= (HAPTIC_RANK[L.k] ?? 1)) return;
  haptic.last = { t, k: kind };
  if (kind === "success" || kind === "warning") chime(kind);
  try {
    const H = globalThis.Capacitor?.Plugins?.Haptics;
    if (H) { if (h.note) return H.notification({ type: h.note }); if (h.sel && H.selectionChanged) { H.selectionStart?.(); H.selectionChanged(); H.selectionEnd?.(); return; } return H.impact({ style: h.imp }); }
    if (typeof navigator.vibrate === "function" && !IS_IOS) return navigator.vibrate(h.web);
    if (IS_IOS) iosTick(h.note ? 2 : 1);
  } catch (_) {}
}
const IS_IOS = /iP(hone|ad|od)/.test(globalThis.navigator?.userAgent || "") || (globalThis.navigator?.platform === "MacIntel" && globalThis.navigator?.maxTouchPoints > 1);
let IOS_SW = null;
/** iPhone Safari has no vibration, but toggling a system switch gives a real tick (iOS 17.4 and later). Works inside a
 *  tap; outcomes get a second tick a beat later, like the system's double tap. */
function iosTick(n = 1) {
  if (!IOS_SW) { const l = document.createElement("label"); l.setAttribute("aria-hidden", "true"); l.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
    const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1; l.append(i); l.addEventListener("click", (e) => e.stopPropagation()); document.body.append(l); IOS_SW = l; }
  // The tick must never take focus: the field you're typing in keeps it (and the keyboard stays up).
  const tick = () => { const a = document.activeElement; IOS_SW?.click(); if (a && a !== document.body && a !== document.activeElement && a.isConnected) a.focus({ preventScroll: true }); else if (document.activeElement === IOS_SW?.firstChild) IOS_SW.firstChild.blur(); };
  tick(); if (n > 1) setTimeout(tick, 90);
}
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-act]"); if (el?.disabled) return;
  const k = el && ACT_HAPTIC[el.dataset.act];
  if (k) haptic(k); else if (e.target.closest?.(".btn.primary, .acts button, .tk-acts button, #tb button, .sf-go, .sa-x, .sfl-x, .al-x, .sx-btn, .sz-b, .sz-pills, .sx-set, .sx-coin")) haptic("light");
}, true);
// The bottom bar floats over Home's list. On iPhone a tap on it could land on the coin row behind it instead (the bar
// sits on its own layer while the list scrolls): any tap inside the bar's area goes to the bar's button under it.
document.addEventListener("click", (e) => {
  const tb = document.getElementById("tb"); if (!tb || tb.hidden || !e.detail || tb.contains(e.target)) return;
  if (e.target.closest?.(".ask-w, [role=dialog], #ntf")) return; // a question on top of the bar keeps its own buttons
  const r = tb.getBoundingClientRect(), x = e.clientX, y = e.clientY; if (x < r.left || x > r.right || y < r.top || y > r.bottom) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const b = [...tb.querySelectorAll("button")].find((q) => { const k = q.getBoundingClientRect(); return x >= k.left - 2 && x <= k.right + 2; }); b?.click();
}, true);
// The Safe's gem catches the light as you tilt the phone. The angle you hold it at is "level" (it re-centres slowly),
// so only the tilt itself moves the light. iOS lets a page read motion only after a tap: the iPhone app grants it
// without asking; the web version on iPhone simply skips it rather than show a permission prompt.
(() => {
  const rm = matchMedia("(prefers-reduced-motion: reduce)"); let on = false, z = null, tx = 0, ty = 0, gx = 0, gy = 0, raf = 0;
  const loop = () => { const h = document.querySelector("#panel .sz-tilt"); if (!h) { raf = 0; return; }
    tx += (gx - tx) * 0.12; ty += (gy - ty) * 0.12; h.style.setProperty("--tx", tx.toFixed(3)); h.style.setProperty("--ty", ty.toFixed(3)); raf = requestAnimationFrame(loop); };
  const read = (e) => { if (e.gamma == null || rm.matches) return; z ||= { g: e.gamma, b: e.beta }; z.g += (e.gamma - z.g) * 0.01; z.b += (e.beta - z.b) * 0.01;
    gx = Math.max(-1, Math.min(1, (e.gamma - z.g) / 22)); gy = Math.max(-1, Math.min(1, (e.beta - z.b) / 22)); if (!raf && document.querySelector("#panel .sz-tilt")) raf = requestAnimationFrame(loop); };
  const start = () => { if (on) return; on = true; addEventListener("deviceorientation", read); };
  const ask = globalThis.DeviceOrientationEvent?.requestPermission;
  if (typeof ask !== "function") start();
  else if (globalThis.Capacitor?.isNativePlatform?.()) document.addEventListener("click", function once() { document.removeEventListener("click", once, true); ask.call(DeviceOrientationEvent).then((r) => { if (r === "granted") start(); }).catch(() => {}); }, true);
})();
/** Which buttons speak which way: picking is a tick, committing is firmer. Everything else that's a main action taps. */
const ACT_HAPTIC = { tab: "select", range: "select", "range-next": "select", pct: "select", "br-pct": "select", "swap-pct": "select", key: "select", speed: "select", theme: "select", "imp-mode": "select", "net-mode": "select", asset: "select", autolock: "select", "acct-switch": "select", "send-to": "select", "pick-coin": "select", "br-id": "select", "bx-net": "select", "bx-nsel": "select", "bx-fopen": "select", "dd-pick": "select", cur: "select", lang: "select", num: "select", "earn-net": "select", "rp-m": "select", "mkt-all": "select", "tour-next": "select", "tour-prev": "select", kind: "select", wn: "select", "fx-sw": "select", "br-flip": "light", "swap-flip": "light",
  "send-confirm": "medium", "cancel-w": "medium", "freeze-now": "medium", "br-go": "medium", "swap-choose": "medium", "do-withdraw": "medium", "do-stake": "medium", "do-unstake": "medium", "execute": "medium", "revoke": "medium", "ap-ok": "medium", "create-vault": "medium", "ap-no": "light" };

/** Optional sound (Settings → Sounds, off by default): two soft sine notes, quiet, no samples to load. */
let AC = null;
function chime(kind) {
  if (!S.sounds) return;
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime;
    const notes = kind === "warning" ? [[523.25, 0], [392, 0.11]] : [[659.25, 0], [987.77, 0.09]];
    for (const [f, d] of notes) { const o = AC.createOscillator(), g = AC.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.06, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45); o.connect(g).connect(AC.destination); o.start(t + d); o.stop(t + d + 0.5); }
  } catch (_) {}
}
const AURA_T0 = performance.now();
const auraT = () => `--at:${-Math.round(performance.now() - AURA_T0)}ms`;
const DIA = '<svg viewBox="0 0 24 24"><path d="M12 2.6 19.6 12 12 21.4 4.4 12z" stroke-linejoin="round"/><path class="d-in" d="M12 8.4 14.9 12 12 15.6 9.1 12z"/></svg>';
const COMPASS = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.9 8.1 13.9 13.9 8.1 15.9 10.1 10.1z" stroke-linejoin="round"/></svg>';
const TABBAR = `<div id="tb" class="tb"><nav aria-label="Main"><i class="tb-p" aria-hidden="true"></i>
      <button class="on" data-tab="home" data-act="tb-home" aria-label="Wallet"><span>${DIA}</span><b>Wallet</b></button>
      <button data-tab="vault" data-act="tb-go" data-p="vault" aria-label="Safe"><span>${I.lock}</span><b>Safe</b></button>
      <button data-tab="search" data-act="tb-go" data-p="search" aria-label="Explore"><span>${COMPASS}</span><b>Explore</b></button>
    </nav>${STORE ? "" : `<button class="tb-swap" data-act="panel" data-p="swap" aria-label="Swap">${I.swap}</button>`}</div>`;
/** Phone launch: the Ecrin mark from the opening screen turns a quarter-turn and grows into the unlock diamond,
 *  so opening the app is one continuous motion instead of a cut. Elsewhere (home after Face ID…) it simply fades up. */
function bootMorph(svg, r, root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const fly = svg.cloneNode(true); fly.removeAttribute("class");
  Object.assign(fly.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: 90, pointerEvents: "none", overflow: "visible", filter: "drop-shadow(0 0 18px rgba(47, 91, 255, .55))" });
  document.body.append(fly);
  const tile = root.querySelector(".lk-dia"), hero = tile || root.querySelector(".bs-lz"); // the password screen's diamond, or the Face ID one
  let end = "scale(1.35)";
  if (hero) {
    const h = hero.getBoundingClientRect();
    // the words and the password field glide in as the mark lands, so nothing crowds its flight
    for (const el of root.querySelectorAll(".lk-top > :not(.lk-hero), .lk-form, .lk-foot, .bs-t")) el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 400, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" });
    // the diamond's square is 144/220 of the hero; the mark's square is 26/32 of the mark
    // the opening screen's logo flies into the password screen's logo (the same tile); the Face ID diamond is turned
    // the opening screen's diamond (22/32 of its mark) grows into the password screen's (152/220 of its picture)
    const k = tile ? (tile.closest("svg").getBoundingClientRect().width * 152 / 220) / ((22 / 32) * r.width) : ((144 / 220) * h.width) / ((26 / 32) * r.width);
    end = `translate(${h.left + h.width / 2 - (r.left + r.width / 2)}px, ${h.top + h.height / 2 - (r.top + r.height / 2)}px)${tile ? "" : " rotate(45deg)"} scale(${k})`;
    (hero.closest(".lk-hero, .bs-stage") || hero).animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 260, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" });
  }
  if (!tile) fly.querySelectorAll("path, .gem-f").forEach((e) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }));
  const a = fly.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: end, opacity: 0 }], { duration: 640, easing: "cubic-bezier(.55, 0, .2, 1)", fill: "forwards" });
  a.onfinish = a.oncancel = () => fly.remove(); setTimeout(() => fly.remove(), 4000); // (safety net if the tab sleeps mid-way)
}
/** The curve a swipe finishes on: it starts at the finger's speed (a flick carries through instead of restarting)
 *  and settles without a bounce. v0 is that speed in "whole distances per second". A plain cubic-bezier on purpose:
 *  iOS didn't draw transitions using linear() spring curves (0.30.161–0.30.164), so pages popped in at the end. */
function springEase(v0 = 0, dur = 0.36) {
  const y1 = Math.max(0.6, Math.min(1, v0 * dur * 0.2)); // the curve's opening slope (y1 / x1) matches the finger
  return `cubic-bezier(.2, ${y1.toFixed(3)}, .2, 1)`;
}
function render() {
  globalThis.__pm?.("r0");
  const root = $("#root");
  root.dataset.screen = S.screen;
  if (S.screen === "home" && S.lastScreen !== "home") { S.homeT0 = performance.now(); S.homeSynced = false; } // arriving on home: the entrance plays once
  S.lastScreen = S.screen;
  if (S.screen === "home" && S.backup && !S.backup.done && !S.bkAsked) setTimeout(bkNudge, 1200); // real coins, words not checked: ask
  if (FULL) document.documentElement.dataset.fpDash = S.screen === "home" && innerWidth >= WIDE ? "1" : "";
  if (FULL) document.documentElement.dataset.fpSetup = ["welcome", "createPw", "createPhrase", "createVerify", "importPhrase", "ready"].includes(S.screen) ? "1" : "";
  const html = ({ ready: readyView, loading: () => `<div class="splash boot"><div class="boot-mark">${BOOT_MARK}</div><div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div></div>`, welcome, createPw, createPhrase, createVerify, importPhrase, unlock, home: homeView, approve: approveView })[S.screen]();
  globalThis.__pm?.("r:html");
  S.homeSig = S.screen === "home" ? viewSig(html) : null;
  const bootM = !IS_EXT && S.screen !== "loading" ? root.querySelector(".boot-mark .wm-mark") : null, bootR = bootM?.getBoundingClientRect();
  const kf = root.dataset.shown === S.screen ? keepFocus(root) : () => {};
  // Home redrawn while it's on screen (prices, balances, a tab): update it in place. Only what changed is touched, so
  // logos don't reload, the diamond keeps its animation and nothing blinks. Any other screen is drawn fresh.
  const inPlace = root.dataset.shown === "home" && S.screen === "home" && root.dataset.lang === S.lang && root.firstElementChild;
  if (inPlace) {
    const tmp = document.createElement("div"); tmp.innerHTML = html; translate(tmp, S.lang);
    const entering = root.querySelector(".home.enter"), next = root.cloneNode(false); next.append(...tmp.childNodes);
    morph(root, next); if (entering) root.querySelector(".home")?.classList.add("enter"); // the arrival cascade keeps playing
    kf(); globalThis.__pm?.("r:dom"); globalThis.__pm?.("r:tr");
  } else {
    root.dataset.shown = S.screen; root.innerHTML = html; kf(); globalThis.__pm?.("r:dom");
    if (bootR?.width) bootMorph(bootM, bootR, root);
    translate(root, S.lang); root.dataset.lang = S.lang; globalThis.__pm?.("r:tr");
  }
  if (FULL) for (const el of document.querySelectorAll(".fp-side, .fp-h")) if (el.dataset.lang !== S.lang) { translate(el, S.lang); el.dataset.lang = S.lang; }
  if (FULL) { const on = S.tour != null && S.tour < TOUR.length ? S.tour : -1; for (const e of document.querySelectorAll(".fp-ft")) e.classList.toggle("on", Number(e.dataset.ti) === on); }
  stageHome(root); globalThis.__pm?.("r:stage"); if (S.screen === "home") { if (wide()) deskFit(root); else { fitWorth(root); lineMotion(root); } } globalThis.__pm?.("r:fit"); maybeNews(); tourLive(root); globalThis.__pm?.("r:news"); const tr = root.querySelector(".tour2"); if (tr && S.tourDir) { tr.dataset.dir = S.tourDir; S.tourDir = null; }
  // The bar and the slim total live outside #root, made once, so re-renders and pages never make them blink.
  let tb = document.getElementById("tb");
  if (S.screen === "home" && !tb) { (document.querySelector(".device") || document.body).insertAdjacentHTML("beforeend", `<div id="stb" aria-hidden="true"></div><div id="mini" class="mini" inert></div>${TABBAR}`); tb = document.getElementById("tb"); translate(tb, S.lang); tb.dataset.lang = S.lang; tb.classList.add("enter"); setTimeout(() => tb.classList.remove("enter"), 1400); if (FULL) deskParts(tb.parentElement); }
  if (tb && tb.dataset.lang !== S.lang) { translate(tb, S.lang); tb.dataset.lang = S.lang; const rl = document.getElementById("rail"); if (rl) translate(rl, S.lang); }
  if (S.screen === "home") { const w = worth(), h = w.ready ? miniHTML(w) : "", m = document.getElementById("mini"); if (m._h !== h) { m.innerHTML = m._h = h; translate(m, S.lang); } }
  syncTabbar(); globalThis.__pm?.("r:after");
  const f = root.querySelector("[autofocus]"); if (f) f.focus();
  bindHolds(root);
  depth(root);
  bindChart(root); if (S.screen === "home") { bindAcctSwipe(); if (wide() && !S.panel) keepCard(root); }
  if (S.screen === "welcome") mountVault3d(root);
  if (S.screen === "approve") { const b = root.querySelector(".cx-body"); if (b && S.req?.y) b.scrollTop = S.req.y; cxCue(); } // a redraw keeps your place
  if (S.screen === "home") { scrollWatch(); S.prevPx = Object.fromEntries(Object.entries(S.prices).map(([k, v]) => [k, v?.usd])); }
  // The home arrives in a cascade once per unlock.
  // Home's first appearance this unlock is its entrance (Astra: one settle, no cascade). Balances arriving a moment
  // later used to start the old rising cascade on top of it, so everything came in twice.
  if (S.screen === "home" && !S.entered) { S.entered = true; if (S.bal && introLeft() >= INTRO_MS) root.querySelector(".home")?.classList.add("enter"); }
  if (S.screen === "home" && S.recvQ) setTimeout(playRecv, 600);
  if (S.screen === "home" && !S.wcTried) { S.wcTried = true; wcResume(); }
  // Receive's QR is made ahead, while nothing is happening, so the page opens at once
  if (S.screen === "home" && ENG?.address && !QR_MEMO.has(String(ENG.address))) { const ad = String(ENG.address); (globalThis.requestIdleCallback || ((f) => setTimeout(f, 600)))(() => { try { qrFor(ad); } catch (_) {} }); }
  if (S.screen === "home" && S.fly) { const k = S.fly; S.fly = null; setTimeout(() => { if (S.screen === "home" && !S.panel) flyFx(k); }, 320); }
  // Prices and row values: changed digits roll, and the figure warms briefly toward green or red, then settles.
  if (S.screen === "home" && !S.hide && !S.scrubbing) {
    S.pxTxt ||= {}; const num = (t) => Number(String(t).replace(/\D/g, ""));
    root.querySelectorAll("[data-pk]").forEach((el) => {
      const k = el.dataset.pk + curCode(), t = el.textContent, was = S.pxTxt[k]; S.pxTxt[k] = t;
      if (!was || was === t || !/\d/.test(t) || num(was) === num(t)) return;
      el.classList.add(num(t) > num(was) ? "tk-up" : "tk-dn"); rollDigits(el, was);
    });
  }
  // Balances roll into place like a fine mechanical counter: only the digits that changed move.
  if (!S.hide && !S.scrubbing) {
    S.rollPrev ||= {};
    for (const [key, sel] of Object.entries(ROLL_SEL)) {
      const el = root.querySelector(sel); if (!el) continue;
      const txt = el.textContent;
      if (S.rollPrev[key] && S.rollPrev[key] !== txt && /\d/.test(txt) && !el.classList.contains("sk")) rollDigits(el, S.rollPrev[key]);
      S.rollPrev[key] = txt;
    }
  }
}

/** Number roll-up: from 0 to the shown dollar total in 0.9 s, easing out. */
// Rows glide in the first time they scroll into view (once per session, so refreshes don't replay it).
function reveal(root) {
  S.rv ||= new Set();
  const sc = $("#root"), io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add("in"); S.rv.add(e.target.dataset.rk); io.unobserve(e.target); }), { root: sc, rootMargin: "0px 0px -6% 0px" });
  let n = 0;
  root.querySelectorAll(".home .tab-body .arow, .home .sscore, .home .add-tok, .home .list-h, .home .acts button").forEach((el) => {
    const k = [el.className.split(" ")[0], el.dataset.act, el.dataset.u, el.dataset.n, el.dataset.m, el.dataset.p, el.closest(".mkt") ? "m" : ""].join(":") + (el.classList.contains("list-h") ? el.textContent.slice(0, 12) : "");
    el.dataset.rk = k; if (S.rv.has(k)) return;
    el.classList.add("rv"); el.style.setProperty("--d", `${Math.min(n++, 8) * 45}ms`); io.observe(el);
  });
}
// When the big total scrolls away, the header shows it instead.
function scrollWatch() {
  const sc = $("#root"); if (sc._sw) return; sc._sw = true;
  sc.addEventListener("scroll", () => { const h = document.querySelector(".home .hero"); sc.classList.toggle("scrolled", !!h && sc.scrollTop > h.offsetTop + h.offsetHeight * 0.5); }, { passive: true });
}
// Prices refresh every 30 seconds while the home screen is open.
setInterval(() => { if (S.screen === "home" && !document.hidden && ACCT) loadPrices(); }, 30_000);
// The Safe screen keeps itself current: every 30 s while it's open (never mid-transaction)
setInterval(() => { if (document.hidden || !ACCT || S.panel?.p !== "vault" || S.panel?.step === "sending") return; Promise.allSettled([loadAll(), S.screen === "home" ? null : loadPrices()]); }, 30_000); // Home's own timer already loads prices
// Balances stay fresh while the wallet is open, so money arriving shows (and animates) within seconds:
// this network every 15 s, every network every minute, and straight away when you come back to the app.
let polls = 0;
setInterval(() => { if (S.screen !== "home" || document.hidden || !ACCT || S.panel?.step === "sending") return; polls++; refresh(); if (polls % 4 === 0) loadAll(); }, 15_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.screen === "home" && ACCT) { refresh(); loadAll(); } });
// Web app: a phone keeps a home-screen app's page alive for days, so it can run an old version long after a new one is
// live. Coming back to the app, it checks the build it's running against the server's and reloads when there's a new
// one (never in the middle of a transaction).
if (globalThis.ECRIN_WEB) {
  const src = [...document.scripts].map((x) => x.src).find((u) => /\/(wallet|demo)\.js(\?|$)/.test(u));
  const tag = () => (src ? fetch(src, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok ? (r.headers.get("etag") || r.headers.get("last-modified") || "").replace(/^W\//, "") || null : null)).catch(() => null) : Promise.resolve(null));
  let built = null; tag().then((t) => (built = t));
  const check = async () => {
    if (document.hidden || !built) return;
    const now = await tag(); if (!now || now === built) return;
    if (S.panel?.step === "sending" || Date.now() - (S.lastTx || 0) < 60_000) return;
    // Never a reload loop: at most one every 5 minutes.
    try { const last = Number(sessionStorage.getItem("ecrinReloadAt") || 0); if (Date.now() - last < 5 * 60_000) return; sessionStorage.setItem("ecrinReloadAt", String(Date.now())); } catch (_) { return; }
    location.reload();
  };
  document.addEventListener("visibilitychange", check); setInterval(check, 10 * 60_000);
}

// Rolling digits, driven by time rather than CSS transitions, so a redraw in the middle doesn't restart or cut them.
const ROLL_MS = 1100, ease = (k) => 1 - Math.pow(1 - k, 4);
function roll(key, el, prevTxt) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  S.rolls ||= {}; S.rolls[key] = { prev: prevTxt.replace(/[^\d]/g, ""), len: prevTxt.length, at: performance.now() };
  dressRoll(key, el); rollTick();
}
function dressRoll(key, el) {
  const R = S.rolls?.[key]; if (!R || el.dataset.rolled) return; el.dataset.rolled = "1";
  const digits = el.textContent.replace(/[^\d]/g, ""), off = R.prev.length - digits.length; let n = 0;
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const t of nodes) {
    if (!/\d/.test(t.nodeValue)) continue;
    const frag = document.createDocumentFragment();
    for (const ch of t.nodeValue) {
      if (!/\d/.test(ch)) { frag.append(ch); continue; }
      const i = n++, from = Number(R.prev[i + off] ?? 0), to = Number(ch);
      if (from === to && R.len === el.textContent.length) { frag.append(ch); continue; }
      const r = document.createElement("span"); r.className = "rd"; r.dataset.f = from; r.dataset.t = to; r.dataset.i = i;
      r.innerHTML = `<span class="rs">${"0123456789".split("").map((d) => `<span>${d}</span>`).join("")}</span>`; frag.append(r);
    }
    t.replaceWith(frag);
  }
}
function rollTick() {
  if (S.rollRaf) return;
  const step = () => {
    S.rollRaf = 0; let live = false;
    for (const [key, R] of Object.entries(S.rolls || {})) {
      const el = document.querySelector(ROLL_SEL[key]); if (!el) continue;
      dressRoll(key, el);
      el.querySelectorAll(".rd").forEach((r) => {
        const k = Math.max(0, Math.min(1, (performance.now() - R.at - r.dataset.i * 45) / ROLL_MS)), f = +r.dataset.f, t = +r.dataset.t;
        r.firstChild.style.transform = `translateY(${-(f + (t - f) * ease(k)) * 1.15}em)`; if (k < 1) live = true;
      });
      if (performance.now() - R.at > ROLL_MS + 600) delete S.rolls[key];
    }
    if (live) S.rollRaf = requestAnimationFrame(step);
  };
  S.rollRaf = requestAnimationFrame(step);
}
const ROLL_SEL = { total: ".home .big:not(.sk), .dw .dw-big:not(.sk)", sav: ".home .hs b, .dw .vt-sum" };
function countUp(el, from = 0) {
  const to = Number(el.textContent.replace(/[^\d.]/g, "")); if (!to && !from) return;
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 4); el.innerHTML = fig(money(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/** With more than one account: swipe the balance sideways to go to the next or previous account (the dots under the
 *  change line say where you are). The diamond follows your finger a little, then the next account slides in. */
function bindAcctSwipe() {
  if (S.swBound) return; S.swBound = true; // one set of listeners for the page: a home redraw mid-swipe can't drop it
  const SW = { x0: null, y0: 0, dx: 0, lock: null };
  const list = () => S.accts || DEF_ACCTS, idx = () => Math.max(0, list().findIndex((a) => a.id === S.sel)), mover = () => document.querySelector(".home .hero .nw");
  const reset = () => { const m = mover(); if (m) { m.style.transition = "transform .35s cubic-bezier(.2, .9, .2, 1), opacity .35s"; m.style.transform = ""; m.style.opacity = ""; } SW.x0 = null; SW.lock = null; };
  document.addEventListener("pointerdown", (e) => {
    if (S.screen !== "home" || S.panel || list().length < 2 || !e.target.closest?.(".home .hero") || (e.pointerType === "mouse" && e.button !== 0)) return;
    Object.assign(SW, { x0: e.clientX, y0: e.clientY, dx: 0, lock: null }); const m = mover(); if (m) m.style.transition = "none";
  });
  document.addEventListener("pointermove", (e) => {
    if (SW.x0 == null) return; SW.dx = e.clientX - SW.x0; const dy = e.clientY - SW.y0, i0 = idx(), n = list().length;
    if (!SW.lock && Math.hypot(SW.dx, dy) > 8) SW.lock = Math.abs(SW.dx) > Math.abs(dy) * 1.3 ? "x" : "y";
    if (SW.lock !== "x") return;
    const edge = (SW.dx > 0 && i0 === 0) || (SW.dx < 0 && i0 === n - 1), d = edge ? SW.dx * 0.25 : SW.dx * 0.6; // rubber band at either end
    const m = mover(); if (m) { m.style.transition = "none"; m.style.transform = `translateX(${d.toFixed(1)}px)`; m.style.opacity = String(Math.max(0.35, 1 - Math.abs(d) / 260)); }
  });
  const up = () => {
    if (SW.x0 == null) return; const go = SW.lock === "x" && Math.abs(SW.dx) > 64 ? (SW.dx < 0 ? 1 : -1) : 0, next = list()[idx() + go];
    if (SW.lock === "x") S.swipeClick = Date.now();
    if (!go || !next) { if (SW.lock === "x" && go) haptic("edge"); return reset(); }
    haptic("select");
    const m = mover(); if (m) { m.style.transition = "transform .22s cubic-bezier(.4, 0, 1, 1), opacity .22s"; m.style.transform = `translateX(${go * -120}%)`; m.style.opacity = "0"; }
    S.acctIn = go; SW.x0 = null; SW.lock = null; setTimeout(() => switchAccount(next.id), 200);
  };
  document.addEventListener("pointerup", up); document.addEventListener("pointercancel", reset);
  // a swipe is not a tap: the balance under your finger doesn't open Net worth
  document.addEventListener("click", (e) => { if (Date.now() - (S.swipeClick || 0) < 450 && e.target.closest?.(".home .hero")) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/** Moving along the chart shows the value at that moment in the big total, like a trading app. */
let deskAc = null;
function bindChart(root) {
  const el = root.querySelector("[data-chart]"); if (!el || !S.chart || !el.querySelector("svg")) return;
  const desk = !!S.chart.desk, lbl = desk ? root.querySelector(".dw-lbl") : null, svg = el.querySelector("svg"), big = root.querySelector(".big, .dw-big"), chg = root.querySelector("[data-chg]");
  const pin = el.querySelector(".ch-pin"), tip = el.querySelector(".ch-tip"), x = el.querySelector(".ch-x");
  const keep = { big: big?.innerHTML, chg: chg?.outerHTML, lbl: lbl?.innerHTML };
  const fmtT = (ms) => new Date(ms).toLocaleString(numLoc(), desk && S.range === "7" ? { weekday: "short", month: "short", day: "numeric", hour: "numeric" } : S.range === "1" ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", ...(S.range === "365" ? { year: "numeric" } : {}) });
  const move = (e) => {
    const r = svg.getBoundingClientRect(), k = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const { c, xy, W } = S.chart, i = Math.round(k * (c.vals.length - 1)), p = xy[i];
    S.scrubbing = true; el.classList.add("scrub");
    x.setAttribute("x1", p[0]); x.setAttribute("x2", p[0]); if (desk) { x.setAttribute("y1", p[1]); pin.classList.toggle("back", p[0] < S.chart.from); }
    pin.style.left = `${(p[0] / W) * 100}%`; pin.style.top = `${p[1]}px`;
    tip.innerHTML = `<b>${S.hide ? "•••" : money(c.vals[i])}</b>${fmtT(c.times[i])}`; tip.style.left = `${Math.max(14, Math.min(86, (p[0] / W) * 100))}%`;
    if (big && !S.hide) big.innerHTML = fig(money(c.vals[i]));
    if (lbl) lbl.innerHTML = `<span data-notr>${esc(fmtT(c.times[i]))}</span>`;
    const dd = c.vals[i] - c.vals[0], ch = (dd / (c.vals[0] || 1)) * 100;
    const cur = root.querySelector("[data-chg]"); if (cur) cur.outerHTML = deltaHTML(dd, ch, fmtT(c.times[i]), c.coinOnly);
  };
  const leave = () => { S.scrubbing = false; if (lbl) lbl.innerHTML = keep.lbl; el.classList.remove("scrub"); if (big && keep.big != null) big.innerHTML = keep.big; const cur = root.querySelector("[data-chg]"); if (cur && keep.chg) cur.outerHTML = keep.chg; };
  if (desk) {
    // On a computer the line runs behind the total: it answers only when the pointer is on it (never just near it), and
    // once picked up it follows until the pointer clearly moves away. No edge to cross back and forth, so no flicker.
    deskAc?.abort(); const ac = (deskAc = new AbortController()), o = { signal: ac.signal }, { xy, from } = S.chart; let on = false;
    const far = (e) => { const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let m = Infinity;
      for (let i = 1; i < xy.length; i++) { const [ax, ay] = xy[i - 1], [bx, by] = xy[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(ax + t * dx - px, ay + t * dy - py)); }
      return [m, px]; };
    const off = () => { if (on) { on = false; leave(); } }, touch = (e) => e.pointerType !== "mouse";
    const go = (e) => { if (!svg.isConnected) return off(); if (!on && e.target !== svg && !svg.contains(e.target)) return;
      const [d, px] = far(e); if (on ? d > (touch(e) ? 90 : 46) : d > (touch(e) ? 32 : 14) || px < from) return off(); on = true; move(e); };
    addEventListener("pointermove", go, o); svg.addEventListener("pointerdown", go, o); addEventListener("blur", off, o); document.documentElement.addEventListener("pointerleave", off, o);
    ["pointerup", "pointercancel"].forEach((ev) => addEventListener(ev, (e) => touch(e) && off(), o)); ac.signal.addEventListener("abort", off);
    return;
  }
  // Home can now update in place, so the same chart may be bound again: drop the old listeners first.
  svg.__ac?.abort(); const ac = (svg.__ac = new AbortController()), o = { signal: ac.signal };
  svg.addEventListener("pointermove", move, o); svg.addEventListener("pointerdown", move, o); ["pointerleave", "pointerup", "pointercancel"].forEach((ev) => svg.addEventListener(ev, leave, o));
}

/** Cards that catch the light: they lean toward the pointer and a sheen follows it. */
function depth(scope) {
  scope.querySelectorAll("[data-tilt]").forEach((c) => {
    if (c.__bound) return; c.__bound = true;
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", ((x - 0.5) * 10).toFixed(2) + "deg"); c.style.setProperty("--rx", ((0.5 - y) * 8).toFixed(2) + "deg");
      c.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
    c.addEventListener("pointerleave", () => { ["--rx", "--ry"].forEach((v) => c.style.setProperty(v, "0deg")); });
  });
}

const TOUR = [
  { h: "Your money, <em>in its case.</em>", p: "A Wallet for spending. A Safe for everything else.", art: "case", hue: "a" },
  { h: "Every way out <em>waits.</em>", p: "A delay you choose, and a cancel button the whole time.", art: "wait", hue: "b" },
  { h: "Scams stopped <em>before you sign.</em>", p: "Known scam sites are blocked, and every request is explained in plain words.", art: "shield", hue: "c" },
  { h: "Every coin. <em>One place.</em>", p: "Bitcoin, Ethereum, Solana and ten more networks, with one recovery phrase.", art: "every", hue: "d" },
];
// The Ecrin mark, drawn large: the case (an outlined diamond) and the gem inside it. Every welcome picture is built on it.
const T3K = (r) => [[100, 100 - r * 1.18], [100 + r, 100], [100, 100 + r * 1.18], [100 - r, 100]].map((q) => q.join(",")).join(" ");
const t3Mark = (extra = "") => `<svg class="t3-mark" viewBox="0 0 200 200" aria-hidden="true"><polygon class="t3-track" points="${T3K(62)}"/>${extra}<polygon class="t3-case" points="${T3K(62)}" pathLength="100"/><polygon class="t3-gem" points="${T3K(25)}"/></svg>`;
/** One big moment per slide, all built from the mark: the case closes around the gem; the case becomes the countdown and
 *  the withdrawal is cancelled; a scam site hits the case and is stopped; every network circles the gem. */
function tourArt(k) {
  if (k === "case") return `<div class="t3-art t3-case-art">${t3Mark()}<span class="t3-chip l">${I.card}<b>Wallet</b><small>spend now</small></span><span class="t3-chip r">${I.lock}<b>Safe</b><small>protected</small></span></div>`;
  if (k === "wait") return `<div class="t3-art t3-wait">${t3Mark(`<polygon class="t3-left" points="${T3K(62)}" pathLength="100"/>`)}
    <div class="t3-clock"><b data-tv-t>71:59:48</b><small>until it leaves</small></div>
    <div class="t3-kept">${I.check}<b>Cancelled</b><small>The money stays.</small></div>
    <span class="t3-cancel">Cancel</span></div>`;
  if (k === "shield") return `<div class="t3-art t3-shield">${t3Mark()}<span class="t3-site"><i>!</i><b>claim-airdrop.app</b></span><span class="t3-stop">${I.shield}<b>Blocked</b><small>known scam site</small></span></div>`;
  const nets = ["btcm", "ethm", "solm", "basem", "suim", "xrpm", "tronm", "bnbm", "avaxm", "arbm"].filter((x) => NETS[x]);
  return `<div class="t3-art t3-every">${t3Mark()}<div class="t3-orbit">${nets.map((x, j) => `<span style="--a:${(360 / nets.length) * j}deg">${coin(x)}</span>`).join("")}</div></div>`;
}
function tourView() {
  const i = S.tour || 0, t = TOUR[i], last = i === TOUR.length - 1;
  return `<div class="onb tour tour2 t3" data-tour="${i}" data-hue="${t.hue}">
    <div class="t3-bg" aria-hidden="true"></div>
    <div class="tour-bars t3-bars">${TOUR.map((_, j) => `<i class="${j < i ? "done" : j === i ? "on" : ""}"><b></b></i>`).join("")}</div>
    <div class="tour-top"><span class="t3-brand">Ecrin</span><button class="link" data-act="tour-skip">Skip</button></div>
    <div class="onb-art" data-i="${i}">${tourArt(t.art)}</div>
    <div class="onb-copy t3-copy"><h1>${t.h}</h1><p>${t.p}</p></div>
    <div class="onb-acts">${i ? `<button class="btn tour-back" data-act="tour-prev" aria-label="Back">${I.back}</button>` : ""}<button class="btn primary xl" data-act="tour-next">${last ? "Get started" : "Continue"}</button></div>
  </div>`;
}
// The slides play like stories: each one advances by itself after a few seconds (the bar on top fills meanwhile), a finger
// on the screen holds it, and Continue, Back or a swipe move at once. The countdown on the second slide really counts,
// and after a moment Cancel is pressed: the case refills and the money stays.
const T3_MS = 6000;
function tourLive(root) {
  const tv = root.querySelector(".t3"); if (!tv) return;
  clearTimeout(S.t3Timer); const at = S.tour;
  const arm = (ms) => { clearTimeout(S.t3Timer); S.t3Timer = setTimeout(() => { if (!tv.isConnected || S.tour !== at) return; if (S.t3Hold) return arm(600); if ((S.tour || 0) < TOUR.length - 1) { S.tourDir = "fwd"; S.tour = (S.tour || 0) + 1; render(); } }, ms); };
  if ((S.tour || 0) < TOUR.length - 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) arm(T3_MS); else tv.classList.add("t3-still");
  const c = tv.querySelector(".t3-wait"); if (!c || c.__on) return; c.__on = true;
  let left = 71 * 3600 + 59 * 60 + 48; const el = c.querySelector("[data-tv-t]"), p = (n) => String(n).padStart(2, "0");
  const tick = setInterval(() => { if (!c.isConnected) return clearInterval(tick); left--; el.textContent = `${p(Math.floor(left / 3600))}:${p(Math.floor((left % 3600) / 60))}:${p(left % 60)}`; }, 1000);
  setTimeout(() => c.isConnected && c.classList.add("press"), 2900); setTimeout(() => c.isConnected && c.classList.add("kept"), 3250);
}
for (const [ev, on] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false]]) document.addEventListener(ev, (e) => { if (on ? e.target.closest?.(".t3 .onb-art, .t3 .t3-copy, .t3-bg") : S.t3Hold) { S.t3Hold = on; document.querySelector(".t3")?.classList.toggle("held", on); } }, { passive: true });
// Swipe between slides on phones.
document.addEventListener("touchstart", (e) => { const t = e.target.closest?.(".tour2"); S.tsx = t ? e.touches[0].clientX : null; }, { passive: true });
document.addEventListener("touchend", (e) => { if (S.tsx == null) return; const dx = e.changedTouches[0].clientX - S.tsx; S.tsx = null; if (Math.abs(dx) < 50) return; const b = document.querySelector(dx < 0 ? '[data-act="tour-next"]' : '[data-act="tour-prev"]'); b?.click(); }, { passive: true });
// One question after the tour: it decides which safety steps the wallet suggests first. Nothing is turned on by itself.
const GOALS = [["savings", "Protect my savings", "From scams, drainers and stolen keys.", "shield"], ["discipline", "Help me stay in control", "Limits and pauses against impulsive trading or gambling.", "clock"], ["both", "Both", "Protection from others, and from myself.", "lock"]];
function goalView() {
  return `<div class="onb tour tour2 goal t3" data-hue="a">
    <div class="t3-bg" aria-hidden="true"></div>
    <div class="tour-top"><span class="t3-brand">Ecrin</span><button class="link" data-act="goal" data-v="skip">Skip</button></div>
    <div class="onb-copy"><span class="tour-k">One question</span><h1>What brings you to <em>Ecrin</em>?</h1><p>We'll suggest the right protections first. You can change everything later.</p></div>
    <div class="goal-l">${GOALS.map(([k, t, d, ic]) => `<button class="goal-o" data-act="goal" data-v="${k}"><span class="goal-ic">${I[ic]}</span><span><b>${t}</b><small>${d}</small></span>${I.arrow}</button>`).join("")}</div>
  </div>`;
}
/** The first thing you see: the Ecrin lozenge with an example balance, the coin rings spinning in, the Safe ring
 *  beating, and the two halves of Ecrin explained in two pills. */
function welcomeArt() {
  const seg = (cls, len, off, u) => `<rect class="lz-seg ${cls}" x="38" y="38" width="144" height="144" rx="30" pathLength="100" style="--cc:${COIN_COL[u]};stroke-dasharray:${len} ${100 - len};stroke-dashoffset:${-off};--o:${-off}"/>`;
  return `<div class="wl">
    <div class="lz-wrap wl-lz"><svg class="lz draw" style="--lt:0ms;--at:0ms" viewBox="0 0 220 220" aria-hidden="true"><defs>${litDefs(lit())}</defs>
      <g transform="rotate(45 110 110)"><rect class="lz-base" x="38" y="38" width="144" height="144" rx="30"/>
      ${seg("r0", 51, 0, "SOL")}${seg("r1", 27, 52, "ETH")}${seg("r2", 19, 80, "USDC")}
      <rect class="lz-base in" x="51" y="51" width="118" height="118" rx="24"/>
      <rect class="lz-safe" x="51" y="51" width="118" height="118" rx="24" pathLength="100" style="stroke-dasharray:64 100"/>
      <rect class="lz-sheen" x="38" y="38" width="144" height="144" rx="30"/><rect class="lz-sheen in" x="51" y="51" width="118" height="118" rx="24"/></g></svg>
      <div class="lz-in"><span class="lbl">Net worth</span><div class="big"><span class="cur">$</span>12,480<span class="dec cents">.00</span></div></div>
    </div>
    <div class="wl-pills"><span class="wl-p">${I.card}<b>Wallet</b><small>spend now</small></span><span class="wl-p safe">${I.lock}<b>Safe</b><small>72 h to leave</small></span></div>
  </div>`;
}
function welcome() {
  if (IS_EXT && !FULL && !S.stayPopup) return `<div class="onb onb-w fp-invite t3w"><div class="t3-bg" aria-hidden="true"></div>
    <div class="onb-art"><div class="t3-art t3-hello">${t3Mark()}</div></div>
    <div class="onb-copy"><h1 class="t3-name">Ecrin</h1><p>Set up takes a minute, in a full tab with room for your recovery phrase.</p></div>
    <div class="onb-acts"><button class="btn primary xl" data-act="open-full">Set up in a new tab</button><button class="link center" data-act="stay-popup">Continue here instead</button></div>
    <p class="fine">${STORE ? "Code not audited" : "Beta · not audited · starts on test networks"}</p></div>`;
  if (S.tour != null && S.tour < TOUR.length) return tourView();
  return `<div class="onb onb-w t3w"><div class="t3-bg" aria-hidden="true"></div>
    <div class="onb-art"><div class="t3-art t3-hello">${t3Mark()}</div></div>
    <div class="onb-copy"><h1 class="t3-name">Ecrin</h1><p>Self-custody, with a <em>seatbelt.</em></p></div>
    <div class="onb-acts">
      <button class="btn primary xl" data-act="start-create">Create a new wallet</button>
      <button class="btn ghost xl" data-act="start-import">I have a recovery phrase</button>
      ${globalThis.ECRIN_DEMO ? `<button class="link center" data-act="demo-quick">Skip setup: open a demo wallet ${I.arrow}</button>` : ""}
    </div>
    <p class="fine">${STORE ? "Code not audited" : "Beta · not audited · starts on test networks"}</p>
  </div>`;
}

function miniVault() {
  return `<div class="mv" data-tilt><i class="sheen"></i><svg class="mv-g" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice">${Array.from({ length: 26 }, (_, i) => `<circle cx="${330 + Math.cos(i / 2.2) * 14}" cy="${40 + Math.sin(i / 2.2) * 14}" r="${18 + i * 9}"/>`).join("")}</svg>
    <div class="mv-top"><span class="mv-mark">${LOGO}<b>ECRIN</b></span><span class="mv-lvl">Safe · 72 h</span></div>
    <div class="mv-bal"><span>Protected</span><b>12.40<small> SOL</small></b></div>
    <div class="mv-foot"><i class="dot"></i>Sealed · nothing waiting to leave</div></div>`;
}

const steps = (n) => `<div class="steps">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;

function createPw() {
  return `<div class="flow">
    <header class="fhead"><button class="ib" data-act="to-welcome" aria-label="Back">${I.back}</button>${steps(1)}<span></span></header>
    <h2>Create a password</h2><p class="sub">It unlocks Ecrin Wallet on this device. It can't recover your wallet: your recovery phrase does that.</p>
    <form class="stack" data-form="pw" novalidate>
      <label class="fld"><span>Password</span><input name="pw" type="password" autocomplete="new-password" autofocus minlength="8" required/></label>
      <div class="meter" data-meter><i></i><i></i><i></i><i></i></div>
      <label class="fld"><span>Repeat it</span><input name="pw2" type="password" autocomplete="new-password" required/></label>
      <p class="err" data-err></p>
      <button class="btn primary xl">Continue</button>
    </form>
  </div>`;
}

function createPhrase() {
  const words = S.phrase.split(" ");
  return `<div class="flow">
    <header class="fhead"><button class="ib" data-act="to-pw" aria-label="Back">${I.back}</button>${steps(2)}<span></span></header>
    <h2>Your recovery phrase</h2><p class="sub">These 12 words are your wallet. Write them on paper, in order. Anyone who has them can spend your Wallet at once; your Safe still makes them wait.</p>
    ${wordsTag("phrase")}<div class="phrase k-phrase ${S.revealed ? "shown" : ""}">${words.map((w, i) => `<span><i>${i + 1}</i>${esc(w)}</span>`).join("")}
      ${S.revealed ? "" : `<button class="reveal" data-act="reveal">${I.eye}<b>Tap to reveal</b><small>Make sure nobody can see your screen</small></button>`}</div>
    ${S.revealed ? `<button type="button" class="btn ph-copy" data-act="copy-phrase" data-src="new">${I.copy}<span>Copy the 12 words</span></button>` : ""}
    <label class="tick"><input type="checkbox" data-tick ${S.wrote ? "checked" : ""}/><span>I wrote it down somewhere safe, offline</span></label>
    <button class="btn primary xl" data-act="to-verify" ${S.revealed && S.wrote ? "" : "disabled"}>Continue</button>
    ${S.busy ? "" : `<button class="btn ghost xl later-btn ph-later" data-act="phrase-later">Later</button><p class="fine center">Your wallet works right away. Ecrin will ask you to save these words when your first coins arrive.</p>`}
  </div>`;
}

function createVerify() {
  const words = S.phrase.split(" ");
  const q = S.quiz.find((x) => !x.ok) || null;
  return `<div class="flow">
    <header class="fhead"><button class="ib" data-act="to-phrase" aria-label="Back">${I.back}</button>${steps(3)}<span></span></header>
    <h2>Check your words</h2><p class="sub">Pick the right word for each number. This proves your copy is complete.</p>
    <div class="quiz">${S.quiz.map((x) => `<span class="qz ${x.ok ? "ok" : x === q ? "now" : ""}"><i>#${x.i + 1}</i>${x.ok ? esc(words[x.i]) : "—"}</span>`).join("")}</div>
    ${q ? `<div class="choices">${q.opts.map((w) => `<button class="choice" data-act="pick" data-w="${esc(w)}">${esc(w)}</button>`).join("")}</div>` : `<div class="allset">${I.check}<b>All correct</b></div>`}
    <p class="err" data-err>${S.quizErr ? "Not that one. Check your paper." : ""}</p>
    <button class="btn primary xl" data-act="finish-create" ${q ? "disabled" : ""}>${S.busy ? "Securing…" : "Open my wallet"}</button>
    ${q && !S.busy ? `<button class="btn ghost xl later-btn" data-act="verify-later">Check later</button><p class="fine center">We'll remind you as soon as money arrives, or tomorrow. Until you check, keep your paper close.</p>` : ""}
  </div>`;
}

function importPhrase() {
  return `<div class="flow">
    <header class="fhead"><button class="ib" data-act="to-welcome" aria-label="Back">${I.back}</button><span class="ftitle">Import</span><span></span></header>
    <h2>Enter your recovery phrase</h2><p class="sub">12 or 24 words, separated by spaces. The same phrase as in Phantom or MetaMask gives the same addresses.</p>
    <form class="stack" data-form="import" novalidate>
      <div class="fld"><span>Recovery phrase</span><div class="wl-n">${[12, 24].map((n) => `<button type="button" data-act="wn" data-n="${n}" class="${(S.wn || 12) === n ? "on" : ""}">${n} words</button>`).join("")}</div>
        <div class="words">${Array.from({ length: S.wn || 12 }, (_, i) => `<label><span>${i + 1}</span><input data-w="${i}" autocomplete="off" autocapitalize="none" spellcheck="false" ${i === 0 ? "autofocus" : ""}/></label>`).join("")}</div>
        <textarea name="phrase" class="sr-only" tabindex="-1" aria-hidden="true"></textarea><p class="fine">Tip: paste the whole phrase into the first box.</p></div>
      <label class="fld"><span>New password for this device</span><input name="pw" type="password" autocomplete="new-password" minlength="8" required/></label>
      <div class="meter" data-meter><i></i><i></i><i></i><i></i></div>
      <p class="err" data-err></p>
      <button class="btn primary xl">${S.busy ? "Securing…" : "Import wallet"}</button>
    </form>
  </div>`;
}

function unlock() {
  if (S.bioBusy) {
    // Face ID: the Ecrin lozenge scans while the phone checks, then closes into a full diamond with a check.
    const ok = S.bioBusy === "ok", R = (c, x, r, k) => `<rect class="${c}" x="${x}" y="${x}" width="${220 - 2 * x}" height="${220 - 2 * x}" rx="${r}" pathLength="100"${k ? ` style="${k}"` : ""}/>`;
    document.activeElement?.blur?.(); // no keyboard behind Face ID
    const top = S.bioTop ??= Math.round(Math.max(screen.height, innerHeight) * 0.3); // fixed spot, measured once: never moves with the keyboard or system sheets
    // the same Ecrin diamond as the password screen, kept still; one soft light glides round its edge and the gem breathes
    // while the phone checks. Only rotation, scale and fade move (the phone's graphics chip draws them on its own), so it
    // stays smooth while the keys are being opened. On success the outline lights up, the gem settles, a check draws.
    const K = (r) => [[110, 110 - r * 1.18], [110 + r, 110], [110, 110 + r * 1.18], [110 - r, 110]].map((q) => q.join(",")).join(" "), D = (c, r) => `<polygon class="${c}" points="${K(r)}" pathLength="100"/>`;
    return `<div class="bio-scr bs2 bs3${ok ? " ok" : ""}" style="--bt:${top}px"><div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
      <div class="bs-stage"><svg class="lk-lz bs-lz" viewBox="0 0 220 220" aria-hidden="true"><g class="lk-dia">${D("lk-base", 76)}${D("lk-full", 76)}</g></svg>
        <span class="bs3-orbit" aria-hidden="true"><i></i></span><span class="bs3-gem" aria-hidden="true"></span>
        ${ok ? `<svg class="bs3-chk" viewBox="0 0 220 220" aria-hidden="true"><path class="bs-chk" d="M98 111l8.5 8.5L123 102" pathLength="1"/></svg>` : ""}</div>
      <p class="bs-t">${ok ? "Unlocked" : `Unlocking with ${bioName()}`}</p></div>`;
  }
  const las = S.lockInfo?.accts?.length ? S.lockInfo.accts : S.lockInfo ? DEF_ACCTS : [], la = las.find((x) => x.id === S.lockInfo?.acctSel) || las[0];
  const addr = la && S.lockInfo?.addrCache?.[la.id], tries = S.pwTries || 0;
  // The Safe's diamond: a point of light circles it while locked, speeds up while the password is checked, and the
  // diamond closes into a full outline with a check when it opens (the same motion as Face ID).
  const R = (c, x, r) => `<rect class="${c}" x="${x}" y="${x}" width="${220 - 2 * x}" height="${220 - 2 * x}" rx="${r}" pathLength="100"/>`;
  return `<div class="lock lk2">
    <div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
    <div class="lk-top">
      <div class="lk-hero" aria-hidden="true"><svg class="lk-lz" viewBox="0 0 220 220"><defs><linearGradient id="lkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b6c4ff"/><stop offset=".5" stop-color="#4b74ff"/><stop offset="1" stop-color="#00c8ff"/></linearGradient></defs>
        ${(() => { const K = (r) => [[110, 110 - r * 1.18], [110 + r, 110], [110, 110 + r * 1.18], [110 - r, 110]].map((q) => q.join(",")).join(" "), D = (c, r) => `<polygon class="${c}" points="${K(r)}" pathLength="100"/>`;
          // the Ecrin diamond, large: its outline is the track the light runs on, the gem sits inside
          return `<g class="lk-dia">${D("lk-base", 76)}${D("lk-in", 66)}${D("lk-run", 76)}${D("lk-run2", 66)}${D("lk-full", 76)}<polygon class="lk-gemc" points="${K(31)}"/></g>`; })()}</svg></div>
      <h1>Welcome back</h1>
      ${la ? `<div class="lk-acct">${acctIc(la)}<span><b>${esc(acNm(la.name))}</b>${addr ? `<small class="mono">${esc(short(addr))}</small>` : ""}</span></div>` : `<p class="sub">Unlock Ecrin Wallet</p>`}
    </div>
    <div class="lk-form">
      ${S.bio ? `<button class="btn primary xl bio-btn" data-act="bio-unlock">${I.face}Unlock with ${bioName()}</button><p class="or">or use your password</p>` : ""}
      <form class="stack" data-form="unlock" novalidate>
        <label class="lk-fld"><span class="lk-fi">${I.key}</span><input name="pw" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" ${S.bio && globalThis.ECRIN_WEB ? "" : "autofocus"} required/>
          <button type="button" class="lk-eye" data-act="pw-eye" aria-label="Show password">${I.eye}</button></label>
        <p class="lk-caps" data-caps hidden>${I.warn}Caps Lock is on</p>
        <p class="err" data-err></p>
        <button class="btn ${S.bio ? "" : "primary"} xl lk-go" data-unlock>Unlock</button>
      </form>
      ${tries >= 3 ? `<div class="lk-help">${I.shield}<span>Can't remember it? Your recovery phrase brings your wallet back with a new password.</span></div>` : ""}
    </div>
    <div class="lk-foot">
      <button class="link" data-act="forgot">Forgot your password?</button>
      <p class="lk-safe">${I.lock}Your keys never leave this device</p>
    </div>
  </div>`;
}

// ------------------------------------------------------------------ home

function totals() {
  const b = S.bal || { native: 0, usdc: 0 }, v = S.vault;
  const vn = v?.main?.balance || 0, vu = v?.usdc?.balance || 0;
  const usd = (n, a) => usdOf(n, a) ?? 0;
  return { chq: usd(b.native, "native") + usd(b.usdc, "usdc"), sav: usd(vn, "native") + usd(vu, "usdc"), b, vn, vu };
}

/** Home: whenever money is leaving a Safe, the next withdrawal with its countdown and a Cancel button right there
 *  (no need to open the Safe first: if it wasn't you, every second counts). */
/** Every withdrawal waiting to leave a Safe, on every network, soonest first. The network you're on has the freshest
 *  copy in S.vault; the others come from the last scan. */
const safePend = () => openRows().flatMap((r) => { const v = r.k === S.net && S.vault ? S.vault : r.v; if (!v?.main) return [];
  return pendIn(v, r); }).sort((x, y) => x.readyAt - y.readyAt);
/* "Did you request this?" Every withdrawal and rule change started on this device is written down as it's made. One that
   shows up without being written down here was started somewhere else: another device of yours, or someone who has your
   words. Home asks, and keeps asking until you say it was you, or cancel it. */
function engine(o) {
  const e = engine0(o), k = o.net; if (!e) return e;
  const note = async (x) => { try { await secLoad(); S.sec.mine = [...S.sec.mine, { at: Date.now(), k, ...x }].slice(-60); await secSave(); } catch (_) {} };
  if (e.request) { const f = e.request.bind(e); e.request = async (a, dest, n, ...z) => { await note({ t: "w", a, n: String(n), dest: String(dest).toLowerCase() }); return f(a, dest, n, ...z); }; }
  if (e.propose) { const f = e.propose.bind(e); e.propose = async (c, ...z) => { await note({ t: "c", c: secChange(c) }); return f(c, ...z); }; }
  return e;
}
const secChange = (c) => `${c?.kind}:${String(c?.value === true ? 1 : c?.value === false || c?.value == null ? 0 : c.value).toLowerCase()}`;
let secP = null;
const secLoad = () => (secP ||= local.get("sec").then(({ sec }) => { S.sec = { since: Date.now(), mine: [], ok: {}, ...(sec || {}) }; if (!sec) secSave(); }));
const secSave = () => local.set({ sec: { ...S.sec, ok: Object.fromEntries(Object.entries(S.sec.ok).slice(-200)) } });
function secUnknown() {
  if (!S.sec) { secLoad().then(() => { if (S.screen === "home" && !S.panel) render(); }); return []; }
  if (!Array.isArray(S.activity)) return [];
  const out = [], ok = S.sec.ok, who = curAcct()?.id ?? 0; let dirty = false;
  const known = (key, mine) => { if (ok[key]) return true; if (!mine()) return false; ok[key] = Date.now(); dirty = true; return true; };
  const near = (x, n) => { const v = Number(x.raw ?? x.amount), w = Number(n); return Math.abs(v - w) <= Math.max(1, Math.abs(w) * (isCo(x.r.k) ? 0.03 : 1e-9)); };
  for (const x of safePend()) {
    if (x.dest === undefined || x.id === undefined) continue; // kept from the last visit: read again first
    const key = `w:${who}:${pendKey(x)}${isCo(x.r.k) ? "" : `:${x.readyAt}`}`, D = Number(x.r.v?.main?.withdrawDelay) || 0, start = (x.readyAt - D) * 1000;
    if (!known(key, () => S.sec.mine.some((m) => m.t === "w" && m.k === x.r.k && String(m.a).toLowerCase() === String(x.a).toLowerCase() && m.dest === String(x.dest).toLowerCase() && near(x, m.n) && (globalThis.ECRIN_DEMO || !D || (start > m.at - 900_000 && start < m.at + 7200_000)))
      || S.activity.some((e) => e.t === "withdraw" && e.at < S.sec.since && e.k === x.r.k && (e.a || "native") === x.a && near(x, e.n))
      || (S.upgrades || []).some((u) => u.k === x.r.k && (u.items || []).some((i) => i.a === x.a && String(i.id) === String(x.id))))) out.push({ t: "w", x, key });
  }
  const groups = new Map();
  for (const row of openVaults()) for (const c of (row.k === S.net && S.vault?.main ? S.vault : row.v)?.main?.changes || []) {
    if (!c.change || c.id === undefined) continue; const key = `c:${who}:${row.k}:${c.id}:${c.readyAt}`;
    if (known(key, () => S.sec.mine.some((m) => m.t === "c" && m.k === row.k && m.c === secChange(c.change) && m.at < Date.now()))) continue;
    const g = groups.get(chKey(c.change)); if (g) { g.keys.push(key); g.list.push(`${row.k}:${c.id}`); } else groups.set(chKey(c.change), { t: "c", c, k: row.k, key, keys: [key], list: [`${row.k}:${c.id}`] });
  }
  if (dirty) secSave();
  return [...out, ...groups.values()];
}
const SEC_KIND = { SetWithdrawDelay: "Withdrawal delay change requested", SetRuleDelay: "Rule delay change requested", SetDailyLimit: "Daily limit change requested", SetLockedUntil: "Lock date change requested", SetGuardian: "Guardian change requested", AddTrusted: "New trusted address requested", RemoveTrusted: "Trusted address removal requested", SetWatcher: "Watcher change requested", SetHeir: "Heir change requested", SetRescueKey: "Rescue key change requested", SetTrustedWaits: "Trusted sends change requested", SetNoExit: "Emergency exit change requested" };
const secSub = (u) => u.t === "w" ? "Did you request this withdrawal?" : SEC_KIND[u.c.change.kind] || "A change to your Safe's rules was requested";
function secBanner(list) {
  const u = list[0];
  return `<section class="sec-b" role="alert"><div class="sec-l">${I.shield}<span><b>${u.t === "w" ? "Withdrawal to review" : "Safe rule change"}</b><small>${secSub(u)}</small></span>${list.length > 1 ? `<em>+${list.length - 1}</em>` : ""}</div>
    <div class="sec-a"><button class="btn primary" data-act="sec-review" data-k="${esc(u.key)}">Review</button><button class="btn" data-act="sec-cancel" data-k="${esc(u.key)}">Cancel</button></div></section>`;
}
/** Review: what it is, where it goes in full, how long is left. "Yes, it was me" ends the question. */
function secSheet(u) {
  const t = now() + (S.clockOff || 0), w = u.t === "w", k = w ? u.x.r.k : u.k, at = w ? u.x.readyAt : u.c.readyAt, left = at - t, v = u.c?.change?.value, L = (x) => esc(trText(x, S.lang));
  const val = w ? "" : v == null || v === 0 || v === false ? "" : /Delay$/.test(u.c.change.kind) ? delay(Number(v)) : u.c.change.kind === "SetDailyLimit" ? `${amtOn(Number(v), "native", k)} ${NETS[k].unit}` : u.c.change.kind === "SetLockedUntil" ? new Date(Number(v) * 1000).toLocaleDateString(numLoc()) : typeof v === "string" ? v : "";
  const rows = w ? [["Amount", esc(`${mask(amtOn(u.x.amount, u.x.a, k))} ${unitOfA(u.x.a, k)}`)], ["To", isOwnAddress(u.x.dest) ? L("Your Wallet") : `<span class="mono" data-notr>${esc(u.x.dest)}</span>`]] : [["Rule change", L(secSub(u))], ...(val ? [["New value", `<span${/^\w{24,}$/.test(val) ? ' class="mono"' : ""} data-notr>${esc(trText(val, S.lang))}</span>`]] : [])];
  rows.push(["Network", esc(u.keys?.length > 1 ? `${u.keys.length} ${S.lang === "fr" ? "réseaux" : "networks"}` : nname(NETS[k]))], [w ? (isCo(k) ? "Leaves in" : "Ready to release in") : "Applies in", left > 0 ? esc(trText(untilTxt(left), S.lang)) : L("Ready")]);
  return new Promise((done) => {
    const el = document.createElement("div"); el.className = "ask-w sec-w";
    el.innerHTML = `<div class="ask-bg"></div><div class="ask" role="dialog" aria-modal="true"><i class="sheet-h"></i><b class="ask-t">${L(w ? "Did you request this withdrawal?" : "Did you request this change?")}</b>
      <dl class="sec-d">${rows.map(([a, b]) => `<div><dt>${L(a)}</dt><dd>${b}</dd></div>`).join("")}</dl>
      <p>${L("If it wasn't you, cancel it now. Someone may have your recovery phrase.")}</p>
      <button class="btn xl primary" data-no>${L(w ? "Cancel the withdrawal" : "Cancel the change")}</button><button class="btn xl ghost" data-me>${L("Yes, it was me")}</button></div>`;
    (document.querySelector(".device") || document.body).append(el); haptic("light"); requestAnimationFrame(() => el.classList.add("in"));
    const end = (v) => { el.classList.remove("in"); setTimeout(() => el.remove(), 320); done(v); };
    el.querySelector("[data-no]").onclick = () => end("cancel"); el.querySelector("[data-me]").onclick = () => end("me"); el.querySelector(".ask-bg").onclick = () => end("");
  });
}
/** Cancel, asked once more first. The question stays on Home until the network has really cancelled it. */
async function secCancel(u) {
  const w = u.t === "w", what = w ? `${mask(amtOn(u.x.amount, u.x.a, u.x.r.k))} ${unitOfA(u.x.a, u.x.r.k)}` : "";
  if (!(await ask(w ? `${what} stays in your Safe.` : "Your Safe keeps the rules it has now.", { title: w ? "Cancel this withdrawal?" : "Cancel this change?", ok: w ? "Cancel the withdrawal" : "Cancel the change", no: "Go back" }))) return;
  if (w) return actions["cancel-w"]({ dataset: { n: u.x.r.k, a: u.x.a, id: String(u.x.id) } });
  const bye = toast("Cancelling the change…", "busy"); try { await rcRun({ dataset: { list: u.list.join(","), ck: chKey(u.c.change) } }, "cancelChange", "Change cancelled"); } finally { bye(); render(); }
}
function leaveBanner() {
  const unk = secUnknown(); if (unk.length) return secBanner(unk);
  // One quiet line under your account: what's leaving your Safe, when, and Cancel. The small diamond empties as the
  // wait runs out (like the Safe's own ring). Tap the line for the Safe itself.
  const pend = safePend(), x = pend[0]; if (!x) return "";
  const t = now() + (S.clockOff || 0), left = x.readyAt - t, unit = unitOfA(x.a, x.r.k);
  const v = x.r.k === S.net && S.vault ? S.vault : x.r.v, D = Number(v?.main?.withdrawDelay) || 86400, f = Math.max(0, Math.min(1, left / D));
  return `<section class="sfl" role="alert">
    <button class="sfl-main" data-act="panel" data-p="vault" aria-label="Open your Safe">
      <svg class="sfl-d" viewBox="0 0 24 24" aria-hidden="true"><rect class="sfl-b" x="5.5" y="5.5" width="13" height="13" rx="3.4" transform="rotate(45 12 12)"/><rect class="sfl-p" data-hu="${x.readyAt}" data-hd="${D}" x="5.5" y="5.5" width="13" height="13" rx="3.4" transform="rotate(45 12 12)" pathLength="100" style="stroke-dasharray:${(f * 100).toFixed(2)} 100"/></svg>
      <span class="sfl-t"><b>${amtOn(x.amount, x.a, x.r.k)} ${esc(unit)}</b> ${isCo(x.r.k) ? (left > 0 ? `leaves in <b class="cd" data-until="${x.readyAt}">${clockTxt(left)}</b>` : "ready to leave") : left > 0 ? `ready in <b class="cd" data-until="${x.readyAt}">${clockTxt(left)}</b>` : "ready to release"}</span>${pend.length > 1 ? `<em class="sfl-more">+${pend.length - 1}</em>` : ""}
    </button>
    <button class="sfl-x" data-act="cancel-w" data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}">Cancel</button>
  </section>`;
}

// ------------------------------------------------------------------ the full-screen wallet (Chrome extension, wide tab)
// Home is one open page: the total, its line running across the whole window, your coins, and your Safe on the right.
// Places (Safe, Explore, Activity, Settings) fill the page next to the slim menu; anything you do (send, swap, protect,
// a coin's page) opens in a panel on the right, with the page dimmed behind it.
const EXPAND = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>';
const SIDE_IC = '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M14.5 4.5v15"/></svg>';
const deskPlace = (P) => !!P && /^(vault|search|hist|settings|set[A-Z]\w*)$/.test(P.p);
/** The menu, the dimmed layer and the page kept behind a side panel: made once, outside what gets redrawn. */
function deskParts(box) {
  if (document.getElementById("rail")) return;
  const b = (tab, label, ic, at, cls = "") => `<button class="rl-b${cls}" ${tab ? `data-tab="${tab}"` : ""} ${at} aria-label="${label}"><span class="rl-i">${ic}</span><span class="rl-t" aria-hidden="true">${label}</span></button>`;
  box.insertAdjacentHTML("beforeend", `<nav id="rail" aria-label="Main"><button class="rl-m" data-act="tb-home" aria-label="Wallet">${MARK}</button>
    ${b("home", "Wallet", DIA, 'data-act="tb-home"')}${b("vault", "Safe", I.lock, 'data-act="tb-go" data-p="vault"')}${STORE ? "" : b("", "Swap", I.swap, 'data-act="panel" data-p="swap"')}${b("search", "Explore", COMPASS, 'data-act="tb-go" data-p="search"')}${b("hist", "Activity", I.clock, 'data-act="tb-go" data-p="hist"')}
    <i></i>${sideOk() ? b("", "Side panel", SIDE_IC, 'data-act="open-side"') : ""}${b("settings", "Settings", I.gear, 'data-act="set-nav" data-p="setSec"')}</nav><div id="under" inert aria-hidden="true"></div><div id="dwdim" data-act="dw-out" aria-hidden="true"></div>`);
  translate(document.getElementById("rail"), S.lang);
}
/** Which menu entry is lit, and whether the page is dimmed behind a side panel. */
function syncDesk() {
  if (!FULL) return; const H = document.documentElement, P = S.panel, side = wide() && P && !deskPlace(P);
  if (H.dataset.dwdim !== (side ? "1" : "")) H.dataset.dwdim = side ? "1" : "";
  const rail = document.getElementById("rail"); if (!rail) return;
  const at = !P ? "home" : deskPlace(P) ? P.p : (S.pstack || []).findLast((x) => deskPlace(x))?.p || "home", cur = /^set/.test(at) ? "settings" : at;
  rail.classList.toggle("leaving", safePend().length > 0);
  rail.querySelectorAll("[data-tab]").forEach((x) => { const on = x.dataset.tab === cur; x.classList.toggle("on", on); if (on) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
  if (!side) document.getElementById("under").replaceChildren();
}
/** Before a page is drawn: where it goes on a wide window (the whole page, a side panel, or a small menu). */
function deskMode(el, P, enter) {
  const H = document.documentElement, was = el.classList.contains("in") ? H.dataset.dwp || "" : "", m = !wide() ? "" : deskPlace(P) ? "place" : P.p === "accts" ? "menu" : P.p === "nets" ? "menu r" : "side";
  if (H.dataset.dwp !== m) H.dataset.dwp = m;
  if (was === "place" && m && m !== "place") {
    const pane = el.querySelector(".pane"), un = document.getElementById("under"), y = pane?.scrollTop || 0;
    if (pane && un) { const c = pane.cloneNode(true); c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id")); un.className = el.className; un.replaceChildren(c); c.scrollTop = y; }
    if (!enter && !pressReduced.matches) el.animate([{ opacity: 0, transform: "translateX(36px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }
}
/** Every action worth its own page, on Home's right side. */
function deskShortcuts() {
  const sc = [...(stakeNets().length ? [["Earn", I.spark, 'data-act="panel" data-p="earn"']] : []), ...(STORE ? [] : [["Buy", I.card, 'data-act="panel" data-p="buy"']]), ["Request", I.recv, 'data-act="home-req"'], ["Contacts", I.users, 'data-act="panel" data-p="contacts"'],
    ...(IS_EXT ? [["Sites", I.link, 'data-act="panel" data-p="sites"']] : []), ["Price alerts", I.bell, 'data-act="panel" data-p="alerts"']];
  return `<div class="dw-sc">${sc.map(([l, ic, a]) => `<button ${a}><span>${ic}</span>${l}</button>`).join("")}</div>`;
}
/** A coin in the wide list: what it is, how much, its line, what it's worth and its day. */
const deskRow = ({ at, ic, name, sub, cg, val, ch, pk = "", cls = "" }) => `<button class="dwr${cls}" ${at}><span class="cstack">${ic}</span><span class="dwr-t"><b>${name}</b><small>${sub}</small></span>${cg ? spark(cg) : `<span class="spark"></span>`}<span class="dwr-r"><b${pk ? ` data-pk="${pk}"` : ""}>${val}</b>${ch == null ? "" : `<small class="${ch >= 0 ? "up" : "dn"}">${ch >= 0 ? "+" : "−"}${pctTxt(Math.abs(ch), 2)}</small>`}</span></button>`;
/** Your Safe on Home's right side: the card itself, its two actions, and each withdrawal on its way out. */
function deskSafe(w, loading, conn) {
  const t = now() + (S.clockOff || 0), rows = openRows(), pend = safePend(), frozen = rows.filter((r) => r.v.main.lockedUntil > t), mine = netKeys().some(safeOpen), soon = !mine && noSafeHere(), none = !loading && !conn && !mine;
  const ready = pend.filter((x) => x.readyAt <= t && !isCo(x.r.k)), tone = frozen.length ? "ice" : ready.length ? "go" : pend.length ? "wait" : "", txt = money(w.sav || 0), len = String(txt).length, cls = S.hide ? " hid" : len > 15 ? " xxs" : len > 12 ? " xs" : len > 9 ? " sm" : "";
  const sum = conn === "none" ? "—" : loading ? "&nbsp;" : soon ? "Coming soon" : none ? "Not open yet" : S.hide ? mask("") : fig(txt);
  const inner = `<b class="vt-sum${soon || none ? " wd" : cls}${loading && conn !== "none" ? " sk" : ""}" data-notr>${soon || none ? trText(sum, S.lang) : sum}</b>${soon ? `<span class="vt-status"><span>On Mainnet after its security audit</span></span>` : none ? `<span class="vt-status"><span>It takes a minute</span></span>` : vtFacts(rows, frozen.length ? vtFact("Frozen", frozen.length > 1 ? `${frozen.length} networks` : esc(NETS[frozen[0].k].name), "st") : "")}<button class="crd-pen" data-act="panel" data-p="card" aria-label="Change the design">${I.pen}</button>`;
  const card = vtCard(inner, { tone, ring: frozen.length ? "" : ringSVG(pend.map((x) => ({ ...x, wd: x.r?.v?.main?.withdrawDelay })), t), cls: `${tone ? ` ${tone}` : ""}${len > 9 && !S.hide ? " long" : ""}`, tag: "div", act: 'data-act="panel" data-p="vault" role="button" tabindex="0" aria-label="Open your Safe"' });
  const acts = soon ? `<button class="dw-b" data-act="panel" data-p="vault">About the Safe</button>` : none ? `<button class="dw-b pri" data-act="safe-go" data-n="${S.net}" data-p="protect">${I.protect}Open my Safe</button>`
    : !netKeys().some(canSafe) ? `<button class="dw-b pri" data-act="panel" data-p="vault">Open my Safe</button><button class="dw-b" data-act="safe-pick" data-p="withdraw">Withdraw</button>`
    : `<button class="dw-b pri" data-act="safe-pick" data-n="${S.net}" data-p="protect">${I.protect}Protect</button><button class="dw-b" data-act="safe-pick" data-p="withdraw">Withdraw</button>`;
  const lv = pend.slice(0, 3).map((x) => {
    const left = x.readyAt - t, D = Number(x.r.v?.main?.withdrawDelay) || 86400, f = Math.max(0, Math.min(1, left / D)), co = isCo(x.r.k), own = x.dest === undefined ? x.own : ownAddr(x.dest), nm = !own && x.dest ? nameFor(x.r.k, String(x.dest)) : null;
    const to = own ? "<span>To your Wallet</span>" : `<span data-notr>${S.lang === "fr" ? "Vers" : "To"} ${esc(nm || (x.dest === undefined ? x.ds || "" : short(String(x.dest))))}</span>`, at = `data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}"`;
    return `<div class="dw-lv${left <= 0 && !co ? " go" : ""}"><button class="dw-lv-m" data-act="panel" data-p="vault"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18.5"/><circle class="p" cx="22" cy="22" r="18.5" pathLength="100" data-hu="${x.readyAt}" data-hd="${D}" style="stroke-dasharray:${(f * 100).toFixed(2)} 100"/><path d="M22 14.5 28 22 22 29.5 16 22z"/></svg><span><b data-notr>${mask(amtOn(x.amount, x.a, x.r.k))} ${esc(unitOfA(x.a, x.r.k))}</b><small>${to} · <span>${left <= 0 ? (co ? "Ready to leave" : "Ready to release") : co ? "Leaves in" : "Ready in"}</span></small></span>${left > 0 ? `<b class="cd" data-until="${x.readyAt}">${clockTxt(left)}</b>` : ""}</button>${left <= 0 && !co ? `<button class="dw-lv-x" data-act="panel" data-p="vault">Release</button>` : `<button class="dw-lv-x" data-act="cancel-w" ${at}>Cancel</button>`}</div>`; }).join("");
  return `${card}<div class="dw-acts two">${acts}</div>${loading ? "" : lv}${pend.length > 3 ? `<button class="dw-more" data-act="panel" data-p="vault">+${pend.length - 3}</button>` : ""}`;
}
function deskHome(w, { loading, sumWait, conn, savedAt }) {
  const unk = loading ? [] : secUnknown(), empty = isEmpty(w), dots = (S.accts || DEF_ACCTS).length > 1; void dots;
  const line = conn === "saved" ? `<button class="dw-ret" data-act="bal-retry"><span>${S.offline ? "<i>Offline</i>" : ""}${savedAt ? `<i>Saved at ${esc(savedAt)}</i>` : ""}</span><b>Retry</b></button>` : conn === "none" ? `<button class="dw-ret" data-act="bal-retry"><b>Retry</b></button>` : conn === "updating" ? `<span class="dw-upd" aria-live="polite">Updating…</span>`
    : empty ? "" : `${chip()}<span class="dw-rg" role="group">${[["1", "1D"], ["7", "1W"], ["30", "1M"], ["365", "1Y"]].map(([d, l]) => `<button data-act="range" data-d="${d}" aria-pressed="${S.range === d}">${l}</button>`).join("")}</span>`;
  const tabs = [["tokens", "Coins"], ...(S.showNfts ? [["nfts", "Collectibles"]] : []), ["activity", "Activity"]];
  return `<div class="dw${introCls()}${conn ? ` conn-${conn}` : ""}${S.hide ? " masked" : ""}"${introVar()}>
    <div class="dw-chart" data-chart aria-hidden="true">${S.dkSvg || ""}</div>
    <header class="dw-top"><button class="dw-ac" data-act="panel" data-p="accts" title="Your accounts">${acctIc(curAcct())}<b data-notr>${esc(acNm(curAcct().name))}</b>${I.chev}</button>${isMain() ? "" : `<i class="top-net" title="Test networks: these coins have no value">Testnet</i>`}
      <button class="dw-ib" data-act="tb-go" data-p="search" aria-label="Explore" title="Explore">${I.search}</button><button class="dw-ib" data-act="panel" data-p="nets" aria-label="Networks" title="Networks">${I.globe}</button><button class="dw-ib" data-act="hide" aria-label="${S.hide ? "Show" : "Hide"} balances" title="${S.hide ? "Show" : "Hide"} balances">${S.hide ? I.eyeOff : I.eye}</button></header>
    <main class="dw-l">
      ${S.err && conn !== "none" && conn !== "saved" ? `<div class="banner">${esc(S.err)}</div>` : ""}${unk.length ? secBanner(unk) : ""}${updateBanner()}
      <section class="dw-hero"><span class="dw-lbl">${conn === "saved" ? "Last balance" : "Net worth"}</span>
        <button class="dw-tot" data-act="panel" data-p="worth" aria-label="Net worth details"><span class="dw-big${sumWait && conn !== "none" ? " sk" : ""}">${conn === "none" ? "Balance unavailable" : sumWait ? "&nbsp;" : mask(fig(money(w.total)))}</span></button>
        <div class="dw-chg">${line}</div>
        <nav class="dw-acts">${[["send", "Send", I.send, " pri"], ["receive", "Receive", I.recv, ""], ...(STORE ? [] : [["swap", "Swap", I.swap, ""]])].map(([p, l, ic, c]) => `<button class="dw-b${c}" data-act="panel" data-p="${p}">${ic}${l}</button>`).join("")}</nav></section>
      ${empty ? addMoney() : ""}
      <div class="dw-tabs" role="tablist">${tabs.map(([t, l]) => `<button role="tab" data-act="tab" data-t="${t}" aria-selected="${S.tab === t}">${l}</button>`).join("")}</div>
      <div class="tab-body">${S.tab === "activity" ? activityList() : S.tab === "nfts" && S.showNfts ? nftGrid() : tokenList(w)}</div>
      ${S.tab === "tokens" && !loading ? marketList() : ""}
    </main>
    <aside class="dw-r">${deskSafe(w, loading, conn)}${rampCard()}${backupCard()}${stakedCard()}${deskShortcuts()}</aside>
  </div>`;
}
/** The change line keeps the width of its longest value on this range, so 1D 1W 1M 1Y never move while you read the chart. */
function deskRoom(dw) {
  const row = dw.querySelector(".dw-chg"), now = row?.querySelector("[data-chg]"), c = now && !S.hide ? chartData() : null; if (!c || !now.childElementCount && !now.textContent) return;
  const key = [S.range, S.lang, S.cur, c.vals[0], c.vals[c.vals.length - 1]].join();
  if (S.dkRoom?.key !== key) {
    const t = document.createElement("div"); t.className = "dw-ghost"; const all = c.vals.map((v) => { const d = v - c.vals[0]; return deltaHTML(d, (d / (c.vals[0] || 1)) * 100, "", c.coinOnly); });
    t.innerHTML = all.reduce((a, b) => (b.length > a.length ? b : a)).replace(" data-chg", ""); row.append(t); S.dkRoom = { key, w: Math.ceil(t.firstElementChild.getBoundingClientRect().width) }; t.remove();
  }
  row.style.setProperty("--dcw", `${S.dkRoom.w}px`);
}
/** After Home is drawn: the total is as large as its place allows, and the line is traced to this window. The line stays
 *  true to the numbers (low is low, high is high); only its band changes, so it never runs behind the Safe card, and it
 *  goes quiet where it passes behind the total. */
function deskFit(root) {
  const dw = root.querySelector(".dw"), box = dw?.querySelector(".dw-chart"); if (!box) return;
  const big = dw.querySelector(".dw-big"), hold = big.parentElement;
  big.style.fontSize = ""; const room = hold.parentElement.clientWidth, need = big.scrollWidth; if (need > room) big.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(big).fontSize) * room) / need)}px`;
  const o = dw.getBoundingClientRect(), at = (sel) => { const r = dw.querySelector(sel)?.getBoundingClientRect(); return r && { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }; };
  deskRoom(dw); const W = Math.round(o.width), tabs = at(".dw-tabs"), card = at(".vt-stage"), act = at(".dw-acts"), tot = at(".dw-big"), chg = at(".dw-chg"), top = at(".dw-top"), c = chartData();
  const good = c && !c.coinOnly && !c.flat && !S.hide && Math.max(...c.vals) > 0, key = good ? [W, tabs.t, card.t, card.l, tot.r, act.t, S.range, c.vals[0], c.vals[c.vals.length - 1], c.vals.length, S.theme].map((x) => (typeof x === "number" ? x.toFixed(1) : x)).join() : "";
  if (key === S.dkKey && box.firstElementChild) return; S.dkKey = key;
  if (!good) { S.dkSvg = ""; S.chart = null; if (box.firstChild) box.replaceChildren(); return; }
  const lo = Math.min(...c.vals), hi = Math.max(...c.vals), span = hi - lo || 1, sm = smoothVals(c.vals).map((v) => (v - lo) / span), n = sm.length, H = Math.round(tabs.t + 90);
  const end = card.t - 24, yTop = Math.round(Math.max(top.b + 34, Math.min(at(".dw-lbl").t, end - 60))), x = (i) => (i / (n - 1)) * W; let yLow = tabs.t - 26;
  for (let i = 0; i < n; i++) if (x(i) > card.l - 30 && sm[i] < 1) yLow = Math.min(yLow, yTop + (end - yTop) / (1 - sm[i]));
  const xy = sm.map((v, i) => [x(i), yTop + (1 - v) * (Math.max(yLow, yTop + 60) - yTop)]), d = curvePath(xy);
  const edge = Math.max(tot.r, chg.r, act.r) + 16, behind = xy.some(([a, b]) => a < edge && b < act.b + 6 && b > tot.t - 10), stop = (k, o2) => `<stop offset="${Math.min(1, Math.max(0, k)).toFixed(4)}" stop-opacity="${o2}"/>`;
  const fade = behind ? stop(0, 0) + stop(0.1, 0.16) + stop(edge / W, 0.2) + stop(edge / W + 0.09, 1) : stop(0, 0) + stop(0.12, 0.8) + stop(0.5, 1);
  S.chart = { c, xy, W, desk: true, from: behind ? edge : 0 };
  S.dkSvg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none"><defs><linearGradient id="dwa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="dwa0"/><stop offset=".55" class="dwa1"/><stop offset="1" class="dwa2"/></linearGradient><linearGradient id="dwl" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0" class="dwl">${fade}</linearGradient></defs><path class="dw-area" d="${d}L${W},${H}L0,${H}Z" fill="url(#dwa)"/><path class="dw-ln" d="${d}" stroke="url(#dwl)"/><line class="ch-x" x1="0" x2="0" y1="${yTop - 20}" y2="${H}"/></svg><i class="ch-pin"></i><span class="ch-tip"></span>`;
  box.innerHTML = S.dkSvg; bindChart(root);
}
/** Everything that happened, as its own place. */
const histView = () => `${phead("Activity")}<div class="dw-hist">${activityList()}</div>`;
/** Settings on a wide window: the sections stay on the left, the one you're reading is on the right. */
const SET_NAV = () => [["setSec", I.shield, "Security"], ["setAcc", I.users, "Accounts & apps"], ...(STORE ? [] : [["setNet", I.nodes, "Networks"]]), ["setPref", I.sort, "Preferences"], ["setLook", I.spark, "Appearance"], ["setHelp", I.help, "Help & about"]];
function deskSettings(body, p) {
  const st = (S.pstack || []).filter((x) => /^set/.test(x.p)), nav = SET_NAV(), keys = nav.map(([k]) => k), cur = keys.includes(p) ? p : [...st].reverse().find((x) => keys.includes(x.p))?.p || "setSec", root = keys.includes(p) && !st.some((x) => x.p !== "settings");
  return `<div class="dw-set"><nav class="dw-set-l" aria-label="Settings"><h1>Settings</h1>${nav.map(([k, ic, l]) => `<button class="${k === cur ? "on" : ""}" data-act="set-nav" data-p="${k}" ${k === cur ? 'aria-current="page"' : ""}><span>${ic}</span>${l}</button>`).join("")}<small class="dw-ver">Version ${VERSION} · beta · not audited</small></nav><section class="dw-set-r${root ? " root" : ""}">${body}</section></div>`;
}

/** Each account's total, as last seen on its home screen (per Mainnet / Testnet), for the "All wallets" line. */
const totKey = () => `tot:${S.mode || DEFAULT_MODE}`;
async function loadTots() { const k = totKey(); if (S.totsK === k) return S.tots; S.tots = (await local.get(k))[k] || {}; S.totsK = k; return S.tots; }
async function recordTotal() {
  const w = worth(), id = curAcct()?.id; if (!w.ready || !w.all || !S.extra || S.extraPart || pxPending(w).length || !id || !Object.keys(S.prices || {}).length) return;
  await loadTots(); const prev = S.tots[id];
  if (prev && Math.abs(prev.usd - w.total) < 0.005 && Date.now() - prev.at < 600_000) return;
  S.tots[id] = { usd: w.total, at: Date.now() }; local.set({ [totKey()]: S.tots });
}
/** No price known yet (none saved from the last day, the first answer still on its way): a total now would count only the
 *  dollars and leave out every other coin, so it waits. Never longer than the first answer, or 6 seconds. */
const pricesWait = (w) => (!S.pxDone && w.items.some((i) => i.usd == null && i.cg) && !Object.values(S.prices || {}).some((p) => p?.usd)) || (Date.now() < (S.tokTill || 0) && ((isMain() && !globalThis.ECRIN_DEMO && (!S.extra || S.extraPart)) || pxPending(w).length > 0));
/** Opening an account: its total waits for its tokens and their prices (kept from the last visit, so usually at once),
 *  6 seconds at most. */
function tokWait() { S.tokTill = Date.now() + 6000; setTimeout(() => { if (S.screen === "home" && Date.now() >= S.tokTill) bgDraw("root", () => S.screen === "home" && render()); }, 6050); }
const pricesDone = () => { if (S.pxDone) return; S.pxDone = true; if (S.screen === "home") bgDraw("root", () => S.screen === "home" && render()); };
function homeView() {
  queueMicrotask(() => recordTotal().catch(() => {}));
  const N = NETS[S.net], e = ENG, w = worth(), loading = !w.ready, sumWait = loading || pricesWait(w);
  const addr = e?.address || "";
  const acIn = S.acctIn ? ` acct-in${S.acctIn > 0 ? " from-r" : " from-l"}` : ""; S.acctIn = 0;
  // The balance is never guessed: while a read fails it says so. A short failure shows "Updating…"; a long one (15 s)
  // or no connection shows the last verified balance with its time and network, or "Balance unavailable" if there's
  // none. Never a zero standing in for a balance we couldn't read.
  const stale = S.offline || S.errLong, conn = stale ? (loading ? "none" : "saved") : S.errSince ? "updating" : "";
  const short = (document.getElementById("root")?.clientHeight || innerHeight) <= 640; // small phones: tighter spacing above the coins
  const savedAt = S.balAt ? new Date(S.balAt).toLocaleTimeString(numLoc(), { hour: "numeric", minute: "2-digit" }) : "";
  const heroIn = conn === "none" ? `<div class="lz-un"><b>Balance unavailable</b><button class="btn sm ghost" data-act="bal-retry">Retry</button></div>`
    : "";
  // The last balance keeps the number exactly where it was: only the label and the line under it change.
  const chipEl = conn === "saved" ? `<button class="lz-chg plain lz-ret" data-act="bal-retry"><span>${S.offline ? "<i>Offline</i>" : ""}${savedAt ? `<i>Saved at ${esc(savedAt)}</i>` : ""}</span><b>Retry</b></button>` : conn === "updating" ? `<div class="lz-chg plain lz-upd" aria-live="polite">Updating…</div>` : conn ? "" : `<button class="lz-chg plain" data-act="range-next" aria-label="Change period">${chip()}</button>`;
  if (wide()) return deskHome(w, { loading, sumWait, conn, savedAt, stale });
  return `<div class="home${introCls()}${acIn}${conn ? ` conn-${conn}` : ""}${short ? " short" : ""}${S.hide ? " masked" : ""}"${introVar()}><div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i><i class="a4"></i></div>
    <header class="top">
      <button class="acct" data-act="panel" data-p="accts" title="Your accounts">${acctIc(curAcct())}<span class="acct-n">${esc(acNm(curAcct().name))}</span><span class="top-total">${sumWait ? "" : mask(money(w.total))}</span>${I.chev}</button>
      <div class="top-r">
        ${isMain() ? "" : `<i class="top-net" title="Test networks: these coins have no value">Testnet</i>`}
        ${IS_EXT && !FULL ? `<button class="ib" data-act="open-full" aria-label="Open full screen" title="Full screen">${EXPAND}</button>` : ""}
        <button class="ib" data-act="panel" data-p="nets" aria-label="Networks" title="Networks">${I.globe}</button>
        <button class="ib" data-act="panel" data-p="hist" aria-label="Activity" title="Activity">${I.clock}</button>
        <button class="ib" data-act="settings" aria-label="Settings">${I.gear}</button>
      </div>
    </header>
    ${S.err && conn !== "none" && conn !== "saved" ? `<div class="banner">${esc(S.err)}</div>` : ""}${"" /* once the balance itself says unavailable or shows the saved one, the banner would only repeat it */}
    ${loading ? "" : leaveBanner()}
    ${updateBanner()}
    <section class="hero"><svg class="hero-g" viewBox="0 0 360 230" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<ellipse cx="${180 + Math.sin(i / 2.6) * 6}" cy="${-10 + Math.cos(i / 2.6) * 4}" rx="${40 + i * 9}" ry="${22 + i * 6.2}"/>`).join("")}</svg>
      ${heroIn || `<div class="nw">
        <div class="nw-in" data-act="panel" data-p="worth" role="button" tabindex="0" aria-label="Net worth details">
          <div class="hero-l"><span class="lbl">${conn === "saved" ? "Last balance" : "Net worth"}</span><button class="eye" data-act="hide" aria-label="${S.hide ? "Show" : "Hide"} balances">${S.hide ? I.eyeOff : I.eye}</button></div>
          <div class="big${sumWait ? " sk" : ""}">${sumWait ? "&nbsp;" : mask(fig(money(w.total)))}</div>
          ${worthLine(w, sumWait, conn)}
        </div>
      </div>`}
      ${chipEl}
      ${(S.accts || DEF_ACCTS).length > 1 ? `<div class="acc-dots" aria-label="Account ${(S.accts || DEF_ACCTS).findIndex((a) => a.id === S.sel) + 1} of ${(S.accts || DEF_ACCTS).length}. Swipe the balance to change">${(S.accts || DEF_ACCTS).slice(0, 8).map((a) => `<i class="${a.id === S.sel ? "on" : ""}"></i>`).join("")}</div>` : ""}
    </section>
    <nav class="hx-acts" aria-label="Main actions">
      ${[["send", "Send", I.send], ["receive", "Receive", I.recv], ...(STORE ? [] : [["swap", "Swap", I.swap]])].map(([p, l, ic]) => `<button data-act="panel" data-p="${p}">${ic}<span>${l}</span></button>`).join("")}
    </nav>
    ${isEmpty(w) ? addMoney() : homeSafe(w, sumWait, conn)}
    ${backupCard()}
    ${stakedCard()}
    ${rampCard()}
    ${S.showNfts ? `<div class="hx-tabs" role="tablist">${[["tokens", "Coins"], ["nfts", "Collectibles"]].map(([t, l]) => `<button role="tab" data-act="tab" data-t="${t}" aria-selected="${(S.tab === "nfts" ? "nfts" : "tokens") === t}">${l}</button>`).join("")}</div>`
      : `<button class="hx-h" data-act="panel" data-p="worth"${w.total ? "" : " disabled"}><b>Coins</b>${w.total ? I.arrow : ""}</button>`}
    <div class="tab-body">${S.tab === "nfts" && S.showNfts ? nftGrid() : tokenList(w)}</div>
    ${S.tab !== "nfts" && !loading ? homeMore() : ""}
  </div>`;
}

// ------------------------------------------------------------------ net worth at the top of Home
// One colour per coin, whatever network it sits on (USDC on Solana and on Base is one USDC). Picked from each coin's
// own brand and kept apart from each other on the dark background.
// Ecrin's own palette: every coin a shade of blue or grey, far enough apart to tell on the diamond, readable on dark and
// light. Tron keeps its red. The diamond, the bubble by each name and the Activity rows all use these.
const COIN_COL = { BTC: "#f7931a", ETH: "#8c8cff", SOL: "#c46bff", USDC: "#2f8bff", USDT: "#26b38a", POL: "#e07bff", BNB: "#f3c623", AVAX: "#ff6060", TRX: "#ff5c9a", HYPE: "#5fe0cc", SUI: "#4fc3ff", XRP: "#c3ccdb", LINK: "#5b7cff", UNI: "#ff4fa8", EURC: "#6aa5ff" };
const cdot = (u) => `<i class="cdot" style="--cc:${COIN_COL[u] || "#9aa0b4"}"></i>`;
function lozShares(w) {
  const by = {}; for (const i of [...w.items, ...w.toks.filter((x) => x.on)]) if (i.usd) by[i.unit] = (by[i.unit] || 0) + i.usd;
  const tot = Object.values(by).reduce((a, b) => a + b, 0);
  return tot ? Object.entries(by).sort((a, b) => b[1] - a[1]).map(([u, v]) => ({ u, f: v / tot })) : [];
}
/** Your Safe card on Home, cut to a strip: what it holds, one tap from the Safe. */
function homeSafe(w, loading, conn) {
  const out = (S.all || []).filter((x) => x.ok).flatMap((x) => { const v = x.k === S.net && S.vault !== undefined ? S.vault : x.v || x.sv; return v?.main ? pendIn(v, x).map((p) => ({ ...p, wd: v.main.withdrawDelay })) : []; }).filter((p) => p.readyAt != null), t = now() + (S.clockOff || 0), rd = out.filter((p) => p.readyAt <= t).length;
  const next = loading || conn || out.length || !(w.sav > 0) ? "" : nextStep(w) /* nothing in it yet: the Protect button beside it says it */, note = loading || conn === "none" ? "" : rd ? "Ready to release" : out.length ? "Withdrawal waiting" : "";
  // the delay your Safe keeps, when it's the same everywhere (each network has its own)
  const dl = [...new Set((S.all || []).filter((x) => x.ok).map((x) => (x.k === S.net && S.vault !== undefined ? S.vault : x.v || x.sv)?.main?.withdrawDelay).filter((d) => d > 0))], wait = !note && !next && !loading && dl.length === 1 ? delay(dl[0]) : "";
  return `<div class="hs-w${cardLight(S.card) ? " lt" : ""}"><button class="hs crd${cardLight(S.card) ? " lt" : ""}${CARDS[S.card].img ? " im" : ""}${out.length ? (rd ? " go" : " wait") : ""}" data-act="panel" data-p="vault" style="${cardVars(S.card)}">${cardFace(S.card, "h", { tone: out.length && !rd ? "wait" : "", small: true })}${ringSVG(out, t)}<span class="hs-t"><small>${I.lock}${note ? `<em>${note}</em>` : `<span>Safe</span>`}${note ? "" : next ? `<i class="nx"> · <span>${next}</span></i>` : wait ? ` · <span>${wait} delay</span>` : ""}</small><b class="${loading && conn !== "none" ? "sk" : ""}">${conn === "none" ? "—" : loading ? "&nbsp;" : mask(fig(money(w.sav)))}</b></span></button><button class="hs-p" data-act="panel" data-p="protect">${I.protect}<span>Protect</span></button></div>`;
}
/** While a withdrawal waits, the card's edge fills with the time already passed (the next one due); full once it's ready. */
function ringSVG(list, t) {
  const p = list.filter((x) => x.readyAt != null && Number(x.wd) > 0).sort((a, b) => a.readyAt - b.readyAt)[0]; if (!p) return "";
  const f = Math.max(0.02, Math.min(1, 1 - (p.readyAt - t) / Number(p.wd)));
  return `<svg class="crd-ring" aria-hidden="true"><rect pathLength="100" style="--f:${(f * 100).toFixed(1)}"/></svg>`;
}
/** What your money is made of: one fine line under the total, each coin's share in its colour. Flat when balances are
 *  hidden (the split would say too much) or there's nothing yet. While balances are still arriving it stays one quiet
 *  neutral line with a soft light travelling along it, no colours; once they're in, the colours draw themselves once
 *  (lineMotion). A network that answers too slowly doesn't hold them back. */
function worthLine(w, loading, conn) {
  const wait = !S.lnOk && !conn && (loading || !S.all || (S.allWait ? [...S.allWait].some((k) => !S.allSlow?.has(k)) : !!S.all.some((r) => r.snap))); // (saved balances show first, the live ones follow)
  if (!loading && !wait) S.lnOk = true;
  const live = loading ? [] : lozShares(w).filter((x) => x.f >= 0.004), sh = S.hide || wait ? [] : live;
  if (!S.hide) S.lnSh = sh;
  return `<div class="nw-line${sh.length ? "" : " flat"}${wait ? " wait" : ""}" aria-hidden="true"><u></u>${sh.map(({ u, f }) => `<i data-u="${u}" style="--cc:${COIN_COL[u] || "#9aa0b4"};flex:${f.toFixed(4)} 1 0"></i>`).join("")}</div>`;
}
/** Moves the line after a redraw. Transforms only, so it stays smooth while the wallet is busy loading. */
let lnWas = null, lnGlow = null;
const lnBase = (el) => getComputedStyle(el).getPropertyValue("--line").trim() || "transparent";
function lineMotion(root) {
  const el = root.querySelector(".nw-line"); if (!el) return;
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches, glow = el.querySelector("u"), wait = el.classList.contains("wait");
  if (lnGlow && lnGlow.effect?.target !== glow) { lnGlow.cancel(); lnGlow = null; }
  if (wait && !lnGlow && !rm) {
    const a = lnGlow = glow.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(200%)" }], { duration: 1700, iterations: Infinity, easing: "cubic-bezier(.45, 0, .55, 1)" });
    a.onfinish = () => { if (lnGlow === a) lnGlow = null; };
  } else if (!wait && lnGlow && lnGlow.effect.getTiming().iterations === Infinity) { // the light finishes its pass, never cut halfway
    lnGlow.effect.updateTiming({ iterations: (lnGlow.effect.getComputedTiming().currentIteration || 0) + 1 });
  }
  let x = 0; const now = {}; for (const s of S.hide ? [] : S.lnSh || []) { now[s.u] = { x, f: s.f }; x += s.f; }
  const was = lnWas, segs = [...el.querySelectorAll("i")]; lnWas = now;
  if (rm || !segs.length) return;
  const T = { duration: 620, easing: "cubic-bezier(.2, .75, .25, 1)", fill: "backwards" };
  if (!was || !Object.keys(was).length) { // the quiet line fades as the colours cover it
    el.animate([{ backgroundColor: lnBase(el) }, { backgroundColor: lnBase(el), offset: 0.6 }, { backgroundColor: "transparent" }], { duration: 1200 });
    // first time: drawn from the left, one coin after the other
    const D = 700; for (const e of segs) { const n = now[e.dataset.u]; if (n) e.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { ...T, duration: Math.max(160, n.f * D), delay: n.x * D, easing: segs.length > 1 ? "linear" : T.easing }); }
    return;
  }
  for (const e of segs) {
    const n = now[e.dataset.u], o = was[e.dataset.u]; if (!n || (o && Math.abs(o.x - n.x) + Math.abs(o.f - n.f) < 0.004)) continue;
    e.animate([{ transform: o ? `translateX(${(((o.x - n.x) / n.f) * 100).toFixed(1)}%) scaleX(${(o.f / n.f).toFixed(3)})` : "scaleX(0)" }, { transform: "none" }], T);
  }
}
/** The total is as large as it can be and always on one line: a long amount gets smaller, never cut. The size is worked
 *  out from the number's own width once, so a redraw or a rolling digit never measures the page twice. */
const nwFit = new Map(); let nwW = 0; addEventListener("resize", () => { nwW = 0; }); // reading the window's width is itself a measure
function fitWorth(root) {
  const big = root.querySelector(".home .nw .big:not(.sk)"), box = big?.parentElement; if (!big || !box) return;
  const len = big.textContent.replace(/\d/g, "0"), key = `${len}|${(nwW ||= innerWidth)}|${document.documentElement.dataset.numFace || ""}`;
  let f = nwFit.get(key);
  if (!f) {
    const base = nwW < 380 ? 50 : 56;
    // Most amounts plainly fit (a digit is .6 of the type size, the cents are smaller): only a long one is worth measuring,
    // because measuring makes the browser lay the whole page out in the middle of a tab change.
    const room = Math.min(nwW, 430) - 48;
    const cut = len.search(/[.,\s]0{1,2}\D*$/), main = cut > 0 ? len.slice(0, cut) : len, em = (t) => [...t].reduce((a, c) => a + (c === "0" ? 0.62 : /[.,'’\s]/.test(c) ? 0.62 * 0.6 : 0.95), 0);
    if ((em(main) + em(len.slice(main.length)) * 0.62) * base < room) { nwFit.set(key, base); big.style.setProperty("font-size", `${base}px`, "important"); return; }
    const max = box.clientWidth; if (!max) return;
    big.style.setProperty("font-size", `${base}px`, "important");
    const w = big.scrollWidth; f = w > max ? Math.max(22, Math.floor((base * max * 10) / w) / 10) : base;
    if (document.fonts?.status !== "loading") nwFit.set(key, f);
  }
  big.style.setProperty("font-size", `${f}px`, "important");
}
/** Every coin you hold on every network, biggest first. Tapping one opens Send on its network. */
function tokenList(w) {
  if (!w.ready) return `<section class="list">${[1, 2, 3].map(() => `<div class="arow"><span class="coin sk"></span><span class="ar-t"><b class="sk">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</b><small class="sk">&nbsp;&nbsp;&nbsp;&nbsp;</small></span></div>`).join("")}</section>`;
  if (!w.items.length && !(S.extra || []).length) return `<section class="list"><div class="empty art quiet">${emptyArt("coins")}<b>No coins yet</b><span>Your coins show up here as soon as they arrive.</span>${rescueNets().length && !rescuesHere().length ? `<button class="co-link rs-empty" data-act="panel" data-p="rescue">${I.key} Have a rescue key? Move your Safe here</button>` : ""}</div></section>${rescueCards()}`;
  const n = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d });
  // "Hide balances of $1 or less": network by network (dust on one network goes, the real balance stays); tap the note to peek.
  const small = (i) => i.usd != null && i.usd <= 1 && !i.sav, off = S.hideSmall && !S.peekSmall, xs = w.toks.filter((x) => !off || !small(x));
  let items = S.hideSmall && !S.peekSmall ? w.items.filter((i) => !small(i)) : w.items;
  if (S.order === "name") items = [...items].sort((x, y) => x.name.localeCompare(y.name));
  const hidden = w.items.length - items.length + w.toks.length - xs.length, late = pricesWait(w) ? [] : pxPending(w), peeking = S.hideSmall && S.peekSmall ? [...w.items, ...w.toks].filter(small).length : 0;
  // Real money never merges with test coins of the same name: it gets its own row.
  const groups = {}; for (const i of items) (groups[i.unit + (i.real ? ":real" : "")] ||= []).push(i);
  const D = wide(), sv = (v, d) => (v ? ` <span class="sv" title="${esc(trText("In your Safe", S.lang))}">${I.lock}${D ? mask(n(v, d)) : ""}</span>` : ""); // (on a phone the lock alone: the amount is on the coin's page)
  const row = (i, sub) => {
    const p = i.a === "usdc" ? { usd: 1 } : S.prices[i.cg], ch = i.a === "usdc" ? null : i.tcg ? S.prices[i.tcg]?.usd_24h_change ?? dayChange(i.tcg) : p?.usd_24h_change;
    if (D) return deskRow({ at: `data-act="tok" data-u="${i.unit}" data-n="${i.k}"`, ic: `${coin(i.coin)}${netMini(i.coin, i.k, i.tok ? tokAddrOf(i.a) : "")}`, name: i.name, sub: `${mask(n(i.chq + i.sav, i.dec))} ${i.unit}${sv(i.sav, i.dec)}`, cg: i.tcg || i.cg, val: i.usd != null ? mask(money(i.usd)) : "—", ch, pk: `v:${i.unit}:${i.k}` });
    return coinLine({ at: `data-act="tok" data-u="${i.unit}" data-n="${i.k}"`, ic: `<span class="cstack">${coin(i.coin)}${netMini(i.coin, i.k, i.tok ? tokAddrOf(i.a) : "")}</span>`, name: i.name, sub: `<span data-notr>${mask(n(i.chq + i.sav, lineDec(i.chq + i.sav, i.dec)))} ${i.unit}</span>${sv(i.sav, i.dec)}`, cg: i.tcg || i.cg, ch, val: i.usd != null ? mask(money(i.usd)) : "—", pk: `v:${i.unit}:${i.k}`, cls: sub ? " sub" : "" });
  };
  const out = Object.values(groups).map((g) => ({ name: g[0].name, usd: g.some((i) => i.usd != null) ? g.reduce((x, i) => x + (i.usd || 0), 0) : null, html: grp(g) }));
  for (const x of xs) out.push({ name: x.name, usd: x.on ? x.usd : null, html: tokRow(x) }); // (one that doesn't count goes last, whatever price it claims)
  // biggest first, a coin and its networks as one; anything without a price after those that have one
  out.sort(S.order === "name" ? (x, y) => x.name.localeCompare(y.name) : (x, y) => (y.usd ?? -1) - (x.usd ?? -1));
  function grp(g) {
    if (g.length === 1) return row(g[0]);
    const t = g.reduce((s2, i) => ({ usd: s2.usd + (i.usd || 0), amt: s2.amt + i.chq + i.sav, sav: s2.sav + i.sav }), { usd: 0, amt: 0, sav: 0 }), f = g[0];
    if (D) return deskRow({ at: `data-act="tok" data-u="${f.unit}"`, ic: coin(f.a === "usdc" ? "usdc" : f.unit === "ETH" ? "eth" : f.coin), name: f.name, sub: `<span>${mask(n(t.amt, f.dec))} ${f.unit}</span> · <span>${g.length} networks</span>${sv(t.sav, f.dec)}`, cg: f.cg, val: mask(money(t.usd)), ch: f.a === "usdc" ? null : S.prices[f.cg]?.usd_24h_change, pk: `v:${f.unit}:all` });
    return coinLine({ at: `data-act="tok" data-u="${f.unit}"`, ic: `<span class="cstack">${coin(f.a === "usdc" ? "usdc" : f.unit === "ETH" ? "eth" : f.coin)}</span>`, name: f.name, sub: `<span data-notr>${mask(n(t.amt, lineDec(t.amt, f.dec)))} ${f.unit}</span>${sv(t.sav, f.dec)}`, cg: f.tcg || f.cg, ch: f.a === "usdc" ? null : f.tcg ? S.prices[f.tcg]?.usd_24h_change ?? dayChange(f.tcg) : S.prices[f.cg]?.usd_24h_change, val: mask(money(t.usd)), pk: `v:${f.unit}:all` });
  }
  return `<section class="${D ? "dw-list" : "list"}">${(hidden ? `<button class="hid-note btnish" data-act="peek-small">${I.eyeOff}${hidden} balance${hidden > 1 ? "s" : ""} of $1 or less hidden · Show</button>` : "") + (late.length ? `<p class="hid-note">${late.length === 1 ? `<span data-notr>${esc(late[0].sym)}</span>&nbsp;<span>isn't in the total yet: its price is on the way</span>` : `<span>${late.length} coins aren't in the total yet: their prices are on the way</span>`}</p>` : "") + (hidden ? "" : peeking ? `<button class="hid-note btnish" data-act="peek-small">${I.eyeOff}Hide balances of $1 or less</button>` : "")}${out.map((x) => x.html).join("")}${hiddenRows()}</section>
    ${netKeys().some((k) => NETS[k].fam === "evm") ? `<button class="add-tok" data-act="panel" data-p="addTok">${I.plus}Add a token</button>` : ""}
`;
}

// Live prices for every coin Ecrin supports, held or not: something is always moving on the home screen.
const MARKET = [["bitcoin", "BTC", "btc", "Bitcoin"], ["ethereum", "ETH", "eth", "Ethereum"], ["solana", "SOL", "sol", "Solana"], ["ripple", "XRP", "xrp", "XRP"], ["hyperliquid", "HYPE", "hype", "Hyperliquid"], ["binancecoin", "BNB", "bnb", "BNB"], ["tron", "TRX", "tron", "TRON"], ["sui", "SUI", "sui", "Sui"], ["avalanche-2", "AVAX", "avax", "Avalanche"], ["polygon-ecosystem-token", "POL", "pol", "Polygon"]];
/** Below your coins: the actions that have no button at the top. */
function homeMore() {
  const sc = [...(stakeNets().length ? [["earn", "Earn", I.spark, 'data-act="panel" data-p="earn"']] : []), ...(STORE ? [] : [["buy", "Buy", I.card, 'data-act="panel" data-p="buy"']]), ["req", "Request", I.recv, 'data-act="home-req"'],
    ["ct", "Contacts", '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"/></svg>', 'data-act="panel" data-p="contacts"'], ...(globalThis.ECRIN_WEB ? [["wc", "Apps", I.link, 'data-act="panel" data-p="wc"']] : globalThis.ECRIN_DEMO ? [] : [["sites", "Sites", I.link, 'data-act="panel" data-p="sites"']]), ["al", "Price alerts", I.bell, 'data-act="panel" data-p="alerts"']];
  return `<div class="hx-h"><b>Shortcuts</b></div>
    <div class="shortcuts">${sc.map(([k, l, ic, a]) => `<button class="sc sc-${k}" ${a}><span>${ic}</span>${l}</button>`).join("")}</div>`;
}
function marketList(every = false) {
  const live = MARKET.filter(([cg]) => S.prices[cg]?.usd != null), rows = S.mktAll || every ? live : live.slice(0, 3), more = live.length - rows.length;
  if (!rows.length) return "";
  return `<div class="list-h mkt-h"><b>Market</b><span><i class="live-dot"></i>Live</span></div>
    <section class="list mkt">${rows.map(([cg, unit, logo, name]) => { const p = S.prices[cg], ch = p.usd_24h_change, was = S.prevPx?.[cg], fl = was != null && was !== p.usd ? (p.usd > was ? " flash-up" : " flash-dn") : "";
      return `<button class="arow" data-act="tok" data-u="${unit}">${coin(logo)}<span class="ar-t"><b>${name}</b><small>${unit}</small></span>${spark(cg)}
        <span class="ar-r"><b data-pk="m:${cg}" class="px${fl}">${money(p.usd)}</b>${ch == null ? `<small class="na">—</small>` : `<small class="${ch >= 0 ? "up" : "dn"}">${ch >= 0 ? "+" : "−"}${pctTxt(Math.abs(ch), 2)}</small>`}</span></button>`; }).join("")}</section>${!every && (more > 0 || S.mktAll) ? `<button class="mkt-more" data-act="mkt-all">${S.mktAll ? "Show less" : `Show all ${live.length}`}</button>` : ""}`;
}

/** The change over the chart's range, as plain text: "+$122.17 (4.48%) · 1W". */
function chip() {
  const c = chartData(); if (!c || !worth().total) return `<span class="delta" data-chg></span>`; // nothing held: no gain or loss to show
  const d = c.vals[c.vals.length - 1] - c.vals[0], ch = (d / (c.vals[0] || 1)) * 100;
  if (!Number.isFinite(ch)) return "";
  return deltaHTML(d, ch, (wide() ? { 1: "1D", 7: "1W", 30: "1M", 365: "1Y" } : { 1: "today", 7: "this week", 30: "this month", 365: "this year" })[S.range], c.coinOnly);
}
function deltaHTML(d, ch, label, pctOnly) {
  const up = d >= 0, sign = up ? "+" : "−";
  return `<span class="delta ${up ? "up" : "dn"}" data-chg>${pctOnly ? `${sign}${pctTxt(Math.abs(ch), 2)}` : `${sign}${mask(money(Math.abs(d)))} <span class="dp">(${pctTxt(Math.abs(ch), 2)})</span>`}<span class="dl">${label}</span></span>`;
}

/** Net worth over the range: today's holdings on every network priced along each coin's history (USDC at $1).
 *  Holding nothing yet, it shows the current network's coin price. */
function chartData() {
  const w = worth(), M = 80, ser = (cg) => (cg ? S.series[`${cg}:${S.range}`]?.pts : null);
  // Every coin and token you hold. One whose history hasn't arrived yet (or has none) counts at today's price, so one
  // slow server never blanks the chart. A token's history is scaled to end at the price its row shows.
  const parts = [...Object.keys(w.coins).map((cg) => ({ n: w.coins[cg], px: S.prices[cg]?.usd || 0, pts: ser(cg) })),
    ...w.hist.map((h) => { const pts = ser(S.tokCg?.[tokCgKey(h)]), last = pts?.[pts.length - 1]?.[1]; return { n: h.n, px: h.px, pts: last > 0 ? pts : null, x: last > 0 ? h.px / last : 1 }; })];
  const holds = parts.length > 0 || w.usdc > 0; if (!holds) { const cg = NETS[S.net].cg; parts.push({ n: 1, px: S.prices[cg]?.usd || 0, pts: ser(cg) }); }
  const base = parts.find((p) => p.pts)?.pts;
  if (!base) {
    if (!w.ready || w.total == null) return null;
    const now = Date.now(), span = Number(S.range) * 86400_000;
    return { times: Array.from({ length: M }, (_, i) => now - span + (span * i) / (M - 1)), vals: Array(M).fill(w.total), coinOnly: false, flat: true };
  }
  const at = (pts, i) => pts[Math.min(pts.length - 1, Math.round((i / (M - 1)) * (pts.length - 1)))];
  const times = Array.from({ length: M }, (_, i) => at(base, i)[0]);
  const vals = times.map((_, i) => (holds ? w.usdc : 0) + parts.reduce((s, p) => s + p.n * (p.pts ? at(p.pts, i)[1] * (p.x || 1) : p.px), 0));
  return { times, vals, coinOnly: !holds };
}

/** A gentle moving average so the line reads as a trend, not noise. */
function smoothVals(vals) {
  const sm = vals.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(vals.length - 1, i + 2); let t = 0; for (let j = a; j <= b; j++) t += vals[j]; return t / (b - a + 1); });
  sm[0] = vals[0]; sm[sm.length - 1] = vals[vals.length - 1]; return sm;
}
/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function curvePath(xy) {
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
function chartView(H = 78) {
  const c = chartData(), W = 328;
  const ranges = `<div class="ranges">${[["1", "1D"], ["7", "1W"], ["30", "1M"], ["365", "1Y"]].map(([d, l]) => `<button data-act="range" data-d="${d}" aria-pressed="${S.range === d}">${l}</button>`).join("")}</div>`;
  if (!c) return `<div class="chart empty-c"><div class="ch-sk"></div>${ranges}</div>`;
  const lo = Math.min(...c.vals), hi = Math.max(...c.vals), span = hi - lo || 1;
  const sm = smoothVals(c.vals), xy = sm.map((v, i) => [(i / (sm.length - 1)) * W, 8 + (1 - (v - lo) / span) * (H - 16)]), d = curvePath(xy);
  const up = c.vals[c.vals.length - 1] >= c.vals[0], last = xy[xy.length - 1], draw = S.drawChart ? " draw" : "";
  S.drawChart = false;
  S.chart = { c, xy, W };
  return `<div class="chart ${up ? "up" : "dn"}${draw}" data-chart style="--chh:${H}px">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="${c.coinOnly ? NETS[S.net].unit + " price" : "Portfolio value"}">
      <defs><linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cf0"/><stop offset="1" class="cf1"/></linearGradient><linearGradient id="cl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9b7bff"/><stop offset=".55" stop-color="#6d8bff"/><stop offset="1" stop-color="#4fc3ff"/></linearGradient></defs>
      <path class="ch-area" d="${d}L${W},${H}L0,${H}Z" fill="url(#cf)"/>
      <path class="ch-line" d="${d}" pathLength="1"/>
      <line class="ch-x" x1="0" x2="0" y1="0" y2="${H}"/>
    </svg>
    <i class="ch-pin"></i><span class="ch-tip"></span>
    ${ranges}
  </div>`;
}

/** Your net worth in full (tap the balance on home): the number, its line over 1D–1Y that you can drag along, the
 *  Wallet / Safe split, and every coin's share. */
function worthView() {
  const w = worth(), sh = lozShares(w), safe = w.total ? Math.round((w.sav / w.total) * 100) : 0;
  const LK = { SOL: "sol", ETH: "eth", USDC: "usdc", USDT: "usdt", BNB: "bnb", AVAX: "avax", TRX: "tron", POL: "pol", HYPE: "hype", SUI: "sui", BTC: "btc", XRP: "xrp" };
  const by = {}, of = {}; for (const i of [...w.items, ...w.toks.filter((x) => x.on)]) if (i.usd) { by[i.unit] = (by[i.unit] || 0) + i.usd; of[i.unit] ||= i; }
  const face = (u) => { const i = of[u]; return LK[u] && !i?.tok && !i?.t ? coin(LK[u]) : i?.t ? letterIc(i.t) : i?.tok ? coin(i.coin) : `<i class="lp-d"></i>`; };
  return `${phead("Net worth")}
    <div class="nw">
      <div class="nw-hero"><div class="big">${w.ready ? mask(fig(money(w.total))) : "&nbsp;"}</div>${chip()}</div>
      ${chartView(150)}
      <div class="nw-split" style="--s:${safe}%"><div><span>Wallet</span><b>${mask(money(w.chq))}</b></div><div><span>${I.lock}Safe</span><b>${mask(money(w.sav))}</b></div><i><i></i></i><small>${safe}% of your money is in your Safe</small></div>
      ${sh.length ? `<p class="who-h">By coin</p><section class="list nw-coins">${sh.map(({ u, f }) => `<div class="arow"><span class="cstack">${face(u)}</span><span class="ar-t"><b>${of[u]?.t || of[u]?.tok ? esc(of[u].name) : COIN_NAME[u] || u}</b><small><i class="nw-bar" style="--cc:${COIN_COL[u] || "#9aa0b4"};--f:${(f * 100).toFixed(1)}%"></i></small></span><span class="ar-r"><b>${mask(money(by[u] || 0))}</b><small>${f > 0 && f < 0.0005 ? "&lt;" + pctTxt(0.1, 1) : pctTxt(f * 100, f < 0.1 ? 1 : 0)}</small></span></div>`).join("")}</section>` : ""}
    </div>`;
}

/** One search for everything (the magnifier in the bar at the bottom): your coins and the market, networks, people
 *  and every action or setting, matched as you type. Empty, it offers the usual actions and your coins. */
const SRCH_ACTS = () => [
  ["Send", "send pay transfer", I.send, 'data-act="srch-go" data-x="panel" data-p="send"'], ["Receive", "receive deposit my address qr", I.recv, 'data-act="srch-go" data-x="panel" data-p="receive"'],
  ...(STORE ? [] : [["Swap", "swap exchange trade convert bridge", I.swap, 'data-act="srch-go" data-x="panel" data-p="swap"'], ["Buy", "buy card moonpay purchase add money credit debit apple pay ajouter argent carte", I.card, 'data-act="srch-go" data-x="panel" data-p="buy"']]),
  ["Protect", "protect move into safe savings", I.protect, 'data-act="srch-go" data-x="panel" data-p="protect"'], ["Safe", "safe vault withdraw countdown leaving cancel retrait retirer annuler coffre", I.lock, 'data-act="srch-go" data-x="panel" data-p="vault"'],
  ...(stakeNets().length ? [["Earn", "earn stake staking yield rewards", I.spark, 'data-act="srch-go" data-x="panel" data-p="earn"']] : []),
  ["Net worth", "net worth portfolio chart total balance", I.bars || I.spark, 'data-act="srch-go" data-x="panel" data-p="worth"'], ["Activity", "activity history transactions sent received", I.clock, 'data-act="srch-go" data-x="activity"'],
  ["Monthly report", "monthly report summary month", I.spark, 'data-act="srch-go" data-x="report"'], ["Contacts", "contacts address book people names", I.users, 'data-act="srch-go" data-x="panel" data-p="contacts"'],
  ["Accounts", "accounts wallets switch add import new wallet", I.key, 'data-act="srch-go" data-x="panel" data-p="accts"'], ["Networks", "networks mainnet testnet chains reseaux switch change", I.globe, 'data-act="srch-go" data-x="panel" data-p="nets"'],
];
const SRCH_SETS = () => [
  ["Language", "language french english langue francais anglais", I.globe, 'data-act="srch-go" data-x="panel" data-p="setLang"'], ["Private key", "private key export cle privee", I.key, 'data-act="srch-go" data-x="panel" data-p="pkey"'], ["Safe rules", "safe rules delay daily limit guardian trusted addresses lock freeze time regles delai gardien limite", I.shield, 'data-act="srch-go" data-x="panel" data-p="rules"'], ["Notifications", "notifications push alerts phone", I.bell, 'data-act="srch-go" data-x="panel" data-p="notifs"'],
  ...(globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO ? [] : [["Connected apps", "connected apps sites websites walletconnect dapp disconnect connect", I.link, 'data-act="srch-go" data-x="panel" data-p="sites"']]),
  ["Settings", "settings preferences options reglages parametres", I.gear, 'data-act="srch-go" data-x="settings"'], ["Recovery phrase", "recovery phrase seed secret 12 words backup back up save restore mots sauvegarde", I.words || I.key, 'data-act="srch-go" data-x="panel" data-p="phrase"'],
  ["Safety", "safety score spending limit cooling off daily", I.shield, 'data-act="srch-go" data-x="panel" data-p="safety"'], ["Price alerts", "alerts price notifications", I.bell, 'data-act="srch-go" data-x="panel" data-p="alerts"'], ["Safe alerts", "alerts safe withdrawal notifications telegram email", I.shield, 'data-act="srch-go" data-x="panel" data-p="salerts"'],
  ["Currency", "currency dollar euro cad pound yen fiat change devise monnaie", I.coinD || I.card, 'data-act="srch-go" data-x="panel" data-p="currency"'], ["Numbers", "numbers font decimals cents digits", I.sort || I.gear, 'data-act="srch-go" data-x="panel" data-p="numbers"'],
  ["Safe card", "card safe color colour design art painting torn paper franklin coronation creation starry night athens mona lisa wave van gogh pearl carte couleur tableau", I.moon || I.gear, 'data-act="srch-go" data-x="panel" data-p="card"'],
  ["Appearance", "appearance theme dark light mode ecrin automatic colors sombre clair nuit", I.moon || I.gear, 'data-act="srch-go" data-x="panel" data-p="setLook"'], ["Auto-lock", "auto lock timeout minutes password face id fingerprint verrouillage mot de passe", I.lock, 'data-act="srch-go" data-x="panel" data-p="setLock"'],
  ["Haptics and sounds", "haptics vibration sounds", I.sound, 'data-act="srch-go" data-x="panel" data-p="setPref"'], ["Token permissions", "token permissions approvals revoke allowance", I.ban, 'data-act="srch-go" data-x="perms"'],
  ["Add a token", "add custom token contract", I.plus, 'data-act="srch-go" data-x="panel" data-p="addTok"'], ["Help", "help support questions faq", I.help, 'data-act="srch-go" data-x="panel" data-p="help"'],
  ["Report a problem", "report bug problem issue", I.msg || I.help, 'data-act="srch-go" data-x="panel" data-p="bug"'], ["Lock now", "lock now sign out", I.lock, 'data-act="srch-go" data-x="lock"'],
];
function searchView() {
  const q = S.panel.q || "", D = wide();
  if (!D) return `<h1 class="ex-h">Explore</h1><header class="ex-top srch-h${q ? " q" : ""}"><label class="srch-in">${I.search}<input data-srch type="search" placeholder="Coins, people, settings" value="${esc(q)}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"/><button type="button" class="srch-c" data-act="srch-clear" aria-label="Clear search" data-nopress>${I.x}</button></label><button class="srch-x" data-act="${atTab() ? "srch-off" : "close"}">Cancel</button></header>
    <div id="srl" class="srl">${searchRows(q)}</div>`;
  return `${D ? '<div class="dw-ex"><div>' : ""}<header class="phead srch-h${q ? " q" : ""}"><label class="srch-in">${I.search}<input data-srch type="search" placeholder="Coins, people, settings" value="${esc(q)}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" ${globalThis.ECRIN_WEB ? "" : "autofocus"}/></label><button class="srch-x" data-act="${atTab() ? "srch-off" : "close"}">Cancel</button></header>
    <div id="srl" class="srl">${searchRows(q)}</div>${D ? `</div><aside>${marketList(true)}</aside></div>` : ""}`;
}
/** Explore before you type: what moves today, the market with its filters, and staking. */
function exploreList(coins) {
  const chOf = (c) => S.prices[c.cg]?.usd_24h_change, live = coins.filter((c) => c.cg !== "usdc" && S.prices[c.cg]?.usd != null), withCh = live.filter((c) => chOf(c) != null);
  const mv = [...withCh].sort((a, b) => Math.abs(chOf(b)) - Math.abs(chOf(a))).slice(0, 6), held = live.some((c) => c.usd);
  const F = S.exF === "mine" && !held ? "top" : S.exF || "top", rows = F === "up" ? withCh.filter((c) => chOf(c) > 0).sort((a, b) => chOf(b) - chOf(a)) : F === "down" ? withCh.filter((c) => chOf(c) < 0).sort((a, b) => chOf(a) - chOf(b)) : F === "mine" ? live.filter((c) => c.usd).sort((a, b) => b.usd - a.usd) : live;
  const at = (c) => `data-act="srch-go" data-x="tok" data-u="${c.unit}"`;
  const wait = `<div class="ex-wait">${[1, 2, 3, 4].map(() => `<div class="cl"><span class="coin sk"></span><span class="cl-t"><b class="sk">&nbsp;</b><small class="sk">&nbsp;</small></span></div>`).join("")}</div>`;
  return `${mv.length > 2 ? `<h2 class="hx-h"><b>Moving today</b></h2><div class="ex-mv">${mv.map((c) => `<button class="ex-c" ${at(c)}><span class="ex-n">${coin(c.logo)}<b>${c.name}</b></span>${dayLine(c.cg, chOf(c), 158, 46, "dl-m")}<span class="ex-v"><b data-notr>${money(S.prices[c.cg].usd)}</b>${chTxt(chOf(c))}</span></button>`).join("")}</div>` : ""}
    <h2 class="hx-h"><b>Market</b></h2>
    ${live.length ? `<div class="ex-f" role="group" aria-label="Market">${[["top", "Top"], ["up", "Up"], ["down", "Down"], ...(held ? [["mine", "Yours"]] : [])].map(([k, l]) => `<button data-act="ex-f" data-v="${k}" aria-pressed="${F === k}">${l}</button>`).join("")}</div>
    <div class="ex-l">${rows.length ? rows.map((c) => coinLine({ at: at(c), ic: coin(c.logo), name: c.name, sub: `<span data-notr>${c.unit}</span>`, cg: c.cg, ch: chOf(c), val: money(S.prices[c.cg].usd), pk: `m:${c.cg}` })).join("") : `<p class="ex-0">${F === "up" ? "Nothing is up today." : "Nothing is down today."}</p>`}</div>` : wait}
    ${stakeNets().length ? `<button class="ex-e" data-act="srch-go" data-x="panel" data-p="earn"><span class="ex-cs">${[...new Set(stakeNets().map((k) => NETS[k].unit.toLowerCase()))].slice(0, 2).map((u) => coin(u)).join("")}</span><span><b>Earn on your coins</b><small>Stake from your Safe</small></span>${I.arrow}</button>` : ""}`;
}
/** New prices or history while Explore is open: only its list changes, in place, at the same scroll. */
let exT = 0;
function paintExplore() {
  if (S.panel?.p !== "search" || exT) return;
  exT = setTimeout(() => { exT = 0; const el = document.getElementById("exl"); if (!el || S.panel?.p !== "search" || S.panel.q) return;
    const box = document.createElement("div"); box.innerHTML = searchRows(""); const nx = box.querySelector("#exl"); if (!nx) return; translate(nx, S.lang);
    if (nx.innerHTML === el.innerHTML) return; const x = el.querySelector(".ex-mv")?.scrollLeft || 0; el.replaceChildren(...nx.childNodes); const m = el.querySelector(".ex-mv"); if (m && x) m.scrollLeft = x; }, 400);
}
/** What to ask the coin service for what's typed: the coin's words of a sentence, an address as it is, never a secret or a long text. */
function srLook(raw) {
  const t = String(raw || "").trim(); if (!t || secretLike(t)) return "";
  if (addressKind(t)) return isOwnAddress(t) || srPeople(t).length ? "" : t;
  if (NAME_RE.test(t)) return "";
  const c = srCoin(t); return c.length >= 2 && c.length <= 40 && c.split(" ").length <= 3 ? c : "";
}
/** The words of a search that name a coin: "price of solana" → "solana"; a page's own name stays a page ("price alerts"). */
function srCoin(t) {
  const q = plainTxt(t).replace(/\s+/g, " "), x = sentence(t); if (!x) return q;
  return [...SRCH_ACTS(), ...SRCH_SETS()].some((a) => srHit(t, a) >= 1) ? "" : x.coin;
}
const srHit = (t, a) => pageHit(t, [a[0], trText(a[0], "fr")], a[1]);
/** Contacts of every network, by name or address: { f family, a address, nm name }. */
const srPeople = (t) => { const q = plainTxt(t); return q ? Object.entries(S.book || {}).flatMap(([f, b]) => Object.entries(b || {}).map(([a, nm]) => ({ f, a, nm, k: a.toLowerCase() === q || plainTxt(nm) === q ? 4 : pageHit(t, [nm]) }))).filter((x) => x.k >= 1 || (q.length >= 6 && x.a.toLowerCase().startsWith(q))).sort((a, b) => b.k - a.k) : []; };
/** The network to use for an address of this kind: the one you're on if it fits, else where you hold the most. */
function netOfFam(f) {
  const ks = netKeys().filter((k) => famOf(k) === f); if (!ks.length) return null; if (ks.includes(S.net)) return S.net;
  return worth().items.filter((i) => ks.includes(i.k) && i.chq > 0).sort((a, b) => (b.usd || 0) - (a.usd || 0))[0]?.k || ks[0];
}
let cgT = 0;
const cgMem = new Map(); // what the service said for each word typed (going back a letter answers at once)
const cgAsk = async (q) => { let j; try { j = await getJSON(`https://ecrinprotocol.app/api/coin-search?q=${encodeURIComponent(q)}`); } catch (e) { if (addressKind(q)) throw e; j = await getJSON(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`); } return (j.coins || []).slice(0, 12); };
/** A known coin answers this word by its real name: no spelling to fix. */
const cgGood = (q, coins) => coins.some((c) => { const a = plainTxt(c.symbol), b = plainTxt(c.name); return c.market_cap_rank ? c.market_cap_rank <= 1500 && (a.startsWith(q) || b.startsWith(q)) : a === q && c.usd > 0; });
function cgSearch(q) {
  clearTimeout(cgT);
  cgT = setTimeout(async () => {
    let coins = [], ok = false;
    try { coins = await cgAsk(q); ok = true; } catch (_) {}
    const fx = addressKind(q) ? null : knownCoin(q);
    if (fx && !coins.some((c) => c.id === fx.id) && (fx.sure || !cgGood(q, coins))) {
      let c = null; try { c = (await cgAsk(plainTxt(fx.n))).find((x) => x.id === fx.id); } catch (_) {}
      coins = [{ ...(c || { id: fx.id, name: fx.n, symbol: fx.s, thumb: "", market_cap_rank: 1 }), fix: true }, ...coins];
    }
    if (ok) { if (cgMem.size > 60) cgMem.clear(); cgMem.set(q, coins); }
    if ((S.panel?.p === "search" ? srLook(S.panel.q) : "") !== q) return; // the words changed meanwhile
    S.cgRes = { q, coins, ok }; paintSearch();
  }, 180);
}
/** The results under the field, redrawn in place. A light fade only when the page changes kind (start, results). */
function paintSearch(fade) {
  const el = document.getElementById("srl"); if (!el || S.panel?.p !== "search") return;
  el.innerHTML = searchRows(S.panel.q || ""); translate(el, S.lang);
  if (fade && !matchMedia("(prefers-reduced-motion: reduce)").matches) el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.2, .8, .2, 1)" });
}
/** The coins you opened from Search, newest first: kept on this device only. */
async function srchSeen(d) {
  const x = d.x === "tok" ? { x: "tok", u: d.u, nm: d.nm || COIN_NAME[d.u] || d.u } : d.x === "ix" ? { x: "ix", u: d.u, nm: d.nm, n: d.n, m: d.m, th: d.th } : { x: "mkt", u: d.u, nm: d.nm, cg: d.cg, th: d.th };
  S.srRec = [x, ...(S.srRec || []).filter((y) => !(y.u === x.u && y.nm === x.nm))].slice(0, 8); await local.set({ srRec: S.srRec });
}
local.get("srRec").then((o) => { S.srRec ||= Array.isArray(o.srRec) ? o.srRec : []; }).catch(() => {});
const srLogo = (u, nm, th) => { const m = MARKET.find((c) => c[1] === u && c[3] === nm); return m ? coin(m[2]) : u === "USDC" && nm === "USD Coin" ? coin("usdc") : th ? `<span class="coin img"><img src="${esc(th.replace("/thumb/", "/large/"))}" alt="" data-l="${esc((u || "?")[0].toUpperCase())}" decoding="async" referrerpolicy="no-referrer"/></span>` : `<span class="coin letter" style="--h:${((u || "?").charCodeAt(0) * 47) % 360}">${esc((u || "?")[0].toUpperCase())}</span>`; };
const pxTxt = (v) => (v * curRate() < 0.1 ? money(v, v * curRate() >= 0.01 ? { maximumSignificantDigits: 3 } : {}) : money(v)); // a coin at 1.05 cents doesn't read "$0.01"
const haveTxt = (v) => `You have ${mask(money(v, v * curRate() >= 1000 ? { maximumFractionDigits: 0 } : {}))}`;
/** How well a coin answers what was typed: its symbol or name exactly, then how they start, then the rest; a big or held coin goes first between equals. */
function coinScore(q, sy, nm, { big = 0, held = false } = {}) {
  const a = sy.toLowerCase(), b = nm.toLowerCase();
  const k = b === q ? 90 : a === q ? 80 : b.startsWith(q) ? 70 : a.startsWith(q) ? 62 : b.split(/[\s-]+/).some((w) => w.startsWith(q)) ? 48 : b.includes(q) || a.includes(q) ? 30 : 8;
  return k + big + (held ? 12 : 0);
}
/** Every coin that answers a search, each once: Ecrin's own, what you hold, the built-in list (at once), then the service's. */
function findCoins(q, w, coins) {
  // a nickname or a fixed spelling means that coin; a copy of a known coin goes last; a coin nobody ranks doesn't lead on half a word
  const rate = (c) => { const held = c.usd > 0; if (c.fix || (fx?.sure && means(c.cg))) return Math.max(86 + c.big + (held ? 12 : 0), coinScore(q, c.u, c.nm, { big: c.big, held })); if (c.copy && !held) return 4; const k = coinScore(q, c.u, c.nm, { big: c.big, held }); return c.low && k < 78 && !held ? k - 25 : k; };
  const out = [], seen = new Set(), add = (c) => { const k = `${c.u}|${c.nm}`.toLowerCase(); if (seen.has(k) || (c.cg && seen.has(c.cg))) { const o = out.find((x) => `${x.u}|${x.nm}`.toLowerCase() === k || (c.cg && x.cg === c.cg)); if (o) { o.px ??= c.px; o.ch ??= c.ch; o.day ??= c.day; o.th ||= c.th; o.big = Math.max(o.big, c.big); o.fix ||= c.fix; o.sc = Math.max(o.sc, rate(o)); } return; } seen.add(k); if (c.cg) seen.add(c.cg); c.big ||= 0; c.sc = rate(c); out.push(c); };
  const ad = addressKind(q), fits = (u, nm, more = "") => !ad && plainTxt(`${nm} ${u} ${more}`).includes(q), fx = ad ? null : knownCoin(q), means = (cg) => !!cg && !!fx && (cg === fx.id || (cg === "usdc" && fx.id === "usd-coin"));
  for (const c of coins) if (fits(c.unit, c.name, c.cg) || (means(c.cg) && (fx.sure || (S.cgRes?.q === q && S.cgRes.coins[0]?.fix)))) add({ u: c.unit, nm: c.name, cg: c.cg, big: 14, usd: c.usd, px: c.cg === "usdc" ? 1 : S.prices[c.cg]?.usd, ch: c.cg === "usdc" ? null : S.prices[c.cg]?.usd_24h_change, at: `data-x="tok" data-u="${c.unit}"` });
  const own = {}; // a token on two networks is one line, on the network where you hold the most of it
  for (const x of w.items) if (x.tok && fits(x.unit, x.name)) { const k = `${x.unit}|${x.name}`, ad = tokAddrOf(x.a), o = own[k] ||= { u: x.unit, nm: x.name, cg: x.tcg, usd: 0, top: -1 }; o.usd += x.usd || 0; if ((x.usd || 0) > o.top) Object.assign(o, { top: x.usd || 0, k: x.k, m: ad, px: tokUsd(x.a, x.k) }); }
  for (const x of w.toks) if (x.on && fits(x.unit, x.name)) { const k = `${x.unit}|${x.name}`, o = own[k] ||= { u: x.unit, nm: x.name, cg: S.tokCg?.[tokCgKey({ k: x.k, ad: x.t.mint })] || null, usd: 0, top: -1 }; o.usd += x.usd || 0; if ((x.usd || 0) > o.top) Object.assign(o, { top: x.usd || 0, k: x.k, m: String(x.t.mint), px: tokPxOf(x.t), pic: letterIc(x.t) }); }
  for (const o of Object.values(own)) add({ ...o, pic: o.pic || coin(tokKey(o.k, `tok:${String(o.m).toLowerCase()}`)), ch: o.cg ? S.prices[o.cg]?.usd_24h_change ?? dayChange(o.cg) : null, at: `data-x="ix" data-u="${esc(o.u)}" data-n="${o.k}" data-m="${esc(o.m)}"` });
  const res = S.cgRes?.q === q ? S.cgRes.coins : cgMem.get(q) || (S.cgRes?.coins || []).filter((c) => !c.fix && fits(c.symbol || "", c.name || ""));
  const ranked = res.filter((c) => c.market_cap_rank && c.market_cap_rank <= 500).map((c) => ({ id: c.id, s: c.symbol, n: c.name }));
  for (const c of res) { const rk = c.market_cap_rank, mk = MARKET.find((m) => m[0] === c.id); if (c.id === "usd-coin" && seen.has("usdc")) continue;
    if (c.net && c.address) { if (isMain() && netKeys().includes(c.net)) { add({ u: String(c.symbol || "").toUpperCase(), nm: c.name, cg: c.id, th: safeImg(c.thumb || "") || "", chain: NETS[c.net].name, big: 90, px: c.usd, ch: c.usd_24h_change, at: `data-x="ix" data-u="${esc(c.symbol)}" data-n="${c.net}" data-m="${esc(c.address)}"` }); continue; } }
    add({ fix: c.fix, low: (!rk || rk > 1500) && !c.net, copy: !c.fix && copycat({ id: c.id, s: c.symbol, n: c.name, rank: rk }, ranked), u: String(c.symbol || "").toUpperCase(), nm: c.name, cg: c.id, th: c.thumb, chain: NETS[c.net]?.name || c.chain, big: c.net ? 90 : rk && rk <= 100 ? 10 : rk && rk <= 500 ? 5 : 0, px: c.usd ?? S.prices[c.id]?.usd, ch: c.usd_24h_change ?? S.prices[c.id]?.usd_24h_change, day: Array.isArray(c.day) && c.day.length > 5 ? c.day : null, ...(mk ? { u: mk[1], nm: mk[3], at: `data-x="tok" data-u="${mk[1]}"` } : { at: `data-x="mkt" data-cg="${esc(c.id)}" data-u="${esc(c.symbol)}" data-px="${c.usd ?? ""}" data-ch="${c.usd_24h_change ?? ""}"` }) }); }
  if (isMain() && ad) for (const c of S.coinIx || []) { const lq = q.toLowerCase(), k = netKeys().find((x) => String(c.on[x]?.[0] || "").toLowerCase() === lq); if (k) add({ u: c.s, nm: c.n, th: c.l, big: 90, px: null, ch: null, chain: NETS[k].name, at: `data-x="ix" data-u="${esc(c.s)}" data-n="${k}" data-m="${esc(c.on[k][0])}"` }); }
  if (isMain() && !ad && q.length >= 2) { let n = 0; for (const c of S.coinIx || []) { if (n >= 5) break; const a = c.s.toLowerCase(), b = c.n.toLowerCase(); if (!(a.startsWith(q) || b.startsWith(q))) continue; const k = netKeys().find((x) => c.on[x]); if (!k) continue; n++; add({ copy: copycat({ s: "", n: c.s }) && !b.includes(a), u: c.s, nm: c.n, th: c.l, big: 3, px: null, ch: null, at: `data-x="ix" data-u="${esc(c.s)}" data-n="${k}" data-m="${esc(c.on[k][0])}"` }); } }
  return out.sort((a, b) => b.sc - a.sc).filter((c, i) => i < 4 || c.sc >= 20).slice(0, 8);
}
function searchRows(raw) {
  const typed = raw.trim(), sec0 = secretLike(typed);
  // a recovery phrase or a private key pasted here by mistake: it goes nowhere, and Search says so
  if (sec0) return `<div class="note warn sr-sec">${I.shield}<span><b>${sec0 === "phrase" ? "This looks like a recovery phrase." : "This looks like a private key."}</b> It wasn't sent anywhere. Never paste it in a search, a website or a message.</span></div><button class="btn sm ghost sr-sx" data-act="srch-clear">Clear search</button>`;
  const q = plainTxt(typed).replace(/\s+/g, " "), words = q.split(/\s+/).filter(Boolean), w = worth(), lk = srLook(typed), kind = addressKind(typed), say = kind ? null : sentence(typed);
  const row = (ic, title, sub, attrs, right = "") => `<button class="arow srow-r" ${attrs}>${ic}<span class="ar-t"><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ""}</span>${right || I.arrow}</button>`;
  const icn = (svg) => `<span class="sr-ic">${svg}</span>`;
  const sec = (h, rows) => (rows.length ? `<p class="who-h">${h}</p><section class="list">${rows.join("")}</section>` : "");
  // coins: what you hold first, then the market
  const held = {}; for (const i of w.items) if (i.usd) held[i.unit] = (held[i.unit] || 0) + i.usd;
  const coins = MARKET.map(([cg, unit, logo, name]) => ({ cg, unit, logo, name, usd: held[unit] || 0 }));
  if (held.USDC && !coins.some((c) => c.unit === "USDC")) coins.unshift({ cg: "usdc", unit: "USDC", logo: "usdc", name: "USD Coin", usd: held.USDC });
  if (isMain() && !S.coinIx && !S.coinIxFail && q) coinIndex().then(() => { const el = document.getElementById("srl"); if (el && S.panel?.p === "search" && S.panel.q) paintSearch(); });
  const nNets = (u, nm) => { const n = coinNets(u, nm).length; return n > 1 ? ` · ${n} networks` : ""; };
  const coinRow = (c) => row(coin(c.logo), c.name, c.usd ? `${c.unit} · you have ${mask(money(c.usd))}` : `${c.unit}${nNets(c.unit, c.name)}${S.prices[c.cg]?.usd != null ? ` · ${money(S.prices[c.cg].usd)}` : ""}`, `data-act="srch-go" data-x="tok" data-u="${c.unit}"`);
  const pend = safePend(), pendHit = pend.filter((x) => !q || words.every((w2) => `withdrawal ${unitOfA(x.a, x.r.k)} ${NETS[x.r.k]?.name} ${amtOn(x.amount, x.a, x.r.k)}`.toLowerCase().includes(w2)));
  const pendSec = pendHit.length ? `<p class="who-h">Pending requests</p><div class="sr-pend">${pendHit.map(pendRecord).join("")}</div>` : "";
  const hd = (t, x = "") => `<h2 class="hx-h sr-h"><b>${t}</b>${x}</h2>`;
  const ln = (ic, title, sub, attrs) => `<button class="cl sr-a" ${attrs}>${ic}<span class="cl-t"><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ""}</span>${I.arrow}</button>`;
  if (!q && !wide() && S.typing) { // the field is open and empty: where you were, and the way to the usual things
    const rec = S.srRec || [], mine = coins.filter((c) => c.usd).sort((a, b) => b.usd - a.usd).slice(0, 4);
    return `${rec.length ? `${hd("Recent", `<button class="sr-clr" data-act="srch-forget">Clear</button>`)}<div class="sr-rec">${rec.map((c) => `<button data-act="srch-go" data-x="${c.x}" data-u="${esc(c.u)}" data-nm="${esc(c.nm)}"${c.cg ? ` data-cg="${esc(c.cg)}"` : ""}${c.n ? ` data-n="${esc(c.n)}" data-m="${esc(c.m)}"` : ""} data-th="${esc(c.th || "")}">${srLogo(c.u, c.nm, c.th)}<b data-notr>${esc(c.u.slice(0, 8))}</b></button>`).join("")}</div>` : ""}
      ${hd("Go to")}<div class="sr-go">${SRCH_ACTS().slice(0, 6).map(([t, , ic, a]) => `<button ${a}><span>${ic}</span>${t}</button>`).join("")}</div>
      ${mine.length ? hd("Your coins") + mine.map((c) => coinLine({ at: `data-act="srch-go" data-x="tok" data-u="${c.unit}"`, ic: coin(c.logo), name: c.name, sub: `<span data-notr>${c.unit}</span>`, cg: c.cg, ch: c.cg === "usdc" ? null : S.prices[c.cg]?.usd_24h_change, val: mask(money(c.usd)) })).join("") : ""}`;
  }
  if (!q && !wide()) return `${pendSec}<div id="exl">${exploreList(coins)}</div>`;
  if (!q) {
    const quick = SRCH_ACTS().slice(0, 6);
    return `${pendSec}<p class="who-h">Shortcuts</p><div class="sr-pills">${quick.map(([t, , ic, a]) => `<button class="sr-pill" ${a}><span>${ic}</span>${t}</button>`).join("")}</div>
      ${sec("Your coins", coins.filter((c) => c.usd).sort((a, b) => b.usd - a.usd).slice(0, 5).map(coinRow))}
      ${sec("Popular", coins.filter((c) => !c.usd).slice(0, 4).map(coinRow))}`;
  }
  if (lk && S.cgRes?.q !== lk) { if (cgMem.has(lk)) S.cgRes = { q: lk, coins: cgMem.get(lk), ok: true }; else cgSearch(lk); }
  const cq = kind ? typed : say ? srCoin(typed) : q, name = NAME_RE.test(typed), cs = cq && !name ? findCoins(cq, w, coins) : [], waiting = !!lk && S.cgRes?.q !== lk, best = cs[0];
  // pages and settings, in English or in French; one with a slip in it only shows when nothing answers exactly
  const pages = (list, n) => { const l = kind || name ? [] : list.map((x) => [srHit(typed, x), x]).filter(([k]) => k > 0).sort((a, b) => b[0] - a[0]); return { n, l, top: l[0]?.[0] || 0 }; };
  const pa = pages(SRCH_ACTS(), 4), ps = pages(SRCH_SETS(), 4), pt = Math.max(pa.top, ps.top), least = pt >= 2 ? 2 : pt >= 1 ? 1 : pt; // a page named that way leaves out the ones only about it
  for (const x of [pa, ps]) { const l = x.l.filter(([k]) => k >= least).map(([, y]) => y); x.ok = pt >= 1 ? l.slice(0, x.n) : []; x.slip = pt < 1 ? l.slice(0, 2) : []; }
  const loose = !pa.ok.length && !ps.ok.length && !(best?.sc >= 60) && !waiting;
  const verb = say && best?.sc >= 60 && /data-x="(tok|ix)"/.test(best.at) ? { send: "Send", receive: "Receive", protect: "Protect", ...(STORE || !say.into ? {} : { swap: "Swap" }) }[say.verb] : null;
  const vp = say?.verb === "withdraw" ? "Safe" : say?.verb === "buy" ? "Buy" : say?.verb === "sell" || (say?.verb === "swap" && !say.into) ? "Swap" : null, extra = vp ? SRCH_ACTS().filter((x) => x[0] === vp) : [];
  const acts = loose ? pa.slip : [...extra, ...pa.ok.filter((x) => !extra.includes(x))], sets = loose ? ps.slip : ps.ok;
  const nets = kind || name || say ? [] : netKeys().map((k) => [pageHit(typed, [NETS[k].name], `${NETS[k].net} ${NETS[k].unit} network chain reseau`), k]).filter(([n]) => n >= 1).sort((a, b) => b[0] - a[0]).map(([, k]) => k).slice(0, 5);
  const people = [...new Map([...(say?.who ? srPeople(say.who) : []), ...(say?.verb && !say.who ? srPeople(say.coin) : []), ...srPeople(typed)].map((x) => [`${x.f}:${x.a}`, x])).values()].map((x) => ({ ...x, n: netOfFam(x.f) })).filter((x) => x.n).slice(0, 5);
  const at = (c) => `data-act="srch-go" ${c.at} data-nm="${esc(c.nm)}" data-th="${esc(c.th || "")}"`;
  const sub = (c) => c.usd > 0 && c !== top ? haveTxt(c.usd) : `${esc(c.u)}${nNets(c.u, c.nm) || (c.chain ? ` · ${esc(c.chain)}` : "")}`;
  const line = (c) => c.day || c.cg || null, val = (c) => (c.px != null ? pxTxt(c.px) : "");
  const one = (c) => coinLine({ at: at(c), ic: c.pic || srLogo(c.u, c.nm, c.th), name: `<span data-notr>${esc(c.nm)}</span>`, sub: sub(c), cg: line(c), ch: c.ch, val: val(c) });
  // a clear winner gets the big card: its price and its day, before you even open it
  // (a coin nobody ranks doesn't take the place of someone you know, or of a page about it)
  const netUp = nets.length > 0 && plainTxt(NETS[nets[0]].name) === q && (!best || best.low || best.sc < 80); // "base" is the network
  const small = netUp || !!best?.low && !best.fix && !(best.usd > 0) && ((people[0]?.k || 0) >= 3 || pt >= 1), top = best && best.sc >= 70 && !small ? best : null, rest = top ? cs.slice(1) : cs;
  const card = top ? `<button class="sr-top" ${at(top)}><span class="sr-tl">${top.pic || srLogo(top.u, top.nm, top.th)}<span class="sr-tn"><b data-notr>${esc(top.nm)}</b><small>${sub(top)}</small></span>${top.px != null ? `<span class="cl-r"><b data-notr>${pxTxt(top.px)}</b>${top.ch != null ? chTxt(top.ch) : ""}</span>` : I.arrow}</span>${top.cg !== "usdc" && (top.day || (top.ch != null && dayPts(top.cg))) ? dayLine(top.day || top.cg, top.ch ?? 0, 330, 64, "dl-m") : ""}${top.usd > 0 ? `<span class="sr-own">${haveTxt(top.usd)}</span>` : ""}</button>` : "";
  const coinsH = card + (rest.length ? hd(top ? "More coins" : "Coins") + rest.map(one).join("") : "");
  // "send sol to mom": the whole thing in one tap, on the coin and the person it names
  const pal = verb === "Send" && say.who ? people.find((x) => { const it = w.items.find((i) => i.unit === best.u && i.chq > 0 && famOf(i.k) === x.f); if (it) x.n = it.k; return !!it; }) : null, vb = verb ? [Object.values({ Send: I.send, Receive: I.recv, Protect: I.protect, Swap: I.swap })[["Send", "Receive", "Protect", "Swap"].indexOf(verb)], pal ? `Send ${best.u} to ${pal.nm}` : verb === "Swap" ? `Swap to ${best.u}` : `${verb} ${best.u}`, `data-act="srch-go" data-do="${verb.toLowerCase()}" ${best.at}${pal ? ` data-to="${esc(pal.a)}" data-tn="${pal.n}"` : ""}`] : null;
  // an address or a name (vitalik.eth, bob.sol): yours, someone you know, a token, or somewhere to send
  const own = kind && isOwnAddress(typed), fam = kind || (name ? (/\.sol$/i.test(typed) ? "sol" : "evm") : null), tn = fam && fam !== "suitok" ? netOfFam(fam) : null;
  const adH = own ? hd("Yours") + ln(icn(I.recv), "Your address", `<span class="mono">${esc(short(typed))}</span>`, `data-act="srch-go" data-x="panel" data-p="receive"`) : fam && tn && !people.length && !cs.length && !waiting ? hd("Send") + ln(icn(I.send), name ? `Send to ${typed.toLowerCase()}` : "Send to this address", name ? NETS[tn].name : `<span class="mono">${esc(short(typed))}</span>`, `data-act="srch-go" data-x="${name ? "send-nm" : "send-to"}" data-a="${esc(typed)}" data-n="${tn}"`) : "";
  const doH = acts.length || vb ? hd("Actions") + (vb ? ln(icn(vb[0]), vb[1], "", vb[2]) : "") + acts.map(([t, , ic, a]) => ln(icn(ic), t, "", a)).join("") : "", setH = sets.length ? hd("Settings") + sets.map(([t, , ic, a]) => ln(icn(ic), t, "", a)).join("") : "";
  const manH = people.length ? hd("People") + people.map((x) => ln(personAv(x.a, x.nm), x.nm, `<span class="mono">${esc(short(x.a))}</span>`, `data-act="srch-go" data-x="send-to" data-a="${esc(x.a)}" data-n="${x.n}"`)).join("") : "";
  const netH = nets.length ? hd("Networks") + nets.map((k) => ln(coin(k), NETS[k].name, `${NETS[k].net}${k === S.net ? " · current" : ""}`, `data-act="srch-go" data-x="net" data-n="${k}"`)).join("") : "";
  // "send" or "backup" means the button, "sol" means the coin: whichever starts with what you typed goes first
  const says = (l) => l.some((x) => [x[0], trText(x[0], "fr")].some((n) => { const t = plainTxt(n); return t === q || (t.startsWith(q) && !(best?.sc >= 80 && !small)); }) || (small && pt >= 1) || (say && srHit(typed, x) >= 1));
  const parts = netUp ? [netH, coinsH, manH, doH, setH] : vb || extra.length || says(acts) ? [doH, coinsH, manH, netH, setH] : says(sets) ? [setH, coinsH, doH, manH, netH] : people.length && people[0].k >= 3 && (small || !(best?.sc >= 80)) ? [manH, coinsH, doH, netH, setH] : [coinsH, manH, doH, netH, setH];
  const body = pendSec + adH + parts.join("");
  return body || (waiting ? `<div class="ex-wait">${[1, 2, 3].map(() => `<div class="cl"><span class="coin sk"></span><span class="cl-t"><b class="sk">&nbsp;</b><small class="sk">&nbsp;</small></span></div>`).join("")}</div>` : `<div class="empty art">${emptyArt("search")}<b>No matches</b><span>Try another name or network.</span><button class="btn sm ghost" data-act="srch-clear">Clear search</button></div>`);
}

const COIN_NAME = { SOL: "Solana", ETH: "Ethereum", POL: "Polygon", BNB: "BNB", AVAX: "Avalanche", TRX: "TRON", HYPE: "Hyperliquid", SUI: "Sui", BTC: "Bitcoin", XRP: "XRP", USDC: "USD Coin" };
function assetRow(a, chq, sav) {
  const x = A(a), u = usdOf(chq + sav, a), p = a === "usdc" ? { usd: 1, usd_24h_change: 0 } : S.prices[NETS[S.net].cg];
  const ch = p?.usd_24h_change;
  return `<button class="arow" data-act="panel" data-p="send" data-a="${a}">${assetCoin(a)}
    <span class="ar-t"><b>${COIN_NAME[x.unit] || x.unit}</b><small>${p?.usd != null ? money(p.usd) : x.unit}${ch != null && a !== "usdc" ? ` <span class="${ch >= 0 ? "up" : "dn"}">${ch >= 0 ? "+" : "−"}${pctTxt(Math.abs(ch), 2)}</span>` : ""}</small></span>
    ${spark(a)}<span class="ar-r"><b>${S.bal ? (u != null ? mask(money(u)) : mask(amt(chq + sav, a))) : "—"}</b><small>${mask(amt(chq + sav, a))} ${x.unit}${sav ? ` <span class="sv">${I.lock}${mask(amt(sav, a))}</span>` : ""}</small></span></button>`;
}

/** The last 24 hours of a coin's price, from any history already loaded (the week has a point an hour). */
function dayPts(cg) {
  const cut = Date.now() - 86400_000;
  for (const k of [1, 7]) { const q = S.series[`${cg}:${k}`]?.pts; if (!q?.length) continue; const d = q.filter(([t]) => t >= cut); if (d.length >= 6) return d.map(([, v]) => v); }
  return null;
}
const dayChange = (cg) => { const d = dayPts(cg); return d && d[0] > 0 ? ((d[d.length - 1] - d[0]) / d[0]) * 100 : null; };
/** A small line of the last 24 hours, in the colour of the change written next to it: the two always tell the same story. */
const lineDec = (v, dec) => (v >= 1000 ? Math.min(2, dec) : dec); // a long amount keeps its unit in view
function dayLine(cg, ch, W = 62, H = 28, cls = "dl-s") {
  if (cg === "usdc") return `<svg class="${cls} fl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M0,${H / 2}L${W},${H / 2}"/></svg>`;
  let v = Array.isArray(cg) ? cg : cg && ch != null ? dayPts(cg) : null; if (!v) return `<span class="${cls}"></span>`;
  if (v.length > 40) v = v.filter((_, i, l) => i % Math.ceil(l.length / 40) === 0 || i === l.length - 1);
  if (S.mock || globalThis.ECRIN_DEMO) { const a = v[v.length - 1] / (1 + ch / 100) - v[0]; v = v.map((x, i) => x + a * (1 - i / (v.length - 1))); } // pretend prices: the line starts where its change says
  const lo = Math.min(...v), sp = Math.max(...v) - lo || 1;
  const d = v.map((x, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * W).toFixed(1)},${(2 + (1 - (x - lo) / sp) * (H - 4)).toFixed(1)}`).join("");
  return `<svg class="${cls} ${ch >= 0 ? "up" : "dn"}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}
const chTxt = (ch) => `<small class="${ch >= 0 ? "up" : "dn"}" data-notr>${ch >= 0 ? "+" : "−"}${pctTxt(Math.abs(ch), 2)}</small>`;
/** One coin, one line: what it is and how much, its day, what it's worth. The same on Home and in Explore. */
function coinLine({ at, ic, name, sub, cg, ch, val, pk, cls = "" }) {
  const was = pk?.startsWith("m:") ? S.prevPx?.[cg] : null, px = S.prices[cg]?.usd, fl = was != null && px != null && was !== px ? (px > was ? " flash-up" : " flash-dn") : "";
  return `<button class="cl${cls}" ${at}>${ic}<span class="cl-t"><b>${name}</b><small>${sub}</small></span>${dayLine(cg, ch)}<span class="cl-r"><b${pk ? ` data-pk="${pk}" class="px${fl}"` : ""}>${val}</b>${ch != null ? chTxt(ch) : ""}</span></button>`;
}

/** A small price line for a token row: the coin over the chart's range; USDC stays flat at $1. */
function spark(cg) {
  const a = cg === "usdc" || cg === "native" ? (cg === "usdc" ? "usdc" : "native") : "x";
  if (cg === "native") cg = NETS[S.net].cg;
  const hit = S.series[`${cg}:${S.range}`], W = 54, H = 22;
  const vals = a === "usdc" ? [1, 1] : hit ? hit.pts.filter((_, i, l) => i % Math.max(1, Math.floor(l.length / 28)) === 0 || i === l.length - 1).map(([, v]) => v) : null;
  if (!vals) return `<span class="spark"></span>`;
  const lo = Math.min(...vals), hi = Math.max(...vals), sp = hi - lo || 1, up = vals[vals.length - 1] >= vals[0];
  const d = vals.map((v, i) => `${i ? "L" : "M"}${((i / (vals.length - 1)) * W).toFixed(1)},${(a === "usdc" ? H / 2 : 2 + (1 - (v - lo) / sp) * (H - 4)).toFixed(1)}`).join("");
  return `<svg class="spark ${a === "usdc" ? "flat" : up ? "up" : "dn"}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}"/></svg>`;
}

const ACT = { send: ["Sent", I.send], protect: ["Moved to Safe", I.protect], withdraw: ["Withdrawal started", I.clock], release: ["Released to Wallet", I.recv], cancel: ["Withdrawal cancelled", I.shield], vault: ["Safe opened", I.lock] };
/** Every network at once: reads chequing and savings on each, prices them, and adds it all up. */
/** Balances from the last visit, per account and network mode: shown the instant the wallet opens, then replaced by
 *  live ones. Only amounts are kept (no keys, no addresses), in this device's own storage. */
const snapKey = () => `snap:${S.mode || DEFAULT_MODE}:${curAcct()?.id || "hd0"}`;
// (the Safe screen shows it at once, marked as updating; nothing can be done with it until the live Safe confirms it)
const ownAddr = (d) => [ACCT?.sol?.publicKey?.toBase58?.(), ACCT?.evm?.address?.toLowerCase?.()].filter(Boolean).some((m) => m === String(d) || m === String(d).toLowerCase());
const slimW = (x) => ({ amount: x.amount, readyAt: x.readyAt, own: ownAddr(x.dest), ds: short(String(x.dest || "")) });
const slimS = (m) => (m ? { balance: m.balance, withdrawals: (m.withdrawals || []).map(slimW), withdrawDelay: m.withdrawDelay, dailyLimit: m.dailyLimit ?? null, tn: m.trusted?.length || 0 } : null);
const slimT = (t) => ({ ...slimS(t), withdrawals: (t.withdrawals || []).map((x) => ({ ...slimW(x), raw: String(x.raw ?? x.amount) })), addr: t.addr, sym: t.sym, dec: t.dec, raw: { balance: String(t.raw?.balance ?? t.balance) } });
const slimV = (v) => (v ? { main: slimS(v.main), usdc: v.usdc ? slimS(v.usdc) : null, toks: Object.fromEntries(Object.entries(v.toks || {}).map(([ad, t]) => [ad, slimT(t)])) } : null);
function saveSnap(rows) {
  try { if (!rows.some((r) => r.ok)) return; const keep = rows.map((r) => (r.ok ? r : r.last)).filter((r) => r?.b).map((r) => ({ k: r.k, b: JSON.parse(JSON.stringify(r.b, (_, x) => (typeof x === "bigint" ? Number(x) : x))), sv: r.v ? slimV(r.v) : r.sv || null, ok: true, snap: true }));
    if (keep.length) local.set({ [snapKey()]: { at: Date.now(), rows: keep } }); } catch (_) {}
}
/** The tokens and their prices from the last visit too, so the total is right the moment the wallet opens. */
function saveSnapX() {
  try { if (!S.extra || S.extraSnap) return; const l = S.extra.filter((t) => !t.nft && !tokHidden(t)).slice(0, 60).map((t) => ({ ...t, ok: tokCounts(t) })), px = {};
    for (const t of l) { const p = tokPxOf(t); if (p != null) px[brTokId(t.k, t.mint)] = p; }
    for (const r of S.all || []) for (const [ad, t] of Object.entries(r.v?.toks || {})) { const p = tokUsd(`tok:${ad}`, r.k); if (p != null) px[brTokId(r.k, t.addr)] = p; }
    const na = [...heldToks().keys()].filter((id) => PX_ANS.has(id) && !Object.keys(px).some((x) => x.toLowerCase() === id));
    local.set({ [`x${snapKey()}`]: JSON.parse(JSON.stringify({ l, px, na }, (_, x) => (typeof x === "bigint" ? String(x) : x))) }); } catch (_) {}
}
async function restoreSnap() {
  if (!S.extra) try { const k = `x${snapKey()}`, o = await local.get([k, "tokPref", "tokCg", "tokPics"]), x = o[k]; S.tokPref ||= o.tokPref || {}; S.tokCg ||= o.tokCg || {}; S.tokPics ||= o.tokPics || {};
    if (x?.l && !S.extra && k === `x${snapKey()}`) { S.extra = x.l; S.extraSnap = true; S.tokPx = { ...x.px, ...(S.tokPx || {}) }; for (const id of x.na || []) PX_ANS.add(id); } } catch (_) {}
  if (S.all) return; try { const k = snapKey(), o = await local.get(k), sn = o[k]; if (sn?.rows?.length && !S.all) { S.all = sn.rows; S.snapAt = sn.at; } } catch (_) {}
}
// One sweep at a time: asking again while one runs joins it (on a slow connection they used to pile up).
// (only the same account and networks: after a switch, a fresh sweep starts)
let allRun = null, allRunFor = null;
function loadAll() { const who = [ACCT, S.mode]; if (allRun && allRunFor[0] === who[0] && allRunFor[1] === who[1]) return allRun;
  const run = loadAllNow().finally(() => { if (allRun === run) allRun = null; }); allRun = run; allRunFor = who; return run; }
const SLOW_MS = 6000, GIVE_UP_MS = 25000;
async function loadAllNow() {
  S.toksKey = syncSafeToks();
  const { dev } = await local.get("dev"), acct = ACCT, mode = S.mode, keys = netKeys(), same = () => ACCT === acct && S.mode === mode;
  // Each network shows on the Safe screen the moment it answers; one that takes long is named as slow, never waited on.
  S.allWait = new Set(keys); S.allSlow = new Set();
  if (!S.extra && isMain()) loadExtras(dev, true).catch(() => {}); // (nothing kept from a last visit: the Wallet's tokens are read now, not after the slowest network)
  let painting = 0; const repaint = () => { if (painting) return; painting = requestAnimationFrame(() => { painting = 0; if (same() && S.panel?.p === "vault") bgDraw("panel", () => S.panel?.p === "vault" && renderPanel()); }); };
  const slowT = setTimeout(() => { if (!same()) return; for (const k of S.allWait) S.allSlow.add(k); if (S.allSlow.size) { repaint(); if (S.screen === "home" && !S.lnOk) bgDraw("root", () => S.screen === "home" && render()); } }, SLOW_MS);
  const arrive = (row) => { if (!same()) return; S.allWait.delete(row.k); S.allSlow.delete(row.k);
    if (!row.ok) { const was = (S.all || []).find((r) => r.k === row.k), l = was?.ok ? was : was?.last; if (l) row.last = l; } // (for the total only: nothing acts on it)
    if (!row.ok && (S.all || []).some((r) => r.k === row.k && r.ok)) { repaint(); return; } // keep what we had until the final sweep result
    const cur = (S.all || []).slice(), i = cur.findIndex((r) => r.k === row.k); if (i >= 0) cur[i] = row; else cur.push(row); S.all = cur; if (row.v?.toks) heldSoon(); repaint(); };
  const rows = await Promise.all(keys.map(async (k) => {
    const row = await Promise.race([readNet(k, dev), new Promise((r) => setTimeout(() => r({ k, ok: false, slow: true }), GIVE_UP_MS))]);
    arrive(row); return row;
  }));
  clearTimeout(slowT); if (same()) { S.allWait = new Set(); S.allSlow = new Set(); }
  finishAll(rows, acct, mode, dev);
}
async function readNet(k, dev) {
    try {
      const e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} });
      const FAIL = {}, [b, v0, st] = await Promise.all([e.balances(), e.vault().catch(() => FAIL), e.staking && stakeable(k) ? e.staking.fetch().catch(() => null) : null]);
      if (st) (S.stakes ||= {})[k] = st;
      // a Safe that couldn't be read this time keeps its last reading (it would otherwise count as empty)
      // (a reading from the last visit stays marked as such: shown, never acted on)
      const prev = (S.all || []).find((r) => r.k === k && r.ok), v = v0 === FAIL ? prev?.v || (k === S.net ? S.vault : null) || null : v0;
      return { k, b, v, sv: v0 === FAIL && !v ? prev?.sv : undefined, st, ok: true };
    } catch (_) { return { k, ok: false }; }
}
function finishAll(rows, acct, mode, dev) {
  if (ACCT !== acct || S.mode !== mode) return; // switched account or networks while this was loading
  S.all = rows; queueMicrotask(checkIncoming); saveSnap(rows); liveSync(); heldPrices(true); // (the Safe's tokens at once: the Wallet's list can take long)
  loadExtras(dev).then(() => { findTokens(dev).catch((e) => console.warn("find tokens", e)); return scanSafeToks(rows, dev); });
  if (S.panel?.p === "all") { S.panel.rows = rows; bgDraw("panel", () => S.panel?.p === "all" && renderPanel()); }
  if (S.panel?.p === "vault" || S.panel?.p === "rules" || S.panel?.p === "nets") bgDraw("panel", () => ["vault", "rules", "nets"].includes(S.panel?.p) && renderPanel());
  if (S.screen === "home" && !S.scrubbing) bgDraw("root", () => S.screen === "home" && !S.scrubbing && render());
  loadSeries();
}

// ------------------------------------------------------------------ every other token, spam hiding, collectibles

// Names that scam airdrops use to lure you to a site. Tokens like this are hidden until you choose to show them.
const SPAM_RE = /(https?:|www\.|\.(com|io|xyz|net|org|app|site|online|top|fun|vip|gift|info|live|claims?)\b|claim|visit|airdrop|reward|bonus|free\s|voucher|\$\d|✅|🎁)/i;
const isSpam = (t) => SPAM_RE.test(`${t.name || ""} ${t.symbol || ""}`);
const tokHidden = (t) => (S.tokPref?.[t.mint] === "hide") || (S.tokPref?.[t.mint] !== "show" && isSpam(t));
const tokAmt = (t) => Number(BigInt(t.raw)) / 10 ** t.dec;
/** A token's price in dollars, or null. USDT on Tron has no price feed: it counts at $1, like USDC. */
const tokPxOf = (t) => { if (!NETS[t.k]?.real) return null;
  if (NETS[t.k].fam === "tron") return t.mint === NETS[t.k].usdt ? 1 : null;
  const id = brTokId(t.k, t.mint), p = brC(id) === "native" ? S.prices[NETS[t.k].cg]?.usd : S.tokPx?.[id] ?? S.tokPx?.[`${t.k}:${String(t.mint).toLowerCase()}`]; return p != null && isFinite(p) ? Number(p) : null; };
/** Does this token count in your total? On Ethereum-style networks the list only holds tokens you added or swapped into,
 *  and ones from Ecrin's coin list. Solana shows whatever anyone sent you, so there a token has to be on that list, or be
 *  one you chose to show: a stranger's worthless coin with an invented price never inflates your total. */
const tokCounts = (t) => { const N = NETS[t.k]; if (!N?.real || t.nft || tokHidden(t)) return false;
  if (N.fam !== "sol") return true;
  return S.tokPref?.[t.mint] === "show" || brC(brTokId(t.k, t.mint)) === "native" || (tokIx() ? S.tokLogoIx.has(`${t.k}:${String(t.mint).toLowerCase()}`) : !!t.ok); };
/** Ecrin's coin list by network and contract, once it has loaded. */
const tokIx = () => { if (!S.tokLogoIx && S.coinIx?.length) { S.tokLogoIx = new Map(); for (const c of S.coinIx) for (const [n, v] of Object.entries(c.on || {})) S.tokLogoIx.set(`${n}:${String(v[0]).toLowerCase()}`, c); } return S.tokLogoIx; };
/** A held token's symbol and name, worked out once (worth() runs on every redraw). */
const FACE1 = new WeakMap();
const tokFace1 = (t) => { let f = FACE1.get(t); if (!f || f.ix !== S.tokLogoIx) { const m = tokMeta(t.k, t.mint); FACE1.set(t, f = { sym: m.sym, name: m.name, ix: S.tokLogoIx }); } return f; };
const tokName = (t) => t.name || t.symbol || `Token ${short(t.mint)}`;
const ipfs = (u) => String(u || "").replace(/^ipfs:\/\//, "https://ipfs.io/ipfs/").replace(/^ar:\/\//, "https://arweave.net/");
const safeImg = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u) ? u : "");
/** Finds tokens this account holds that nobody added by hand (ARB sent from an exchange…), on the EVM mainnets, from
 *  Ecrin's coin list. Every 30 minutes per account and network while the wallet is used, and on pull-to-refresh.
 *  What it finds joins the list of added tokens, so it can be sent, swapped, protected or hidden like any other. */
const TOK_SCAN = {};
async function findTokens(dev, force) {
  const acct = ACCT, who = acct?.evm?.address, mode = S.mode; if (!who || !isMain() || globalThis.ECRIN_DEMO) return;
  const due = netKeys().filter((k) => NETS[k].fam === "evm" && NETS[k].real && Date.now() - (TOK_SCAN[`${who}:${k}`] || 0) > (force ? 20_000 : 30 * 60_000)); if (!due.length) return;
  for (const k of due) TOK_SCAN[`${who}:${k}`] = Date.now();
  const coins = await coinIndex(); if (!coins.length) { for (const k of due) delete TOK_SCAN[`${who}:${k}`]; return; }
  const same = () => ACCT === acct && S.mode === mode; if (!same()) return;
  const found = await Promise.all(due.map(async (k) => {
    try { return [k, await engine({ web3, ethers, acct, net: k, dev: dev || {} }).findTokens(coins, (S.tokList?.[k] || []).map((t) => String(t.mint).toLowerCase()))]; }
    catch (_) { TOK_SCAN[`${who}:${k}`] = Date.now() - 28 * 60_000; return [k, []]; } // no answer: again in two minutes
  }));
  if (!found.some(([, l]) => l.length)) return;
  const cur = (await local.get("tokList")).tokList || {};
  for (const [k, l] of found) if (l.length) { const have = new Set((cur[k] || []).map((t) => String(t.mint).toLowerCase())); cur[k] = [...(cur[k] || []), ...l.filter((t) => !have.has(t.mint.toLowerCase()))]; }
  S.tokList = cur; await local.set({ tokList: cur }); if (same()) await loadExtras(dev);
}
const TOK_LAST = new Map(); let extraTry = 0;
/** early: a first reading, each network's tokens shown as they arrive; the full one follows. */
async function loadExtras(dev, early) {
  const acct = ACCT, mode = S.mode, pr = await local.get(["tokPref", "tokList", "nftMeta", "brTok"]); S.tokPref = pr.tokPref || {}; S.tokList = pr.tokList || {}; S.brTok = { ...(pr.brTok || {}), ...(S.brTok || {}) };
  const meta = pr.nftMeta || {};
  let lost = false; const held = S.extra || [], who = curAcct()?.id || "hd0", lists = await Promise.all(netKeys().map(async (k) => {
    const lk = `${mode || DEFAULT_MODE}:${who}:${k}`;
    try {
      const e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} });
      if (!e.listTokens) return [];
      const was = TOK_LAST.get(lk) || held.filter((t) => t.k === k), l = (await Promise.race([e.listTokens(NETS[k].fam === "evm" ? S.tokList[k] || [] : undefined), new Promise((_, no) => setTimeout(no, 10_000, new Error("slow")))])).map((t) => (t.err ? was.find((x) => x.mint === t.mint) : null) || { ...t, k });
      TOK_LAST.set(lk, l);
      if (early && S.mode === mode && ACCT === acct && (!S.extra || S.extraPart)) { S.extraPart = S.extraSnap = true; S.extra = [...(S.extra || []).filter((t) => t.k !== k), ...l.filter((t) => !t.usdc && BigInt(t.raw || 0) > 0n)]; if (l.length) { heldSoon(); bgDraw("root", () => S.screen === "home" && !S.scrubbing && render()); } }
      return l;
    } catch (_) { const l = TOK_LAST.get(lk) || held.filter((t) => t.k === k); if (!l.length && NETS[k].real) lost = true; return l; } // couldn't read it now: what it said last, never "nothing"
  }));
  if (S.mode !== mode || ACCT !== acct || (early && S.extra && !S.extraPart)) return; S.extraPart = false;
  // A token that couldn't be read, and that no earlier reading covers, would be missing from the total: read it again soon.
  lost ||= lists.flat().some((t) => t.err && !BigInt(t.raw || 0)); if (!lost) extraTry = 0; else if (!early && extraTry < 4) setTimeout(() => { if (S.mode === mode && ACCT === acct) loadExtras(dev); }, [2500, 6000, 15_000, 40_000][extraTry++]);
  S.extraSnap = false;
  S.delegs = lists.flat().filter((t) => t.delegate);
  S.extra = lists.flat().filter((t) => !t.usdc && BigInt(t.raw || 0) > 0n);
  S.nftMeta = { ...(S.nftMeta || {}), ...meta };
  if (S.screen === "home" && !S.scrubbing) bgDraw("root", () => S.screen === "home" && !S.scrubbing && render());
  // What each token is worth (Mainnet), so its row shows a value like your other coins.
  heldPrices();
  saveSnapX();
  if (S.panel?.p === "xtok" || S.panel?.p === "nft") bgDraw("panel", () => (S.panel?.p === "xtok" || S.panel?.p === "nft") && renderPanel());
  tokLogos();
  // tokens the Wallet holds are read in the Safe too: if the list grew, read the Safes again (once per change)
  if (early) return;
  const key = syncSafeToks(); if (S.mode === mode && key !== S.toksKey) { S.toksKey = key; refresh(); loadAll(); }
  // (last, so a slow picture never holds back a balance or a price) Pictures for collectibles (and token logos): read each item's public metadata file once, never for hidden spam.
  const need = S.extra.filter((t) => t.uri && !meta[t.mint] && !tokHidden(t)).slice(0, 24);
  await Promise.all(need.map(async (t) => {
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
      const j = await (await fetch(ipfs(t.uri), { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer" })).json(); clearTimeout(tm);
      meta[t.mint] = { img: safeImg(ipfs(j.image)), desc: String(j.description || "").slice(0, 400), col: String(j.collection?.name || j.symbol || "").slice(0, 40) };
    } catch (_) { meta[t.mint] = { img: "" }; }
  }));
  if (!need.length || S.mode !== mode || ACCT !== acct) return; await local.set({ nftMeta: meta }); S.nftMeta = meta;
  if (S.panel?.p === "xtok" || S.panel?.p === "nft") bgDraw("panel", () => (S.panel?.p === "xtok" || S.panel?.p === "nft") && renderPanel());
  else if (S.screen === "home" && !S.scrubbing) bgDraw("root", () => S.screen === "home" && !S.scrubbing && render());
}
/** Calm line drawings for empty screens, in the same thin-laser style as the Safe. */
function emptyArt(kind) {
  const ic = { coins: I.card, act: I.clock, nft: I.img, safe: I.shield, contacts: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"/></svg>', search: I.search }[kind] || I.shield;
  return `<span class="eart2" aria-hidden="true"><svg viewBox="0 0 120 120"><g transform="rotate(45 60 60)"><rect class="e-o" x="24" y="24" width="72" height="72" rx="18" pathLength="100"/><rect class="e-i" x="33" y="33" width="54" height="54" rx="13"/></g></svg><i>${ic}</i></span>`;
}
function letterIc(t) {
  // on test networks, test USDT/USDC show the real marks; on main networks a token's logo comes from Ecrin's coin list by
  // its contract (never by its name: a fake "USDT" gets its letter, not Tether's logo)
  const known = !NETS[t.k]?.real && { USDT: "usdt", USDC: "usdc" }[String(t.symbol || "").toUpperCase()]; if (known) return coin(known);
  const m = (t.k && t.mint && tokMeta(t.k, t.mint).logo) || S.nftMeta?.[t.mint]?.img; if (NETS[t.k]?.real && !t.nft) return tokPic(t.k, t.mint, t.symbol || t.name, m || "");
  const ch = esc((t.symbol || t.name || "?").replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase() || "?");
  const hue = [...t.mint].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return m ? `<span class="coin img"><img src="${esc(m)}" alt="" data-l="${ch}" decoding="sync" referrerpolicy="no-referrer"/></span>` : `<span class="coin letter" style="--h:${hue}">${ch}</span>`;
}
/** One token the Wallet holds, laid out like every other coin: its value on top, how much of it below. */
function tokRow({ t, usd, on, name }) {
  const n = (v) => v.toLocaleString(numLoc(), { maximumFractionDigits: v < 1 ? 6 : 4 }), tag = isSpam(t) ? ` · <span class="dn">Likely spam</span>` : usd != null && !on ? ` · <span>Not in your total</span>` : "";
  if (wide() && !S.panel) return deskRow({ at: `data-act="xtok" data-m="${esc(t.mint)}" data-n="${t.k}"`, ic: `${letterIc(t)}${netMini("", t.k, t.mint)}`, name: `<span data-notr>${esc(name || tokName(t))}</span>`, sub: `${mask(n(tokAmt(t)))} ${esc((t.symbol || "").slice(0, 10))}${tag}`, cg: null, val: usd != null ? mask(money(usd)) : "—", ch: null, cls: tokHidden(t) ? " muted" : "" });
  const cg = on ? S.tokCg?.[tokCgKey({ k: t.k, ad: t.mint })] : null;
  return coinLine({ at: `data-act="xtok" data-m="${esc(t.mint)}" data-n="${t.k}"`, ic: `<span class="cstack">${letterIc(t)}${netMini("", t.k, t.mint)}</span>`, name: `<span data-notr>${esc(name || tokName(t))}</span>`, sub: `<span data-notr>${mask(n(tokAmt(t)))} ${esc((t.symbol || "").slice(0, 10))}</span>${tag}`, cg, ch: cg ? dayChange(cg) : null, val: usd != null ? mask(money(usd)) : "—", cls: tokHidden(t) ? " muted" : "" });
}
/** Tokens you hid, and likely spam: behind one line at the end of the list, never counted. */
function hiddenRows() {
  const list = (S.extra || []).filter((t) => !t.nft && tokHidden(t)), hid = list.length;
  return hid ? `<button class="hid-note btnish" data-act="tog-hidden">${I.eyeOff}${hid} hidden token${hid > 1 ? "s" : ""} · ${S.showHid ? "Hide them" : "Show"}</button>${S.showHid ? list.map((t) => { const px = tokPxOf(t); return tokRow({ t, usd: px != null ? tokAmt(t) * px : null, on: false }); }).join("") : ""}` : "";
}
function nftGrid() {
  const all = (S.extra || []).filter((t) => t.nft), list = all.filter((t) => !tokHidden(t)), hid = all.length - list.length;
  if (!S.extra || S.extraSnap) return `<section class="nfts">${[1, 2, 3, 4].map(() => `<div class="nft sk"></div>`).join("")}</section>`;
  if (!list.length) return `<section class="list"><div class="empty art">${emptyArt("nft")}<b>No collectibles yet</b><span>NFTs you own on Solana show up here.${hid ? ` ${hid} hidden as likely spam.` : ""}</span></div></section>`;
  return `<section class="nfts">${list.map((t) => { const m = S.nftMeta?.[t.mint] || {}; return `<button class="nft" data-act="nft" data-m="${esc(t.mint)}">${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy" referrerpolicy="no-referrer"/>` : `<span class="nft-ph">${I.img}</span>`}<span class="nft-n">${esc(tokName(t))}</span></button>`; }).join("")}</section>
    ${hid ? `<p class="fine pad">${hid} collectible${hid > 1 ? "s" : ""} hidden as likely spam.</p>` : ""}`;
}
function xtokView() {
  const P = S.panel, t = (S.extra || []).find((x) => x.mint === P.m && x.k === P.n);
  if (!t) return `${phead("Token")}<p class="fine pad">This token isn't in this account anymore.</p>`;
  const N = NETS[t.k], m = S.nftMeta?.[t.mint] || {}, hidden = tokHidden(t);
  if (P.step === "sending" || P.step === "done") return motionView(P, { kind: "send", N, title: ["Sending", "Sent"], amount: `${esc(numShow(P.amount))} ${esc(t.symbol || tokName(t))}`, line: `to <span class="mono">${esc(short(P.to))}</span>`, rows: [["To", `<span class="mono wrap">${esc(P.to)}</span>`]] });
  if (P.step === "review") return `${phead("Review")}
    <div class="rv-amt">${letterIc(t)}<b>${esc(numShow(P.amount))} <small>${esc(t.symbol || "")}</small></b><span>${esc(tokName(t))}</span></div>
    <div class="tk-info"><div><span>From</span><b>${esc(acNm(curAcct().name))}</b></div><div><span>To</span><b class="mono wrap">${esc(P.to)}</b></div><div><span>Network</span><b>${N.name} ${N.net}</b></div><div><span>Network fee</span><b>${esc(N.fam === "sol" ? frNum("≈ 0.000005 SOL") : "a little " + N.unit + " for gas")}</b></div></div>
    ${P.lookalike ? lookalikeNote(P) : P.newTo ? `<div class="note warn">${I.shield}<span>You've never sent to this address from Ecrin. Check the first and last characters against where you copied it.</span></div>` : ""}
    <div class="pfoot">${hold("Hold to send")}<button class="btn ghost" data-act="x-back">Back</button></div>`;
  return `${phead(t.nft ? "Collectible" : esc(t.symbol || "Token"))}
    ${t.nft ? `<div class="nft-big">${m.img ? `<img src="${esc(m.img)}" alt="" referrerpolicy="no-referrer"/>` : `<span class="nft-ph">${I.img}</span>`}</div>` : `<div class="tk-top">${letterIc(t)}<span><b>${esc(tokName(t))}</b><small>${N.name}</small></span></div>
    <div class="tk-bal"><b>${mask(tokAmt(t).toLocaleString(numLoc(), { maximumFractionDigits: 6 }))} ${esc(t.symbol || "")}</b><small>${(() => { const px = S.tokPx?.[brTokId(t.k, t.mint)]; return px ? `≈ ${mask(money(tokAmt(t) * px))}` : N.real ? "No price yet" : "No market price on test networks"; })()}</small></div>`}
    ${t.nft ? `<h3 class="nft-t">${esc(tokName(t))}</h3>${m.col ? `<p class="fine">${esc(m.col)}</p>` : ""}${m.desc ? `<p class="tk-about">${esc(m.desc)}</p>` : ""}` : ""}
    ${isSpam(t) ? `<div class="note warn">${I.warn}<span>This looks like a scam airdrop: its name points you to a website. Don't visit it or try to sell it there, it's how drainers get you.</span></div>` : ""}
    ${hidden && !isSpam(t) ? "" : ""}
    ${!t.nft && !isSpam(t) ? `<div class="xsend"><label class="fld"><span>Send to</span><input data-xto placeholder="${addrHint(N)}" value="${esc(P.to || "")}" autocomplete="off" spellcheck="false"/></label>
      <label class="fld"><span>Amount</span><input data-xamt inputmode="decimal" placeholder="0" value="${esc(numShow(P.amount || ""))}"/></label>
      <button class="btn primary" data-act="xsend">${I.send}Review and send</button></div>` : ""}
    <div class="tk-info"><div><span>Network</span><b>${N.name} ${N.net}</b></div><div><span>Token address</span><b class="mono">${short(t.mint)} <button class="ib sm" data-act="copy" data-what="Token address copied" data-v="${esc(t.mint)}" aria-label="Copy">${I.copy}</button></b></div></div>
    <div class="acc-acts">${N.explorer("token", t.mint) ? `<a class="btn" href="${N.explorer(N.fam === "evm" || N.fam === "tron" || N.fam === "sui" ? "token" : "address", t.mint)}" target="_blank">${I.ext}Explorer</a>` : ""}
      <button class="btn" data-act="tok-pref" data-m="${esc(t.mint)}">${hidden ? `${I.eye}Show in list` : `${I.eyeOff}Hide`}</button></div>`;
}
/** Who can move your tokens without asking again, and a Revoke button for each. */
async function loadPerms() {
  const P = S.panel; if (!P || P.p !== "perms") return;
  const { apLog = [], dev } = await local.get(["apLog", "dev"]);
  const mineE = ACCT.evm?.address, seen = new Set(), evm = [];
  for (const e of apLog) {
    if (!e.permit?.spender || !e.permit?.token || e.from !== mineE || e.kind !== "tx") continue;
    const id = `${e.k}:${e.permit.token}:${e.permit.spender}`.toLowerCase(); if (seen.has(id)) continue; seen.add(id);
    evm.push({ ...e.permit, k: e.k, origin: e.origin });
  }
  const live = await Promise.all(evm.filter((x) => NETS[x.k]).map(async (x) => {
    try { const e = engine({ web3, ethers, acct: ACCT, net: x.k, dev: dev || {} }); const left = await Promise.race([e.allowance(x.token, x.spender), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]); /* a slow network never blocks the page */ if (!(left > 0n)) return null; const ti = await Promise.race([e.tokenInfo(x.token), new Promise((r) => setTimeout(() => r(null), 5000))]).catch(() => null); return { ...x, left: String(left), sym: ti?.symbol || null, dec: ti?.dec ?? null }; } catch (_) { return null; }
  }));
  P.evm = live.filter(Boolean); P.sol = S.delegs || []; P.ready = true;
  P.permits = apLog.filter((e) => e.kind === "typed" && e.permit && e.from === mineE).length;
  renderPanel();
}
function permsView() {
  const P = S.panel;
  if (!P.ready && !P.loading) { P.loading = true; setTimeout(loadPerms, 0); } // opened from anywhere, it still loads
  if (!P.ready) return `${phead("Permissions")}<div class="ap-load"><div class="sk"></div><div class="sk"></div><small>Checking every network…</small></div>`;
  const big = (v) => BigInt(v) > 10n ** 30n;
  const sol = P.sol.map((t) => `<div class="arow perm"><span class="cstack">${letterIc(t)}<span class="cmini">${coin(t.k)}</span></span>
      <span class="ar-t"><b>${esc(t.usdc ? "USDC" : tokName(t))}</b><small>${short(t.delegate)} can move ${Number(BigInt(t.delegated)) / 10 ** t.dec} without asking</small></span>
      <button class="btn sm danger" data-act="revoke" data-f="sol" data-acct="${esc(t.acct)}">Revoke</button></div>`);
  const evm = P.evm.map((x, i) => `<div class="arow perm"><span class="cstack"><span class="coin letter" style="--h:210">${I.ban}</span><span class="cmini">${coin(x.k)}</span></span>
      <span class="ar-t"><b>${esc(host(x.origin))}</b><small>${short(x.spender)} can take ${big(x.left) ? `all your ${x.sym ? esc(x.sym) : `token ${short(x.token)}`}` : x.sym && x.dec != null ? `up to ${(Number(BigInt(x.left)) / 10 ** x.dec).toLocaleString(numLoc(), { maximumFractionDigits: 4 })} ${esc(x.sym)}` : `some of token ${short(x.token)}`} on ${esc(NETS[x.k].name)}</small></span>
      <button class="btn sm danger" data-act="revoke" data-f="evm" data-i="${i}">Revoke</button></div>`);
  const all = [...sol, ...evm];
  return `${phead("Permissions")}
    <p class="p-intro">Sites you used may still be allowed to move your tokens without asking again. Drainers rely on old permissions you forgot about. Revoke any you don't need.</p>
    <section class="list">${all.length ? all.join("") : `<div class="empty art">${emptyArt("safe")}<b>No open permissions</b><span>Nobody can move your tokens without asking you first.</span></div>`}</section>
    ${P.permits ? `<p class="fine pad">You also signed ${P.permits} permit${P.permits > 1 ? "s" : ""} (off-chain signatures). They expire on their own and can't be listed here.</p>` : ""}`;
}

function addTokView() {
  const P = S.panel, evm = netKeys().filter((k) => NETS[k].fam === "evm"), k = evm.includes(P.net) ? P.net : evm.includes(S.net) ? S.net : evm[0], N = NETS[k];
  const pv = P.info;
  if (P.res === undefined && !P.addr) setTimeout(searchTok, 0); // suggestions for this network as soon as the screen opens
  return `${phead("Add a token")}<div class="pad">
    <p class="p-intro">Search a token by name, or paste its contract address. Several tokens can share a name: the price tells you which one is real.</p>
    <div class="fld"><span>Network</span>
      <button type="button" class="dd" data-act="dd" aria-expanded="${!!P.dd}">${coin(k)}<b>${N.name}</b><small>${N.net}</small>${I.chev}</button>
      ${P.dd ? `<div class="dd-menu" role="listbox">${evm.map((n) => `<button type="button" role="option" class="dd-o${n === k ? " on" : ""}" data-act="dd-pick" data-n="${n}">${coin(n)}<b>${NETS[n].name}</b><small>${NETS[n].net}</small>${n === k ? I.check : ""}</button>`).join("")}</div>` : ""}
    </div>
    <label class="fld"><span>Token</span><input data-taddr placeholder="Name, symbol or 0x… address" value="${esc(P.addr || "")}" autocomplete="off" spellcheck="false"/></label>
    <div class="tk-prev" data-tprev>${tokPrevHTML(P)}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="tok-add" ${pv?.symbol && !P.busy ? "" : "disabled"}>${P.busy ? `<i class="spin"></i>` : ""}Add ${pv?.symbol ? esc(pv.symbol) : "token"}</button></div></div>`;
}
const tokPx = (n) => (n == null ? "" : n >= 1 ? money(n) : n >= 0.01 ? money(n, { maximumFractionDigits: 4 }) : money(n, { maximumSignificantDigits: 3 }));
const tokBig = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(n >= 1e11 ? 0 : 1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));
/** A searched coin's 24h volume and market cap, the two numbers it is ranked by: "Vol $928K · MC $1.2B". */
const tokStats = (vol, mcap) => [vol > 0 ? `Vol $${tokBig(vol)}` : "", mcap > 0 ? `MC $${tokBig(mcap)}` : ""].filter(Boolean).join(" · ");
const tokFace = (t) => (t.logo ? coin(t.logo) : t.icon ? `<span class="coin img" aria-hidden="true"><img src="${esc(t.icon)}" alt="" decoding="sync" referrerpolicy="no-referrer"/></span>`
  : `<span class="coin letter" style="--h:${[...t.address].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)}">${esc((t.symbol || "?").charAt(0))}</span>`);
function tokPrevHTML(P) {
  const pv = P.info;
  if (P.looking) return `<span class="coin sk"></span><span><b class="sk-t">Looking up the token…</b><small>Reading it from ${esc(NETS[addTokNet(P)].name)}</small></span>`;
  if (pv?.err) return `<span class="err">${esc(pv.err)}</span>`;
  if (pv?.symbol) { const pk = P.picked?.address?.toLowerCase() === pv.mint.toLowerCase() ? P.picked : null;
    return `${pk ? tokFace(pk) : `<span class="coin letter" style="--h:${[...pv.mint].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)}">${esc(pv.symbol.charAt(0))}</span>`}<span><b>${esc(pv.name)}</b><small>${esc(pv.symbol)} · ${pv.dec} decimals · ${short(pv.mint)}</small></span>${pk?.price != null ? `<span class="tk-p"><b>${tokPx(pk.price)}</b><small>${pk.test ? "Test token" : `Liquidity $${tokBig(pk.liq)}`}</small></span>` : ""}`; }
  if (P.searching && !P.res?.length) return `<div class="tk-res">${[1, 2, 3].map(() => `<div class="tk-r sk-r"><span class="coin sk"></span><span class="tk-n"><b class="sk-t">&nbsp;</b></span></div>`).join("")}</div>`;
  if (P.res) {
    if (!P.res.length) return `<span class="tk-none">${P.resErr ? esc(P.resErr) : P.q ? `No token called “${esc(P.q)}” on ${esc(NETS[addTokNet(P)].name)} ${esc(NETS[addTokNet(P)].net)}. Paste its contract address instead.` : ""}</span>`;
    const same = {}; P.res.forEach((t) => { const s = t.symbol.toUpperCase(); same[s] = (same[s] || 0) + 1; });
    const seen = new Set();
    return `<div class="tk-res">${P.q ? "" : `<span class="tk-h">On ${esc(NETS[addTokNet(P)].name)} ${esc(NETS[addTokNet(P)].net)}</span>`}${P.res.map((t) => {
      const s = t.symbol.toUpperCase(), first = !seen.has(s); seen.add(s);
      const tag = t.have ? `<i class="tk-tag">Added</i>` : t.test ? "" : same[s] > 1 && first ? `<i class="tk-tag ok">Most traded</i>` : t.liq < 10_000 ? `<i class="tk-tag warn">Low liquidity</i>` : "";
      return `<button type="button" class="tk-r" data-act="tok-pick" data-a="${esc(t.address)}" ${t.have ? "disabled" : ""}>${tokFace(t)}<span class="tk-n"><b>${esc(t.name)}${tag}</b><small>${esc(t.symbol)} · ${short(t.address)}</small></span><span class="tk-p"><b>${t.price != null ? tokPx(t.price) : "—"}</b><small>${t.test ? "Test token" : tokStats(t.vol, t.mcap) || `Liq. $${tokBig(t.liq)}`}</small></span></button>`;
    }).join("")}</div>${P.res.some((t) => t.test) ? `<p class="tk-note">Test networks have no markets: test tokens show the price of the real coin they stand for.</p>` : ""}`;
  }
  return "";
}
const addTokNet = (P) => { const evm = netKeys().filter((k) => NETS[k].fam === "evm"); return evm.includes(P.net) ? P.net : evm.includes(S.net) ? S.net : evm[0]; };
// Updates the preview and the Add button in place, so the address field keeps its cursor and the keyboard stays put.
function paintTokPrev() {
  const P = S.panel, box = $("#panel [data-tprev]"), btn = $("#panel [data-act='tok-add']"); if (!P || !box) return renderPanel();
  box.innerHTML = tokPrevHTML(P); translate(box, S.lang);
  if (btn) { btn.disabled = !P.info?.symbol || !!P.busy; btn.textContent = trText(`Add ${P.info?.symbol || "token"}`, S.lang); }
}
async function previewTok() {
  const P = S.panel; if (!P || P.p !== "addTok") return;
  const k = addTokNet(P), addr = (P.addr || "").trim(), key = `${k}:${addr.toLowerCase()}`;
  if (!addr || !/^0x[0-9a-fA-F]*$/.test(addr)) { P.info = null; P.looking = false; P.lastKey = null; return searchTok(); } // a name: search
  P.res = null;
  if (key === P.lastKey && (P.info || P.looking)) return; // nothing changed
  P.lastKey = key; P.info = null; P.looking = false;
  // only judge the address once it's complete: no error while it's still being typed or pasted
  if (!ethers.isAddress(addr)) { if (/^0x[0-9a-fA-F]{40,}$/.test(addr) || addr.length >= 42) P.info = { err: "That isn't a contract address." }; return paintTokPrev(); }
  S.tokCache ||= {}; if (S.tokCache[key]) { P.info = S.tokCache[key]; return paintTokPrev(); }
  P.looking = true; paintTokPrev(); const ticket = (P.ticket = (P.ticket || 0) + 1);
  try {
    const info = await tokInfoAt(k, addr);
    if (ticket !== P.ticket || S.panel !== P) return;
    S.tokCache[key] = info; P.info = info;
  } catch (e) { if (ticket !== P.ticket || S.panel !== P) return; P.info = { err: e?.message === "demo" ? "The demo can't read real tokens. In Ecrin Wallet, any token address works here." : e?.message === "slow" ? `${NETS[k].name} is slow to answer. Try again in a moment.` : `No token at that address on ${NETS[k].name}.` }; P.lastKey = null; }
  P.looking = false; paintTokPrev();
}
async function tokInfoAt(k, addr) {
  const key = `${k}:${addr.toLowerCase()}`; S.tokCache ||= {}; if (S.tokCache[key]) return S.tokCache[key];
  const { dev } = await local.get("dev");
  const eg = engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }); if (!eg.tokenInfo) throw new Error("demo");
  const info = await Promise.race([eg.tokenInfo(addr), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 10_000))]);
  return (S.tokCache[key] = info);
}

// ---- token search by name
// Mainnets: live market search (name → contract, price, liquidity) via ecrinprotocol.app/api/tokens.
// Test networks have no markets, so a short list of well-known test tokens. Each one is read from the chain before
// it is shown and must answer with the symbol expected, so a wrong or retired address is never offered.
const TOKENS_API = "https://ecrinprotocol.app/api/tokens";
const DEX_CHAIN = { 1: "ethereum", 8453: "base", 42161: "arbitrum", 10: "optimism", 137: "polygon", 56: "bsc", 43114: "avalanche" };
const TT = (a, sym, cg, words, logo) => ({ a, sym: [].concat(sym), cg, words, logo });
const TEST_TOKENS = {
  eth: [TT("0x08210F9170F89Ab7658F0B5E3fF39b0E03C594D4", "EURC", "euro-coin", "euro coin circle"), TT("0x779877A7B0D9E8603169DdbD7836e478b4624789", "LINK", "chainlink", "chainlink"),
    TT("0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14", "WETH", "ethereum", "wrapped ether ethereum", "eth"), TT("0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", "UNI", "uniswap", "uniswap")],
  base: [TT("0x808456652fdb597867f38412077A9182bf77359F", "EURC", "euro-coin", "euro coin circle"), TT("0x4200000000000000000000000000000000000006", "WETH", "ethereum", "wrapped ether ethereum", "eth"),
    TT("0xE4aB69C077896252FAFBD49EFD26B5D171A32410", "LINK", "chainlink", "chainlink")],
  arb: [TT("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73", "WETH", "ethereum", "wrapped ether ethereum", "eth"), TT("0xb1D4538B4571d411F07960EF2838Ce337FE1E80E", "LINK", "chainlink", "chainlink")],
  op: [TT("0x4200000000000000000000000000000000000006", "WETH", "ethereum", "wrapped ether ethereum", "eth"), TT("0xE4aB69C077896252FAFBD49EFD26B5D171A32410", "LINK", "chainlink", "chainlink")],
  pol: [TT("0x0Fd9e8d3aF1aaee056EB9e802c3A762a667b1904", "LINK", "chainlink", "chainlink"), TT("0x360ad4f9a9A8EFe9A8DCB5f461c4Cc1047E1Dcf9", ["WPOL", "WMATIC"], "polygon-ecosystem-token", "wrapped pol polygon matic")],
  bnb: [TT("0x84b9B910527Ad5C03A9Ca831909E21e236EA7b06", "LINK", "chainlink", "chainlink"), TT("0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd", "WBNB", "binancecoin", "wrapped bnb binance")],
  avax: [TT("0x5E44db7996c682E92a960b65AC713a54AD815c6B", "EURC", "euro-coin", "euro coin circle"), TT("0x0b9d5D9136855f6FEc3c0993feE6E9CE8a297846", "LINK", "chainlink", "chainlink"),
    TT("0xd00ae08403B9bbb9124bB305C09058E32C39A48c", "WAVAX", "avalanche-2", "wrapped avax avalanche")],
};
async function cgPrices(ids) {
  S.cgPx ||= {}; const want = [...new Set(ids)].filter((id) => !(id in S.cgPx));
  if (want.length) { try { const j = await getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${want.join(",")}&vs_currencies=usd`); for (const id of want) S.cgPx[id] = j?.[id]?.usd ?? null; } catch (_) {} }
  return (id) => S.cgPx[id] ?? S.prices?.[id]?.usd ?? null;
}
async function testTokens(k, q) {
  const N = NETS[k], have = new Set((S.tokList[k] || []).map((t) => t.mint.toLowerCase()));
  const all = [...(N.usdc ? [TT(N.usdc, "USDC", "usd-coin", "usd coin circle dollar", "usdc")] : []), ...(TEST_TOKENS[k] || [])];
  const ql = q.toLowerCase(), hits = all.filter((t) => !ql || t.sym.some((s) => s.toLowerCase().startsWith(ql)) || t.words.includes(ql));
  const px = await cgPrices(hits.map((t) => t.cg));
  const rows = await Promise.all(hits.map(async (t) => {
    try { const info = await tokInfoAt(k, ethers.getAddress(t.a.toLowerCase())); if (!t.sym.includes(info.symbol.toUpperCase())) return null;
      const isUsdc = N.usdc && info.mint.toLowerCase() === N.usdc.toLowerCase();
      return { address: info.mint, name: info.name, symbol: info.symbol, price: px(t.cg), test: true, logo: t.logo, have: isUsdc || have.has(info.mint.toLowerCase()) };
    } catch (_) { return null; }
  }));
  return rows.filter(Boolean);
}
async function marketTokens(k, q) {
  const chain = DEX_CHAIN[NETS[k].E?.chainId]; if (!chain || q.length < 2) return [];
  const j = await getJSON(`${TOKENS_API}?chain=${chain}&q=${encodeURIComponent(q)}`), have = new Set((S.tokList[k] || []).map((t) => t.mint.toLowerCase()));
  return (j?.tokens || []).filter((t) => ethers.isAddress(t.address)).map((t) => ({ ...t, address: ethers.getAddress(t.address.toLowerCase()), have: have.has(t.address.toLowerCase()) }));
}
async function searchTok() {
  const P = S.panel; if (!P || P.p !== "addTok") return;
  const k = addTokNet(P), q = (P.addr || "").trim(), key = `${k}|${q.toLowerCase()}`;
  if (key === P.sKey && (P.res || P.searching)) return;
  P.sKey = key; P.q = q; P.searching = true; P.resErr = null; if (!P.res) P.res = null; paintTokPrev();
  const ticket = (P.sTicket = (P.sTicket || 0) + 1);
  let res = [], err = null;
  try { const [a, b] = await Promise.all([testTokens(k, q), marketTokens(k, q).catch(() => { err = "Market prices are unreachable right now. You can still paste a contract address."; return []; })]); res = [...a, ...b]; } catch (_) {}
  if (ticket !== P.sTicket || S.panel !== P) return;
  P.searching = false; P.res = res; P.resErr = res.length ? null : err; paintTokPrev();
}

function allView() {
  const rows = S.panel.rows, px = (k) => S.prices[NETS[k].cg]?.usd;
  if (!rows) return `${phead("All assets")}<div class="all-total"><span class="lbl">Across every network</span><div class="big sk">&nbsp;</div></div><section class="list">${[1, 2, 3, 4].map(() => `<div class="arow"><span class="coin sk"></span><span class="ar-t"><b class="sk">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</b></span></div>`).join("")}</section>`;
  const items = [];
  for (const r of rows.filter((r) => r.ok)) {
    const N = NETS[r.k], natC = r.b.native, natS = r.v?.main?.balance || 0, uC = r.b.usdc || 0, uS = r.v?.usdc?.balance || 0;
    const nUsd = px(r.k) != null ? ((natC + natS) / BASE) * px(r.k) : null;
    if (natC + natS > 0) items.push({ k: r.k, coin: r.k, unit: N.unit, name: COIN_NAME[N.unit] || N.unit, net: nname(N), chq: natC / BASE, sav: natS / BASE, usd: nUsd, dec: N.unit === "SOL" ? 4 : 5 });
    if (uC + uS > 0) items.push({ k: r.k, coin: "usdc", unit: "USDC", name: "USD Coin", net: nname(N), chq: uC / USDC_BASE, sav: uS / USDC_BASE, usd: (uC + uS) / USDC_BASE, dec: 2 });
  }
  const total = items.reduce((s, i) => s + (i.usd || 0), 0), saved = items.reduce((s, i) => s + (i.usd != null && i.chq + i.sav ? (i.usd * i.sav) / (i.chq + i.sav) : 0), 0);
  // By coin: SOL, ETH (all Ethereum-style networks together), POL, USDC.
  const byCoin = {};
  for (const i of items) { const c = (byCoin[i.unit] ||= { unit: i.unit, coin: i.unit === "USDC" ? "usdc" : i.unit === "ETH" ? "eth" : i.coin, usd: 0, amt: 0, dec: i.dec }); c.usd += i.usd || 0; c.amt += i.chq + i.sav; }
  const coins = Object.values(byCoin).sort((a, b) => b.usd - a.usd), COL = { SOL: "#9945ff", ETH: "#7d97ff", POL: "#a26bff", BNB: "#f0b90b", AVAX: "#e84142", TRX: "#ff060a", USDC: "#2775ca", HYPE: "#50d2c1" };
  const n = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d });
  return `${phead("All assets")}
    <div class="all-total"><span class="lbl">Across every network</span><div class="big">${mask(fig(money(total)))}</div>
      <span class="sub">${total ? `${Math.round((saved / total) * 100)}% protected in your Safe` : "Nothing here yet"}</span></div>
    ${total ? `<div class="alloc">${coins.map((c) => `<i style="flex:${c.usd || 0.0001};background:${COL[c.unit] || "#888"}"></i>`).join("")}</div>
    <div class="alloc-l">${coins.filter((c) => c.usd / total >= 0.005).map((c) => `<span><i style="background:${COL[c.unit] || "#888"}"></i>${c.unit} ${pctTxt(Math.round((c.usd / total) * 100), 0)}</span>`).join("")}</div>` : ""}
    <div class="list-h"><b>By network</b><span>Wallet · Safe</span></div>
    <section class="list">${items.length ? items.sort((a, b) => (b.usd || 0) - (a.usd || 0)).map((i) => `<button class="arow" data-act="net-go" data-n="${i.k}"><span class="cstack">${coin(i.coin)}${netMini(i.coin, i.k, i.tok ? tokAddrOf(i.a) : "")}</span>
      <span class="ar-t"><b>${i.net}</b><small>${i.unit} · ${mask(n(i.chq, i.dec))}${i.sav ? ` <span class="sv">${I.lock}${mask(n(i.sav, i.dec))}</span>` : ""}</small></span>
      <span class="ar-r"><b>${i.usd != null ? mask(money(i.usd)) : "—"}</b><small>${mask(n(i.chq + i.sav, i.dec))} ${i.unit}</small></span></button>`).join("")
      : `<div class="empty">${I.shield}<b>No coins yet</b><span>${isMain() ? "Use Receive to add coins on any network." : "Use Receive to get test coins on any network."}</span></div>`}</section>
    ${rows.some((r) => !r.ok) ? `<p class="fine pad">Couldn't reach ${rows.filter((r) => !r.ok).map((r) => NETS[r.k].name).join(", ")} right now.</p>` : ""}`;
}

/** The network picker: Mainnet or Testnet, your networks first with what you hold on each, then every other one. */
function netsView() {
  const rows = Object.fromEntries((S.all || []).map((r) => [r.k, r])), w = worth();
  const usdOn = (k) => w.items.filter((i) => i.k === k).reduce((t, i) => t + (i.usd || 0), 0);
  const addrOf = (k) => { const N = NETS[k]; return N.fam === "sol" ? ACCT?.sol?.publicKey?.toBase58?.() : N.fam === "tron" ? (ACCT?.tron ? toTron(ACCT.tron.address) : "") : N.fam === "sui" ? suiOf(ACCT) : N.fam === "btc" ? btcAddress(ACCT, N) : N.fam === "xrp" ? xrpAddress(ACCT) : ACCT?.evm?.address; };
  const keys = netKeys(), mine = keys.filter((k) => usdOn(k) > 0 || rows[k]?.v).sort((a, b) => usdOn(b) - usdOn(a)), rest = keys.filter((k) => !mine.includes(k));
  // When none could be reached (offline), say it once at the top instead of under every network
  const allDown = !!S.all && keys.length > 1 && keys.every((k) => rows[k] && !rows[k].ok);
  const row = (k) => { const N = NETS[k], r = rows[k], st = !S.all ? "" : r?.ok ? "ok" : "down", v = usdOn(k);
    return `<button class="nr${k === S.net ? " on" : ""}" data-act="net-go" data-n="${k}">${coin(k)}
      <span class="nr-t"><b>${esc(N.name)}${r?.v ? `<i class="nr-safe">${I.lock}Safe</i>` : ""}</b><small>${st === "down" && !allDown ? "Can't reach it right now" : `${esc(N.net)} · <span class="mono">${esc(short(addrOf(k) || ""))}</span>`}</small></span>
      <span class="nr-r">${v ? `<b>${mask(money(v))}</b>` : `<small>—</small>`}</span>${k === S.net ? `<i class="nr-ck">${I.check}</i>` : ""}</button>`; };
  return `${phead("Networks")}
    <div class="nets">${allDown ? `<div class="banner">Ecrin can't reach the networks right now. Your coins are safe where they are.<button class="btn sm ghost" data-act="bal-retry">Retry</button></div>` : ""}
      ${STORE ? "" : `<div class="nets-mode"><span class="seg">${[["main", "Mainnet"], ["test", "Testnet"]].map(([m, l]) => `<button data-act="net-mode" data-v="${m}" aria-pressed="${(S.mode || DEFAULT_MODE) === m}">${l}</button>`).join("")}</span>
        <p>${isMain() ? `${keys.length} networks` : `Test coins with no value · ${keys.length} networks`}</p></div>`}
      ${mine.length ? `<div class="list-h"><b>Your networks</b><span>${mask(money(mine.reduce((t, k) => t + usdOn(k), 0)))}</span></div><section class="list nlist">${mine.map(row).join("")}</section>` : ""}
      ${rest.length ? `<div class="list-h"><b>${mine.length ? "Other networks" : "All networks"}</b><span>${rest.length}</span></div><section class="list nlist">${rest.map(row).join("")}</section>` : ""}
      <p class="fine pad">Ethereum-style networks share one address. Coins sent on the wrong network can be lost: check the network before you send.</p>
    </div>`;
}

const host = (o) => { try { return new URL(o).hostname.replace(/^www\./, ""); } catch (_) { return String(o || "a website"); } };
const nameFor = (k, a) => (a && S.book?.[NETS[k]?.fam]?.[a]) || null;
const who = (k, a) => esc(nameFor(k, a) || short(a));
/** Activity from every network of this account, newest first, plus coins received (read from the chain) and website approvals. */
async function loadActivity() {
  const keys = netKeys(), addrOf = (k) => (NETS[k].fam === "sol" ? ACCT.sol?.publicKey.toBase58() : NETS[k].fam === "tron" ? (ACCT.tron ? toTron(ACCT.tron.address) : null) : NETS[k].fam === "sui" ? suiOf(ACCT) : NETS[k].fam === "btc" ? btcAddress(ACCT, NETS[k]) : NETS[k].fam === "xrp" ? xrpAddress(ACCT) : ACCT.evm?.address);
  const st = await local.get([...keys.map((k) => `act:${k}:${addrOf(k)}`), "apLog"]);
  let list = keys.flatMap((k) => (st[`act:${k}:${addrOf(k)}`] || []).map((e) => ({ k, ...e }))); // an entry's own network wins (a swap from Ethereum logged while Solana was selected)
  const mine = new Set(keys.map(addrOf).filter(Boolean));
  list.push(...(st.apLog || []).filter((e) => mine.has(e.from)));
  const merge = () => { const seen = new Set(list.map((x) => x.sig).filter(Boolean)); S.activity = [...list, ...(S.hist || []).filter((x) => !seen.has(x.sig))].sort((x, y) => y.at - x.at); if (S.tab === "activity" || S.panel?.p === "hist") paintActivity(); };
  merge();
  if (S.histAt && Date.now() - S.histAt < 30_000) return; S.histAt = Date.now();
  const sk = keys.find((k) => NETS[k].fam === "sol"); if (!sk) return;
  try {
    const { dev } = await local.get("dev"); const e = S.net === sk && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: sk, dev: dev || {} });
    S.hist = ((await e.history?.()) || []).map((x) => ({ ...x, k: sk })); merge();
  } catch (_) {}
}
const ACT_LBL = {
  send: (e) => [`Sent to ${who(e.k, e.to)}`, I.send, "out"], tsend: (e) => [e.to ? `Sent ${esc(e.sym || "tokens")} to ${who(e.k, e.to)}` : `Sent ${esc(e.sym || "tokens")}`, I.send, "out"],
  recv: (e) => [e.from ? `Received from ${who(e.k, e.from)}` : "Received", I.recv, "in"], protect: () => ["Moved to Safe", I.protect, ""],
  withdraw: () => ["Withdrawal started", I.clock, ""], release: () => ["Released to Wallet", I.recv, "in"], cancel: () => ["Withdrawal cancelled", I.shield, ""],
  vault: () => ["Safe opened", I.lock, ""], swap: (e) => [`Swapped ${esc(e.from || "")} for ${esc(e.to || "")}`, I.swap, ""], bridge: (e) => [e.toSym && e.toSym !== e.sym ? `Swapped ${esc(e.sym || "")} → ${esc(e.toSym)}` : `Moved ${esc(e.sym || "")} to ${esc(e.to || "")}`, I.swap, ""], revoke: (e) => [e.site ? `Removed ${esc(host(e.site))}'s permission` : "Removed a token permission", I.ban, ""],
  freeze: () => ["Safe frozen", I.snow, ""], auto: () => ["Protected automatically", I.protect, ""],
  stake: () => ["Staked", I.spark, ""], unstake: () => ["Unstaking started", I.clock, ""], reclaim: () => ["Back in your Safe from staking", I.lock, "in"],
  ap: (e) => [{ connect: `Connected to ${host(e.origin)}`, sign: `Signed a message on ${host(e.origin)}`, solmsg: `Signed a message on ${host(e.origin)}`, typed: `${e.permit ? "Approved spending on" : "Signed for"} ${host(e.origin)}`, tx: `${e.permit ? "Approved spending on" : "Approved a transaction on"} ${host(e.origin)}`, soltx: `Approved a transaction on ${host(e.origin)}`, delegate: "Gave a token permission" }[e.kind] || `Approved on ${host(e.origin)}`, e.permit ? I.warn : I.link, e.permit ? "warn" : ""],
};
/** An Activity row's picture, like Exodus: the coin's own logo with a small badge for what happened (sent, received,
 *  swapped, into the Safe). Coins Ecrin doesn't know by sight keep the action icon with the network in the corner. */
function actIco(e, cu, ic, cls) {
  const N = NETS[e.k], unit = e.t === "bridge" ? e.sym : cu;
  const key = unit === "USDC" ? "usdc" : unit === "USDT" ? "usdt" : N && unit === N.unit ? (N.unit === "ETH" ? "eth" : e.k) : null;
  if (!key) return `<span class="act-ico">${ic}${e.k ? `<span class="cmini">${coin(e.k)}</span>` : ""}</span>`;
  return `<span class="act-ico act-coin">${coin(key)}<span class="act-badge ${cls || ""} t-${e.t}">${ic}</span></span>`;
}
/** "Today", "Yesterday", "Tuesday" within the week, then "Nov 24" (with the year once it's not this year). */
function dayLabel(ms) {
  if (!ms) return "Earlier";
  const d = new Date(ms), t = new Date(), day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((day0(t) - day0(d)) / 86400_000);
  const fr = S.lang === "fr", loc = fr ? "fr-CA" : "en-US";
  if (n <= 0) return fr ? "Aujourd'hui" : "Today"; if (n === 1) return fr ? "Hier" : "Yesterday";
  if (n < 7) return d.toLocaleDateString(loc, { weekday: "long" });
  return d.toLocaleDateString(loc, { month: "long", day: "numeric", ...(d.getFullYear() !== t.getFullYear() ? { year: "numeric" } : {}) });
}
/** What's happening right now, above the history: a transaction on its way, and money waiting to leave a Safe
 *  (with its countdown, and Cancel one tap away). */
// ---- Pending requests (Astra, round 2): one record per withdrawal, keyed by network, Safe and request id (never
// matched by amount). Two summary lines; tap to open its timeline (the delay, when it can be released, what happens
// meanwhile) with Cancel, and Release once it can be released. What's open stays open through refreshes.
const pendKey = (x) => `${x.r.k}:${x.a}:${x.id}`;
/** "today at 8:30 PM", "tomorrow at 8:30 PM", "Tue at 8:30 PM" (French: "demain à 20 h 30"): when a wait ends, in local time. */
function relWhen(sec) {
  const d = new Date(sec * 1000), fr = S.lang === "fr", day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(new Date())) / 86400000), tm = d.toLocaleTimeString(numLoc(), { hour: "numeric", minute: "2-digit" });
  const dn = diff === 0 ? (fr ? "aujourd'hui" : "today") : diff === 1 ? (fr ? "demain" : "tomorrow") : diff < 7 ? d.toLocaleDateString(numLoc(), { weekday: "short" }) : d.toLocaleDateString(numLoc(), { month: "short", day: "numeric" });
  return `${dn} ${fr ? "à" : "at"} ${tm}`;
}
function pendRecord(x) {
  const t = now() + (S.clockOff || 0), left = x.readyAt - t, ready = left <= 0, N = NETS[x.r.k], unit = esc(unitOfA(x.a, x.r.k)), key = pendKey(x), open = !!S.pendOpen?.[key];
  const co = isCo(x.r.k), off = x.r.stale ? " disabled" : "", dl = x.r.v?.main?.withdrawDelay;
  const mine = [ACCT?.sol?.publicKey?.toBase58?.(), ACCT?.evm?.address?.toLowerCase?.()].filter(Boolean), isMine = (d) => mine.includes(String(d)) || mine.includes(String(d).toLowerCase()); // as on the Safe screen
  const own = x.dest === undefined ? x.own : isMine(x.dest), nm = !own && x.dest ? nameFor(x.r.k, String(x.dest)) : null;
  const fr = S.lang === "fr", to = own ? (fr ? "votre Wallet" : "your Wallet") : nm ? esc(nm) : esc(short(String(x.dest ?? x.ds ?? "")));
  const when = new Date(x.readyAt * 1000).toLocaleString(numLoc(), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  // Ready isn't done: until it's released the money is still in the Safe (only a confirmed outcome gets a check)
  const st = ready ? (co ? "Ready to leave" : "Still in your Safe · release or cancel") : `${co ? "Leaves" : "Ready to release"} <span data-notr>${esc(relWhen(x.readyAt))}</span> · <span class="cd" data-until="${x.readyAt}" data-fmt="until">${untilTxt(left)}</span>`;
  return `<article class="pq${open ? " open" : ""}${ready ? " ready" : ""}"><button class="pq-h" data-act="pend-open" data-k="${esc(key)}" aria-expanded="${open}">${assetCoin(x.a)}
      <span class="pq-t"><b>Withdrawal · ${mask(amtOn(x.amount, x.a, x.r.k))} ${unit}</b><small><i class="pq-dot"></i><span>${st}</span> · <span>${esc(nname(N))}</span></small></span><span class="pq-chev">${I.chev}</span></button>
    ${open ? `<ol class="pq-tl">${dl ? `<li><b>Withdrawal delay</b><small>${esc(delay(dl))}</small></li>` : ""}
      <li><b>${ready ? (co ? "Ready to leave" : "Ready to release") : co ? "Leaves" : "Ready to release"}</b><small data-notr>${esc(when)} · ${fr ? "vers" : "to"} ${to}</small>${co ? "" : `<small>Until you release it, it stays in your Safe.</small>`}</li></ol>
      <div class="pq-acts${ready && !co ? " two" : ""}"><button class="btn ghost" data-act="cancel-w" data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}"${off}>Cancel</button>${ready && !co ? `<button class="btn primary" data-act="execute" data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}" data-d="${esc(String(x.dest))}"${off}>Release</button>` : ""}</div>` : ""}</article>`;
}
function actLive() {
  const run = S.inflight, pend = safePend();
  if (!run && !pend.length) return "";
  const spin = `<svg class="al-spin" viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="11" width="18" height="18" rx="5" transform="rotate(45 20 20)"/></svg>`;
  return `<div class="act-day live"><i></i>Pending requests</div><div class="act-live">
    ${run ? `<button class="arow al-row" data-act="mo-last" style="--cc:${COIN_COL[run.unit] || "#5b84ff"}"><span class="act-ico al-ic">${spin}</span><span class="ar-t"><b>${esc(run.title)}</b><small>${esc(run.sub || "")} · confirming</small></span></button>` : ""}
    ${pend.map(pendRecord).join("")}</div>`;
}
function actRows(only) {
  const q = only ? "" : (S.actQ || "").trim().toLowerCase(), all = only || S.activity || [];
  const when = (ms) => (ms ? new Date(ms).toLocaleTimeString(S.lang === "fr" ? "fr-CA" : "en-US", { hour: "numeric", minute: "2-digit" }) : ""); // the day is the heading above
  const rows = all.map((e) => { const [title, ic, cls] = (ACT_LBL[e.t] || (() => ["Transaction", I.arrow, ""]))(e); return { e, title, ic, cls }; })
    .filter((r) => !q || `${r.title} ${r.e.to || ""} ${r.e.from || ""} ${r.e.origin || ""} ${NETS[r.e.k]?.name || ""}`.toLowerCase().includes(q));
  if (!rows.length) return q ? `<div class="empty art">${emptyArt("search")}<b>Nothing matches “${esc(q)}”</b><span>Try a name, an address or a site.</span></div>` : only ? "" : actLive();
  let day = ""; S.actShown ||= {};
  return (only ? "" : actLive()) + rows.slice(0, 120).map((row) => { const { e, title, ic, cls } = row, ix = `${e.at || 0}:${e.t}:${e.sig || e.n || ""}`.replace(/"/g, ""); S.actShown[ix] = row;
    const d = dayLabel(e.at), head = d !== day ? `<div class="act-day">${(day = d)}</div>` : "";
    const N = NETS[e.k] || NETS.sol, unit = e.sym || (e.a === "usdc" ? "USDC" : N.unit), val = e.n ? (e.a === "usdc" ? e.n / USDC_BASE : isTokA(e.a) ? Number(e.n) / 10 ** (e.dec ?? 18) : e.t === "tsend" ? e.n : e.n / BASE) : null;
    const sign = cls === "out" ? "−" : cls === "in" ? "+" : "";
    const tag = `button data-act="txd" data-i="${ix}"`;
    const safeEv = /^(protect|auto|withdraw|release|cancel|vault|freeze)$/.test(e.t), cu = e.a === "usdc" ? "USDC" : unit;
    return `${head}<${tag} class="arow act-row ${e.t} ${cls}${safeEv ? " safe-ev" : ""}" style="--cc:${COIN_COL[cu] || "#9aa0b4"}">${actIco(e, cu, ic, cls)}
      <span class="ar-t"><b>${title}</b><small>${safeEv ? `<em class="sv-tag">${I.lock}Safe</em>` : ""}${when(e.at)}${e.k ? ` · ${N.name}` : ""}</small></span>
      ${e.t === "bridge" && e.amt ? `<span class="ar-r"><b class="pos">${e.got != null ? `+${mask(bxShort(e.got))} ${esc(e.toSym || e.sym || "")}` : `${esc(e.toSym || e.sym || "")}`}</b><small>−${mask(esc(String(e.amt)))} ${esc(e.sym || "")}</small></span>` : ""}
      ${val != null && e.t !== "bridge" ? `<span class="ar-r"><b class="${cls === "out" ? "neg" : cls === "in" ? "pos" : ""}">${sign}${mask(val.toLocaleString(numLoc(), { maximumFractionDigits: 6 }))} ${esc(unit)}</b>${(() => { const px = cu === "USDC" ? 1 : S.prices[N.cg]?.usd; return px != null && e.t !== "tsend" && !e.sym ? `<small>≈ ${mask(money(val * px))}</small>` : ""; })()}</span>` : ""}</${tag.split(" ")[0]}>`;
  }).join("");
}
// ------------------------------------------------------------------ monthly report
const monthKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 7);
async function bump(stat) { const { stats = {} } = await local.get("stats"), k = monthKey(); stats[k] = { ...(stats[k] || {}), [stat]: (stats[k]?.[stat] || 0) + 1 }; await local.set({ stats }); }
/** A History entry's amount as shown: tokens with the decimals they had when it happened. */
const amtE = (e) => (isTokA(e.a) ? (Number(e.n) / 10 ** (e.dec ?? 18)).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumFractionDigits: 6 }) : amt(e.n, e.a || "native"));
/** What a token's History entry keeps about it: its symbol and decimals (the token can leave the wallet's list later). */
const tokLog = (a, k = S.net) => { if (!isTokA(a)) return {}; const m = tokMeta(k, tokAddrOf(a)); return { sym: m.sym, dec: m.dec }; };
const usdOfEntry = (e) => { if (!e.n || e.t === "tsend") return 0; if (e.a === "usdc") return e.n / USDC_BASE;
  if (isTokA(e.a)) { const px = tokUsd(e.a, e.k), d = e.dec ?? tokMeta(e.k, tokAddrOf(e.a)).dec; return px != null ? (Number(e.n) / 10 ** d) * px : 0; } const px = S.prices[NETS[e.k]?.cg]?.usd; return px ? (e.n / BASE) * px : 0; };
function reportHTML() {
  const P = S.panel, m = P.month || monthKey(), d = new Date(m + "-15T00:00:00Z");
  const label = d.toLocaleDateString(S.lang === "fr" ? "fr-CA" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const list = (S.activity || []).filter((e) => e.at && monthKey(e.at) === m);
  const sum = (f) => list.filter(f).reduce((t, e) => t + usdOfEntry(e), 0);
  const recv = sum((e) => e.t === "recv"), sent = sum((e) => e.t === "send"), prot = sum((e) => e.t === "protect" || e.t === "auto"), out = sum((e) => e.t === "withdraw" || e.t === "release");
  const st = S.stats?.[m] || {}, apps = list.filter((e) => e.t === "ap").length, revokes = list.filter((e) => e.t === "revoke").length, cancels = list.filter((e) => e.t === "cancel").length;
  const { score } = safety(), w = worth(), share = w.total ? Math.round((w.sav / w.total) * 100) : 0;
  const months = [...new Set([monthKey(), ...(S.activity || []).filter((e) => e.at).map((e) => monthKey(e.at))])].sort().reverse().slice(0, 12), i = months.indexOf(m);
  const big = (v) => mask(money(v));
  const moments = [[I.clock, "Cooling-off pauses", st.cool || 0], [I.ban, "Sends stopped by your limit", st.limit || 0], [I.shield, "Withdrawals you cancelled", cancels], [I.ban, "Permissions you revoked", revokes], [I.link, "Website requests you approved", apps]];
  return `${phead("Monthly report")}
    <div class="rp-nav"><button class="ib" data-act="rp-m" data-v="${months[i + 1] || ""}" ${months[i + 1] ? "" : "disabled"} aria-label="Previous month">${I.back}</button><b>${label}</b><button class="ib rp-next" data-act="rp-m" data-v="${months[i - 1] || ""}" ${i > 0 ? "" : "disabled"} aria-label="Next month">${I.back}</button></div>
    <div class="rp-hero"><span class="lbl">Moved into your Safe</span><b>${big(prot)}</b><small>${share}% of everything you hold is in your Safe today</small>
      <div class="rp-bar"><i style="width:${share}%"></i></div></div>
    <div class="rp-grid"><div><span>Received</span><b>${big(recv)}</b></div><div><span>${S.lang === "fr" ? "Envoyé" : "Sent"}</span><b>${big(sent)}</b></div><div><span>Left the Safe</span><b>${big(out)}</b></div><div><span>Safety score</span><b>${score}<small>/100</small></b></div></div>
    <div class="list-h"><b>Moments Ecrin stepped in</b><span></span></div>
    <section class="list rp-m">${moments.map(([ic, t, n]) => `<div class="arow"><span class="act-ico">${ic}</span><span class="ar-t"><b>${t}</b></span><span class="ar-r"><b>${n}</b></span></div>`).join("")}</section>
    <p class="fine pad">Amounts use today's prices. ${list.length ? `${list.length} event${list.length > 1 ? "s" : ""} this month.` : "No activity this month yet."}</p>`;
}

/** One activity in full: what, how much, who, when, where, and the explorer link. */
function txdView() {
  const r = S.actShown?.[S.panel.i]; if (!r) return `${phead("Details")}<p class="fine pad">This item isn't available anymore.</p>`;
  const { e, ic, cls } = r, N = NETS[e.k] || NETS.sol, unit = e.sym || (e.a === "usdc" ? "USDC" : N.unit);
  const val = e.n ? (e.a === "usdc" ? e.n / USDC_BASE : isTokA(e.a) ? Number(e.n) / 10 ** (e.dec ?? 18) : e.t === "tsend" ? e.n : e.n / BASE) : null, usd = usdOfEntry(e);
  // Only sends and receives carry an address: a swap's "to" is a coin, a bridge's is a network.
  const addrs = ["send", "tsend", "recv"].includes(e.t), who = addrs ? e.to || e.from : null, whoName = who ? nameFor(e.k, who) : null;
  // a contact saved from this screen names the header at once
  const title = whoName && e.t === "send" ? `Sent to ${esc(whoName)}` : whoName && e.t === "recv" ? `Received from ${esc(whoName)}` : r.title;
  const rowA = (label, a) => `<div><span>${label}</span><b class="mono wrap">${whoName && a === who ? `${esc(whoName)}<br/>` : ""}${esc(a)} <button class="ib sm" data-act="copy" data-v="${esc(a)}" aria-label="Copy">${I.copy}</button></b></div>`;
  return `${phead("Details")}
    <div class="txd-hero"><span class="act-ico lg ${cls}">${ic}</span><b>${title}</b>
      ${val != null ? `<span class="txd-amt ${cls}">${cls === "out" ? "−" : cls === "in" ? "+" : ""}${mask(val.toLocaleString(numLoc(), { maximumFractionDigits: 6 }))} ${esc(unit)}</span>${usd ? `<small>${mask(money(usd))} today</small>` : ""}` : ""}</div>
    <div class="txd-steps"><span class="ts on"><i></i>${cls === "in" ? "Sent to you" : "Submitted"}</span><span class="ts-l"></span><span class="ts on"><i>${I.check}</i>Confirmed</span></div>
    <div class="tk-info txd-card">
      <div><span>Status</span><b><span class="st-pill">${I.check}Confirmed</span></b></div>
      <div><span>Date</span><b>${e.at ? new Date(e.at).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { dateStyle: "medium", timeStyle: "short" }) : "—"}</b></div>
      <div><span>Network</span><b>${N.name} ${N.net}</b></div>
      ${addrs ? `${e.to ? rowA("To", e.to) : ""}${e.from ? rowA("From", e.from) : ""}` : e.t === "swap" ? `<div><span>Swapped</span><b>${esc(e.from || "")} → ${esc(e.to || "")}</b></div>` : e.t === "bridge" ? `${e.amt ? `<div><span>You paid</span><b>${esc(String(e.amt))} ${esc(e.sym || "")}</b></div>` : ""}${e.got != null ? `<div><span>You got</span><b>≈ ${bxShort(e.got)} ${esc(e.toSym || "")}</b></div>` : ""}${e.to && (!e.toK || e.toK !== e.k) ? `<div><span>To network</span><b>${esc(e.to)}</b></div>` : ""}` : ""}
      ${e.origin ? `<div><span>Website</span><b>${esc(host(e.origin))}</b></div>` : ""}
      ${e.sig ? `<div><span>Transaction</span><b class="mono">${short(e.sig)} <button class="ib sm" data-act="copy" data-what="Transaction ID copied" data-v="${esc(e.sig)}" aria-label="Copy">${I.copy}</button></b></div>` : ""}
      ${who && !whoName && N.fam ? `<button class="txd-add" data-act="txd-save" data-a="${esc(who)}" data-f="${N.fam}">${I.plus}<span>Add to contacts</span></button>` : ""}
    </div>
    ${e.sig && N.explorer("tx", e.sig) ? `<div class="pfoot"><a class="btn xl" href="${N.explorer("tx", e.sig)}" target="_blank">${I.ext}View on the explorer</a></div>` : ""}`;
}

function ptxView() {
  const P = S.panel, list = S.pendingTx || [];
  // follow the transaction through Speed up (a new hash replaces the old one, same nonce)
  let r = list.find((x) => x.hash === P.h); if (r) { const last = pendingNow().find((x) => x.k === r.k && x.nonce === r.nonce); if (last) { r = last; P.h = last.hash; } }
  if (!r) { const ok = P.last !== "failed";
    return `${phead("Details")}<div class="txd-hero"><span class="act-ico lg ${ok ? "out" : ""}">${ok ? I.check : I.warn}</span><b>${ok ? "It went through" : "It failed"}</b><small>${ok ? "You'll find it in Activity." : "Nothing was sent but its fee."}</small></div>
      <div class="pfoot"><button class="btn xl" data-act="close">Done</button></div>`; }
  P.r = r; const N = NETS[r.k] || {}, v = BigInt(r.value || "0"), plain = v > 0n && (!r.data || r.data === "0x"), fee = BigInt(r.gasLimit || "0") * BigInt(r.maxFee || "0");
  const toName = r.to ? nameFor(r.k, r.to) : null, mins = Math.max(0, Math.round((Date.now() - r.at) / 60000)), url = N.explorer?.("tx", r.hash);
  const title = r.mode === "cancel" ? "Cancelling" : plain ? `Sending to ${toName ? esc(toName) : short(r.to)}` : "Transaction";
  return `${phead("Details")}
    <div class="txd-hero"><span class="act-ico lg out pend-ico"><i class="spin"></i></span><b>${title}</b>
      ${plain && r.mode !== "cancel" ? `<span class="txd-amt out">−${amt(Number(v / 1_000_000_000n), "native")} ${esc(N.unit || "")}</span>` : ""}</div>
    <div class="txd-steps"><span class="ts on"><i></i>Submitted</span><span class="ts-l pend"></span><span class="ts"><i></i>Confirmed</span></div>
    <div class="tk-info txd-card">
      <div><span>Status</span><b><span class="st-pill pend">${r.mode === "speed" ? "Pending · sped up" : r.mode === "cancel" ? "Cancelling" : "Pending"}</span></b></div>
      <div><span>Sent</span><b>${mins ? `${mins} min ago` : "Just now"}</b></div>
      <div><span>Network</span><b>${esc(`${N.name || ""} ${N.net || ""}`.trim())}</b></div>
      ${r.to && r.mode !== "cancel" ? `<div><span>To</span><b class="mono wrap">${toName ? `${esc(toName)}<br/>` : ""}${esc(r.to)} <button class="ib sm" data-act="copy" data-v="${esc(r.to)}" aria-label="Copy">${I.copy}</button></b></div>` : ""}
      ${fee ? `<div><span>Fee, at most</span><b>${bxNum(Number(fee) / 1e18, `${r.k}:native`)} ${esc(N.unit || "")}</b></div>` : ""}
      <div><span>Transaction</span><b class="mono">${short(r.hash)} <button class="ib sm" data-act="copy" data-what="Transaction ID copied" data-v="${esc(r.hash)}" aria-label="Copy">${I.copy}</button></b></div>
    </div>
    <div class="pfoot ptx-foot">${r.mode === "cancel" ? "" : `<div class="mo-acts"><button class="btn xl" data-act="tx-speed" data-h="${r.hash}">Speed up</button><button class="btn xl" data-act="tx-cancel" data-h="${r.hash}">Cancel</button></div>`}
      ${url ? `<a class="btn xl ghost" href="${url}" target="_blank">${I.ext}View on the explorer</a>` : ""}</div>`;
}

// ------------------------------------------------------------------ contacts
const FAM_NAME = { sol: "Solana", evm: "Ethereum-style", tron: "Tron" };
const famOfAddr = (a) => { a = String(a || "").trim(); if (/^0x[0-9a-fA-F]{40}$/.test(a)) return "evm"; if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a)) return "tron"; try { new web3.PublicKey(a); return a.length >= 32 ? "sol" : null; } catch (_) { return null; } };
function contactsView() {
  const P = S.panel, all = Object.entries(S.book || {}).flatMap(([f, m]) => Object.entries(m || {}).map(([a, n]) => ({ f, a, n }))).sort((x, y) => x.n.localeCompare(y.n));
  return `${phead("Contacts")}
    <div class="ct-add"><input data-ctname placeholder="Name" maxlength="24" value="${esc(P.n || "")}"/><input data-ctaddr placeholder="Address (Solana, 0x… or T…)" value="${esc(P.a || "")}" spellcheck="false" autocomplete="off"/><button class="btn primary" data-act="ct-add">${I.plus}Add contact</button></div>
    <section class="list">${all.length ? all.map((c) => `<div class="arow ct">${acctIc({ name: c.n, logo: { s: "letter" }, c: [...c.a].reduce((h, ch) => h + ch.charCodeAt(0), 0) })}<span class="ar-t"><b>${esc(c.n)}</b><small class="mono">${short(c.a)} · ${trText(FAM_NAME[c.f] || c.f, S.lang)}</small></span>
      <button class="ib sm" data-act="copy" data-v="${esc(c.a)}" aria-label="Copy">${I.copy}</button><button class="ib sm" data-act="ct-del" data-f="${c.f}" data-a="${esc(c.a)}" aria-label="Delete ${esc(c.n)}">${I.x}</button></div>`).join("")
      : `<div class="empty art">${emptyArt("contacts")}<b>No contacts yet</b><span>Save people and places you send to often. You can also save an address after you send to it.</span></div>`}</section>
    <p class="fine pad ct-note">Contacts stay on this device. Sending to a contact still shows the full address to check.</p>`;
}

// ------------------------------------------------------------------ export a private key
function pkeyView() {
  const P = S.panel, A0 = curAcct();
  if (!P.keys) return `${phead("Private key")}${authView("pkey", "key", "View your private key", acNm(A0.name))}`;
  if (P.ki == null) return `${phead("Private key")}<div class="bks"><div class="bk-in">${crest(I.key)}<h2>Choose a network</h2><p>Each kind of network has its own key for <span data-notr>${esc(acNm(A0.name))}</span>.</p></div>
    <div class="sets s2">${P.keys.map(([label], i) => `<button class="srow" data-act="pk-open" data-i="${i}"><span>${label}</span><span class="sv">${I.arrow}</span></button>`).join("")}</div></div>`;
  const [label, k] = P.keys[P.ki];
  return `${phead("Private key")}<div class="bks"><div class="bk-in">${crest(I.key)}<h2>${label}</h2><p>${S.lang === "fr" ? "Pour" : "For"} <span data-notr>${esc(acNm(A0.name))}</span> only</p></div>
    <div class="bk-box"><span class="bk-lbl">Private key</span><code class="bk-key" data-notr>${esc(k)}</code><button type="button" class="bk-copy" data-act="copy-key">${I.copy}<span>Copy private key</span></button></div>
    <div class="bk-warn">${I.warn}<span>Anyone with this key can use this account. Never paste it on a website.</span></div>
    <p class="bk-fine">Your Safe can't be emptied with this key alone in a hurry: its delay still applies.</p></div>
    <div class="pfoot"><button class="btn primary xl" data-act="${P.keys.length > 1 ? "pk-list" : "close"}">Done</button></div>`;
}

// ---- Pending transactions (Ethereum-style networks): followed until they land, with Speed up and Cancel like MetaMask.
/** The newest transaction for each nonce that is still waiting (a sped-up copy hides the one it replaced). */
const pendingNow = () => { const by = new Map(); for (const r of S.pendingTx || []) { if (!r.from || !ACCT?.evm || r.from.toLowerCase() !== ACCT.evm.address.toLowerCase()) continue; const k = `${r.k}:${r.nonce}`; if (!by.has(k) || by.get(k).at < r.at) by.set(k, r); } return [...by.values()].filter((r) => r.state !== "done"); };
async function checkPending() {
  const list = S.pendingTx || []; if (!list.length || !ACCT?.evm) return;
  const { dev } = await local.get("dev"); let changed = false;
  for (const r of pendingNow()) {
    try {
      const e = engine({ web3, ethers, acct: ACCT, net: r.k, dev: dev || {} }), st = await e.txState(r.hash, r.nonce);
      if (st === "pending") continue;
      // landed (or another copy with the same nonce did): this nonce is finished
      S.pendingTx = (S.pendingTx || []).filter((x) => !(x.k === r.k && x.nonce === r.nonce)); changed = true;
      if (st === "failed") toast(`A transaction failed on ${NETS[r.k]?.name || "the network"}. Nothing was sent but its fee.`, "err");
      if (S.panel?.p === "ptx" && S.panel.r?.k === r.k && S.panel.r?.nonce === r.nonce) { S.panel.last = st; renderPanel(); }
    } catch (_) { /* try again next time */ }
  }
  if (changed) { local.set({ pendingTx: S.pendingTx }); refresh(); loadActivity(); }
}
setInterval(() => { const P = S.panel; if (P?.step === "sending" && P.mo?.t0 && !P.moSlow && performance.now() - P.mo.t0 > 20500) { P.moSlow = true; patchPanel(); } }, 1000);
setInterval(() => { if (!document.hidden && pendingNow().length) checkPending().then(() => { if (S.panel?.p === "hist") return document.activeElement?.matches?.("[data-actq]") ? 0 : renderPanel(); if (S.tab === "activity" && S.screen === "home" && !S.panel) bgDraw("root", () => S.screen === "home" && !S.panel && render()); }); }, 6000);
function pendingRows() {
  const list = pendingNow(); if (!list.length) return "";
  const t = Date.now();
  return `<section class="list pend-l">${list.map((r) => { const N = NETS[r.k] || {}, v = BigInt(r.value || "0"), mins = Math.max(0, Math.round((t - r.at) / 60000));
    const what = r.mode === "cancel" ? "Cancelling" : v > 0n && (!r.data || r.data === "0x") ? `Sending ${amt(Number(v / 1_000_000_000n), "native")} ${N.unit}` : "Transaction";
    return `<div class="arow pend-r" data-act="ptx" data-h="${r.hash}" role="button" tabindex="0"><span class="pend-sp"><i class="spin"></i></span><span class="ar-t"><b>${esc(what)}</b><small>Pending · ${esc(N.name || "")} · ${mins ? `${mins} min` : "just now"}${r.mode === "speed" ? " · sped up" : ""}</small></span>
      ${r.mode === "cancel" ? "" : `<span class="pend-b"><button class="btn sm" data-act="tx-speed" data-h="${r.hash}">Speed up</button><button class="btn sm" data-act="tx-cancel" data-h="${r.hash}">Cancel</button></span>`}</div>`; }).join("")}</section>`;
}
function activityList() {
  // not loaded yet: shimmering rows, never "Nothing here yet" for someone who has history
  if (S.activity == null) return `${pendingRows()}<div class="sk-list">${[0, 1, 2, 3].map(() => `<div class="sk-row"><span class="sk-c"></span><span class="sk-t"><i></i><i></i></span><span class="sk-v"><i></i></span></div>`).join("")}</div>`;
  const list = S.activity || [];
  if (!list.length) return `${pendingRows()}${actLive() ? `<section class="list">${actLive()}</section>` : ""}<section class="list"><div class="empty art">${emptyArt("act")}<b>Nothing here yet</b><span>Sends, receives, Safe moves and website approvals show up here.</span><button class="btn sm primary" data-act="panel" data-p="receive">Receive your first coins</button></div></section>`;
  return `${pendingRows()}<button class="rp-open" data-act="report">${I.spark || I.clock}<span><b>Monthly report</b><small>${(() => { const m = new Date().toLocaleDateString(S.lang === "fr" ? "fr-CA" : "en-US", { month: "long" }); return S.lang === "fr" ? `${m[0].toUpperCase()}${m.slice(1)} en cours` : `${m} so far`; })()}</small></span>${I.arrow}</button><label class="act-q">${I.search}<input data-actq placeholder="Search names, addresses, sites" value="${esc(S.actQ || "")}" autocomplete="off" spellcheck="false"/></label><section class="list" id="actl">${actRows()}</section>`;
}
function paintActivity() {
  const el = $("#actl"); if (el) { el.innerHTML = actRows(); translate(el, S.lang); return; }
  // First load (placeholder rows): refresh only the Activity area, not all of Home
  if (S.panel?.p === "hist") return renderPanel();
  const tb = $(".home .tab-body, .dw .tab-body"); if (tb && S.tab === "activity") { tb.innerHTML = activityList(); translate(tb, S.lang); return; }
  if (S.screen === "home" && !S.panel) render();
}

// "2 h 14 min", "3 d 4 h" ("3 j 4 h" in French): how long until a withdrawal can be released. Never "leaves":
// nothing moves until you release it.
function untilTxt(s) { const tm = Math.max(1, Math.floor(s / 60)), d = Math.floor(tm / 1440), h = Math.floor((tm % 1440) / 60), m = tm % 60; return d ? `${d} ${S.lang === "fr" ? "j" : "d"}${h ? ` ${h} h` : ""}` : h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`; }
/** Up to three days in hours ("24 h", "72 h"), longer in days ("7 days"): the same words on every screen. */
function delay(s) { return s > 259200 && s % 86400 === 0 ? `${s / 86400} day${s / 86400 > 1 ? "s" : ""}` : `${Math.round(s / 3600)} h`; }
function dur(s) { if (s <= 0) return "ready"; const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; }

// ------------------------------------------------------------------ panels (slide over the home screen)

/** Screens remember where you came from, like any major wallet: back returns to the exact previous screen. */
// ------------------------------------------------------------------ pages move like pages
// A page comes in from the right, solid, and the one under it moves back a little and dims; Back is the exact reverse,
// and a swipe from the edge shows the real page underneath. The same movement from Home and between inner pages.
// If fresh numbers arrive halfway, the page is redrawn and the movement carries on from where it was.
const PG = { in: 400, out: 340, ease: "cubic-bezier(.32, .72, 0, 1)", back: 24, dim: 0.34 };
const PG_SECRET = /^(phrase|reveal|pkey|backup|acctNew|numbers|corec)$/; // never kept once left
const pgOn = () => !pressReduced.matches && !wide() && !document.hidden;
function pgStart(el, P, enter) {
  const dir = S.pgDir; S.pgDir = null;
  if (S.pg && performance.now() - S.pg.t0 >= S.pg.ms) pgEnd();
  if (enter && !el.classList.contains("in")) { pgEnd(); if (!atTab(P) && !SHEET_PANES.has(P.p) && pgOn()) S.pg = { kind: "home", P, t0: 0, ms: PG.in }; return; }
  if (!dir) { if (S.pg && S.pg.P !== P) pgEnd(); return; }
  const old = el.querySelector(".pane"); pgEnd(); if (!old || !pgOn()) return;
  const y = old.scrollTop, sheet = old.classList.contains("as-sheet"), prev = S.pstack?.at(-1);
  if (dir === "in" && prev && !sheet && !PG_SECRET.test(prev.p)) prev.snap = { el: old, y, hid: S.hide };
  if (SHEET_PANES.has(P.p) && !S.pstack?.length) return;
  S.pg = { kind: dir, P, old: sheet ? null : old, y, t0: 0, ms: PG[dir] }; S.slideT = performance.now();
}
/** Puts a page that is only passing by (under or over the open one) in place: seen, never touched or read out. */
function pgGhost(el, g, y) {
  g.classList.add("pg-g"); g.classList.remove("fresh", "trace"); g.inert = true; g.setAttribute("aria-hidden", "true"); g.querySelectorAll("[id]").forEach((x) => { if (!x.ownerSVGElement) x.removeAttribute("id"); }); // (a logo's colours are found by their id: those stay)
  el.append(g); g.scrollTo({ top: y, behavior: "instant" });
}
function pgPlay(el) {
  const g = S.pg, pane = el.querySelector(":scope > .pane"); if (!g || !pane) return;
  if (!g.t0) { g.t0 = performance.now(); clearTimeout(S.pgT); S.pgT = setTimeout(pgEnd, g.ms + 30); }
  const at = performance.now() - g.t0, o = { duration: g.ms, easing: PG.ease, fill: "both" };
  const run = (n, k) => { const a = n.animate(k, o); a.currentTime = at; (g.an ||= []).push(a); };
  const X = (v) => ({ transform: `translate3d(${v}%, 0, 0)` });
  pane.classList.add("pg-m");
  if (g.kind === "home") return run(pane, [X(100), X(0)]);
  const dim = document.createElement("i"); dim.className = "pg-d"; dim.setAttribute("aria-hidden", "true");
  if (g.kind === "in") { if (g.old) { pgGhost(el, g.old, g.y); el.append(dim); run(g.old, [X(0), X(-PG.back)]); run(dim, [{ opacity: 0 }, { opacity: PG.dim }]); } pane.classList.add("pg-top"); run(pane, [X(100), X(0)]); }
  else { el.append(dim); run(pane, [X(-PG.back), X(0)]); run(dim, [{ opacity: PG.dim }, { opacity: 0 }]); if (g.old) { g.old.classList.add("pg-top"); pgGhost(el, g.old, g.y); run(g.old, [X(0), X(100)]); } }
}
function pgEnd() {
  const g = S.pg; if (!g) return; S.pg = null; clearTimeout(S.pgT);
  g.an?.forEach((a) => a.cancel()); g.old?.remove(); document.querySelectorAll("#panel > .pg-d, #panel > .pg-g").forEach((x) => x.remove());
  document.querySelectorAll("#panel > .pane").forEach((x) => x.classList.remove("pg-m", "pg-top"));
}
/** True when Back only changes a step inside the open page (see goBack): nothing to show under it. */
const innerBack = (P) => !!(P.picking || P.pick || P.step === "review" || P.step === "to" || P.step === "receipt" || (P.p === "earn" && (P.step === "done" || ["stake", "unstake"].includes(P.mode))) || (P.p === "acctNew" && P.st && P.st !== "words")
  || (P.p === "send" && ((P.whoPick && !P.whoDone) || (P.step === "form" && P.whoDone))) || (P.p === "pkey" && P.keys?.length > 1 && P.ki != null) || (P.p === "backup" && P.quiz));
function pushPanel(next) { const P = S.panel; if (P && P.p !== next && P.step !== "sending") { S.pgDir = "in"; P.backY = $("#panel .pane")?.scrollTop || 0; (S.pstack ||= []).push(P); if (S.pstack.length > 12) S.pstack.shift(); } }
// Earn picks a network that can stake, which may differ from the one you chose. That choice belongs to Earn: when you
// leave Earn the wallet goes back to your network, so Receive, Send and Home never change under you.
function earnKeep() { if (S.earnNet == null && S.panel?.p !== "earn" && !(S.pstack || []).some((x) => x.p === "earn")) S.earnNet = S.net; }
function earnLeave() { const n = S.earnNet; S.earnNet = null; if (n && n !== S.net && NETS[n]) useNet(n); }
function openPanel(p, opts = {}) {
  if (p === "earn") earnKeep();
  if (STORE && ["swap", "bridge", "buy", "sell", "testcoins"].includes(p)) return;
  // One Swap for everything, like other wallets: any coin to any coin, on one network or across them. Jupiter's screen
  // (every Solana token) is still there for tokens the main one doesn't list.
  if (p === "swap" && isMain() && !opts.jup) { p = "bridge"; if (opts.a && S.net) opts = { ...opts, fa: `${S.net}:${opts.a === "usdc" ? "usdc" : "native"}` }; } if (p === "vault") { S.shT0 = 0; S.szBack = false; } S.cvT0 = 0;
  if (p === "protect" && isCo(S.net) && !S.vault && !(S.all || []).find((r) => r.k === S.net)?.v) { p = "cosafe"; opts = { k: S.net, a: opts.a || "native" }; }
  if (isTab(p) && (!S.panel || atTab()) && !Object.values(opts).some((v) => v != null)) return openTab(p);
  const fresh = !S.panel; pushPanel(p); S.panel = { p, step: "form", asset: opts.a || "native", amount: "", to: "", ...opts }; renderPanel(fresh); if (p === "hist") loadActivity(); }
/** Back: first a step back inside the current screen, then the previous screen, then home. */
function goBack() {
  const P = S.panel; if (!P) return;
  if (P.step === "sending" && P.p === "bridge" && bxSent(P)) { closePanel(); return txNote(P); }
  // A transaction on its way: its X (and Android's back) closes the sheet, as it promises. It keeps going in the
  // background, and a small notice follows it until it lands. Sheets without an X (a step that must finish here) stay.
  if (P.step === "sending") { if (!P.mo) return; closePanel(); txNote(P); return; }
  if (P.p === "earn" && P.step === "done") { P.step = "form"; P.mo = null; P.mode = "home"; P.st = undefined; return renderPanel(); }
  if (P.p === "earn" && (P.mode === "stake" || P.mode === "unstake")) { P.mode = "home"; P.amount = ""; P.pct = null; return renderPanel(); }
  if (P.p === "bridge" && P.pick) return actions["br-pick-close"]();
  if (P.picking) return actions["pick-close"]();
  if (P.p === "bridge" && P.step === "review") { P.step = "form"; return renderPanel(); }
  if (P.p === "acctNew" && P.st && P.st !== "words") { P.nm = $("#panel [data-pkname]")?.value ?? P.nm; P.st = { check: "words", name: "check", confirm: "words" }[P.st] || "words"; return renderPanel(); }
  if (P.p === "send" && P.whoPick && !P.whoDone) { P.whoPick = false; return renderPanel(); }
  if ((P.p === "send" || P.p === "bridge") && P.step === "receipt") { P.step = "done"; return renderPanel(); }
  if (P.p === "send" && P.step === "form" && P.whoDone) { P.whoDone = false; P.anim = false; return renderPanel(); }
  if (P.p === "pkey" && P.keys?.length > 1 && P.ki != null) { P.ki = null; return renderPanel(); }
  if (P.p === "backup" && P.step === "done") P.step = "form";
  if (P.p === "backup" && P.quiz) { P.quiz = P.bad = null; return renderPanel(); } // back to the words
  if (P.step === "review" || P.step === "to") { P.step = P.p === "withdraw" && P.step === "review" && P.dest ? "form" : "form"; P.anim = false; return renderPanel(); }
  const prev = S.pstack?.pop();
  if (prev) {
    const wasDone = P.step === "done";
    S.panel = prev; if (prev.step === "done") prev.step = "form"; prev.snap = null; S.pgDir = S.pgSwiped ? null : "out";
    if (prev.p === "earn") { prev.st = undefined; prev.mode = prev.mode === "stake" || prev.mode === "unstake" ? "home" : prev.mode; }
    if (wasDone || ["all", "vault", "rules"].includes(prev.p)) loadAll();
    if (S.earnNet != null && prev.p !== "earn" && !S.pstack.some((x) => x.p === "earn")) earnLeave();
    renderPanel();
    // Back returns to the exact place you left: the same scroll position on the previous screen.
    const y = prev.backY || 0; prev.backY = 0;
    if (y) { const at = () => { const pane = $("#panel .pane"); if (pane && S.panel === prev) { pane.scrollTo({ top: y, behavior: "instant" }); pane.classList.toggle("scrolled", pane.scrollTop > 6); } }; at(); requestAnimationFrame(at); }
    return;
  }
  closePanel();
}
// Home's bottom fade is pinned to the screen, but while home slides (it moves with a transform) browsers pin it to the
// page instead, so it jumps up over the first token rows: a blank or faded strip until the slide ends. body.stacked
// and body.settling hide it while home is moved, and it fades back once home is still.
function settleHome() { const b = document.body; clearTimeout(S.settleT); b.classList.add("settling"); S.settleT = setTimeout(() => b.classList.remove("settling"), 460); }
function closePanel() { pgEnd(); if (S.earnNet != null) earnLeave(); if (atTab()) return leaveTab(); $("#panel").classList.remove("tabbed"); if (S.panel?.mo && (S.panel.step === "sending" || S.panel.step === "done")) S.moLast = S.panel; S.pstack = []; if (S.panel?.step === "done" && (S.panel.p === "protect" || S.panel.p === "withdraw" || S.panel.p === "released")) S.fly = S.panel.p; const el = $("#panel"); el.classList.remove("in"); document.body.classList.remove("stacked"); settleHome(); S.panel = null; S.slideT = performance.now(); guardScreen();
  // The page slides out fully (.42s) before it's emptied; emptying it earlier cut the slide short.
  const gen = (S.closeGen = (S.closeGen || 0) + 1); setTimeout(() => { if (!S.panel && gen === S.closeGen) el.innerHTML = ""; }, 470);
  syncTabbar(); // the bottom bar rises back in under the page leaving, at once, not after Home's update
  // Home is brought up to date only once the slide is under way: doing it in the same instant held the first frames,
  // and on a phone the slide then looked like a cut. (Once started, the slide runs on its own while home updates.)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (S.panel || gen !== S.closeGen) return; // another page opened meanwhile: it renders itself
    // if nothing on home changed, keep it as it is instead of rebuilding it mid-slide (a rebuild re-decodes every logo)
    if (S.screen === "home" && !S.fly && S.homeSig && viewSig(homeView()) === S.homeSig) { syncTabbar(); return; }
    render();
  })); }
// Layout that depends on what an element contains ("a row holding a switch", "a page with the keypad"). CSS :has()
// did this, but with 80 such rules every change anywhere made the browser re-check them all. Instead these classes
// are set right after the page changes (a MutationObserver runs before the browser styles anything), so the look is
// the same and changes stay cheap. [container, what it holds, class, direct child only]
const HAS = [
  [".mv2", ".kp-foot", "x-kp"], [".amt", ".amt-pad", "x-pad"], [".pane", ".amt-pad", "x-pad"], [".srow", ".seg", "x-seg"], [".sv", ".tsw", "x-tsw"],
  [".cv-art", ".mv", "x-mv"], [".cv-art", ".sf", "x-sf"], [".pane", ".sf", "x-sf"], [".pane", ".pfoot.kp-foot", "x-kpf"], [".pane", ".pfoot.snd-foot", "x-snd"],
  [".ar-t small", ".up, .dn", "x-ud"], [".pane", ".tk-page", "x-tk"], [".pane", ".sx3", "x-sx3"], [".pane", ".sc-bg", "x-sc"], [".pane", ".rv", "x-rv"], [".pane", ".sx", "x-sx"], [".pane", ".vt", "x-vt"],
  ["body", "#panel .pane.as-sheet", "x-sheet"], ["body", "#panel .ptx-foot", "x-ptx"], ["body", "#panel .pane", "x-pane"],
  [".sheet-body", ".sheet-body > .bx-pick", "x-bxpk", 1], ["b", "b > .ib", "x-ib", 1], [".tk-prev", ".tk-res", "x-res"], [".tk-prev", ".tk-none", "x-none"],
  [".sx-tl", "li:only-child", "x-one"], [".sheet", ".bx-search", "x-bxs"], [".sheet", ".bx-pick", "x-bxp"], [".sheet", ".bx-pick.fit", "x-bxfit"],
];
function markHas() {
  const on = {};
  for (const [sel, inner, cls, direct] of HAS) {
    const set = (on[cls] ||= new Set());
    for (const m of document.querySelectorAll(inner)) {
      if (direct) { if (m.parentElement?.matches(sel)) set.add(m.parentElement); continue; }
      for (let a = m.parentElement?.closest(sel); a; a = a.parentElement?.closest(sel)) set.add(a);
    }
  }
  for (const [cls, set] of Object.entries(on)) {
    for (const el of [...document.getElementsByClassName(cls)]) if (!set.has(el)) el.classList.remove(cls); // (copied: the live list shrinks as classes go)
    for (const el of set) if (!el.classList.contains(cls)) el.classList.add(cls);
  }
}
{ // Runs when elements come or go, and when an in-place update (morph) rewrote a class list and dropped one of these
  // classes. Its own class changes only add or restore them, so it never loops.
  const toks = new RegExp(`(^|\\s)(${[...new Set(HAS.flatMap(([, inner]) => inner.match(/\.[\w-]+/g) || []))].map((t) => t.slice(1)).join("|")})(?=\\s|$)`);
  const xs = /(^|\s)x-/, cls = (v) => v || "";
  const hit = (r) => r.type === "childList" || (xs.test(cls(r.oldValue)) && !xs.test(cls(r.target.getAttribute("class")))) || toks.test(cls(r.oldValue)) !== toks.test(cls(r.target.getAttribute("class"))) || (toks.test(cls(r.target.getAttribute("class"))) && cls(r.oldValue) !== cls(r.target.getAttribute("class")));
  const run = (recs) => { if (!recs || recs.some(hit)) markHas(); };
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  if (document.body) run(); else addEventListener("DOMContentLoaded", () => run());
}
// The home markup minus anything that only encodes the passing time (animation offsets), to tell real changes apart.
const viewSig = (h) => String(h).replace(/-?\d+(\.\d+)?ms/g, "").replace(/ (intro|draw|enter|fresh)(?=["\s])/g, "").replace(/ (?:[xy][12]|c[xy]|f[xy])="-?\d+\.\d{3}"/g, "");

// Updates a live element to match new markup, touching only what changed. The field you're typing in keeps its
// value, cursor and focus; elements that didn't change keep their animations and listeners.
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b.cloneNode(true)); return; }
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  const active = a === document.activeElement;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(active && name === "value")) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) { if (active && name === "value") continue; if (a.getAttribute(name) !== value) a.setAttribute(name, value); }
  if ((a.nodeName === "INPUT" || a.nodeName === "TEXTAREA") && !active && a.value !== (b.value ?? b.getAttribute("value") ?? "")) a.value = b.getAttribute("value") ?? b.value ?? "";
  if (a.nodeName === "INPUT" && a.checked !== b.hasAttribute("checked")) a.checked = b.hasAttribute("checked");
  if (a.nodeName === "TEXTAREA" || a.nodeName === "svg" && a.isEqualNode(b)) return;
  const ac = [...a.childNodes], bc = [...b.childNodes];
  for (let i = 0; i < bc.length; i++) { if (ac[i]) morph(ac[i], bc[i]); else a.appendChild(bc[i].cloneNode(true)); }
  for (let i = ac.length - 1; i >= bc.length; i--) ac[i].remove();
}
/** Like renderPanel, but patches the open screen in place instead of rebuilding it (used while typing). */
function patchPanel() {
  const el = $("#panel"), pane = el.querySelector(".pane"), P = S.panel;
  if (!P || !pane || S.holdPanel) return renderPanel();
  const views = { send: sendView, protect: moveView, withdraw: moveView, swap: swapView, bridge: bridgeView, payreq: payreqView, earn: earnView, acctEdit: acctEditView };
  const view = views[P.p]; if (!view) return renderPanel();
  const tmp = document.createElement("div"); tmp.innerHTML = view(); translate(tmp, S.lang);
  const next = pane.cloneNode(false); next.append(...tmp.childNodes); morph(pane, next);
  stepIn(pane, P);
  const shNow = el.querySelector(".sheet"), shWant = sheetOf(P);
  if (!!shNow !== !!shWant) return renderPanel();
  bindHolds(el); depth(el); fieldFade(el, P); queueMicrotask(syncTabbar);
}
/** Where a flow is: entering details, reviewing, following the transfer, reading the receipt. */
function stepPhase(P) {
  const st = P.step || "";
  if (st === "receipt") return 4;
  if (["sending", "done", "failed", "declined", "unknown"].includes(st)) return 3;
  if (st === "review") return 2;
  if (P.p === "backup") return P.quiz || P.ask ? 1 + (P.qn || 0) : P.words ? 0.5 : 0;
  if (P.p === "pkey") return !P.keys ? 0 : P.ki == null ? 1 : 2;
  if (P.p === "reveal") return P.words ? 1 : 0;
  return P.p === "send" && P.whoDone && !P.whoPick ? 1 : 0;
}
/** A flow that moves to another phase: its content slides 12 pt and fades in (240 ms), forward from the right and
 *  back from the left; the header and the buttons stay still. Same step redrawn: nothing moves. */
function stepIn(pane, P, enter) {
  const k = `${P.p}:${stepPhase(P)}`, was = S.stepK; S.stepK = k;
  if (enter || !pane || !was || was === k || was.split(":")[0] !== P.p || pressReduced.matches) return;
  const dir = stepPhase(P) > Number(was.split(":")[1]) ? 1 : -1;
  for (const c of pane.children) {
    if (c.matches(".phead, .pfoot, .sr-only")) continue;
    c.animate([{ opacity: 0, transform: `translate3d(${12 * dir}px, 0, 0)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2, .75, .25, 1)" });
  }
}
// ------------------------------------------------------------------ sheets: pickers that slide up over the screen
// The swap's coin picker, and the coin picker of Send / Receive / Protect / Withdraw / Request, open as a sheet over the
// screen you're on (it stays there, dimmed), close with a swipe down, a tap outside, or Back. Opened from Home, the
// account and network lists are sheets too.
const SHEET_PANES = new Set(["accts", "nets"]);
function sheetOf(P) {
  if (!P) return null;
  if (P.p === "bridge" && P.pick) { S.sheetBuild = true; try { return { t: P.nsel ? `${brSym(P[P.pick === "from" ? "fa" : "ta"])} network` : P.pick === "from" ? "Pay with" : "Get", html: bridgeView(), close: "br-pick-close" }; } finally { S.sheetBuild = false; } }
  if (P.picking) {
    const real = S.panel; S.panel = { p: "pick", back: P.p, step: "form", openG: P.openG, showAllTok: P.showAllTok };
    try { return { t: { send: "Send which coin?", protect: "Protect which coin?", withdraw: "Withdraw which coin?", receive: "Receive which coin?", payreq: "Request which coin?" }[P.p] || "Choose a coin", html: pickView().replace(/<header class="phead">[\s\S]*?<\/header>/, ""), close: "pick-close" }; }
    finally { S.panel = real; }
  }
  return null;
}
function sheetHTML(P) {
  const sh = sheetOf(P); if (!sh) return "";
  const fresh = P.sheetFresh; P.sheetFresh = false;
  return `<div class="sheet-bk${fresh ? " fresh" : ""}" data-act="${sh.close}" aria-hidden="true"></div>
    <div class="sheet${fresh ? " fresh" : ""}" role="dialog" aria-label="${esc(sh.t)}"><div class="sheet-top" data-sheet-grab><i class="sheet-grab" aria-hidden="true"></i><b>${esc(sh.t)}</b><button class="ib sm" data-act="${sh.close}" aria-label="Close">${I.x}</button></div><div class="sheet-body">${sh.html}</div></div>`;
}
function closeSheet(after) {
  const sh = document.querySelector("#panel .sheet"), bk = document.querySelector("#panel .sheet-bk");
  if (!sh || pressReduced.matches) return after();
  sh.classList.add("out"); bk?.classList.add("out"); setTimeout(after, 200);
}
/** A settings switch slides to its new side (with a light tap on phones) before the screen updates. */
async function flipSwitch(el) {
  const sw = el?.querySelector?.(".tsw"); if (!sw) return;
  sw.classList.toggle("on"); haptic("light"); await new Promise((r) => setTimeout(r, 190));
}
/** A coin's page when its chart or details arrive: only what changed is updated (the chart), not the whole page. */
function patchTok() {
  const el = $("#panel"), pane = el.querySelector(".pane"), P = S.panel;
  if (!P || P.p !== "tok" || !pane || S.holdPanel || el.querySelector(".sheet")) return renderPanel();
  const tmp = document.createElement("div"); tmp.innerHTML = `${pane.querySelector(":scope > .pane-grab") ? `<i class="sheet-grab pane-grab" data-sheet-grab aria-hidden="true"></i>` : ""}${tokenView()}`; translate(tmp, S.lang);
  const next = pane.cloneNode(false); next.append(...tmp.childNodes); morph(pane, next);
  bindTokChart(el); depth(el);
}
function renderPanel(enter = false) {
  globalThis.__pm?.("p0");
  if (S.holdPanel && !enter) { S.panelDirty = true; return; } // a moment is playing on this page: redraw right after it
  queueMicrotask(syncTabbar);
  const el = $("#panel"), P = S.panel; guardScreen();
  if (!P) return;
  if (FULL) deskMode(el, P, enter);
  let body = ({ search: searchView, hist: histView, worth: worthView, nets: netsView, send: sendView, receive: receiveView, protect: moveView, withdraw: moveView, vault: vaultView, assets: assetsView, settings: settingsView, setOpen: setOpenView, setSec: setSecView, setAcc: setAccView, setNet: setNetView, setLock: setLockView, setLang: setLangView, setLook: setLookView, card: cardView, setPref: setPrefView, setHelp: setHelpView, notifs: notifsView, reveal: revealView, phrase: phraseView, numbers: numbersView, backup: backupView, pick: pickView, cosafe: cosafeView, corec: corecView, rescue: rescueView, watch: watchView, testcoins: testcoinsView, tok: tokenView, rules: rulesView, salerts: salertsView, recvmail: recvmailView, all: allView, buy: buyView, currency: currencyView, news: newsView, report: reportHTML, txd: txdView, ptx: ptxView, contacts: contactsView, pkey: pkeyView, perms: permsView, safety: safetyView, xtok: xtokView, nft: xtokView, addTok: addTokView, addrs: addrsView, accts: acctsView, acctEdit: acctEditView, acctNew: acctNewView, acctAdd: acctAddView, sites: dappsView, swap: swapView, bridge: bridgeView, earn: earnView, wc: dappsView, dapp: dappView, payreq: payreqView, alerts: alertsView, bug: bugView, help: helpView, kept: keptView, released: releasedView })[P.p]?.();
  if (body != null && wide() && /^set/.test(P.p)) body = deskSettings(P.p === "settings" ? setSecView() : body, P.p === "settings" ? "setSec" : P.p);
  globalThis.__pm?.("p:html");
  if (body == null) { S.panel = null; S.pstack = []; el.classList.remove("in", "sheeted"); document.body.classList.remove("stacked"); el.innerHTML = ""; return; } // an unknown screen never leaves a blank page
  if (enter || P.fresh) P.openedAt = performance.now();
  const since = P.openedAt ? performance.now() - P.openedAt : 9999;
  // A coin's page grows out of the row you tapped (the home screen stays where it is); other pages slide in.
  if (enter) { P.grow = pgOn() ? null : S.grow || null; S.grow = null; }
  const grow = P.grow && performance.now() - (P.openedAt || 0) < 700 ? P.grow : null;
  const was = enter ? 0 : el.querySelector(".pane")?.scrollTop || 0;
  const kf = enter ? () => {} : keepFocus(el); // a new screen starts fresh; a redraw of this one keeps focus
  const cross = enter ? null : sealFrom(el, P, was), ghost = enter || cross ? null : el.querySelector(".seal-ghost");
  pgStart(el, P, enter);
  el.innerHTML = `<div class="pane${was > 6 ? " scrolled" : ""}${enter || P.fresh ? " fresh" : ""}${since < 2300 ? " trace" : ""}${grow ? " grow" : ""}${atTab(P) ? " as-tab" : ""}${SHEET_PANES.has(P.p) && !S.pstack?.length ? " as-sheet" : ""}" style="--tt:${-Math.round(since)}ms${grow ? `;--gx:${Math.round(grow.x)}px;--gy:${Math.round(grow.y)}px` : ""}">${SHEET_PANES.has(P.p) && !S.pstack?.length ? `<i class="sheet-grab pane-grab" data-sheet-grab aria-hidden="true"></i>` : ""}${body}</div>${sheetHTML(P)}`; translate(el, S.lang);
  kf(); globalThis.__pm?.("p:dom");
  el.classList.toggle("sheeted", SHEET_PANES.has(P.p) && !S.pstack?.length);
  if (enter) document.body.classList.toggle("grow-open", !!grow);
  P.fresh = false;
  if (enter) el.classList.toggle("tabbed", atTab(P));
  if (enter && atTab(P)) { el.classList.add("in"); document.body.classList.remove("stacked", "grow-open"); growCard(el); syncTabbar(); }
  else if (enter) S.slideT = performance.now();
  if (enter && !atTab(P)) requestAnimationFrame(() => { if (S.panel !== P) return; el.classList.add("in"); document.body.classList.add("stacked"); }); // closed before its first frame: stay closed
  globalThis.__pm?.("p:pre");keepCard(el);bindHolds(el); depth(el); fieldFade(el, P); mountVault3d(el); bindTokChart(el); if (P.p === "worth") bindChart(el); globalThis.__pm?.("p:hooks");
  if (cross) sealCross(el, P, cross); else if (ghost) el.append(ghost); // a redraw in the middle of the fade: it carries on
  if (P.seal && P.step === "done") { if (!P.sealDone) markHas(); /* the page's final layout, before the diamond is placed on it */ if (P.sealDone) sealPose(420); else if (P.sealing) sealPose(P.sealMs || 0); else sealPlay(P); }
  // the top bar turns frosted once the page scrolls under it
  const pane = el.querySelector(".pane"); stepIn(pane, P, enter || !!cross); if (pane) { const sync = () => { const y = pane.scrollTop; pane.classList.toggle("scrolled", y > 6); if (P.p === "vault") vtSync(pane, y); }; if (P.p === "vault" && was) vtSync(pane, was); pane.addEventListener("scroll", sync, { passive: true }); } // (a page just built is at the top: reading its scroll here forced a full layout mid-tap)
  const f = el.querySelector("[autofocus]"); if (f && enter) setTimeout(() => f.focus({ preventScroll: true }), S.pg ? PG.in + 20 : 200); // (the keyboard comes up once the page is there)
  // a screen whose content fits never scrolls (no drift, no rubber band); re-checked on every redraw, so one that grows can
  // (checked just after the first frame is shown, so the measuring doesn't hold it)
  if (FULL) { const H = document.documentElement, menu = pane && /^menu/.test(H.dataset.dwp || ""); if (menu) { el.style.setProperty("--mh", "60px"); el.style.setProperty("--mh", `${Math.ceil(pane.scrollHeight)}px`); } }
  if (pane) requestAnimationFrame(() => setTimeout(() => { if (!pane.isConnected) return; const fits = pane.scrollHeight - pane.clientHeight < 4; pane.classList.toggle("fits", fits); if (fits && pane.scrollTop) { pane.scrollTop = 0; pane.classList.remove("scrolled"); } }, 0));
  // A new step (form → review → sending → done) starts at the top, like a new screen: never half-scrolled, and the
  // phone's own page shift (left by the keyboard) is undone.
  const key = `${P.p}:${P.step}:${P.whoDone ? 1 : 0}:${P.mode || ""}:${P.pick || ""}:${["backup", "pkey", "reveal"].includes(P.p) ? stepPhase(P) : ""}`;
  if (key !== S.panelKey) { S.panelKey = key; if (pane) pane.classList.remove("scrolled"); /* a page just built is already at the top */ if (globalThis.ECRIN_WEB && !el.contains(document.activeElement)) window.scrollTo(0, 0); }
  else if (pane && was) { const at = () => pane.scrollTo({ top: was, behavior: "instant" }); at(); requestAnimationFrame(() => { if (pane.isConnected && Math.abs(pane.scrollTop - was) > 1) at(); }); } // same screen redrawn (a switch flipped): stay where you were, at once (the phone scrolls smoothly otherwise)
  pgPlay(el);
}
// Swap's "You get" reads 4,039.4; in the field, while you edit it, it is the plain number.
document.addEventListener("focusin", (e) => { const t = e.target; if (t?.matches?.("[data-brout]") && t.value) t.value = numShow(numIn(t.value)); });
// The keyboard (or a rotation) changes how much fits: re-check whether the open screen may scroll.
{ const refit = () => { const pane = document.querySelector("#panel .pane"); if (pane) pane.classList.toggle("fits", pane.scrollHeight - pane.clientHeight < 4); };
  addEventListener("resize", refit); globalThis.visualViewport?.addEventListener?.("resize", refit); document.addEventListener("focusin", () => setTimeout(refit, 350)); }
// iPhone: the keyboard pushes the whole page up and doesn't always bring it back. When no field has focus any more,
// put the page back where it belongs.
if (globalThis.ECRIN_WEB) document.addEventListener("focusout", () => setTimeout(() => { const a = document.activeElement; if (!a || a === document.body || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) window.scrollTo(0, 0); }, 120));

// ---------------------------------------------------- secrets on screen and in the clipboard
const secureNative = () => (globalThis.Capacitor?.isNativePlatform?.() ? globalThis.Capacitor.Plugins?.EcrinSecure : null);
/** Copies a secret and empties the clipboard 60 s later. In the phone apps the phone itself does it (iPhone: the copy
 *  expires on its own, even with Ecrin closed, and never syncs to other devices). In a browser it's cleared if it
 *  still holds the secret and Ecrin is still open. */
/** Copies, or says it couldn't: a refused clipboard must never look like a copied address. */
async function copyText(v) { try { if (!v) throw 0; await navigator.clipboard.writeText(String(v)); return true; } catch (_) { toast("Couldn't copy", "err"); return false; } }
async function copySecret(el, w) {
  if (!w) return;
  try { const N = secureNative(); if (N) await N.copySecret({ text: w, seconds: 60 }); else throw 0; }
  catch (_) {
    try { await navigator.clipboard.writeText(w); } catch (_) { return toast("Couldn't copy", "err"); }
    clearTimeout(S.phClip); S.phClip = setTimeout(async () => { try { if ((await navigator.clipboard.readText().catch(() => w)) === w) await navigator.clipboard.writeText(""); } catch (_) {} }, 60_000);
  }
  copied(el, "Copied · clears in 60 s", 3200);
}
/** While words or a key are on screen, Android keeps them out of screenshots, screen recordings and the recent-apps
 *  view (the iPhone app covers itself whenever you leave it). */
let guardOn = false;
function guardScreen() {
  const P = S.panel, on = !!(P?.words || P?.keys || P?.ph || S.phrase); if (on === guardOn) return; guardOn = on;
  try { secureNative()?.guard?.({ on })?.catch?.(() => {}); } catch (_) {}
}
// Leaving the app hides a key or the words you were viewing again: coming back asks for the password.
document.addEventListener("visibilitychange", () => { const P = S.panel; if (document.hidden && P && ["reveal", "pkey"].includes(P.p) && (P.words || P.keys)) { P.words = P.keys = null; P.ki = null; renderPanel(); } });

// ---------------------------------------------------- backup, private key: the shared pieces (Astra, design/security-settings)
/** The Ecrin mark that fills as your paper copy is checked: a third for each right word, closed when all three are. */
const BKM = "M90 12 150 90 90 168 30 90Z";
const bkMark = (n, fresh) => `<svg class="bk-mark" viewBox="0 0 180 180" aria-hidden="true"><path class="bm-t" style="stroke-width:10!important" d="${BKM}"/>${n >= 3 && !fresh ? `<path class="bm-s" style="stroke-width:10!important" d="${BKM}"/>` : Array.from({ length: Math.min(3, n) }, (_, i) => `<path class="bm-s${fresh && i === n - 1 ? " new" : ""}" d="${BKM}" pathLength="300" style="stroke-width:10!important;stroke-dashoffset:${-i * 100}"/>`).join("")}<path class="bm-d" d="M90 55 116 90 90 125 64 90Z"/></svg>`;
const crest = (ic) => `<span class="bk-crest">${ic}</span>`;
/** The password step before anything secret is shown. */
const authView = (form, icon, title, who) => `<form class="bks bk-auth" data-form="${form}"><div class="bk-in">${icon === "key" ? crest(I.key) : bkMark(0)}<h2>${title}</h2><p>Enter your password for <span data-notr>${esc(who)}</span>.</p></div>
  <label class="bk-pw">${I.lock}<input name="pw" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" autofocus required/></label><p class="err" data-err role="status"></p>
  <div class="pfoot"><button class="btn primary xl">Continue</button>${form === "reveal" && S.bio ? `<button type="button" class="btn link bk-2" data-act="reveal-bio">${I.face}Use ${bioName()}</button>` : ""}</div></form>`;
const bkRows = (rows) => `<div class="bk-sum">${rows.map(([a, b, ok]) => `<div><span>${a}</span><b${ok ? ' class="ok"' : ""}>${b}</b></div>`).join("")}</div>`;
const phead = (title, extra = "") => `<header class="phead"><button class="ib" data-act="close" aria-label="Back">${I.back}</button><b>${title}</b><span>${extra}</span></header>`;

function assetPick() {
  const N = NETS[S.net], P = S.panel;
  if (!N.usdc) return "";
  return `<div class="seg2" style="--i:${P.asset === "usdc" ? 1 : 0}"><i></i>${["native", "usdc"].map((a) => `<button data-act="asset" data-a="${a}" aria-pressed="${P.asset === a}">${assetCoin(a)}${A(a).unit}</button>`).join("")}</div>`;
}

/** The amount block: a large number, its dollar value, and 25 / 50 / 100%. */
/** The number keypad on a phone, instead of the phone's own keyboard (like Exodus or Cash App). */
const usePad = () => !!(globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO) && matchMedia("(pointer: coarse)").matches;
const KP_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];
const kpHTML = (act = "key") => `<div class="kp">${KP_KEYS.map((k) => `<button data-act="${act}" data-k="${k}" aria-label="${k === "del" ? "Delete" : k}">${k === "del" ? `<svg viewBox="0 0 24 24"><path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z"/><path d="M12.5 10l4 4M16.5 10l-4 4"/></svg>` : numShow(k)}</button>`).join("")}</div>`;
/** One key on a decimal string: at most one point, at most `dec` decimals, at most 12 digits. Returns null to ignore. */
function kpApply(v, k, dec) {
  v = v || "";
  if (k === "del") return v.slice(0, -1);
  if (k === ".") return v.includes(".") ? null : (v || "0") + ".";
  const d = v.split(".")[1]; if (d != null && d.length >= dec) return null;
  const n = v === "0" ? k : v + k; return n.replace(".", "").length > 12 ? null : n;
}
const pctBtns = (P) => [25, 50, 100].map((p) => `<button data-act="pct" data-v="${p}" class="${P.pct === p ? "on" : ""}">${p === 100 ? "Max" : pctTxt(p, 0)}</button>`).join("");
function amountBlock(max, label) {
  const P = S.panel, a = P.asset, units = parseAmt(P.amount, a), u = usdOf(units, a), over = a !== "native" && P.p === "send" ? sendRaw(P, a) > tokWalletRaw() : units > max;
  return `<div class="amt ${over ? "over" : ""}">
    <div class="amt-in">${usePad() ? `<b class="amt-pad${amtShown(P, a) ? "" : " zero"}">${esc(numShow(amtShown(P, a) || "0"))}</b>` : `<input data-amount inputmode="decimal" placeholder="0" value="${esc(numShow(amtShown(P, a)))}" autocomplete="off" autofocus style="width:${Math.max(1, [...String(amtShown(P, a))].reduce((t, c) => t + (/[.,]/.test(c) ? .45 : 1), 0)) + .12}ch"/>`}<span>${amtUnit(P, a)}</span></div>
    <div class="amt-usd">${units && (u != null || inFiat(P, a)) ? amtOther(P, a, units) : "&nbsp;"}</div>${fiatSw(P, a)}
    ${usePad() && P.p === "send" ? "" : `<div class="pcts">${pctBtns(P)}</div>`}
    <div class="avail">${label}${S.lang === "fr" ? "\u00a0:" : ":"} <b>${mask(amt(Math.max(0, max), a))} ${A(a).unit}</b>${usdOf(Math.max(0, max), a) != null && !A(a).stable ? ` <span class="avail-usd">≈ ${mask(money(usdOf(Math.max(0, max), a)))}</span>` : ""}</div>
    ${over ? `<p class="amt-err" role="alert">Enter an amount within your available balance.</p>` : ""}
  </div>`;
}

function sendMax() { const a = S.panel.asset; return a === "native" ? Math.max(0, (S.bal?.native || 0) - (S.panel.reserve || 0)) : isTokA(a) ? Number(tokWalletRaw(a)) : S.bal?.usdc || 0; }

/** An address in one piece, its first and last four characters stressed (what people check). */
const addrGroups = (a) => { const n = a.startsWith("0x") ? 6 : 4; return `<b>${esc(a.slice(0, n))}</b>${esc(a.slice(n, -4))}<b>${esc(a.slice(-4))}</b>`; };
/** The network fee for a send, in the coin and in your currency; EVM networks ask the network for today's price. */
/** A fee in the coin, readable: tiny test-network fees read "< 0.000001", others keep about 4 significant digits. */
function feeNum(v) {
  if (!(v > 0)) return "≈ 0";
  if (v < 1e-6) return "< 0.000001";
  const d = Math.min(8, Math.max(0, 3 - Math.floor(Math.log10(v))));
  return "≈ " + v.toFixed(d).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}
function sendFee(a, speed) {
  const N = NETS[S.net], sp = speed || S.panel?.speed || "normal", k = `${S.net}:${a}:${sp}`, c = (S.feeEst ||= {})[k];
  if (N.fam === "evm") {
    // what it will most likely cost at this speed (posting fee included on Base and Optimism), and the most it can
    const q = ENG?.feeQuote ? (x) => ENG.feeQuote(a, sp).then((v) => x(v)) : (x) => Promise.resolve().then(() => ENG.feeEstimate(a)).then((v) => x({ expect: v, max: v })); // an engine without one (the demo) just shows no fee
    if ((!c || Date.now() - c.at > 30_000) && ENG && !c?.busy) { (S.feeEst[k] = { ...(c || {}), busy: true }); q((v) => { S.feeEst[k] = { v: v.expect, max: v.max, at: Date.now() }; if (S.panel?.p === "send") patchPanel(); }).catch(() => { S.feeEst[k] = { at: Date.now() }; }); }
    if (c?.v == null) return null;
    const px = S.prices[N.cg]?.usd; return { coin: `${frNum(feeNum(c.v))} ${N.unit}`, usd: px != null ? c.v * px : null, max: c.max, maxUsd: px != null && c.max != null ? c.max * px : null };
  }
  const m = /([\d.]+)\s*([A-Z]+)/.exec(ENG?.feeText?.() || ""), px = S.prices[N.cg]?.usd;
  return m ? { coin: `≈ ${frNum(m[1])} ${m[2]}`, usd: px != null && m[2] === N.unit ? Number(m[1]) * px : null } : { coin: ENG?.feeText?.() || "", usd: null };
}
const feeLine = (a) => { const f = sendFee(a); return `<div class="snd-meta">${f ? `<div><span>Network fee</span><b>${f.usd != null ? (f.usd < 0.01 ? "< " + money(0.01) : `≈ ${money(f.usd)}`) : f.coin}</b></div>` : ""}<div><span>Arrives</span><b>${arrives()}</b></div></div>`; };
/** How long a send at this speed usually takes: Ethereum itself makes a block every 12 s, the others in seconds. */
function speedEta(k, sp) {
  const l1 = [1, 11155111, 560048].includes(Number(NETS[k]?.E?.chainId ?? NETS[k]?.chainId));
  return l1 ? { slow: "about 1 min", normal: "about 30 s", fast: "about 15 s" }[sp] : { slow: "under a minute", normal: "a few seconds", fast: "a few seconds" }[sp];
}
/** How long a send takes to land, said plainly: the network's usual confirmation time. */
function arrives(k = S.net) {
  const N = NETS[k] || {};
  if (N.fam === "btc") return "in 10 to 60 minutes";
  if (N.fam === "sui") return "in about a second";
  if (N.fam === "evm") return `in ${speedEta(k, S.panel?.speed || "normal")}`; // the same time as on the review
  return "in a few seconds";
}
/** A person: a round face with their initial, tinted with their address's stone (a gem when there's no name). */
function personAv(addr, name) {
  const r = logoRng(`p:${addr}`), [, h, sat] = GEMS[Math.floor(r() * GEMS.length)];
  const ch = (name || "").trim().charAt(0).toUpperCase();
  return ch ? `<span class="p-av" style="--ph:${h};--ps:${sat}%">${esc(ch)}</span>` : `<span class="p-av gem">${logoSVG("facets", `${addr}:0`)}</span>`;
}
function sendView() {
  const P = S.panel, e = ENG, a = P.asset, units = parseAmt(P.amount, a);
  if (P.whoDone === undefined) P.whoDone = !!P.to; // opened with a recipient (contact, payment link): straight to the amount
  if (["sending", "done", "declined", "failed", "unknown", "receipt"].includes(P.step)) return sendStatusView(P);
  if (false) {
    const to = P.to.trim(), nm = bookName(to), usd = usdOf(P.sent, a);
    return motionView(P, { kind: "send", N: NETS[S.net], title: ["Sending", "Sent"], amount: `${amt(P.sent, a)} ${A(a).unit}`, usd: usd != null ? money(usd) : "", line: `to ${nm ? `<b>${esc(nm)}</b>` : `<span class="mono">${esc(short(to))}</span>`}`,
      rows: [["To", `<span class="mono wrap">${esc(to)}</span>`], ["From", `${esc(acNm(curAcct().name))} · <span class="mono">${esc(short(e?.address))}</span>`], ["Network fee", esc(frNum(e?.feeText?.() || ""))]],
      extra: nm ? "" : `<div class="book-save"><input data-bookname placeholder="Name this address (optional)" maxlength="24" autocomplete="off"/><button class="btn sm" data-act="book-save">Save</button></div>` });
  }
  if (P.whoPick && !P.whoDone) {
    const row = (addr, name, sub, ic) => `<button class="arow who-r" data-act="send-to" data-a="${esc(addr)}" data-q="${esc(`${name} ${addr}`.toLowerCase())}">${ic}<span class="ar-t"><b>${esc(name)}</b><small>${sub}</small></span>${I.arrow}</button>`;
    const mine = ownAccts(), book = bookList();
    return `${phead("Contacts")}
      <label class="fld who-q"><span class="sr-only">Search by name</span><div class="in-btn">${I.search}<input data-who-q placeholder="Search by name" autocomplete="off" spellcheck="false"/></div></label>
      ${mine.length ? `<p class="who-h">My accounts</p><section class="list">${mine.map((o) => row(o.addr, acNm(o.a.name), `<span class="mono">${esc(short(o.addr))}</span> · ${esc(NETS[S.net].name)}`, acctIc(o.a))).join("")}</section>` : ""}
      ${book.length ? `<p class="who-h">Contacts</p><section class="list">${book.map(([ad, n]) => row(ad, n, `<span class="mono">${esc(short(ad))}</span>`, personAv(ad, n))).join("")}</section>` : ""}
      <p class="who-none" hidden>No matches. Try another name.</p>`;
  }
  if (P.step === "review") {
    const self = P.to.trim() === e.address;
    const u = usdOf(units, a), fee = sendFee(a), evm = NETS[S.net].fam === "evm", feeUsd = fee?.usd != null ? (fee.usd < 0.01 ? "< " + money(0.01) : money(fee.usd)) : "", sp = P.speed || "normal", cool = P.coolUntil > Date.now();
    return `${phead("Review")}
      <div class="rv">
        <div class="rv-top">${coinOn(a)}<b>${esc(amt(units, a))} <i>${esc(A(a).unit)}</i></b><small>${u != null ? money(u) : ""}</small></div>
        ${self ? `<p class="warn-n rv-w">${I.shield}<span>That's your own address.</span></p>` : P.lookalike ? lookalikeNote(P) : P.newTo ? `<p class="warn-n rv-w">${I.shield}<span>First time sending here. Check the first and last characters against where you copied it.</span></p>` : ""}
        <dl class="rv-l">
          <div><dt>From</dt><dd>${esc(acNm(curAcct().name))}<small class="mono">${short(e.address)}</small></dd></div>
          <div><dt>To</dt><dd>${P.toName ? `<b>${esc(P.toName)}</b>` : ""}<span class="mono rv-to">${addrGroups(P.to.trim())}</span></dd></div>
          ${P.tag ? `<div><dt>Destination tag</dt><dd class="mono">${esc(P.tag)}</dd></div>` : ""}
          <div><dt>Network</dt><dd>${esc(NETS[S.net].name)}${NETS[S.net].real ? "" : ` ${esc(NETS[S.net].net)}`}${evm ? "" : `<small>Arrives ${arrives()}</small>`}</dd></div>
          ${evm ? "" : `<div><dt>Network fee</dt><dd>${esc(frNum(e.feeText()))}</dd></div>`}
          ${u != null ? `<div><dt>Total</dt><dd>${money(u + (fee?.usd || 0))}<small>${amt(units, a)} ${esc(A(a).unit)} + ${feeUsd ? `${feeUsd} ` : ""}network fee</small></dd></div>` : ""}
        </dl>
        ${evm ? `<div class="rv-sp" role="radiogroup" aria-label="Network fee">${[["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]].map(([k, l]) => { const f = sendFee(a, k), on = sp === k;
          return `<button class="${on ? "on" : ""}" data-act="speed" data-v="${k}" role="radio" aria-checked="${on}"><b>${l}</b><small>${speedEta(S.net, k)}</small><small>${f ? (f.usd != null ? (f.usd < 0.01 ? "< " + money(0.01) : money(f.usd)) : f.coin.replace("≈ ", "")) : `<i class="sk"></i>`}</small></button>`; }).join("")}</div>` : ""}
      </div>
      ${P.coolUntil > Date.now() ? `<div class="cool"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="cl-p" cx="20" cy="20" r="17" style="stroke-dashoffset:${(106.8 * (P.coolUntil - Date.now())) / (S.guard.cool * 1000)}"/></svg><span><b data-cool>${Math.ceil((P.coolUntil - Date.now()) / 1000)}s</b><small>Cooling-off pause for big sends. Take a breath: is this really who you think it is?</small></span></div>` : ""}
      <div class="pfoot snd-foot rv-foot">${cool ? `<button class="btn primary xl" disabled>${I.clock}Wait for the pause</button>` : `${hold("Hold to send")}<button class="sr-only" data-act="send-confirm">Confirm</button>`}</div>`;
  }
  const nm = P.named && P.named.name === P.to.trim() ? P.named : null, nmOk = !!(nm?.addr && e.isAddress(nm.addr));
  // 1. Who: an address, a name, a contact or someone you sent to before (like MetaMask's "Send to").
  if (!P.whoDone) {
    const to = nmOk ? nm.addr : P.to.trim(), ok = !!to && e.isAddress(to), mine = String(e.address);
    const recent = [...new Set((S.activity || []).filter((x) => (x.t === "send" || x.t === "tsend") && x.to && x.to !== mine && e.isAddress(x.to)).map((x) => x.to))].slice(0, 8);
    // One tap to send again: the people you sent to most recently, then your contacts, as faces along the top.
    const quick = recent.filter((ad) => e.isAddress(ad)).slice(0, 10), inQuick = new Set(quick);
    const quickRow = quick.length ? `<p class="who-h">Recent</p><div class="qk" role="list">${quick.map((ad) => { const n = bookName(ad); return `<button class="qk-p" role="listitem" data-act="send-to" data-a="${esc(ad)}">${personAv(ad, n)}<span>${n ? esc(n.split(" ")[0]) : esc(short(ad).slice(0, 6))}</span></button>`; }).join("")}</div>` : "";
    const book = bookList(), own = ownAccts(), person = (addr, name, sub, ic = "") => `<button class="arow who-r" data-act="send-to" data-a="${esc(addr)}">${ic || personAv(addr, name)}<span class="ar-t"><b>${name ? esc(name) : `<span class="mono">${esc(short(addr))}</span>`}</b><small>${sub}</small></span>${I.arrow}</button>`;
    return `${phead("Send")}
      ${fromRow()}${P.switched ? `<p class="sw-note">${I.check || ""}<span>That's ${esc(P.switched)} address, so Ecrin switched to ${esc(NETS[S.net].name)}. Tap the coin above to send another one.</span></p>` : ""}
      <label class="fld to who-in"><span>To</span><div class="in-btn"><input data-to placeholder="${addrHint(NETS[S.net])}" value="${esc(P.to)}" spellcheck="false" autocomplete="off" autofocus/><button type="button" class="in-paste" data-act="paste">Paste</button></div></label>
      ${P.pasteErr ? `<p class="paste-err"><i></i>Couldn't read the clipboard. Paste straight into the field.</p>` : ""}
      ${nm ? (nm.addr && !nmOk ? `<p class="err">${esc(nm.name)} is ${nm.fam === "sol" ? "a Solana" : "an Ethereum"} address. Switch to that network to send to it.</p>` : namedLine()) : P.to && !ok ? `<p class="err">${otherAddr(P.to.trim()) || `That isn't ${NETS[S.net].fam === "sol" ? "a Solana" : NETS[S.net].fam === "evm" ? "an Ethereum-style" : `a ${NETS[S.net].name}`} address.`}</p>` : ""}
      ${ok ? `<section class="list">${person(to, bookName(to) || (nmOk ? nm.name : ""), `${short(to)} · ${NETS[S.net].name}`)}</section>` : ""}
      ${!ok ? `${globalThis.ECRIN_WEB ? `<div class="who-pills"><button class="btn" data-act="scan">${I.qr}Scan</button></div>` : ""}
        ${NETS[S.net].fam === "evm" || NETS[S.net].fam === "sol" ? `<p class="who-help">A name works too, like ${NETS[S.net].fam === "sol" ? "alice.sol" : "alice.eth"}.</p>` : ""}
        ${quickRow}
        ${book.length ? `<p class="who-h">Contacts</p><section class="list">${book.slice(0, 6).map(([ad, n]) => person(ad, n, `<span class="mono">${esc(short(ad))}</span>`)).join("")}</section>` : ""}
        ${own.length ? `<p class="who-h">My accounts</p><section class="list">${own.slice(0, 4).map((o) => person(o.addr, acNm(o.a.name), `<span class="mono">${esc(short(o.addr))}</span>`, acctIc(o.a))).join("")}</section>` : ""}
        ${book.length > 6 || own.length > 4 ? `<button class="who-all" data-act="who-pick">${I.search}Search all contacts</button>` : ""}` : ""}`;
  }
  // 2. How much: the recipient stays on top (tap to change), the amount is the screen.
  const valid = units > 0 && (a === "native" ? units <= sendMax() : sendRaw(P, a) > 0n && sendRaw(P, a) <= tokWalletRaw()) && e.isAddress(P.to.trim());
  const bn = bookName(P.to.trim()) || P.toName || "";
  return `${phead("Send")}
    ${P.payLabel ? `<p class="pay-for">${I.recv}<span>Payment request: <b>${esc(P.payLabel)}</b></span></p>` : ""}
    <button class="who-chip" data-act="send-who"><span class="who-k">To</span>${personAv(P.to.trim(), bookName(P.to.trim()) || P.toName || "")}<span class="who-t"><b>${bn ? esc(bn) : `<span class="mono">${esc(short(P.to.trim()))}</span>`}</b>${bn ? `<small class="mono">${esc(short(P.to.trim()))}</small>` : ""}</span><span class="who-x">Change</span></button>
    ${fromRow()}
    ${amountBlock(sendMax(), "Wallet")}
    ${NETS[S.net].fam === "xrp" ? `<label class="fld xtag"><span>Destination tag <small>(optional)</small></span><input data-xtag inputmode="numeric" maxlength="10" placeholder="Only if the exchange gave you one" value="${esc(P.tag || "")}" autocomplete="off"/></label>` : ""}
    ${feeLine(a)}${feeNote(a)}
    <div class="pfoot${usePad() ? " kp-foot" : ""}">${usePad() ? `<div class="pcts kp-pcts">${pctBtns(P)}</div>${kpHTML()}` : ""}<button class="btn primary xl" data-act="review" ${valid ? "" : "disabled"}>Continue</button></div>`;
}

// ------------------------------------------------------------------ guard rails on the Wallet side (this device)

const todayKey = () => new Date().toISOString().slice(0, 10);
/** Daily spending limit across every network, in dollars. Raising it waits 24 hours; lowering is instant. */
async function limitCheck(usd) {
  const G = S.guard; if (!G.daily || usd == null) return null;
  const { spent = {} } = await local.get("spent"), used = spent[todayKey()] || 0;
  if (used + usd > G.daily) { bump("limit"); return `That's over your daily spending limit (${money(G.daily)}, ${money(Math.max(0, G.daily - used))} left today). Change it in Settings → Safety.`; }
  return null;
}
async function countSpend(usd) { if (usd == null) return; const { spent = {} } = await local.get("spent"), k = todayKey(); await local.set({ spent: { [k]: (spent[k] || 0) + usd } }); }
function coolTick() {
  const P = S.panel; if (!P || !P.coolUntil) return;
  if (Date.now() >= P.coolUntil) return renderPanel();
  const el = $("[data-cool]"); if (el) el.textContent = Math.ceil((P.coolUntil - Date.now()) / 1000) + "s";
  const c = $(".cl-p"); if (c) c.style.strokeDashoffset = (106.8 * (P.coolUntil - Date.now())) / (S.guard.cool * 1000);
  requestAnimationFrame(coolTick);
}
async function saveGuard() { await local.set({ guard: S.guard }); }
async function applyPendingLimit() {
  const G = S.guard; if (G.pend && G.pend.at <= Date.now()) { G.daily = G.pend.v; delete G.pend; await saveGuard(); }
}

/** Protect automatically: part of every payment that arrives goes straight into the Safe on that network. */
async function autoProtect(bal) {
  const G = S.guard, key = `${S.net}:${ENG?.address}`, { autoSeen = {} } = await local.get("autoSeen");
  const was = autoSeen[key]; autoSeen[key] = bal.native; await local.set({ autoSeen });
  if (NETS[S.net].noDeposits || !G.auto || was == null || !(bal.native > was) || !S.vault || Date.now() - (S.lastTx || 0) < 90_000 || S.autoBusy) return;
  const amount = Math.floor(((bal.native - was) * G.auto) / 100);
  const fee = NETS[S.net].fam === "sol" ? 3_000_000 : 0, minimum = NETS[S.net].fam === "sol" ? 1_000_000 : 1_000;
  if (amount < minimum || amount + fee > bal.native) return;
  S.autoBusy = true;
  try { S.lastTx = Date.now(); await ENG.protect("native", amount); S.lastTx = Date.now(); await logActivity({ t: "auto", a: "native", n: amount }); autoSeen[key] = bal.native - amount; await local.set({ autoSeen }); toast(`${amt(amount, "native")} ${NETS[S.net].unit} protected automatically`, "win"); refresh(); loadAll(); }
  catch (e) { console.warn(e); } finally { S.autoBusy = false; }
}

/** How protected you are, 0–100, and what would raise it. */
function safety() {
  const w = worth(), G = S.guard, vaults = (S.all || []).filter((r) => r.v).length;
  const share = w.total ? w.sav / w.total : 0, perms = (S.delegs || []).length;
  const items = [
    { ok: !S.backup || S.backup.done, pts: 25, t: "Recovery phrase checked", tip: "Check your 12 words are written down", act: "panel", p: "backup" },
    { ok: vaults > 0, pts: 20, t: "Safe set up", tip: "Set up your Safe", act: "panel", p: "vault" },
    { ok: share >= 0.5, pts: 15, t: "Most of your money is in the Safe", tip: `Move more into your Safe (${Math.round(share * 100)}% now)`, act: "panel", p: "protect" },
    { ok: S.alertsOn, pts: 10, t: "Safe alerts on", tip: "Turn on Telegram or email alerts", act: "panel", p: "rules" },
    { ok: S.autolock > 0 && S.autolock <= 15, pts: 10, t: "Auto-lock in 15 minutes or less", tip: "Lock the wallet sooner", act: "panel", p: "setLock" },
    { ok: perms === 0, pts: 10, t: "No open token permissions", tip: `Revoke ${perms} token permission${perms > 1 ? "s" : ""}`, act: "perms" },
    { ok: !!(G.daily || G.cool), pts: 10, t: "Spending limit or cooling-off on", tip: "Add a spending limit", act: "go-limit" },
  ];
  // Your answer to "What brings you to Ecrin?" decides which step is suggested first.
  const first = S.goal === "discipline" ? ["Spending limit or cooling-off on", "Safe set up"] : S.goal === "savings" ? ["Safe set up", "Safe alerts on", "No open token permissions"] : [];
  items.sort((a, b) => ((first.indexOf(b.t) + 1 || 99) < (first.indexOf(a.t) + 1 || 99) ? 1 : (first.indexOf(a.t) + 1 || 99) < (first.indexOf(b.t) + 1 || 99) ? -1 : 0));
  return { score: items.reduce((s2, i) => s2 + (i.ok ? i.pts : 0), 0), items };
}
function safetyCard() {
  if (!S.all) return "";
  const { score, items } = safety(), next = items.find((i) => !i.ok);
  return `<button class="sscore" data-act="panel" data-p="safety"><span class="ss-ring" style="--v:${score}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle class="ss-p" cx="18" cy="18" r="15.5"/></svg><b>${score}</b></span>
    <span class="ss-t"><b>Safety score</b><small>${next ? esc(next.tip) : "You're well protected"}</small></span>${I.arrow}</button>`;
}
function safetyView() {
  const { score, items } = safety(), G = S.guard;
  const lim = [0, 100, 250, 500, 1000, 5000], cool = [[0, "Off"], [60, "1 min"], [300, "5 min"], [900, "15 min"]], auto = [0, 10, 25, 50];
  return `${phead("Safety")}
    <div class="ss-hero"><span class="ss-ring lg" style="--v:${score}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle class="ss-p" cx="18" cy="18" r="15.5"/></svg><b>${score}</b></span>
      <span><b>${score >= 85 ? "Well protected" : score >= 55 ? "Getting there" : "At risk"}</b><small>Each step makes a drainer's job harder.</small></span></div>
    <section class="list">${items.map((i) => `<${i.ok ? "div" : `button data-act="${i.act}"${i.p ? ` data-p="${i.p}"` : ""}`} class="arow ss-i ${i.ok ? "ok" : ""}"><span class="ss-c">${i.ok ? I.check : ""}</span><span class="ar-t"><b>${esc(i.ok ? i.t : i.tip)}</b></span><span class="ss-pts">+${i.pts}</span></${i.ok ? "div" : "button"}>`).join("")}</section>
    <button class="freeze-btn" data-act="freeze-now">${I.snow}<span><b>Freeze my Safe now</b><small>Nothing leaves your Safe on any network for 24 hours. Use it the moment something feels wrong.</small></span></button>
    <div class="list-h"><b>Protect automatically</b><span>${G.auto ? `${G.auto}% of each payment` : "Off"}</span></div>
    <p class="fine">When coins arrive in your Wallet, this share goes straight into your Safe on that network (while Ecrin is open).</p>
    <span class="seg wide">${auto.map((v) => `<button data-act="guard" data-k="auto" data-v="${v}" aria-pressed="${G.auto === v}">${v ? pctTxt(v, 0) : "Off"}</button>`).join("")}</span>
    <div class="list-h" data-sec="limit"><b>Daily spending limit</b><span>${G.daily ? money(G.daily) : "None"}</span></div>
    <p class="fine">Sends from your Wallet stop at this amount per day, on every network. Lowering it is instant; raising it waits 24 hours, so a scammer rushing you can't lift it.${G.pend ? ` <b>Changing to ${G.pend.v ? money(G.pend.v) : "no limit"} on ${new Date(G.pend.at).toLocaleString(numLoc(), { weekday: "short", hour: "numeric", minute: "2-digit" })}.</b>` : ""}</p>
    <span class="seg wide">${lim.map((v) => `<button data-act="guard" data-k="daily" data-v="${v}" aria-pressed="${G.daily === v}">${v ? money(v, { maximumFractionDigits: 0, notation: v >= 1000 ? "compact" : "standard" }) : "None"}</button>`).join("")}</span>
    <div class="list-h"><b>Cooling-off pause</b><span>${G.cool ? `over ${money(G.coolOver)}` : "Off"}</span></div>
    <p class="fine">A short wait before any send over ${money(G.coolOver)}. Scams work by rushing you; the pause gives you time to notice.</p>
    <span class="seg wide">${cool.map(([v, l]) => `<button data-act="guard" data-k="cool" data-v="${v}" aria-pressed="${G.cool === v}">${l}</button>`).join("")}</span>
    <div class="list-h"><b>Late-night pause</b><span>${G.late ? "On" : "Off"}</span></div>
    <p class="fine">Between midnight and 6 AM, starting a withdrawal from your Safe first asks if you'd rather sleep on it. You can always continue.</p>
    <span class="seg wide">${[[1, "On"], [0, "Off"]].map(([v, l]) => `<button data-act="guard" data-k="late" data-v="${v}" aria-pressed="${G.late === v}">${l}</button>`).join("")}</span>
    <div class="list-h"><b>Betting-site warning</b><span>${G.bet || committed(COMMIT.bet) ? "On" : "Off"}</span></div>
    <p class="fine">When a casino or betting site asks to connect, Ecrin suggests waiting 10 minutes first. You can always connect anyway.</p>
    ${committed(COMMIT.bet) ? `<p class="cm-on">${I.lock}<span>On for good: a commitment on your Safe</span></p>` : `<span class="seg wide">${[[1, "On"], [0, "Off"]].map(([v, l]) => `<button data-act="guard" data-k="bet" data-v="${v}" aria-pressed="${G.bet === v}">${l}</button>`).join("")}</span>`}
    <p class="fine pad">The limit and the pause protect this device. Your Safe's own rules protect your money even from someone who has your recovery phrase.</p>`;
}

/** Both ends of the address light up while the button says "Copied": the parts to check when you paste. */
function litEnds() { const a = document.querySelector("#panel .rc-addr"); if (!a) return; clearTimeout(a._t); a.classList.add("lit"); a._t = setTimeout(() => a.classList.remove("lit"), 1700); }
/** Copied, said by the button itself (notices.js). False when there's no button to say it. */
function copied(el, text = "Copied", ms) { if (!copiedIn(el, { text: trText(text, S.lang), ms })) return false; haptic("light"); return true; }
function hold(label, busy) {
  return `<button class="hold ${busy ? "busy" : ""}" data-hold ${busy ? "disabled" : ""}><span class="hold-fill"></span><span class="hold-t">${busy ? `<i class="spin"></i>` : I.shield}${label}</span></button>`;
}

// Every confirmation in Ecrin: the diamond draws itself, fills with Ecrin blue, a check is drawn inside, and a ring
// pulses out once.
const dcheck = (cls = "") => `<svg class="dck ${cls}" viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(45 60 60)">
  <rect class="p" x="26" y="26" width="68" height="68" rx="20"/><rect class="o" x="26" y="26" width="68" height="68" rx="20" pathLength="100"/>
  <rect class="f" x="34" y="34" width="52" height="52" rx="15"/></g><path class="t" pathLength="100" d="M47 61 L56 70 L74 51"/></svg>`;
// ------------------------------------------------------------------ money in motion
// Every send, protect, withdrawal and swap shows its journey live: signed on this device, sent to the network (with
// its explorer link the moment it exists), confirmed (and how long it took), then a receipt. The Safe's diamond
// carries it: light runs while it travels and the diamond closes with a check when it lands.
const STEPS = (N, last = "Confirmed") => [{ k: "sign", run: "Signing on this device", ok: "Signed on this device" }, { k: "sent", run: `Sending to ${N.name}`, ok: `Sent to ${N.name}` }, { k: "conf", run: "Waiting for confirmation", ok: last }];
function motionStart(P, steps, auto = true) {
  P.mo = { steps, at: 0, t0: performance.now(), t1: 0 };
  if (auto) setTimeout(() => { if (P.mo?.at === 0 && P.step === "sending") { P.mo.at = 1; if (S.panel === P) patchPanel(); } }, 280); // signing is instant: on this device
  txEvents.sent = (id) => { if (!P.mo || P.step !== "sending") return; P.sig = P.sig || id; const i = P.mo.steps.findIndex((x) => x.k === "sent"); if (i >= 0 && P.mo.at <= i) P.mo.at = i + 1; if (S.panel === P) patchPanel(); else txNote(P); };
}
function motionStep(P, k) { const i = P.mo?.steps.findIndex((x) => x.k === k); if (i >= 0 && P.mo.at < i) { P.mo.at = i; if (S.panel === P) patchPanel(); } }
function motionEnd(P) { if (P.mo) { P.mo.at = P.mo.steps.length; P.mo.t1 = performance.now(); } txEvents.sent = null; askReviewSoon(); }
// In the iPhone app, after the 3rd and the 20th transaction that went through, let iOS offer its "Rate Ecrin" prompt
// (iOS itself decides whether it shows, at most a few times a year). Never in the middle of something: a moment after success.
async function askReviewSoon() {
  const R = globalThis.Capacitor?.Plugins?.EcrinReview; if (!R) return;
  try { const n = ((await chrome.storage.local.get("okTx")).okTx || 0) + 1; await chrome.storage.local.set({ okTx: n }); if (n === 3 || n === 20) setTimeout(() => R.ask().catch(() => {}), 2500); } catch (_) {}
}
const MO_IC = { send: I.send, protect: I.protect, withdraw: I.clock, swap: I.swap, keep: I.shield, stake: I.spark, release: `<svg class="mo-unlock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path class="shk" d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/><circle cx="12" cy="16" r="1.3"/></svg>` };
// Opened without its details (an old notification, say): a plain note, never a script error.
const motionGone = (title) => `${phead(title)}<div class="cv"><div class="cv-art">${I.clock}</div><h2>Details not available</h2><p class="sub">This movement isn't on this device anymore. Your Safe's history shows every withdrawal.</p></div><div class="pfoot"><button class="btn primary xl" data-act="panel" data-p="vault">Open my Safe</button></div>`;
function releasedView() {
  if (!NETS[S.panel?.k] || S.panel.amount == null) return motionGone("Safe");
  const P = S.panel, u = esc(unitOfA(P.a, P.k)), usd = usdOfEntry({ a: P.a, n: P.amount, k: P.k }) || null, me = String(ENG?.address || ""), out = P.dest && P.dest !== me;
  return sealView(P, { title: ["Releasing from your Safe", out ? "Sent from your Safe" : "Back in your Wallet"], what: `${mask(amtOn(P.amount, P.a, P.k))} ${u}${usd != null ? `  ·  ${mask(money(usd))}` : ""}`,
    note: out ? "It waited the full delay and has now left your Safe." : "It waited the full delay. It's in your Wallet now, ready to spend.",
    rows: [...(P.waited ? [["Waited", delay(P.waited)]] : []), ["To", out ? `<span class="mono">${esc(short(P.dest))}</span>` : "Your Wallet"]] });
}
function keptView() {
  if (!NETS[S.panel?.k] || S.panel.amount == null) return motionGone("Safe");
  const P = S.panel, u = esc(unitOfA(P.a, P.k)), usd = usdOfEntry({ a: P.a, n: P.amount, k: P.k }) || null;
  return sealView(P, { title: ["Cancelling", "Withdrawal cancelled"], what: `${mask(amtOn(P.amount, P.a, P.k))} ${u}${usd != null ? `  ·  ${mask(money(usd))}` : ""}`,
    note: "It stays in your Safe. To move it out again, a new withdrawal waits the full delay.",
    rows: P.dest ? [["Was going to", isOwnAddress(P.dest) ? "Your Wallet" : `<span class="mono">${esc(short(P.dest))}</span>`]] : [] });
}
/** o: { kind, N, title: [while, done], amount, usd, line, rows: [[label, value]], note, extra } */
function motionView(P, o) {
  const m = P.mo || { steps: STEPS(o.N), at: P.step === "done" ? 9 : 1, t0: 0, t1: 0 }, done = P.step === "done";
  if (done && !P.okAt) P.okAt = Date.now(); // the finish ring keeps its place across redraws instead of restarting (or vanishing)
  const okd = done ? Math.min(5000, Date.now() - P.okAt) : 0;
  const link = P.sig && !/^demo/.test(P.sig) ? o.N.explorer("tx", P.sig) : null, took = done && m.t1 && m.t0 ? ((m.t1 - m.t0) / 1000).toLocaleString(numLoc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;
  const R = (c, x, r) => `<rect class="${c}" x="${x}" y="${x}" width="${220 - 2 * x}" height="${220 - 2 * x}" rx="${r}" pathLength="100"/>`;
  const steps = m.steps.map((x, i) => { const st = done || i < m.at ? "ok" : i === m.at ? "now" : "";
    return `<li class="${st}"><i class="mo-dot">${st === "ok" ? `<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"/></svg>` : st === "now" ? `<i class="spin"></i>` : ""}</i><span>${st === "ok" ? x.ok : x.run}${x.k === "sent" && link && st === "ok" ? ` <a class="mo-ln" href="${link}" target="_blank">View ${I.ext}</a>` : ""}</span>${x.k === "conf" && took ? `<small>in ${took} s</small>` : ""}</li>`; }).join("");
  const when = new Date().toLocaleString(numLoc(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const rows = done ? [...(o.rows || []), ["Network", `${o.N.name} ${o.N.net}`], ["Time", when], ...(P.sig && !/^demo/.test(P.sig) ? [["Transaction", `<span class="mono">${esc(short(P.sig))}</span> <button class="ib sm" data-act="copy" data-what="Transaction ID copied" data-v="${esc(P.sig)}" aria-label="Copy transaction id">${I.copy}</button>`]] : [])] : [];
  const ccU = o.pair ? o.pair[o.pair.length - 1].sym : (String(o.amount || "").match(/[A-Z]{3,5}\b/) || [o.N?.unit])[0];
  return `<div class="mo lk2 ${done ? "ok" : "run"} mo-${o.kind}" style="--okd:-${okd}ms;--cc:${COIN_COL[String(ccU || "").replace(/<[^>]*>/g, "").trim()] || "#5b84ff"}">
    ${done ? "" : `<button class="ib mo-x" data-act="close" aria-label="Close (it keeps going)">${I.x}</button>`}
    <div class="aura" aria-hidden="true" style="${auraT()}"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
    <div class="lk-hero mo-hero" aria-hidden="true"><svg class="lk-lz" viewBox="0 0 220 220"><defs><linearGradient id="lkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b6c4ff"/><stop offset=".5" stop-color="#4b74ff"/><stop offset="1" stop-color="#00c8ff"/></linearGradient></defs>
      <g transform="rotate(45 110 110)">${R("lk-base", 38, 30)}${R("lk-in", 51, 24)}${R("lk-run", 38, 30)}${R("lk-run2", 51, 24)}${R("lk-full", 38, 30)}</g></svg>
      <span class="lk-ic"><span class="lk-l">${MO_IC[o.kind] || I.send}</span><svg class="lk-ok" viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"/></svg></span></div>
    <p class="mo-k">${done ? o.title[1] : o.title[0]}</p>
    ${o.pair ? `<div class="mo-pair">${o.pair.map((x, i) => `${i ? `<i class="mo-pair-ar" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg></i>` : ""}<div class="mo-pr">${x.ic}<span class="mo-pr-t"><b>${x.amt} <em>${x.sym}</em></b><small>${x.sub}</small></span></div>`).join("")}</div>`
      : `<div class="mo-amt"><b>${o.amount}</b>${o.usd ? `<small>${o.usd}</small>` : ""}</div>
    ${o.line ? `<p class="mo-line">${o.line}</p>` : ""}`}
    <ol class="mo-steps">${steps}</ol>
    ${done && o.note ? `<div class="mo-note">${I.shield}<span>${o.note}</span></div>` : ""}
    ${done ? `<div class="mo-rc">${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("")}</div>${o.extra || ""}` : ""}
    <div class="pfoot${done ? "" : " mo-foot-wait"}">${!done && m.t0 && performance.now() - m.t0 > 20000 && pendingNow().some((r) => r.k === o.N?.key && r.mode !== "cancel") ? (() => { const r = pendingNow().filter((x) => x.k === o.N.key).sort((a, b) => b.at - a.at)[0];
        return `<p class="mo-wait">Taking longer than usual. You can offer a higher fee, or cancel it.</p><div class="mo-acts"><button class="btn xl" data-act="tx-cancel" data-h="${r.hash}">Cancel</button><button class="btn primary xl" data-act="tx-speed" data-h="${r.hash}">Speed up</button></div>`; })() : ""}${done ? `<button class="btn primary xl" data-act="close">Done</button>` : o.closable ? `<p class="mo-wait">It keeps going after you close this, and Activity shows when it lands.</p><button class="btn xl mo-close" data-act="close">Close</button>` : `<p class="mo-wait">You can close this. It keeps going, and Activity shows when it lands.</p>`}</div>
  </div>`;
}
function doneView(title, text, extra = "") {
  const mark = `<div class="done-dck">${dcheck()}</div>`;
  if (mark) return `<div class="done">${mark}<h2>${title}</h2><p>${text}</p>
    ${S.panel.sig && NETS[S.net].explorer("tx", S.panel.sig) ? `<a class="link" href="${NETS[S.net].explorer("tx", S.panel.sig)}" target="_blank">View on the explorer ${I.ext}</a>` : ""}${extra}
    <div class="pfoot"><button class="btn primary xl" data-act="close">Done</button></div></div>`;
  return `<div class="done">${mark}<h2>${title}</h2><p>${text}</p>
    ${S.panel.sig && NETS[S.net].explorer("tx", S.panel.sig) ? `<a class="link" href="${NETS[S.net].explorer("tx", S.panel.sig)}" target="_blank">View on the explorer ${I.ext}</a>` : ""}${extra}
    <div class="pfoot"><button class="btn primary xl" data-act="close">Done</button></div></div>`;
}

/** Every address this account has, network by network, like MetaMask's account view. */
function addrsView() {
  const sol = ACCT.sol?.publicKey.toBase58(), evm = ACCT.evm?.address, tron = ACCT.tron && !ACCT.only ? toTron(ACCT.tron.address) : null, sui = !ACCT.only ? suiOf(ACCT) : null, A0 = curAcct();
  const btcN = NETS[isMain() ? "btcm" : "btc"], btcA = !ACCT.only ? btcAddress(ACCT, btcN) : null, xrpA = !ACCT.only ? xrpAddress(ACCT) : null;
  // The full address in one piece; the first and last four characters stand out, since those are what people check.
  const groups = (a) => `<b>${esc(a.slice(0, 4))}</b>${esc(a.slice(4, -4))}<b>${esc(a.slice(-4))}</b>`;
  const card = (k, a, title, note, nets) => `<article class="ad-card">
      <header class="ad-h">${coin(k)}<span><b>${title}</b><small>${note}</small></span><button class="ib sm" data-act="qr-for" data-n="${k}" aria-label="Show QR code">${I.qr}</button></header>
      <div class="ad-a mono" data-notr>${groups(a)}</div>
      ${nets ? `<div class="ad-nets">${nets.map((n) => `<span title="${esc(nname(NETS[n]))}">${coin(n)}<small>${esc(nname(NETS[n]))}</small></span>`).join("")}</div>` : ""}
      <button class="ad-copy" data-act="copy" data-v="${esc(a)}">${I.copy}<span>Copy address</span></button>
    </article>`;
  const evmNets = netKeys().filter((k) => NETS[k].fam === "evm");
  return `${phead("Addresses")}
    <div class="ad-hero">${acctIc(A0, "lg")}<span><b>${esc(acNm(A0.name))}</b><small>${A0.kind === "key" ? "Imported private key" : A0.kind === "phrase" ? "From an imported recovery phrase" : "From your recovery phrase"}</small></span></div>
    <div class="ad-list">
      ${sol ? card("sol", sol, "Solana", "SOL, USDC and Solana tokens") : ""}
      ${evm ? card("eth", evm, "Ethereum-style networks", `One address for all ${evmNets.length}`, evmNets) : ""}
      ${tron ? card("tron", tron, "Tron", "TRX and USDT") : ""}
      ${sui ? card("sui", sui, "Sui", "SUI and USDC") : ""}
      ${btcA ? card(btcN.key, btcA, "Bitcoin", isMain() ? "BTC · native SegWit (bc1)" : "Test BTC · testnet4 (tb1)") : ""}
      ${xrpA ? card(isMain() ? "xrpm" : "xrp", xrpA, "XRP Ledger", "XRP") : ""}
    </div>
    <p class="fine pad">Only send coins to the matching network. Coins sent to the right address on the wrong network may be lost.</p>`;
}

/** A round account mark in the account's colour, with its first letter. */
// Account logos: drawn from the account's own address, so every account has one nobody else has (like MetaMask's),
// in Ecrin's shapes: Facets (the Ecrin cut, in one of twelve stones), Pixels (a mirrored 5×5 mark), Rings (the Safe's rounded rings). Or a letter.
const addrMemo = {};
const acctSeedAddr = (a) => { if (addrMemo[a.id]) return addrMemo[a.id]; let x = null; try { x = acctAddr(a); } catch (_) {}
  if (!x) return S.lockInfo?.addrCache?.[a.id] || a.id; // locked: the public address remembered from last time
  if (S.lockInfo?.addrCache?.[a.id] !== x) { const c = { ...(S.lockInfo?.addrCache || {}), [a.id]: x }; S.lockInfo = { ...(S.lockInfo || {}), addrCache: c }; local.set({ addrCache: c }); }
  return (addrMemo[a.id] = x); };
function logoRng(str) {
  let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Each account is a gemstone: the Ecrin cut (the logo's diamond) in one of twelve stones, lit from a side the address picks.
const GEMS = [["Sapphire", 224, 88], ["Emerald", 152, 62], ["Ruby", 348, 74], ["Amethyst", 274, 58], ["Citrine", 40, 92], ["Aquamarine", 188, 72],
  ["Rose quartz", 328, 62], ["Topaz", 24, 86], ["Jade", 164, 44], ["Tanzanite", 248, 60], ["Peridot", 82, 58], ["Garnet", 4, 68]];
function logoSVG(style, seed) {
  const r = logoRng(`${style}:${seed}`), id = "ag" + Math.floor(r() * 1e9).toString(36);
  const [, h, s] = GEMS[Math.floor(r() * GEMS.length)], c = (l, ss = s, hh = h) => `hsl(${hh} ${ss}% ${l}%)`;
  const ground = `<defs><radialGradient id="${id}" cx=".5" cy=".28" r=".85"><stop offset="0" stop-color="${c(34, s * .8)}"/><stop offset="1" stop-color="${c(13, s * .7)}"/></radialGradient></defs><rect width="41" height="41" fill="url(#${id})"/>`;
  if (style === "pixels") {
    let cells = ""; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { const v = r(); if (v < 0.45) continue; const col = v > 0.84 ? "#fff" : c(v > 0.65 ? 74 : 60);
      for (const xx of x === 2 ? [2] : [x, 4 - x]) cells += `<rect x="${5 + xx * 6.2}" y="${5 + y * 6.2}" width="5.4" height="5.4" rx="1.6" fill="${col}"/>`; }
    return `<svg viewBox="0 0 41 41" aria-hidden="true">${ground}${cells}</svg>`;
  }
  if (style === "rings") {
    const ring = (i) => { const inset = 6 + i * 6.5, w = 41 - inset * 2, len = 45 + Math.floor(r() * 40), off = Math.floor(r() * 100);
      return `<rect x="${inset}" y="${inset}" width="${w}" height="${w}" rx="${10 - i * 3}" pathLength="100" fill="none" stroke="${[c(80), c(62)][i]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${off}"/>`; };
    return `<svg viewBox="0 0 41 41" aria-hidden="true">${ground}${ring(0)}${ring(1)}<polygon points="20.5,16.4 24,20.5 20.5,24.6 17,20.5" fill="#fff"/></svg>`;
  }
  // facets: the Ecrin cut, its four sides lit from one corner
  const R = 11.5, H = R * 1.18, k = 0.42, cx = 20.5, cy = 20.5;
  const O = [[cx, cy - H], [cx + R, cy], [cx, cy + H], [cx - R, cy]], I = O.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  const L = [86, 70, 46, 60], rot = Math.floor(r() * 4), p = (a) => a.map((q) => q.map((n) => +n.toFixed(2)).join(",")).join(" ");
  let f = ""; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f += `<polygon points="${p([O[i], O[j], I[j], I[i]])}" fill="${c(L[(i + rot) % 4], Math.min(100, s + 6))}"/>`; }
  return `<svg viewBox="0 0 41 41" aria-hidden="true">${ground}${f}<polygon points="${p(I)}" fill="${c(95, 60)}"/><polygon points="${p(O)}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".7" stroke-linejoin="round"/></svg>`;
}
// Account avatars (Astra's set, Dec 2026). New accounts show the Ecrin mark. Or pick one quiet outline mark, or the
// account's initial, in one of six tints (the tint colours only the line, on a neutral tile). Avatars picked before
// (Facets, Pixels, Rings, Letter) keep their own look, seed and colour.
const MARKS = [["ecrin", "Ecrin"], ["diamond", "Diamond"], ["circle", "Circle"], ["square", "Square"], ["triangle", "Triangle"], ["hexagon", "Hexagon"], ["double", "Double diamond"], ["orbit", "Orbit"], ["cross", "Cross"], ["initial", "Initial"]];
const MARK_D = { diamond: "M12 2.5 20.25 12 12 21.5 3.75 12Z", circle: "M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0Z", square: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  triangle: "M12 3.5 21 19.5H3Z", hexagon: "M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z", double: "M12 2 20.5 12 12 22 3.5 12Z M12 7.9 15.5 12 12 16.1 8.5 12Z",
  orbit: "M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0Z M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z", cross: "M12 3.6v16.8M3.6 12h16.8" };
// [key, name, on dark and Ecrin, on light]: each passes 4.5:1 or better against its tile
const TINTS = [["blue", "Ecrin blue", "#557FFF", "#2F5BFF"], ["slate", "Slate", "#B3C2D4", "#485B73"], ["sage", "Sage", "#93C4B4", "#346958"], ["sand", "Sand", "#D6BD91", "#785C30"], ["rose", "Rose", "#DCA9B1", "#894B5A"], ["iris", "Iris", "#BAAFE9", "#65529A"]];
const LEGACY_LOGOS = new Set(["facets", "pixels", "rings", "letter"]);
const tintRow = (k) => TINTS.find((t) => t[0] === k) || TINTS[1];
/** The account's initial: first letter or digit of its trimmed name (accents kept), or "" when there's none to show. */
const initialOf = (name) => { const ch = [...String(name || "").normalize("NFC").trim()][0] || ""; return /^[\p{L}\p{N}]$/u.test(ch) ? ch.toLocaleUpperCase() : ""; };
function acctIc(a, cls = "", over) {
  const pick = over || a?.logo;
  if (!pick || pick.s === "ecrin" || (pick.s === "initial" && !initialOf(a?.name))) return `<span class="acct-ic brand ${cls}">${LOGO}</span>`;
  if (MARK_D[pick.s] || pick.s === "initial") {
    const t = tintRow(pick.t), inner = pick.s === "initial" ? `<b>${esc(initialOf(a?.name))}</b>` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK_D[pick.s]}"/></svg>`;
    return `<span class="acct-ic mk ${cls}" style="--tk:${t[2]};--tl:${t[3]}">${inner}</span>`;
  }
  const lg = { s: "facets", v: 0, ...pick };
  if (lg.s === "letter") {
    const col = COLORS[(lg.c ?? a?.c ?? 0) % COLORS.length], letter = esc((a?.name || "A").trim().charAt(0).toUpperCase());
    return `<span class="acct-ic av ${cls}" style="--ac:${col}">${letter}</span>`;
  }
  return `<span class="acct-ic gen ${cls}">${logoSVG(lg.s, `${a ? acctSeedAddr(a) : "x"}:${lg.v || 0}`)}</span>`;
}
/** Your other accounts' addresses on the network you're sending on (like MetaMask's "Your accounts"), worked out from your
 *  recovery phrase once and remembered for this session. Accounts from another phrase or key show only when they fit. */
function ownAccts() {
  const N = NETS[S.net], f = N.fam, out = []; S.ownCache ||= {};
  for (const a of S.accts || DEF_ACCTS) {
    if (a.id === S.sel) continue;
    const ck = `${a.id}:${S.net}`;
    if (!(ck in S.ownCache)) {
      let addr = null;
      try {
        if (a.kind === "key") addr = a.fam === f ? a.pub : null;
        else if (a.kind === "phrase") addr = f === "sol" ? a.solPub || null : f === "evm" ? a.pub || null : null;
        else if ((a.kind === "hd" || !a.kind) && PHRASE) { const D = deriveAccount(PHRASE, { web3, ethers }, a.i);
          addr = f === "sol" ? D.sol?.publicKey.toBase58() : f === "evm" ? D.evm?.address : f === "tron" ? (D.tron ? toTron(D.tron.address) : null) : f === "sui" ? suiOf(D) : f === "btc" ? btcAddress(D, N) : f === "xrp" ? xrpAddress(D) : null; }
      } catch (_) { addr = null; }
      S.ownCache[ck] = addr;
    }
    if (S.ownCache[ck]) out.push({ a, addr: S.ownCache[ck] });
  }
  return out;
}
const acctAddr = (a) => { const evm = NETS[S.net]?.fam !== "sol";
  if (a.kind === "key") return a.pub; if (a.kind === "phrase") return (evm ? a.evmPub : a.solPub) || a.pub;
  if (a.id === S.sel) return evm ? ACCT.evm?.address || ACCT.sol?.publicKey.toBase58() : ACCT.sol?.publicKey.toBase58() || ACCT.evm?.address;
  const d = deriveAccount(PHRASE, { web3, ethers }, a.i); return evm ? d.evm.address : d.sol.publicKey.toBase58(); };

/** Every account in this wallet. Tap one to switch; add another from the phrase, or import a private key. */
function acctsView() {
  const P = S.panel, list = S.accts || DEF_ACCTS;
  if (S.totsK !== totKey()) { loadTots().then(() => { if (S.panel?.p === "accts") patchPanel(); }); }
  const tots = S.totsK === totKey() ? S.tots || {} : {}, known = list.filter((a) => tots[a.id]), sum = known.reduce((t, a) => t + tots[a.id].usd, 0);
  return `${phead("Accounts")}
    ${known.length > 1 ? `<div class="acc-sum"><span>All wallets</span><b>${mask(money(sum))}</b><small>${known.length < list.length ? `${known.length} of ${list.length} accounts · ` : ""}as last seen on each account</small></div>` : ""}
    <section class="list accts-l">${list.map((a) => `<div class="arow acc-row${a.id === S.sel ? " on" : ""}">
      <button class="acc-main" data-act="acct-switch" data-id="${a.id}">${acctIc(a)}<span class="ar-t"><b>${esc(acNm(a.name))}</b><small class="mono">${short(acctAddr(a))}${a.kind === "key" ? ` · <span class="tagk">${a.fam === "sol" ? "Solana key" : "Ethereum key"}</span>` : a.kind === "phrase" ? ` · <span class="tagk">Other phrase</span>` : ""}</small></span>${tots[a.id] ? `<span class="acc-v">${mask(money(tots[a.id].usd))}</span>` : ""}${a.id === S.sel ? `<span class="acc-ok">${I.check}</span>` : `<span class="acc-ok off" aria-hidden="true"></span>`}</button>
      <button class="ib sm" data-act="acct-edit" data-id="${a.id}" aria-label="Edit ${esc(acNm(a.name))}">${I.pen}</button></div>`).join("")}</section>
    <div class="acc-acts one"><button class="btn primary" data-act="panel" data-p="acctAdd">${I.plus}Add a wallet</button></div>
    ${PHRASE ? `<button class="srow acc-find" data-act="acct-discover" ${S.discovering ? "disabled" : ""}><span>${I.search}<span class="ar-t"><b>${S.discovering ? `Checking account ${(S.discoverAt || 1) + 1}…` : "Find accounts with activity"}</b><small>${S.discIncomplete && !S.discovering ? "Some networks didn't answer last time: search again" : "Accounts used before on your recovery phrase"}</small></span></span>${S.discovering ? `<i class="spin"></i>` : `<span class="sv">${I.arrow}</span>`}</button>` : ""}
    <button class="srow" data-act="panel" data-p="addrs"><span>${I.qr}Addresses of ${esc(acNm(curAcct().name))}</span><span class="sv">${I.arrow}</span></button>
`;
}
/** Adding a wallet: the four ways, each said in one line. */
function acctAddView() {
  const opt = (a, ic, t, d) => `<button class="arow srow-r add-opt" ${a}><span class="sr-ic">${ic}</span><span class="ar-t"><b>${t}</b><small>${d}</small></span>${I.arrow}</button>`;
  return `${phead("Add a wallet")}
    <section class="list add-l">
      ${opt('data-act="acct-add"', I.plus, "New account", "Another address from your recovery phrase. Your backup covers it.")}
      ${opt('data-act="acct-new-wallet"', I.shield, "Create a new wallet", "Its own 12 words, kept apart from your Ecrin phrase.")}
      ${opt('data-act="acct-go" data-m="phrase"', I.key, "Import with a recovery phrase", "12 or 24 words from Ecrin, MetaMask, Phantom or another wallet.")}
      ${opt('data-act="acct-go" data-m="key"', I.copy, "Import with a private key", "One account from one key.")}
    </section>
    <p class="fine pad">Accounts used before on your phrase are found and added for you when you import.</p>`;
}

function settleAe() { const h = document.querySelector("#panel .ae-halo"); if (!h || pressReduced.matches) return; h.animate([{ scale: 0.97 }, { scale: 1 }], { duration: 160, easing: "cubic-bezier(.2, .75, .25, 1)" }); }
// ---- Protection confirmed (Astra, round 2). Before the network confirms: a closed lock and "Waiting for network
// confirmation". Once confirmed: the lock settles, its lower edge unfolds into a check and the diamond's edge is traced
// once (420 ms, smoothstep per phase, then still). The new Safe total shows only after the network's refreshed numbers
// are back; until then it says "Updating…", never a guessed figure. A rejected or unconfirmed transfer never gets here.
const SEAL_D = "M120 10 L214 120 120 230 26 120Z";
const SEAL_P0 = [102, 124, 102, 136, 102, 140, 106, 140, 120, 140, 134, 140, 138, 140, 138, 136, 138, 124], SEAL_P1 = [99, 120, 105, 126, 107, 128, 110, 131, 113, 134, 126, 121, 130, 117, 135, 112, 142, 105];
function protectView(P, n, a, d) {
  const N = NETS[S.net], tot = P.totOk ? mask(fig(money(worth().sav))) : null;
  return sealView(P, { title: ["Protecting funds", "Funds protected"], what: `${mask(amt(n, a))} ${A(a).unit}  ·  ${esc(nname(N))}`, cap: "New Safe total", sum: tot ?? `<span class="pr-upd">Updating…</span>`,
    note: `Withdrawals wait ${d}. You can cancel while you wait.` });
}
/** Astra's confirmation for every Safe moment: the lock, the diamond's edge traced once, then the receipt. o: { title: [while, done],
 *  what, cap, sum (a total, optional), note, rows: [[label, value]], keep (the lock stays closed: something now waits) }. */
function sealView(P, o) {
  const done = P.step === "done", arrows = o.icon === "send" || o.icon === "swap"; P.seal = true; P.sealKeep = !!o.keep;
  const sealArt = `<svg class="pr-seal" viewBox="0 0 240 240" aria-hidden="true"><g class="pr-echo">${[1.085, 1, 0.9].map((k, i) => `<path opacity="${[0.14, 0.32, 0.23][i]}" d="${SEAL_D}" transform="translate(120 120) scale(${k}) translate(-120 -120)"/>`).join("")}</g>
    <path class="pr-trace" d="${SEAL_D}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${done && P.sealDone ? 0 : 1}"/>
    <g class="pr-icon">${o.icon === "swap" ? `<path class="pr-bow" d="M105 113h30M128 106l7 7-7 7"/><path class="pr-body" d="M135 127h-30M112 120l-7 7 7 7"/><path class="pr-key" d="M120 120"/>` : o.icon === "send" ? `<path class="pr-bow" d="M123 109l11 11-11 11"/><path class="pr-body" d="M104 120h29"/><path class="pr-key" d="M120 120"/>` : `<path class="pr-bow" d="M108 115v-8a12 12 0 0 1 24 0v8"/><path class="pr-body" d="M102 124v-5q0-4 4-4h28q4 0 4 4v5"/><path class="pr-key" d="M120 125v5"/>`}<path class="pr-tick" d="${sealTick(done && P.sealDone && !o.keep ? 1 : 0)}"${arrows && !(done && P.sealDone) ? ` opacity="0"` : ""}/></g></svg>`;
  const N = NETS[o.k] || NETS[P.k] || NETS[S.net], link = done && !o.noLink && P.sig && !/^demo/.test(P.sig) ? N.explorer("tx", P.sig) : null;
  const rows = done ? [...(o.rows || []), ["Network", o.net || esc(nname(N))], ...(P.sig && !/^demo/.test(P.sig) ? [["Transaction", `<span class="mono">${esc(short(P.sig))}</span> <button class="ib sm" data-act="copy" data-what="Transaction ID copied" data-v="${esc(P.sig)}" aria-label="Copy transaction id">${I.copy}</button>`]] : [])] : [];
  return `${phead(o.head || "Safe")}
  <div class="pr${done ? " pr-ok" : ""}${o.keep ? " pr-keep" : ""}${arrows ? " pr-send" : ""}">
    <div class="pr-art">${sealArt}</div>
    ${done ? `<div class="pr-copy"><h2 class="pr-title">${o.title[1]}</h2><p class="pr-what">${o.what}</p>
      <div class="pr-receipt">${o.cap ? `<span class="pr-cap">${o.cap}</span><b class="pr-sum">${o.sum}</b>` : ""}<p class="pr-note">${o.note}</p>
        ${rows.length ? `<div class="pr-rows">${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("")}</div>` : ""}${link ? `<a class="pr-ln" href="${link}" target="_blank" rel="noopener">View on the explorer ${I.ext}</a>` : ""}</div>${o.extra || ""}</div>`
      : `<div class="pr-copy"><h2 class="pr-title">${o.title[0]}</h2><p class="pr-what">${o.what}</p><p class="pr-note">${o.runNote || "Waiting for network confirmation."}</p></div>`}
  </div>
  <div class="pfoot ${done ? "two snd-foot pr-acts" : o.runTwo ? "two snd-foot" : "snd-foot"}">${done ? (o.doneBtns || `<button class="btn xl ghost" data-act="pr-view">View Safe</button><button class="btn primary xl" data-act="close">Done</button>`) : (o.runBtns || `<button class="btn xl ghost" data-act="pr-activity">View activity</button>`)}</div>`;
}
/** The lock's lower edge (t = 0) unfolding into the check (t = 1): both share their endpoints at the join. */
function sealTick(t) { let k = 0; return "M_ _ L_ _ Q_ _ _ _ L_ _ L_ _ Q_ _ _ _ L_ _".replaceAll("_", () => { const i = k++; return (SEAL_P0[i] + (SEAL_P1[i] - SEAL_P0[i]) * t).toFixed(3); }); }
const smoothT = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function sealPose(ms) {
  const q = (s2) => document.querySelector(`#panel .pr ${s2}`), at = (a, b) => smoothT((ms - a) / (b - a)); if (!q(".pr-seal")) return;
  const keep = !!q(".pr-seal")?.closest(".pr-keep"), settle = at(0, 112), m = keep ? 0 : at(108, 365), fade = keep ? 1 : 1 - at(92, 216);
  q(".pr-icon").setAttribute("transform", `translate(0 ${-4 + 4 * settle})`);
  q(".pr-trace").setAttribute("stroke-dashoffset", 1 - at(12, 420));
  for (const c of [".pr-bow", ".pr-key", ".pr-body"]) q(c).setAttribute("opacity", fade);
  q(".pr-bow").setAttribute("transform", `translate(0 ${-3 * (1 - settle) + 3 * (1 - fade)})`);
  q(".pr-tick").setAttribute("d", sealTick(m));
  if (q(".pr-seal")?.closest(".pr-send")) q(".pr-tick").setAttribute("opacity", at(150, 300)); // no lock edge to grow from: the check fades in as it forms
  const r = at(82, 275), h = at(62, 170), b = at(86, 210), art = q(".pr-art"), e = 1 - at(0, 420), up = e && S.panel?.sealAt != null ? (S.panel.sealAt - art.offsetTop) * e : 0;
  const set = (el, o, y) => { if (el) { el.style.opacity = o; el.style.transform = y ? `translateY(${y.toFixed(2)}px)` : ""; } };
  set(art, 1, up); set(q(".pr-title"), h, up); set(q(".pr-what"), h, up); set(q(".pr-receipt"), r, up + 6 * (1 - r));
  const acts = document.querySelector("#panel .pr-acts"); if (acts) { acts.style.opacity = b; acts.inert = b < 0.55; }
}
/** The confirmation screens never cut. The screen you leave fades out over the one that arrives (no empty moment after
 *  the slide), and when the network confirms the diamond glides from where it was to where the receipt needs it. */
function sealFrom(el, P, top) {
  const old = el.querySelector(".pane"), pr = old?.querySelector(".pr"), done = P.step === "done";
  if (!P.seal || !old || P.sealDone || P.sealing || pressReduced.matches || document.hidden || !["sending", "done"].includes(P.step)) return null;
  if (pr && pr.classList.contains("pr-ok") === done) return null; // the same moment, redrawn
  return { old, top, at: pr ? pr.querySelector(".pr-art")?.offsetTop : null };
}
function sealCross(el, P, c) {
  const pane = el.querySelector(".pane"), art = pane?.querySelector(".pr-art"), g = c.old; if (!art) return;
  g.classList.add("seal-ghost"); g.inert = true; g.setAttribute("aria-hidden", "true"); g.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
  g.style.setProperty("background", "none", "important"); g.style.setProperty("box-shadow", "none", "important"); // only its words show: the new screen is already behind
  el.append(g); g.scrollTop = c.top;
  const gone = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "forwards" }); gone.onfinish = gone.oncancel = () => g.remove();
  const ease = "cubic-bezier(.2, .75, .25, 1)", inn = (x, from, duration, delay) => x?.animate([{ opacity: 0, ...from }, { opacity: 1, transform: "none" }], { duration, delay, easing: ease, fill: "backwards" });
  if (c.at != null) { P.sealAt = c.at; return; } // confirmed: sealPose carries the diamond and its title from there
  inn(art, { transform: "scale(.94)" }, 360, 80); inn(pane.querySelector(".pr-copy"), { transform: "translateY(8px)" }, 320, 110); inn(pane.querySelector(".pfoot"), {}, 260, 130);
}
/** Plays the confirmation once per protection: re-renders, refreshes and coming back never replay it. */
function sealPlay(P) {
  if (P.sealDone || P.sealing) return;
  const end = () => { P.sealing = false; P.sealDone = true; sealPose(420); const acts = document.querySelector("#panel .pr-acts"); if (acts) acts.inert = false; };
  if (pressReduced.matches || document.hidden) return end();
  P.sealing = true; const t0 = performance.now(); // the success haptic already played when the network confirmed: no second one
  const step = (now) => { if (S.panel !== P || document.hidden || pressReduced.matches) return end(); const ms = P.sealMs = Math.max(0, Math.min(420, now - t0)); sealPose(ms); if (ms < 420) requestAnimationFrame(step); else end(); };
  sealPose(0); requestAnimationFrame(step);
}

/** Edit account (Astra's editor): name, logo and colour as a draft. Nothing is saved until Save; Back and Cancel
 *  discard it. Editing an account never switches to it. Moving and removing stay here as before. */
function acctEditView() {
  const P = S.panel, list = S.accts || DEF_ACCTS, a = list.find((x) => x.id === P.id); if (!a) return `${phead("Edit account")}<p class="fine pad">This account isn't here anymore.</p>`;
  const d = P.draft, lg = d.logo, legacy = !!lg && LEGACY_LOGOS.has(lg.s), cur = !lg ? "ecrin" : legacy ? null : lg.s, ini = initialOf(d.name);
  const fixed = !cur || cur === "ecrin" || (cur === "initial" && !ini), t = tintRow(lg?.t);
  const prev = acctIc({ ...a, name: d.name, logo: lg }, "ae-pv");
  const markName = legacy ? "Current logo" : (MARKS.find((m) => m[0] === cur) || MARKS[0])[1];
  const cell = ([k, n]) => { const off = k === "initial" && !ini, on = cur === k;
    return `<button class="ae-m${on ? " on" : ""}" data-act="ae-mark" data-v="${k}" aria-pressed="${on}" aria-label="${n}"${off ? " disabled" : ""}>${acctIc({ name: d.name }, "", k === "ecrin" ? { s: "ecrin" } : { s: k, t: lg?.t || "slate" })}</button>`; };
  const sw = ([k, n, dk, lt]) => { const on = !fixed && (lg?.t || "slate") === k;
    return `<button class="ae-t${on ? " on" : ""}" data-act="ae-tint" data-v="${k}" aria-pressed="${on}" aria-label="${n}" style="--tk:${dk};--tl:${lt}"${fixed ? " disabled" : ""}><i></i></button>`; };
  const i = list.indexOf(a);
  return `${phead("Edit account")}
    <div class="ae">
      <div class="ae-hero"><span class="ae-halo">${prev}</span></div>
      <label class="ae-l" for="ae-name">Account name</label>
      <input id="ae-name" class="ae-in" data-ae-name value="${esc(d.name)}" maxlength="24" autocomplete="off" spellcheck="false"/>
      <div class="ae-h"><span>Logo</span><small>${esc(markName)}</small></div>
      <div class="ae-grid">${MARKS.map(cell).join("")}</div>
      <div class="ae-h"><span>Colour</span><small>${fixed ? "Fixed" : esc(t[1])}</small></div>
      <div class="ae-tints">${TINTS.map(sw).join("")}</div>
      <div class="ae-more"><button class="btn sm ghost" data-act="acct-move" data-id="${a.id}" data-d="-1" ${i === 0 ? "disabled" : ""}>Move up</button><button class="btn sm ghost" data-act="acct-move" data-id="${a.id}" data-d="1" ${i === list.length - 1 ? "disabled" : ""}>Move down</button>${a.id !== "hd0" ? `<button class="btn sm ghost danger" data-act="acct-remove" data-id="${a.id}">${a.kind === "key" || a.kind === "phrase" ? "Remove" : "Hide"}</button>` : ""}</div>
    </div>
    <div class="pfoot two snd-foot"><button class="btn xl ghost" data-act="close">Cancel</button><button class="btn primary xl" data-act="ae-save" ${d.name.trim() ? "" : "disabled"}>Save</button></div>`;
}

function acctNewView() {
  const P = S.panel, mode = P.mode === "key" || P.mode === "new" ? P.mode : "phrase", list = S.accts || [];
  const nm = (ph) => `<label class="fld"><span>Name</span><input data-pkname maxlength="24" value="${esc(P.nm || "")}" placeholder="${ph}"/></label>`;
  const why = (t, more) => `<details class="nw-why"><summary>${I.shield}<span>${t}</span></summary><p>${more}</p></details>`;
  // A brand-new wallet: its own 12 words, made on this device, kept apart from the Ecrin recovery phrase.
  if (mode === "new") {
    P.ph ||= newPhrase(); P.st ||= "words"; const words = P.ph.split(" ");
    const top = (n) => `<div class="nw-steps">${steps(n)}</div>`;
    if (P.st === "check") {
      const q = (P.quiz || []).find((x) => !x.ok) || null;
      return `${phead("Check your words")}<div class="pad nw">${top(2)}
        <p class="sub">Pick the right word for each number, from your paper.</p>
        <div class="quiz">${P.quiz.map((x) => `<span class="qz ${x.ok ? "ok" : x === q ? "now" : ""}"><i>#${x.i + 1}</i>${x.ok ? esc(words[x.i]) : "—"}</span>`).join("")}</div>
        ${q ? `<div class="choices">${q.opts.map((w) => `<button class="choice" data-act="np-pick" data-w="${esc(w)}">${esc(w)}</button>`).join("")}</div>` : `<div class="allset">${I.check}<b>All correct</b></div>`}
        <p class="err">${P.quizErr ? "Not that one. Check your paper." : ""}</p>
        <button class="link center" data-act="np-step" data-v="words">See the words again</button>
        <div class="pfoot"><button class="btn primary xl" data-act="np-step" data-v="name" ${q ? "disabled" : ""}>Continue</button></div></div>`;
    }
    if (P.st === "name") return `${phead("Name your wallet")}<div class="pad nw">${top(3)}
        ${nm(`Wallet ${list.filter((a) => a.kind === "phrase").length + 2}`)}
        ${why("Your Ecrin recovery phrase doesn't cover this wallet.", "Keep its own 12 words safe: with this device and those words gone, its money is gone too. While this wallet is open, you can see them again in Settings → Recovery phrase.")}
        <div class="pfoot"><button class="btn primary xl" data-act="acct-import-phrase">Create wallet</button></div></div>`;
    return `${phead("New wallet")}<div class="pad nw">${top(1)}
      <p class="sub">Write these 12 words on paper, in order. They are this wallet's only backup.</p>
      ${wordsTag("phrase")}<div class="phrase k-phrase np-words ${P.shown ? "shown" : ""}">${words.map((w, i) => `<span><i>${i + 1}</i>${esc(w)}</span>`).join("")}
        ${P.shown ? "" : `<button class="reveal" data-act="np-reveal">${I.eye}<b>Tap to reveal</b><small>Make sure nobody can see your screen</small></button>`}</div>
      ${P.shown ? `<button type="button" class="btn ph-copy" data-act="copy-phrase" data-src="np">${I.copy}<span>Copy the 12 words</span></button>` : ""}
      <div class="pfoot"><button class="btn primary xl" data-act="np-step" data-v="check" ${P.shown ? "" : "disabled"}>I wrote them down</button></div></div>`;
  }
  if (mode === "phrase") {
    P.st ||= "words"; const n = P.wn || 12, w = (P.iw ||= []);
    if (P.st === "confirm" && P.found) return `${phead("Import a wallet")}<div class="pad nw">
      <p class="sub">This phrase opens this wallet:</p>
      <section class="list nw-found"><div class="arow">${coin("eth")}<span class="ar-t"><b>Ethereum and its networks</b><small class="mono">${esc(short(P.found.pub))}</small></span></div>
        <div class="arow">${coin("sol")}<span class="ar-t"><b>Solana</b><small class="mono">${esc(short(P.found.solPub))}</small></span></div></section>
      ${nm(`Wallet ${list.filter((a) => a.kind === "phrase").length + 2}`)}
      ${why("Keep this phrase's own backup.", "Your Ecrin recovery phrase doesn't cover an imported wallet. Never type a phrase a website or a person asked you for.")}
      <div class="pfoot"><button class="btn primary xl" data-act="acct-import-phrase">Import wallet</button></div></div>`;
    return `${phead("Import a wallet")}<div class="pad nw">
      <p class="sub">Type or paste the 12 or 24 words of a wallet from Ecrin, MetaMask, Phantom or any standard wallet.</p>
      <div class="nw-bar"><div class="wl-n">${[12, 24].map((k) => `<button type="button" data-act="iw-n" data-n="${k}" class="${n === k ? "on" : ""}">${k} words</button>`).join("")}</div>
        <button type="button" class="btn sm ghost" data-act="iw-paste">${I.copy}Paste</button></div>
      <div class="words iw">${Array.from({ length: n }, (_, i) => `<label class="${WORDS.includes(w[i] || "") ? "ok" : w[i] ? "bad" : ""}"><span>${i + 1}</span><input data-iw="${i}" value="${esc(w[i] || "")}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next"/></label>`).join("")}</div>
      <div class="iw-sug" data-iwsug></div>
      <p class="iw-count" data-iwc>${iwStatus(w, n)}</p>
      <div class="pfoot"><button class="btn primary xl" data-act="iw-next" ${isPhrase(w.slice(0, n).join(" ")) ? "" : "disabled"}>Continue</button></div></div>`;
  }
  return `${phead("Import a wallet")}<div class="pad nw">
      <p class="sub">Paste a private key from another wallet. Solana keys come from Phantom or Solflare (Settings → Show private key); Ethereum keys are 64 characters.</p>
      <div class="nw-bar end"><button type="button" class="btn sm ghost" data-act="pk-paste">${I.copy}Paste</button></div>
      <label class="fld"><span>Private key</span><textarea data-pk rows="3" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste the key">${esc(P.pk || "")}</textarea></label>
      <p class="pk-det" data-pkdet>${pkStatus(P.pk || "")}</p>
      ${nm(`Imported ${list.filter((a) => a.kind === "key").length + 1}`)}
      ${why("Never paste a key a website or a person asked you for.", "Ecrin keeps it encrypted on this device only. Your Ecrin recovery phrase doesn't cover it: keep its own backup.")}
      <div class="pfoot"><button class="btn primary xl" data-act="acct-import">Import</button></div></div>`;
}
/** The words typed so far: how many are in, and the first one that isn't a recovery word. */
function iwStatus(w, n) {
  const got = w.slice(0, n).filter(Boolean), bad = w.slice(0, n).findIndex((x) => x && !WORDS.includes(x));
  if (bad >= 0) return `<span class="bad">Word ${bad + 1} isn't a recovery word</span>`;
  if (got.length === n) return isPhrase(w.slice(0, n).join(" ")) ? `<span class="ok">${I.check}All ${n} words look right</span>` : `<span class="bad">These words don't form a valid phrase. Check the order.</span>`;
  return `${got.length} of ${n}`;
}
/** Fills the boxes from a pasted phrase (12 or 24 words picks the length). */
function iwFill(text) { const P = S.panel, words = String(text || "").trim().toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return;
  if (words.length > 12) P.wn = 24; else if (words.length === 12) P.wn = 12; P.iw = words.slice(0, P.wn || 12); renderPanel(); iwPaint(); }
/** Marks each word box (a recovery word, or one that can't become one), the count, the suggestions and the button. */
function iwPaint() {
  const P = S.panel; if (!P || P.p !== "acctNew") return; const n = P.wn || 12, w = P.iw || [];
  wMark([...document.querySelectorAll("#panel [data-iw]")]);
  const c = $("#panel [data-iwc]"); if (c) { c.innerHTML = iwStatus(w, n); translate(c, S.lang); }
  const go = $("#panel [data-act=iw-next]"); if (go) go.disabled = !isPhrase(w.slice(0, n).join(" "));
  const sg = $("#panel [data-iwsug]"); if (sg) { const v = P.iwF != null ? w[P.iwF] || "" : "", l = v && !WORDS.includes(v) ? WORDS.filter((x) => x.startsWith(v)).slice(0, 4) : [];
    sg.innerHTML = l.map((x) => `<button type="button" class="chip" data-act="iw-sug" data-w="${x}">${x}</button>`).join(""); }
}
/** A word box turns red once what's in it can't be a recovery word (still typing a word's start is fine). */
function wMark(boxes) { for (const b of boxes) { const v = b.value.trim().toLowerCase(), l = b.closest("label"); if (!l) continue; const foc = document.activeElement === b;
  l.classList.toggle("ok", WORDS.includes(v)); l.classList.toggle("bad", !!v && !WORDS.includes(v) && !(foc && WORDS.some((x) => x.startsWith(v)))); } }
/** What a pasted private key opens, before it's imported. */
function pkStatus(raw) {
  if (!raw.trim()) return ""; try { const k = parseKey(raw, { web3, ethers }); return `<span class="ok">${I.check}${k.fam === "sol" ? "Solana key" : "Ethereum key"} · <span class="mono">${esc(short(k.pub))}</span></span>`; }
  catch (_) { return raw.trim().length > 40 ? `<span class="bad">That isn't a private key Ecrin can read.</span>` : ""; }
}

/** A QR drawn like the big wallets do: soft rounded squares (round dots scanned less reliably in tests), rounded corner eyes, and a clean round space in the
 *  middle for the coin (the code uses high error correction, so the middle is safe to leave empty). */
function qrDots(q) {
  const n = q.getModuleCount(), c0 = n / 2, hole = n * 0.17;
  const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!q.isDark(r, c) || eye(r, c) || Math.hypot(r + 0.5 - c0, c + 0.5 - c0) < hole) continue;
    d += `M${c + 0.3} ${r}h.4a.3 .3 0 0 1 .3 .3v.4a.3 .3 0 0 1-.3 .3h-.4a.3 .3 0 0 1-.3-.3v-.4a.3 .3 0 0 1 .3-.3z`; // the same rounded square
  }
  const eyes = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="2" fill="none" stroke="#10121a" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="1" fill="#10121a"/>`).join("");
  return `<svg viewBox="0 0 ${n} ${n}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR code"><path fill="#10121a" d="${d}"/>${eyes}</svg>`;
}
// An address's QR never changes: made once, then reused (Receive opens and redraws without rebuilding it).
const QR_MEMO = new Map();
const qrFor = (ad) => { let v = QR_MEMO.get(ad); if (!v) { const q = qrcode(0, "H"); q.addData(ad); q.make(); v = qrDots(q); QR_MEMO.set(ad, v); } return v; }; // high error correction: the logo in the middle can't break it
function receiveView() {
  const e = ENG, N = NETS[S.net], ad = String(e.address);
  // Like MetaMask and Exodus: one card with the QR, who and which network, the address with its start and end in bold
  // (the parts people check), then Copy and Share.
  const cut = ad.length > 16 ? 6 : 0, addrHTML = cut ? `<b>${esc(ad.slice(0, cut))}</b>${esc(ad.slice(cut, -cut))}<b>${esc(ad.slice(-cut))}</b>` : esc(ad);
  const m = S.panel?.asset === "usdc" ? "usdc" : N.unit === "ETH" ? "eth" : S.net;
  return `${phead("Receive")}${fromRow()}
    <div class="rc">
      <div class="rc-who">${acctIc(curAcct(), "sm")}<b>${esc(acNm(curAcct().name))}</b><span class="rc-net">${coin(S.net)}${esc(nname(N))}</span></div>
      <div class="qr rc-qr">${qrFor(ad)}<span class="qr-c">${coin(m) + (m !== S.net ? `<span class="qr-b">${coin(S.net)}</span>` : "")}</span></div>
      <button class="rc-addr mono" data-act="copy-addr-tap" data-notr aria-label="Copy address">${addrHTML}</button>
      <div class="rc-acts"><button class="btn primary rc-copy" data-act="copy-addr">${I.copy}<span data-cl>Copy address</span></button>${navigator.share ? `<button class="btn rc-share" data-act="share-addr">${I.send}<span>Share</span></button>` : ""}</div>
    </div>
    <p class="rc-fine"><span>Only send ${N.name} ${N.net} coins${N.usdc ? " or USDC" : ""} to this address.</span> <span>${N.fam === "tron" ? (N.real ? "Tron addresses start with T. USDT shows with your tokens." : "Tron addresses start with T. Test USDT on Nile shows with your tokens.") : ""}${N.fam === "sui" ? "Sui addresses are 0x and 64 characters, different from your Ethereum one." : ""}${N.fam === "btc" ? "This is a native SegWit address: every exchange and wallet can send to it." : ""}${N.fam === "xrp" ? "A new XRP address becomes active once it receives at least 1 XRP; that 1 XRP stays as its reserve." : ""}${N.fam === "evm" ? "The same address works on every Ethereum-style network." : ""}</span></p>
    <section class="list rc-more">
      <button class="arow" data-act="payreq"><span class="rc-ic">${I.recv}</span><span class="ar-t"><b>Request an amount</b><small>A link or QR with the amount filled in</small></span>${I.arrow}</button>
      ${STORE ? "" : `<button class="arow" data-act="panel" data-p="buy"><span class="rc-ic">${I.card}</span><span class="ar-t"><b>Buy with a card</b><small>Through MoonPay, straight to this address</small></span>${I.arrow}</button>`}
    </section>
    ${faucetBtn(N) ? `<div class="rc-fau">${faucetBtn(N)}</div>` : ""}`;
}

/** Protect (chequing → savings) and Withdraw (savings → chequing, after the delay). */
/** Mainnet before the audit: the Safe isn't there yet. Says so plainly and offers Testnet to try it. */
/** Face ID (or the device's biometrics) before money leaves the Safe or a rule changes, when it's turned on. */
async function confirmBio(why) {
  if (!S.bio || globalThis.ECRIN_DEMO) return true;
  try { await bioUnlock(S.bio); haptic("success"); return true; }
  catch (e) { if (e?.name !== "NotAllowedError") toast(trText(`${bioName()} didn't confirm it. ${why} wasn't done.`, S.lang), "err"); return false; }
}
/** The Safe's diamond, small and still: for pages about the Safe that aren't the Safe itself. */
const sbMini = () => `<svg class="sb-mini" viewBox="0 0 120 142" aria-hidden="true"><defs><linearGradient id="sbmF" x1="0" y1="0" x2=".25" y2="1"><stop class="f1" offset="0"/><stop class="f2" offset=".55"/><stop class="f3" offset="1"/></linearGradient></defs>
  <path d="M60 2 L118 71 L60 140 L2 71 Z" fill="url(#sbmF)" stroke="#709EFF" stroke-width="1.5" stroke-linejoin="round"/><polygon points="60,52 71,71 60,90 49,71" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><polygon points="60,63 65,71 60,79 55,71" fill="#fff"/></svg>`;
function safeSoonView(title) {
  const early = !STORE && isMain() && Object.values(NETS).some((N) => N.real && N.contract); // the early-access Safe, one tap away
  if (STORE) return `${phead(title)}<div class="cv sb-soon">${sbMini()}<h2>The Safe isn't on ${esc(NETS[S.net]?.name || "this network")} yet</h2>
    <p class="sub">Your Safe works on ${earlyList()}. Switch to one of them to protect coins. This network gets the Safe after Ecrin's independent security audit.</p>
    <div class="note early-n">${I.lock}<span><b>Not audited yet.</b> The code has not had an independent security audit.</span></div></div>`;
  return `${phead(title)}<div class="cv sb-soon">${sbMini()}<h2>${early ? "The Safe is in early access" : "The Safe comes to mainnet after its audit"}</h2>
    <p class="sub">${early ? `Your Safe already works on ${earlyList()}, with USDC and each network's own coin.` : "Your Wallet works on mainnet today: send, receive and swap. The Safe, which makes every withdrawal wait, opens on mainnet once an independent security audit is done."}</p>
    ${early ? `<div class="note early-n">${I.lock}<span><b>Not audited yet.</b> The other networks get the Safe after Ecrin's independent security audit.</span></div>` : `<div class="note">${I.shield}<span>Want to try it now? It runs on Testnet with free test coins, exactly as it will on mainnet.</span></div>`}</div>
    <div class="pfoot">${early ? `<button class="btn primary xl" data-act="early-on">Use the Safe</button><button class="btn ghost" data-act="net-mode" data-v="test">Try it on Testnet instead</button>` : `<button class="btn xl" data-act="net-mode" data-v="test">Try the Safe on Testnet</button>`}</div>`;
}
/** The mainnets where the early-access Safe is live, by name ("Base, Ethereum … and Avalanche"). */
const earlyList = () => { const n = Object.values(NETS).filter((N) => N.real && N.contract && !N.noDeposits).map((N) => N.name); return n.length > 1 ? `${n.slice(0, -1).join(", ")} ${S.lang === "fr" ? "et" : "and"} ${n[n.length - 1]}` : n[0] || "Base"; };
const noSafeHere = () => !netKeys().some(hasSafe);
// The selected network has no Safe (none deployed there, or not in this mode): Protect never opens on it.
function notHereView(title) {
  const where = earlyList(), off = hasSafe(S.net) && NETS[S.net].noDeposits, more = netKeys().some(canSafe);
  if (off) return `${phead(title)}<div class="cv sb-soon">${sbMini()}<h2>Deposits are paused on ${esc(NETS[S.net].name)}</h2>
    <p class="sub">New deposits are paused for now. Your Safe still works: withdrawals, cancels and rules are unaffected.</p></div>
    <div class="pfoot">${more ? `<button class="btn primary xl" data-act="safe-pick" data-p="protect">Choose another coin</button>` : ""}</div>`;
  return `${phead(title)}<div class="cv sb-soon">${sbMini()}<h2>The Safe isn't on ${esc(NETS[S.net]?.name || "this network")} yet</h2>
    <p class="sub">${where ? `Your Safe works on ${where}. Choose a coin there to protect it.` : "The Safe isn't available on this network yet."} Nothing was moved.</p></div>
    <div class="pfoot">${where ? `<button class="btn primary xl" data-act="safe-pick" data-p="protect">Choose a coin</button>` : ""}</div>`;
}
/** Protecting a stablecoin: its issuer can freeze it at any address, a Safe included. A quiet note, never a block. */
function issuerNote(a) {
  const u = String(A(a)?.unit || "").toUpperCase(), who = u === "USDC" ? "Circle" : u === "USDT" ? "Tether" : "";
  return who ? `<p class="mv-note iss-n"><span>${who} can freeze ${u} at any address, your Safe included.</span></p>` : "";
}
function moveView() {
  // (a Safe you already have can be withdrawn from as is; putting more in asks for early access first)
  if (noSafeHere() || (S.panel.p === "protect" && !netKeys().some(safeOn))) return safeSoonView(S.panel.p === "protect" ? "Protect" : "Withdraw");
  if (S.panel.p === "protect" && !canSafe(S.net)) return notHereView("Protect");
  const P = S.panel, e = ENG, a = P.asset, isIn = P.p === "protect", v = S.vault;
  // First Safe ever: open it. Already have one elsewhere: protect straight away, it opens here as part of the deposit.
  if (!v && (!isIn || !anySafe())) return createVaultView(isIn ? "Protect" : "Withdraw");
  const vv = v || { main: openRows()[0].v.main, usdc: null };
  const units = parseAmt(P.amount, a), main = vv.main, tv = a === "native" ? (v ? main : null) : safeSide(a, vv);
  const max = isIn ? sendMaxProtect() : tv?.available || 0;
  if (P.step === "done" || P.step === "sending") {
    const n = P.sent || units, usd = usdOf(n, a), d = delay(main.withdrawDelay);
    if (isIn) return protectView(P, n, a, d);
    const when = new Date(Date.now() + main.withdrawDelay * 1000).toLocaleString(numLoc(), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), to = P.dest ? short(P.dest) : null;
    // Withdrawals don't arrive by themselves: after the wait you release them (the shared-key Safe sends them itself).
    return sealView(P, { keep: true, title: ["Starting your withdrawal", "Withdrawal started"], what: `${mask(amt(n, a))} ${A(a).unit}${usd != null ? `  ·  ${mask(money(usd))}` : ""}`,
      cap: isCo(S.net) ? "Arrives" : "Ready to release", sum: esc(when),
      note: isCo(S.net) ? `It ${to ? `can leave for ${esc(to)}` : "reaches your Wallet"} in ${d}. Until then you can cancel it from your Safe.` : `Until you release it, it stays in your Safe. You can cancel it until then.`,
      rows: [["To", to ? `<span class="mono">${esc(to)}</span>` : "Your Wallet"]] });
  }
  const lim = a === "native" ? main.dailyLimit : safeSide(a, vv)?.dailyLimit, tok = a !== "native", xr = tok ? sendRaw(P, a) : 0n;
  const overLim = !isIn && lim && (tok ? xr > rawOf(safeSide(a, vv), "dailyLimit") : units > lim);
  const overMax = tok ? xr > tokMaxRaw(P) : units > max, valid = units > 0 && (tok ? xr > 0n : true) && !overMax && !overLim;
  if (!isIn && P.step === "to") return wdToView(P);
  if (!isIn && P.step === "review" && valid) return wdReviewView(P, { units, main, a });
  // Rail + keypad: where the money goes, how much, what each side holds after, then slide to confirm.
  const walN = isTokA(a) ? Number(tokWalletRaw(a)) : S.bal?.[a] || 0; // the Wallet's side, in base units (display)
  const bal = isIn ? walN : (tv?.balance || 0), other = isIn ? (tv?.balance || 0) : walN, u = esc(A(a).unit);
  const f = max ? Math.min(1, units / max) : 0, usd = usdOf(units, a);
  const arrive = new Date(Math.max(Date.now() + main.withdrawDelay * 1000, (main.lockedUntil || 0) * 1000));
  const when = arrive.toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const side = (k, name, b, after, ic) => `<div class="rt rt-${k}"><span class="rt-ic">${ic}</span><span class="rt-n">${name}</span><b>${mask(amt(Math.max(0, after), a))}</b><small>${units && valid ? `was ${mask(amt(b, a))}` : u}</small></div>`;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"], pad = !!globalThis.ECRIN_WEB; // phone: our keypad; desktop: type
  return `${phead(isIn ? "Protect" : "Withdraw")}
  <div class="mv2 ${isIn ? "in" : "out"}">
    <div class="rail" style="--f:${f.toFixed(3)}">
      ${side("from", isIn ? "Wallet" : "Safe", bal, bal - (valid ? units : 0), isIn ? I.card : I.lock)}
      <div class="rl"><i class="rl-t"></i><i class="rl-f"></i><i class="rl-d"></i></div>
      ${side("to", isIn ? "Safe" : "Wallet", other, other + (valid ? units : 0), isIn ? I.lock : I.card)}
    </div>
    <div class="mv-src">${fromRow()}</div>
    ${isIn ? "" : `<button class="mv-to" data-act="wd-to"><span>To</span><b>${P.dest ? esc(short(P.dest)) : "Your Wallet"}</b><i>${P.dest ? "Change" : "Another address"}</i></button>`}
    <div class="mv-amt${overMax || overLim ? " over" : ""}">${pad ? `<b>${esc(numShow(amtShown(P, a) || "0"))}</b>` : `<input data-amount inputmode="decimal" placeholder="0" value="${esc(numShow(amtShown(P, a)))}" autocomplete="off" autofocus style="width:${Math.max(1, (amtShown(P, a) || "0").length) + 0.6}ch"/>`}<span>${amtUnit(P, a)}</span></div>
    <div class="mv-sub">${overMax ? `<span class="bad">More than ${isIn ? "your Wallet has" : "can leave right now"}</span>` : overLim ? `<span class="bad">Over your daily limit of ${amt(lim, a)} ${u}</span>` : units && (usd != null || inFiat(P, a)) ? amtOther(P, a, units) : `${mask(amt(max, a))} ${u} available${usdOf(max, a) != null && !A(a).stable && max ? ` · ≈ ${mask(money(usdOf(max, a)))}` : ""}`}</div>
    ${fiatSw(P, a)}${feeNote(a)}${isIn ? issuerNote(a) : ""}${isIn && !v ? `<p class="mv-note first">${I.shield}<span>First time on ${NETS[S.net].name}: your Safe opens here as part of this deposit, with the same rules.</span></p>` : ""}
    ${pad ? "" : `<div class="mv-pcts">${pctBtns(P)}</div>`}
    <p class="mv-note">${isIn ? `${I.lock}<span>Anything leaving waits <b>${delay(main.withdrawDelay)}</b>, and you can cancel it.</span>` : (main.lockedUntil && main.lockedUntil * 1000 > Date.now() ? `${I.lock}<span>Your Safe is frozen until <b>${new Date(main.lockedUntil * 1000).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</b>, so this ${isCo(S.net) ? "arrives" : "is ready to release"} <b>${when}</b><small class="mv-sub">You can cancel any time before</small></span>` : isCo(S.net) ? `${I.clock}<span>Arrives <b>${when}</b>. You can cancel any time before.</span>` : `${I.clock}<span>Ready to release <b>${when}</b>. Until you release it, it stays in your Safe and you can cancel.</span>`)}</p>
    <div class="pfoot mv-foot${pad && P.step !== "sending" ? " kp-foot" : ""}">${pad && P.step !== "sending" ? `<div class="pcts kp-pcts">${pctBtns(P)}</div>${kpHTML()}` : ""}${P.step === "sending" ? hold(isIn ? "Protecting…" : "Starting…", true) : (isIn ? `<div class="slide${valid ? "" : " off"}" data-slide="do-protect"><span class="sl-t">Slide to lock in your Safe</span><i class="sl-k">${I.lock}</i></div>
      <button class="sr-only" data-act="do-protect" ${valid ? "" : "disabled"}>Move to Safe</button>` : `<button class="btn primary xl" data-act="do-withdraw" ${valid ? "" : "disabled"}>Review</button>`)}</div>
  </div>`;
}
/* ------------------------------------------------------------------ one Safe, every network
   Each network keeps its own Safe account (that's how blockchains work), but you only ever open one Safe: "Open my
   Safe" opens it on every network where you have coins for the fee, and any other network opens on its own, with the
   same rules, the first time you protect something there. */
// Test networks have their Safe; on mainnet a Safe contract (Base) only shows to someone who turned on early access
// in Settings, knowing it has not been audited yet.
const MAIN_UNITS = () => (S.mainUnits ||= new Set([...Object.values(NETS).map((N) => String(N.unit).toUpperCase()), "USDC"]));
/** Tokens whose balance changes by itself (stETH, AMPL, Aave's aTokens…). The Safe records the amount at deposit, so
 *  growth would stay stuck in it and a loss would leave the last person short: they are never offered for the Safe. */
const REBASING = new Set(["0xae7ab96520de3a18e5e111b5eaab095312d7fe84" /* stETH */, "0xd46ba6d942050d489dbd938a2c909a5d5039a161" /* AMPL */]);
const REBASING_RE = /^(stETH|AMPL|sOHM|USDM|rUSDY|eUSD|a(Eth|Arb|Pol|Bas|Opt|Ava|Bnb|Gno|Lin|Scr|Zks|Sca|Met|Son)[A-Z0-9].*|aWETH|aUSDC|aUSDT|aDAI)$/;
const tokRebases = (ad, sym) => REBASING.has(String(ad).toLowerCase()) || REBASING_RE.test(String(sym || ""));
/** A token that can go in this network's Safe: an Ethereum-style Safe that holds tokens, and not a rebasing token. */
const tokSafeOk = (k, ad) => { const N = NETS[k]; return N?.fam === "evm" && !!N.tokens && canSafe(k) && !tokRebases(ad, tokMeta(k, ad).sym); };
const safeOn = (k) => { const N = NETS[k]; return (!!N?.contract || !!N?.cosafe) && (!N.real || STORE || !!S.earlySafe); };
/** You already have a Safe there (as last read): it shows and can be withdrawn from, whether early access is on or not. */
const safeOpen = (k) => (k === S.net && !!S.vault?.main) || (S.all || []).some((r) => r.k === k && !!(r.v || r.sv)?.main);
const hasSafe = (k) => safeOn(k) || (!!NETS[k]?.contract && safeOpen(k));
/** A Safe there takes new money. One that stopped taking deposits is still read, withdrawn from and managed (hasSafe). */
const canSafe = (k) => safeOn(k) && !NETS[k].noDeposits;
/** Bitcoin and XRP: a co-signed Safe, opened on its own (it needs its recovery key first), never in a batch. */
const isCo = (k) => !!NETS[k]?.cosafe;
// Every network with an open Safe. The network you're on uses its fresh copy (S.vault), so callers never read a
// stale or empty one right after a change there.
const openRows = () => (S.all || []).filter((r) => r.ok).map((r) => (r.k === S.net && S.vault !== undefined ? { ...r, v: S.vault } : r)).filter((r) => r.v?.main);
const anySafe = () => !!S.vault || openRows().length > 0;
/** The rules your Safe already uses (from any network), so a new network gets the same. */
// ---- Withdraw: where it goes, then a last look before the countdown starts.
const mineAddr = (k) => { const m = String(ENG?.address || ""); return !!m && (String(k) === m || String(k).toLowerCase() === m.toLowerCase()); };
function wdToView(P) {
  const N = NETS[S.net], book = Object.entries(S.book?.[N.fam] || {}).map(([addr, name]) => ({ addr, name })).slice(0, 6);
  return `<header class="phead"><button class="ib" data-act="wd-back" aria-label="Back">${I.back}</button><b>Withdraw to</b><span></span></header>
  <div class="wd-to">
    <button class="wd-opt ${P.dest ? "" : "on"}" data-act="wd-mine"><span class="wd-ic">${I.card}</span><span><b>Your Wallet</b><small>${esc(short(String(ENG.address)))} · the usual choice</small></span></button>
    <label class="fld to"><span>Or another ${N.name} address</span><div class="in-btn"><input data-wdto placeholder="${addrHint(N)}" value="${esc(P.to || "")}" spellcheck="false" autocomplete="off"/><button type="button" class="ib sm" data-act="paste" aria-label="Paste">${I.paste}</button></div></label>
    ${book.length ? `<div class="wd-book">${book.map((c) => `<button class="chip" data-act="wd-pick" data-a="${esc(c.addr)}">${esc(c.name)}</button>`).join("")}</div>` : ""}
    <p class="mv-note">${I.clock}<span>It still waits <b>${delay(S.vault?.main?.withdrawDelay || 0)}</b> in your Safe, and you can cancel it the whole time.</span></p>
  </div>
  <div class="pfoot"><button class="btn primary xl" data-act="wd-to-ok">Use this address</button></div>`;
}
/** The withdrawal request's fee: an estimate in the network's coin (and dollars), or plainly "unavailable". */
function wdFeeTxt(N) {
  if (N.fam === "sol") return "under 0.001 SOL";
  const k = S.net, c = (S.wdFee ||= {})[k];
  if (!ENG?.opFee) return "Fee estimate unavailable";
  if (!c || (Date.now() - c.at > 30_000 && !c.busy)) {
    S.wdFee[k] = { ...(c || {}), busy: true, at: c?.at || 0 };
    ENG.opFee().then((v) => { S.wdFee[k] = { v, at: Date.now() }; }, () => { S.wdFee[k] = { err: true, at: Date.now() }; })
      .then(() => { if (S.panel?.p === "withdraw" && S.panel.step === "review") renderPanel(); });
  }
  if (c?.err) return "Fee estimate unavailable";
  if (c?.v == null) return `<span class="sk">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`;
  const px = S.prices[N.cg]?.usd;
  return `${feeNum(c.v)} ${esc(N.unit)}${px ? ` <small>${money(c.v * px)}</small>` : ""}`;
}
function wdReviewView(P, { units, main, a }) {
  const N = NETS[S.net], u = A(a).unit, usd = usdOf(units, a), dest = P.dest || String(ENG.address);
  const arrive = new Date(Math.max(Date.now() + main.withdrawDelay * 1000, (main.lockedUntil || 0) * 1000));
  const when = arrive.toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const trusted = (main.trusted || []).some((t) => String(t).toLowerCase() === dest.toLowerCase());
  const row = (k, v) => `<div class="rv-r"><span>${k}</span><b>${v}</b></div>`;
  return `<header class="phead"><button class="ib" data-act="wd-back" aria-label="Back">${I.back}</button><b>Review withdrawal</b><span></span></header>
  <div class="rv">
    <div class="rv-amt"><b>${amt(units, a)} ${u}</b>${usd != null ? `<small>${money(usd)}</small>` : ""}</div>
    <div class="rv-card">
      ${row("From", `Your Safe · ${N.name}`)}
      ${row("To", P.dest ? `<span class="rv-addr">${esc(dest)}</span>` : `Your Wallet <small>${esc(short(dest))}</small>`)}
      ${row(isCo(S.net) ? "Can leave" : "Ready to release", `${esc(when)} <small>in ${delay(Math.max(0, Math.round((arrive - Date.now()) / 1000)))}</small>`)}
      ${row("Network fee", frNum(wdFeeTxt(N)))}
    </div>
    ${P.dest && !trusted ? `<div class="note warn">${I.shield}<span>Check this address carefully: once it leaves your Safe it can't come back. Until then, you can cancel.</span></div>`
      : `<p class="mv-note">${I.clock}<span>The countdown starts when you confirm. You can cancel it any time before it ends.</span></p>`}
  </div>
  <div class="pfoot mv-foot"><div class="slide" data-slide="do-withdraw"><span class="sl-t">Slide to start the countdown</span><i class="sl-k">${I.out}</i></div>
    <button class="sr-only" data-act="do-withdraw">Start the countdown</button></div>`;
}
function safeKind() { const r = S.vault ? { v: S.vault } : openRows()[0]; return r?.v ? (r.v.main.withdrawDelay >= 72 * 3600 ? "strong" : "gentle") : null; }
const feeFloor = (k) => (NETS[k].fam === "sol" ? 3_000_000 : 1);
async function openSafeEverywhere(kind) {
  const { dev } = await local.get("dev"), rows = S.all || [], done = [], skipped = [];
  if (!canSafe(S.net) || isCo(S.net)) { const k = netKeys().find((x) => canSafe(x) && !isCo(x)); if (!k) throw new Error("The Safe isn't available on this network yet."); await useNet(k); }
  // this network first: if it fails, say why and stop
  if (!S.vault) { await (await eng()).createVault(kind); done.push(S.net); }
  for (const k of netKeys().filter((k) => k !== S.net && canSafe(k) && !isCo(k))) {
    const r = rows.find((x) => x.k === k); if (!r?.ok || r.v) continue;
    if (!((r.b?.native || 0) > feeFloor(k))) { skipped.push(k); continue; }
    try { await engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }).createVault(kind); done.push(k); } catch (e) { console.warn("open", k, e); skipped.push(k); }
  }
  return { done, skipped };
}
function sendMaxProtect() { const a = S.panel.asset, open = !S.vault ? (NETS[S.net].fam === "sol" ? 6_000_000 : 0) : 0; return a === "native" ? Math.max(0, (S.bal?.native || 0) - (S.panel.reserve || 0) - (NETS[S.net].fam === "sol" ? 3_000_000 : 0) - open) : isTokA(a) ? Number(tokWalletRaw(a)) : S.bal?.usdc || 0; }

/** Opening a Safe: the card you're about to get. Its number is the wait you choose, and you can pick its look here. */
function openCard(kind, busy) {
  const P = S.panel, h = kind === "gentle" ? 24 : 72;
  if (!P.cvSeen) { P.cvSeen = Date.now() + 380; queueMicrotask(() => { if (S.panel === P) playCard($("#panel"), S.card, 340); }); }
  return vtCard(`<b class="vt-sum${Date.now() - (P.kindT || 0) < 300 ? " tick" : ""}">${h} h</b><span class="vt-status"><span>${busy ? "Opening your Safe" : "to change your mind"}</span></span>`, { cls: busy ? " busy" : !isLive(S.card) && Date.now() - P.cvSeen < 1700 ? " pass" : "", since: Date.now() - P.cvSeen });
}
const waitPick = (act, cur, off) => `<section class="cd-set"><h2>Withdrawal delay</h2><div class="wt-pick" role="radiogroup" aria-label="Withdrawal delay">${[["strong", "72 hours", "Recommended"], ["gentle", "24 hours", "Lighter protection"]].map(([k, n, d]) => `<button class="wt-o" role="radio" aria-checked="${cur === k}" data-act="${act}" data-k="${k}" ${off ? "disabled" : ""}><span><b>${n}</b><small>${d}</small></span><i>${I.check}</i></button>`).join("")}</div></section>`;
function lookPick(off) {
  const ids = ["navy", "torn", "crown", "hands", "starry"]; if (!ids.includes(S.card)) ids[4] = S.card;
  return `<section class="cd-set"><div class="cd-h"><h2>Your card</h2><button data-act="panel" data-p="card" ${off ? "disabled" : ""}>See all</button></div><div class="cd-row" role="radiogroup" aria-label="Your card">${ids.map((id) => `<button class="cd-o" role="radio" aria-checked="${id === S.card}" aria-label="${CARDS[id].name}" data-act="card" data-v="${id}" ${off ? "disabled" : ""}><span class="crd">${cardFace(id, `o-${id}`, { tile: true })}</span></button>`).join("")}</div></section>`;
}
function createVaultView(title) {
  const P = S.panel, other = (S.all || []).find((r) => r.v && r.k !== S.net), busy = P.step === "sending", poor = S.bal && !S.bal.native;
  if (other && !P.kind) P.kind = other.v.main.withdrawDelay >= 72 * 3600 ? "strong" : "gentle";
  const same = other ? `<p class="note">${I.lock}<span>Same rules as your Safe on ${NETS[other.k].name}: <b>${delay(other.v.main.withdrawDelay)}</b> delay. One tap opens it here too.</span></p>` : "", kind = P.kind || "strong";
  return `${phead("Open your Safe")}
    <div class="cd-view op-view"><div class="cd-top">${openCard(kind, busy)}</div>
      ${waitPick("kind", kind, busy)}${lookPick(busy)}
      ${poor ? `<p class="note">${I.recv}<span>Your Wallet has no ${NETS[S.net].unit} yet. Opening your Safe costs a tiny network fee. ${faucetBtn(NETS[S.net])}</span></p>` : ""}${same}</div>
    <div class="pfoot">${busy ? hold("Opening…", true) : `<button class="btn primary xl" data-act="create-vault" ${poor ? "disabled" : ""}>Open my Safe</button>`}</div>`;
}

/** One Safe for everything (Astra's Safe screen, Dec 2026): the diamond and its total, two actions, each withdrawal in
 *  its own card, the assets, the rules in force, the Safes you look after, and what happened. Everything shown is read
 *  from the networks or this device's own record; what can't be known (a backup, an old request's time) isn't claimed. */
const VT_PATH = {
  back: "M15 5l-7 7 7 7", eye: "M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0", closed: "M4 4l16 16M3 12q2-4 5-5M11 5q7 0 11 7l-3 4M3 12q5 8 12 6",
  lock: "M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v2", shield: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM9 12l2 2 4-5", down: "M12 3v17m-7-7 7 7 7-7", plus: "M5 12h14M12 5v14", go: "M10 6l6 6-6 6",
  key: "M10 14a6 6 0 1 1 4 1l-2 2h-3v3H4v-4l5-5M16 8h.2", undo: "M4 10h10a5 5 0 0 1 0 10H9M9 5l-5 5 5 5", up: "M6 18 18 6M7 6h11v11", heir: "M12 2l9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2", limit: "M3 18h18M5 14v-3m7 3V7m7 7V3", check: "M4 12l5 5L20 6", diamond: "M12 1 21 12 12 23 3 12zM12 8l3 4-3 4-3-4z",
  contacts: "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-2q0-4 6-4t6 4v2M16 5q6 3 0 6M17 14q5 0 5 5",
};
const vtI = (k, w = 20) => `<svg class="vt-i" width="${w}" height="${w}" viewBox="0 0 24 24" aria-hidden="true"><path d="${VT_PATH[k]}"/></svg>`;
const vtHead = (total) => `<header class="vt-hd"><i class="vt-hbg"></i>${atTab() ? `<i class="vt-nob"></i>` : `<button data-act="close" aria-label="Back">${vtI("back", 23)}</button>`}<h1>Safe</h1><div class="vt-cmp" aria-hidden="true">${total ? `<span data-notr>${total}</span>` : ""}</div><button data-act="hide" aria-label="${S.hide ? "Show balances" : "Hide balances"}">${vtI(S.hide ? "closed" : "eye")}</button></header>`;
/** The Safe's card (card.js draws its face). A light passes over it once when the page opens; --vt = how long ago that started, so a redraw picks up where it was. */
const vtCard = (inner, { tone = "", cls = "", since = 9999, tag = "div", act = "", ring = "" } = {}) => `<${tag} class="vt-stage crd crd-live${cardLight(S.card) ? " lt" : ""}${CARDS[S.card].img ? " im" : ""}${cls}" ${act} style="${cardVars(S.card)};--vt:${-since}ms">${cardFace(S.card, "s", { tone })}${ring}<i class="crd-sheen" aria-hidden="true"></i><span class="vt-in"><span class="vt-id" aria-hidden="true">${DIA}<span>Safe</span></span><span class="vt-bt">${inner}</span></span></${tag}>`;
/** The two facts at the foot of the card: how long withdrawals wait, and the daily limit or whatever is happening now. */
const vtFact = (label, value, cls = "") => `<span><small>${label}</small><b class="${cls}">${value}</b></span>`;
function vtFacts(safes, now2 = "") {
  const one = (l, none) => (l.length > 1 ? "Varies" : l.length ? l[0] : none), known = safes.filter((r) => r.v.main.withdrawDelay != null); if (!known.length) return now2 ? `<span class="vt-fs">${now2}</span>` : "";
  const d = [...new Set(known.map((r) => vtDelay(r.v.main.withdrawDelay)))], l = [...new Set(known.map((r) => (r.v.main.dailyLimit ? `<span data-notr>${mask(amt(r.v.main.dailyLimit, "native"))} ${esc(NETS[r.k].unit)}</span>` : "None")))];
  return `<span class="vt-fs">${vtFact("Delay", one(d))}${now2 || vtFact(S.lang === "fr" ? "<span data-notr>Limite / jour</span>" : "Daily limit", one(l))}</span>`;
}
const vtBtn = (label, act, { ic = "", pri = false, off = false } = {}) => `<button class="vt-b${pri ? " pri" : ""}" ${act}${off ? ` disabled aria-disabled="true"` : ""}>${ic ? vtI(ic, 17) : ""}<span>${label}</span></button>`;
const vtActs = (h) => `<div class="vt-acts">${h}</div>`;
/** A card that needs attention: title, what's going on, how long is left, and what can be done about it. */
const vtNote = (title, body, btn = "", info = "", tone = "wait") => `<article class="vt-card vt-note ${tone}"><div class="vt-ln"><b>${title}</b>${info ? `<span class="vt-t ${tone}">${info}</span>` : ""}</div><p>${body}</p>${btn ? vtActs(btn) : ""}</article>`;
const vtLeft = (at, t) => at <= t ? "Ready" : `<span data-until="${at}" data-fmt="until">${untilTxt(at - t)}</span>`;
const vtSec = (title, side, body, cls = "") => `<section class="vt-sec ${cls}"><div class="vt-ln vt-sh"><h2>${title}</h2>${side}</div>${body}</section>`;
const vtRow = (icon, title, sub, act) => `<button class="vt-row" ${act}><span class="vt-bdg">${vtI(icon, 19)}</span><span class="vt-st"><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span><span class="vt-ch">${vtI("go", 16)}</span></button>`;
/** "24 h", "72 h", "7 days": a delay as people say it. */
const vtDelay = (s) => delay(s);
const vtAt = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString(numLoc(), { month: "short", day: "numeric" })} · ${d.toLocaleTimeString(numLoc(), { hour: "numeric", minute: "2-digit" })}`; };
/** When a waiting withdrawal was asked for: only from this device's own record of it, and only when that record fits the
 *  time it unlocks (so another withdrawal of the same amount is never mistaken for it). null = not known, so not shown. */
function vtAsked(x) {
  const dl = x.r.v.main.withdrawDelay; if (!dl) return null;
  const hit = (S.activity || []).filter((e) => e.t === "withdraw" && e.k === x.r.k && (e.a || "native") === x.a && Number(e.n) === Number(x.amount) && Math.abs(e.at / 1000 + dl - x.readyAt) < 900);
  return hit.length === 1 ? hit[0].at : null;
}
/** The header follows the scroll: the card fades back while its total settles in the title bar. */
function vtSync(pane, y = pane.scrollTop) {
  const root = pane.querySelector(":scope > .vt"); if (!root || wide()) return;
  const st = root.querySelector(".vt-stage"), c = (v) => Math.min(1, Math.max(0, v)), fold = st ? c((y - 84) / 70) : c(y / 24);
  if (st) { const q = c((y - 20) / Math.max(120, (S.vtH ||= st.offsetHeight || 212) - 30)); st.style.opacity = 1 - q * 0.9; st.style.transform = q && !pressReduced.matches ? `translate3d(0, ${(26 * q).toFixed(1)}px, 0) scale(${(1 - 0.06 * q).toFixed(3)})` : ""; }
  const cmp = root.querySelector(".vt-cmp"), h1 = root.querySelector(".vt-hd h1"), has = !!cmp?.firstChild;
  root.querySelector(".vt-hbg").style.opacity = fold;
  if (has) { cmp.style.opacity = fold; cmp.style.transform = `translate(-50%, ${(9 - 9 * fold).toFixed(1)}px)`; h1.style.opacity = 1 - fold; h1.style.transform = `translateY(${(-8 * fold).toFixed(1)}px)`; }
}
addEventListener("resize", () => { S.vtH = 0; });
function vaultView() {
  if (noSafeHere()) return safeSoonView("Safe");
  const rows = S.all;
  // Nothing at all yet (first open on this device): the Safe's shape, shimmering. Otherwise it shows at once: last
  // visit's copy and the networks that already answered, marked as updating until every network has.
  // Every network answered and none could be read, or they're all slow: say so, never a $0 or a page that shimmers forever
  const allDone = rows && !(S.allWait || new Set()).size, allSlow = !rows?.some((r) => r.ok) && S.allSlow?.size && [...(S.allWait || [])].every((k) => S.allSlow.has(k));
  if (!rows?.some((r) => r.ok) && (allDone || allSlow)) return `<div class="vt">${vtHead("")}${vtNote("Safe balance unavailable", "Ecrin couldn't reach the networks just now. Nothing in your Safe has changed.", vtBtn("Retry", `data-act="bal-retry"`, { pri: true }))}</div>`;
  if (!rows || !rows.some((r) => r.ok)) return `<div class="vt load">${vtHead("")}${vtCard(`<b class="vt-sum sk">&nbsp;</b><span class="vt-status">&nbsp;</span>`)}
    <div class="sk-list">${[0, 1, 2].map(() => `<div class="sk-row"><span class="sk-c"></span><span class="sk-t"><i></i><i></i></span><span class="sk-v"><i></i></span></div>`).join("")}</div></div>`;
  const mine = [ACCT?.sol?.publicKey?.toBase58?.(), ACCT?.evm?.address?.toLowerCase?.()].filter(Boolean);
  const isMine = (d) => mine.includes(String(d)) || mine.includes(String(d).toLowerCase());
  const t = now() + (S.clockOff || 0), px = (k) => S.prices[NETS[k].cg]?.usd;
  // a network's Safe from last visit (or one that couldn't be read just now) is shown, but marked stale: no buttons on it
  const live = rows.filter((r) => r.ok).map((r) => (r.k === S.net && S.vault !== undefined ? { ...r, v: S.vault, stale: false } : r.v ? r : r.sv?.main ? { ...r, v: r.sv, stale: true } : r));
  const stale = live.some((r) => r.v && r.stale), slowNames = [...(S.allSlow || [])].filter((k) => S.allWait?.has(k)).map((k) => NETS[k]?.name).filter(Boolean);
  const safes = live.filter((r) => r.v), w = worth();
  const usdOf = (r) => ((r.v.main.balance / BASE) * (px(r.k) || 0)) + ((r.v.usdc?.balance || 0) / USDC_BASE);
  // Every coin in the Safe counts: each network's own coin and USDC, plus any other token (ARB, LINK…) at its price.
  const tokSav = w.items.filter((i) => i.tok && i.sav > 0 && i.usd != null && i.chq + i.sav > 0).reduce((x, i) => x + (i.usd * i.sav) / (i.chq + i.sav), 0);
  const total = safes.reduce((x, r) => x + usdOf(r), 0) + tokSav;
  const pend = safes.flatMap((r) => pendIn(r.v, r)).filter((x) => x.readyAt != null).sort((x, y) => x.readyAt - y.readyAt);
  const netOf = (k) => esc(NETS[k]?.name || "");
  const uniq = (l) => [...new Set(l)];

  // ---- what just happened (this device's record of a confirmed transaction), kept in view for ten minutes
  const recent = (S.activity || []).filter((e) => e.at && Date.now() - e.at < 600_000);
  const done = recent.filter((e) => (e.t === "cancel" || e.t === "release") && e.w && !pend.some((x) => x.r.k === e.k && x.a === (e.a || "native") && x.id === e.w.id)).slice(0, 3);
  const prot = recent.find((e) => e.t === "protect" && e.n && Date.now() - e.at < 120_000);
  // …and gone on time while the screen stays open: one redraw when the first of them is due to leave
  const ends = [prot && prot.at + 120_000, ...done.map((e) => e.at + 600_000)].filter(Boolean);
  clearTimeout(S.vtGone); if (ends.length) S.vtGone = setTimeout(() => { if (S.panel?.p === "vault") renderPanel(); }, Math.max(200, Math.min(...ends) - Date.now() + 200));

  // ---- assets, by coin
  const by = {}; for (const i of w.items.filter((i) => i.sav > 0)) { const g = (by[i.unit] ||= { ...i, sav: 0, val: 0, nets: [] }); g.noPx = g.noPx !== false && i.usd == null; g.sav += i.sav; g.val += i.usd != null && i.chq + i.sav ? (i.usd * i.sav) / (i.chq + i.sav) : 0; if (!g.nets.includes(i.net)) g.nets.push(i.net); }
  const coins = Object.values(by).sort((x, y) => y.val - x.val), cv = coins.reduce((a, c) => a + c.val, 0) || 1;
  const ageMin = S.snapAt ? Math.round((Date.now() - S.snapAt) / 60000) : 0;
  const assets = coins.map((c) => {
    const fd = c.noPx ? 4 : Math.min(4, c.dec || 4), n = `${mask((Math.floor(c.sav * 10 ** fd + 1e-6) / 10 ** fd).toLocaleString(numLoc(), { maximumFractionDigits: fd }))} ${esc(c.unit)}`, old = c.nets.some((x) => slowNames.includes(x)) && ageMin >= 10;
    const sub = old ? `Updated ${ageMin} min ago` : c.nets.length > 1 ? `<span data-notr>${n}</span> · <span>${c.nets.length} networks</span>` : `<span data-notr>${n}</span>`;
    const sh = (c.val / cv) * 100, pc = `${sh < 1 ? "<1" : coins.length > 1 && sh > 99 ? ">99" : Math.round(sh)}${S.lang === "fr" ? "\u00a0" : ""}%`;
    return `<button class="vt-row" data-act="tok" data-u="${c.unit}">${coin(c.tok ? c.coin : c.unit === "USDC" ? "usdc" : c.unit === "ETH" ? "eth" : c.k)}<span class="vt-st"><b>${c.name}</b><small>${sub}</small></span><span class="vt-st r"><b>${c.noPx ? "—" : mask(money(c.val))}</b>${coins.length > 1 && !c.noPx ? `<small>${mask(pc)}</small>` : ""}</span></button>`; }).join("");

  // ---- state
  const frozen = safes.filter((r) => r.v.main.lockedUntil && r.v.main.lockedUntil > t), allFrozen = safes.length && frozen.length === safes.length;
  const noSafe = !safes.length, empty = !noSafe && !pend.length && total < 0.005 && !coins.length, intro = (noSafe || empty) && !done.length;
  const delays = uniq(safes.map((r) => r.v.main.withdrawDelay).filter((d) => d != null));
  const coming = pend.filter((x) => x.readyAt > t), ready = pend.filter((x) => x.readyAt <= t && !isCo(x.r.k)), amtOf = (x) => `<span data-notr>${mask(amtOn(x.amount, x.a, x.r.k))} ${esc(unitOfA(x.a, x.r.k))}</span>`;
  // the card's second fact: a freeze first, then money ready to release, then money on its way, otherwise the daily limit
  const until0 = frozen.length ? Math.max(...frozen.map((r) => r.v.main.lockedUntil)) : 0;
  const status = vtFacts(safes, frozen.length ? (allFrozen ? vtFact("Frozen until", `<span data-notr>${new Date(until0 * 1000).toLocaleDateString(numLoc(), { month: "short", day: "numeric" })}</span>`, "st") : vtFact("Frozen", frozen.length > 1 ? `${frozen.length} networks` : netOf(frozen[0].k), "st"))
    : ready.length ? vtFact("Ready to release", ready.length > 1 ? `${ready.length} withdrawals` : amtOf(ready[0]), "st")
    : coming.length > 1 ? vtFact("Waiting", `${coming.length} withdrawals`, "st")
    : coming.length ? vtFact(isCo(coming[0].r.k) ? "Leaves in" : "Ready in", `<span data-until="${coming[0].readyAt}" data-fmt="until">${untilTxt(coming[0].readyAt - t)}</span>`, "st") : "");
  const tone = frozen.length ? "ice" : ready.length ? "go" : coming.length ? "wait" : "";
  const totTxt = money(total), len = String(totTxt).length, totCls = S.hide ? " hid" : len > 15 ? " xxs" : len > 12 ? " xs" : len > 9 ? " sm" : "";
  // the light passes over the card once: when the page opens, when a withdrawal becomes releasable, after a confirmed move
  if (S.sxOpen !== S.panel) { S.sxOpen = S.panel; S.panel.vtT0 = Date.now() + 380; setTimeout(() => haptic("light"), 120); const P = S.panel; queueMicrotask(() => { if (S.panel === P) playCard($("#panel"), S.card, 340); }); }
  const t0 = Math.max(S.panel.vtT0 || 0, S.eligAt || 0), since = Date.now() - t0;
  const stage = (inner) => vtCard(`${inner}<span class="crd-pen" role="img" aria-label="Change the design">${I.pen}</span>`, { tone, since, ring: frozen.length ? "" : ringSVG(pend.map((x) => ({ ...x, wd: x.r?.v?.main?.withdrawDelay })), t), cls: `${since < 1700 && !isLive(S.card) ? " pass" : ""}${tone ? ` ${tone}` : ""}${since < 1700 ? " crd-in" : ""}${len > 9 && !S.hide ? " long" : ""}`, tag: "button", act: `data-act="panel" data-p="card"` });

  // ---- what needs you first
  const fzDate = (s2) => new Date(s2 * 1000).toLocaleString(numLoc(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const same = frozen.length && frozen.every((r) => Math.abs(r.v.main.lockedUntil - frozen[0].v.main.lockedUntil) < 60);
  const fzNote = frozen.length ? vtNote("Funds can't leave", `${same ? `Frozen until <span data-notr>${fzDate(frozen[0].v.main.lockedUntil)}</span>.` : frozen.map((r) => `<span>${netOf(r.k)}</span> · <span data-notr>${fzDate(r.v.main.lockedUntil)}</span>`).join("<br>")}${same ? " " : "<br>"}<span>Check the freeze in Rules.</span>`, vtBtn("View rules", `data-act="panel" data-p="rules"`)) : "";
  const urgent = `${fzNote}${ownerCards()}${rescueCards()}${upgradeCard("running")}`;
  const acts = vtActs(vtBtn("Protect", `data-act="safe-pick" data-n="${S.net}" data-p="protect"`, { pri: !ready.length }) + vtBtn("Withdraw", `data-act="safe-pick" data-p="withdraw"`, { off: stale }));

  // ---- withdrawals: one card each. Cancel is always there; Release only once it's ready.
  const only1 = pend.length + done.length === 1, open = (key) => S.vtOpen?.[key] ?? false;
  const line = (l, v) => `<div class="vt-ln"><span>${l}</span><b data-notr>${v}</b></div>`;
  const record = ({ key, title, sub, tone = "", lines, side = "", btns = "" }) => `<article class="vt-rec${open(key) ? " open" : ""}"><div class="vt-ln"><button class="vt-sm" data-act="vt-rec" data-k="${esc(key)}" aria-expanded="${open(key)}"><b>${title}<i class="vt-ch">${vtI("go", 13)}</i></b><small class="${tone}">${sub}</small></button>${side}</div><div class="vt-det" ${open(key) ? "" : "inert"}><div>${lines}</div></div>${btns}</article>`;
  const recs = pend.map((x) => {
    const left = x.readyAt - t, ready = left <= 0, co = isCo(x.r.k), asked = vtAsked(x), off = !!x.r.stale;
    const own = x.dest === undefined ? x.own : isMine(x.dest), nm = !own && x.dest ? nameFor(x.r.k, String(x.dest)) : null;
    const to = own ? "<span>to your Wallet</span>" : `<span data-notr>${S.lang === "fr" ? "vers" : "to"} ${esc(nm || (x.dest === undefined ? x.ds || "" : short(String(x.dest))))}</span>`;
    const at = `data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}"`;
    const cancel = vtBtn("Cancel", `data-act="cancel-w" ${at}`, { off }), rel = ready && !co;
    return record({ key: pendKey(x), title: `<span data-notr>${mask(amtOn(x.amount, x.a, x.r.k))} ${esc(unitOfA(x.a, x.r.k))}</span> ${to}`, tone: only1 && !co ? "" : ready ? "go" : "wait",
      sub: only1 && !co ? "Still in your Safe until you release it" : `${ready ? `<span>${co ? "Ready to leave" : "Ready to release"}</span>` : `<span>${co ? "Leaves in" : "Ready in"}</span> <span data-until="${x.readyAt}" data-fmt="until">${untilTxt(left)}</span>`} · <span>${netOf(x.r.k)}</span>`,
      lines: `${asked ? line("Requested", vtAt(asked)) : ""}${line(co ? "Leaves" : "Eligible for release", vtAt(x.readyAt * 1000))}${line("Network", netOf(x.r.k))}`,
      side: rel ? "" : cancel, btns: rel ? vtActs(cancel + vtBtn("Release", `data-act="execute" ${at} data-d="${esc(String(x.dest))}"`, { pri: true, off })) : "" });
  }).join("");
  const recsDone = done.map((e) => {
    const c = e.t === "cancel", a = e.a || "native", own = isMine(e.w.dest);
    return record({ key: `done:${e.k}:${a}:${e.w.id}`, title: `<span data-notr>${mask(amtE({ ...e, n: e.n ?? e.w.n }))} ${esc(e.sym || unitOfA(a, e.k))}</span> <span>${c ? "kept in your Safe" : "released"}</span>`, tone: "ok",
      sub: `<span>${c ? "Cancelled" : own ? "Now in your Wallet" : "Released"}</span> · <span>${netOf(e.k)}</span>`,
      lines: `${!c && !own ? line("To", esc(short(String(e.w.dest || "")))) : ""}${e.w.at ? line(c ? "Original ready time" : "Eligible for release", vtAt(e.w.at * 1000)) : ""}${line(c ? "Cancelled" : "Released", vtAt(e.at))}` });
  }).join("");
  const stays = !only1 && pend.some((x) => !isCo(x.r.k)) ? `<p class="vt-hint">Funds stay in your Safe until you release them.</p>` : "";
  const protNote = prot ? vtNote("Funds protected", `<span data-notr>${mask(amtE(prot))} ${esc(prot.sym || (prot.a === "usdc" ? "USDC" : NETS[prot.k]?.unit || ""))}</span> <span>added to your Safe on ${netOf(prot.k)}.</span>`, "", vtI("check", 18), "ok") : "";

  // ---- the rules in force. One value when every network has the same; otherwise "Varies", with each network inside.
  const rule = (id, title, vals, info) => { const u = uniq(vals.map((v) => v[1])), on = !!S.vtTip?.[id];
    return `<div class="vt-rule"><button class="vt-row" data-act="vt-tip" data-k="${id}" aria-expanded="${on}"><span class="vt-st"><b>${title}</b></span><span class="vt-v">${u.length > 1 ? "Varies" : u[0]}</span><span class="vt-ch">${vtI("go", 15)}</span></button><div class="vt-tip"${on ? "" : " hidden"}><p>${info}</p>${u.length > 1 ? vals.map(([k, v]) => `<div class="vt-ln"><span>${netOf(k)}</span><b>${v}</b></div>`).join("") : ""}<button class="vt-lk" data-act="panel" data-p="rules">Change in Rules</button></div></div>`; };
  const v2s = safes.filter((r) => r.v.v2 && r.v.roles), known = safes.filter((r) => r.v.main.withdrawDelay != null), each = (l, f) => l.map((r) => [r.k, f(r)]);
  const rules = known.length ? `<div class="vt-rules">${rule("delay", "Withdrawal delay", each(known, (r) => vtDelay(r.v.main.withdrawDelay)), "Every withdrawal waits this long before you can release it. You can cancel until then.")}${rule("limit", "Daily limit", each(known, (r) => (r.v.main.dailyLimit ? `${mask(amt(r.v.main.dailyLimit, "native"))} ${esc(NETS[r.k].unit)}` : "No limit")), "The most that can leave your Safe in one day.")}${rule("trust", "Trusted addresses", each(known, (r) => String(r.v.main.trusted?.length ?? r.v.main.tn ?? 0)), "Addresses you approved in your Safe rules.")}${v2s.length ? rule("rescue", "Rescue key", each(v2s, (r) => (r.v.roles.rescueKey ? "On" : "Not set")), "12 words on paper that can move your Safe to a new wallet. Never share them.") + rule("watch", "Watcher", each(v2s, (r) => (r.v.roles.watcher ? "On" : "Not set")), "Your watcher can stop withdrawals. They can never move your funds.") : ""}</div>` : "";
  const rescue = rescueNets().length ? vtRow("key", "Rescue a Safe", "Move a Safe here with your rescue key", `data-act="panel" data-p="rescue"`) : "";
  const protection = rules ? vtSec("Protection", `<button class="vt-lk" data-act="panel" data-p="rules">Rules</button>`, rules + rescue) : rescue ? `<section class="vt-sec">${rescue}</section>` : "";

  // ---- history
  const K = { vault: ["Safe opened", "lock"], protect: ["Protected", "shield"], auto: ["Protected automatically", "shield"], withdraw: ["Withdrawal started", "clock"], cancel: ["Withdrawal cancelled", "undo"], release: ["Released to Wallet", "up"], freeze: ["Safe frozen", "lock"] };
  const ev = (S.activity || []).filter((e) => K[e.t]), more = !!S.panel.vtMore;
  const hist = ev.slice(0, more ? 40 : 3).map((e) => { const n = e.n ?? e.w?.n, unit = esc(e.sym || unitOfA(e.a || "native", e.k)); return `<div class="vt-row"><span class="vt-bdg">${vtI(K[e.t][1], 17)}</span><span class="vt-st"><b>${e.t === "release" && e.w?.dest && !isMine(e.w.dest) ? "Released" : K[e.t][0]}</b><small>${n ? `<span data-notr>${e.t === "protect" || e.t === "auto" ? "+" : ""}${mask(amtE({ ...e, n }))} ${unit}</span> · ` : ""}<span>${netOf(e.k)}</span></small></span><small data-notr>${e.at ? dayLabel(e.at) : ""}</small></div>`; }).join("");
  // Cancelled withdrawals add up here, but never to more than the Safe holds now (cancelling the same money twice isn't twice the money).
  const cut = ev.filter((e) => e.t === "cancel"), saved = cut.reduce((x, e) => x + usdOfEntry(e), 0);
  const kept = cut.length ? `<div class="vt-kept">${vtI("shield", 18)}<span>Kept after cancellations</span><b>${saved >= 1 && saved <= total && cut.every((e) => e.n) ? mask(money(saved)) : cut.length === 1 ? "1 withdrawal" : `${cut.length} withdrawals`}</b></div>` : "";

  const people = peopleCards(), foot = `<p class="vt-foot">On-chain · Code not audited</p>`;
  if (intro) {
    const card = `${stage(`<b class="vt-sum">${noSafe ? "Not open yet" : "Ready"}</b>${noSafe ? `<span class="vt-status"><span>It takes a minute</span></span>` : status}`)}`, hero = `<div class="vt-hero"><h2>Give yourself time to reconsider.</h2><p>${noSafe ? "Choose a withdrawal delay. Cancel any time before release." : delays.length === 1 ? `Your Safe is open. Move funds here to protect them with a ${vtDelay(delays[0])} delay.` : "Your Safe is open. Move funds here to protect them."}</p>
    ${vtActs(noSafe ? vtBtn("Open my Safe", `data-act="safe-go" data-n="${S.net}" data-p="protect"`, { ic: "shield", pri: true }) : vtBtn("Protect funds", `data-act="safe-pick" data-p="protect"`, { ic: "shield", pri: true }))}</div>`;
    if (wide()) return `<div class="vt vt-w intro">${vtHead("")}<div class="vt-L">${card}</div><div class="vt-R">${hero}${urgent}${protection}${people}${foot}</div></div>`;
    return `<div class="vt intro">${vtHead("")}${card}
    ${hero}
    ${urgent}${protection}${people}${foot}</div>`;
  }
  const assetSec = vtSec("Assets", `<span class="vt-dim">All networks</span>`, `${assets || `<p class="vt-hint">No assets yet</p>`}<button class="vt-row add" data-act="safe-pick" data-p="protect"><span class="vt-bdg">${vtI("plus", 19)}</span><span class="vt-st"><b>Protect on another network</b></span><span class="vt-ch">${vtI("go", 16)}</span></button>`);
  const histSec = hist ? vtSec("History", ev.length > 3 ? `<button class="vt-lk" data-act="vt-more" aria-expanded="${more}">${more ? "Show less" : "View all"}</button>` : "", hist + kept, "hist") : "";
  if (wide()) return `<div class="vt vt-w">${vtHead("")}<div class="vt-L">${stage(`<b class="vt-sum${totCls}" data-notr>${S.hide ? mask("") : fig(totTxt)}</b>${status}`)}${acts}${urgent}${protNote}${recs}${recsDone}${stays}${foot}</div><div class="vt-R">${assetSec}${protection}${upgradeCard("offer")}${people}${histSec}</div></div>`;
  return `<div class="vt">${vtHead(mask(totTxt))}
    ${stage(`<b class="vt-sum${totCls}" data-notr>${S.hide ? mask("") : fig(totTxt)}</b>${status}`)}
    ${urgent ? `${urgent}<div class="vt-late">${acts}</div>` : acts}
    ${protNote}${recs}${recsDone}${stays}
    ${assetSec}
    ${protection}
    ${upgradeCard("offer")}${people}
    ${histSec}
    ${foot}
  </div>`;
}
const assetCoinOn = (x) => coin(x.a === "usdc" ? "usdc" : isTokA(x.a) ? tokKey(x.r.k, x.a) : NETS[x.r.k]?.unit === "ETH" ? "eth" : x.r.k);
/** The Safe's opening, one timeline (seconds): the ring draws from ZD_T0 for ZD_D on an ease-in-out curve, a point of
 *  light leading it; each hour dot lights as the point passes; the total counts in the same window and lands with it. */
const ZD_T0 = 0.25, ZD_D = 1.2;
/** Time (0..1) at which the ease-in-out curve cubic-bezier(.65,0,.35,1) reaches progress y: so the dots match the light. */
function easeAt(y) {
  const b = (t, p1, p2) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (b(m, 0, 1) < y) lo = m; else hi = m; }
  return b((lo + hi) / 2, 0.65, 0.35);
}
/** The Safe's story, newest first: opened, protected, withdrawals started, stopped and released, freezes. */
function safeTimeline() {
  const K = { vault: [I.lock, "Safe opened", ""], protect: [I.protect, "Protected", "in"], auto: [I.protect, "Protected automatically", "in"], withdraw: [I.clock, "Withdrawal started", "wait"], cancel: [I.shield, "Withdrawal stopped", "stop"], release: [I.recv, "Released to your Wallet", "out"], freeze: [I.snow, "Safe frozen", "stop"] };
  const ev = (S.activity || []).filter((e) => K[e.t]).slice(0, 8);
  if (!ev.length) return "";
  return `<div class="list-h"><b>History</b><span>${ev.length === 8 ? "latest 8" : `${ev.length} event${ev.length > 1 ? "s" : ""}`}</span></div>
    <ol class="sf-tl">${ev.map((e) => { const [ic, label, cls] = K[e.t], N = NETS[e.k] || NETS[S.net], unit = esc(e.sym || (e.a === "usdc" ? "USDC" : N.unit));
      const v = e.n ? `${mask(amtE(e))} ${unit}` : "", when = e.at ? new Date(e.at).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
      return `<li class="${cls}"><i class="tl-dot">${ic}</i><span class="tl-t"><b>${label}</b><small>${when}${N ? ` · ${N.name}` : ""}</small></span>${v ? `<b class="tl-v">${v}</b>` : ""}</li>`; }).join("")}</ol>`;
}
/** Everything in your Safe as one list, coin by coin (ETH on several networks adds up into one row), then anything
 *  on its way out, each with its countdown. Tapping a coin opens its page, where Protect and Withdraw are. */
function safeHoldings(pend, t, isMine, ring, hms) {
  const w = worth(), by = {};
  for (const i of w.items.filter((i) => i.sav > 0)) { const g = (by[i.unit] ||= { ...i, sav: 0, val: 0, nets: [] }); g.noPx = g.noPx !== false && i.usd == null; g.sav += i.sav; g.val += i.usd != null && i.chq + i.sav ? (i.usd * i.sav) / (i.chq + i.sav) : 0; g.nets.push(i.net); }
  const coins = Object.values(by).sort((x, y) => y.val - x.val);
  const n = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d });
  const rows = coins.length ? coins.map((c) => `<button class="arow" data-act="tok" data-u="${c.unit}">${coin(c.tok ? c.coin : c.unit === "USDC" ? "usdc" : c.unit === "ETH" ? "eth" : c.k)}<span class="ar-t"><b>${c.name}</b><small>${c.nets.length > 1 ? `${c.nets.length} networks` : c.nets[0]}</small></span><span class="ar-r"><b>${c.noPx ? "—" : mask(money(c.val))}</b><small>${mask(n(c.sav, c.dec))} ${esc(c.unit)}</small></span></button>`).join("")
    : `<div class="sb-empty"><b>Nothing protected yet.</b><span>Tap Protect more and pick any coin you hold, on any network.</span></div>`;
  const out = pend.map((x) => { const N = NETS[x.r.k], left = x.readyAt - t, ready = left <= 0, unit = esc(unitOfA(x.a, x.r.k)), d = x.r.v.main.withdrawDelay;
    return `<div class="sf-w ${ready ? "ready" : ""}">${ring(left, d, x.readyAt)}<span class="wr-t"><b>${amtOn(x.amount, x.a, x.r.k)} ${unit}</b><small><span>to ${isMine(x.dest) ? "your Wallet" : short(String(x.dest))}</span> · ${N.name}</small></span>
      <span class="wr-r"><b class="cd" data-until="${x.readyAt}">${ready ? "Ready" : hms(left)}</b>${ready ? `<button class="btn sm primary" data-act="execute" data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}" data-d="${esc(String(x.dest))}">Release</button>` : ""}<button class="btn sm danger" data-act="cancel-w" data-n="${x.r.k}" data-id="${x.id}" data-a="${x.a}">Cancel</button></span></div>`; }).join("");
  return `<div class="list-h"><b>In your Safe</b><span>${coins.length} coin${coins.length === 1 ? "" : "s"}</span></div><section class="list sf-coins">${rows}</section>
    ${out ? `<div class="list-h"><b>Waiting to leave</b><span>cancel any time</span></div><section class="sf-net sf-out">${out}</section>` : ""}`;
}
const vaultLine = (a, units) => `<div class="vl">${assetCoin(a)}<b>${mask(fig(amt(units, a)))}</b><span>${A(a).unit}</span></div>`;

function assetsView() {
  const t = totals(), N = NETS[S.net], scope = `<p class="w-scope">${coin(S.net)}<span>On ${esc(nname(N))}</span></p>`;
  // Empty is said only when it's known (Astra's order): hidden balances show the list masked; a failed or unfinished
  // read is "unavailable", never "empty"; any coin, token or incoming transfer is not empty; money only in the Safe
  // says so; and only a complete read of zero everywhere here is an empty Wallet.
  const read = !!S.bal && !S.err, held = (S.bal?.native || 0) > 0 || (S.bal?.usdc || 0) > 0 || (S.extra || []).some((x) => x.k === S.net && Number(x.raw || x.amt || 0) > 0);
  const inSafe = (S.vault?.main?.balance || 0) > 0 || (S.vault?.usdc?.balance || 0) > 0;
  if (!S.hide && !read) return S.err ? `${phead("Wallet")}${scope}<div class="cv w-empty"><h2>Balance unavailable</h2><p class="sub">${esc(S.err)}</p></div><div class="pfoot"><button class="btn xl ghost" data-act="bal-retry">Retry</button></div>`
    : `${phead("Wallet")}${scope}<div class="sk-list">${[0, 1].map(() => `<div class="sk-row"><span class="sk-c"></span><span class="sk-t"><i></i><i></i></span><span class="sk-v"><i></i></span></div>`).join("")}</div>`; // still reading: placeholders, never "empty"
  if (!S.hide && !held && !(S.inflight)) {
    if (inSafe) return `${phead("Wallet")}${scope}<div class="cv w-empty"><div class="pr-art sm">${outcomeArt("lock")}</div><h2>Everything is in your Safe</h2><p class="sub">Request a withdrawal to move funds to your Wallet.</p></div><div class="pfoot"><button class="btn primary xl" data-act="safe-pick" data-p="withdraw">Withdraw</button></div>`;
    return `${phead("Wallet")}${scope}<div class="cv w-empty">${emptyArt("coins")}<h2>Your Wallet is empty</h2><p class="sub">Receive funds to get started.</p></div>
      <div class="pfoot${isMain() || STORE ? "" : " stack"}"><button class="btn primary xl" data-act="panel" data-p="receive">Receive</button>${isMain() || STORE ? "" : `<button class="btn xl ghost" data-act="panel" data-p="testcoins">Get test coins</button>`}</div>`;
  }
  return `${phead("Wallet")}${scope}
    <p class="p-intro">Your everyday wallet. It sends at once, like any wallet. Keep what you trade with here, and the rest in your Safe.</p>
    <section class="list">${assetRow("native", t.b.native, t.vn)}${NETS[S.net].usdc ? assetRow("usdc", t.b.usdc, t.vu) : ""}</section>
    <div class="vacts"><button class="btn" data-act="panel" data-p="send">${I.send}Send</button><button class="btn" data-act="panel" data-p="receive">${I.recv}Receive</button></div>`;
}

/** A notification from the wallet itself (received, sent), shown when Ecrin isn't in front: a browser or the computer. */
function notifyHere(body, hidden) {
  if (S.hide && hidden) body = hidden; // balances hidden: the notification doesn't show amounts either
  if (!document.hidden || window.Notification?.permission !== "granted" || globalThis.Capacitor?.isNativePlatform?.()) return;
  try { new Notification("Ecrin Wallet", { body, icon: "/icon2-192.png" }); } catch (_) {}
}
/** Notifications count as on when the device allows them and at least one kind is on. */
function notifOn() {
  const perm = !globalThis.ECRIN_WEB || !window.Notification || Notification.permission === "granted";
  return perm && (recvShown() || S.sentNotify !== false || !!S.pushOn);
}
/** Safe alerts: when a withdrawal starts or a rule changes, on this phone, by Telegram or by email. */
function salertsView() {
  const onOff = (v) => `<span class="tsw${v ? " on" : ""}" aria-hidden="true"><i></i></span><span class="vh">${v ? "On" : "Off"}</span>`;
  const phonePush = globalThis.ECRIN_WEB && pushPossible();
  return `${phead("Safe alerts")}
    <p class="p-intro">A note when a withdrawal starts on your Safe or a rule changes, on every network. If it wasn't you, open your Safe and cancel it.</p>
    <div class="sets">
      ${phonePush ? `<button class="srow" data-act="push-toggle"><span>${I.bell}This phone</span><span class="sv">${S.pushBusy ? `<i class="spin"></i>` : onOff(S.pushOn)}</span></button>` : ""}
      ${phonePush && S.pushOn ? `<button class="srow" data-act="push-test"><span>${I.send}Send a test alert</span><span class="sv">${S.pushTesting ? `<i class="spin"></i>` : I.arrow}</span></button>` : ""}
      <button class="srow" data-act="al-tg"><span>${I.send}Telegram</span><span class="sv">Turn on ${I.ext}</span></button>
    </div>
    <label class="fld al-mail"><span>Email</span><input data-mail type="email" placeholder="you@example.com" autocomplete="email" inputmode="email"/></label>
    <div class="pfoot"><button class="btn xl" data-act="al-mail" data-need="[data-mail]" disabled>Send alerts to this email</button></div>`;
}
/** Money received, by email: for the wallet of this account. Ends with the unsubscribe link in every email. */
function recvmailView() {
  return `${phead("Coins received by email")}
    <p class="p-intro">An email when coins, USDC or USDT arrive in this account, on Ethereum networks, Solana and Sui. Every email has a link to stop.</p>
    <label class="fld al-mail"><span>Email</span><input data-mail type="email" placeholder="you@example.com" autocomplete="email" inputmode="email"/></label>
    <div class="pfoot"><button class="btn xl" data-act="recv-mail" data-need="[data-mail]" disabled>Send alerts to this email</button></div>`;
}
/** Notifications, in one place: one switch for everything, then each kind. */
function notifsView() {
  const row = (act, ic, label, sub, val, extra = "") => `<button class="srow nf-row" data-act="${act}" ${extra}><span>${ic}<span class="nf-t"><b>${label}</b><small>${sub}</small></span></span><span class="sv">${val}</span></button>`;
  const onOff = (v) => `<span class="tsw${v ? " on" : ""}" aria-hidden="true"><i></i></span><span class="vh">${v ? "On" : "Off"}</span>`;
  const blocked = globalThis.ECRIN_WEB && window.Notification && Notification.permission === "denied", all = notifOn();
  const permOk = !globalThis.ECRIN_WEB || !window.Notification || Notification.permission === "granted";
  const phonePush = globalThis.ECRIN_WEB && pushPossible(), pa = Object.values(S.palerts || {}).filter(Boolean).length;
  return `${phead("Notifications")}
    <div class="sets nf-all">${row("notifs-all", I.bell, "Notifications", blocked ? "Blocked for Ecrin. Allow them in your device's settings." : "Turn all on or off", S.pushBusy ? `<i class="spin"></i>` : onOff(all))}</div>
    <div class="set-h">What you're told about</div>
    <div class="sets">
      ${row("tog", I.inbox, "Coins received", "What arrived, on which network", onOff(permOk && recvShown()), 'data-k="recvNotify"')}
      ${row("panel", I.inbox, "Coins received by email", "When money arrives in your Wallet", I.arrow, 'data-p="recvmail"')}
      ${row("tog", I.send, "Coins sent", "When your send is confirmed", onOff(permOk && S.sentNotify !== false), 'data-k="sentNotify"')}
      ${row("panel", I.shield, "Safe alerts", phonePush ? "This phone, Telegram or email" : "By Telegram or email", `${phonePush ? (S.pushOn ? "On" : "Off") : ""} ${I.arrow}`, 'data-p="salerts"')}
      ${row("panel", I.spark, "Price alerts", "The prices you chose", `${pa ? `${pa} on` : "Off"} ${I.arrow}`, 'data-p="alerts"')}
    </div>
    ${phonePush && (S.pushOn || (permOk && recvWanted())) ? `<div class="sets">${row("push-test", I.send, "Send a test alert", "To this device", S.pushTesting ? `<i class="spin"></i>` : I.arrow)}</div>` : ""}
    <p class="fine pad nf-note">${phonePush ? (recvWanted() ? "Coins received, Safe alerts and price alerts reach you even when Ecrin is closed. Coins sent show while Ecrin is open." : "Safe alerts and price alerts reach you even when Ecrin is closed. Coins received and sent show while Ecrin is open.") : "Coins received and sent show while Ecrin is open or in the background."}</p>`;
}
// Settings (Astra, design/security-settings): Security first, then three pages. Every row keeps the conditions, values and
// actions it always had; a choice shows its value, a switch flips in place, an arrow opens a page.
const setRow = (act, ic, label, val = "", extra = "") => `<button class="srow" data-act="${act}" ${extra}><span>${ic}${label}</span><span class="sv">${val}${act === "panel" || act === "perms" || act === "report" ? I.arrow : ""}</span></button>`;
const setSw = (act, ic, label, on, extra = "") => `<button class="srow" role="switch" aria-checked="${!!on}" data-act="${act}" ${extra}><span>${ic}${label}</span><span class="sv"><span class="tsw${on ? " on" : ""}" aria-hidden="true"><i></i></span></span></button>`;
const setLink = (href, ic, label, val = "") => `<a class="srow" href="${href}" target="_blank"><span>${ic}${label}</span><span class="sv">${val}${I.ext}</span></a>`;
const setGrp = (body, title = "") => `${title ? `<div class="set-h">${title}</div>` : ""}<div class="sets s2">${body}</div>`;
const LOCK_T = [[0, "When I leave"], [1, "1 min"], [5, "5 min"], [15, "15 min"], [60, "1 h"]], LOOKS = [["auto", "Automatic"], ["ecrin", "Ecrin"], ["dark", "Dark"], ["light", "Light"]];
const setTo = (p, ic, label, val = "") => setRow("panel", ic, label, val, `data-p="${p}"`);
const phraseChecked = () => { const own = ownPhrase(); return !!(own ? S.wbk?.[own.id] : S.backup)?.done; }; // never "checked" from a missing record
const setLockRow = () => setTo("setLock", I.clock, "Auto-lock", LOCK_T.find(([m]) => m === S.autolock)?.[1] || "");
const setBioRow = () => (globalThis.ECRIN_WEB && bioPossible() ? setSw("bio-toggle", I.face, bioName() === "Face ID" ? "Face ID" : "Biometric unlock", S.bio) : "");
const setPhraseRow = (dot) => `<button class="srow set-bk" data-act="panel" data-p="phrase"><span>${dot ? `<i class="st-dot wt"></i>` : I.words}<span class="set-2"><b>Recovery phrase</b><small>${phraseChecked() ? "Paper copy checked" : "Paper copy not checked"}</small></span></span><span class="sv">${I.arrow}</span></button>`;
function settingsView() {
  const ok = phraseChecked();
  return `${phead("Settings")}<div class="set2">${ok ? "" : setGrp(setPhraseRow(1))}
    ${setGrp(`${ok ? setPhraseRow(0) : ""}${setLockRow()}${setBioRow()}${setRow("lock", I.lock, "Lock now")}${setTo("safety", I.shield, "Safety and limits")}${setTo("setSec", I.key, "All security settings")}`, "Security")}
    ${setGrp(`${setTo("setAcc", I.users, "Accounts & apps")}${STORE ? "" : setTo("setNet", I.nodes, "Networks", isMain() ? "Mainnet" : "Testnet")}${setTo("setPref", I.sort, "Preferences")}${setTo("setHelp", I.help, "Help & about")}`, "Wallet")}
    <div class="set-sig">${WORDMARK("md")}<small>Version ${VERSION} · ${STORE ? "" : "beta · "}not audited</small></div></div>`;
}
function setSecView() {
  return `${phead("Security")}<div class="set2">${setGrp(`${setPhraseRow(0)}${setLockRow()}${setBioRow()}${setRow("lock", I.lock, "Lock now")}${setTo("safety", I.shield, "Safety and limits")}`)}
    ${setGrp(setTo("pkey", I.key, "Export private key"), "Private access")}
    <button class="set-rm" data-act="forget">${globalThis.Capacitor?.isNativePlatform?.() ? "Remove wallet from this phone" : "Remove wallet from this browser"}</button></div>`;
}
function setAccView() {
  const people = Object.values(S.book || {}).reduce((t, m) => t + Object.keys(m || {}).length, 0);
  return `${phead("Accounts & apps")}<div class="set2">${setGrp(`${setTo("accts", I.users, "Switch account", `<span data-notr>${esc(acNm(curAcct().name))}</span>`)}${setTo("contacts", '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"/></svg>', "Contacts", people || "")}${setRow("report", I.bars, "Monthly report")}`)}
    ${setGrp(`${setRow("perms", I.ban, "Token permissions")}${globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO ? "" : setTo("sites", I.link, "Connected apps")}${globalThis.ECRIN_WEB ? setTo("wc", I.link, "Connected apps") : ""}`)}
    ${STORE ? `<p class="set-note">The Safe works on ${earlyList()}. It has not been audited yet.</p>` : ""}</div>`;
}
function setNetView() {
  const main = isMain(), early = main && Object.values(NETS).some((N) => N.real && N.contract);
  return `${phead("Networks")}<div class="set2">${setPick("net-mode", [["main", "Mainnet", "Real money"], ["test", "Testnet", "Free test coins"]], S.mode || DEFAULT_MODE)}
    ${early ? setGrp(setSw("tog", I.lock, "Safe on mainnet · early access", S.earlySafe, 'data-k="earlySafe"')) : ""}
    <p class="set-note">${main ? (S.earlySafe ? `Early access: the Safe works on ${earlyList()}. It has not been audited yet.` : "The Safe comes to mainnet after its security audit; until then it runs on Testnet.") : "Test coins with no value: try everything, the Safe included, for free."}</p></div>`;
}
const setPick = (act, opts, cur) => `<div class="sets s2" role="radiogroup">${opts.map(([v, l, sub]) => `<button class="srow set-o" role="radio" aria-checked="${String(v) === String(cur)}" data-act="${act}" data-v="${v}"><span>${sub ? `<span class="set-2"><b>${l}</b><small>${sub}</small></span>` : l}</span><span class="sv">${String(v) === String(cur) ? I.check : ""}</span></button>`).join("")}</div>`;
const setLockView = () => `${phead("Auto-lock")}<div class="set2"><p class="set-note">Ecrin locks itself after this long without being used.</p>${setPick("autolock", LOCK_T, S.autolock)}</div>`;
const setLangView = () => `${phead("Language")}<div class="set2">${setPick("lang", LANGS.map(([k]) => [k, k === "fr" ? "Français" : "English"]), S.lang)}</div>`;
/** Your card: the Safe's look. The one you pick is saved at once and plays in the big card on top. */
function cardView() {
  const c = CARDS[S.card], tile = (id) => `<button class="cd-o" role="radio" aria-checked="${id === S.card}" data-act="card" data-v="${id}"><span class="crd">${cardFace(id, `t-${id}`, { tile: true })}<i class="cd-ck">${I.check}</i></span><b>${CARDS[id].name}</b></button>`;
  return `${phead("Your card")}<div class="cd-view"><div class="cd-top">${vtCard(`<b class="vt-sum" data-notr>${S.hide ? mask("") : fig(money(worth().sav || 0))}</b>${vtFacts((S.all || []).filter((r) => r.v)) || `<span class="vt-status"><span>Nothing protected yet</span></span>`}`, { cls: String(money(worth().sav || 0)).length > 9 && !S.hide ? " long sm" : "" })}
    <div class="cd-cap"><b>${c.name}</b><small>${c.by || "Ecrin engraving"}</small></div></div>
    ${CARD_SETS.map(([k, n]) => `<section class="cd-set"><h2>${n}</h2><div class="cd-grid" role="radiogroup" aria-label="${n}">${Object.keys(CARDS).filter((id) => CARDS[id].set === k).map(tile).join("")}</div></section>`).join("")}</div>`;
}
const setLookView = () => `${phead("Appearance")}<div class="set2"><div class="sets s2 th-card"><div class="th-pick" role="radiogroup" aria-label="Appearance">${LOOKS.map(([t, n]) => `<button class="th-o th-${t}" data-act="theme" data-v="${t}" role="radio" aria-checked="${S.theme === t}" aria-pressed="${S.theme === t}"><span class="th-prev" aria-hidden="true"><i class="th-a"></i><i class="th-b"></i><i class="th-c"></i></span><b>${n}</b></button>`).join("")}</div></div>${setGrp(setTo("card", "", "Safe card", CARDS[S.card].name))}</div>`;
function setPrefView() {
  const al = Object.values(S.palerts || {}).filter(Boolean).length;
  return `${phead("Preferences")}<div class="set2">${setGrp(`${setTo("currency", "", "Currency", S.cur || "USD")}${setTo("numbers", "", "Numbers", NUM_FACES.find(([k]) => k === S.nums.face)[1])}${setTo("setLang", "", "Language", S.lang === "fr" ? "Français" : "English")}${setTo("setLook", "", "Appearance", LOOKS.find(([t]) => t === S.theme)?.[1] || "")}`)}
    ${setGrp(`${setTo("alerts", "", "Price alerts", al ? `${al} on` : "Off")}${setTo("notifs", "", "Notifications", notifOn() ? "On" : "Off")}${setSw("tog", "", "Sounds", S.sounds, 'data-k="sounds"')}${setSw("tog", "", "Haptics", S.haptics !== false, 'data-k="haptics"')}`)}
    ${setGrp(`${setSw("tog", "", "Show collectibles (NFTs)", S.showNfts, 'data-k="showNfts"')}${setSw("tog", "", "Hide balances of $1 or less", S.hideSmall, 'data-k="hideSmall"')}${setRow("tog", "", "Order coins by", S.order === "name" ? "Name" : "Value", 'data-k="order"')}`)}
${IS_EXT ? setGrp(`${setTo("setOpen", "", "Open Ecrin in", OPEN_T.find(([k]) => k === openIn(S.openIn))[1])}${!FULL ? setRow("open-full", "", "Full screen now", I.ext) : sideOk() ? setRow("open-side", "", "Side panel now", I.ext) : ""}`, "Chrome") : ""}</div>`;
}
const OPEN_T = [["side", "Side panel", "Beside the page you're on. It stays open."], ["full", "Full screen", "The whole wallet, in its own tab."], ["popup", "Popup", "Small, and closes when you click away."]];
const setOpenView = () => `${phead("Open Ecrin in")}<div class="set2"><p class="set-note">What the Ecrin button in Chrome's toolbar opens.</p>${setPick("open-in", sideOk() ? OPEN_T : OPEN_T.slice(1), openIn(S.openIn))}</div>`;
function setHelpView() {
  const W = "https://ecrinprotocol.app/";
  return `${phead("Help & about")}<div class="set2">${setGrp(`${setTo("help", "", "Help & support")}${setTo("bug", "", "Report a problem or an idea")}${setTo("news", "", "What's new", `${VERSION}${typeof __ECRIN_BUILD__ !== "undefined" ? ` · ${__ECRIN_BUILD__}` : ""}`)}`)}
    ${setGrp(`${setLink(W + "how-it-works/", "", "How the Safe works")}${setLink(W + "security/", "", "Security and audits", "Not audited")}${setSw("tog", "", "Send crash reports", !S.noCrash, 'data-k="noCrash"')}${setLink(W, "", "Website")}${setLink(W + "privacy/", "", "Privacy")}${setLink(W + "terms/", "", "Terms")}`)}</div>`;
}
// ---- Report a problem: straight to the team, with what helps fix it (never keys, the phrase or balances).
const REPORT_URL = "https://ecrinprotocol.app/api/report";
function bugInfo() {
  const N = NETS[S.net] || {}, e = S.lastErr && Date.now() - S.lastErr.at < 30 * 60_000 ? S.lastErr : null;
  return {
    version: VERSION, net: `${N.name || S.net} ${N.net || ""}`.trim(), screen: S.panel?.from || S.screen || "",
    platform: IS_EXT ? (FULL ? "extension (tab)" : "extension") : globalThis.ECRIN_WEB ? (navigator.standalone || matchMedia("(display-mode: standalone)").matches ? "phone app (home screen)" : "phone browser") : "web",
    lang: S.lang, size: `${innerWidth}x${innerHeight}, turned ${screen.orientation?.angle ?? 0}°`, agent: navigator.userAgent, error: e ? e.text : "",
  };
}
// ---- Help & support: quick answers, then the ways to reach a person (links set by the team on the server).
const SITE_URL = "https://ecrinprotocol.app";
async function loadLinks() { if (S.links) return S.links; try { S.links = await (await fetch(SITE_URL + "/api/links")).json(); } catch (_) { S.links = {}; } return S.links; }
const HELP_QA = [
  ["My withdrawal hasn't arrived", "Every withdrawal waits the delay you chose, longer if your Safe is locked. Your Safe shows the countdown; when it ends, open the Safe to finish it. Until then you can cancel it."],
  ["I can't get test coins", "On Testnet, tap Get free test SOL (once a day). If Ecrin's faucet is empty or busy, Solana's own faucet opens with your address copied."],
  ["Can Ecrin reverse a transaction?", "No. Ecrin never holds your keys or your money. You can cancel your own withdrawal while it waits; money that has left can't be brought back by anyone."],
  ["Someone offered help in my messages", "That isn't Ecrin. We never message you first, and never ask for your recovery phrase or private key."],
];
function helpView() {
  if (!S.links) loadLinks().then(() => S.panel?.p === "help" && renderPanel());
  const L = S.links || {};
  return `${phead("Help & support")}
  <div class="help">
    <div class="help-qa">${HELP_QA.map(([q, a]) => `<details class="hq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
    <div class="help-ways">
      <button class="srow" data-act="panel" data-p="bug" data-k="support"><span>${I.msg}Message support</span><span class="sv">${I.arrow}</span></button>
      ${L.email ? `<a class="srow sr-2" href="mailto:${esc(L.email)}"><span>${I.mail}<span class="sr-t">Email<small>${esc(L.email)}</small></span></span><span class="sv">${I.ext}</span></a>` : ""}
      ${L.telegram ? `<a class="srow" href="${esc(L.telegram)}" target="_blank" rel="noopener"><span>${I.link}Telegram community</span><span class="sv">${I.ext}</span></a>` : ""}
      ${L.telegramChannel ? `<a class="srow" href="${esc(L.telegramChannel)}" target="_blank" rel="noopener"><span>${I.bell}Ecrin announcements</span><span class="sv">${I.ext}</span></a>` : ""}
      <a class="srow" href="${SITE_URL}/${S.lang === "fr" ? "fr/assistance" : "support"}/" target="_blank" rel="noopener"><span>${I.globe}All answers</span><span class="sv">${I.ext}</span></a>
    </div>
    <div class="note">${I.shield}<span>We never ask for your recovery phrase or private key, and never message you first.</span></div>
  </div>`;
}
function bugView() {
  const P = S.panel, sup = P.k === "support" || P.kind === "support", title = sup ? "Contact support" : "Report a problem";
  if (P.sent) return `${phead(title)}<div class="cv"><div class="cv-art">${I.check}</div><h2>Thank you</h2>
    <p class="sub">${sup ? "Your message is with the Ecrin team. If you left a way to reach you, we'll answer there." : "Your report is with the Ecrin team. Reports like yours are how Ecrin gets better before mainnet."}</p></div>
    <div class="pfoot"><button class="btn xl" data-act="close">Done</button></div>`;
  const info = bugInfo();
  return `${phead(title)}
  <div class="bug">
    <p class="sub">${sup ? "Tell us what you need. A person from the Ecrin team reads every message." : "A bug, something confusing, or an idea: it goes straight to the Ecrin team."}</p>
    <label class="fld"><span>What happened?</span><textarea data-bugtext rows="6" maxlength="2000" placeholder="What did you do, what did you expect, and what happened instead?">${esc(P.text || "")}</textarea></label>
    <label class="fld"><span>${sup ? "How can we answer you?" : "How can we reach you? (optional)"}</span><input data-bugwho maxlength="80" placeholder="@telegram or email" value="${esc(P.who || "")}" autocomplete="off"/></label>
    <div class="note">${I.shield}<span>Added to help us fix it: version ${esc(info.version)}, ${esc(info.net)}, ${esc(info.platform)}${info.error ? ", the last error" : ""}. Never your recovery phrase, keys or balances.</span></div>
  </div>
  <div class="pfoot"><button class="btn primary xl" data-act="bug-send" ${P.busy ? "disabled" : ""}>${P.busy ? "Sending…" : "Send report"}</button></div>`;
}
// What's new: shown once after an update (never on a fresh install), and any time from Settings → About.
// Each item carries the version it arrived in: after an update, the card shows only what's newer than what you had.
const NEWS = [
  ["Search everything", "Tap the compass in the bar at the bottom: coins, people, networks, actions and settings, found as you type.", "0.30.32"],
  ["Feel every tap", "One set of haptics across the wallet: a tick when you pick something, a firmer tap when you confirm. Settings → Haptics turns them off.", "0.30.31"],
  ["Your net worth, in full", "Tap your balance: its line over a day, a week, a month or a year, your Wallet and Safe, and each coin's share.", "0.30.30"],
  ["Swipe between accounts", "Swipe your balance sideways to change account. The Accounts sheet now shows every account's balance.", "0.30.30"],
  ["Faster sending", "The people you send to most are one tap away, and Send tells you when the money will arrive.", "0.30.29"],
  ["A clearer history", "Activity reads Today, Yesterday, Tuesday, and what's happening now sits on top: a send on its way, or money leaving your Safe, with Cancel.", "0.30.28"],
  ["Your Safe on the home screen", "When money is leaving your Safe, one quiet line under your account shows how long is left, with Cancel.", "0.30.28"],
  ["A new look", "The Ecrin theme in deep blue with white buttons for the action to take, and every account with its own gemstone.", "0.30.26"],
  ["Price alerts that reach you", "On your phone, open a coin and set a price: Ecrin tells you when it goes above or below, even when the app is closed. Daily-move alerts now reach you closed too."],
  ["Safer sending", "A look-alike of an address you used gets a red warning, and an address you've never sent to gets a gentle check. Your contacts and your own accounts don't."],
  ["Several wallets, tidy", "Create a new wallet with its own 12 words (with its own backup check), see all wallets' total, and reorder your accounts. In Chrome, Ecrin can stay open in the side panel."],
  ["The Safe on Sui", "With early access on, the Safe now runs on Sui mainnet too, next to Base, Ethereum, Arbitrum, Optimism, Polygon, BNB Chain and Avalanche. It hasn't been audited yet."],
  ["Small fixes", "Searching \"bit\" puts Bitcoin first, an address with spaces around it is accepted, typing an address from another network no longer loses letters, and the Accounts sheet stays centred."],
  ["Feels like an app", "Swipe from the left edge to go back, swipe between Tokens and Activity, pickers slide up as sheets, and everything you tap answers with a soft press."],
  ["A keypad for amounts", "On your phone, Send and Swap have their own number keypad. In Swap, type what you pay or what you want to get."],
  ["Send to any address", "Paste a Solana, Ethereum, Tron or Bitcoin address and Send moves to that network. Your other accounts are one tap away."],
  ["Release, with a moment", "Releasing from your Safe gets its own sheet: a padlock that opens, the steps, and how long it waited."],
  ["Freeze reaches every Safe", "Freezing, and every rule change, now reaches your Safe on every network, even if you leave the screen."],
  ["Type amounts in your currency", "Tap the ⇅ button under an amount to type it in dollars, euros or your own currency instead of the coin. The coin amount shows right under it, so you always know what moves."],
  ["Bitcoin and XRP", "Your recovery phrase now gives you a Bitcoin and an XRP address too: send and receive them next to your other coins."],
  ["Bridge any coin", "Move coins between networks and change them on the way: USDC on Base into SOL on Solana, or into Bitcoin."],
  ["Import another wallet", "Settings → Accounts → Import a wallet: add another wallet's recovery phrase and get its account on every network, next to your own."],
  ["Earn on your Safe", "Stake from your Safe: SOL with a Solana validator, ETH through Lido (on Hoodi for now). It stays inside your Safe the whole time, and when you unstake it can only come back there."],
  ["Buy with a card", "Buy SOL, ETH and USDC through MoonPay, straight into your Wallet. Test mode on Testnet; real purchases open with mainnet."],
  ["Cancel from the home screen", "Anything leaving your Safe now shows at the top of the home screen, with its countdown and a Cancel button. If it wasn't you, one tap stops it."],
  ["Your Safe on Sui", "The Safe now runs on Sui Testnet too: open it, protect SUI, and every withdrawal waits like on Solana and Ethereum."],
  ["Look-alike addresses caught", "If an address starts and ends like one you've used but differs in the middle, a common scam, Ecrin warns you in red before you send."],
  ["Help & support", "Settings → Help & support: quick answers, and a way to reach a person on the Ecrin team."],
  ["Withdraw anywhere, after a last look", "Choose your Wallet or any address, then review the amount, the destination and when it can leave before the countdown starts."],
  ["Report a problem", "Settings → Report a problem or an idea: it goes straight to the Ecrin team. Thank you to every tester."],
  ["Safe alerts on your phone", "Settings → Notifications: a notification the moment a withdrawal starts, so you can cancel it in time."],
  ["Follow your money", "Every send, protect, withdrawal and swap now shows its journey live, then a receipt with the details."],
  ["Your Safe at a glance", "Anything leaving your Safe gets its own countdown ring and a big Cancel button, and the Safe keeps its history."],
  ["Every network in one place", "Tap the globe at the top of the home screen to see every network and what you hold on each."],
  ["Sui", "Send and receive SUI and USDC on Sui with the same recovery phrase."],
  ["A new unlock screen", "The Safe's diamond greets you, with a show-password eye and a Caps Lock warning."],
  ["Free test coins, built in", "On Solana, \"Get free test SOL\" now sends test coins straight to your Wallet. No outside faucet, no sign-in."],
  ["Steadier on busy networks", "When a network's main server is busy, Ecrin quietly switches to a backup, and tells you plainly if something needs a retry."],
  ["A calmer look", "Quieter Settings icons, the Ecrin mark on the welcome screen, and cleaner badges for tokens without a logo."],
  ["Late-night pause", "Between midnight and 6 AM, starting a withdrawal from your Safe first offers to sleep on it. You can always continue."],
  ["Betting-site warning", "Turn it on in Settings → Safety: when a casino or betting site asks to connect, Ecrin suggests waiting 10 minutes first."],
  ["Ecrin mode", "A third look in Settings → Appearance: deep Ecrin blue, white and ivory, with your coins in beige, white, grey and black."],
  ["Calm price moves", "When a price updates, its digits roll and the figure warms gently toward green or red, then settles."],
  ["A living chart", "On a coin's page the line draws itself, and a slow pulse marks the latest price."],
  ["A cooldown you can watch", "The ring on a pending withdrawal drains continuously, and pull-to-refresh turns the Ecrin mark."],
  ["The Ecrin mark, everywhere", "The same diamond and wordmark as our website, on home, at start-up and in Settings."],
];
function newsView() {
  return `${phead("What's new")}<div class="pad news"><p class="news-v">Ecrin Wallet ${VERSION}</p>
    ${NEWS.map(([t, d], i) => `<div class="news-i" style="--n:${i}"><span class="news-d"></span><span><b>${t}</b><small>${d}</small></span></div>`).join("")}
    <div class="pfoot"><button class="btn primary xl" data-act="close">Got it</button></div></div>`;
}
/** -1, 0 or 1: "0.30.9" < "0.30.28". */
const vcmp = (a, b) => { const x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; } return 0; };
/** What arrived since the version you had (newest first). Items from before versions were noted count as old. */
const newsSince = (ver) => NEWS.filter((n) => n[2] && vcmp(n[2], ver) > 0);
async function maybeNews() {
  if (S.newsChecked || S.screen !== "home") return; S.newsChecked = true;
  const { seenVer } = await local.get("seenVer"); if (seenVer === VERSION) return;
  await local.set({ seenVer: VERSION });
  // Only when something new arrived since your last version: an update with only fixes shows nothing.
  const fresh = seenVer ? newsSince(seenVer) : []; if (!fresh.length) return;
  // Phone: a small card with the newest change (the full list stays in Settings → What's new). Extension: the page.
  setTimeout(() => { if (S.screen === "home" && !S.panel) (globalThis.ECRIN_WEB ? newsPeek(fresh) : openPanel("news")); }, 1700); // after the entrance
}
/** The newest change, as a small card above the tab bar. Tap it for the full list; it leaves by itself after a while. */
function newsPeek(fresh = NEWS.slice(0, 1)) {
  const [t, d] = fresh[0], more = fresh.length - 1; document.querySelector(".npk")?.remove();
  const el = document.createElement("div"); el.className = "npk"; el.setAttribute("role", "status");
  el.innerHTML = `<button class="npk-b" data-np="open"><span class="npk-ic">${I.spark}</span><span class="npk-t"><small>New in ${esc(VERSION)}</small><b>${esc(trText(t, S.lang))}</b><span>${esc(trText(d, S.lang))}</span>${more > 0 ? `<em class="npk-more">${S.lang === "fr" ? `+ ${more} autre${more > 1 ? "s" : ""} nouveauté${more > 1 ? "s" : ""}` : `+ ${more} more new thing${more > 1 ? "s" : ""}`}</em>` : ""}</span></button><button class="npk-x" data-np="x" aria-label="${esc(trText("Close", S.lang))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  const bye = () => { el.classList.add("out"); setTimeout(() => el.remove(), 320); };
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-np]"); if (!b) return; bye(); if (b.dataset.np === "open") openPanel("news"); });
  document.body.append(el); haptic("light"); setTimeout(() => el.isConnected && bye(), 9000);
}
function currencyView() {
  return `${phead("Currency")}<p class="p-intro">Prices and totals show in this currency at today's rate. Your coins don't change.</p>
    <section class="list">${CURS.map(([c, n]) => `<button class="arow cur-r${(S.cur || "USD") === c ? " on" : ""}" data-act="cur" data-v="${c}"><span class="cur-c">${c}</span><span class="ar-t"><b>${n}</b><small>${(1234.5).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { style: "currency", currency: c, currencyDisplay: "narrowSymbol" })}</small></span>${(S.cur || "USD") === c ? `<span class="acc-ok">${I.check}</span>` : ""}</button>`).join("")}</section>`;
}

function numbersView() {
  const t = S.bal ? totals() : null, sample = t ? t.chq + t.sav : 12480.5;
  const row = (k, title, list) => `<div class="nrow-h">${title}</div><div class="nopts">${list.map(([v, n]) => `<button data-act="num" data-k="${k}" data-v="${v}" aria-pressed="${S.nums[k] === v}"${k === "face" ? ` data-face="${v}"` : ""}>${k === "face" ? `<b>${money0(1248 / curRate(), { maximumFractionDigits: 0 })}</b>` : ""}<span>${n}</span></button>`).join("")}</div>`;
  return `${phead("Numbers")}
    <div class="nprev"><span class="lbl">Preview</span><div class="big">${fig(money(sample))}</div><div class="nprev-s"><b class="ac-v">${fig((7.4953).toLocaleString(numLoc(), { minimumFractionDigits: 4 }))}</b><small>SOL</small></div></div>
    ${row("face", "Typeface", NUM_FACES)}${row("weight", "Weight", NUM_WEIGHTS)}${row("cents", "Cents", NUM_CENTS)}
    <p class="fine pad">Applies to every number in the wallet.</p>`;
}

/** The phrase behind the wallet that's open: its own for a new or imported wallet, Ecrin's for its own accounts. */
async function phraseOfOpenWallet(main) {
  const a = curAcct(); if (a?.kind !== "phrase") return main;
  const m = await openKeys((await local.get("keysBox")).keysBox, main).catch(() => ({})); return m[a.id] || main;
}
/** The one place for the 12 words: see them again, or check the paper copy. */
function phraseView() {
  const own = ownPhrase(), b = own ? S.wbk?.[own.id] : S.backup, done = !!b?.done, never = !own && !done && !!b?.skipped;
  const go = (p, ic, t) => `<button class="srow" data-act="panel" data-p="${p}"><span>${ic}${t}</span><span class="sv">${I.arrow}</span></button>`;
  return `${phead("Recovery phrase")}<div class="bks"><div class="bk-in">${bkMark(done ? 3 : 0)}<h2>${done ? "Paper copy checked" : never ? "Make a paper backup" : "Paper copy not checked"}</h2>
    <p>${done ? "Keep your paper copy somewhere private. You can check it again whenever you need to." : never ? "Your 12 words let you restore this wallet on another device. Have paper and a pen ready." : "Your 12 words let you restore this wallet on another device. Make sure your paper copy is right."}</p></div>
    ${bkRows([["Account", `<span data-notr>${esc(phraseCovers(own))}</span>`], ["Recovery phrase", "12 words"]])}
    ${never ? "" : `<div class="sets s2 bk-go">${go("reveal", I.words, "View my 12 words")}</div>`}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="panel" data-p="backup">${never ? "View my 12 words" : "Check my paper copy"}</button>${never ? `<button class="btn link bk-2" data-act="close">Later</button>` : ""}</div>`;
}
/** The account on screen when it was imported with its own 12 words (else null: it belongs to the Ecrin phrase). */
const ownPhrase = () => { const a = curAcct(); return a?.kind === "phrase" ? a : null; };
/** Which accounts these 12 words bring back. */
const phraseCovers = (own) => { if (own) return acNm(own.name); const l = (S.accts || DEF_ACCTS).filter((a) => a.kind === "hd"); return l.length === 1 ? acNm(l[0].name) : S.lang === "fr" ? `${l.length} comptes` : `${l.length} accounts`; };
/** The 12 words as you'd write them: 1 to 6 down the left, 7 to 12 down the right. Copy sits in the same card. */
const wordList = (words, src) => `<div class="bk-sheet"><ol class="bk-words" data-notr>${words.map((w, i) => `<li><i>${i + 1}</i><b>${esc(w)}</b></li>`).join("")}</ol><button type="button" class="bk-copy" data-act="copy-phrase" data-src="${src}">${I.copy}<span>Copy the 12 words</span></button></div>`;
function revealView() {
  const P = S.panel, a = curAcct(), own = a?.kind === "phrase", key = a?.kind === "key";
  if (!P.words) return `${phead("Recovery phrase")}${authView("reveal", "gem", "View your 12 words", own ? acNm(a.name) : "Ecrin")}`;
  return `${phead("Recovery phrase")}<div class="bks bk-list">${own ? `<p class="bk-top">These 12 words are <span data-notr>${esc(acNm(a.name))}</span>'s own, separate from your Ecrin recovery phrase.${a.i ? ` It is account ${a.i + 1} of this phrase.` : ""}</p>` : key ? `<p class="bk-top"><span data-notr>${esc(acNm(a.name))}</span> is an imported private key: it is not in this phrase. Its backup is the key itself.</p>` : ""}
    ${wordList(P.words.split(" "), "panel")}
    <div class="bk-warn">${I.warn}<span>Keep your words private. Ecrin will never ask for them.</span></div></div>
    <div class="pfoot"><button class="btn primary xl" data-act="close">Done</button></div>`;
}

// ------------------------------------------------------------------ actions

/** Every in-app notice goes through one slim pill (notices.js). A short message goes away by itself; a transaction keeps
 *  one pill until its result; what arrives by itself waits while you type, review or confirm. */
const NT = createNotices({
  hidden: () => S.hide, t: (x) => trText(x, S.lang),
  busy: () => {
    if (document.hidden || S.screen !== "home") return "hold";
    if (S.typing || document.activeElement?.matches?.(".device input, .device textarea")) return "type";
    if (document.querySelector(".ask-w.in")) return "hold";
    const st = S.panel?.step; return st === "review" || st === "to" ? "review" : st === "sending" ? "hold" : "";
  },
  home: () => { if (S.screen !== "home" || S.panel || wide() || document.querySelector(".home .sec-b")) return "top"; return document.querySelector(".home .sfl") ? "lowp" : "low"; },
});
const NTF_TECH = /Failed to execute|TypeError|ReferenceError|SyntaxError|is not a function|Cannot read prop|of undefined|of null|DOMException|SecurityError|NotAllowedError|\bat \w+ \(|code=|reason=|0x[0-9a-fA-F]{40,}|^\s*[{[]|"\w+":|\bundefined\b/;
function ntfSplit(t) {
  t = String(t).trim(); if (t.length <= 46) return [t.replace(/\.$/, ""), ""];
  const m = t.slice(0, 80).match(/^(.{6,}?[.:!?])\s+(.+)$/s) || t.match(/^(.{6,72}?[.:!?])\s+(.+)$/s);
  return m ? [m[1].replace(/[.:]$/, ""), t.slice(m[1].length).trim()] : [t, ""];
}
function toast(text, kind = "") {
  let msg = String(text ?? "");
  if (kind === "err" && NTF_TECH.test(msg)) { // never show a raw technical error: say it plainly, keep the detail for the crash reports
    reportMessage(msg); msg = /writeText|clipboard/i.test(msg) ? "Couldn't copy. Long-press it to copy instead." : "Something went wrong. Nothing was sent.";
  }
  if (kind === "err") { S.lastErr = { text: msg.slice(0, 160), at: Date.now(), net: S.net }; haptic("error"); }
  // no kind given: something under way (…), a short confirmation (success), or information
  const k = { win: "ok", err: "err", warn: "warn", info: "info", busy: "run" }[kind] || (/(…|\.\.\.)$/.test(msg) ? "run" : msg.length <= 60 && !/\b(can't|cannot|couldn't|not|no|won't|isn't|aren't|wait|first|only|try)\b|\?/i.test(msg) ? "ok" : "info");
  const [title, detail] = ntfSplit(trText(msg, S.lang)), len = title.length + detail.length;
  const dur = k === "err" || k === "warn" ? 6000 : k === "run" ? 12000 : k === "ok" && !detail ? 2000 : 3000 + Math.min(3000, len * 25);
  return NT.show({ kind: k, title, detail, dur, x: k === "err" || k === "warn" || !!detail }); // a "wait" notice is closed by its caller as soon as the wait is over
}
/** "Solana address copied" with both ends of it, where there's no copy button to say so: check them when you paste. */
function copyNote(v, what = "") {
  v = String(v || ""); const N = NETS[S.net], k = what || !v ? "" : /^0x[0-9a-f]{40}$/i.test(v) ? (N.fam === "evm" ? S.net : "eth") : /^0x[0-9a-f]{64}$/i.test(v) ? "sui" : /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(v) ? "tron" : /^(bc1|tb1|[13mn2])[0-9a-zA-Z]{25,87}$/.test(v) && !/^[1-9A-HJ-NP-Za-km-z]{43,44}$/.test(v) ? "btc" : /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(v) ? "xrp" : /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v) ? "sol" : "";
  const nm = k && (NETS[k]?.name || NETS[S.net].name);
  NT.show({ kind: "copy", title: what || (nm ? `${nm} address copied` : "Copied"), small: v.length > 16 ? `${v.slice(0, 6)}…${v.slice(-6)}` : v, logo: k ? coin(k) : "", dur: 2600 });
}
/** The short words for a transaction that goes on after you leave its screen. o.verb is what it does; o.amt what moves. */
const NT_WORDS = {
  send: (a) => [`Sending ${a}`, `${a} sent`, "Sending", "Sent"], protect: (a) => [`Protecting ${a}`, `${a} kept in your Safe`, "Protecting funds", "Funds kept in your Safe"],
  withdraw: (a) => [`Starting the withdrawal of ${a}`, `Withdrawal of ${a} started`, "Starting a withdrawal", "Withdrawal started"], cancel: () => ["Cancelling the withdrawal", "Withdrawal cancelled"],
  release: (a) => [`Releasing ${a}`, `${a} released to your Wallet`, "Releasing funds", "Released to your Wallet"], releaseOut: (a) => [`Releasing ${a}`, `${a} sent`, "Releasing funds", "Sent"],
  swap: (a, to) => [`Swapping ${a}`, `Swapped to ${to}`, "Swapping"], cross: (a, to) => [`Swapping ${a}`, to, "Swapping"],
  stake: (a) => [`Staking ${a}`, `${a} staked`, "Staking", "Staked"], unstake: (a) => [`Unstaking ${a}`, "Unstaking started", "Unstaking"], reclaim: () => ["Moving it back to your Safe", "Back in your Safe"], reclaimW: () => ["Moving it to your Wallet", "Back in your Wallet"],
  vault: () => ["Opening your Safe", "Your Safe is open"],
};
let ntSeq = 0;
function ntName(P, verb, amount, unit, net, to = "") { const w = (NT_WORDS[verb] || (() => ["Waiting for the network", "Confirmed"]))(`${amount} ${unit}`, to); P.nt = { key: `tx${++ntSeq}`, run: w[0], ok: w[1], runH: w[2], okH: w[3], unit, net, verb }; }
/** Follows a transaction whose screen you left. st: run, ok, or a failure with its words. */
function txNote(P, st = "run", o = {}) {
  const n = P?.nt; if (!n || S.panel === P) return;
  const sent = P.broadcast || !!P.sig, tap = () => (S.moLast === P || P.step === "failed" || P.step === "unknown" ? (S.moLast = P, openMoLast()) : ntActivity());
  if (st === "run") { if (P.step !== "sending") return;
    S.inflight = { title: trText(n.run, S.lang), sub: NETS[n.net]?.name || "", unit: n.unit };
    NT.show({ key: n.key, bg: true, x: true, kind: "run", tap, title: o.title || (sent ? "Waiting for the network" : n.run), hid: o.title || (sent ? "Waiting for the network" : n.runH || n.run) }); }
  else { S.inflight = null;
    if (st === "ok") NT.show({ key: n.key, bg: true, x: true, kind: "ok", tap, title: o.title || n.ok, hid: o.title || n.okH || n.ok, dur: 6000 });
    else if (st === "off") NT.drop(n.key);
    else NT.show({ key: n.key, bg: true, x: true, kind: st, tap, title: o.title, detail: o.detail, dur: 15000 }); }
  if ((S.tab === "activity" || S.panel?.p === "hist") && S.screen === "home") paintActivity();
}
/** What a transaction that didn't go through really cost: said only when it's certain. */
const lostTxt = (P, err) => { const raw = String(err?.shortMessage || err?.message || err || "");
  // the connection dropped, or the network already had it: it may have gone through, so never say it didn't
  if (!P.broadcast && /failed to fetch|fetch failed|network ?error|load failed|time(d)? ?-?out|aborted|ECONN|\b(429|50[0234])\b|server error|already known|already been processed|nonce/i.test(raw)) return "";
  if (!P.broadcast || /block ?height exceeded|blockhash not found|transaction expired|TransactionExpired/i.test(raw)) return "Not sent. Nothing left your Wallet.";
  return /revert|CALL_EXCEPTION|InstructionError|custom program|instruction \d+ failed|status.{0,4}fail/i.test(raw) ? "Not sent. Only the network fee was used." : ""; };
const ntActivity = () => { if (S.panel && !atTab()) closePanel(); if (S.panel?.p !== "hist") openPanel("hist"); };

// Not enough of the network's own coin to pay its fee: said plainly, never "try again"
const GAS_RE = /insufficient funds|INSUFFICIENT_FUNDS|insufficient balance for (gas|fee)|gas required exceeds|exceeds (the )?balance|not enough (gas|funds|balance)|intrinsic gas|Not enough balance for this swap|fee payer|insufficient (native|gas)/i;
const gasText = (k = S.net) => { const N = NETS[k] || NETS[S.net]; return `Not enough ${N.unit} on ${N.name} to pay the network fee. Nothing was sent. ${isMain() ? `Add a little ${N.unit} on ${N.name}, or try a smaller amount.` : "Use Receive to get free test coins."}`; };
const errText = (e, k = S.net) => { // k: the network the transaction was on (a swap from Polygon while Solana is selected)
  const raw = String(e?.shortMessage || e?.message || e);
  if (raw === "UNCONFIRMED") return "It was sent, but the network hasn't confirmed it yet. Check Activity in a minute before trying again.";
  if (globalThis.navigator && navigator.onLine === false) return "You're offline. Nothing was sent. Reconnect, then try again.";
  if (GAS_RE.test(raw)) return gasText(k);
  if (/block height exceeded|blockhash not found|transaction expired|TransactionExpired/i.test(raw)) return "This took too long to reach the network, so it expired and nothing was sent. Try again.";
  if (/slippage|price (impact|moved)|0x1771|SlippageToleranceExceeded|Too little received|INSUFFICIENT_OUTPUT_AMOUNT/i.test(raw)) return "The price moved before the swap went through, so nothing was swapped. Get a new quote and try again.";
  if (/429|too many requests|rate.?limit/i.test(raw)) return `The ${isMain() ? "" : "test "}network is getting too many requests right now. Wait a few seconds, then try again.`;
  if (/failed to fetch|fetch failed|networkerror|network error|load failed|timed? ?out|ECONN|\b50[234]\b|server error/i.test(raw)) return `The ${isMain() ? "" : "test "}network is busy right now. Check Activity in a minute, and try again if it didn't go through.`;
  if (/user rejected|user denied|rejected the request|cancell?ed by (the )?user|NotAllowedError/i.test(raw)) return "Cancelled. Nothing was sent.";
  if (/nonce too low|replacement (transaction )?underpriced|already known|nonce has already been used/i.test(raw)) return "Your last transaction is still going through. Wait a minute, then try again.";
  if (/no record of a prior credit|AccountNotFound|insufficient lamports|attempt to debit an account but found no record/i.test(raw)) return `Your Wallet needs a little ${NETS[S.net].unit} to pay the network fee. ${isMain() ? "Use Receive to add some." : "Use Receive to get free test coins."}`;
  if (/max fee per gas less than block base fee|fee too low|underpriced|intrinsic gas too low/i.test(raw)) return "The network fee went up while you were confirming. Try again: Ecrin will use the new fee.";
  if (/invalid address|bad address checksum|invalid public key|Invalid public key input/i.test(raw)) return "That address doesn't look right for this network. Check it and paste it again.";
  if (NTF_TECH.test(raw) && !/0x[0-9a-fA-F]{40,}|code=|reason=/.test(raw) || /is not an object|is not iterable/.test(raw)) { reportMessage(`unexplained error: ${raw}`); return "Something went wrong and nothing was sent. Try again in a moment."; }
  let m; try { m = ENG?.explain?.(e)?.message || raw; } catch (_) { m = raw; }
  // Anything still technical (codes, JSON, hex, stack traces) never reaches the screen: say what happened, plainly.
  if (/execution reverted|CALL_EXCEPTION|reverted|custom program error|instruction error/i.test(m) && m === raw) return "The network refused this transaction, so nothing was sent. Check the amount and your Safe's rules, then try again.";
  if (m === raw && (/[{}\[\]]|0x[0-9a-f]{12,}|code[=:]|Error:|at .+\(/i.test(m) || m.length > 140)) { console.warn("unexplained error", raw); reportMessage(`unexplained error: ${raw}`); return "Something went wrong and nothing was sent. Try again in a moment."; }
  return m.length > 160 ? m.slice(0, 157) + "…" : m;
};

const actKey = () => `act:${S.net}:${ENG?.address || ""}`;
async function readActivity() { const k = actKey(), o = await local.get(k); return o[k] || []; }
async function logActivity(e) { const k = actKey(), list = await readActivity(); await local.set({ [k]: [{ at: Date.now(), ...e }, ...list].slice(0, 60) }); }

async function txRun(fn, after, log) {
  if (S.upd?.must) return toast("A security update is required before you can send. Update Ecrin Wallet first.", "err");
  const P = S.panel; P.step = "sending"; P.sig = null; P.broadcast = false; if (log?.a) ntName(P, P.kind === "reclaimW" ? "reclaimW" : log.t, amtOn(log.n, log.a), unitOfA(log.a), S.net); else ntName(P, log?.t || "", "", "", S.net); motionStart(P, STEPS(NETS[S.net], log?.t === "protect" ? "In your Safe" : log?.t === "withdraw" ? "Withdrawal started" : log?.t === "stake" ? "Staked" : log?.t === "unstake" ? "Unstaking" : log?.t === "reclaim" ? "Back in your Safe" : "Confirmed")); renderPanel();
  try { S.lastTx = Date.now(); const sig = await fn(); S.lastTx = Date.now(); P.sig = typeof sig === "string" ? sig : P.sig; motionEnd(P); await after?.(); if (log) await logActivity({ ...log, sig: P.sig }); P.step = "done"; haptic("success");
    // Show it done now and move the numbers on screen at once; the network's own numbers replace them a moment later.
    if (log && S.bal && (log.t === "send" || log.t === "protect") && log.n && !isTokA(log.a)) { const k = log.a === "usdc" ? "usdc" : "native"; S.bal = { ...S.bal, [k]: Math.max(0, Number(S.bal[k] || 0) - Number(log.n)), ...(k === "usdc" ? { usdcRaw: undefined } : {}) }; }
    if (S.panel === P) renderPanel(); else txNote(P, "ok");
    refresh().then(() => { loadActivity(); return loadAll(); }).then(() => { if (log?.t === "protect" && S.panel === P) { P.totOk = true; bgDraw("panel", () => S.panel === P && renderPanel()); } }); return; }
  catch (e) {
    console.warn(e); txEvents.sent = null;
    // Sent but not confirmed yet: never offer the form again (a second tap would send twice). Back to where it started.
    txNote(P, "off");
    if (String(e?.message) === "UNCONFIRMED") { if (S.panel === P) closePanel(); toast(errText(e), "warn"); refresh().then(() => { loadActivity(); loadAll(); }); return; }
    P.mo = null; P.step = "form"; toast(errText(e), "err");
  }
  if (S.panel === P) renderPanel(true);
}

/** Addresses you already trust on this kind of network: sent to before (on any network of the same family: an
 *  Ethereum address is the same on Base), your contacts, your own accounts. */
async function trustedAddrs() {
  const N = NETS[S.net], f = N.fam, { sent = {} } = await local.get("sent");
  const fromSent = Object.keys(sent).map((k) => { const i = k.indexOf(":"); return [k.slice(0, i), k.slice(i + 1)]; }).filter(([k]) => NETS[k]?.fam === f).map(([, a]) => a);
  return [...fromSent, ...Object.keys(S.book?.[f] || {}), ...ownAccts().map((o) => o.addr), String(ENG?.address || "")].filter(Boolean);
}
async function knownDest(to) {
  const ci = ["evm", "sui"].includes(NETS[S.net].fam), n = (a) => (ci ? String(a).toLowerCase() : String(a)).trim();
  const t = n(to); return (await trustedAddrs()).some((a) => n(a) === t);
}
/** Address poisoning: scammers send dust from an address that starts and ends like one you use, hoping you copy it
 *  from your history. Returns the real address it imitates (from your past sends, contacts or own accounts), or null. */
async function lookalikeOf(to) {
  const N = NETS[S.net], ci = N.fam === "evm" || N.fam === "sui", norm = (a) => { const x = String(a || "").trim().replace(/^0x/i, ""); return ci ? x.toLowerCase() : x; };
  const t = norm(to); if (t.length < 20) return null;
  const known = await trustedAddrs();
  for (const k of known) { const n = norm(k); if (n && n !== t && n.length === t.length && n.slice(0, 4) === t.slice(0, 4) && n.slice(-4) === t.slice(-4)) return k; }
  return null;
}
const lookalikeNote = (P) => P.lookalike ? `<div class="note bad-n">${I.shield}<span><b>Careful: this is not the address you used before.</b> It starts and ends like ${esc(short(P.lookalike))}, but the middle is different. Scammers create look-alike addresses to trick you. Check every character, or pick the address from your contacts.</span></div>` : "";
async function rememberDest(to) { const { sent = {} } = await local.get("sent"); sent[`${S.net}:${to}`] = Date.now(); await local.set({ sent }); }

async function useNet(n) {
  if (!n || n === S.net) return;
  S.net = n; await local.set({ net: S.net }); S.bal = null; S.vault = undefined; ENG = null; S.drawChart = true;
  await eng(); loadActivity(); await refresh(); loadSeries();
}

async function saveAccts() { await local.set({ accts: S.accts }); }
/** Restoring a wallet, or Settings → Accounts → Find: add every account of your phrase that has activity. */
async function discoverMain(manual = false) {
  if (globalThis.ECRIN_DEMO || !PHRASE || S.discovering) return; S.discovering = true; if (S.panel?.p === "accts") renderPanel();
  if (manual) toast("Looking for accounts with activity…");
  try {
    const have = new Set((S.accts || DEF_ACCTS).filter((a) => a.kind === "hd").map((a) => a.i));
    const found = await usedIndexes(PHRASE, { web3, ethers, main: "both", onStep: (k) => { S.discoverAt = k; if (S.panel?.p === "accts") renderPanel(); } });
    const add = found.filter((k) => !have.has(k));
    if (add.length) {
      const n = (S.accts || DEF_ACCTS).length;
      S.accts = [...(S.accts || DEF_ACCTS), ...add.map((k, j) => ({ id: "hd" + k, kind: "hd", i: k, name: `Account ${k + 1}`, c: (n + j) % COLORS.length }))];
      await saveAccts(); toast(`Found ${add.length} more account${add.length > 1 ? "s" : ""} with activity${found.incomplete ? ". Some networks didn't answer: you can search again in Settings → Accounts." : ""}`, "win");
    } else if (found.incomplete && manual) toast("Couldn't check every network. Try again in a minute.", "err");
    else if (manual) toast("No other accounts with activity on this phrase.");
    // after an import (automatic), no red error: Settings → Accounts shows a quiet note and the button to search again
    S.discIncomplete = !!found.incomplete;
  } catch (_) { if (manual) toast("Couldn't check right now. Try again in a minute.", "err"); }
  S.discovering = false; S.discoverAt = 0; if (S.panel?.p === "accts") renderPanel(); else render();
}
/** The swap ids of a coin from the coin list (one per network Ecrin swaps on), learning each token's details. */
async function brIdsOf(c) {
  const ids = [];
  for (const [k, [addr, dec]] of Object.entries(c.on || {})) {
    if (!BR_TOKNETS.includes(k) || !brNetOk(k)) continue;
    const id = brTokId(k, addr);
    if (brIsTok(id)) {
      const d = Number.isInteger(dec) ? dec : await tokDec(k, addr).catch(() => null); if (!Number.isInteger(d)) continue;
      brRemember(id, { sym: c.s, name: c.n, dec: d, logo: c.l || "", px: c.p || null, ck: c.s.toUpperCase() });
      S.brAdd = [...new Set([...(S.brAdd || []), id])];
    }
    ids.push(id);
  }
  return ids;
}
/** Swap opened from a coin's page: the coin goes in "You get" (on the network you already use most), "You pay" is your
 *  biggest other holding. A coin Ecrin can't swap to opens Swap as usual. */
async function swapToCoin(T) {
  const sym = String(T.u || "").toUpperCase(), pref = (k) => [S.net && `${S.net}m`, S.net, "basem", "arbm", "solm", "ethm", "opm", "polm", "bnbm", "avaxm", "hypem"].indexOf(k);
  let ids = bxCoins(brAssets()).get(sym) || [];
  if (!ids.length) {
    const ix = await coinIndex(), nm = String(T.name || "").toLowerCase();
    const c = ix.filter((x) => x.s.toUpperCase() === sym).sort((x, y) => (y.n.toLowerCase() === nm) - (x.n.toLowerCase() === nm) || Object.keys(y.on).length - Object.keys(x.on).length)[0];
    if (c) ids = await brIdsOf(c).catch(() => []);
  }
  const held = (id) => brHeld(id) * (brPx(id) || 0);
  const ta = [...ids].sort((x, y) => (brK(y) === T.sel) - (brK(x) === T.sel) || held(y) - held(x) || (pref(brK(x)) + 1 || 99) - (pref(brK(y)) + 1 || 99))[0];
  openPanel("swap", ta ? { ta } : {});
  if (!ta || S.panel?.p !== "bridge") return;
  const P = S.panel, all = brAssets(), mine = new Set(ids);
  P.fa = [...all].filter((x) => !mine.has(x) && brGrp(x) !== brGrp(ta)).sort((x, y) => held(y) - held(x))[0] || P.fa;
  if (ids.length) bxPrices(ids);
  renderPanel(); bridgeQuoteSoon?.(0);
}
const actions = {
  "tb-home": () => { if (S.panel) return closePanel(); $("#root").scrollTo({ top: 0, behavior: "smooth" }); },
  "bx-more": () => { const P = S.panel; if (!P) return; P.qOpen = !P.qOpen; renderPanel(); },
  "tb-go": (el) => openTab(el.dataset.p),
  speed: async (el) => { const P = S.panel; P.speed = el.dataset.v; haptic("select"); patchPanel(); try { const e = await eng(); P.reserve = await e.reserve(P.asset, P.speed); renderPanel(); } catch (_) {} },
  palert: async (el) => { S.palerts = { ...(S.palerts || {}), [el.dataset.cg]: Number(el.dataset.v) }; await local.set({ palerts: S.palerts }); paSyncMove(el.dataset.cg, Number(el.dataset.v)); renderPanel(); checkPriceAlerts(); },
  "palert-notify": async () => {
    try { await Notification.requestPermission(); } catch (_) {}
    // the coins already set now also reach this phone with Ecrin closed
    if (window.Notification?.permission === "granted") for (const [cg, v] of Object.entries(S.palerts || {})) if (v) await paSyncMove(cg, v);
    renderPanel();
  },
  // Request opens on a coin you hold (the biggest), not on whatever network happens to be selected.
  "home-req": async () => {
    const best = worth().items.filter((i) => i.chq > 0 && !NETS[i.k]?.test === isMain()).sort((x, y) => (y.usd || 0) - (x.usd || 0))[0];
    if (best && best.k !== S.net) await useNet(best.k);
    openPanel("payreq", { a: best?.a || "native" });
  },
  payreq: () => { const a = S.panel?.asset || "native"; S.panel = null; $("#panel").innerHTML = ""; openPanel("payreq", { a }); },
  "copy-req": async (el) => { const P = S.panel; try { await navigator.clipboard.writeText(payLink(S.net, P.asset || "native", Number(P.amount) > 0 ? P.amount : "", P.label || "")); if (!copied(el, "Link copied")) copyNote("", "Payment link copied"); } catch (_) { toast("Couldn't copy", "err"); } },
  "share-req": async () => { const P = S.panel; try { await navigator.share({ text: payLink(S.net, P.asset || "native", Number(P.amount) > 0 ? P.amount : "", P.label || "") }); } catch (_) {} },
  "wc-paste": () => { const v = ($("#panel [data-wcuri]")?.value || "").trim(); if (!/^wc:/i.test(v)) return toast("Paste the WalletConnect link that starts with wc:", "err"); wcPair(v); },
  "wc-link": () => { S.panel.paste = true; renderPanel(); $("#panel [data-wcuri]")?.focus(); },
  "dapp-off": async (el) => { if (el.disabled) return; el.disabled = true; try { await dappOff(el.dataset.o); } catch (_) { el.disabled = false; return toast("Couldn't disconnect. Check your connection and try again.", "err"); } S.dapps = (S.dapps || []).filter((d) => d.id !== el.dataset.o); toast("Disconnected", "win"); goBack(); loadDapps(); },
  "dapps-off": async () => {
    const L = S.dapps || []; if (!L.length || !(await ask("They won't see your address or be able to ask you for anything until you connect again.", { title: "Disconnect every app?", ok: "Disconnect all", danger: true }))) return;
    let left = 0; for (const d of L) try { await dappOff(d.id); } catch (_) { left++; }
    toast(left ? "Some apps couldn't be disconnected. Check your connection and try again." : "Disconnected", left ? "err" : "win"); loadDapps();
  },
  scan: async () => {
    // Phone app: read an address from a QR code with the camera. Nothing leaves the phone.
    const ov = document.createElement("div"); ov.className = "scan-ov"; ov.innerHTML = `<video playsinline muted></video><div class="scan-box"></div><p>Point at a QR code</p><button class="btn">Cancel</button>`; (document.querySelector(".device") || document.body).append(ov);
    let stream, raf, stop = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); ov.remove(); };
    ov.querySelector("button").onclick = stop;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const v = ov.querySelector("video"); v.srcObject = stream; await v.play();
      const { default: jsQR } = await import("jsqr"), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
      const tick = () => {
        if (v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0); const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          if (r?.data) { stop(); haptic("success"); onScanned(r.data.trim()); return; } }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (_) { stop(); toast("Allow the camera to scan a QR code.", "err"); }
  },
  txd: (el) => openPanel("txd", { i: el.dataset.i }),
  ptx: (el) => openPanel("ptx", { h: el.dataset.h }),
  "txd-save": async (el) => { const n = await askName("Add to contacts"); if (!n) return; const f = el.dataset.f; S.book[f] = { ...(S.book[f] || {}), [el.dataset.a]: n }; await local.set({ book: S.book }); toast(`Saved as ${n}`, "win"); renderPanel(); },
  "ct-add": async () => {
    const n = ($("[data-ctname]")?.value || "").trim(), a = ($("[data-ctaddr]")?.value || "").trim(), f = famOfAddr(a);
    S.panel.n = n; S.panel.a = a;
    if (!n) return toast("Give the contact a name.", "err"); if (!f) return toast("That isn't a Solana, Ethereum, Tron or Sui address.", "err");
    S.book[f] = { ...(S.book[f] || {}), [a]: n }; await local.set({ book: S.book }); S.panel.n = S.panel.a = ""; toast(`${n} added`, "win"); renderPanel();
  },
  "ct-del": async (el) => { const f = el.dataset.f, a = el.dataset.a, n = S.book?.[f]?.[a]; if (!(await ask(`Delete ${n} from your contacts?`, { ok: "Delete", danger: true }))) return; delete S.book[f][a]; await local.set({ book: S.book }); renderPanel(); },
  report: async () => { S.stats = (await local.get("stats")).stats || {}; await loadActivity(); openPanel("report", { month: monthKey() }); },
  "rp-m": (el) => { if (!el.dataset.v) return; S.panel.month = el.dataset.v; renderPanel(); },
  "reveal-bio": async () => { try { const words = await bioUnlock(S.bio); S.panel.words = S.panel.p === "backup" ? normalize(words) : await phraseOfOpenWallet(normalize(words)); renderPanel(); } catch (e) { toast(`${bioName()} didn't work. Use your password.`, "err"); } },
  cur: async (el) => { S.cur = el.dataset.v; await local.set({ cur: S.cur }); await loadFx(); toast(S.cur === "USD" || S.fx?.[S.cur] ? `Showing ${S.cur}` : `Couldn't get today's ${S.cur} rate. Showing USD until it loads.`, S.cur === "USD" || S.fx?.[S.cur] ? "win" : ""); renderPanel(); render(); },
  lang: async (el) => { S.lang = el.dataset.v; document.documentElement.lang = S.lang; await local.set({ lang: S.lang }); render(); renderPanel(); },
  "tour-go": (el) => { const i = Number(el.dataset.v), now = S.tour || 0; if (S.tour == null || S.tour >= TOUR.length || i === now) return; S.tourDir = i > now ? "fwd" : "back"; S.tour = i; render(); },
  "tour-prev": () => { if (S.tour > 0) { S.tour--; S.tourDir = "back"; render(); } },
  // After the slides (or Skip): straight to create or import. No questions first.
  "tour-next": () => { S.tourDir = "fwd"; S.tour = (S.tour || 0) + 1; if (S.tour >= TOUR.length) local.set({ toured: true }); render(); },
  "tour-skip": () => { S.tour = TOUR.length; local.set({ toured: true }); render(); },
  goal: async (el) => { const v = el.dataset.v; S.askGoal = false; if (v !== "skip") { S.goal = v; await local.set({ goal: v }); } render(); },
  guard: async (el) => {
    const G = S.guard, k = el.dataset.k, v = Number(el.dataset.v);
    if (k === "daily" && G.daily && (v === 0 || v > G.daily)) { G.pend = { v, at: Date.now() + 86400_000 }; toast("Raising the limit takes 24 hours. Lowering is instant.", "win"); }
    else { G[k] = v; if (k === "daily") delete G.pend; }
    await saveGuard(); renderPanel(); render();
  },
  "freeze-now": async (el) => {
    const safes = (S.all || []).filter((r) => r.v);
    if (!safes.length) return toast("Set up your Safe first: there's nothing to freeze yet.", "err");
    if (!(await ask("Nothing can leave your Safe on any network for 24 hours, including withdrawals already waiting. Rule changes still waiting are cancelled. A freeze can't be ended early.", { title: "Freeze your Safe?", ok: "Freeze for 24 hours", danger: true }))) return;
    el.disabled = true; el.classList.add("busy");
    try { const all = await applyEverywhere([["all", { kind: "SetLockedUntil", value: now() + 86400 + 120 }]]); if (all) { await logActivity({ t: "freeze" }); toast("Frozen for 24 hours on every network", "win"); } } // otherwise its own message says where
    catch (e) { toast(errText(e), "err"); }
    el.disabled = false; el.classList.remove("busy");
  },
  revoke: async (el) => {
    const P = S.panel, { dev } = await local.get("dev");
    const item = el.dataset.f === "sol" ? P.sol.find((t) => t.acct === el.dataset.acct) : P.evm[Number(el.dataset.i)];
    if (!item) return;
    el.disabled = true; el.innerHTML = `<i class="spin"></i>`;
    try {
      const e = engine({ web3, ethers, acct: ACCT, net: item.k, dev: dev || {} });
      const sig = await e.revoke(item);
      const k = `act:${item.k}:${e.address}`, o = await local.get(k); await local.set({ [k]: [{ at: Date.now(), t: "revoke", site: item.origin || "", sig: typeof sig === "string" ? sig : null }, ...(o[k] || [])].slice(0, 60) });
      toast("Permission removed", "win"); await loadExtras(dev); P.ready = false; renderPanel(); loadPerms();
    } catch (err) { el.disabled = false; el.textContent = trText("Revoke", S.lang); toast(errText(err), "err"); }
  },
  perms: () => { openPanel("perms"); loadPerms(); },
  xtok: (el) => { const t = (S.extra || []).find((x) => x.mint === el.dataset.m && x.k === el.dataset.n);
    // Any token held on a real network (Chainlink, ARB...) gets the same page as the main coins; NFTs and test tokens keep the plain one.
    if (!t || t.nft) return openPanel("xtok", { m: el.dataset.m, n: el.dataset.n }); // collectibles keep their own page
    openTokPage(t); },
  nft: (el) => { const t = (S.extra || []).find((x) => x.mint === el.dataset.m); if (t) openPanel("nft", { m: t.mint, n: t.k }); },
  "tog-hidden": () => { S.showHid = !S.showHid; render(); },
  "tok-pref": async (el) => {
    const t = (S.extra || []).find((x) => x.mint === el.dataset.m); if (!t) return;
    S.tokPref = { ...S.tokPref, [t.mint]: tokHidden(t) ? "show" : "hide" }; await local.set({ tokPref: S.tokPref });
    toast(tokHidden(t) ? "Hidden from your list" : "Shown in your list"); renderPanel(); render();
  },
  dd: () => { S.panel.dd = !S.panel.dd; renderPanel(); },
  "dd-pick": (el) => { S.panel.net = el.dataset.n; S.panel.dd = false; S.panel.lastKey = null; S.panel.sKey = null; S.panel.res = null; S.panel.info = null; renderPanel(); previewTok(); },
  "tok-pick": (el) => { const P = S.panel, t = (P.res || []).find((x) => x.address === el.dataset.a); if (!t) return;
    P.picked = t; P.addr = t.address; const inp = $("#panel [data-taddr]"); if (inp) inp.value = t.address; previewTok(); },
  "tok-add": async () => {
    const P = S.panel, evm = netKeys().filter((n) => NETS[n].fam === "evm"), k = evm.includes(P.net) ? P.net : evm.includes(S.net) ? S.net : evm[0];
    if (!P.info?.symbol) return toast("Pick a token or paste its contract address first.", "err");
    P.busy = true; P.net = k; renderPanel();
    try {
      const { dev } = await local.get("dev");
      const info = P.info;
      const list = S.tokList[k] || [], same = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
      if (same(info.mint, NETS[k].usdc)) throw new Error(`USDC is already in your wallet on ${NETS[k].name}.`);
      if (list.some((t) => same(t.mint, info.mint))) throw new Error("You already follow this token.");
      S.tokList = { ...S.tokList, [k]: [...list, info] }; await local.set({ tokList: S.tokList });
      toast(`${info.symbol} added`); closePanel(); loadExtras(dev);
    } catch (e) { S.panel.busy = false; renderPanel(); toast(/already (follow|in your wallet)/.test(e.message) ? e.message : "Couldn't read a token at that address on this network.", "err"); }
  },
  xsend: async () => {
    const P = S.panel, t = (S.extra || []).find((x) => x.mint === P.m && x.k === P.n);
    P.to = ($("[data-xto]")?.value || "").trim(); P.amount = numIn($("[data-xamt]")?.value);
    const { dev } = await local.get("dev"); const e = engine({ web3, ethers, acct: ACCT, net: t.k, dev: dev || {} });
    if (!e.isAddress(P.to)) return toast(`That isn't a ${NETS[t.k].name} address.`, "err");
    const v = Number(P.amount); if (!(v > 0) || !/^\d*\.?\d*$/.test(P.amount)) return toast("Enter an amount.", "err");
    const [w, f = ""] = P.amount.split("."); if (f.length > t.dec) return toast(`This token has ${t.dec} decimals at most.`, "err");
    const raw = BigInt(w || "0") * 10n ** BigInt(t.dec) + BigInt((f + "0".repeat(t.dec)).slice(0, t.dec) || "0");
    if (raw > BigInt(t.raw)) return toast("You don't have that much.", "err");
    P.raw = String(raw); P.newTo = !(await knownDest(P.to)); P.lookalike = P.newTo ? await lookalikeOf(P.to) : null; P.step = "review"; renderPanel();
  },
  "x-back": () => { S.panel.step = "form"; renderPanel(); },
  "acct-switch": (el) => el.dataset.id === S.sel ? closePanel() : switchAccount(el.dataset.id),
  "acct-edit": (el) => { const a = (S.accts || DEF_ACCTS).find((x) => x.id === el.dataset.id); if (!a) return;
    openPanel("acctEdit", { id: a.id, draft: { name: a.name, logo: a.logo ? { ...a.logo } : null } }); },
  "ae-mark": (el) => { const P = S.panel, k = el.dataset.v, was = P.draft.logo;
    P.draft.logo = k === "ecrin" ? { s: "ecrin" } : { s: k, t: was && !LEGACY_LOGOS.has(was.s) && was.t ? was.t : "slate" };
    patchPanel(); settleAe(); },
  "ae-tint": (el) => { const P = S.panel, lg = P.draft.logo; if (!lg || !(MARK_D[lg.s] || lg.s === "initial")) return;
    P.draft.logo = { ...lg, t: el.dataset.v }; patchPanel(); settleAe(); },
  "ae-save": async () => {
    const P = S.panel, name = ($("[data-ae-name]")?.value ?? P.draft.name).normalize("NFC").trim().slice(0, 24); if (!name) return toast("Give the account a name.", "err");
    const lg = P.draft.logo;
    S.accts = (S.accts || DEF_ACCTS).map((a) => (a.id === P.id ? { ...a, name, ...(lg ? { logo: lg } : {}) } : a));
    await saveAccts(); haptic("light"); goBack(); render();
  },
  "acct-remove": async (el) => {
    const a = S.accts.find((x) => x.id === el.dataset.id); if (!a) return;
    if (a.kind === "key" && !(await ask(`Its coins stay on the blockchain, but you'll need its private key to get them back.`, { title: `Remove ${acNm(a.name)}?`, ok: "Remove", danger: true }))) return;
    if (a.kind === "phrase" && !(await ask(`Its coins stay on the blockchain, but you'll need its own recovery phrase to get them back.`, { title: `Remove ${acNm(a.name)}?`, ok: "Remove", danger: true }))) return;
    S.accts = S.accts.filter((x) => x.id !== a.id); await saveAccts(); await local.set({ recvWallets: [] }); recvSoon(); // its arrivals aren't announced any more
    if (a.kind === "key" || a.kind === "phrase") { const st = await local.get("keysBox"); const m = await openKeys(st.keysBox, PHRASE).catch(() => ({})); delete m[a.id]; await local.set({ keysBox: await sealKeys(m, PHRASE) }); }
    if (a.id === S.sel) return switchAccount(S.accts[0].id);
    if (S.panel?.p === "acctEdit") return goBack(); // removed from its own editor: back to Accounts
    S.panel.edit = null; renderPanel();
  },
  "acct-discover": () => discoverMain(true),
  "acct-add": async () => {
    const used = (S.accts || DEF_ACCTS).filter((a) => a.kind === "hd").map((a) => a.i), i = Math.max(...used) + 1;
    if (i > 49) return toast("That's the most accounts one phrase can hold here.", "err");
    const n = (S.accts || DEF_ACCTS).length;
    S.accts = [...(S.accts || DEF_ACCTS), { id: "hd" + i, kind: "hd", i, name: `Account ${i + 1}`, c: n % COLORS.length }];
    await saveAccts(); toast(`Account ${i + 1} added`); switchAccount("hd" + i);
  },
  "acct-move": async (el) => {
    const list = [...(S.accts || DEF_ACCTS)], i = list.findIndex((a) => a.id === el.dataset.id), j = i + Number(el.dataset.d);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; S.accts = list; await saveAccts(); haptic("light"); patchPanel();
  },
  "open-in": async (el) => {
    const v = el.dataset.v; if (v === openIn(S.openIn)) return; S.openIn = v; haptic("select"); renderPanel();
    await local.set({ openIn: v }); try { await applyOpenIn(v); } catch (_) { return toast("Your version of Chrome doesn't have the side panel yet. Update Chrome to use it.", "err"); }
    toast({ side: "Ecrin now opens in the side panel", full: "Ecrin now opens full screen", popup: "Ecrin now opens as a popup" }[v], "win");
  },
  "open-side": async () => { if (!(await openSide())) toast("Click the Ecrin icon in your toolbar to open it.", "win"); },
  // The dimmed part behind a side panel (or Escape): back to the page underneath, never past a step that must finish.
  "dw-out": () => {
    const P = S.panel; if (!P) return; if (P.step === "sending") return goBack();
    if (deskPlace(P)) return closePanel();
    const st = S.pstack || [], i = st.findLastIndex((x) => deskPlace(x)); if (i < 0) return closePanel();
    const done = P.step === "done"; S.panel = st[i]; S.pstack = st.slice(0, i); if (S.earnNet != null) earnLeave(); if (done) loadAll(); renderPanel();
  },
  "set-nav": (el) => { const first = !S.panel; keepTab(); S.pstack = []; S.panel = { p: el.dataset.p, step: "form", asset: "native", amount: "", to: "" }; renderPanel(first); },
  "pa-open": () => { const P = S.panel; P.paOpen = !P.paOpen; haptic("select"); patchPanel(); },
  "pa-dir": (el) => { const P = S.panel; P.paDir = el.dataset.v; P.paPrice = undefined; patchPanel(); },
  "pa-set": async () => {
    const P = S.panel, price = Number(numIn($("#panel [data-pa-price]")?.value)), dir = P.paDir || "above", cg = P.cg;
    if (!(price > 0)) return toast("Enter a price above zero.", "err");
    P.paPrice = String(price); P.paBusy = true; patchPanel();
    try {
      const sub = await pushSub(); (await navigator.serviceWorker.ready).active?.postMessage({ type: "ecrin-open", app: "wallet" }); // a tap opens the wallet
      const r = await fetch("/api/price-alert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON(), lang: S.lang, cg, dir, price }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Price alerts aren't available right now. Try again in a minute.");
      S.pxAl = [...(S.pxAl || []).filter((a) => !(a.cg === cg && a.dir === dir && a.price === price)), { cg, dir, price }];
      P.paPrice = undefined; haptic("light"); toast(`We'll tell you when ${P.u} goes ${dir} ${S.lang === "fr" ? `${price.toLocaleString("fr-CA")}\u00a0$` : `$${price.toLocaleString("en-US")}`}.`, "win");
    } catch (e) { toast(e.message, "err"); }
    P.paBusy = false; patchPanel();
  },
  "pa-del": async (el) => {
    const cg = S.panel.cg, dir = el.dataset.dir, price = Number(el.dataset.price);
    try { const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
      if (sub) await fetch("/api/price-alert/remove", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, cg, dir, price }) }); } catch (_) {}
    S.pxAl = (S.pxAl || []).filter((a) => !(a.cg === cg && a.dir === dir && a.price === price)); haptic("light"); patchPanel();
  },
  "peek-small": () => { S.peekSmall = !S.peekSmall; haptic("select"); render(); },
  "imp-mode": (el) => { S.panel.mode = el.dataset.v; renderPanel(); },
  "acct-new-wallet": () => openPanel("acctNew", { mode: "new" }),
  "acct-go": (el) => openPanel("acctNew", { mode: el.dataset.m }),
  "np-step": (el) => { const P = S.panel; P.nm = $("#panel [data-pkname]")?.value ?? P.nm; const v = el.dataset.v;
    if (v === "check" && !P.quiz?.every((x) => x.ok)) { const words = P.ph.split(" "), idx = []; while (idx.length < 3) { const i = Math.floor(Math.random() * 12); if (!idx.includes(i)) idx.push(i); } idx.sort((a, b) => a - b);
      P.quiz = idx.map((i) => { const o = new Set([words[i]]); while (o.size < 6) o.add(WORDS[Math.floor(Math.random() * WORDS.length)]); return { i, ok: false, opts: [...o].sort(() => Math.random() - 0.5) }; }); P.quizErr = false; }
    if (v === "name" && !P.quiz?.every((x) => x.ok)) return; P.st = v; renderPanel(); },
  "np-pick": (el) => { const P = S.panel, q = P.quiz.find((x) => !x.ok); if (!q) return; if (el.dataset.w === P.ph.split(" ")[q.i]) { q.ok = true; P.quizErr = false; } else P.quizErr = true; renderPanel(); },
  "iw-n": (el) => { const P = S.panel; P.wn = Number(el.dataset.n); renderPanel(); },
  "iw-paste": async () => { let t = ""; try { t = await navigator.clipboard.readText(); } catch (_) { return toast("Paste into the first box instead (long-press, then Paste).", "err"); } iwFill(t); },
  "iw-sug": (el) => { const P = S.panel, i = P.iwF ?? 0; P.iw[i] = el.dataset.w; const b = $(`#panel [data-iw="${i}"]`); if (b) b.value = el.dataset.w; $(`#panel [data-iw="${i + 1}"]`)?.focus(); iwPaint(); },
  "iw-next": async () => { const P = S.panel, n = P.wn || 12, raw = normalize(P.iw.slice(0, n).join(" "));
    if (!isPhrase(raw)) return; if (raw === PHRASE) return toast("That's this wallet's own recovery phrase: its accounts are already here (New account).", "err");
    const A0 = deriveAccount(raw, { web3, ethers }, 0); P.found = { raw, pub: A0.evm.address, solPub: A0.sol.publicKey.toBase58() }; P.st = "confirm"; renderPanel(); },
  "pk-paste": async () => { let t = ""; try { t = await navigator.clipboard.readText(); } catch (_) { return toast("Paste into the box instead (long-press, then Paste).", "err"); } const b = $("#panel textarea[data-pk]"); if (b) { b.value = t.trim(); S.panel.pk = b.value; const d = $("#panel [data-pkdet]"); if (d) { d.innerHTML = pkStatus(b.value); translate(d, S.lang); } } },
  "np-reveal": () => { const P = S.panel; P.nm = $("#panel [data-pkname]")?.value || P.nm; P.shown = true; renderPanel(); },
  "acct-import-phrase": async () => {
    const made = S.panel?.mode === "new" && S.panel.ph; if (made && !(S.panel.shown && S.panel.quiz?.every((x) => x.ok))) return;
    const box = null, raw = made ? S.panel.ph : S.panel?.found?.raw || "", name = ($("[data-pkname]")?.value || "").trim().slice(0, 24);
    if (!isPhrase(raw)) return toast("That isn't a valid recovery phrase. Check every word and the order (12 or 24 words).", "err");
    if (raw === PHRASE) return toast("That's this wallet's own recovery phrase: its accounts are already here (Add account).", "err");
    const A0 = deriveAccount(raw, { web3, ethers }, 0), solPub = A0.sol.publicKey.toBase58(), pub = A0.evm.address;
    const list = S.accts || DEF_ACCTS;
    if (list.some((a) => a.kind === "phrase" && (a.pub === pub || a.solPub === solPub)) || list.some((a) => a.kind === "key" && (a.pub === pub || a.pub === solPub))) return toast("This wallet is already in Ecrin Wallet.", "err");
    const id = "p" + Date.now().toString(36);
    const st = await local.get("keysBox"); const m = await openKeys(st.keysBox, PHRASE).catch(() => ({})); m[id] = raw;
    await local.set({ keysBox: await sealKeys(m, PHRASE) });
    const base = name || `Wallet ${list.filter((a) => a.kind === "phrase").length + 2}`;
    S.accts = [...list, { id, kind: "phrase", i: 0, pub, solPub, name: base, c: list.length % COLORS.length }];
    if (box) box.value = "";
    await saveAccts();
    // Like MetaMask and Phantom: every other account under this phrase that has been used comes along.
    let more = [];
    if (!globalThis.ECRIN_DEMO && !made) {
      const btn = $("#panel [data-act='acct-import-phrase']"); if (btn) { btn.disabled = true; btn.innerHTML = `<i class="spin"></i>Looking for accounts with activity…`; }
      more = await usedIndexes(raw, { web3, ethers, main: "both", onStep: (k) => { if (btn) btn.innerHTML = `<i class="spin"></i>Checking account ${k + 1}…`; } }).catch(() => []);
      if (more.length) {
        const m2 = await openKeys((await local.get("keysBox")).keysBox, PHRASE).catch(() => ({}));
        const extra = more.map((k, j) => { const A = deriveAccount(raw, { web3, ethers }, k); m2[`${id}_${k}`] = raw; return { id: `${id}_${k}`, kind: "phrase", i: k, pub: A.evm.address, solPub: A.sol.publicKey.toBase58(), name: `${base} ${k + 1}`.slice(0, 24), c: (S.accts.length + j) % COLORS.length }; });
        await local.set({ keysBox: await sealKeys(m2, PHRASE) });
        S.accts = [...S.accts, ...extra]; await saveAccts();
      }
    }
    if (made) { S.wbk = { ...(S.wbk || {}), [id]: { at: Date.now(), done: false } }; await local.set({ wbk: S.wbk }); }
    toast(made ? `${base} created` : more.length ? `Wallet imported, with ${more.length + 1} accounts that have activity` : "Wallet imported"); switchAccount(id);
  },
  "acct-import": async () => {
    const raw = $("[data-pk]")?.value || "", name = ($("[data-pkname]")?.value || "").trim().slice(0, 24);
    let k; try { k = parseKey(raw, { web3, ethers }); } catch (e) { return toast(e.message, "err"); }
    const list = S.accts || DEF_ACCTS;
    if (list.some((a) => a.pub === k.pub) || [ACCT.sol?.publicKey.toBase58(), ACCT.evm?.address].includes(k.pub)) return toast("This account is already in Ecrin Wallet.", "err");
    const id = "k" + Date.now().toString(36);
    const st = await local.get("keysBox"); const m = await openKeys(st.keysBox, PHRASE).catch(() => ({})); m[id] = k.secret;
    await local.set({ keysBox: await sealKeys(m, PHRASE) });
    S.accts = [...list, { id, kind: "key", fam: k.fam, pub: k.pub, name: name || `Imported ${list.filter((a) => a.kind === "key").length + 1}`, c: list.length % COLORS.length }];
    await saveAccts(); $("[data-pk]").value = ""; toast("Account imported"); switchAccount(id);
  },
  "wt-do": async (el) => {
    const P = S.panel, op = el.dataset.op, id = el.dataset.id != null ? Number(el.dataset.id) : null;
    const sure = { freeze: "Freeze this Safe for 72 hours?\n\nNothing can leave it meanwhile. You can do this once a week.", disableRescueKey: "Switch off their rescue key?\n\nDo this only if their paper key was stolen. They can set a new one.", finishClaim: "Take this Safe over?\n\nIt moves to this wallet with its rules." }[op];
    if (sure && !yesNo(sure)) return;
    P.busy = true; renderPanel();
    try { const e = await v2Eng(P.k), o = e.v2.ops;
      if (op === "finishClaim") await o.finishClaim(P.o, ACCT.evm.address); else if (el.dataset.t) await o[op](P.o, el.dataset.t, id); else if (id != null) await o[op](P.o, id); else await o[op](P.o);
      toast({ freeze: "Safe frozen for 72 hours", cancelWithdrawal: "Withdrawal stopped", cancelTokenWithdrawal: "Withdrawal stopped", cancelChange: "Change stopped", cancelTokenChange: "Change stopped", cancelRescue: "Rescue stopped", cancelClaim: "Claim stopped", disableRescueKey: "Rescue key switched off", startClaim: "Claim started", finishClaim: "The Safe is yours" }[op] || "Done", "win");
      if (op === "finishClaim") { S.people = null; S.all = null; closePanel(); await refresh(); await loadAll(); return render(); }
    } catch (e) { toast(errText(e), "err"); }
    P.busy = false; P.data = null; renderPanel();
  },
  "up-start": async () => {
    const nets = upNets(); if (!nets.length) return;
    if (!yesNo(`${upReal(nets) ? "Move to the new Safe?" : "Upgrade your Safe to Safe v2?"}\n\nEverything in your Safe on ${andList(nets.map((r) => NETS[r.k].name))} starts coming back to your Wallet. It waits your usual delay, and you can cancel the whole time. Then one tap moves it into the new Safe, with your rules.`)) return;
    const me = ACCT.evm.address, done = [], fails = []; let opened = 0, short = 0;
    for (const r of nets) {
      try {
        const e = await v2Eng(r.k), m = r.v.main, rules = { withdrawDelay: m.withdrawDelay, ruleDelay: m.ruleDelay, dailyLimit: m.dailyLimit, trusted: (m.trusted || []).map(String), guardian: m.guardian ? String(m.guardian) : null };
        if (m.available > 0) await e.request("native", me, m.available);
        if (r.v.usdc?.available > 0) await e.request("usdc", me, r.v.usdc.available);
        for (const [ad, t] of Object.entries(r.v.toks || {})) if (rawOf(t, "available") > 0n) await e.request(`tok:${ad}`, me, rawOf(t, "available")); // every other token too
        const v = await e.vault(), mine = (x) => String(x.dest).toLowerCase() === me.toLowerCase();
        const items = [...(v?.main?.withdrawals || []).filter(mine).map((w) => ({ a: "native", id: w.id, n: w.amount, at: w.readyAt })), ...(v?.usdc?.withdrawals || []).filter(mine).map((w) => ({ a: "usdc", id: w.id, n: w.amount, at: w.readyAt })),
          ...Object.entries(v?.toks || {}).flatMap(([ad, t]) => (t.withdrawals || []).filter(mine).map((w) => ({ a: `tok:${ad}`, id: w.id, n: String(w.raw ?? w.amount), at: w.readyAt })))]; // token amounts kept exact, as text
        if (!items.length) { // an empty Safe has nothing to wait for: open the new one now, with the same rules
          e.useNew(); if (!(await e.vault())) await e.createVault(rules.withdrawDelay > 86400 ? "strong" : "gentle"); short += await carryRules(e, rules) || 0; opened++; continue;
        }
        done.push({ k: r.k, owner: me, items, readyAt: Math.max(...items.map((x) => x.at)), rules });
      } catch (e) { fails.push(`${NETS[r.k].name}: ${errText(e)}`); }
    }
    if (done.length) { S.upgrades = [...(S.upgrades || []).filter((u) => !done.some((d) => d.k === u.k && d.owner === u.owner)), ...done]; await local.set({ upgrades: S.upgrades }); toast("Upgrade started. Your coins wait your usual delay, then move to your new Safe.", "win"); }
    if (opened && !done.length) toast(short ? UP_SHORT : "Your new Safe is open, with your rules.", "win");
    if (fails.length) toast(fails[0], "err");
    S.all = null; await refresh(); await loadAll(); renderPanel();
  },
  "up-cancel": async () => {
    if (!yesNo("Cancel the upgrade?\n\nEverything stays in your current Safe.")) return;
    const fails = [];
    for (const u of upsHere()) { try { const e = await v2Eng(u.k); for (const x of u.items) await e.cancel(x.a, x.id); } catch (e) { fails.push(`${NETS[u.k].name}: ${errText(e)}`); } }
    S.upgrades = (S.upgrades || []).filter((u) => !upsHere().includes(u)); await local.set({ upgrades: S.upgrades });
    toast(fails[0] || "Upgrade cancelled. Everything stays in your Safe.", fails.length ? "err" : "win");
    S.all = null; await refresh(); await loadAll(); renderPanel();
  },
  "up-finish": async (el) => {
    el.disabled = true; const fails = [], moved = []; let short = 0;
    for (const u of upsHere()) {
      try {
        const e = await v2Eng(u.k);
        // 1. out of the v1 Safe, into your Wallet (skipping any you already released with the withdrawal card's Release)
        const v1 = await e.vault(), left = (a) => new Set((safeSide(a, v1)?.withdrawals || []).map((w) => w.id));
        for (const x of u.items) if (left(x.a).has(x.id)) await e.execute(x.a, x.id);
        e.useNew();                                                       // 2. from here on: the newest contract
        if (!(await e.vault())) await e.createVault(u.rules.withdrawDelay > 86400 ? "strong" : "gentle");
        const nat = u.items.filter((x) => x.a === "native").reduce((s, x) => s + x.n, 0), usd = u.items.filter((x) => x.a === "usdc").reduce((s, x) => s + x.n, 0);
        // (what already went in is remembered: finishing again after a failed step never puts the same coins in twice)
        const put = async (a, go) => { if (u.put?.includes(a)) return; await go(); u.put = [...(u.put || []), a]; await local.set({ upgrades: S.upgrades }); };
        const fee = await e.reserve("native");
        if (nat - fee > 0) await put("native", () => e.protect("native", nat - fee)); // 3. into the new Safe (keeping a little for fees)
        if (usd > 0) await put("usdc", () => e.protect("usdc", usd));
        // every other token: what came back (a token that keeps a fee on transfers brings back a little less)
        for (const a of [...new Set(u.items.filter((x) => isTokA(x.a)).map((x) => x.a))]) {
          const want = u.items.filter((x) => x.a === a).reduce((s, x) => s + BigInt(x.n), 0n), have = await e.tokWallet(a), n = want < have ? want : have;
          if (n > 0n) await put(a, async () => { await rememberSafeTok(u.k, tokAddrOf(a)); await e.protect(a, n); });
        }
        // 4. your rules come along: stricter ones apply now; trusted addresses wait your rule delay, as always
        short += await carryRules(e, u.rules) || 0;
        moved.push(u);
      } catch (e) { fails.push(`${NETS[u.k].name}: ${errText(e)}`); }
    }
    S.upgrades = (S.upgrades || []).filter((u) => !moved.includes(u)); await local.set({ upgrades: S.upgrades });
    toast(fails[0] || (short ? UP_SHORT : moved.length && moved.every((u) => NETS[u.k].real) ? "Your Safe has moved, with your rules." : "Your Safe is upgraded. Set up your rescue key in Safe settings → People and keys."), fails.length ? "err" : "win");
    S.all = null; await refresh(); await loadAll(); render();
  },
  "tx-speed": (el) => pendingAct(el.dataset.h, "speed"),
  "tx-cancel": (el) => pendingAct(el.dataset.h, "cancel"),
  "own-ping": async (el) => {
    el.disabled = true; let n = 0; const fails = [];
    for (const r of openVaults().filter((x) => x.v?.v2)) { try { const e = await v2Eng(r.k); await e.v2.ops.ping(); n++; } catch (e) { fails.push(`${NETS[r.k].name}: ${errText(e)}`); } }
    if (fails.length) toast(fails[0], "err"); else toast(n ? "Noted. Your heir's count starts again." : "Nothing to do.", "win");
    S.all = null; await loadAll(); renderPanel();
  },
  "rs-stop": async () => {
    const P = S.panel, words = document.querySelector("[data-rs-w]")?.value || "", me = ACCT.evm.address, Z = ethers.ZeroAddress;
    try { RK().root(words); } catch (e) { P.err = e.message; return renderPanel(); }
    P.busy = true; P.err = null; renderPanel(); let n = 0; const fails = [];
    for (const r of openVaults().filter((x) => x.v?.v2 && x.v.roles?.rescueReadyAt)) {
      try { const e = await v2Eng(r.k), v2 = e.v2, roles = await v2.fetch(me);
        const p = await RK().prepare({ words, chainId: v2.chainId, contract: v2.contract, roles, action: 2, digestOf: (next) => v2.digest(me, 2, Z, next) });
        await sendRescue(e, r.k, me, 2, Z, p, async () => !(await v2.fetch(me))?.rescueReadyAt); n++;
      } catch (e) { fails.push(`${NETS[r.k].name}: ${errText(e)}`); }
    }
    P.busy = false;
    if (!n) { P.err = fails[0] || "Nothing to stop."; return renderPanel(); }
    toast("Stopped. Your Safe stays with this wallet.", "win"); S.all = null; closePanel(); await loadAll(); render();
  },
  "rs-find": async () => {
    const P = S.panel, words = document.querySelector("[data-rs-w]")?.value || "";
    try { RK().root(words); } catch (e) { P.err = e.message; return renderPanel(); }
    P.busy = true; P.err = null; renderPanel();
    const found = [];
    for (const k of rescueNets()) {
      try {
        const e = await v2Eng(k), v2 = e.v2; if (!v2) continue;
        const owner = await v2.findOwner(RK().setupFingerprint(words, v2.chainId, v2.contract)); if (!owner) continue;
        if (owner.equals(ACCT.evm.address)) continue;
        const [roles, v] = await Promise.all([v2.fetch(owner), v2.vault(owner)]);
        const seed = RK().netSeed(RK().root(words), v2.chainId, v2.contract);
        if (!roles?.rescueKey || RK().indexOf(seed, roles.rescueKey) < 0) continue; // the key was replaced since
        found.push({ k, owner: String(owner), balance: v?.balance || 0, rescuing: !!roles.rescueReadyAt });
      } catch (_) { /* a network that can't be read now is skipped */ }
    }
    P.busy = false;
    if (!found.length) { P.err = "No Safe uses these words as its rescue key. Check the words, or the Safe may have changed its rescue key since."; return renderPanel(); }
    P.rsWords = words; P.found = found; P.st = "found"; renderPanel();
  },
  "rs-go": async () => {
    const P = S.panel, words = P.rsWords, me = ACCT.evm.address, fails = [], started = [];
    P.busy = true; P.err = null; renderPanel();
    for (const f of P.found.filter((x) => !x.rescuing)) {
      try {
        const e = await v2Eng(f.k), v2 = e.v2, roles = await v2.fetch(f.owner);
        const p = await RK().prepare({ words, chainId: v2.chainId, contract: v2.contract, roles, action: 1, digestOf: (next) => v2.digest(f.owner, 1, me, next) });
        await sendRescue(e, f.k, f.owner, 1, me, p, async () => !!(await v2.fetch(f.owner))?.rescueTo?.equals(me));
        const r = await v2.fetch(f.owner);
        if (!r.rescueTo?.equals(me)) throw new Error("The network refused the move.");
        started.push({ k: f.k, from: f.owner, to: me, at: r.rescueReadyAt });
      } catch (e) { fails.push(`${NETS[f.k].name}: ${errText(e)}`); }
    }
    P.rsWords = null; P.busy = false;
    if (!started.length) { P.err = fails[0] || "Nothing was moved."; return renderPanel(); }
    S.rescues = [...(S.rescues || []).filter((x) => !started.some((y) => y.k === x.k && y.from === x.from)), ...started]; await local.set({ rescues: S.rescues });
    P.st = "sent"; P.at = Math.max(...started.map((x) => x.at)); P.fails = fails; renderPanel();
  },
  "rs-finish": async () => {
    const done = [], fails = [];
    for (const x of rescuesHere()) {
      try {
        const e = await v2Eng(x.k), bal = await e.balances().then((b) => b.native).catch(() => 0);
        if (!(await e.v2.fetch(x.from).catch(() => null))?.rescueReadyAt) { done.push(x); continue; } // already finished (Ecrin's relay finishes the moves it started)
        if (bal >= 2_000_000) await e.v2.ops.finishRescue(x.from);
        else {
          const base = globalThis.ECRIN_WEB ? "" : "https://ecrinprotocol.app";
          const j = await fetch(base + "/api/rescue/relay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ finish: true, net: x.k, owner: x.from }) }).then((r) => r.json()).catch(() => ({}));
          if (!j.hash) throw new Error(j.error || "Ecrin's relay couldn't send it. Add a little ETH to this wallet and try again.");
          for (let i = 0; i < 45 && (await e.v2.fetch(x.from).catch(() => ({ rescueReadyAt: 1 })))?.rescueReadyAt; i++) await new Promise((r) => setTimeout(r, 2000));
        }
        done.push(x);
      } catch (e) { fails.push(`${NETS[x.k].name}: ${errText(e)}`); }
    }
    S.rescues = (S.rescues || []).filter((x) => !done.includes(x)); await local.set({ rescues: S.rescues });
    if (fails.length) toast(fails[0], "err"); else toast("Your Safe is here", "win");
    S.all = null; await refresh(); await loadAll(); render();
  },
  // Safe v2 rescue key: 12 words shown once, three typed back, then its fingerprint set on every v2 network (each its own key chain).
  "rk-step": (el) => { const P = S.panel, to = el.dataset.s; P.err = null;
    if (to === "words") { P.rkWords ||= RK().newWords(); P.rkOk = false; }
    if (to === "quiz") { const q = new Set(); while (q.size < 3) q.add(Math.floor(Math.random() * 12)); P.rkQ = [...q].sort((a, b) => a - b); }
    P.rk = to; renderPanel(); },
  "rk-chk": () => { S.panel.rkOk = !S.panel.rkOk; renderPanel(); },
  "rk-quiz": async () => { const P = S.panel, w = P.rkWords.split(" ");
    const bad = P.rkQ.some((i) => (document.querySelector(`[data-rk-q="${i}"]`)?.value || "").trim().toLowerCase() !== w[i]);
    if (bad) { P.err = "That doesn't match. Check your paper."; return renderPanel(); }
    const words = P.rkWords; P.rkWords = null; P.rk = null; P.err = null;
    await applyEverywhere([["v2", (e) => { if (!e.roles) throw new Error("This Safe can't hold a rescue key yet."); return { kind: "SetRescueKey", value: RK().setupFingerprint(words, e.roles.chainId, e.roles.contract) }; }]]);
  },
  "rk-off": async () => { if (!yesNo("Remove your rescue key?\n\nWithout it, nothing can move your Safe away from a stolen wallet.")) return; await applyEverywhere([["v2", { kind: "SetRescueKey", value: null }]]); },
  "heir-m": (el) => { document.querySelectorAll("[data-heirm]").forEach((b) => { b.classList.toggle("on", b === el); b.setAttribute("aria-pressed", String(b === el)); }); },
  "rule-open": (el) => { S.panel.edit = el.dataset.k; renderPanel(); },
  "rule-back": () => { S.panel.edit = null; renderPanel(); },
  "rule-set": async (el) => {
    if (!(await confirmBio("Change a rule"))) return;
    const P = S.panel, k = el.dataset.k, val = (sel) => (document.querySelector(sel)?.value || "").trim();
    const jobs = [];
    try {
      if (k === "delay") { const d = Number(el.dataset.v); jobs.push(["all", { kind: "SetWithdrawDelay", value: d }]); }
      if (k === "freeze") { const d = Number(el.dataset.v); jobs.push(["all", { kind: "SetLockedUntil", value: now() + d * 86400 + 120 }]); }
      if (k === "limit") { for (const f of Object.keys(FAM)) { const t = val(`[data-lim="${f}"]`); if (t === "") continue; const n = t === "0" || /^(none|aucune?)$/i.test(t) ? null : Math.round(Number(numIn(t)) * BASE); if (n != null && !(n > 0)) throw new Error("Enter an amount, or 0 for no limit."); jobs.push([f, { kind: "SetDailyLimit", value: n }]); } }
      if (k === "guardian") { for (const f of Object.keys(FAM)) { const t = val(`[data-g="${f}"]`); if (!t) continue; if (!validFor(f, t)) throw new Error(`That isn't ${/^[AEIOU]/.test(FAM[f].short || FAM[f].name) ? "an" : "a"} ${FAM[f].short || FAM[f].name} address.`); jobs.push([f, { kind: "SetGuardian", value: t }]); } }
      if (k === "trust") { const t = val("[data-trust]"), fams = [...new Set(openVaults().map((r) => famOf(r.k)))], f = fams.find((x) => validFor(x, t));
        if (!t) return; if (!f) throw new Error(`That isn't an address for ${andList(fams.map((x) => FAM[x].short || FAM[x].name))}.`); jobs.push([f, { kind: "AddTrusted", value: t }]); }
      if (k === "untrust") jobs.push([el.dataset.f, { kind: "RemoveTrusted", value: el.dataset.a }]);
      if (k === "watcher") { const t = el.dataset.v === "off" ? null : val("[data-watcher]"); if (t !== null && !validFor("evm", t)) throw new Error("That isn't an Ethereum-style address."); if (t && t.toLowerCase() === ACCT.evm.address.toLowerCase()) throw new Error("Your watcher must be someone else's wallet."); jobs.push(["v2", { kind: "SetWatcher", value: t }]); }
      if (k === "heir") {
        if (el.dataset.v === "off") jobs.push(["v2", { kind: "SetHeir", value: null }]);
        else { const t = val("[data-heir]"), mo = Number(document.querySelector("[data-heirm].on")?.dataset.heirm || 0);
          if (!validFor("evm", t)) throw new Error("That isn't an Ethereum-style address."); if (t.toLowerCase() === ACCT.evm.address.toLowerCase()) throw new Error("Pick someone else's wallet.");
          if (!mo) throw new Error("Pick how long first.");
          jobs.push(["v2", { kind: "SetHeir", value: { heir: t, inactivity: mo * 30 * 86400, claimDelay: 90 * 86400 } }]); } }
      if (k === "strict") jobs.push(["strict", { kind: el.dataset.w === "tw" ? "SetTrustedWaits" : "SetNoExit", value: el.dataset.v === "1" }]);
      if (k === "commit") {
        const bit = Number(el.dataset.v), c = COMMIT_LIST.find((x) => x[0] === bit);
        const slow = COMMIT_WAITS & bit; // the ones that could hold the money for good wait first, so a thief can't turn them on
        if (!c || !confirm(`${trText(c[1], S.lang)}\n\n${trText(slow ? "Once on, this can never be undone: not by you, not by Ecrin. It waits like a looser rule first, and you can cancel it until then." : "This can never be undone: not by you, not by Ecrin, not after any delay. It applies now, on every network where your Safe has commitments.", S.lang)}`)) return;
        // each network adds the switch to the ones it already has (the contract refuses anything that drops one)
        jobs.push(["v2", async (e) => { const r = await e.roles.fetch(ACCT.evm.address); return { kind: "SetCommit", value: ((r?.commits) || 0) | bit }; }]);
      }
      if (!jobs.length) throw new Error("Nothing to change.");
    } catch (e) { return toast(e.message, "err"); }
    await applyEverywhere(jobs);
  },
  "rc-apply": async (el) => { if (await confirmBio("Apply a rule")) rcRun(el, "applyChange", "Rule applied"); },
  "sec-review": async (el) => { const u = secUnknown().find((x) => x.key === el.dataset.k); if (!u) return render(); const c = await secSheet(u);
    if (c === "me") { for (const k of u.keys || [u.key]) S.sec.ok[k] = Date.now(); await secSave(); haptic("light"); render(); NT.place(); NT.wake(); }
    if (c === "cancel") secCancel(u); },
  "sec-cancel": (el) => { const u = secUnknown().find((x) => x.key === el.dataset.k); return u ? secCancel(u) : render(); },
  "rc-cancel": (el) => rcRun(el, "cancelChange", "Change cancelled"),
  "al-tg": async () => { try { const r = await alertCall("/api/alerts/start", {}); if (!r.url) throw new Error(r.error || "Alerts aren't available right now."); window.open(r.url, "_blank"); S.alertsOn = true; local.set({ alertsOn: true }); toast("Telegram opened: tap Start in the chat.", "win"); } catch (e) { toast(e.message, "err"); } },
  "recv-mail": async () => {
    const email = ($("#panel [data-mail]")?.value || "").trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Enter your email address", "err");
    try { const r = await fetch(`${globalThis.ECRIN_WEB ? "" : "https://ecrinprotocol.app"}/api/alerts/received-email`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, wallets: recvAddrs(), lang: S.lang, quiet: !!S.hide }) }).then((x) => x.json());
      if (r.error || !r.ok) throw new Error(r.error || "Alerts aren't available right now. Try again in a minute."); toast(r.already ? "Email alerts are already on." : "Check your inbox to confirm.", "win"); } catch (e) { toast(e.message, "err"); } },
  "al-mail": async () => { const email = ($("#panel [data-mail]")?.value || "").trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Enter your email address", "err"); try { const r = await alertCall("/api/alerts/email", { email }); if (r.error) throw new Error(r.error); S.alertsOn = true; local.set({ alertsOn: true }); toast(r.already ? "Email alerts are already on." : "Check your inbox to confirm.", "win"); } catch (e) { toast(e.message, "err"); } },
  tok: (el) => { S.tkDrawKey = null;
    // a token outside the main coins (in the Safe): its own page, found by its contract
    { const ti = worth().items.find((i) => i.tok && i.unit === el.dataset.u && (!el.dataset.n || i.k === el.dataset.n)); if (ti) return openTokPage({ k: ti.k, mint: tokAddrOf(ti.a), symbol: tokMeta(ti.k, tokAddrOf(ti.a)).sym, name: ti.name }); } if (el.isConnected && !S.panel) { const r = el.getBoundingClientRect(), pr = $("#panel").getBoundingClientRect(); S.grow = { x: r.left + r.width / 2 - pr.left, y: r.top + r.height / 2 - pr.top }; } const u = el.dataset.u, cg = u === "USDC" ? null : { SOL: "solana", ETH: "ethereum", HYPE: "hyperliquid", POL: "polygon-ecosystem-token", BNB: "binancecoin", AVAX: "avalanche-2", TRX: "tron", SUI: "sui", BTC: "bitcoin", XRP: "ripple", USDT: "tether" }[u]; const src = el.isConnected && !S.panel ? el.querySelector(".cstack > .coin, .coin") : null; openPanel("tok", { u, cg, n: el.dataset.n }); if (src) flyLogo(src, "#panel .tk-top .coin"); if (cg) loadSeriesFor(cg).then(() => S.panel?.p === "tok" && patchTok()); },
  "tok-do": async (el) => { const P = S.panel, w = worth(), list = w.items.filter((i) => i.unit === P.u), p = el.dataset.p;
    if (P.x) { // a token outside the main coins: its own send form, the network's receive page, a swap into it, or Protect
      const xt = (S.extra || []).find((t) => t.k === P.x.k && String(t.mint).toLowerCase() === String(P.x.mint).toLowerCase());
      if (p === "send") return xt ? openPanel("xtok", { m: xt.mint, n: xt.k }) : toast(`No ${P.u} in your Wallet to send. What's in your Safe leaves with Withdraw.`);
      if (p === "swap" && isMain()) return swapToCoin(P);
      // Protect is always there: where the Safe can't take this token, it says why and opens no deposit
      if (p === "protect" && canSafe(P.x.k) && !tokSafeOk(P.x.k, P.x.mint)) return toast(`The Safe can't hold ${P.u} on ${NETS[P.x.k].name} yet.`, "info");
      await useNet(P.x.k);
      if (p === "protect" && !canSafe(P.x.k)) return openPanel("protect");
      if (p === "protect") { openPanel("protect", { a: `tok:${String(P.x.mint).toLowerCase()}` }); const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); return renderPanel(); }
      return openPanel(p); }
    const best = list.filter((i) => (p === "withdraw" ? i.sav : i.chq) > 0).sort((x, y) => (y.usd || 0) - (x.usd || 0))[0] || list[0];
    const k = P.sel || best?.k || P.n || (P.u === "SOL" ? "sol" : P.u === "POL" ? "pol" : "eth"), a = P.u === "USDC" ? "usdc" : "native";
    // Swap from a coin's page: that coin is what you get; you pay with your biggest other holding.
    if (p === "swap" && isMain()) return swapToCoin(P);
    // A token (ARB, LINK…): Send and Protect act on that token, never on the network's own coin in its place.
    if ((p === "send" || p === "protect") && P.u !== "USDC" && P.u !== NETS[k].unit) {
      const mint = await listedTok(P.u, P.name, k); if (S.panel !== P) return;
      const xt = mint && (S.extra || []).find((t) => t.k === k && String(t.mint).toLowerCase() === mint.toLowerCase());
      if (!xt) return toast(`You don't have any ${P.u} on ${NETS[k].name} in your Wallet yet.`, "info");
      if (p === "send") return openPanel("xtok", { m: xt.mint, n: k });
      if (!tokSafeOk(k, xt.mint)) return toast(`The Safe can't hold ${P.u} on ${NETS[k].name} yet.`, "info");
      await useNet(k); openPanel("protect", { a: `tok:${mint.toLowerCase()}` }); const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); return renderPanel();
    }
    await useNet(k); openPanel(p, { a }); if (p === "send" || p === "protect" || p === "swap") { const e = await eng(); S.panel.reserve = await e.reserve(a); renderPanel(); } },
  "tk-net": (el) => { const P = S.panel; if (!P || P.p !== "tok") return; P.sel = el.dataset.k; P.netPop = false; renderPanel(); },
  "tk-netpop": () => { const P = S.panel; if (!P || P.p !== "tok") return; P.netPop = !P.netPop; renderPanel(); },
  "mkt-all": () => { S.mktAll = !S.mktAll; render(); },
  "pick-grp": (el) => { const g = el.dataset.g; S.panel.openG = S.panel.openG === g ? null : g; S.panel.picking ? renderPanel() : patchPanel(); },
  "pick-coin": () => { const P = S.panel; if (!P) return; P.picking = true; P.sheetFresh = true; renderPanel(); },
  "pick-all-tok": () => { const P = S.panel; if (!P) return; P.showAllTok = true; renderPanel(); },
  "pick-go": async (el) => {
    if (isTokA(el.dataset.a) && el.dataset.p !== "protect" && el.dataset.p !== "withdraw") { // a token sends (and is received) through its own screen
      const t = (S.extra || []).find((x) => x.k === el.dataset.n && String(x.mint).toLowerCase() === tokAddrOf(el.dataset.a));
      S.panel = null; return t ? openPanel("xtok", { m: t.mint, n: t.k }) : openPanel("receive"); }
    const cur = S.panel, keep = cur?.keep || (cur?.p === "send" && cur.to ? { to: cur.to, whoDone: cur.whoDone } : null); await useNet(el.dataset.n);
    // Send keeps who you were sending to, if that address works on the coin's network.
    const k2 = keep && (await eng()).isAddress(keep.to.trim()) ? keep : {};
    S.panel = null; openPanel(el.dataset.p, { a: el.dataset.a, ...k2 }); if (el.dataset.p !== "receive" && el.dataset.p !== "withdraw") { const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); renderPanel(); } },
  grp: (el) => { S.open = { ...(S.open || {}), [el.dataset.u]: !S.open?.[el.dataset.u] }; render(); },
  wn: (el) => { S.wn = Number(el.dataset.n); render(); },
  "book-pick": (el) => { S.panel.to = el.dataset.a; renderPanel(); },
  "send-to": (el) => { const P = S.panel; P.to = el.dataset.a; P.named = null; P.whoDone = true; P.whoPick = false; P.pasteErr = false; P.anim = true; renderPanel(); },
  "who-pick": () => { S.panel.whoPick = true; renderPanel(true); setTimeout(() => $("#panel [data-who-q]")?.focus({ preventScroll: true }), 220); },
  "send-who": () => { const P = S.panel; P.whoDone = false; P.anim = false; renderPanel(); },
  "send-confirm": () => confirmSend(),
  // Early-access Safe on Base: turn it on (once, with the warning), then go to Base with your coins there.
  "early-on": async () => {
    if (!S.earlySafe) {
      if (!yesNo("Turn on the Safe on mainnet?\n\nIt holds real coins and has not been audited yet.")) return;
      S.earlySafe = true; await local.set({ earlySafe: true }); S.all = null; loadAll();
    }
    const safeNets = netKeys().filter(canSafe);
    if (!safeNets.length) {
      const why = ACCT?.only ? `This account only has ${ACCT.only === "sol" ? "a Solana" : ACCT.only === "evm" ? "an Ethereum" : "one network's"} address, and the Safe on mainnet needs an Ethereum address. Add an account from your recovery phrase in Settings → Accounts.` : `Base isn't among this account's networks (${netKeys().length} found, mode ${S.mode || DEFAULT_MODE}).`;
      return toast(why, "err");
    }
    const w = worth(), best = w.items.filter((i) => canSafe(i.k) && i.chq > 0).sort((x, y) => (y.usd || 0) - (x.usd || 0))[0], nk = best?.k || safeNets[0];
    if (nk !== S.net) await useNet(nk);
    if (S.panel) { if (best) S.panel.asset = best.a; const e = await eng(); S.panel.reserve = await Promise.resolve().then(() => e.reserve(S.panel.asset)).catch(() => 0); }
    renderPanel(); render();
  },
  "book-save": async () => { const n = ($("#panel [data-bookname]")?.value || "").trim(); if (!n) return; const f = NETS[S.net].fam; S.book[f] = { ...(S.book[f] || {}), [S.panel.to.trim()]: n }; await local.set({ book: S.book }); toast(`Saved as ${n}`, "win"); renderPanel(); },
  "share-addr": async () => { try { await navigator.share({ title: "My " + NETS[S.net].name + " address", text: ENG.address }); } catch (_) {} },
  "ob-hide": async () => { S.obHide = true; await local.set({ obHide: true }); render(); },
  "go-limit": async () => {
    if (S.panel?.p !== "safety") { openPanel("safety"); await wait(380); }
    const h = document.querySelector('#panel [data-sec="limit"]'); if (!h) return;
    h.scrollIntoView({ behavior: "smooth", block: "start" }); h.classList.remove("flash-sec"); void h.offsetWidth; h.classList.add("flash-sec");
  },
  tog: async (el) => {
    const k = el.dataset.k; await flipSwitch(el);
    if (k === "order") S.order = S.order === "name" ? "value" : "name";
    else if (k === "recvNotify" || k === "sentNotify") {
      const blocked = globalThis.ECRIN_WEB && window.Notification && Notification.permission === "denied";
      S[k] = k === "recvNotify" ? !recvShown() : !(S[k] !== false && !blocked); await local.set({ [k]: S[k] }); renderPanel(); // flips what you see, at once
      if (S[k] && globalThis.ECRIN_WEB && window.Notification) {
        const perm = Notification.permission === "default" ? await Notification.requestPermission().catch(() => "denied") : Notification.permission;
        if (perm !== "granted") { S[k] = false; toast("Notifications are blocked for Ecrin. Allow them in your phone's settings, then try again.", "err"); }
      }
      if (k === "recvNotify") { await local.set({ recvNotify: S.recvNotify }); recvSync().catch(async (e) => { if (S.recvNotify) { S.recvNotify = false; await local.set({ recvNotify: false }); renderPanel(); } toast(e.message, "err"); }); }
    }
    else if (k === "earlySafe" && !S.earlySafe && !yesNo("Turn on the Safe on mainnet?\n\nIt holds real coins and has not been audited yet.")) { renderPanel(); return; }
    else S[k] = !S[k];
    if (k === "earlySafe") {
      S.all = null; loadAll();
      // Turned on from Protect: go straight to the network that has the Safe (Base), with your coins there if any.
      if (S.earlySafe && S.panel && ["protect", "withdraw"].includes(S.panel.p) && !canSafe(S.net)) {
        const w = worth(), best = w.items.filter((i) => canSafe(i.k) && i.chq > 0).sort((x, y) => (y.usd || 0) - (x.usd || 0))[0];
        const nk = best?.k || netKeys().find(canSafe); if (nk) { await useNet(nk); if (best) S.panel.asset = best.a; const e = await eng(); S.panel.reserve = await Promise.resolve().then(() => e.reserve(S.panel.asset)).catch(() => 0); }
      }
    }
    if (k === "showNfts" && !S.showNfts && S.tab === "nfts") S.tab = "tokens";
    await local.set({ [k]: S[k] }); renderPanel(); render();
  },
  // Notifications, all at once: one permission, then received, sent and Safe alerts (and price alerts already set)
  "notifs-all": async (el) => {
    if (S.pushBusy) return; await flipSwitch(el);
    if (notifOn()) {
      S.recvNotify = false; S.sentNotify = false; await local.set({ recvNotify: false, sentNotify: false });
      if (S.pushOn) { S.pushBusy = true; renderPanel(); try { await pushStop(); } catch (_) {} S.pushBusy = false; }
      recvSoon(); renderPanel(); return toast("Notifications are off.");
    }
    if (globalThis.ECRIN_WEB && window.Notification) {
      const perm = Notification.permission === "default" ? await Notification.requestPermission().catch(() => "denied") : Notification.permission;
      if (perm !== "granted") { renderPanel(); return toast("Notifications are blocked for Ecrin. Allow them in your phone's settings, then try again.", "err"); }
    }
    S.recvNotify = true; S.sentNotify = true; await local.set({ recvNotify: true, sentNotify: true });
    let safeMsg = "";
    if (globalThis.ECRIN_WEB && pushPossible() && !S.pushOn && pushTargets().length) {
      S.pushBusy = true; renderPanel();
      try { await pushStart(); } catch (e) { safeMsg = e.message; }
      S.pushBusy = false;
    }
    recvSoon();
    if (paOk() && window.Notification?.permission === "granted") for (const [cg, v] of Object.entries(S.palerts || {})) if (v) await paSyncMove(cg, v);
    renderPanel();
    if (safeMsg) toast(`Notifications are on. Safe alerts: ${safeMsg}`, "err"); else toast("Notifications are on.", "win");
  },
  "push-toggle": async (el) => {
    if (S.pushBusy) return; await flipSwitch(el); S.pushBusy = true; renderPanel();
    try { if (S.pushOn) { await pushStop(); toast("Safe alerts are off on this phone."); } else { await pushStart(); toast("Safe alerts are on. You'll see a withdrawal the moment it starts.", "win"); } }
    catch (e) { toast(e.message, "err"); }
    S.pushBusy = false; recvSoon(); renderPanel();
  },
  // One real push through the same path as Safe alerts, and what the notification service answered
  "push-test": async () => {
    if (S.pushTesting) return; S.pushTesting = true; renderPanel();
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (!sub) throw new Error("This phone isn't registered for alerts. Turn them off and on again.");
      const r = await fetch("/api/push/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, lang: S.lang }) }).then((x) => x.json());
      const say = { sent: ["Test alert sent. It should arrive in a few seconds.", "info"], wait: ["One test every 30 seconds. Try again in a moment.", "info"],
        notsub: ["This phone isn't registered for alerts. Turn them off and on again.", "err"], expired: ["This phone's alert address expired. Turn alerts off and on again.", "err"],
        auth: ["The notification service refused Ecrin's server.", "err"], noserver: ["Phone alerts aren't set up on Ecrin's server yet.", "err"] }[r.why] || ["The test alert couldn't be sent.", "err"];
      if (!r.ok && r.detail) reportMessage(`push test ${r.why} ${r.status} ${r.detail}`);
      toast(r.ok || r.why === "wait" ? say[0] : `${say[0]} Code: ${r.status || "—"}${r.detail ? ` ${String(r.detail).slice(0, 60)}` : ""}`, say[1]);
    } catch (e) { toast(e.message, "err"); }
    S.pushTesting = false; renderPanel();
  },
  "upd-hide": async () => { await local.set({ updHide: S.upd?.latest }); S.upd = null; render(); },
  "upd-go": () => { if (globalThis.ECRIN_WEB) location.reload(); else window.open("https://chromewebstore.google.com/detail/ecrin-wallet/nmehcocofmbhkjgjhbhbnfmhcbjpcpbd", "_blank"); },
  "bk-later": async () => {
    const wa = wbkDue(); if (wa) { S.wbk = { ...S.wbk, [wa.id]: { ...S.wbk[wa.id], at: Date.now() } }; await local.set({ wbk: S.wbk }); return render(); }
    if (S.backup?.skipped) { S.bkHide = true; return render(); } // hidden until Ecrin opens again
    S.backup = { ...S.backup, at: Date.now(), later: Date.now() }; await local.set({ backup: S.backup }); render();
  },
  "bk-to-check": () => { const P = S.panel; if (!P.words || !P.wrote) return; P.quiz = wordQuiz(P.words.split(" ")); P.qn = 0; P.bad = null; renderPanel(); },
  "bk-pick": (el) => { const P = S.panel, q = P.quiz?.[P.qn || 0]; if (!q || q.ok) return; if (el.dataset.w === P.words.split(" ")[q.i]) { q.ok = P.fresh3 = true; P.bad = null; haptic("select"); } else { P.bad = el.dataset.w; haptic("error"); } renderPanel(); },
  "bk-next": async () => { const P = S.panel; if (!P.quiz?.[P.qn || 0]?.ok) return; P.bad = null;
    if ((P.qn || 0) < 2) { P.qn = (P.qn || 0) + 1; return renderPanel(); }
    if (P.quiz.some((x) => !x.ok)) return;
    S.backup = { ...S.backup, done: true }; await local.set({ backup: S.backup }); P.words = P.quiz = null; P.step = "done"; renderPanel(); render(); haptic("success"); },
  // Back to where the check was started: Recovery phrase, or Home when it came from the reminder.
  "watch-retry": () => { const P = S.panel; if (P?.p !== "watch") return; P.err = null; P.data = null; P.toks = null; renderPanel(); },
  "watch-toks": () => { const P = S.panel; if (P?.p !== "watch") return; watchToks(P); renderPanel(); },
  "bk-close": () => { S.panel.step = "form"; goBack(); },
  "pk-open": (el) => { S.panel.ki = +el.dataset.i; renderPanel(); }, "pk-list": () => { S.panel.ki = null; renderPanel(); },
  // Later on the words screen at setup: the wallet opens now; the words are shown and checked when real coins arrive.
  "phrase-later": async () => {
    const c = await choose({ icon: I.shield, title: "Save them before money arrives", text: careP("Your wallet works now. These 12 words are the only way back into it if this phone is lost or broken. When your first coins arrive, Ecrin will ask you to write them down and check them."), safe: "Write them now", go: "Later", fine: "You can also do it any time in Settings, Recovery phrase." });
    if (c !== "go") return;
    S.busy = true; render(); await saveWallet(S.phrase, S.pw); await local.set({ backup: { at: Date.now(), done: false, skipped: true } });
    S.busy = false; S.phrase = S.pw = null; S.revealed = S.wrote = false; S.offerBio = true; home(); },
  "bio-unlock": async () => {
    if (S.busy || !S.bio || S.bioRun) return;
    S.bioRun = true; S.bioBusy = "scan"; render();
    try {
      // The check plays first, then the keys are made (heavy work that used to stall the scan just before the check)
      const phrase = await bioUnlock(S.bio); await session.set({ phrase });
      S.bioBusy = "ok"; render(); await new Promise((r) => setTimeout(r, 650)); await useAccount(phrase); await touch(); S.bioBusy = null; S.bioRun = false; home();
    } catch (e) { S.bioBusy = null; S.bioRun = false; render(); if (e?.name !== "NotAllowedError") toast(e?.message || `${bioName()} didn't work. Use your password.`, "err"); }
  },
  "bio-toggle": async (el) => {
    await flipSwitch(el);
    if (S.bio) { if (!(await ask("You'll unlock with your password.", { title: `Turn off ${bioName()}?`, ok: "Turn off" }))) return; await local.remove("bio"); await bioForget(); S.bio = null; toast(`${bioName()} is off`, "win"); return renderPanel(); }
    try { const { phrase } = await session.get("phrase"); const box = await bioEnable(phrase); await local.set({ bio: box }); S.bio = box; toast(`${bioName()} is on`, "win"); renderPanel(); }
    catch (e) { if (e?.name !== "NotAllowedError") toast(e?.message || `Couldn't turn on ${bioName()}`, "err"); }
  },
  "swap-flip": () => { const P = S.panel; [P.from, P.to] = [P.to, P.from]; P.amount = ""; P.pct = null; P.flipped = true; P.quote = null; renderPanel(); },
  "swap-pick": (el) => { const P = S.panel; P.pick = el.dataset.v; P.sq = ""; P.found = []; renderPanel(); },
  "swap-choose": async (el) => {
    const P = S.panel, c = { ...(el.dataset.src === "h" ? swapCoins()[Number(el.dataset.i)] : P.found[Number(el.dataset.i)]) };
    if (c.dec == null) { c.dec = await swapEng().decimals?.(c.mint).catch(() => null); if (!Number.isInteger(c.dec)) return toast("Couldn't read this token. Try another.", "err"); }
    c.raw ||= "0"; P[P.pick] = c; P.pick = null; P.amount = ""; P.pct = null; P.quote = null; renderPanel();
  },
  "swap-pct": (el) => { const P = S.panel, p = BigInt(el.dataset.v), m = swapMaxRaw(P.from), u = (m * p) / 100n; P.pct = Number(p); P.amount = u ? rawStr(u, P.from.dec, P.from.dec) : ""; swapQuoteSoon(0); },
  "swap-review": () => { const P = S.panel; if (!P.quote) return; P.step = "review"; renderPanel(); },
  "br-kf": (el) => { const P = S.panel; P.kf = el.dataset.v || null; haptic("select"); renderPanel(); },
  "br-key": (el) => {
    const P = S.panel, out = P.kf === "out", id = out ? P.ta : P.fa, fiat = !out && brInFiat(P), v = kpApply(out ? (P.dir === "out" ? P.want : "") : fiat ? P.famt : P.amount, el.dataset.k, fiat ? 2 : Math.min(brDec(id), 8));
    if (v == null) return; haptic("select"); P.qOpen = false;
    if (fiat) { P.famt = v; brF2C(P); P.pct = null; P.dir = "in"; P.want = null; }
    else if (out) { P.dir = "out"; P.want = v; P.pct = null; P.refine = 0; P.amount = brFromWant(P); }
    else { P.amount = v; P.pct = null; P.dir = "in"; P.want = null; }
    patchPanel(); bridgeQuoteSoon();
  },
  "br-pick-close": () => closeSheet(() => { const P = S.panel; if (P) { P.pick = null; renderPanel(); } }),
  "pick-close": () => closeSheet(() => { const P = S.panel; if (P) { P.picking = false; renderPanel(); } }),
  "br-pick": (el) => { const P = S.panel; P.sheetFresh = true; P.pick = el.dataset.v; P.q = ""; P.pnet = ""; P.nsel = false; P.fopen = false; P.pnets = null; renderPanel(); bxSearch(P); setTimeout(() => { if (!globalThis.ECRIN_WEB) $("#panel [data-brq]")?.focus(); }, 250); },
  // the network button on the swap: this coin on its other networks
  "bx-nsel": (el) => { const P = S.panel; if (P?.p !== "bridge") return; P.sheetFresh = true; P.pick = el.dataset.v; P.nsel = true; P.fopen = false; P.q = ""; renderPanel(); },
  "bx-fopen": () => { const P = S.panel; if (!P?.pick) return; P.fopen = !P.fopen; bxRedraw(P); bxIn(); },
  // A coin from the search: Ecrin learns its address on that network, then picks it.
  "br-find": async (el) => {
    const P = S.panel, f = (P.found || [])[Number(el.dataset.i)], side = P.pick; if (!f || !side || P.finding) return;
    // a row of the picker is one coin on one network: learn just that one and pick it
    {
      P.finding = true; el.classList.add("busy"); let ids = [];
      try { ids = await brIdsOf({ ...f.c, on: { [f.k]: f.c.on[f.k] } }); } catch (_) {} finally { P.finding = false; }
      if (S.panel !== P || P.pick !== side) return;
      if (!ids.length) { el.classList.remove("busy"); return toast("Couldn't read this token. Try another.", "err"); }
      bxPrices(ids); return bxChoose(P, el, ids[0]);
    }
  },
  "br-set": (el) => { const P = S.panel, side = el.dataset.k === "from" ? "fa" : "ta", v = el.dataset.v; P.netPop = null; if (side === "fa") { if (v === P.ta) P.ta = P.fa; if (v !== P.fa) { P.amount = ""; P.pct = null; } } else if (v === P.fa) P.fa = P.ta; P[side] = v; P.pick = null; if (P.dir === "out") { P.refine = 0; P.amount = brFromWant(P); } renderPanel(); bridgeQuoteSoon(0); },
  "br-pct": (el) => { const P = S.panel, h = brHeldRaw(P.fa); P.pct = Number(el.dataset.v); P.dir = "in"; P.want = null; P.exact = null;
    if (h != null) { // a token: the exact balance, so Max leaves nothing behind (the amount on screen shows up to 6 decimals)
      const u = (h * BigInt(P.pct)) / 100n, d = brDec(P.fa); P.amount = u ? rawStr(u, d, d > 6 && u < 10n ** BigInt(d - 6) ? d : Math.min(d, 6)) : ""; if (P.pct === 100 && u) P.exact = { id: P.fa, s: P.amount, raw: u };
    } else P.amount = trimNum((brMax(P.fa) * P.pct) / 100, 6); P.maxed = P.pct === 100 ? P.amount : null; if (P.fiat) brC2F(P); renderPanel(); bridgeQuoteSoon(0); },
  // type in your currency or in the coin; the coin amount stays what's swapped either way
  "br-fx": () => { const P = S.panel; if (!brFiatOk(P.fa)) return; P.fiat = !P.fiat; if (P.fiat) brC2F(P); else if (P.amount && !P.pct) P.amount = trimNum(Number(P.amount), Math.min(brDec(P.fa), 8)); P.kf = P.kf && "in"; renderPanel(); },
  // The coin picker: one row per coin, picked in one tap; one button narrows the list to a network.
  "bx-net": (el) => {
    const P = S.panel; if (!P?.pick) return; P.pnet = el.dataset.v || ""; P.fopen = false; bxRedraw(P); bxIn();
  },
  "br-id": (el) => { const P = S.panel; if (!P?.pick || !el.dataset.v) return; bxChoose(P, el, el.dataset.v); },
  "br-flip": () => { const P = S.panel; [P.fa, P.ta] = [P.ta, P.fa]; P.amount = ""; P.famt = ""; P.pct = null; P.quote = null; P.dir = "in"; P.want = null; P.qOpen = false; renderPanel();
    if (pressReduced.matches) return; const el = $("#panel"), [a, b] = el.querySelectorAll(".sc-side"), f = el.querySelector(".sc-flip svg"); if (!b?.animate) return;
    const d = b.offsetTop - a.offsetTop, o = { duration: 420, easing: "cubic-bezier(.3, 1.1, .4, 1)" }; for (const [x, y] of [[a, d], [b, -d]]) x.animate([{ transform: `translateY(${y}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], o);
    f?.animate([{ transform: "rotate(-180deg)" }, { transform: "none" }], o); },
  "br-review": () => { const P = S.panel; if (!P.quote || P.quote.key !== brKey(P) || brGasShort(P.fa, P.amount)) return; P.step = "review"; P.anim = true; renderPanel(); },
  "br-back": () => { S.panel.step = "form"; renderPanel(); },
  "br-go": () => bridgeNow(),
  "br-again": () => { const P = S.panel; Object.assign(P, { step: "form", err: null, sig: null, mo: null, seal: false, sealDone: false, got: null, link: null, late: false, partial: false, refunded: false, quote: null }); renderPanel(); bridgeQuoteSoon(0); },
  "br-gas": () => brGasSheet(S.panel),
  "swap-sol": async () => { await useNet(SWAP_NET); openPanel("swap", { jup: true }); const e = await eng(); S.panel.reserve = await e.reserve("native"); renderPanel(); },
  "ap-ok": async (el) => {
    const R = S.req; if (!R || R.busy) return;
    if (R.kind === "connect" && (S.guard.bet || committed(COMMIT.bet)) && isBetting(R.site?.host) && !(await betCheck(R.site.host))) return actions["ap-no"]();
    if (S.upd?.must) { R.err = "A security update is required before you can sign. Update Ecrin Wallet first."; return render(); }
    R.busy = true; render();
    if (R.wc) { try { await wcOk(R); } catch (e) { R.busy = false; R.err = e?.shortMessage || e?.message || String(e); render(); } return; }
    try {
      const result = await APX.sign(R);
      // Keep a record: it shows in Activity, and spending permissions show on the Permissions page to revoke later.
      const from = R.fam === "sol" ? ACCT.sol?.publicKey.toBase58() : ACCT.evm?.address, { apLog = [] } = await local.get("apLog");
      const permit = R.pv?.permit ? { spender: R.pv.permit.spender, token: R.pv.permit.token, chainId: R.chainId } : null;
      await local.set({ apLog: [{ t: "ap", at: Date.now(), origin: R.origin, kind: R.kind, fam: R.fam, from, permit, sig: typeof result === "string" && R.kind === "tx" ? result : null, k: R.fam === "sol" ? "sol" : Object.values(NETS).find((x) => x.E?.chainId === Number(R.chainId))?.key }, ...apLog].slice(0, 200) });
      await chrome.runtime.sendMessage({ type: "approval-done", id: R.id, ok: true, result });
      if (R.kind === "connect") { R.busy = false; R.done = true; render(); setTimeout(() => window.close(), 1200); } else window.close();
    }
    catch (e) { R.busy = false; R.err = e?.shortMessage || e?.message || String(e); render(); }
  },
  "ap-no": async () => { if (S.req?.wc) return wcNo(S.req); await chrome.runtime.sendMessage({ type: "approval-done", id: S.req?.id, ok: false }).catch(() => {}); window.close(); },
  "ap-risk": (el) => { // in place: the page keeps its scroll and what's open
    const R = S.req; R.risk = !R.risk; el.setAttribute("aria-checked", String(R.risk)); const ok = el.parentElement.querySelector('[data-act="ap-ok"]'); if (ok) ok.disabled = !R.risk || !!ok.dataset.off;
  },
  "ap-done": () => wcDone(),
  "lists-refresh": async (el) => { el.disabled = true; const r = await chrome.runtime.sendMessage({ type: "lists-refresh" }).catch(() => null); toast(r ? `Updated: ${r.count.toLocaleString(numLoc())} scam sites` : "Couldn't download the lists right now", r ? "win" : "err"); loadDapps(); },
  "start-create": () => { S.setupFlow = FULL; go("createPw", { phrase: newPhrase(), revealed: false, wrote: false }); },
  "start-import": () => { S.setupFlow = FULL; go("importPhrase"); },
  "open-full": () => openFull(),
  "stay-popup": () => { S.stayPopup = true; render(); },
  "ready-go": () => home(),
  // The toolbar popup, opened for you (Chrome 127+); older Chrome: say where it lives.
  "open-popup": async () => {
    try { await chrome.action.openPopup(); setTimeout(() => window.close(), 300); }
    catch (_) { toast("Click the Ecrin icon in your toolbar to open the popup.", "win"); }
  },
  // Web demo only: a ready wallet with pretend money, no setup.
  "mo-last": () => openMoLast(),
  // a search result: leave the search, then do what the row says
  "srch-go": async (el) => {
    const d = el.dataset; S.srchQ = S.panel?.q || ""; if (["tok", "mkt", "ix"].includes(d.x) && (S.srchQ || S.typing)) !d.do && srchSeen(d).catch(() => {});
    // A result that opens another page replaces Search in place (no detour through Home, which flashed for half a
    // second with its logos reloading). Only results that lead to Home itself close Search first. From the Search tab,
    // the page opens over it, and back returns to your results.
    const toHome = d.x === "activity" || d.x === "net";
    if (S.panel && !(atTab() && !toHome)) { S.panel = null; S.pstack = []; if (toHome) { $("#panel").innerHTML = ""; $("#panel").classList.remove("in", "tabbed"); document.body.classList.remove("stacked"); } }
    if (d.x === "panel") return actions.panel({ dataset: { p: d.p } });
    if (d.x === "activity") return openPanel("hist");
    if (d.x === "mkt") { const mine = heldListed(d.u, d.nm); if (mine) return openTokPage(mine); // you hold it: its own page, with your balance
      return (async () => { if (d.px) S.prices[d.cg] = { usd: Number(d.px), usd_24h_change: d.ch === "" ? null : Number(d.ch) }; openPanel("tok", { u: d.u.toUpperCase(), cg: d.cg, name: d.nm, thumb: d.th || null });
      if (d.cg.startsWith("dex:") || d.cg.startsWith("lifi:")) return;
      try { const j = await getJSON(`https://ecrinprotocol.app/api/coin-price?id=${encodeURIComponent(d.cg)}`).catch(() => getJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${d.cg}&vs_currencies=usd&include_24hr_change=true`)); if (j[d.cg]) S.prices[d.cg] = j[d.cg]; } catch (_) {}
      loadSeriesFor(d.cg).then(() => S.panel?.p === "tok" && patchTok()); })(); }
    if (d.do) { // "send sol to mom": the coin's own Send, then the person
      if (d.x === "ix") openTokPage({ k: d.n, mint: d.m, symbol: d.u, name: d.nm }).catch(() => {}); else actions.tok({ dataset: { u: d.u }, isConnected: false });
      const T = S.panel; if (T?.p !== "tok") return; if (d.tn) T.sel = d.tn; await actions["tok-do"]({ dataset: { p: d.do } });
      if (d.to && S.panel?.p === "send" && NETS[S.net].fam === NETS[d.tn]?.fam) return actions["send-to"]({ dataset: { a: d.to } }); return; }
    if (d.x === "ix") return openTokPage({ k: d.n, mint: d.m, symbol: d.u, name: d.nm });
    if (d.x === "tok") return actions.tok({ dataset: { u: d.u }, isConnected: false });
    if (d.x === "send-nm") { if (d.n) await useNet(d.n); await actions.panel({ dataset: { p: "send", a: "native" } }); if (S.panel?.p !== "send") return; S.panel.to = d.a; S.panel.whoDone = false; S.panel.whoPick = false; renderPanel(); lookupTo(d.a); return renderPanel(); }
    if (d.x === "send-to" && d.n && d.n !== S.net) { await useNet(d.n); await actions.panel({ dataset: { p: "send", a: "native" } }); if (S.panel?.p !== "send") return; return actions["send-to"]({ dataset: { a: d.a } }); }
    if (d.x === "send-to") { await actions.panel({ dataset: { p: "send" } }); return actions["send-to"]({ dataset: { a: d.a } }); }
    if (d.x === "net") { render(); return actions["net-go"]({ dataset: { n: d.n } }); }
    if (d.x === "report" || d.x === "perms" || d.x === "lock" || d.x === "settings") return actions[d.x]();
  },
  "demo-quick": async () => { if (!globalThis.ECRIN_DEMO) return; S.busy = true; render(); await saveWallet(newPhrase(), "demo-wallet-1"); S.busy = false; home(); },
  "to-welcome": () => go("welcome"),
  "to-pw": () => go("createPw"),
  "to-phrase": () => go("createPhrase"),
  reveal: () => { S.revealed = true; render(); },
  "to-verify": () => {
    const words = S.phrase.split(" "), idx = [];
    while (idx.length < 3) { const i = Math.floor(Math.random() * 12); if (!idx.includes(i)) idx.push(i); }
    idx.sort((a, b) => a - b);
    S.quiz = idx.map((i) => {
      const opts = new Set([words[i]]);
      while (opts.size < 6) opts.add(WORDS[Math.floor(Math.random() * WORDS.length)]);
      return { i, ok: false, opts: [...opts].sort(() => Math.random() - 0.5) };
    });
    go("createVerify", { quizErr: false });
  },
  pick: (el) => { const q = S.quiz.find((x) => !x.ok), w = S.phrase.split(" ")[q.i]; if (el.dataset.w === w) { q.ok = true; S.quizErr = false; } else S.quizErr = true; render(); },
  "finish-create": async () => { S.busy = true; render(); await saveWallet(S.phrase, S.pw); await local.set({ backup: { at: Date.now(), done: false } }); S.busy = false; S.phrase = S.pw = null; S.offerBio = true; home(); },
  // Skipping the check: the wallet opens now, and the "Check your backup" card comes back tomorrow until it's done.
  "verify-later": async () => { S.busy = true; render(); await saveWallet(S.phrase, S.pw); await local.set({ backup: { at: Date.now() - (BK_DAYS - 1) * 86400_000, done: false } }); S.busy = false; S.phrase = S.pw = null; S.offerBio = true; home(); },
  forgot: async () => { if (await ask("Without the password, the only way back in is your recovery phrase. Remove this wallet from this device and import it again?", { title: "Forgot your password?", ok: "Remove and re-import", danger: true })) forget(); },
  // Copying the 12 words or a private key: some people keep an encrypted copy in a password manager. The clipboard is
  // emptied after 60 s, so the secret doesn't linger for other apps to read.
  "copy-phrase": (el) => { const src = el.dataset.src; return copySecret(el, src === "new" ? S.phrase : src === "np" ? S.panel?.ph : S.panel?.words); }, // "bk": the backup flow's words
  "copy-key": (el) => copySecret(el, S.panel?.keys?.[S.panel.ki]?.[1]),
  copy: async (el) => {
    if (!(await copyText(el.dataset.v))) return;
    const word = el.querySelector(":scope > span"); // a button with words says "Copied" itself; a bare icon can't say what it copied
    if (!copied(el) || !word) copyNote(el.dataset.v, el.dataset.what);
  },
  "qr-for": async (el) => { if (el.dataset.n !== S.net) { S.net = el.dataset.n; await local.set({ net: S.net }); S.bal = null; S.vault = undefined; ENG = null; await eng(); refresh(); } S.panel = { p: "receive", step: "form", asset: "native", amount: "", to: "" }; renderPanel(); },
  "copy-addr-tap": async (el) => {
    if (!(await copyText(ENG?.address))) return;
    if (copied(document.querySelector("#panel .rc-copy"))) litEnds(); else { haptic("light"); copyNote(ENG?.address); }
  },
  "copy-addr": async (el) => { if (!(await copyText(ENG?.address))) return; if (copied(el)) litEnds(); else copyNote(ENG?.address); },
  hide: async () => { S.hide = !S.hide; NT.refresh(); await local.set({ hide: S.hide }); render(); if (S.panel) renderPanel(); recvSoon(); }, // (hidden balances: no amounts in notifications either)
  panel: async (el) => {
    const p = el.dataset.p; if (p === "vault" && el.matches?.(".hs")) S.cardFrom = el.getBoundingClientRect();
    // Right after unlocking, balances can still be last visit's: Safe screens wait for the live Safe (never act on old data).
    // Not loaded yet at all (just opened) counts too: otherwise a network looks like it has no Safe and asks to open one.
    const slow = (k) => S.allSlow?.has(k), notLive = () => !S.all || S.all.some((r) => r.snap && !slow(r.k)) || [...(S.allWait || [])].some((k) => !slow(k)) || (S.vault === undefined && hasSafe(S.net));
    if (["protect", "withdraw", "earn", "rules"].includes(p) && notLive()) { // the Safe page itself opens at once and shimmers while it loads
      const done = toast("One moment: loading your Safe", "busy");
      for (let i = 0; i < 60 && notLive(); i++) await new Promise((r) => setTimeout(r, 250));
      done();
    }
    // Testnet, nothing in the wallet yet: Protect starts with getting free test coins, not with a random network's Safe.
    if (p === "protect" && !isMain() && isEmpty(worth()) && !(S.all || []).some((r) => r.v)) { el = { dataset: { p: "testcoins" } }; return actions.panel(el); }
    // Send opens on a coin you have: this network's own coin, else what's worth most here, else your biggest elsewhere
    if (p === "send" && !el.dataset.a) {
      const w = worth(), held = w.items.filter((i) => !i.tok && hasSome(i)).sort((x, y) => (y.usd || 0) - (x.usd || 0));
      const c = held.find((i) => i.k === S.net && i.a === "native") || held.find((i) => i.k === S.net) || held[0];
      if (c) { if (c.k !== S.net) await useNet(c.k); el = { dataset: { ...el.dataset, a: c.a } }; }
      else if (sendToks(true).length) { openPanel("send"); S.panel.picking = true; S.panel.sheetFresh = true; return renderPanel(); }
      else if (w.ready && S.all?.length && S.all.every((r) => r.ok) && !S.allWait?.size) return toast("You have no coins to send yet. Use Receive to add some.", "info");
    }
    if (["send", "protect", "withdraw"].includes(p) && !S.panel) {
      // Protect and Withdraw only make sense where a Safe can live (on mainnet: Base, in early access).
      const ok = (k) => p === "send" || (p === "withdraw" ? hasSafe(k) : canSafe(k)), w = worth(), here = ok(S.net) ? w.items.filter((i) => i.k === S.net && (p === "withdraw" ? i.sav : i.chq) > 0) : [];
      const best = w.items.filter((i) => ok(i.k) && (p === "withdraw" ? i.sav : i.chq) > 0).sort((x, y) => (y.usd || 0) - (x.usd || 0))[0];
      if (p === "send") { /* chosen above */ }
      else if (!here.length && best && best.k !== S.net) { await useNet(best.k); el = { dataset: { p, a: best.a } }; }
      else if (!ok(S.net)) { const k = netKeys().find(canSafe); if (k) await useNet(k); }
    }
    const who = el.dataset.o ? { o: el.dataset.o, as: el.dataset.as } : {};
    if (S.panel && p !== S.panel.p) { pushPanel(p); S.panel = { p, step: "form", asset: el.dataset.a || "native", amount: "", to: "", k: el.dataset.k, ...who }; renderPanel(); }
    else openPanel(p, { a: el.dataset.a, k: el.dataset.k, ...who });
    if (p === "send" || p === "protect" || p === "swap") { const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); renderPanel(); }
    if (p === "all" || p === "vault" || p === "rules") loadAll();
    if (p === "sites" || p === "wc") loadDapps();
  },
  // the Safe's gem turns over to show its rules, and back (only a class: the turn itself is CSS)
  "sz-flip": (el) => {
    S.szBack = !S.szBack; el.classList.toggle("back", S.szBack); haptic("light");
    el.setAttribute("aria-label", S.szBack ? "Show your Safe" : "Show your Safe's rules"); el.querySelector(".sz-back")?.setAttribute("aria-hidden", String(!S.szBack));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // while it turns, the page isn't redrawn (a redraw would land it at once); anything that came in shows right after
    S.holdPanel = true; clearTimeout(S.szTurnT);
    S.szTurnT = setTimeout(() => { S.holdPanel = false; if (S.panelDirty) { S.panelDirty = false; renderPanel(); } }, 780);
    const turn = el.querySelector(".sz-turn"); turn?._lift?.cancel(); // tapped again mid-turn: it turns back from where it is
    if (turn) turn._lift = turn.animate([{ scale: 1 }, { scale: 0.93, offset: 0.45 }, { scale: 1 }], { duration: 760, easing: "cubic-bezier(.3, .1, .15, 1)" });
  },
  settings: () => openPanel("settings"),
  close: () => goBack(),
  "pend-open": (el) => { const k = el.dataset.k; S.pendOpen ||= {}; S.pendOpen[k] = !S.pendOpen[k];
    if (S.panel?.p === "search") { const r = document.getElementById("srl"); if (r) { r.innerHTML = searchRows(S.panel.q || ""); translate(r, S.lang); } } else if (S.panel) renderPanel(); else paintActivity(); },
  "ex-f": (el) => { S.exF = el.dataset.v; const x = document.getElementById("exl"); if (!x) return; const m = x.querySelector(".ex-mv")?.scrollLeft || 0; const box = document.createElement("div"); box.innerHTML = searchRows(""); translate(box, S.lang); x.replaceChildren(...box.querySelector("#exl").childNodes); const n = x.querySelector(".ex-mv"); if (n && m) n.scrollLeft = m; },
  "srch-off": () => { const i = $("#panel [data-srch]"); if (!i) return; i.value = ""; S.panel.q = ""; i.closest(".srch-h").classList.remove("q"); i._had = false; i.blur(); document.activeElement?.blur?.(); paintSearch(true); },
  "srch-clear": () => { const i = $("#panel [data-srch]"); if (!i) return; i.value = ""; i._had = false; S.panel.q = ""; i.closest(".srch-h").classList.remove("q"); i.focus({ preventScroll: true }); paintSearch(true); },
  "srch-forget": () => { S.srRec = []; local.set({ srRec: [] }); paintSearch(); },
  "snd-activity": () => ntActivity(),
  "snd-receipt": () => { S.panel.step = "receipt"; renderPanel(); },
  "snd-edit": () => { const P = S.panel; P.step = "review"; P.err = null; P.broadcast = false; P.sig = null; renderPanel(); }, // everything you entered is kept
  "pr-view": () => { const P = S.panel; S.panel = null; S.pstack = []; openPanel("vault"); void P; },
  "pr-activity": () => ntActivity(),
  "bal-retry": () => { S.errSince = Date.now(); S.errLong = false; S.forceDraw = true; S.allWait = new Set(netKeys()); S.allSlow = new Set(); render(); refresh(); loadAll(); if (S.panel) renderPanel(); }, // (the Safe page shows it's loading again at once)
  asset: async (el) => { const P = S.panel; P.asset = el.dataset.a; P.amount = ""; P.famt = ""; P.pct = null; P.reserve = await (await eng()).reserve(P.asset); renderPanel(); },
  "fx-sw": () => {
    const P = S.panel, a = P.p === "earn" ? "native" : P.asset; if (!fiatOk(a)) return;
    P.fiat = !P.fiat; if (P.fiat) coinToFiat(P, a); else if (P.amount && !P.pct) P.amount = trimNum(Number(P.amount), A(a).dec); // back to the coin: its usual decimals
    haptic("select"); renderPanel();
    const f = $("#panel [data-amount]"); if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (_) {} }
  },
  key: (el) => {
    const P = S.panel, k = el.dataset.k, a = P.p === "earn" ? "native" : P.asset, fiat = inFiat(P, a), x = fiat ? { dec: 2 } : A(P.asset); let v = (fiat ? P.famt : P.amount) || "";
    if (k === "del") v = v.slice(0, -1);
    else if (k === ".") { if (!v.includes(".")) v = (v || "0") + "."; }
    else { const d = v.split(".")[1]; if (d != null && d.length >= Math.min(x.dec, 6)) return; v = v === "0" ? k : v + k; if (v.replace(".", "").length > 12) return; }
    if (fiat) { P.famt = v; fiatToCoin(P, a); } else P.amount = v;
    P.pct = null; haptic("select"); patchPanel();
  },
  pct: (el) => {
    const P = S.panel, p = Number(el.dataset.v), a = P.asset; P.exact = null;
    if (a !== "native" && ["protect", "send", "withdraw"].includes(P.p)) { // exact: Max leaves no dust and never asks for too much
      const d = assetDec(a), r = (tokMaxRaw(P) * BigInt(p)) / 100n; P.pct = p; P.amount = r ? rawStr(r, d, Math.min(d, 6)) : "";
      if (p === 100 && r) P.exact = { s: P.amount, raw: r };
      if (P.fiat) coinToFiat(P, a); return patchPanel();
    }
    const max = P.p === "earn" ? stakeMax(P) : P.p === "send" || P.p === "swap" ? sendMax() : P.p === "protect" ? sendMaxProtect() : (a === "usdc" ? S.vault?.usdc?.available : S.vault?.main?.available) || 0;
    const units = Math.floor((max * p) / 100), x = A(a);
    P.pct = p; P.amount = units ? String(Math.floor((units / x.base) * 10 ** x.dec) / 10 ** x.dec) : "";
    if (P.fiat) coinToFiat(P, P.p === "earn" ? "native" : a); // shows its value; the coin amount stays exact
    patchPanel();
  },
  paste: async () => { const P = S.panel; try { P.to = (await navigator.clipboard.readText()).trim(); P.pasteErr = false; if (await sendFollowAddr(P.to)) return; renderPanel(); } catch (_) { if (P?.p === "send") { P.pasteErr = true; renderPanel(); } else toast("Couldn't read the clipboard", "err"); } },
  review: async () => {
    if (S.panel.named?.addr && S.panel.named.name === S.panel.to.trim()) { S.panel.toName = S.panel.named.name; S.panel.to = S.panel.named.addr; }
    const P = S.panel, usd = usdOf(parseAmt(P.amount, P.asset), P.asset);
    const lim = await limitCheck(usd); if (lim) return toast(lim, "err");
    P.newTo = !(await knownDest(P.to.trim())); P.lookalike = P.newTo ? await lookalikeOf(P.to.trim()) : null; P.step = "review"; P.anim = true;
    const G = S.guard; P.coolUntil = G.cool && usd != null && usd >= G.coolOver ? Date.now() + G.cool * 1000 : 0; if (P.coolUntil) bump("cool");
    renderPanel(); if (P.coolUntil) coolTick();
  },
  kind: (el) => { const P = S.panel; if ((P.kind || "strong") !== el.dataset.k) { P.kindT = Date.now(); haptic("select"); } P.kind = el.dataset.k; renderPanel(); },
  "create-vault": async () => {
    if (!canSafe(S.net)) { toast(`The Safe isn't on ${NETS[S.net]?.name || "this network"} yet. Nothing was sent.`, "err"); return; }
    const P = S.panel, back = P.p;
    await txRun(async () => { const r = await openSafeEverywhere(P.kind || "strong"); P.opened = r; }, null, { t: "vault" });
    if (P.opened?.done?.length > 1) toast(P.opened.skipped.length ? `Your Safe is open on ${P.opened.done.length} networks. ${P.opened.skipped.map((k) => NETS[k].name).join(", ")} opens with your first deposit there.` : "Your Safe is open on every network.", "win");
    // Opened from Protect: carry straight on to protecting, no detour through a done screen.
    if (back === "protect" && S.panel === P && P.step === "done") { P.step = "form"; if (!(P.opened?.done?.length > 1)) toast("Your Safe is open", "win"); const e = await eng(); P.reserve = await e.reserve(P.asset); renderPanel(); }
  },
  "do-protect": () => { const P = S.panel, units = parseAmt(P.amount, P.asset); if (!units) return;
    if (!canSafe(S.net)) { toast(`The Safe isn't on ${NETS[S.net]?.name || "this network"} yet. Nothing was sent.`, "err"); renderPanel(); return; } if (isCo(S.net) && !S.vault) return openPanel("protect", { a: P.asset }); P.sent = units;
    txRun(async () => { const e = await eng(); if (!S.vault) { await e.createVault(safeKind() || "strong"); S.vault = await e.vault().catch(() => null) || S.vault; await syncRulesTo(S.net, e); } const sig = await e.protect(P.asset, engAmt(P, P.asset, units)); if (isTokA(P.asset)) await rememberSafeTok(S.net, tokAddrOf(P.asset)); return sig; }, null, { t: "protect", a: P.asset, n: isTokA(P.asset) ? Number(sendRaw(P, P.asset)) : units, ...tokLog(P.asset) }); },
  "safe-pick": async (el) => {
    // Withdraw with a single coin in the Safe: straight to its amount, no "which coin?" with one answer
    if (el.dataset.p === "withdraw") { const one = worth().items.filter((i) => i.sav > 0); if (one.length === 1) { await useNet(one[0].k); openPanel("withdraw", { a: one[0].a }); const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); return renderPanel(); } }
    openPanel("pick", { back: el.dataset.p }); },
  // Opening a Bitcoin or XRP Safe, and its recovery key
  "co-step": (el) => { const P = S.panel, to = el.dataset.s; P.err = null;
    if (to === "words") P.words ||= newRecoveryWords();
    if (to === "quiz") { const a = Math.floor(Math.random() * 12); let b = Math.floor(Math.random() * 11); if (b >= a) b++; P.q = [a, b].sort((x, y) => x - y); }
    P.cs = to; renderPanel(); },
  "co-chk": () => { S.panel.ok = !S.panel.ok; renderPanel(); },
  "co-quiz": () => { const P = S.panel, w = P.words.split(" ");
    P.qv = Object.fromEntries(P.q.map((i) => [i, document.querySelector(`[data-co-q="${i}"]`)?.value || ""]));
    const bad = P.q.some((i) => normWords(P.qv[i]) !== w[i]);
    if (bad) { P.err = "That doesn't match. Check your paper."; return renderPanel(); }
    P.rec = recoveryPub(P.words); P.words = P.qv = null; P.err = null; P.cs = "kind"; renderPanel(); },
  "co-enter": () => { const P = S.panel, v = document.querySelector("[data-co-w]")?.value || "";
    if (!isRecoveryWords(v)) { P.err = "Those aren't 12 valid recovery words. Check each word and its order."; return renderPanel(); }
    P.rec = recoveryPub(v); P.words = null; P.err = null; P.cs = "kind"; renderPanel(); },
  "co-kind": (el) => { S.panel.kind = el.dataset.k; renderPanel(); },
  "co-open": async () => { const P = S.panel; if (!P.rec) return; P.cs = "opening"; P.at = 0; P.err = null; renderPanel();
    try {
      if (S.net !== P.k) await useNet(P.k);
      const e = await eng(); await e.createVault(P.kind || "strong", { recovery: P.rec, onStep: (i) => { P.at = i; if (S.panel === P) renderPanel(); } });
      P.at = 9; if (S.panel === P) renderPanel(); haptic("success");
      S.vault = (await e.vault().catch(() => null)) || S.vault; await logActivity({ t: "vault" }); S.all = null; loadAll();
      toast(`Your ${coName(P.k)} Safe is open`, "win");
      if (S.panel === P) { S.panel = null; openPanel("protect", { a: P.a || "native" }); S.panel.reserve = await e.reserve(S.panel.asset); renderPanel(); }
    } catch (x) { P.cs = "kind"; P.err = (await eng()).explain?.(x)?.message || x.message; if (S.panel === P) renderPanel(); }
  },
  "co-net": (el) => { const P = S.panel; P.k = el.dataset.n; P.err = P.msg = null; renderPanel(); },
  "co-mode": (el) => { const P = S.panel; P.mode = el.dataset.m; P.err = P.msg = null; renderPanel(); },
  "co-wid": (el) => { S.panel.wid = el.dataset.id; renderPanel(); },
  "co-run": async (el) => { const P = S.panel, m = el.dataset.m, box = document.querySelector("[data-co-w]"), words = box?.value || ""; P.err = P.msg = null;
    if (!isRecoveryWords(words)) { P.err = "Those aren't 12 valid recovery words. Check each word and its order."; return renderPanel(); }
    const k = P.k || (openVaults().find((r) => isCo(r.k) && r.k === S.net) || openVaults().find((r) => isCo(r.k))).k;
    P.busy = true; renderPanel();
    try {
      if (S.net !== k) await useNet(k);
      const e = await eng();
      if (m === "check") { if (await e.recovery.check(words)) P.msg = "These words are this Safe's recovery key."; else P.err = "These words aren't this Safe's recovery key."; }
      if (m === "release") { await e.recovery.release(words, el.dataset.id); await logActivity({ t: "release", k }); P.msg = "Released. It's on its way."; P.mode = null; loadAll(); }
      if (m === "rescue") { const d = await e.recovery.rescueInto(words); const n = d.done.length, at = Math.max(0, ...d.waiting);
        P.msg = n ? `Moved from ${n === 1 ? "your old Safe" : `${n} old Safes`}. It arrives in a few minutes.` : at ? `Started. Come back with your words ${relWhen(at)} to finish. The old wallet can't take anything out meanwhile.` : "No other Safe of these words has anything to move."; P.mode = null; loadAll(); }
      haptic(P.err ? "error" : "success");
    } catch (x) { P.err = x.message; haptic("error"); }
    P.busy = false; if (S.panel === P) renderPanel();
  },
  /** Your recovery key asked to move this Safe: this wallet can stop it during the 7 days. */
  "co-stop": async (el) => { el.disabled = true; const k = el.dataset.n;
    try { const { dev } = await local.get("dev"), e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }); await e.stopRescue(); toast("Stopped. Your Safe stays with this wallet.", "win"); }
    catch (x) { toast(errText(x), "err"); }
    await refresh(); await loadAll(); render(); },
  "tc-go": async (el) => {
    const k = el.dataset.k; await useNet(k);
    if (k === "sol") return actions.faucet(el);
    const N = NETS[k], addr = ENG?.address ? String(ENG.address) : ACCT?.evm?.address;
    try { await navigator.clipboard.writeText(addr); toast(`Your ${N.name} address is copied: paste it on the faucet page.`); } catch (_) { toast(`Your address: ${short(addr)}. Paste it on the faucet page.`, "info"); }
    window.open(N.faucet, "_blank");
  },
  faucet: async (el) => {
    const N = NETS[S.net]; if (N.key !== "sol" || !ENG?.address) return window.open(N.faucet, "_blank");
    if (S.fauBusy) return; S.fauBusy = true;
    const btn = el?.closest("button"), was = btn?.innerHTML; if (btn) { btn.classList.add("busy"); btn.innerHTML = `<i class="spin"></i>${esc(trText("Sending test coins…", S.lang))}`; }
    try {
      const r = await fetch(FAUCET_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: String(ENG.address) }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { haptic("success"); toast(`${j.sol} test SOL is on its way`, "win"); setTimeout(refresh, 2500); setTimeout(() => { refresh(); loadAll(); }, 8000); }
      // Ecrin's faucet is empty, paused or busy: Solana's own faucet always works (sign in with GitHub there).
      else if (r.status >= 500 || j.busy) { toast(`${j.error ? j.error + " " : ""}Opening Solana's faucet instead: paste your address there.`, "err"); try { await navigator.clipboard.writeText(String(ENG.address)); } catch (_) {} window.open(N.faucet, "_blank"); }
      else toast(j.error || "Couldn't get test coins. Try again in a minute.", "err");
    } catch (_) { toast("Couldn't reach Ecrin. Check your connection and try again.", "err"); }
    finally { S.fauBusy = false; if (btn?.isConnected) { btn.classList.remove("busy"); btn.innerHTML = was; } }
  },
  "do-withdraw": async () => { const P = S.panel;
    if (S.guard.late && isLate() && !P.lateOk) {
      const c = await choose({ icon: I.moon, title: "It's late.", text: careP("Your Safe will hold this until you're sure. If you still want it in the morning, it'll be here."), safe: "Sleep on it", go: "Start anyway", fine: "Shown between midnight and 6 AM. Change it in Settings → Safety." });
      if (c !== "go") { closePanel(); toast("Your Safe has it. Sleep well.", "win"); return; }
      P.lateOk = true;
    }
    if (P.step !== "review") { P.step = "review"; renderPanel(); return; } // look it over first
    const units = parseAmt(P.amount, P.asset), dest = P.dest || ENG.address; P.sent = units; P.step = null;
    const amount = engAmt(P, P.asset, units);
    txRun(async () => (await eng()).request(P.asset, dest, amount), null, { t: "withdraw", a: P.asset, n: isTokA(P.asset) ? Number(sendRaw(P, P.asset)) : units, ...tokLog(P.asset) }); },
  "wd-to": () => { const P = S.panel; P.to = P.dest || ""; P.step = "to"; renderPanel(); setTimeout(() => $("#panel [data-wdto]")?.focus(), 60); },
  "wd-to-ok": () => { const P = S.panel, v = String(P.to || "").trim();
    if (!v) { P.dest = null; P.step = null; renderPanel(); return; }
    if (!ENG?.isAddress(v)) return toast(`That isn't a ${addrHint(NETS[S.net])}.`, "err");
    const k = ENG.key?.(v) || v;
    P.dest = mineAddr(k) ? null : String(k); P.step = null; renderPanel(); },
  "wd-mine": () => { const P = S.panel; P.dest = null; P.to = ""; P.step = null; renderPanel(); },
  "bug-send": async () => {
    const P = S.panel; if (P.busy) return;
    if (String(P.text || "").trim().length < 5) { const keep = S.lastErr; toast("Tell us a little more about what happened.", "err"); S.lastErr = keep; return; }
    P.busy = true; renderPanel();
    try {
      const r = await fetch(REPORT_URL, { signal: AbortSignal.timeout?.(20000), method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: P.k === "support" ? "support" : "report", text: P.text, contact: P.who || "", info: bugInfo() }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Couldn't send it. Try again in a minute.");
      P.sent = true; haptic("success");
    } catch (e) { toast((e.name !== "TimeoutError" && e.message) || "Couldn't reach Ecrin. Check your connection and try again.", "err"); }
    P.busy = false; renderPanel();
  },
  "wd-pick": (el) => { const P = S.panel; P.to = el.dataset.a; renderPanel(); },
  "wd-back": () => { const P = S.panel; P.step = null; renderPanel(); },
  "safe-go": async (el) => { el.disabled = true; await useNet(el.dataset.n); openPanel(el.dataset.p); if (el.dataset.p === "protect") { const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); renderPanel(); } },
  "buy-pick": async (el) => { const k = el.dataset.n; BUY.coin = el.dataset.a === "usdc" ? "usdc" : "native"; if (k !== S.net) await useNet(k); renderPanel(); },
  "buy-coin": (el) => { BUY.coin = el.dataset.v === "usdc" ? "usdc" : "native"; renderPanel(); },
  "buy-tab": (el) => { BUY.tab = el.dataset.v === "sell" ? "sell" : "buy"; renderPanel(); },
  "buy-go": async (el) => {
    if (BUY.busy) return;
    const sell = el?.dataset?.k === "sell", tab = globalThis.chrome?.tabs?.create, w = tab ? null : window.open("", "_blank"); // a blank tab first, so phones don't block it
    BUY.busy = true; renderPanel();
    try {
      const N = NETS[S.net], sup = buyCoins()?.[S.net.replace(/m$/, "")] || { native: true, usdc: true, sell: true }, ext = rampId();
      const coinK = !sell && N.usdc && sup.usdc && (BUY.coin === "usdc" || !sup.native) ? "usdc" : "native";
      const q = new URLSearchParams({ net: S.net, addr: ENG.address, coin: coinK, ext, lang: S.lang === "fr" ? "fr" : "en", theme: look() === "light" ? "light" : "dark" });
      const r = await fetch(`${BUY.api}${sell ? "/sell" : ""}?${q}`, { cache: "no-store" }), d = await r.json().catch(() => ({}));
      if (!r.ok || !/^https:\/\/(buy|sell)(-sandbox)?\.moonpay\.com\//.test(d.url || "")) throw new Error(d.error || "MoonPay can't be reached right now. Try again in a moment.");
      await rampAdd({ ext, kind: sell ? "sell" : "buy", net: S.net, coin: coinK });
      if (tab) chrome.tabs.create({ url: d.url }); else if (w) w.location.href = d.url; else location.href = d.url;
    } catch (e) { w?.close(); toast(errText(e), "err"); }
    BUY.busy = false; renderPanel();
  },
  // A sale: MoonPay gave the address to send to; Send opens filled in, and nothing leaves until you confirm
  "ramp-send": async (el) => {
    const r = (S.ramp || []).find((x) => x.ext === el.dataset.ext); if (!r?.deposit) return;
    if (!netKeys().includes(r.net)) return toast("Switch to the network of this sale first (Settings → Networks).", "err");
    if (S.panel) { S.panel = null; $("#panel").innerHTML = ""; }
    await useNet(r.net);
    openPanel("send", { a: "native", to: r.deposit, amount: r.crypto != null ? String(r.crypto) : "", payLabel: "MoonPay sale", tag: r.depositTag || "" });
    const e = await eng(); S.panel.reserve = await e.reserve("native"); renderPanel();
  },
  "ramp-hide": async (el) => { const r = (S.ramp || []).find((x) => x.ext === el.dataset.ext); if (r) r.status = "hidden-completed"; await local.set({ ramp: S.ramp }); render(); },
  "earn-open": (el) => { earnKeep(); openPanel("earn", { k: el.dataset.n }); },
  "earn-net": async (el) => { const P = S.panel, k = el.dataset.n; if (k === S.net) return; P.k = k; P.st = undefined; renderPanel(); await useNet(k); P.st = undefined; loadEarn(true); },
  "earn-stake": async () => { const P = S.panel; P.mode = "stake"; P.amount = ""; P.pct = null; P.asset = "native";
    P.reserve = await (await eng()).reserve("native"); P.src = sendMaxProtect() > 0 && !(P.v?.main?.available > sendMaxProtect()) ? "wallet" : "safe"; renderPanel(); },
  "earn-src": (el) => { const P = S.panel; P.src = el.dataset.v === "safe" ? "safe" : "wallet"; P.amount = ""; P.pct = null; patchPanel(); },
  "earn-unstake": (el) => { const P = S.panel; if (!el.dataset.id) return; P.mode = "unstake"; P.id = el.dataset.id; renderPanel(); },
  "do-stake": () => { const P = S.panel, units = parseAmt(P.amount, "native"), from = P.src || "safe"; if (!units || units > stakeMax(P)) return;
    P.kind = "stake"; P.sent = units;
    txRun(async () => { const e = await eng();
      if (from === "wallet" && !S.vault && !P.v) { await e.createVault(safeKind() || "strong"); S.vault = await e.vault().catch(() => null) || S.vault; await syncRulesTo(S.net, e); }
      return e.staking.stake(units, from); }, () => { P.mode = "home"; P.st = undefined; }, { t: "stake", a: "native", n: units }); },
  "do-unstake": () => { const P = S.panel, x = (P.st?.items || []).find((y) => String(y.id) === String(P.id)); if (!x) return;
    P.kind = "unstake"; P.sent = x.amount; txRun(async () => (await eng()).staking.unstake(x), () => { P.mode = "home"; P.st = undefined; }, { t: "unstake", a: "native", n: x.amount }); },
  "earn-reclaim": (el) => { const P = S.panel, x = (P.st?.items || []).find((y) => String(y.id) === el.dataset.id); if (!x) return;
    const to = el.dataset.to === "wallet" ? "wallet" : "safe"; P.kind = to === "wallet" ? "reclaimW" : "reclaim"; P.sent = x.amount;
    txRun(async () => (await eng()).staking.reclaim(x, to), () => { P.mode = "home"; P.st = undefined; }, { t: to === "wallet" ? "withdraw" : "reclaim", a: "native", n: x.amount }); },
  // The Safe screen: a withdrawal's details and a rule's explanation open in place (nothing is redrawn)
  "vt-rec": (el) => { const c = el.closest(".vt-rec"), on = c.classList.toggle("open"); (S.vtOpen ||= {})[el.dataset.k] = on; el.setAttribute("aria-expanded", on); c.querySelector(".vt-det").toggleAttribute("inert", !on); },
  "vt-tip": (el) => { const p = el.nextElementSibling, on = p.hidden; p.hidden = !on; (S.vtTip ||= {})[el.dataset.k] = on; el.setAttribute("aria-expanded", on); },
  "vt-more": () => { S.panel.vtMore = !S.panel.vtMore; renderPanel(); },
  "cancel-w": async (el) => {
    // Cancelling gets the same sheet as every other money move: live steps, then a clear receipt.
    const k = el.dataset.n, a = el.dataset.a, id = Number(el.dataset.id), N = NETS[k];
    const row = openRows().find((r) => r.k === k), list = safeSide(a, row?.v)?.withdrawals;
    const w = (list || []).find((x) => x.id === id) || { amount: 0, dest: "" };
    S.panel = { p: "kept", k, a, id, amount: w.amount, dest: String(w.dest || ""), step: "sending" };
    const P = S.panel; ntName(P, "cancel", amtOn(w.amount, a, k), unitOfA(a, k), k); motionStart(P, STEPS(N, "Kept in your Safe")); renderPanel(true);
    try {
      await useNet(k); const sig = await (await eng()).cancel(a, id); P.sig = typeof sig === "string" ? sig : P.sig; motionEnd(P);
      await logActivity({ t: "cancel", a, n: w.amount, w: { id, dest: P.dest, at: w.readyAt }, ...tokLog(a, k), sig: P.sig }); P.step = "done"; haptic("success");
      if (S.panel === P) renderPanel(); else txNote(P, "ok");
      refresh().then(() => { loadActivity(); loadAll(); });
    } catch (e) { txEvents.sent = null; txNote(P, "off"); if (S.panel === P) closePanel(); toast(errText(e), "err"); }
  },

  // Release: the same sheet as every money move (an opening lock, live steps, a receipt), then on Home a diamond
  // flies out of the Safe into your Wallet.
  execute: async (el) => {
    if (!(await confirmBio("Release"))) return;
    const k = el.dataset.n, a = el.dataset.a, id = Number(el.dataset.id), N = NETS[k];
    const row = openRows().find((r) => r.k === k), list = safeSide(a, row?.v)?.withdrawals;
    const w = (list || []).find((x) => x.id === id) || { amount: 0, dest: "" };
    const waited = row?.v?.main?.withdrawDelay || 0;
    if (S.panel) S.pstack = [];
    S.panel = { p: "released", k, a, id, amount: w.amount, dest: String(w.dest || ""), waited, step: "sending" };
    const P = S.panel, away = w.dest && !isOwnAddress(w.dest); ntName(P, away ? "releaseOut" : "release", amtOn(w.amount, a, k), unitOfA(a, k), k); motionStart(P, STEPS(N, w.dest && String(w.dest) !== String((await eng()).address) ? "Sent" : "In your Wallet")); renderPanel(true);
    try {
      await useNet(k); const sig = await (await eng()).execute(a, id, el.dataset.d); P.sig = typeof sig === "string" ? sig : P.sig; motionEnd(P);
      await logActivity({ t: "release", a, w: { id, n: w.amount, dest: P.dest, at: w.readyAt }, ...tokLog(a, k), sig: P.sig }); P.step = "done"; haptic("success");
      if (S.panel === P) renderPanel(); else txNote(P, "ok");
      refresh().then(() => { loadActivity(); loadAll(); });
    } catch (e) { txEvents.sent = null; txNote(P, "off"); if (S.panel === P) closePanel(); toast(errText(e), "err"); }
  },
  // Settings → Networks: Mainnet or Testnet. The same network family stays selected where it can (Solana ↔ Solana).
  "pw-eye": (el) => { const i = el.parentElement.querySelector("input"); const show = i.type === "password"; i.type = show ? "text" : "password"; el.innerHTML = show ? I.eyeOff : I.eye; el.setAttribute("aria-label", show ? "Hide password" : "Show password"); i.focus(); },
  "net-mode": async (el) => {
    const m = el.dataset.v; if (m === (S.mode || DEFAULT_MODE)) return;
    const was = NETS[S.net]; S.mode = m; await local.set({ netMode: m });
    // Apps connected through WalletConnect were given the other mode's networks: disconnect them, so none keeps
    // talking to the wrong one. They reconnect with a fresh code.
    local.get("wcOn").then(({ wcOn }) => (WC || wcOn) && wcClient().then(async (c) => { const list = c.sessions(); for (const x of list) await c.disconnect(x.topic).catch(() => {}); if (list.length) toast(`Disconnected ${list.length} app${list.length > 1 ? "s" : ""}. Reconnect them on ${m === "main" ? "Mainnet" : "Testnet"}.`); })).catch(() => {});
    const keys = netKeys(); S.net = keys.find((k) => NETS[k].name === was?.name) || keys[0]; await local.set({ net: S.net });
    Object.assign(S, { bal: null, vault: undefined, all: null, extra: null, extraSnap: false, extraPart: false, hist: null, histAt: 0, activity: null, series: {}, drawChart: true, lnOk: false, lnSh: null, allWait: null }); ENG = null; tokWait();
    toast(m === "main" ? "Mainnet" : "Testnet: test coins with no value", m === "main" ? "" : "win");
    // From the Swap screen's "Switch to Mainnet": open the real Swap (any coin, any network), not the Solana-only one.
    if (m === "main" && S.panel?.p === "swap" && !S.panel.jup) { S.panel = null; $("#panel").innerHTML = ""; await restoreSnap(); openPanel("swap"); }
    else { await restoreSnap(); renderPanel(); }
    await eng(); refresh(); loadAll(); loadActivity(); loadSeries();
  },
  net: async (el) => { S.net = el.dataset.n; await local.set({ net: S.net }); S.bal = null; S.vault = undefined; ENG = null; S.drawChart = true; closePanel(); await eng(); loadActivity(); refresh(); loadSeries(); },
  "row-send": async (el) => { if (el.dataset.n !== S.net) { S.net = el.dataset.n; await local.set({ net: S.net }); S.bal = null; S.vault = undefined; ENG = null; await eng(); loadActivity(); await refresh(); } openPanel("send", { a: el.dataset.a }); const e = await eng(); S.panel.reserve = await e.reserve(S.panel.asset); renderPanel(); },
  "net-go": async (el) => { if (el.dataset.n !== S.net) await actions.net(el); else closePanel(); },
  tab: async (el) => { if (S.tab !== el.dataset.t) { S.tabT0 = performance.now(); S.tabSynced = false; } S.tab = el.dataset.t; render(); if (S.tab === "activity") loadActivity(); },
  "range-next": async () => { const o = ["1", "7", "30", "365"]; S.range = o[(o.indexOf(S.range) + 1) % o.length]; await local.set({ range: S.range }); render(); loadSeries(); },
  range: async (el) => { S.range = el.dataset.d; await local.set({ range: S.range }); S.drawChart = true; render(); if (S.panel?.p === "tok") { renderPanel(); loadSeriesFor(S.panel.cg).then(() => S.panel?.p === "tok" && renderPanel()); } else if (S.panel?.p === "worth") { renderPanel(); loadSeries().then(() => S.panel?.p === "worth" && (S.drawChart = true, renderPanel())); } else loadSeries(); },
  num: async (el) => { S.nums[el.dataset.k] = el.dataset.v; applyNums(); await local.set({ nums: S.nums }); renderPanel(); render(); },
  autolock: async (el) => { S.autolock = Number(el.dataset.v); await local.set({ autolock: S.autolock }); await touch(); renderPanel(); },
  card: async (el) => { const id = cardId(el.dataset.v); if (id === S.card && !isLive(id)) return; S.card = id; haptic("select"); if (!isLive(id)) warmCard(id); local.set({ card: id }); renderPanel(); if (isLive(id)) playCard($("#panel"), id, 0); if (S.screen === "home") bgDraw("root", render); },
  theme: async (el) => { S.theme = el.dataset.v; applyTheme(); await local.set({ theme: S.theme }); render(); renderPanel(); },
  lock: async () => { await session.clear(); chrome.runtime.sendMessage({ type: "lock" }).catch(() => {}); ACCT = ENG = null; S.panel = S.tabs = null; guardScreen(); S.counted = false; S.entered = false; S.lnOk = false; S.lnSh = null; S.allWait = null; lnWas = null; $("#panel").innerHTML = ""; $("#panel").classList.remove("in"); document.body.classList.remove("stacked"); go("unlock"); },
  forget: async () => { if (await ask("You'll need your recovery phrase to use it again. Your money stays on the blockchain.", { title: "Remove this wallet from this device?", ok: "Remove wallet", danger: true })) forget(); },
};

async function forget() { S.recvNotify = false; await Promise.race([recvSync(), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}); await chrome.storage.local.clear(); await session.clear(); location.reload(); }

async function saveWallet(phrase, pw) {
  await local.set({ box: await seal(phrase, pw) });
  await session.set({ phrase: normalize(phrase) });
  await useAccount(phrase); await touch();
}

// A confirming gesture acts only on what was on screen when it began: the same sheet, account,
// network, amount and destination, with the app in front. Anything else and it does nothing.
const gestureKey = () => { const P = S.panel; return P ? [P.p, P.step, P.amount, P.asset, P.to, P.raw, P.n, P.m, P.x, S.net].map((v) => String(v ?? "")).join("|") : ""; };
function gestureSnap() { return { P: S.panel, acct: ACCT, key: gestureKey() }; }
function gestureStill(g) { return !document.hidden && !!g.P && S.panel === g.P && ACCT === g.acct && gestureKey() === g.key; }

// The send confirmation needs a press and hold: a stray click can't send money.
function bindHolds(root) {
  root.querySelectorAll("[data-hold]:not([disabled])").forEach((b) => {
    if (b.__bound) return; b.__bound = true;
    let t0 = 0, raf = 0, snap = null;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; snap = null; b.style.setProperty("--h", 0); b.classList.remove("holding"); document.removeEventListener("visibilitychange", stop); };
    const tick = () => {
      if (!snap || !b.isConnected || !gestureStill(snap)) return stop();
      const k = Math.min(1, (performance.now() - t0) / 850); b.style.setProperty("--h", k);
      if (k < 1) raf = requestAnimationFrame(tick); else { stop(); confirmSend(); }
    };
    const start = (e) => {
      if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; if (e.repeat || raf) return;
      if (e.type === "pointerdown" && (e.button > 0 || !e.isPrimary)) return;
      e.preventDefault(); snap = gestureSnap(); t0 = performance.now(); b.classList.add("holding");
      document.addEventListener("visibilitychange", stop); raf = requestAnimationFrame(tick);
    };
    b.addEventListener("pointerdown", start); b.addEventListener("keydown", start);
    // Lifting the finger early, a system interruption (pointercancel), leaving the button or the app all stop the hold.
    ["pointerup", "pointerleave", "pointercancel", "lostpointercapture", "keyup", "blur", "contextmenu"].forEach((ev) => b.addEventListener(ev, stop));
  });
}

async function xSendNow() {
  const P = S.panel, t = (S.extra || []).find((x) => x.mint === P.m && x.k === P.n);
  if (S.upd?.must) return toast("A security update is required before you can send. Update Ecrin Wallet first.", "err");
  const { dev } = await local.get("dev"); const e = engine({ web3, ethers, acct: ACCT, net: t.k, dev: dev || {} });
  P.step = "sending"; P.sig = null; ntName(P, "send", numShow(P.amount), t.symbol || tokName(t), t.k); motionStart(P, STEPS(NETS[t.k])); renderPanel();
  try {
    const sig = await e.sendToken(t, P.to, BigInt(P.raw)); P.sig = typeof sig === "string" ? sig : P.sig; motionEnd(P); await rememberDest(P.to); P.step = "done"; loadExtras(dev);
    const k = `act:${t.k}:${e.address}`, o = await local.get(k); await local.set({ [k]: [{ at: Date.now(), t: "tsend", to: P.to, n: Number(P.amount), sym: t.symbol || tokName(t), sig: P.sig }, ...(o[k] || [])].slice(0, 60) });
  }
  catch (err) { console.warn(err); txEvents.sent = null; P.mo = null; txNote(P, "off"); P.step = "review"; toast(errText(err), "err"); }
  if (S.panel === P) renderPanel(); else if (P.step === "done") txNote(P, "ok");
}
async function confirmSend() {
  if (S.panel?.p === "xtok") return xSendNow();
  if (S.panel?.p === "swap") return swapNow();
  if (S.panel?.p === "bridge") return bridgeNow();
  const P = S.panel, units = parseAmt(P.amount, P.asset), to = P.to.trim();
  P.sent = units;
  const lim = await limitCheck(usdOf(units, P.asset)); if (lim) { P.step = "form"; renderPanel(); return toast(lim, "err"); }
  if (S.upd?.must) return toast("A security update is required before you can send. Update Ecrin Wallet first.", "err");
  // The sheet stays and follows the transfer (Astra, round 2): submitted, then confirmed. Close it any time: the transfer
  // keeps going and the small pill reports the outcome. "Declined, nothing was sent" is said only when nothing reached
  // the network; once it was broadcast, an unknown outcome reads "Checking status, don't send it again".
  const a = P.asset, net = S.net, nm = bookName(to), what = `${amt(units, a)} ${A(a).unit}`, who = nm || short(to), usd = usdOf(units, a);
  P.step = "sending"; P.sig = null; P.out = null; P.broadcast = false; ntName(P, "send", amt(units, a), A(a).unit, net); motionStart(P, STEPS(NETS[net]));
  const prev = txEvents.sent; txEvents.sent = (id) => { prev?.(id); P.broadcast = true; P.sig = P.sig || id; if (S.panel === P && P.step === "sending") patchPanel(); else txNote(P); };
  renderPanel();
  const here = () => S.panel === P;
  try {
    S.lastTx = Date.now(); const e = await eng(); const sig = await e.send(a, to, engAmt(P, a, units), { speed: P.speed, tag: P.tag || null }); S.lastTx = Date.now();
    P.sig = typeof sig === "string" ? sig : P.sig; P.broadcast = true; motionEnd(P);
    await rememberDest(to); await countSpend(usd); await logActivity({ t: "send", a, n: units, to, sig: typeof sig === "string" ? sig : null });
    if (S.bal && S.net === net && !isTokA(a)) { const k = a === "usdc" ? "usdc" : "native"; S.bal = { ...S.bal, [k]: Math.max(0, Number(S.bal[k] || 0) - units), ...(k === "usdc" ? { usdcRaw: undefined } : {}) }; render(); }
    haptic("success"); if (S.sentNotify !== false) notifyHere(`Sent ${what} to ${who}`, `Sent ${A(a).unit} to ${who}`);
    P.step = "done"; P.doneAt = Date.now();
    if (here()) renderPanel(); else txNote(P, "ok");
    refresh().then(() => { loadActivity(); loadAll(); });
  } catch (err) {
    console.warn(err); txEvents.sent = null; P.mo = null;
    const unknown = String(err?.message) === "UNCONFIRMED";
    P.step = unknown ? "unknown" : P.broadcast ? "failed" : "declined"; P.err = errText(err);
    if (here()) renderPanel(); else { S.moLast = P; const t = unknown ? "" : lostTxt(P, err); haptic("error");
      txNote(P, unknown || !t ? "warn" : "err", t ? { title: t } : { title: "Not confirmed yet", detail: "Check Activity before you send it again." }); }
    if (P.broadcast) refresh().then(() => { loadActivity(); loadAll(); });
  }
}
/** One diamond for every outcome (Astra's sharp outline): a clock while it travels or is unknown, a check once
 *  confirmed, a cross when it was declined or failed. */
function outcomeArt(kind) {
  const ic = kind === "lock" ? `<path d="M108 115v-8a12 12 0 0 1 24 0v8"/><path d="M102 124v-5q0-4 4-4h28q4 0 4 4v17q0 4-4 4h-28q-4 0-4-4z"/>` : kind === "ok" ? `<path d="M99 120l13 13 30-30"/>` : kind === "x" ? `<path d="M106 106l28 28M134 106l-28 28"/>` : `<circle cx="120" cy="120" r="15"/><path d="M120 111v10l7 5"/>`;
  return `<svg class="pr-seal" viewBox="0 0 240 240" aria-hidden="true"><g class="pr-echo">${[1.085, 1, 0.9].map((k, i) => `<path opacity="${[0.14, 0.32, 0.23][i]}" d="${SEAL_D}" transform="translate(120 120) scale(${k}) translate(-120 -120)"/>`).join("")}</g><path class="pr-trace" d="${SEAL_D}"/><g class="pr-icon">${ic}</g></svg>`;
}
function sendStatusView(P) {
  const a = P.asset, N = NETS[S.net], to = P.to.trim(), nm = bookName(to), who = nm ? esc(nm) : `<span class="mono">${esc(short(to))}</span>`, what = `${mask(amt(P.sent, a))} ${A(a).unit}`;
  const foot = (btns) => `<div class="pfoot ${btns.length > 1 ? "two " : ""}snd-foot pr-acts">${btns.join("")}</div>`;
  if (P.step === "receipt") {
    const e = ENG, link = P.sig && !/^demo/.test(P.sig) && N.explorer ? N.explorer("tx", P.sig) : null, row = (k, v) => `<div class="rv-r"><span>${k}</span><b>${v}</b></div>`;
    return `${phead("Receipt")}<div class="pr pr-rc"><div class="rc-amt">${assetCoin(a, "lg")}<b>${what}</b><small class="ok-dot">Confirmed</small></div>
      <div class="rv-card">${row("From", esc(acNm(curAcct().name)))}${row("To", nm ? esc(nm) : `<span class="mono">${esc(short(to))}</span>`)}${row("Network", esc(nname(N)))}${row("Network fee", esc(frNum(e?.feeText?.() || "")))}</div></div>
      ${foot([link ? `<a class="btn xl ghost" href="${esc(link)}" target="_blank" rel="noopener">View transaction</a>` : `<button class="btn xl ghost" data-act="close">Done</button>`])}`;
  }
  if (P.step === "sending" || P.step === "done") {
    const save = P.step === "done" && !nm ? `<div class="book-save"><input data-bookname placeholder="Name this address (optional)" maxlength="24" autocomplete="off"/><button class="btn sm" data-act="book-save">Save</button></div>` : "";
    return sealView(P, { icon: "send", head: "Send", title: [P.broadcast ? "Transfer submitted" : "Sending", "Transfer confirmed"], what: `${what} · ${who}`,
      runNote: P.broadcast ? `Waiting for confirmation on ${esc(nname(N))}.` : "Signing on this device.", note: `It's in ${nm ? esc(nm) : "the recipient"}'s wallet now.`,
      rows: [["To", nm ? esc(nm) : `<span class="mono">${esc(short(to))}</span>`]], extra: save,
      runBtns: `<button class="btn xl ghost" data-act="snd-activity">View activity</button>`,
      doneBtns: `<button class="btn xl ghost" data-act="snd-receipt">View receipt</button><button class="btn primary xl" data-act="close">Done</button>` });
  }
  const st = {
    sending: ["clock", P.broadcast ? "Transfer submitted" : "Sending", `${what} · ${who}<br><span class="pr-sub">${P.broadcast ? `Waiting for confirmation on ${esc(nname(N))}.` : "Signing on this device."}</span>`, [`<button class="btn xl ghost" data-act="snd-activity">View activity</button>`]],
    done: ["ok", "Transfer confirmed", `${what} · ${who}`, [`<button class="btn xl ghost" data-act="snd-receipt">View receipt</button>`, `<button class="btn primary xl" data-act="close">Done</button>`]],
    declined: ["x", "Transfer declined", "Nothing was sent. Check the details before trying again.", [`<button class="btn primary xl" data-act="snd-edit">Edit transfer</button>`]],
    failed: ["x", "Transfer failed", "", [`<button class="btn primary xl" data-act="snd-edit">Edit transfer</button>`]],
    unknown: ["clock", "Checking status", "This transfer may still go through. Don't send it again.", [`<button class="btn primary xl" data-act="snd-activity">View activity</button>`]],
  }[P.step];
  const why = (P.step === "declined" || P.step === "failed") && P.err ? `<p class="pr-note pr-why">${esc(P.err)}</p>` : "";
  const save = P.step === "done" && !nm ? `<div class="book-save"><input data-bookname placeholder="Name this address (optional)" maxlength="24" autocomplete="off"/><button class="btn sm" data-act="book-save">Save</button></div>` : "";
  return `${phead("Send")}<div class="pr pr-${st[0]}"><div class="pr-art">${outcomeArt(st[0])}</div><div class="pr-copy"><h2 class="pr-title">${st[1]}</h2>${st[2] ? `<p class="pr-what">${st[2]}</p>` : ""}${why}${save}</div></div>${foot(st[3])}`;
}

/** The small confirmation after a send: Ecrin's diamond turns while it travels, then fills with a check. */
/** The coin's logo flies from the row you tapped into its page's header (a shared element, like Phantom), while the page
 *  grows in around it. The page's own logo shows once the flying one lands. */
function flyLogo(src, destSel) {
  return; // calmer: the page simply fades in (the flying logo felt too much)
  if (pressReduced.matches) return;
  const from = src.getBoundingClientRect(); if (!from.width) return;
  requestAnimationFrame(() => {
    const dest = document.querySelector(destSel), pane = dest?.closest(".pane"); if (!dest || !pane) return;
    // where the logo will be once the page has grown in: measured with the page at full size for an instant (the
    // grow-in style is !important, so the override must be too), then the page goes back to growing
    const pt = pane.style.getPropertyValue("transition"), ptf = pane.style.getPropertyValue("transform");
    pane.style.setProperty("transition", "none", "important"); pane.style.setProperty("transform", "none", "important");
    const to = dest.getBoundingClientRect();
    pane.style.removeProperty("transform"); if (ptf) pane.style.transform = ptf; void pane.offsetWidth; pane.style.removeProperty("transition"); if (pt) pane.style.transition = pt;
    if (!to.width) return;
    const fly = src.cloneNode(true); fly.classList.add("fly-logo");
    Object.assign(fly.style, { position: "fixed", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, margin: 0, zIndex: 80, pointerEvents: "none" });
    document.body.append(fly); dest.style.visibility = "hidden";
    const dx = to.left - from.left, dy = to.top - from.top, sc = to.width / from.width;
    const a = fly.animate([{ transform: "translate(0, 0) scale(1)" }, { transform: `translate(${dx}px, ${dy}px) scale(${sc})` }], { duration: 460, easing: "cubic-bezier(.2, .9, .2, 1)", fill: "forwards" });
    fly.style.transformOrigin = "0 0";
    const done = () => { dest.style.visibility = ""; fly.remove(); }; a.onfinish = done; setTimeout(done, 900);
  });
}
function openMoLast() {
  const P = S.moLast; if (P?.nt) NT.drop(P.nt.key); haptic("light");
  if (P && S.screen === "home") { if (S.panel) S.pstack = []; pushPanel(P.p); S.panel = P; P.anim = false; return renderPanel(true); }
  ntActivity();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (el.tagName === "A") return;
  e.preventDefault();
  // 25% / 50% / Max fill the amount field: let go of it first (a phone keeps it focused), or the new amount can't show.
  if (/^(pct|swap-pct|br-pct|key)$/.test(el.dataset.act) && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")) document.activeElement.blur();
  if (el.matches("#tb button, .hx-acts button, .hs-p, nav.acts button, .btn.primary")) haptic("select"); // the lightest tap, with the press (a stronger one from the action itself takes over)
  globalThis.__pm?.("act0");actions[el.dataset.act]?.(el); globalThis.__pm?.("act1");
  if (ACCT) touch(); globalThis.__pm?.("touch");
});

document.addEventListener("focusin", (e) => { const t = e.target; if (t?.matches?.("[data-iw]") && S.panel) { S.panel.iwF = Number(t.dataset.iw); iwPaint(); } });
document.addEventListener("focusout", (e) => { if (e.target?.matches?.("[data-w]")) setTimeout(() => wMark([...document.querySelectorAll("[data-w]")]), 0); if (e.target?.matches?.("[data-iw]")) setTimeout(iwPaint, 0); });
document.addEventListener("input", (e) => {
  // A button that needs a field filled in stays greyed out until something is typed or pasted there
  for (const b of document.querySelectorAll("#panel button[data-need]")) { const f = document.querySelector(`#panel ${b.dataset.need}`); if (f) b.disabled = !f.value.trim(); }
  const t = e.target;
  if (t.matches("[data-who-q]")) { const q = t.value.trim().toLowerCase(); let n = 0;
    document.querySelectorAll("#panel [data-q]").forEach((r) => { const on = !q || r.dataset.q.includes(q); r.hidden = !on; if (on) n++; });
    document.querySelectorAll("#panel .who-h").forEach((h) => { const l = h.nextElementSibling; h.hidden = !!l && ![...l.querySelectorAll("[data-q]")].some((r) => !r.hidden); });
    const none = document.querySelector("#panel .who-none"); if (none) none.hidden = n > 0; return; }
  if (t.matches("[data-ae-name]") && S.panel?.p === "acctEdit") { S.panel.draft.name = t.value; patchPanel(); return; }
  if (t.matches("[data-iw]")) { const P = S.panel; P.iw ||= []; const i = Number(t.dataset.iw), parts = t.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (parts.length > 1) return iwFill([...P.iw.slice(0, i), ...parts].join(" "));
    P.iw[i] = parts[0] || ""; if (/\s$/.test(t.value)) { t.value = P.iw[i]; $(`#panel [data-iw="${i + 1}"]`)?.focus(); }
    return iwPaint(); }
  if (t.matches("textarea[data-pk]")) { if (S.panel) S.panel.pk = t.value; const d = $("#panel [data-pkdet]"); if (d) { d.innerHTML = pkStatus(t.value); translate(d, S.lang); } return; }
  if (t.matches("[data-w]")) {
    const boxes = [...document.querySelectorAll("[data-w]")], words = t.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length > 1) { if (words.length === 24 && boxes.length === 12) { S.wn = 24; render(); return setTimeout(() => { const b = [...document.querySelectorAll("[data-w]")]; words.forEach((w, i) => b[i] && (b[i].value = w)); sync(); }, 0); } words.forEach((w, i) => { const b = boxes[Number(t.dataset.w) + i]; if (b) b.value = w; }); boxes[Math.min(boxes.length - 1, Number(t.dataset.w) + words.length)]?.focus(); }
    else if (/\s$/.test(t.value)) { t.value = t.value.trim(); boxes[Number(t.dataset.w) + 1]?.focus(); }
    sync(); wMark([...document.querySelectorAll("[data-w]")]); return;
    function sync() { const ta = document.querySelector('textarea[name="phrase"]'); if (ta) ta.value = [...document.querySelectorAll("[data-w]")].map((b) => b.value.trim().toLowerCase()).filter(Boolean).join(" "); }
  }
  if (t.matches("[data-taddr]")) { S.panel.addr = t.value; S.panel.picked = null; clearTimeout(S.tokT); const v = t.value.trim(); S.tokT = setTimeout(previewTok, ethers.isAddress(v) ? 60 : /^0x/i.test(v) ? 450 : 280); return; }
  if (t.matches("[data-srch]")) { if (S.panel?.p === "search") { S.panel.q = t.value; t.closest(".srch-h")?.classList.toggle("q", !!t.value); } if (!!t._had !== !!t.value.trim()) { t._had = !!t.value.trim(); paintSearch(true); } else paintSearch(); return; }
  if (t.matches("[data-actq]")) { S.actQ = t.value; const el = $("#actl"); if (el) { el.innerHTML = actRows(); translate(el, S.lang); } return; }
  if (t.matches("[data-xtag]")) { const v = t.value.replace(/\D/g, "").slice(0, 10); if (v !== t.value) t.value = v; S.panel.tag = v; return; }
  if (t.matches("[data-amount]")) {
    let clean = numIn(t.value); S.panel.pct = null;
    const fa = S.panel.p === "earn" ? "native" : S.panel.asset;
    if (S.panel.p !== "swap" && inFiat(S.panel, fa)) { const [w, d] = clean.split("."); if (d != null && d.length > 2) clean = w + "." + d.slice(0, 2); S.panel.famt = clean; fiatToCoin(S.panel, fa); } else S.panel.amount = clean;
    const pos = t.selectionStart; if (t.value !== numShow(clean)) { t.value = numShow(clean); try { t.setSelectionRange(Math.min(pos, t.value.length), Math.min(pos, t.value.length)); } catch (_) {} } patchPanel();
    if (S.panel.p === "swap") swapQuoteSoon();
  } else if (t.matches("[data-swapq]")) { swapSearch(t.value);
  } else if (t.matches("[data-reqamt]") || t.matches("[data-reqlabel]")) { const k = t.matches("[data-reqamt]") ? "amount" : "label", sel = k === "amount" ? "[data-reqamt]" : "[data-reqlabel]"; S.panel[k] = k === "amount" ? numIn(t.value) : t.value; const pos = t.selectionStart; patchPanel(); const n = $("#panel " + sel); if (n && document.activeElement !== n) n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {}
  } else if (t.matches("[data-to]") && (/^wc:/i.test(t.value.trim()) || parsePayLink(t.value))) { const v = t.value.trim(); t.value = ""; onScanned(v);
  } else if (t.matches("[data-to]")) { const v = t.value.trim(); lookupTo(v); S.panel.to = v; S.panel.switched = null; patchPanel();
    // another network's address: switch once typing pauses (a paste is one event, so it switches at once), never mid-word
    clearTimeout(S.followT); const P0 = S.panel; S.followT = setTimeout(() => { if (S.panel === P0) sendFollowAddr(P0.to); }, e.inputType === "insertFromPaste" || !e.inputType ? 0 : 350); }
  else if (t.matches("[data-brq]")) { const P = S.panel; P.q = t.value; P.fopen = false; bxSearch(P); bxRedraw(P); }
  else if (t.matches("[data-bramt]")) { const v = numIn(t.value); t.style.setProperty("--n", Math.max(1, v.length)); if (numShow(v) !== t.value) t.value = numShow(v); if (brInFiat(S.panel)) { S.panel.famt = v; brF2C(S.panel); } else S.panel.amount = v; S.panel.pct = null; S.panel.dir = "in"; S.panel.want = null; bridgeQuoteSoon(); }
  else if (t.matches("[data-brout]")) { const P = S.panel, v = numIn(t.value); if (numShow(v) !== t.value) t.value = numShow(v); t.style.setProperty("--n", Math.max(1, v.length)); P.dir = "out"; P.want = v; P.pct = null; P.refine = 0; P.amount = brFromWant(P); bridgeQuoteSoon(); }
  else if (t.matches("[data-bugtext]")) S.panel.text = t.value;
  else if (t.matches("[data-bugwho]")) S.panel.who = t.value;
  else if (t.matches("[data-wdto]")) { S.panel.to = t.value; const ok = !t.value.trim() || !!ENG?.isAddress(t.value.trim()); t.closest(".fld")?.classList.toggle("bad-in", !ok); }
  else if (t.matches("[data-npwrote]")) { S.panel.wrote = t.checked; const b = $("#panel [data-act='acct-import-phrase']"); if (b) b.disabled = !(S.panel.shown && S.panel.wrote); }
  else if (t.matches("[data-bkwrote]")) { S.panel.wrote = t.checked; renderPanel(); }
  else if (t.matches("[data-tick]")) { S.wrote = t.checked; const b = $("#root [data-act='to-verify']"); if (b) b.disabled = !(S.revealed && S.wrote); else render(); }
  else if (t.name === "pw" && t.closest("form")?.querySelector("[data-meter]")) { const m = t.closest("form").querySelector("[data-meter]"); m.dataset.s = strength(t.value); }
});

// ------------------------------------------------------------------ gestures, like a native app
// Swipe from the left edge: the screen follows your finger and goes back past a third (or a quick flick).
// Swipe sideways on Home's list: Tokens ↔ Activity. Vertical scrolling is never taken over (the first 8px decide).
(() => {
  let g = null;
  // The finger's speed over the last ~80 ms (px/ms), not the average since it touched down: a slow drag that ends in
  // a flick counts as a flick, and a flick that stopped before lifting doesn't.
  const trk = (G, t) => { const now = performance.now(); (G.s ||= []).push([now, t.clientX, t.clientY]); while (G.s.length > 2 && now - G.s[0][0] > 80) G.s.shift(); };
  const vel = (G, k) => { const a = G.s?.[0], b = G.s?.at(-1); if (!a || b === a || performance.now() - b[0] > 60) return 0; return (b[k] - a[k]) / Math.max(8, b[0] - a[0]); };
  // The page underneath: the previous one as you left it, or Home. It comes forward with your finger.
  const under = (G) => {
    if (G.inner || !pgOn()) return; pgEnd(); const el = document.getElementById("panel"), prev = S.pstack?.at(-1), k = prev?.snap;
    if (prev) { if (!k || k.hid !== S.hide) return; G.dim = document.createElement("i"); G.dim.className = "pg-d"; G.pane.classList.add("pg-top"); pgGhost(el, k.el, k.y); el.append(G.dim); G.un = k.el; }
    else if (S.screen === "home") { G.un = document.getElementById("root"); G.home = true; }
  };
  const follow = (G, f, tr = "none") => { if (!G.un) return; f = Math.min(1, Math.max(0, f));
    G.un.style.setProperty("transition", tr, "important"); G.un.style.setProperty("transform", `translate3d(${(-PG.back * (1 - f)).toFixed(2)}%, 0, 0)`, "important");
    const o = (PG.dim * (1 - f)).toFixed(3); if (G.dim) { G.dim.style.transition = tr.replace("transform", "opacity"); G.dim.style.opacity = o; } else { const p = document.getElementById("panel"); p.style.setProperty("--pg-t", tr === "none" ? "none" : tr.replace("transform", "opacity")); p.style.setProperty("--pg-d", o); } };
  const clear = (G) => { if (!G.un) return; G.un.style.removeProperty("transition"); G.un.style.removeProperty("transform"); if (G.dim) { G.dim.remove(); G.un.remove(); G.pane.classList.remove("pg-top"); } else { const p = document.getElementById("panel"); p.style.removeProperty("--pg-t"); p.style.removeProperty("--pg-d"); } };
  const reset = (pane) => { if (!pane) return; pane.style.transition = ""; pane.style.transform = ""; pane.style.boxShadow = ""; };
  document.addEventListener("touchstart", (e) => {
    g = null; if (e.touches.length !== 1) return; const t = e.touches[0], panel = document.getElementById("panel");
    const grab = e.target.closest?.("[data-sheet-grab]"); if (grab) { const el = grab.closest(".sheet") || grab.closest(".pane"); g = { kind: "sheet", el, pane: grab.closest(".pane"), y0: t.clientY, x0: t.clientX, t0: performance.now(), dy: 0 }; return; }
    // Like iOS: a sheet also follows a pull down from anywhere on it, as long as what's under the finger is scrolled to
    // the top (otherwise the pull scrolls the list back up, as usual). Fields, sliders and charts keep their own gestures.
    const sh = e.target.closest?.("#panel .sheet, #panel .pane.as-sheet");
    if (sh && !e.target.closest("input, textarea, select, .slide, .tk-chart, .hold")) {
      let n = e.target, top = true; while (n && n !== sh.parentElement) { if (n.scrollTop > 0) { top = false; break; } n = n.parentElement; }
      if (top) { g = { kind: "pull", el: sh, pane: sh.closest(".pane"), y0: t.clientY, x0: t.clientX, t0: performance.now(), dy: 0 }; return; }
    }
    if (S.panel && panel?.classList.contains("in") && t.clientX < 36 && !atTab() && S.panel.step !== "sending" && !S.panel.pick) { g = { kind: "back", x0: t.clientX, y0: t.clientY, t0: performance.now(), pane: panel.querySelector(".pane"), dx: 0, inner: innerBack(S.panel) }; return; }
    if (S.screen === "home" && !S.panel && document.querySelector(".home .hx-tabs") && e.target.closest(".home .tab-body, .home .hx-tabs") && !e.target.closest(".bx-nets, .slide, .tk-chart, input, .spark")) g = { kind: "tabs", x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g) return; const t = e.touches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0;
    if (g.kind === "pull") { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (dy > 0 && dy > Math.abs(dx) * 1.2) { g.kind = "sheet"; g.t0 = performance.now(); } else { g = null; return; } }
    if (g.kind === "sheet") { g.dy = Math.max(0, dy); trk(g, t); g.el.style.transition = "none"; g.el.style.transform = `translate3d(0, ${g.dy}px, 0)`; return; }
    if (!g.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; g.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y"; if (g.lock === "y") { g = null; return; } if (g.kind === "back") under(g); }
    g.dx = dx; trk(g, t);
    if (g.kind === "back" && g.pane) { const x = Math.max(0, dx); g.pane.style.transition = "none"; g.pane.style.transform = `translate3d(${x}px, 0, 0)`; g.pane.style.boxShadow = `-24px 0 48px rgba(0, 0, 0, ${(0.4 * (1 - x / innerWidth)).toFixed(2)})`; follow(g, x / innerWidth); }
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!g) return; const G = g; g = null; const v = G.dx / Math.max(1, performance.now() - G.t0);
    if (G.kind === "sheet") {
      const vy = vel(G, 2), h = G.el.offsetHeight, go = (G.dy > h * 0.3 && vy > -0.2) || (vy > 0.5 && G.dy > 24);
      const left = go ? h - G.dy : G.dy, v0 = left > 1 ? ((go ? vy : -vy) * 1000) / left : 0; // the finger's speed, carried on
      G.el.style.transition = `transform ${go ? 0.28 : 0.38}s ${springEase(v0, go ? 0.28 : 0.38)}`; G.el.style.transform = go ? `translate3d(0, ${h}px, 0)` : "translate3d(0, 0, 0)";
      setTimeout(() => {
        if (go) { haptic("light"); const P = S.panel; if (G.el.classList.contains("sheet")) { if (P?.pick) { P.pick = null; renderPanel(); } else if (P?.picking) { P.picking = false; renderPanel(); } } else closePanel(); }
        requestAnimationFrame(() => { G.el.style.transition = ""; G.el.style.transform = ""; });
      }, go ? 270 : 380);
      return;
    }
    if (G.kind === "back" && G.pane) {
      const w = G.pane.clientWidth, vx = vel(G, 1), dx = Math.max(0, G.dx);
      const go = (dx > w * 0.4 && vx > -0.1) || (vx > 0.35 && dx > 30); // past ~40 % (not being pulled back), or flicked
      const left = go ? w - dx : dx, v0 = left > 1 ? ((go ? vx : -vx) * 1000) / left : 0, d = go ? 0.3 : 0.36;
      G.pane.style.transition = `transform ${d}s ${springEase(v0, d)}, box-shadow ${d}s`; G.pane.style.transform = go ? `translate3d(${w}px, 0, 0)` : "translate3d(0, 0, 0)";
      follow(G, go ? 1 : 0, `transform ${d}s ${springEase(v0, d)}`); if (go) haptic("light");
      setTimeout(() => { if (go) { S.pgSwiped = true; try { goBack(); } finally { S.pgSwiped = false; } } requestAnimationFrame(() => { clear(G); reset(G.pane); }); }, go ? 280 : 360);
    }
    if (G.kind === "tabs" && Math.abs(G.dx) > 60 && Math.abs(v) > 0.15) {
      const tabs = [...document.querySelectorAll('.home .hx-tabs [data-act="tab"]')], cur = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true"), nx = tabs[cur + (G.dx < 0 ? 1 : -1)];
      if (nx) { haptic("light"); nx.click(); }
    }
  }, { passive: true });
  // An interrupted drag (a system gesture, a call, the app leaving the screen) puts the page or sheet back where it was,
  // and the next drag starts clean.
  const abort = () => { if (!g) return; const G = g; g = null;
    if (G.kind === "back") { clear(G); reset(G.pane); }
    if (G.kind === "sheet" && G.el) { G.el.style.transition = "transform .28s cubic-bezier(.2, .8, .2, 1)"; G.el.style.transform = "translate3d(0, 0, 0)"; setTimeout(() => { G.el.style.transition = ""; G.el.style.transform = ""; }, 300); } };
  document.addEventListener("touchcancel", abort, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) abort(); });
})();

// ------------------------------------------------------------------ the press: one feel for everything you can touch
// It dips by its size (a small button moves more than a wide one), with a soft light, then eases back. Rows and
// keypad keys stay still and only light up. A quick tap is always seen (at least 100 ms); a touch that turns into a
// scroll shows nothing at all. Uses the separate "scale" property, so it never fights an element's own transform.
const PRESS_SEL = "button, a[href], [data-act], summary, label.chip, .arow";
const PRESS_OFF = ".slide, .hold, [data-nopress], input, textarea, .tk-chart, svg.lk-lz";
const pressReduced = matchMedia("(prefers-reduced-motion: reduce)");
const PRESS_UP = ["pointerup", "pointercancel", "pointerleave"];
function pressOf(w) { return w > 280 ? 0.97 : w > 160 ? 0.955 : w > 70 ? 0.925 : 0.86; }
/** Where a row's light goes: to the edges of the card it sits in, following its round corners, or a soft rounded shape
 *  a little wider than the row when it isn't in a card. */
function pressShape(el, r) {
  const own = getComputedStyle(el), px = (v) => parseFloat(v) || 0; let o = [0, 0, 0, 0], c = [0, 0, 0, 0];
  if (px(own.borderTopLeftRadius) > 0) c = c.map(() => px(own.borderTopLeftRadius));
  else {
    let card = null;
    for (let a = el.parentElement, i = 0; a && i < 5 && !a.matches(".pane, #root, body"); a = a.parentElement, i++) {
      const s = getComputedStyle(a); if (px(s.borderTopLeftRadius) >= 8 && (s.backgroundImage !== "none" || !/, 0\)$|^transparent$/.test(s.backgroundColor) || s.boxShadow !== "none" || px(s.borderTopWidth))) { card = [a.getBoundingClientRect(), s]; break; }
    }
    if (card) {
      const [k, s] = card, R = px(s.borderTopLeftRadius) - px(s.borderTopWidth), gap = [r.top - k.top - px(s.borderTopWidth), k.right - r.right - px(s.borderRightWidth), k.bottom - r.bottom - px(s.borderBottomWidth), r.left - k.left - px(s.borderLeftWidth)];
      const T = gap[0] < 10, B = gap[2] < 10; o = [T ? gap[0] : 0, gap[1], B ? gap[2] : 0, gap[3]].map((v) => Math.max(0, Math.min(28, v)));
      c = [T ? R : 0, T ? R : 0, B ? R : 0, B ? R : 0];
    } else { const g = Math.max(0, Math.min(10, r.left, innerWidth - r.right)); o = [0, g, 0, g]; c = [14, 14, 14, 14]; }
  }
  const j = (l, m = "") => l.map((v) => `${m}${v.toFixed(1)}px`).join(" ");
  el.style.setProperty("--pr-out", j(o)); el.style.setProperty("--pr-clip", `inset(${j(o, "-").replace(/--/g, "")} round ${j(c)})`);
}
document.addEventListener("pointerdown", (e) => {
  if (e.button > 0) return;
  const hit = e.target.closest(PRESS_SEL); if (!hit || hit.disabled || hit.closest(PRESS_OFF) || hit.matches("select")) return;
  // the round actions and the bottom bar press their icon, not the label under it
  const el = (hit.matches("nav.acts button, #tb button") && hit.querySelector("span")) || hit;
  const box = el.getBoundingClientRect(), cs = getComputedStyle(el); if (box.height > 420) return;
  const bare = cs.backgroundImage === "none" && /^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor);
  const row = hit.matches(".arow, .srow, .nr") || (box.width > 280 && box.height < 100 && bare), tint = row || hit.matches(".kp button");
  const light = document.documentElement.dataset.theme === "light", peak = light ? 0.06 : 0.09;
  const up = {}, rest = {};
  if (!row && !pressReduced.matches) { up.scale = pressOf(box.width); rest.scale = 1; }
  if (!tint && cs.filter === "none" && !el.querySelector("canvas")) { up.filter = `brightness(${light ? 0.95 : 1.14})`; rest.filter = "brightness(1)"; }
  let shown = 0, done = false, timer = 0; const mine = el._pressId = {}; // a newer press on the same button takes over
  const show = () => {
    if (shown) return; shown = performance.now(); if (el._pressId !== mine) return;
    const now = getComputedStyle(el), from = {}; for (const k in up) from[k] = now[k] === "none" ? rest[k] : now[k]; // from wherever the last one left it
    el._press?.cancel(); el._tint?.cancel();
    if (tint) { pressShape(el, box); el.classList.add("pr-t"); el._tint = el.animate({ "--pr": [peak, peak] }, { duration: 1, fill: "forwards" }); }
    el._press = Object.keys(up).length ? el.animate([from, up], { duration: 90, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" }) : null;
  };
  const back = (now) => { // (now: a scroll began, so the light goes at once, without the spring)
    if (el._pressId !== mine) return;
    const from = {}, c = getComputedStyle(el), a = el._press, t = el._tint;
    for (const k in up) from[k] = c[k] === "none" ? rest[k] : c[k];
    if (a) { a.cancel(); const b = el._press = el.animate([from, rest], now ? { duration: 80, easing: "ease-out" } : { duration: 340, easing: "cubic-bezier(.3, 1.9, .5, 1)" }); b.onfinish = () => { if (el._press === b) el._press = null; }; }
    if (t) { t.cancel(); const b = el._tint = el.animate({ "--pr": [peak, 0] }, { duration: now ? 80 : 280, easing: "ease-out" }); b.onfinish = () => { if (el._tint === b) { el._tint = null; el.classList.remove("pr-t"); el.style.removeProperty("--pr-out"); el.style.removeProperty("--pr-clip"); } }; }
  };
  const release = (ev) => {
    if (done) return; done = true; clearTimeout(timer); PRESS_UP.forEach((n) => hit.removeEventListener(n, release));
    document.removeEventListener("touchmove", moved, true); document.removeEventListener("scroll", moved, true);
    if (ev.type !== "pointerup") { if (shown) back(true); return; }
    show(); setTimeout(() => back(), Math.max(0, 100 - (performance.now() - shown)));
  };
  // The finger moves, or the page does: it was a scroll, so the light never comes (or goes at once). The phone's own
  // "cancel" arrives too late for this, and sometimes not at all.
  const touch = e.pointerType === "touch";
  const moved = (ev) => { if (ev.type === "touchmove") { const t = ev.touches[0]; if (!t || Math.hypot(t.clientX - e.clientX, t.clientY - e.clientY) < 7) return; } else if (!ev.target.contains?.(hit)) return; release({ type: "scroll" }); };
  if (touch) { document.addEventListener("touchmove", moved, { capture: true, passive: true }); document.addEventListener("scroll", moved, { capture: true, passive: true }); }
  PRESS_UP.forEach((n) => hit.addEventListener(n, release));
  // On anything that scrolls, a touch waits a beat first, like the phone's own lists; a quick tap still shows (on release).
  let sc = null; if (touch && !tint) for (let a = hit.parentElement; a; a = a.parentElement) if (a.scrollHeight > a.clientHeight + 2 || a.scrollWidth > a.clientWidth + 2) { if (/auto|scroll/.test((sc = getComputedStyle(a)).overflowY + sc.overflowX)) break; sc = null; }
  if (touch && (row || sc)) timer = setTimeout(show, 150); else show();
}, { passive: true });

const sl_busy = (k) => !!k._sliding;
document.addEventListener("pointerdown", (e) => {
  const k = e.target.closest(".slide:not(.off) .sl-k"); if (!k) return;
  if (e.button > 0 || !e.isPrimary || sl_busy(k)) return;
  const sl = k.parentElement, act = sl.dataset.slide, max = sl.clientWidth - k.offsetWidth - 8, x0 = e.clientX, id = e.pointerId, snap = gestureSnap(); let dx = 0;
  e.preventDefault(); k.setPointerCapture(id); sl.classList.add("drag"); k._sliding = true;
  const move = (ev) => { if (ev.pointerId !== id) return; dx = Math.max(0, Math.min(max, ev.clientX - x0)); k.style.transform = `translateX(${dx}px)`; sl.style.setProperty("--p", (dx / max).toFixed(3)); };
  const back = () => { k.style.transform = ""; sl.classList.remove("sl-end"); sl.style.setProperty("--p", 0); };
  const end = (ok) => {
    k.removeEventListener("pointermove", move); k.removeEventListener("pointerup", up); k.removeEventListener("pointercancel", cancel); k.removeEventListener("lostpointercapture", cancel);
    document.removeEventListener("visibilitychange", cancel); sl.classList.remove("drag"); k._sliding = false;
    if (!ok) return back();
    if (dx >= max * 0.9 && gestureStill(snap)) {
      k.style.transform = `translateX(${max}px)`; sl.classList.add("sl-end"); haptic("heavy");
      // Still the same sheet, account and amounts 160 ms later, with the app in front: only then act.
      setTimeout(() => { if (gestureStill(snap)) actions[act](); else back(); }, 160);
    } else { back(); if (dx < 6) { sl.classList.remove("nudge"); void sl.offsetWidth; sl.classList.add("nudge"); } }
  };
  // Only a deliberate finger release confirms. A system interruption (pointercancel, lost capture, the app leaving
  // the screen) puts the knob back, however far it had travelled.
  const up = (ev) => { if (ev.pointerId === id) end(true); };
  const cancel = () => end(false);
  k.addEventListener("pointermove", move); k.addEventListener("pointerup", up); k.addEventListener("pointercancel", cancel); k.addEventListener("lostpointercapture", cancel);
  document.addEventListener("visibilitychange", cancel);
});

document.addEventListener("submit", async (e) => {
  const f = e.target, kind = f.dataset.form; if (!kind) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f)), err = (m) => { const x = f.querySelector("[data-err]"); if (x) { x.textContent = m; if (S.lang !== "en") translate(x, S.lang); } };
  if (kind === "pw") {
    if (strength(d.pw) < 2) return err("Use at least 8 characters, mixing letters and numbers.");
    if (d.pw !== d.pw2) return err("The two passwords don't match.");
    S.pw = d.pw; return go("createPhrase");
  }
  if (kind === "import") {
    if (!isPhrase(d.phrase)) return err("That phrase isn't valid. Check each word and the order.");
    if (strength(d.pw) < 2) return err("Use at least 8 characters, mixing letters and numbers.");
    S.busy = true; render(); await saveWallet(d.phrase, d.pw); S.busy = false; await home(); discoverMain(); return;
  }
  if (kind === "unlock") {
    const lk = $("#root .lk2"), go = $("#root [data-unlock]"), x = $("[data-err]"), f = $("#root form");
    if (!d.pw) { if (x) x.textContent = trText("Enter your password", S.lang); f?.classList.remove("shake"); void f?.offsetWidth; f?.classList.add("shake"); return; }
    if (S.busy) return; S.busy = true;
    lk?.classList.remove("lk-bad"); lk?.classList.add("run"); if (x) x.textContent = ""; if (go) { go.disabled = true; go.innerHTML = `<i class="spin"></i>${trText("Unlocking…", S.lang)}`; }
    try {
      const { box } = await local.get("box"); const phrase = await open(box, d.pw);
      lk?.classList.replace("run", "ok"); if (go) { go.classList.add("lk-done"); go.innerHTML = trText("Unlocked", S.lang); } haptic?.("success");
      // The diamond closes and the check draws (up to 0.6 s) before the keys are made: making them is a moment of
      // heavy work, and doing it at the same time made that animation stall just as it played.
      await session.set({ phrase }); S.pwTries = 0;
      await new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600));
      await useAccount(phrase); await touch();
      S.busy = false; AP.id ? startApproval() : home();
    } catch (_) {
      S.busy = false; S.pwTries = (S.pwTries || 0) + 1;
      if (S.pwTries === 3) { render(); }
      const lk2 = $("#root .lk2"), g2 = $("#root [data-unlock]"), x2 = $("[data-err]"), f2 = $("#root form"), i2 = $("#root [name=pw]");
      lk2?.classList.remove("run"); lk2?.classList.add("lk-bad"); if (g2) { g2.disabled = false; g2.textContent = trText("Unlock", S.lang); }
      if (x2) x2.textContent = trText(S.pwTries >= 3 ? "That's not it either. Check Caps Lock, or use your recovery phrase." : "That password doesn't match. Try again.", S.lang);
      f2?.classList.remove("shake"); void f2?.offsetWidth; f2?.classList.add("shake"); if (i2) { i2.select(); i2.focus(); }
    }
    return;
  }
  if (kind === "pkey") {
    try {
      const { box } = await local.get("box"); await open(box, d.pw);
      const A0 = curAcct(), keys = [];
      if (ACCT.sol) keys.push(["Solana", b58(ACCT.sol.secretKey)]);
      if (ACCT.evm) keys.push(["Ethereum-style networks", ACCT.evm.privateKey]);
      if (ACCT.tron && !ACCT.only) keys.push(["Tron", ACCT.tron.privateKey.slice(2)]);
      if (ACCT.sui && !ACCT.only) keys.push(["Sui", suiKeyHex(ACCT.sui)]);
      if (ACCT.btc && !ACCT.only) keys.push(["Bitcoin (WIF)", btcLib.WIF().encode(ACCT.btc.priv)]);
      if (ACCT.xrp && !ACCT.only) keys.push(["XRP Ledger (secp256k1, hex)", Array.from(ACCT.xrp.priv, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()]);
      S.panel.keys = keys; S.panel.ki = keys.length === 1 ? 0 : null; renderPanel();
    } catch (_) { err("Wrong password"); }
    return;
  }
  if (kind === "bkword") {
    const P = S.panel;
    if (P.ok) { P.ok = P.bad = false; P.typed = "";
      if (P.qn < 2) { P.qn++; return renderPanel(); }
      if (P.who) { S.wbk = { ...S.wbk, [P.who.id]: { ...S.wbk?.[P.who.id], done: true } }; await local.set({ wbk: S.wbk }); }
      else { S.backup = { ...S.backup, done: true }; await local.set({ backup: S.backup }); }
      P.step = "done"; renderPanel(); render(); haptic("success"); return; }
    const { phrase } = await session.get("phrase"), own = P.who ? (await openKeys((await local.get("keysBox")).keysBox, phrase).catch(() => ({})))[P.who.id] : null;
    if (P.who && !own) return toast("Couldn't read this account's words. Try again.", "err"); // never checked against another account's words
    P.typed = String(d.word || "").trim().toLowerCase(); P.ok = P.typed === (own || phrase).split(" ")[P.ask[P.qn]]; P.bad = !P.ok; if (P.ok) P.fresh3 = true;
    haptic(P.ok ? "select" : "error"); renderPanel(); return;
  }
  if (kind === "reveal") {
    try { const { box } = await local.get("box"); const w = await open(box, d.pw); S.panel.words = S.panel.p === "backup" ? w : await phraseOfOpenWallet(w); renderPanel(); } catch (_) { err("Wrong password"); }
  }
});

// Every countdown on screen ticks each second without re-rendering: the Safe, and the "leaving" card on Home and on a
// coin's page. When one reaches zero, its screen redraws once so it says it's ready (and offers what to do).
setInterval(() => {
  if (document.hidden) return; const t = now() + (S.clockOff || 0); let ended = false;
  document.querySelectorAll("[data-until]").forEach((n) => { const s = Math.floor(Number(n.dataset.until) - t); const txt = s <= 0 ? "Ready" : n.dataset.fmt === "hm" ? hmTxt(s) : n.dataset.fmt === "until" ? untilTxt(s) : clockTxt(s); if (n.textContent !== txt) { if (n.dataset.fmt === "dim" && s > 0) n.innerHTML = dimSec(txt); else n.textContent = txt; if (s <= 0) ended = true; } });
  if (ended) { S.eligAt = Date.now(); if (S.panel && S.panel.p !== "vault") { const x = safePend().find((y) => Math.abs(y.readyAt - t) < 5 && !isCo(y.r.k)); if (x) NT.show({ key: `rdy${pendKey(x)}`, bg: true, x: true, kind: "ready", dur: 6000, tap: () => openTab("vault"), title: `${amtOn(x.amount, x.a, x.r.k)} ${unitOfA(x.a, x.r.k)} ready to release`, hid: "Ready to release" }); } if (S.panel) renderPanel(); else if (S.screen === "home") render(); } // a withdrawal just became releasable: the Safe's edge lights once
  document.querySelectorAll("[data-hu]").forEach((c) => { const f = Math.max(0, Math.min(1, (Number(c.dataset.hu) - t - 1) / Number(c.dataset.hd))); c.style.strokeDasharray = `${(f * 100).toFixed(3)} 100`; });
  if (S.panel?.p !== "vault") return;
  // the ring drains a little each second; a one-second linear transition joins the steps into one smooth motion
  document.querySelectorAll("[data-ru]").forEach((c) => { const f = Math.max(0, Math.min(1, (Number(c.dataset.ru) - t - 1) / Number(c.dataset.rd))); c.style.strokeDasharray = `${(f * 100).toFixed(3)} 100`; });
}, 1000);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.panel?.p === "bridge" && S.panel.pick) return actions["br-pick-close"](); // the open list first, then the page
  if (e.key === "Escape" && S.panel?.picking) return actions["pick-close"]();
  if (e.key === "Escape" && S.panel) return wide() ? actions["dw-out"]() : closePanel();
  // "/" goes to Explore's field, like on most sites
  if (e.key === "/" && wide() && !S.panel && !e.metaKey && !e.ctrlKey && !e.target.closest?.("input, textarea")) { e.preventDefault(); openTab("search"); }
});
// Lock screen: warn about Caps Lock while typing the password; typing again clears the red "wrong password" state.
for (const ev of ["keydown", "keyup"]) document.addEventListener(ev, (e) => {
  if (!e.target?.matches?.(".lk2 [name=pw]") || !e.getModifierState) return;
  const c = $("#root [data-caps]"); if (c) c.hidden = !e.getModifierState("CapsLock");
  if (ev === "keydown" && e.key !== "Enter") $("#root .lk2")?.classList.remove("lk-bad");
});

// Coin logos share their gradients and cut-outs by name. When the first copy on the page sits in a hidden part, Chrome
// paints nothing for the others (a blank Solana logo), so one always-present copy is kept at the top of the page.
{ const d = Object.values(LOGOS).flatMap((v) => String(v).match(/<defs>[\s\S]*?<\/defs>/g) || []).join("");
  document.body.insertAdjacentHTML("beforebegin", `<svg aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">${d}</svg>`); }
boot();

/* ------------------------------------------------------------------ what a scanned or pasted code is */
// A WalletConnect code connects a site; a payment link fills Send; anything else is taken as an address.
function onScanned(text) {
  if (/^wc:/i.test(text)) return wcPair(text);
  const pay = parsePayLink(text);
  if (pay) return openPay(pay);
  if (S.panel?.p === "send") { S.panel.to = text.replace(/^(solana|ethereum|tron|sui):/i, "").split(/[?@]/)[0].trim(); renderPanel(); }
}

/* ------------------------------------------------------------------ never stuck without fees */
// Sending a token (USDC, USDT) still costs a little of the network's own coin. If there isn't enough, say so before
// the send fails, and show where to get it.
function feeNeed(N, P) { return N.fam === "sol" ? 10_000 : N.fam === "tron" ? 15e9 : N.fam === "sui" ? 10_000_000 : Math.max(50_000, (P?.reserve || 0) * 3); }
function feeNote(a) {
  const N = NETS[S.net], P = S.panel;
  if (a === "native" || !S.bal || (S.bal.native || 0) >= feeNeed(N, P)) return "";
  return `<div class="fee-n">${I.warn}<span>Sending ${A(a).unit} on ${N.name} costs a little <b>${N.unit}</b> for the network fee, and this Wallet has ${S.bal.native ? "too little" : "none"}. ${faucetBtn(N, "")}</span></div>`;
}

/* ------------------------------------------------------------------ price alerts */
// A note when a coin you choose moves more than 5 or 10% in a day: once per coin, per direction, per day.
const ALERT_COINS = [["solana", "SOL"], ["ethereum", "ETH"], ["hyperliquid", "HYPE"], ["binancecoin", "BNB"], ["avalanche-2", "AVAX"], ["tron", "TRX"], ["sui", "SUI"], ["polygon-ecosystem-token", "POL"]];
async function checkPriceAlerts() {
  const al = S.palerts || {}; if (!Object.keys(al).length) return;
  const { palertSeen = {} } = await local.get("palertSeen"), day = new Date().toISOString().slice(0, 10); let any = false;
  for (const [cg, unit] of ALERT_COINS) {
    const lim = al[cg], ch = S.prices[cg]?.usd_24h_change; if (!lim || ch == null || Math.abs(ch) < lim) continue;
    const key = `${cg}:${ch > 0 ? "up" : "dn"}:${day}`; if (palertSeen[key]) continue;
    palertSeen[key] = 1; any = true;
    const text = `${unit} is ${ch > 0 ? "up" : "down"} ${pctTxt(Math.abs(ch), 1)} today, now ${money(S.prices[cg].usd)}`;
    toast(text); if (document.hidden && window.Notification?.permission === "granted") try { new Notification("Ecrin Wallet", { body: text, icon: "/icon2-192.png" }); } catch (_) {}
  }
  if (any) local.set({ palertSeen });
}
function alertsView() {
  const al = S.palerts || {}, on = Object.values(al).filter(Boolean).length;
  const LOGO = { solana: "sol", ethereum: "eth", binancecoin: "bnb", "avalanche-2": "avax", tron: "tron", "polygon-ecosystem-token": "pol", hyperliquid: "hype", sui: "sui" };
  // Only the phone app can be reached with Ecrin closed (the server sends it); in the extension, alerts show while it's open.
  const canPush = paOk(), pushOn = canPush && Notification.permission === "granted";
  return `${phead("Price alerts")}
    <div class="pa-hero"><span class="pa-ic">${I.spark}</span><b>${on ? `${on} alert${on > 1 ? "s" : ""} on` : "No alerts yet"}</b><small>Get a note when a coin moves more than you choose in a day. Once per coin and direction, each day.</small></div>
    <section class="list pa-list">${ALERT_COINS.map(([cg, unit]) => { const p = S.prices[cg], ch = p?.usd_24h_change, v = al[cg] || 0;
      return `<div class="arow pa-row"><span class="cstack">${coin(LOGO[cg])}</span>
        <span class="ar-t"><b>${COIN_NAME[unit] || unit}</b><small>${p?.usd != null ? `${money(p.usd)}${ch != null ? ` <span class="${ch >= 0 ? "up" : "dn"}">${ch >= 0 ? "+" : "−"}${pctTxt(Math.abs(ch), 2)}</span>` : ""}` : unit}</small></span>
        <span class="pa-seg" role="group" aria-label="${unit} alert">${[0, 5, 10].map((x) => `<button data-act="palert" data-cg="${cg}" data-v="${x}" aria-label="${x ? pctTxt(x, 0) : "Off"}" aria-pressed="${v === x}"${v === x ? ' class="on"' : ""}>${x ? pctTxt(x, 0) : `<svg class="pa-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M4.5 4.5l15 15"/></svg>`}</button>`).join("")}</span></div>`; }).join("")}</section>
    ${canPush ? `<section class="list pa-push"><button class="arow" data-act="panel" data-p="notifs"><span class="pa-ic sm">${I.bell || I.check}</span>
      <span class="ar-t"><b>Notifications</b><small>${pushOn ? "On: alerts reach you even when Ecrin is closed." : "Turn them on to get alerts with Ecrin closed."}</small></span>${I.arrow}</button></section>` : `<p class="fine pad">Alerts show while Ecrin is open. On your phone, the Ecrin app can notify you even when it's closed.</p>`}`;
}

/* ------------------------------------------------------------------ names */
// alex.sol (Solana Name Service) and vitalik.eth (ENS), looked up on mainnet where names live. The address it finds is
// shown under the field before you send, so you always see where the money really goes.
const NAME_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(sol|eth)$/i;
async function resolveName(name) {
  name = name.toLowerCase();
  if (name.endsWith(".sol")) {
    const r = await fetch(`https://sns-sdk-proxy.bonfida.workers.dev/resolve/${encodeURIComponent(name.slice(0, -4))}`).then((x) => x.json());
    if (r?.s === "ok" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(r.result)) return { fam: "sol", addr: r.result };
    return null;
  }
  const p = new ethers.JsonRpcProvider("https://ethereum-rpc.publicnode.com", 1, { staticNetwork: true });
  const a = await p.resolveName(name); return a ? { fam: "evm", addr: a } : null;
}
function lookupTo(v) {
  const P = S.panel; if (!P) return;
  clearTimeout(S.nameT); P.named = null;
  if (!NAME_RE.test(v.trim())) return;
  P.named = { name: v.trim(), busy: true };
  S.nameT = setTimeout(async () => {
    const want = v.trim(); let r = null, fail = false;
    try { r = await resolveName(want); } catch (_) { fail = true; }
    if (S.panel !== P || P.named?.name !== want) return;
    P.named = { name: want, addr: r?.addr, fam: r?.fam, fail, none: !r && !fail };
    renderPanel(); const n = $("#panel [data-to]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
  }, 450);
}
const namedLine = () => { const n = S.panel?.named; if (!n) return ""; return `<p class="name-r">${n.busy ? `Looking up ${esc(n.name)}…` : n.addr ? `${I.check}<span><b>${esc(n.name)}</b> is <span class="mono">${esc(short(n.addr))}</span></span>` : n.fail ? "Couldn't look this name up right now." : `No address found for ${esc(n.name)}.`}</p>`; };

/* ------------------------------------------------------------------ payment links */
// Solana Pay (solana:<to>?amount=&spl-token=&label=) and EIP-681 (ethereum:<to>@<chain>?value= or
// ethereum:<token>@<chain>/transfer?address=<to>&uint256=<amount>). Reading one fills Send; Receive can make one.
function parsePayLink(text) {
  try {
    const t = String(text).trim();
    let m = t.match(/^solana:([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/i);
    if (m) { const q = new URLSearchParams(m[2] || ""), mint = q.get("spl-token"), k = isMain() ? "solm" : "sol"; return { fam: "sol", k, to: m[1], amount: q.get("amount") || "", a: mint ? (mint === NETS[k].usdc || (k === "sol" && mint === S.devMint) ? "usdc" : "token") : "native", label: q.get("label") || q.get("message") || "" }; }
    m = t.match(/^ethereum:(?:pay-)?(0x[0-9a-fA-F]{40})(?:@(\d+))?(\/transfer)?(?:\?(.*))?$/i);
    if (m) {
      const q = new URLSearchParams(m[4] || ""), chain = Number(m[2] || 1), N = Object.values(NETS).find((x) => x.fam === "evm" && Number(x.E?.chainId ?? x.chainId) === chain) || Object.values(NETS).find((x) => x.fam === "evm" && String(x.key) === String(netByChain(chain)));
      if (m[3]) { const tok = m[1], to = q.get("address"), raw = q.get("uint256"); const isU = N && String(N.usdc || "").toLowerCase() === tok.toLowerCase(); return { fam: "evm", k: N?.key, chain, to, a: isU ? "usdc" : "token", amount: raw && isU ? String(Number(raw) / 1e6) : "" }; }
      const v = q.get("value"); return { fam: "evm", k: N?.key, chain, to: m[1], a: "native", amount: v ? ethers.formatEther(BigInt(Math.round(Number(v)))) : "" };
    }
  } catch (_) {}
  return null;
}
function netByChain(id) { const e = Object.values(NETS).find((x) => x.fam === "evm" && x.chainId === id); return e?.key; }
async function openPay(pay) {
  if (pay.fam === "evm" && !pay.k) return toast(`That payment is for a network Ecrin doesn't support yet (chain ${pay.chain}).`, "err");
  if (pay.a === "token") return toast("That payment asks for a token Ecrin can't send from a link yet. Send it from the coin's page.", "err");
  if (!netKeys().includes(pay.k)) { const N = NETS[pay.k]; return toast(N.test ? `That payment asks for test coins on ${N.name} ${N.net}. Switch to Testnet in Settings → Networks to pay it.` : `That payment is on ${N.name} Mainnet, with real money. Switch to Mainnet in Settings → Networks to pay it.`, "err"); }
  if (S.panel) { S.panel = null; $("#panel").innerHTML = ""; }
  await useNet(pay.k);
  openPanel("send", { a: pay.a, to: pay.to, amount: pay.amount || "", payLabel: pay.label });
  const e = await eng(); S.panel.reserve = await e.reserve(pay.a); renderPanel();
}
/** The link for a request: Solana Pay on Solana, EIP-681 on EVM networks, a plain address on Tron. */
function payLink(k, a, amount, label) {
  const N = NETS[k], to = ENG.address, x = A(a);
  if (N.fam === "sol") { const q = new URLSearchParams(); if (amount) q.set("amount", amount); if (a === "usdc") q.set("spl-token", N.usdc); if (label) q.set("label", label); const s = q.toString(); return `solana:${to}${s ? "?" + s : ""}`; }
  if (N.fam === "evm") {
    const chain = N.E?.chainId ?? N.chainId;
    if (a === "usdc") return `ethereum:${N.usdc}@${chain}/transfer?address=${to}${amount ? `&uint256=${BigInt(Math.round(Number(amount) * 1e6))}` : ""}`;
    return `ethereum:${to}@${chain}${amount ? `?value=${ethers.parseEther(String(amount)).toString()}` : ""}`;
  }
  if (N.fam === "btc") return `bitcoin:${to}${amount ? `?amount=${amount}` : ""}${label ? `${amount ? "&" : "?"}label=${encodeURIComponent(label)}` : ""}`;
  return to;
}
function payreqView() {
  const P = S.panel, N = NETS[S.net], a = P.asset || "native", amt0 = (P.amount || "").trim(), n = Number(amt0) > 0 ? Number(amt0) : 0, unit = A(a).unit, note = (P.label || "").trim();
  const link = payLink(S.net, a, n ? amt0 : "", note);
  const q = qrcode(0, "H"); q.addData(link); q.make(); // high correction: the coin in the middle can't break it
  const px = a === "usdc" ? 1 : S.prices[N.cg]?.usd, fiat = n && px != null ? money(n * px) : "";
  const m = a === "usdc" ? "usdc" : N.unit === "ETH" ? "eth" : S.net, mid = coin(m) + (m !== S.net ? `<span class="qr-b">${coin(S.net)}</span>` : "");
  const addr = ENG?.address || "";
  return `${phead("Request a payment")}
    <div class="rq">
      ${fromRow()}
      <div class="rq-amt"><div class="rq-in"><input data-reqamt inputmode="decimal" placeholder="0" value="${esc(numShow(P.amount || ""))}" autocomplete="off" aria-label="Amount" style="width:${Math.max(1, [...(P.amount || "")].reduce((t, c) => t + (/[.,]/.test(c) ? .45 : 1), 0)) + .12}ch"/><span>${unit}</span></div>
        <small>${fiat ? `≈ ${fiat}` : "Leave empty to let them choose"}</small></div>
      <label class="rq-note">${I.pen}<input data-reqlabel placeholder="Add a note (optional)" value="${esc(P.label || "")}" maxlength="40"/></label>
      <div class="rq-card">
        <div class="qr">${qrDots(q)}<span class="qr-c">${mid}</span></div>
        <b class="rq-what">${n ? `Requesting ${esc(amt0)} ${unit}` : `Any amount of ${unit}`}</b>
        ${note ? `<span class="rq-for">“${esc(note)}”</span>` : ""}
        <span class="rq-to">${S.lang === "fr" ? "à" : "to"} <span class="mono">${short(addr)}</span> · ${N.name}</span>
      </div>
      <p class="fine rq-fine">Opens in any ${N.fam === "sol" ? "Solana Pay" : N.fam === "evm" ? "Ethereum" : N.fam === "sui" ? "Sui" : N.fam === "btc" ? "Bitcoin" : N.fam === "xrp" ? "XRP" : "Tron"} wallet that scans it.</p>
      <div class="rq-acts">${navigator.share ? `<button class="btn primary" data-act="share-req">${I.send}Share</button>` : ""}<button class="btn" data-act="copy-req">${I.copy}<span>Copy link</span></button></div>
    </div>`;
}

/* ------------------------------------------------------------------ WalletConnect (phone app) */
let WC = null;
const wcClient = () => (WC ||= import("./wc.js").then((m) => m.startWC({
  solAddr: ACCT?.sol?.publicKey?.toBase58?.(), evmAddr: ACCT?.evm?.address,
  onProposal: wcProposal, onRequest: wcRequest, onChange: () => { if (["wc", "dapp"].includes(S.panel?.p)) loadDapps(); }, getMode: () => S.mode || DEFAULT_MODE,
}).then((c) => ({ ...c, m }))).catch((e) => { WC = null; throw e; }));
async function wcSite(meta, verify) {
  let host = "unknown app", https = false;
  try { const u = new URL(meta?.url || ""); host = u.hostname; https = u.protocol === "https:"; } catch (_) {}
  const { check } = await import("./sitecheck.js"), c = await check(host).catch(() => ({})), { wcSeen = {} } = await local.get("wcSeen");
  return { host, https, phish: c.phish || verify === "INVALID", like: c.like, first: !wcSeen[host], name: meta?.name, icon: (await import("./wc.js")).appIcon(meta) };
}
async function wcPair(uri) {
  if (!globalThis.ECRIN_WEB) return toast("Use the phone app to connect with WalletConnect.", "err");
  toast("Connecting…");
  try { const c = await wcClient(); await c.pair(uri); await local.set({ wcOn: true }); }
  catch (e) { toast(/expired|already/i.test(e?.message) ? "That code has expired. Refresh it on the site and scan again." : "Couldn't connect. Check your connection and try a fresh code.", "err"); }
}
async function wcProposal(p) {
  if (S.screen === "approve" && S.req && !S.req.done) { try { (await wcClient()).reject(p); } catch (_) {} return; }
  const site = await wcSite(p.meta, p.verify);
  S.req = { wc: "proposal", p, kind: "connect", fam: p.ns?.solana ? "sol" : "evm", site, origin: p.meta?.url, err: p.ns ? null : (isMain() ? "This app asks for networks Ecrin doesn't have on Mainnet." : "This app asks for networks Ecrin doesn't have on Testnet (Solana Devnet and the EVM test networks). Switch Settings → Networks to Mainnet for real networks.") };
  S.reqBack = S.screen === "approve" ? "home" : S.screen; S.screen = "approve"; render();
}
async function wcRequest(r) {
  const c = await wcClient();
  // One request at a time: a second one while you're deciding on the first is refused, never swapped in under you.
  if (S.screen === "approve" && S.req && !S.req.done) return c.refuse(r, "Ecrin Wallet is showing another request. Try again in a moment.");
  if (!ACCT) return c.refuse(r, "Ecrin Wallet is locked.");
  let req; try { req = c.m.toRequest(r.method, r.params, r.chainId, ACCT?.evm?.address); } catch (e) { return c.refuse(r, e.message); }
  // Only the networks of the chosen mode, as for websites: an app connected on Mainnet asks for nothing while you're on Testnet.
  if (req.fam === "sol" ? req.chain && solIsMain(req.chain) !== isMain() : !evmOfMode(S.mode || DEFAULT_MODE).some((n) => n.chainId === req.chainId)) {
    toast(isMain() ? "A connected app asked for a test network. Ecrin is on Mainnet, so it refused." : "A connected app asked for a real-money network. Ecrin is on Testnet, so it refused.", "bad");
    return c.refuse(r, `Ecrin Wallet is on ${isMain() ? "Mainnet" : "Testnet"}. Switch Settings → Networks to use that network.`);
  }
  const R = { ...req, wc: "request", r, site: await wcSite(r.meta, r.verify), origin: r.meta?.url };
  S.req = R; S.reqBack = S.screen === "approve" ? "home" : S.screen; S.screen = "approve"; render();
  try { R.pv = await APX.preview(R); } catch (e) { R.pv = { fail: `Ecrin couldn't check this request: ${e?.message || e}` }; }
  if (S.req === R) render();
}
function wcDone(msg) { S.req = null; S.screen = S.reqBack && S.reqBack !== "approve" ? S.reqBack : "home"; render(); if (msg) toast(msg, "win"); }
async function wcOk(R) {
  const c = await wcClient();
  if (R.wc === "proposal") { await c.approve(R.p); const { wcSeen = {} } = await local.get("wcSeen"); wcSeen[R.site.host] = Date.now(); await local.set({ wcSeen }); if (S.req === R) { R.busy = false; R.done = true; render(); haptic("success"); } return; }
  const out = await APX.sign(R); await c.answer(R.r, c.m.toResult(R.r.method, out));
  const from = R.fam === "sol" ? ACCT.sol?.publicKey.toBase58() : ACCT.evm?.address, { apLog = [] } = await local.get("apLog");
  await local.set({ apLog: [{ t: "ap", at: Date.now(), origin: R.origin, kind: R.kind, fam: R.fam, from, via: "walletconnect" }, ...apLog].slice(0, 200) });
  wcDone(R.kind === "tx" || (R.kind === "soltx" && R.send) ? "Approved" : "Signed");
}
async function wcNo(R) { try { const c = await wcClient(); if (R.wc === "proposal") await c.reject(R.p); else await c.refuse(R.r); } catch (_) {} wcDone(); }
// Sessions you approved stay connected: start listening again whenever the wallet opens.
async function wcResume() { if (!globalThis.ECRIN_WEB || WC || !ACCT) return; if ((await local.get("wcOn")).wcOn) wcClient().catch(() => {}); }
/** Every app this wallet is connected to, one shape for both: WalletConnect sessions (phone, web) and sites (extension). */
const netOfChain = (c) => { const [f, id] = String(c).split(":"); return f === "solana" ? (solIsMain(c) ? "solm" : "sol") : Object.values(NETS).find((n) => n.E?.chainId === Number(id))?.key || "eth"; };
async function loadDapps() {
  try {
    if (globalThis.ECRIN_WEB) {
      const c = await wcClient(), { wcSeen = {} } = await local.get("wcSeen");
      S.dapps = c.sessions().map((x) => { let host = "unknown app"; try { host = new URL(x.url).hostname; } catch (_) {} return { id: x.topic, host, name: x.name || host, icon: x.icon, at: wcSeen[host] || 0, nets: [...new Set((x.chains || []).map(netOfChain))] }; });
    } else {
      const { sites = {} } = await local.get("sites"), pl = await local.get("phishList").then((x) => x.phishList).catch(() => null);
      S.dapps = Object.entries(sites).filter(([, v]) => v.sol || v.evm).map(([o, v]) => { const host = new URL(o).hostname; return { id: o, host, name: host, icon: v.icon, at: v.at || 0, nets: [v.sol && (isMain() ? "solm" : "sol"), v.evm && netOfChain(`eip155:${v.chainId}`)].filter(Boolean) }; });
      S.phishInfo = pl ? { at: pl.at, count: pl.count } : null;
    }
    S.dapps.sort((a, b) => b.at - a.at); S.dappsOff = false;
  } catch (_) { S.dapps ||= []; S.dappsOff = true; }
  if (["wc", "sites", "dapp"].includes(S.panel?.p)) renderPanel();
}
const dappOff = async (id) => { if (globalThis.ECRIN_WEB) await (await wcClient()).disconnect(id); else await chrome.runtime.sendMessage({ type: "site-disconnect", origin: id }); };
function dappsView() {
  const web = globalThis.ECRIN_WEB || globalThis.ECRIN_DEMO, P = S.panel, L = S.dapps;
  const nets = (d) => `<span class="cx-nets">${d.nets.slice(0, 3).map((k) => coin(k)).join("")}${d.nets.length > 3 ? `<em data-notr>+${d.nets.length - 3}</em>` : ""}</span>`;
  const ph = S.phishInfo;
  return `${phead("Connected apps")}<div class="cx-pg">
    ${web ? `<button class="cx-scan" data-act="scan"><i>${CXI.scan}</i><span><b>Connect an app</b><small>Scan its WalletConnect code</small></span>${CXI.go}</button>
    ${P.paste ? `<div class="cx-paste"><input data-wcuri placeholder="wc:…" aria-label="WalletConnect link" autocomplete="off" autocapitalize="off" spellcheck="false"/><button class="btn primary" data-act="wc-paste">Connect</button></div>` : `<button class="cx-link" data-act="wc-link">Paste a link instead</button>`}`
      : ""}
    ${S.dappsOff ? `<div class="cx-b warn">${CXI.warn}<span>Couldn't reach WalletConnect right now. Check your connection.</span></div>` : ""}
    ${!L ? `<div class="cx-c cx-load"><span class="sk">&nbsp;</span><span class="sk">&nbsp;</span></div>` : L.length ? `<div class="cx-l"><span>${L.length === 1 ? "1 connected" : `${L.length} connected`}</span>${L.length > 1 ? '<button data-act="dapps-off">Disconnect all</button>' : ""}</div>
    <div class="cx-c apps">${L.map((d) => `<button class="cx-r" data-act="panel" data-p="dapp" data-o="${esc(d.id)}">${cxApp(d.host, d.icon)}<span class="g"><b data-notr>${esc(d.name)}</b>${d.name === d.host ? "" : `<small data-notr>${esc(d.host)}</small>`}</span>${nets(d)}${CXI.go}</button>`).join("")}</div>`
      : `<div class="cx-none"><span class="cx-lone">${I.link}</span><b>No connected apps</b><span>${web ? "Scan the code an app shows to connect it." : "Open an app, press Connect and choose Ecrin Wallet. It asks you here first."}</span></div>`}
    ${web ? "" : `<div class="cx-c"><button class="cx-r" data-act="lists-refresh">${CXI.shield}<span class="g"><b>Scam protection</b><small>${ph ? `${ph.count.toLocaleString(numLoc())} known scam sites · updated ${new Date(ph.at).toLocaleDateString(numLoc())}` : "Tap to download the lists of known scam sites"}</small></span><span class="cx-act">Update</span></button></div>`}
  </div>`;
}
function dappView() {
  const P = S.panel, d = (S.dapps || []).find((x) => x.id === P.o) || P.was; if (!d) return `${phead("")}<div class="cx-pg"><div class="cx-none"><b>No longer connected</b></div></div>`;
  P.was = d; const k = d.nets[0] || "eth", fam = NETS[k]?.fam === "sol" ? "sol" : "evm";
  return `${phead("")}<div class="cx-pg one"><div class="cx-tiles solo">${cxApp(d.host, d.icon, "t")}</div><h2 class="cx-h" data-notr>${esc(d.name)}</h2>${d.name === d.host ? "" : `<p class="cx-p" data-notr>${esc(d.host)}</p>`}
    <div class="cx-c">${cxWallet(fam, k, d.nets.length === 1 ? cxNetName(k) : "")}${d.nets.length > 1 ? `<div class="cx-r"><span class="m">Networks</span><span class="cx-nets v">${d.nets.slice(0, 6).map((n) => coin(n)).join("")}${d.nets.length > 6 ? `<em data-notr>+${d.nets.length - 6}</em>` : ""}</span></div>` : ""}${d.at ? `<div class="cx-r"><span class="m">Connected on</span><span class="v" data-notr>${esc(cxDay(d.at))}</span></div>` : ""}
      <button class="cx-r" data-act="panel" data-p="perms"><span class="g">Token permissions</span>${CXI.go}</button></div>
    <p class="cx-fine c">It can see your address and ask for approvals. It can't move anything on its own.</p>
    <button class="btn cx-cut" data-act="dapp-off" data-o="${esc(d.id)}">Disconnect</button></div>`;
}

/* ------------------------------------------------------------------ requests from websites */

const AP = { id: (location.hash.match(/^#approve=([\w-]+)$/) || [])[1] || null };
const APX = makeApprovals({ web3, ethers, getAcct: () => ACCT, getDev: async () => (await local.get("dev")).dev || {} });

async function startApproval() {
  S.screen = "approve"; S.req = null; render();
  try { const port = chrome.runtime.connect({ name: "approval" }); setInterval(() => port.postMessage(1), 20_000); } catch (_) {}
  const r = await chrome.runtime.sendMessage({ type: "approval-get", id: AP.id }).catch(() => null);
  if (!r) { S.req = { gone: true }; return render(); }
  S.req = r; render();
  try { r.pv = await APX.preview(r); } catch (e) { r.pv = { fail: `Ecrin couldn't check this request: ${e?.message || e}` }; }
  if (S.req === r) render();
}

/* The connect, sign and approve screens, and the apps you're connected to. The site's address is always written out: an
   icon or a name can be copied, an address can't. */
const CX_DIA = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="1.9" stroke-linejoin="round"><path d="M16 5 25.5 16 16 27 6.5 16z"/><path d="M16 11.5 19.9 16 16 20.5 12.1 16z"/></svg>';
const CX_SVG = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const CXI = { ok: CX_SVG('<path d="m5.5 12.5 4.2 4.2L18.5 8"/>'), lock: CX_SVG('<rect x="5.5" y="10.5" width="13" height="9" rx="2.4"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'), shield: CX_SVG('<path d="M12 3.5 5.5 6v5.2c0 4.2 2.7 7.6 6.5 9.3 3.8-1.700 6.5-5.1 6.5-9.3V6z"/><path d="m9.300 12 2 2 3.600-4"/>'), go: '<svg class="ch" viewBox="0 0 24 24"><path d="m9.5 6.5 5.5 5.5-5.5 5.5"/></svg>', down: CX_SVG('<path d="M12 6v12M7 13l5 5 5-5"/>'), warn: CX_SVG('<path d="M12 4 3.500 19h17z"/><path d="M12 10v4M12 16.700v.1"/>'), scan: CX_SVG('<path d="M4 9V5.500A1.500 1.500 0 0 1 5.500 4H9M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9M20 15v3.500a1.500 1.500 0 0 1-1.500 1.500H15M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15M8 12h8"/>') };
const cxApp = (host, icon, cls = "") => { const l = esc(String(host || "?").replace(/^(www|app)\./, "").slice(0, 1).toUpperCase()); return `<span class="cx-a ${icon && (icon.startsWith("data:") || LOGO_OK.has(icon)) ? "ok" : ""} ${cls}" aria-hidden="true"><b data-notr>${l}</b>${icon && !LOGO_BAD.has(icon) ? `<img src="${esc(icon)}" alt="" decoding="sync" referrerpolicy="no-referrer"/>` : ""}</span>`; };
const cxNetName = (k) => { const N = NETS[k]; return !N ? "Ethereum" : N.fam === "sol" ? (k === "solm" ? "Solana" : "Solana Devnet") : N.real ? N.name : `${N.name} ${N.net}`; };
const cxNet = (k, name) => `<span class="cx-net">${coin(k)}${name ? `<span>${esc(name)}</span>` : ""}</span>`;
const cxWallet = (fam, k, name) => { const a = fam === "sol" ? ACCT?.sol?.publicKey?.toBase58() : ACCT?.evm?.address; return `<div class="cx-r">${acctIc(curAcct())}<span class="g"><b data-notr>${esc(acNm(curAcct()?.name))}</b><small data-notr>${esc(a ? cxShort(a) : "")}</small></span>${cxNet(k, name)}</div>`; };
const cxTiles = (host, icon, st = "") => `<div class="cx-tiles ${st}">${cxApp(host, icon, "t")}<span class="cx-ln"><i>${st === "on" ? CXI.ok : st === "bad" ? CXI.warn : CXI.lock}</i></span><span class="cx-a t e" aria-hidden="true">${CX_DIA}</span></div>`;
const cxUsdc = (k, ad) => { const N = NETS[k], real = N?.fam === "sol" ? String(N.usdcMint || (N.real ? SOL_USDC.mainnet : SOL_USDC.devnet)) : N?.E?.usdc; return !!real && String(ad).toLowerCase() === String(real).toLowerCase(); };
const cxKnown = (k, ad) => cxUsdc(k, ad) || !!OWN_LOGO[logoKeyOf(k, ad)]; // any other token shows its address: a name can be copied
/** A coin on this screen: the real logo only when its address is the real one (a fake "USDC" shows a letter). */
function cxCoin(k, x) {
  const N = NETS[k]; if (x.addr && cxUsdc(k, x.addr)) return coin("usdc"); if (!x.addr) return /SOL$/.test(x.unit) ? coin("sol") : x.unit === N?.unit ? coin(N.unit === "ETH" ? "eth" : k) : `<span class="coin tk">${esc(String(x.unit).slice(0, 1))}</span>`;
  return tokPic(k, x.addr, x.unit || "?");
}
const cxShort = (a) => (/^0x/i.test(a) ? `${a.slice(0, 6)}…${a.slice(-4)}` : short(a));
const cxNum = (v) => esc(S.lang === "fr" ? String(v).replace(/,/g, "\u202f").replace(".", ",") : v), cxDay = (ms) => new Date(ms).toLocaleDateString(numLoc(), { year: "numeric", month: "short", day: "numeric" });

function approveView() {
  const R = S.req;
  if (!R) return `<div class="splash">${LOGO}</div>`;
  if (R.gone) return `<div class="cx"><div class="cx-mid"><span class="cx-lone">${I.clock}</span><h2 class="cx-h">${R.nowallet ? "No wallet yet" : "This request has ended"}</h2><p class="cx-p">${R.nowallet ? "Open Ecrin Wallet from the toolbar to create or import a wallet, then try again on the site." : "The site withdrew it, or it was already answered."}</p></div><div class="cx-f one"><button class="btn primary" onclick="window.close()">Close</button></div></div>`;
  const site = R.site, pv = R.pv, kind = R.kind, host = esc(site.host), H = `<span class="cx-host" data-notr>${host}</span>`;
  const at = R.fam === "sol" ? null : Object.values(NETS).find((x) => x.E?.chainId === Number(R.chainId)), mainSol = R.chain ? solIsMain(R.chain) : isMain();
  const netKey = R.fam === "sol" ? (mainSol ? "solm" : "sol") : at?.key || "eth", netName = R.fam !== "sol" && !at ? "Ethereum" : cxNetName(netKey);
  if (R.done) return `<div class="cx"><div class="cx-mid">${cxTiles(site.host, site.icon, "on")}<h2 class="cx-h">You're connected</h2><p class="cx-p">${R.wc ? "Go back to the app to continue. You can disconnect any time in Settings." : "You can disconnect any time in Settings."}</p></div>${R.wc ? '<div class="cx-f one"><button class="btn primary" data-act="ap-done">Done</button></div>' : ""}</div>`;
  const bad = site.phish || site.like, icon = bad ? null : site.icon, banners = [];
  if (site.phish) banners.push(["bad", `<b>Known scam site.</b> ${host} is on a phishing list. Sites like this copy real apps to steal money. Ecrin strongly advises you to reject.`]);
  if (site.like) banners.push(["bad", site.like.kind === "chars" ? `<b>Look-alike address.</b> ${host} uses letters that imitate other letters, a common phishing trick.` : `<b>Look-alike site.</b> ${host} looks like <b>${esc(site.like.like)}</b>, but it isn't. Check the address bar carefully.`]);
  if (!site.https) banners.push(["warn", "This site isn't secure (no https). Anyone on your network could change what it shows you."]);
  if (kind === "connect" && (S.guard?.bet || committed(COMMIT.bet)) && isBetting(site.host)) banners.push(["warn", "This looks like a betting site. You asked Ecrin to warn you about these."]);
  const A = pv?.ask;
  for (const d of pv?.danger || []) banners.push(["bad", d === A?.said ? (A.t === "send" ? "<b>This moves money.</b> Once you sign, anyone can carry it out, without asking you again." : "<b>Only sign if you trust this site.</b> Scammers use this kind of permission to empty wallets.") : esc(d)]);
  if (pv?.blocked) banners.push(["bad", esc(pv.blocked)]);
  if (pv?.fail) banners.push(["warn", esc(pv.fail)]);
  for (const n of pv?.notes || []) banners.push(["nt", esc(n)]);
  const risky = bad || (pv?.danger || []).length > 0 || ((kind === "tx" || kind === "soltx") && !!pv?.fail), loading = kind !== "connect" && kind !== "mode" && !pv;
  const ban = banners.map(([k, t]) => `<div class="cx-b ${k}">${k === "nt" ? CXI.shield : CXI.warn}<span>${t}</span></div>`).join("");
  const head = (t) => `<header class="cx-top">${cxApp(site.host, icon, bad ? "bad" : "")}<div><b data-notr>${host}</b><small>${t}</small></div>${cxNet(netKey, netName)}</header>`;
  const card = (...rows) => `<div class="cx-c">${rows.filter(Boolean).join("")}</div>`, li = (ic, t) => `<div class="cx-r">${ic}<span class="g">${t}</span></div>`, kv = (k, v) => `<div class="cx-r"><span class="m">${k}</span><span class="v" data-notr>${v}</span></div>`;
  const more = (label, html) => `<details class="cx-more" ${R.more ? "open" : ""}><summary class="cx-r"><span class="g m">${label}</span>${CXI.go}</summary>${html}</details>`;
  const plain = (v) => (/^0x[0-9a-fA-F]{40}$/.test(v) ? `<span class="ad">${esc(v)}</span>` : esc(v.length > 160 ? v.slice(0, 120) + "…" + v.slice(-20) : v));
  const fields = (f) => `<div class="cx-kvs">${(f || []).map(([k, v]) => `<div><span${/^(Signing for|Contract)$/.test(k) ? "" : " data-notr"}>${esc(k)}</span><b data-notr>${plain(String(v))}</b></div>`).join("")}</div>`;
  let body;
  if (loading) body = `${head({ sign: "wants a signature", solmsg: "wants a signature", typed: "wants a signature" }[kind] || "wants to make a transaction")}<div class="cx-c cx-load"><span class="sk">&nbsp;</span><span class="sk">&nbsp;</span><small>Checking exactly what this does…</small></div>`;
  else if (kind === "mode") body = `${cxTiles(site.host, icon, bad ? "bad" : "")}<h2 class="cx-h">Switch Ecrin to Mainnet?</h2><p class="cx-p">${H} <span>uses a real-money network:</span> <b${R.netName ? " data-notr" : ""}>${esc(R.netName || "Mainnet")}</b></p>${ban}${card(li(CXI.ok, "Shows your real balances"), li(CXI.ok, "Lets this site ask to connect there"), li(CXI.lock, "Nothing moves without your approval"))}`;
  else if (kind === "connect") body = `${cxTiles(site.host, icon, bad ? "bad" : "")}<h2 class="cx-h"><span>Connect to</span>${H}</h2>${site.first && !bad && site.https ? `<span class="cx-chip">${CXI.shield}First time here. Check the address.</span>` : ""}${ban}
    ${card(cxWallet(R.fam, netKey, netName))}${card(li(CXI.ok, "See your address and balances"), li(CXI.ok, "Ask you to approve transactions"), li(CXI.lock, "Nothing moves without your approval"))}`;
  else if ((kind === "sign" || kind === "solmsg") && pv.siwe && !ban) body = `${cxTiles(site.host, icon)}<h2 class="cx-h"><span>Sign in to</span>${H}</h2><p class="cx-p">This proves the wallet is yours.</p>${card(cxWallet(R.fam, netKey, netName))}
    ${card(pv.siwe.says && `<div class="cx-r"><span class="g cx-says" data-notr>“${esc(pv.siwe.says)}”</span></div>`, li(CXI.ok, "Costs nothing, moves nothing"), li(CXI.ok, "Made for this site and this wallet"), more("Read the full message", `<pre class="cx-msg" data-notr>${esc(pv.text)}</pre>`))}`;
  else if (kind === "sign" || kind === "solmsg") body = `${head("wants a signature")}<h2 class="cx-h l">Sign this message?</h2>${ban}<div class="cx-c"><pre class="cx-msg" data-notr>${esc(pv.text)}</pre></div>${pv.blocked || (pv.danger || []).length ? "" : `<p class="cx-fine">${pv.raw ? "Signing a message costs nothing and moves nothing, unless the data is a hidden permission." : "Signing a message costs nothing and moves nothing."}</p>`}`;
  else if (kind === "typed" && pv.blocked) body = `${head("wants a signature")}<h2 class="cx-h l">Ecrin blocked this request</h2>${ban}`;
  else if (kind === "typed" && A) {
    const amt = A.all ? `<b>${A.unit ? "All your" : "All your tokens"}</b>${A.unit ? `<b data-notr>${esc(A.unit)}</b>` : ""}` : A.amt == null ? "<b>Your tokens</b>" : `<b data-notr>${cxNum(A.amt)}${A.unit ? ` ${esc(A.unit)}` : ""}</b>`, L = String(A.amt || "").length + String(A.unit || "").length;
    body = `${head(A.t === "send" ? "wants to move money" : "wants a permission")}<div class="cx-big ${L > 24 ? "xs" : L > 13 ? "sm" : ""}"><span>${A.t === "send" ? "Send from your wallet" : "Let it take, without asking again"}</span><div class="n">${cxCoin(netKey, { addr: A.addr, unit: A.unit || "?" })}${amt}</div>${!A.unit && !A.all && A.amt != null ? "<small>raw units: Ecrin couldn't read this token</small>" : ""}</div>${ban}
    ${card(A.to && kv(A.t === "send" ? "To" : "Who can take it", esc(cxShort(A.to))), A.addr && !A.unit && kv("Token", esc(cxShort(A.addr))), A.until && (A.until < Date.now() ? `<div class="cx-r"><span class="m">Until</span><span class="v">Already expired</span></div>` : kv("Until", esc(cxDay(A.until)))), more("All the details", fields(pv.fields)))}`;
  }
  else if (kind === "typed") body = `${head("wants a signature")}<h2 class="cx-h l">Sign this?</h2>${ban}<div class="cx-c"><div class="cx-ttl" data-notr>${esc(pv.title)}</div>${fields(pv.fields)}</div>`;
  else {
    const lv = pv.leaves || [], gt = pv.gets || [], side = (sign, l, x) => `<div class="${sign}">${cxCoin(netKey, x)}<span class="g"><small><span>${l}</span>${x.addr && !cxKnown(netKey, x.addr) ? `<span data-notr> · ${esc(cxShort(x.addr))}</span>` : ""}</small><b data-notr>${cxNum(x.amt)} ${esc(x.unit)}</b></span></div>`;
    const seen = pv.simulated || (kind === "soltx" && !pv.unseen), none = `<div class="none">${CXI.lock}<span class="g"><small>You send</small><b>${pv.fail || (pv.unseen && !pv.simulated) ? "Nothing that Ecrin can see" : "Nothing"}</b></span></div>`;
    body = `${head("wants to make a transaction")}<div class="cx-sw ${gt.length ? "" : "solo"}"><div class="side">${lv.length ? lv.map((x) => side("out", "You send", x)).join("") : none}</div>${gt.length ? `<div class="ar">${CXI.down}</div><div class="side">${gt.map((x) => side("in", "You receive", x)).join("")}</div>` : ""}</div>${seen && !pv.fail && !(pv.danger || []).length ? `<div class="cx-ok">${CXI.shield}<span>Tested on a copy of the network first</span></div>` : ""}${ban}
    ${card((pv.to || lv[0]?.to) && kv("To", esc(cxShort(pv.to || lv[0].to))), kv("Network fee", esc(frNum(pv.fee ? trText(pv.fee, S.lang) : "—"))))}`;
  }
  const label = kind === "mode" ? "Switch to Mainnet" : kind === "connect" ? "Connect" : kind === "tx" || (kind === "soltx" && R.send) ? "Approve" : pv?.siwe && !ban ? "Sign in" : "Sign";
  const off = R.busy || loading;
  return `<div class="cx"><div class="cx-body">${body}${R.err ? `<div class="cx-b bad">${CXI.warn}<span>${esc(R.err)}</span></div>` : ""}</div>
    <div class="cx-foot"><i class="cx-cue" aria-hidden="true">${CXI.down}</i>${risky && !pv?.blocked ? `<button class="cx-ck" role="checkbox" aria-checked="${!!R.risk}" data-act="ap-risk"><i>${CXI.ok}</i><span>I understand the risk and still want to continue</span></button>` : ""}
    <div class="cx-f ${pv?.blocked ? "one" : ""}"><button class="btn" data-act="ap-no">Reject</button>${pv?.blocked ? "" : `<button class="btn primary ${risky ? "risky" : ""}" data-act="ap-ok" data-off="${off ? 1 : ""}" ${off || (risky && !R.risk) ? "disabled" : ""}>${R.busy ? "Working…" : label}</button>`}</div></div>
  </div>`;
}


/* ------------------------------------------------------------------ swap (Jupiter) and staking: coming soon */

// Swaps go through Jupiter, Solana's main swap service, with Ecrin's referral fee, via ecrinprotocol.app/api/swap
// (the relay keeps the Jupiter key secret). They open with mainnet: on test networks Jupiter has no markets, so the
// screen shows an estimate from current prices and the button says "Coming soon".
// Buying with a card goes through a licensed partner (they handle payment and identity checks, Ecrin never sees
// card details). It turns on when a partner key is set for mainnet; until then the screen says so.
const BUY = { api: "https://ecrinprotocol.app/api/buy", on: false, test: false, testOn: false, liveOn: false, checked: 0, coin: "native", busy: false, tab: "buy" };
async function buyStatus() {
  if (Date.now() - BUY.checked < 60_000) return;
  BUY.checked = Date.now();
  try { const d = await (await fetch(BUY.api + "/status", { cache: "no-store" })).json(); BUY.on = !!d.on; BUY.test = !!d.test;
    // Test keys (MoonPay's sandbox, Testnet) and live keys (real MoonPay, Mainnet) can both be on
    BUY.testOn = "testOn" in d ? !!d.testOn : !!d.on && !!d.test; BUY.liveOn = "liveOn" in d ? !!d.liveOn : !!d.on && !d.test;
    BUY.coinsTest = "coinsTest" in d ? d.coinsTest : d.test ? d.coins : null; BUY.coinsLive = "coinsLive" in d ? d.coinsLive : d.test ? null : d.coins; } catch (_) {}
  if (S.panel?.p === "buy") renderPanel();
}
/** Buying is open on Testnet with MoonPay's sandbox (a test key), and on Mainnet with a live key. Never in the demo. */
const buyOpen = () => !STORE && !globalThis.ECRIN_DEMO && (isMain() ? BUY.liveOn : BUY.testOn) && !!ENG?.address && !["rh", "hype", "rhm", "hypem"].includes(S.net);
/** What MoonPay offers per network in the current mode: { sol: { native, usdc, sell }, ... } (null: unknown). */
const buyCoins = () => (isMain() ? BUY.coinsLive : BUY.coinsTest) || null;
const buyTest = () => !isMain();

/* MoonPay purchases and sales the wallet follows, until done (kept on this device: id, kind, network, coin, status). */
const RAMP_DONE = /completed|failed/i;
const rampOpen = () => (S.ramp || []).filter((r) => !RAMP_DONE.test(r.status || "") && Date.now() - r.at < 3 * 86400_000);
const rampId = () => "ecr_" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
async function rampAdd(r) { S.ramp = [{ ...r, at: Date.now(), status: "waiting" }, ...(S.ramp || [])].slice(0, 20); await local.set({ ramp: S.ramp }); rampWatch(); }
let rampTimer = null;
function rampWatch() { if (!rampTimer && rampOpen().length) rampTimer = setInterval(rampPoll, 20_000); setTimeout(rampPoll, 3000); }
async function rampPoll() {
  const live = rampOpen(); if (!live.length) { clearInterval(rampTimer); rampTimer = null; return; }
  let changed = false;
  for (const r of live) {
    const d = await fetch(`${BUY.api}/tx?ext=${r.ext}&kind=${r.kind}&main=${NETS[r.net]?.test ? 0 : 1}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (!d?.status || d.status === "unknown" || (d.status === r.status && d.deposit === r.deposit)) continue;
    const was = r.status; Object.assign(r, { status: d.status, crypto: d.crypto ?? r.crypto, fiat: d.fiat ?? r.fiat, fiatCode: d.fiatCode || r.fiatCode, deposit: d.deposit || r.deposit, depositTag: d.depositTag ?? r.depositTag, failure: d.failure || null, txHash: d.txHash || r.txHash });
    changed = true;
    const u = NETS[r.net]?.unit || "", amt = r.crypto != null ? `${r.crypto} ${u}` : u;
    if (/completed/i.test(d.status)) { toast(r.kind === "sell" ? `MoonPay paid out your sale${r.fiat ? ` (${r.fiat} ${String(r.fiatCode || "").toUpperCase()})`.trimEnd() : ""}` : `Your ${amt} has arrived`); refresh?.(); }
    else if (/failed/i.test(d.status)) toast(`Your MoonPay ${r.kind === "sell" ? "sale" : "purchase"} didn't go through${d.failure ? `: ${d.failure}` : ""}. MoonPay will email you.`, "err");
    else if (r.kind === "sell" && r.deposit && was !== d.status && /waitingForDeposit/i.test(d.status)) toast(`To finish your sale, send ${amt} to MoonPay`, "info");
  }
  if (changed) { await local.set({ ramp: S.ramp }); render(); if (S.panel?.p === "buy") renderPanel(); }
}
/** A purchase or sale in words, for the home card. */
function rampText(r) {
  const u = NETS[r.net]?.unit || "", amt = r.crypto != null ? `${r.crypto} ${u}` : u, st = String(r.status || "");
  if (r.kind === "sell") {
    if (r.deposit && /waitingForDeposit/i.test(st)) return ["Finish your sale", `Send ${amt} to MoonPay`];
    if (/waiting/i.test(st) && !r.deposit) return ["Your sale with MoonPay", "Waiting for you to finish on MoonPay's page"];
    return ["Your sale with MoonPay", "MoonPay is paying out"];
  }
  if (/waitingAuthorization|waitingPayment/i.test(st)) return [`Your ${u} purchase`, "Waiting for the payment"];
  if (/pending/i.test(st)) return [`Your ${u} purchase`, `${amt} is on its way`];
  return [`Your ${u} purchase`, "Waiting for you to finish on MoonPay's page"];
}
function rampCard() {
  const r = rampOpen()[0]; if (!r) return "";
  const [t, sub] = rampText(r), send = r.kind === "sell" && r.deposit && /waitingForDeposit/i.test(r.status || "");
  return `<section class="ob ob1 ramp"><button class="ob-next" ${send ? `data-act="ramp-send" data-ext="${r.ext}"` : 'data-act="panel" data-p="buy"'}><span class="ob-ring ramp-ic" aria-hidden="true">${send ? I.out : r.kind === "sell" ? I.out : I.card}</span><span class="ob-t"><small>${esc(t)}</small><b>${esc(sub)}</b></span>${I.arrow}</button><button class="ob-x" data-act="ramp-hide" data-ext="${r.ext}" aria-label="Hide">×</button></section>`;
}
function buyView() {
  const N = NETS[S.net], addr = ENG?.address || "", T = buyTest(), C = buyCoins();
  buyStatus();
  // What MoonPay offers here right now (in test mode, only coins MoonPay marks as test-ready).
  const sup = C?.[S.net.replace(/m$/, "")] || (C ? { native: false, usdc: false } : { native: true, usdc: true, sell: true });
  if (buyOpen()) {
    const canSell = sup.sell !== false && sup.native, sell = BUY.tab === "sell" && canSell, title = sell ? "Sell" : "Buy";
    const tabs = canSell ? `<div class="seg wide buy-tabs">${[["buy", "Buy"], ["sell", "Sell"]].map(([k, l]) => `<button data-act="buy-tab" data-v="${k}" aria-pressed="${(sell ? "sell" : "buy") === k}">${l}</button>`).join("")}</div>` : "";
    const testNote = T ? `<div class="soon-row"><span class="soon">Test mode · no real money</span></div>` : "";
    if (sell) return `${phead(title)}${testNote}
    <div class="cv">${tabs}<div class="cv-art">${I.out}</div><h2>Sell ${esc(N.unit)} for cash</h2>
      <p class="sub">Pick the amount on MoonPay's page. Ecrin then opens Send with MoonPay's address filled in, and nothing leaves until you confirm. The money goes to your bank or card.</p>
      ${T ? `<div class="note">${I.shield}<span>This is MoonPay's test mode: no real money is paid out. Real sales open with mainnet.</span></div>` : `<div class="note">${I.shield}<span>Ecrin never sees your bank or card details: MoonPay handles payouts and identity checks.</span></div>`}
      <button class="btn primary xl" data-act="buy-go" data-k="sell"${BUY.busy ? " disabled" : ""}>${BUY.busy ? `<span class="spin"></span>` : ""}Continue to MoonPay ${I.ext}</button></div>`;
    if (!sup.native && !(sup.usdc && N.usdc)) return `${phead(title)}<div class="soon-row"><span class="soon">${T ? "Test mode" : "Not available here"}</span></div>
    <div class="cv"><div class="cv-art">${I.card}</div><h2>Not on ${esc(nname(N))} ${T ? "in test mode" : "yet"}</h2>
      <p class="sub">${T ? `MoonPay's test mode only offers some coins, and ${esc(N.unit)} on ${esc(N.name)} isn't one of them. Real purchases open with mainnet.` : `MoonPay doesn't offer ${esc(N.unit)} on ${esc(N.name)}.`}</p>
      ${T ? faucetBtn(N, "btn xl", `Get free test ${N.unit} instead`) : ""}</div>`;
    const usdc = !!N.usdc && N.fam !== "tron" && sup.usdc && sup.native, bc = usdc ? BUY.coin : sup.native ? "native" : "usdc", u = bc === "usdc" ? "USDC" : N.unit;
    // Pick what to buy, whatever network you're on: every coin MoonPay offers here, in one row.
    const opts = netKeys().flatMap((k) => { const s2 = C?.[k.replace(/m$/, "")]; if (!s2 || ["rh", "hype", "rhm", "hypem", "hoodi"].includes(k)) return [];
      return [...(s2.native ? [{ k, a: "native", u: NETS[k].unit }] : []), ...(s2.usdc && NETS[k].usdc && NETS[k].fam !== "tron" ? [{ k, a: "usdc", u: "USDC" }] : [])]; });
    const pick = opts.length > 1 ? `<div class="buy-pick">${opts.map((o) => `<button data-act="buy-pick" data-n="${o.k}" data-a="${o.a}" aria-pressed="${o.k === S.net && o.a === bc}">${coin(o.a === "usdc" ? "usdc" : o.k, "sm")}<span><b>${o.u}</b><small>${esc(nname(NETS[o.k]))}</small></span></button>`).join("")}</div>` : "";
    return `${phead(title)}${testNote}
    <div class="cv">${tabs}<div class="cv-art">${I.card}</div><h2>Buy ${u} with a card</h2>
      ${pick}
      <p class="sub">You'll pay on MoonPay's secure page. The ${u} arrives straight in your Wallet on ${esc(N.name)}, at <span class="mono" style="white-space:nowrap">${short(addr)}</span>.</p>
      ${T ? `<div class="note">${I.shield}<span>This is MoonPay's test mode: use their test card, nothing is charged. Real purchases open with mainnet.</span></div>` : `<div class="note">${I.shield}<span>Ecrin never sees your card details: MoonPay handles payment and identity checks.</span></div>`}
      <button class="btn primary xl" data-act="buy-go"${BUY.busy ? " disabled" : ""}>${BUY.busy ? `<span class="spin"></span>` : ""}Continue to MoonPay ${I.ext}</button></div>`;
  }
  return `${phead("Buy")}
    <div class="soon-row"><span class="soon">${isMain() ? "Coming soon" : "Not on this network"}</span></div>
    <div class="cv"><div class="cv-art">${I.card}</div><h2>Buy crypto with a card</h2>
      <p class="sub">Buy and sell SOL, ETH, BTC, XRP and USDC with a card or Apple Pay, through MoonPay. The coins land straight in your Wallet, and you can protect them in your Safe right away.</p>
      <div class="note">${I.shield}<span>Ecrin never sees your card details: MoonPay handles payment and identity checks.</span></div>
      ${isMain() ? "" : faucetBtn(N, "btn xl", `Get free test ${N.unit} for now`)}</div>`;
}
// Swaps run on Solana mainnet (real money) through Jupiter, with Ecrin's fee, via ecrinprotocol.app/api/swap. They
// open when the server says so (/api/swap/status → "on"); until then the screen shows a preview. Before signing,
// the wallet dry-runs Jupiter's transaction and refuses anything that takes more than you chose (chains.js swapSign).
/** A fee as people read it: 0.0088 → "0.88%", 0.00875 → "0.875%". */
const feePct = (f) => `${(Math.round(f * 1e5) / 1e3).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumFractionDigits: 3 })}${S.lang === "fr" ? " " : ""}%`;
const SWAP = { live: false, feeBps: 88, api: "https://ecrinprotocol.app/api/swap", checked: 0 };
const STAKE_APY = 0.065, STAKE_APY_TEXT = "6–7%"; // Earn: Solana staking from the Safe (Ethereum: about 3% through Lido)
const SOL_MINT = "So11111111111111111111111111111111111111112";
const SWAP_NET = "solm";
const swapEng = () => (S.net === SWAP_NET && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: SWAP_NET, dev: {} }));
async function swapStatus() {
  if (Date.now() - SWAP.checked < 60_000) return;
  SWAP.checked = Date.now();
  try { const r = await fetch(SWAP.api + "/status", { cache: "no-store" }); const d = await r.json(); SWAP.live = d.mode === "on"; SWAP.feeBps = Number(d.feeBps) || 88; } catch (_) {}
  if (S.panel?.p === "swap") renderPanel();
}
const toRaw = (s, dec) => { const m = /^(\d*)(?:\.(\d*))?$/.exec(String(s || "").trim()); if (!m || (!m[1] && !m[2])) return 0n; const f = (m[2] || "").slice(0, dec).padEnd(dec, "0"); return BigInt((m[1] || "0") + f); };
const fromRaw = (r, dec) => Number(r) / 10 ** dec;
/** The coins you can swap on mainnet: SOL, USDC, then every token this wallet holds there. */
function swapCoins() {
  const N = NETS[SWAP_NET], list = [{ mint: SOL_MINT, sym: "SOL", name: "Solana", dec: 9, raw: String(Math.max(0, (S.net === SWAP_NET ? S.bal?.native : S.all?.find((r) => r.k === SWAP_NET)?.b?.native) || 0)), logo: "sol" },
    { mint: N.usdc, sym: "USDC", name: "USD Coin", dec: 6, raw: String((S.net === SWAP_NET ? S.bal?.usdc : S.all?.find((r) => r.k === SWAP_NET)?.b?.usdc) || 0), logo: "usdc" }];
  for (const t of S.extra || []) if (t.k === SWAP_NET && !t.nft && t.mint !== N.usdc) list.push({ mint: t.mint, sym: t.symbol || "Token", name: t.name || t.symbol || short(t.mint), dec: t.dec, raw: t.raw, icon: t.icon });
  return list;
}
const swapIc = (c) => (c?.logo ? coin(c.logo) : c?.icon ? `<img class="coin" src="${esc(c.icon)}" alt="" referrerpolicy="no-referrer"/>` : `<span class="coin tk-l">${esc((c?.sym || "?").slice(0, 1))}</span>`);
/** Reserve 0.01 SOL for fees when paying with SOL. */
const swapMaxRaw = (c) => { const r = BigInt(c?.raw || 0); return c?.mint === SOL_MINT ? (r > 10_000_000n ? r - 10_000_000n : 0n) : r; };
function swapQuoteSoon(ms = 400) {
  const P = S.panel; if (!P || P.p !== "swap") return;
  clearTimeout(S.swapT); const mine = (P.qSeq = (P.qSeq || 0) + 1); P.quote = null; P.qErr = null;
  const raw = toRaw(P.amount, P.from.dec); if (!raw || !SWAP.live) { patchPanel(); return; }
  P.quoting = true; patchPanel();
  S.swapT = setTimeout(async () => {
    try {
      const r = await fetch(`${SWAP.api}?` + new URLSearchParams({ inputMint: P.from.mint, outputMint: P.to.mint, amount: String(raw), taker: swapEng().address }), { cache: "no-store" }); // with your address, Jupiter also says whether you can pay for it
      const d = await r.json().catch(() => ({}));
      if (P.qSeq !== mine || S.panel !== P) return;
      if (!r.ok || !d.outAmount) throw new Error((typeof d.error === "string" ? d.error : d.error?.message) || d.errorMessage || "No price for this pair right now");
      P.quote = d;
    } catch (e) { if (P.qSeq === mine) P.qErr = e.message || "No price right now"; }
    if (P.qSeq === mine && S.panel === P) { P.quoting = false; renderPanel(); }
  }, ms);
}
const SWAP_ERR = { 1: "Not enough balance for this swap.", 2: "You need a little SOL for network fees (about 0.01 SOL).", 3: "That amount is too small to swap." };
async function swapNow() {
  const P = S.panel, raw = toRaw(P.amount, P.from.dec);
  if (S.upd?.must) return toast("A security update is required before you can swap. Update Ecrin Wallet first.", "err");
  if (!raw) return;
  const usd = P.quote?.inUsdValue ? Number(P.quote.inUsdValue) : null, lim = await limitCheck(usd); if (lim) { P.step = "form"; renderPanel(); return toast(lim, "err"); }
  P.step = "sending"; P.sig = null; ntName(P, "swap", numShow(P.amount), P.from.sym, SWAP_NET, P.to.sym); renderPanel();
  motionStart(P, [{ k: "route", run: "Finding the best route", ok: "Best route found" }, { k: "check", run: "Ecrin is checking the swap", ok: "Checked by Ecrin: nothing extra leaves" }, { k: "sent", run: "Sending to Solana", ok: "Sent to Solana" }, { k: "conf", run: "Waiting for confirmation", ok: "Confirmed" }], false);
  txEvents.sent = null;
  try {
    const { dev } = await local.get("dev"), e = swapEng();
    const r = await fetch(`${SWAP.api}?` + new URLSearchParams({ inputMint: P.from.mint, outputMint: P.to.mint, amount: String(raw), taker: e.address }), { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.transaction) throw new Error(SWAP_ERR[d.errorCode] || (typeof d.error === "string" ? d.error : d.error?.message) || d.errorMessage || "Jupiter couldn't build this swap. Try again.");
    motionStep(P, "check");
    const signed = await e.swapSign(d.transaction, { inMint: P.from.mint, inRaw: String(raw), coPayer: true }); // Jupiter may pay the fee (gasless)
    motionStep(P, "sent");
    const x = await fetch(SWAP.api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction: signed, requestId: d.requestId }) });
    const res = await x.json().catch(() => ({}));
    if (res.status !== "Success") throw new Error(res.error || "The swap didn't go through" + (res.code ? ` (${res.code})` : "") + ". Nothing left your wallet.");
    P.sig = res.signature || null; P.got = d.outAmount; P.inUsd = Number(d.inUsdValue) || null; motionEnd(P); P.step = "done"; haptic("success");
    await logActivity({ t: "swap", k: SWAP_NET, from: P.from.sym, to: P.to.sym, sig: P.sig });
    if (usd != null) await countSpend(usd);
    refresh().then(() => { loadActivity(); loadAll(); loadExtras(dev || {}); });
  } catch (err) { console.warn(err); P.mo = null; txNote(P, "off"); P.step = "form"; toast(errText(err), "err"); }
  if (S.panel === P) renderPanel(); else if (P.step === "done") txNote(P, "ok");
}

function swapView() {
  // Jupiter has markets on mainnet only.
  if (!isMain()) return `${phead("Swap")}<div class="cv sw-cv"><div class="sw-demo" aria-hidden="true"><span>${coin("solm")}<b>SOL</b></span><i>${I.arrow}</i><span>${coin("usdc")}<b>USDC</b></span></div><h2>Swaps run on Mainnet</h2><p class="sub">Swaps go through Jupiter on Solana mainnet, which has no test version.</p></div>
    <div class="pfoot two"><button class="btn xl ghost" data-act="close">Stay on Testnet</button><button class="btn primary xl" data-act="net-mode" data-v="main">Switch to Mainnet</button></div><div class="pfoot sw-f"><p class="sw-fine">Testnet coins have no value, so there is nothing to swap them for. You can switch back in Settings → Networks.</p></div>`;
  const P = S.panel, N = NETS[SWAP_NET], coins = swapCoins();
  swapStatus();
  P.from ||= coins[0]; P.to ||= coins[1];
  const fresh = (c) => coins.find((x) => x.mint === c.mint) || { ...c, raw: "0" };
  P.from = fresh(P.from); P.to = fresh(P.to);
  if (P.step === "done" || P.step === "sending") {
    const got = P.got ? fromRaw(P.got, P.to.dec) : P.quote ? fromRaw(P.quote.outAmount, P.to.dec) : 0, nf = (v) => v.toLocaleString(numLoc(), { maximumFractionDigits: P.to.dec > 4 ? 4 : P.to.dec });
    return motionView(P, { kind: "swap", N, title: ["Swapping", "Swapped"], amount: `${esc(numShow(P.amount))} ${esc(P.from.sym)} → ${nf(got)} ${esc(P.to.sym)}`, usd: P.inUsd || P.quote?.inUsdValue ? money(Number(P.inUsd || P.quote.inUsdValue)) : "", line: "on Solana mainnet",
      rows: [["You paid", `${esc(numShow(P.amount))} ${esc(P.from.sym)}`], ["You got", `${nf(got)} ${esc(P.to.sym)}`], ["Ecrin fee", `${feePct(SWAP.feeBps / 1e4)} (included)`], ["Route", `Jupiter${P.quote?.router ? " · " + esc(String(P.quote.router)) : ""}`]] });
  }
  if (P.pick) return swapPickView();
  const raw = toRaw(P.amount, P.from.dec), max = swapMaxRaw(P.from), over = raw > max, q = P.quote;
  const out = q ? fromRaw(q.outAmount, P.to.dec) : 0, inAmt = fromRaw(raw, P.from.dec);
  const inUsd = q && Number(q.inUsdValue) > 0 ? Number(q.inUsdValue) : null, outUsd = q && Number(q.outUsdValue) > 0 ? Number(q.outUsdValue) : null;
  const loss = inUsd && outUsd ? Math.max(0, (1 - outUsd / inUsd) * 100) : null;
  const nf = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d });
  const bal = (c) => nf(fromRaw(c.raw, c.dec), c.dec > 4 ? 4 : c.dec);
  const chip = (side, c) => `<button class="sx-coin sx-pickb" data-act="swap-pick" data-v="${side}">${swapIc(c)}<b>${esc(c.sym)}</b><small>${esc(c.name)}</small>${I.chev}</button>`;
  const short = !!q && !q.transaction && Number(q.errorCode) === 2; // Jupiter: you can't pay its network fee
  const btn = !SWAP.live ? "Coming soon" : !raw ? "Enter an amount" : over ? `Not enough ${esc(P.from.sym)}` : P.quoting || !q ? (P.qErr ? "No price right now" : "Getting the best price…") : short ? "Not enough SOL for the network fee" : `Review swap`;
  if (P.step === "review" || P.step === "sending") return `${phead("Review swap")}
    <div class="sx sx-rv">
      <div class="tk-info"><div><span>You pay</span><b>${nf(inAmt, 6)} ${esc(P.from.sym)}${inUsd ? ` · ${money(inUsd)}` : ""}</b></div>
        <div><span>You receive about</span><b>${nf(out, 6)} ${esc(P.to.sym)}${outUsd ? ` · ${money(outUsd)}` : ""}</b></div>
        <div><span>Price impact + fees</span><b class="${loss >= 10 ? "bad" : ""}">${loss == null ? "—" : loss < 0.1 ? "< " + pctTxt(0.1, 1) : "−" + pctTxt(loss, loss < 10 ? 2 : 1)}</b></div>
        <div><span>Ecrin fee</span><b>${feePct(SWAP.feeBps / 1e4)} (included)</b></div>
        <div><span>Route</span><b>Jupiter${q?.router ? " · " + esc(String(q.router)) : ""}</b></div></div>
      ${loss >= 10 ? `<p class="err">You'd lose ${loss.toFixed(0)}% to price impact. This coin has very little trading; try a smaller amount.</p>` : ""}
      <div class="sx-note">${I.shield}<span>Before you sign, Ecrin checks the swap on the network and refuses it if more would leave than you chose.</span></div>
    </div><div class="pfoot">${hold(P.step === "sending" ? "Swapping…" : "Hold to swap", P.step === "sending")}</div>`;
  return `${phead("Solana tokens")}
  <div class="sx">
    <div class="sf-aura" aria-hidden="true" style="${auraT()}"><i></i><i></i><i></i></div>
    <div class="sx-soon${SWAP.live ? " real" : ""}"><i></i>${SWAP.live ? "Solana mainnet" : "Preview · swaps are being switched on"}</div>
    <div class="sx-pair">
      <div class="sx-card${over ? " over" : ""}">
        <div class="sx-top"><span class="sx-k">You pay</span><span class="sx-bal">Balance ${bal(P.from)} ${esc(P.from.sym)}</span></div>
        <div class="sx-row">${chip("from", P.from)}<input class="sx-in" data-amount inputmode="decimal" placeholder="0" value="${esc(numShow(P.amount))}" autocomplete="off" autofocus/></div>
        <div class="sx-foot"><span class="sx-pcts">${[25, 50, 100].map((v) => `<button data-act="swap-pct" data-v="${v}" class="${P.pct === v ? "on" : ""}">${v === 100 ? "Max" : pctTxt(v, 0)}</button>`).join("")}</span><span class="sx-usd">${over ? `<span class="bad">Not enough</span>` : inUsd ? money(inUsd) : ""}</span></div>
      </div>
      <button class="sx-flip${P.flipped ? " spun" : ""}" data-act="swap-flip" aria-label="Swap direction"><svg viewBox="0 0 24 24"><path d="M8 4v15M8 19l-4-4M8 19l4-4M16 20V5M16 5l-4 4M16 5l4 4"/></svg></button>
      <div class="sx-card to">
        <div class="sx-top"><span class="sx-k">You receive</span><span class="sx-bal">Balance ${bal(P.to)} ${esc(P.to.sym)}</span></div>
        <div class="sx-row">${chip("to", P.to)}<b class="sx-out${out ? "" : " zero"}${P.quoting ? " ld" : ""}">${out ? nf(out, P.to.dec > 4 ? 4 : P.to.dec) : "0"}</b></div>
        <div class="sx-foot"><span class="sx-est">${P.qErr ? `<span class="bad">${esc(P.qErr)}</span>` : "Estimate"}</span><span class="sx-usd">${outUsd ? money(outUsd) : ""}</span></div>
      </div>
    </div>
    <div class="sx-rate"><span class="sx-live"><i></i>${q && inAmt && out ? `1 ${esc(P.from.sym)} ≈ ${nf(out / inAmt, 6)} ${esc(P.to.sym)}` : "Best price"}</span><span class="sx-route">via Jupiter</span></div>
    <div class="sx-kv"><div><span>Ecrin fee</span><b>${feePct(SWAP.feeBps / 1e4)}</b></div><div><span>Network fee</span><b>&lt; 0.001 SOL</b></div><div><span>Price impact</span><b class="${loss >= 10 ? "bad" : ""}">${loss == null ? "—" : loss < 0.1 ? "< 0.1%" : loss.toFixed(2) + "%"}</b></div><div><span>Slippage</span><b>Automatic · Jupiter</b></div></div>
    ${loss >= 4 ? `<div class="sx-warn${loss >= 10 ? " hi" : ""}">${I.warn}<span>${loss >= 10 ? `<b>You'd lose about ${loss.toFixed(0)}%.</b> This coin has very little trading at this size. Try a smaller amount.` : `<b>About ${loss.toFixed(1)}% goes to price impact and fees.</b> A smaller amount usually gets a better rate.`}</span></div>` : ""}
    <div class="sx-note">${I.lock}<span>Swaps use your Wallet on Solana mainnet. Money in your Safe never moves without its delay.</span></div>
    ${(P.flipped = false, "")}<button class="sx-go" data-act="swap-review" ${SWAP.live && raw && !over && q && !short ? "" : "disabled"}>${btn}</button>
  </div>`;
}
/** Picking a coin: what you hold on mainnet first, then search any Solana token by name. */
function swapPickView() {
  const P = S.panel, side = P.pick, other = side === "from" ? P.to : P.from, held = swapCoins();
  const row = (c, i, src) => `<button class="arow" data-act="swap-choose" data-src="${src}" data-i="${i}" ${c.mint === other.mint ? "disabled" : ""}>${swapIc(c)}<span class="ar-t"><b>${esc(c.sym)}</b><small>${esc(c.name)}</small></span>
    <span class="ar-r">${src === "h" ? `<b>${(fromRaw(c.raw, c.dec)).toLocaleString(numLoc(), { maximumFractionDigits: 4 })}</b>` : c.price ? `<b>${money(c.price)}</b><small>${c.liq ? "liquidity " + money(c.liq) : ""}</small>` : ""}</span></button>`;
  const found = P.found || [];
  return `${phead(side === "from" ? "You pay" : "You receive")}
    <div class="pk-search"><input data-swapq placeholder="Search any Solana token by name" value="${esc(P.sq || "")}" autocomplete="off" autofocus/></div>
    ${P.sq && P.sq.trim().length >= 2 ? `<section class="list">${P.searching ? `<p class="fine pad">Searching…</p>` : found.length ? found.map((c, i) => row(c, i, "f")).join("") : `<p class="fine pad">No Solana token by that name. Paste its address instead.</p>`}</section>
      <p class="fine pad">Several tokens can share a name. Check the liquidity: copies usually have very little.</p>`
    : `<section class="list">${(side === "to" ? held : held.filter((c) => BigInt(c.raw) > 0n || c.mint === SOL_MINT)).map((c, i) => row(c, held.indexOf(c), "h")).join("")}</section>`}`;
}
async function swapSearch(q) {
  const P = S.panel; P.sq = q; clearTimeout(S.swapQT);
  if (q.trim().length < 2) { P.found = []; return renderPanel(); }
  P.searching = true;
  S.swapQT = setTimeout(async () => {
    const v = q.trim(); let list = [];
    try {
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) {
        const d = await swapEng().decimals?.(v).catch(() => null); // an address pasted: the chain says how many decimals
        if (Number.isInteger(d)) list = [{ mint: v, sym: short(v), name: "Token by address", dec: d }];
      } else {
        const r = await fetch(`https://ecrinprotocol.app/api/tokens?` + new URLSearchParams({ q: v, chain: "solana" })); const d = await r.json();
        list = (d.tokens || d || []).slice?.(0, 8).map((t) => ({ mint: t.address, sym: t.symbol, name: t.name, price: t.price, liq: t.liq, icon: t.icon, dec: null })) || [];
      }
    } catch (_) {}
    if (S.panel !== P || P.sq !== q) return;
    P.found = list; P.searching = false; renderPanel();
  }, 300);
}

/* ------------------------------------------------------------------ Earn: staking from the Safe */
// The money stays the Safe's the whole time: on Solana in a stake account only the Safe controls, on Ethereum as
// Lido's wstETH held by the Safe contract. Unstaked money can only come back into the Safe.
// Real money stakes only with early access on (Settings → Networks), like the Safe itself on mainnet.
const stakeable = (k) => (!!NETS[k]?.staking && (!NETS[k].real || !!S.earlySafe)) || (!!globalThis.ECRIN_DEMO && (k === "sol" || k === "hoodi"));
/** How each network stakes: its name, how long unstaking takes, and Ecrin's share of the rewards (from the contract). */
const STAKE_KIND = { evm: ["Staked with Lido", "1–5 days"], sol: ["Native Solana staking", "2–3 days"], sui: ["Native Sui staking", "right away"] };
const stakeFeeLine = (st) => (st?.feePct ? `Ecrin keeps ${st.feePct}% of the rewards, never what you stake` : "no Ecrin fee");
const stakeNets = () => netKeys().filter(stakeable);
const ST_TXT = { activating: ["Starting", "Earns from the next epoch"], active: ["Earning", "Rewards add up every few days"], cooling: ["Unstaking", "Coming back to your Safe"], ready: ["Unstaked", "Ready to use"] };
/** Loads (or reloads) the stakes for the Earn screen, moving to a network that has staking first. */
async function loadEarn(force) {
  const P = S.panel; if (!P || P.p !== "earn" || (P.loading && !force)) return;
  const nets = stakeNets(); if (!nets.length) return;
  P.loading = true;
  try {
    const want = P.k && nets.includes(P.k) ? P.k : stakeable(S.net) ? S.net : nets[0];
    if (want !== S.net) await useNet(want);
    const e = await eng(); P.k = S.net;
    const [st, v] = await Promise.all([e.staking ? e.staking.fetch() : null, e.vault().catch(() => null)]);
    if (S.panel !== P) return;
    P.st = st; P.v = v; P.err = null; if (st) (S.stakes ||= {})[S.net] = st;
  } catch (err) { if (S.panel === P) P.err = errText(err); }
  finally { P.loading = false; }
  if (S.panel === P && P.step !== "sending") (P.mode === "stake" ? patchPanel() : renderPanel());
  // Countdowns and rewards move: refresh every 20 s while the screen is open (5 s in the demo, where time runs fast).
  clearTimeout(S.earnT); S.earnT = setTimeout(() => { if (S.panel === P && P.mode !== "stake" && P.step !== "sending") loadEarn(); }, globalThis.ECRIN_DEMO ? 5000 : 20000);
}
/** Home: everything you have staked, on every network, in one place. Tap a row to manage it in Earn. */
/** Keeps Home's Staked section current (status, rewards): at most every 20 s while Home is open. */
async function refreshStakes() {
  const gap = globalThis.ECRIN_DEMO ? 6000 : 20000;
  clearTimeout(S.stakeTimer); S.stakeTimer = setTimeout(() => { if (S.screen === "home" && !S.panel) refreshStakes(); }, gap + 200);
  if (S.stakeT && Date.now() - S.stakeT < gap) return; S.stakeT = Date.now();
  const { dev } = await local.get("dev"), ks = Object.keys(S.stakes || {}).filter((k) => netKeys().includes(k)), was = stakeSig();
  await Promise.all(ks.map(async (k) => { try { const e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }); if (e.staking) S.stakes[k] = await e.staking.fetch(); } catch (_) {} }));
  if (stakeSig() !== was && S.screen === "home" && !S.panel && !S.scrubbing) render(); // only when an amount changed
}
const stakeSig = () => { try { return JSON.stringify(S.stakes || {}, (_, v) => (typeof v === "bigint" ? v.toString() : v)); } catch (_) { return Math.random(); } };
function stakedCard() {
  queueMicrotask(refreshStakes);
  const rows = Object.entries(S.stakes || {}).filter(([k, st]) => netKeys().includes(k) && st?.items?.length).flatMap(([k, st]) => st.items.map((x) => ({ k, x })));
  if (!rows.length) return "";
  const px = (k) => S.prices[NETS[k].cg]?.usd, fmt = (k, v) => (v / BASE).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumFractionDigits: NETS[k].unit === "SOL" ? 4 : 5 });
  const usd = (k, v) => (px(k) != null ? (v / BASE) * px(k) : 0);
  const total = rows.reduce((t, r) => t + usd(r.k, r.x.amount), 0), earned = rows.reduce((t, r) => t + usd(r.k, r.x.rewards || 0), 0);
  const ST = { active: ["on", "Earning"], activating: ["wait", "Starting"], cooling: ["wait", "Unstaking"], ready: ["ready", "Ready to collect"] };
  return `<section class="stk">
    <button class="stk-h" data-act="earn-open" data-n="${rows[0].k}"><span class="stk-ic">${I.spark}</span><span class="stk-t"><b>Staked</b><small>${rows.length} ${rows.length > 1 ? "positions" : "position"} · inside your Safe</small></span>
      <span class="stk-v"><b>${mask(fig(money(total)))}</b>${earned ? `<small class="pos">+${mask(money(earned))} earned</small>` : ""}</span></button>
    ${rows.map(({ k, x }) => { const [c, t] = ST[x.status] || ST.active, eta = (x.status === "cooling" || x.status === "activating") && x.eta > 60 ? ` · ${dur(x.eta)}` : "";
      return `<button class="stk-r" data-act="earn-open" data-n="${k}">${coin(k)}<span class="stk-rt"><b>${mask(fmt(k, x.amount))} ${NETS[k].unit}</b><small><i class="stk-d ${c}"></i>${t}${eta} · ${esc(nname(NETS[k]))}</small></span>
        <span class="stk-rv"><b>${mask(money(usd(k, x.amount)))}</b>${x.rewards ? `<small class="pos">+${mask(fmt(k, x.rewards))}</small>` : `<small>&nbsp;</small>`}</span></button>`; }).join("")}
  </section>`;
}
function earnSoonView() {
  const main = isMain();
  return `${phead("Earn")}
    <div class="soon-row"><span class="soon">${main ? "After the audit" : "Coming soon"}</span></div>
    <div class="ern ern-soon">
      <div class="ern-stage">${earnGem(0, true)}<div class="ern-mid"><span class="ern-ic">${I.spark}</span><span class="lbl">Earn</span><b class="ern-big">${STAKE_APY_TEXT}</b><small>a year on SOL</small><small class="ern-est">estimate</small></div></div>
      <div class="ap-card ern-how">
        <div class="ap-li">${I.lock}<span>Your money stays inside your Safe while it earns. Every delay still applies.</span></div>
        <div class="ap-li">${I.spark}<span>Native Solana and Sui staking, and Ethereum staking through Lido. Rates change; nothing is guaranteed.</span></div>
        <div class="ap-li">${I.shield}<span>Ecrin keeps a small share of the rewards (8%, 5% on ETH), never what you stake.</span></div>
      </div>
      <p class="fine pad">${main ? "Staking on Mainnet opens after Ecrin's independent security audit." : "Staking opens on test networks with the next update."}</p>
    </div>`;
}
/** The Earn diamond: the outer edge fills with how much of the Safe is staked; a point of light circles while it earns. */
function earnGem(f, idle) {
  return `<svg class="ern-gem${idle ? " idle" : ""}" viewBox="0 0 260 260" aria-hidden="true">
    <defs><linearGradient id="erg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8d3ff"/><stop offset=".5" stop-color="#5b7cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
      <radialGradient id="erc" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#3d63ff" stop-opacity=".5"/><stop offset=".65" stop-color="#18205a" stop-opacity=".3"/><stop offset="1" stop-color="#0b0d1c" stop-opacity="0"/></radialGradient></defs>
    <g transform="rotate(45 130 130)">
      <rect class="eg-tk" x="30" y="30" width="200" height="200" rx="46" pathLength="100"/>
      <rect class="eg-base" x="46" y="46" width="168" height="168" rx="38"/>
      <rect class="eg-arc" x="46" y="46" width="168" height="168" rx="38" pathLength="100" style="--p:${Math.max(0, Math.min(100, f * 100)).toFixed(2)}"/>
      <rect class="eg-run" x="46" y="46" width="168" height="168" rx="38" pathLength="100"/>
      <rect class="eg-core" x="60" y="60" width="140" height="140" rx="30"/>
    </g></svg>`;
}
function earnView() {
  const nets = stakeNets();
  if (!nets.length) return earnSoonView();
  const P = S.panel;
  if (P.step === "sending" || P.step === "done") return earnMotion(P);
  if (P.st === undefined) { queueMicrotask(() => loadEarn()); return earnShell(nets, true); }
  if (P.mode === "stake") return earnStakeView(P);
  if (P.mode === "unstake") return earnUnstakeView(P);
  return earnShell(nets);
}
function earnShell(nets, loading) {
  const P = S.panel, N = NETS[S.net], st = P.st, e = ENG?.staking, unit = N.unit, lido = N.fam === "evm";
  const px = S.prices[N.cg]?.usd, fiat = (u) => (px != null ? money((u / BASE) * px) : "");
  const free = P.v?.main?.available || 0, wal = S.bal?.native || 0, staked = st?.staked || 0, items = st?.items || [];
  const apy = (e?.apy || (lido ? "3%" : STAKE_APY_TEXT)).replace(/^about /, ""), rate = N.fam === "sol" ? STAKE_APY : 0.03, yr = (staked / BASE) * rate;
  const earning = items.filter((x) => x.status === "active" || x.status === "activating"), out = items.filter((x) => x.status === "cooling" || x.status === "ready");
  const status = !items.length ? null : earning.some((x) => x.status === "active") ? ["on", "Earning"] : earning.length ? ["wait", "Starting"] : ["wait", "Unstaking"];
  const nets2 = nets.length > 1 ? `<div class="seg ern-nets">${nets.map((k) => `<button data-act="earn-net" data-n="${k}" aria-pressed="${k === S.net}">${coin(k, "sm")}${NETS[k].name}</button>`).join("")}</div>`
    : `<span class="ern-chip">${coin(S.net, "sm")}${N.name} · ${N.net}</span>`;
  const canStake = (free || wal) && (!st || st.room);
  const unstakeable = earning.find((x) => x.wst || N.fam !== "evm");
  const row = (x) => {
    const [t] = ST_TXT[x.status] || ST_TXT.active, eta = x.eta > 0 ? (x.eta < 60 ? "<1m" : dur(x.eta)) : "";
    const who = x.who && !/\s/.test(x.who) && x.who.length > 20 ? short(x.who) : x.who || "";
    const right = x.status === "ready" ? `<span class="er-pill">Ready</span>` : x.status === "cooling" ? `<span class="er-when">${eta ? `back in ${eta}` : lido ? "in Lido's queue" : "this epoch"}</span>`
      : (x.wst || N.fam !== "evm") && earning.length > 1 ? `<button class="er-link" data-act="earn-unstake" data-id="${esc(String(x.id))}">Unstake</button>` : "";
    return `<article class="er2 s-${x.status}"><div class="er2-top"><b>${mask(amt(x.amount, "native"))} ${unit}</b>${right}</div>
      <small class="er2-sub"><i class="er2-dot"></i>${t}${who ? ` · ${esc(who)}` : ""}${x.rewards ? ` · <em>+${amt(x.rewards, "native")}</em>` : ""}</small>
      ${x.status === "ready" ? `<div class="er2-btns"><button class="btn" data-act="earn-reclaim" data-to="safe" data-id="${esc(String(x.id))}">Keep in Safe</button><button class="btn primary" data-act="earn-reclaim" data-to="wallet" data-id="${esc(String(x.id))}">To Wallet</button></div>` : ""}</article>`;
  };
  const line = staked ? `${st?.rewards ? `<em>+${amt(st.rewards, "native")} ${unit} earned</em> · ` : status && status[1] !== "Earning" ? `${status[1]} · ` : ""}~${apy} a year` : `${mask(amt(free + wal, "native"))} ${unit} available`;
  return `${phead("Earn")}
  <div class="ern ern3${loading ? " loading" : ""}">
    ${nets.length > 1 ? nets2 : ""}
    <section class="e3${out.length || earning.length > 1 ? " tight" : ""}">
      ${coin(S.net, "e3-coin")}
      <span class="e3-lbl">${staked || loading ? `<span>Staked</span>${status ? ` · <i class="${status[0]}">${status[1]}</i>` : ""}` : `Earn on ${unit}`}</span>
      ${staked || loading ? `<b class="e3-amt${loading ? " sk" : ""}">${loading ? "&nbsp;" : `${mask(amt(staked, "native"))} <small>${unit}</small>`}</b><span class="e3-fiat">${staked ? mask(fiat(staked)) : "&nbsp;"}</span>`
        : `<b class="e3-amt">~${apy}<small> a year</small></b><span class="e3-fiat">without it leaving your Safe</span>`}
      <p class="e3-line">${loading ? "&nbsp;" : line}</p>
    </section>
    <div class="e3-acts${staked ? "" : " one"}"><button class="btn primary xl" data-act="earn-stake"${canStake ? "" : " disabled"}>${staked ? "Stake more" : `Stake ${unit}`}</button>
      ${staked ? `<button class="btn xl" data-act="earn-unstake" data-id="${unstakeable ? esc(String(unstakeable.id)) : ""}"${unstakeable ? "" : " disabled"}>Unstake</button>` : ""}</div>
    ${out.length || earning.length > 1 ? `<div class="er-list">${[...out, ...(earning.length > 1 ? earning : [])].map(row).join("")}</div>` : ""}
    ${!canStake && !staked && !loading ? `<p class="e3-note">${N.faucet ? `Need ${unit}? <button class="link" data-act="faucet">Get free test ${unit}</button>` : `Receive some ${unit} first.`}</p>` : ""}
    ${P.err ? `<p class="note bad-n">${I.shield}<span>${esc(P.err)}</span></p>` : ""}
    <p class="e3-fine">${(STAKE_KIND[N.fam] || STAKE_KIND.sol)[0]} · stays in your Safe · unstaking ${(STAKE_KIND[N.fam] || STAKE_KIND.sol)[1]} · ${stakeFeeLine(st)}</p>
  </div>`;
}
/** How much can be staked from each place: the Wallet (keeping the network fee back) or what's free in the Safe. */
const stakeMax = (P) => (P.src === "wallet" ? sendMaxProtect() : P.v?.main?.available || 0);
function earnStakeView(P) {
  const N = NETS[S.net], u = N.unit, max = stakeMax(P), units = parseAmt(P.amount, "native"), valid = units > 0 && units <= max;
  const usd = usdOf(units, "native"), pad = !!globalThis.ECRIN_WEB, rate = N.fam === "sol" ? STAKE_APY : 0.03, yr = (units / BASE) * rate;
  const wal = sendMaxProtect(), safe = P.v?.main?.available || 0;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];
  const src = (k, name, bal) => `<button data-act="earn-src" data-v="${k}" aria-pressed="${P.src === k}"${bal ? "" : " disabled"}>${name} <em>${mask(amt(bal, "native"))}</em></button>`;
  const len = (amtShown(P, "native") || "0").length, big = len > 8 ? " xs" : len > 6 ? " sm" : "";
  return `${phead(`Stake ${u}`)}
  <div class="es2">
    <div class="seg es-seg">${src("wallet", "Wallet", wal)}${src("safe", "Safe", safe)}</div>
    <div class="mv-amt es-amt${big}${units > max ? " over" : ""}">${pad ? `<b>${esc(numShow(amtShown(P, "native") || "0"))}</b>` : `<input data-amount inputmode="decimal" placeholder="0" value="${esc(numShow(amtShown(P, "native")))}" autocomplete="off" autofocus style="width:${Math.max(1, len) + 0.6}ch"/>`}<span class="u">${amtUnit(P, "native")}</span></div>
    <div class="mv-sub">${units > max ? `<span class="bad">More than your ${P.src === "wallet" ? "Wallet" : "Safe"} has</span>` : units && (usd != null || inFiat(P, "native")) ? amtOther(P, "native", units) : `${mask(amt(max, "native"))} ${u} available`}</div>${fiatSw(P, "native")}
    <div class="mv-pcts">${[25, 50, 100].map((v) => `<button data-act="pct" data-v="${v}" class="${P.pct === v ? "on" : ""}">${v === 100 ? "Max" : pctTxt(v, 0)}</button>`).join("")}</div>
    <p class="es-line"><span>${valid ? `≈ <b>${yr.toLocaleString(numLoc(), { maximumFractionDigits: 4 })} ${u}</b> a year` : `~${(ENG?.staking?.apy || STAKE_APY_TEXT).replace(/^about /, "")} a year`}</span></p>
    ${P.st?.feePct ? `<p class="es-fee">Ecrin keeps ${P.st.feePct}% of the rewards, never what you stake.</p>` : ""}
    ${pad ? `<div class="kp">${keys.map((k) => `<button data-act="key" data-k="${k}" aria-label="${k === "del" ? "Delete" : k}">${k === "del" ? `<svg viewBox="0 0 24 24"><path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z"/><path d="M12.5 10l4 4M16.5 10l-4 4"/></svg>` : numShow(k)}</button>`).join("")}</div>` : ""}
    <div class="es-foot"><button class="btn primary xl" data-act="do-stake"${valid ? "" : " disabled"}>${valid ? `Stake ${amt(units, "native")} ${u}` : `Stake ${u}`}</button></div>
  </div>`;
}
function earnUnstakeView(P) {
  const N = NETS[S.net], x = (P.st?.items || []).find((y) => String(y.id) === String(P.id)); if (!x) { P.mode = "home"; return earnShell(stakeNets()); }
  const usd = usdOf(x.amount, "native"), lido = N.fam === "evm", sui = N.fam === "sui", days = (STAKE_KIND[N.fam] || STAKE_KIND.sol)[1];
  return `${phead("Unstake")}
  <div class="ern3 eu">
    <section class="e3">
      ${coin(S.net, "e3-coin")}
      <span class="e3-lbl">Unstake</span>
      <b class="e3-amt">${amt(x.amount, "native")} <small>${N.unit}</small></b><span class="e3-fiat">${usd != null ? money(usd) : "&nbsp;"}</span>
    </section>
    <div class="eu-rows">
      <div><span>Back in your Safe</span><b>${sui ? "right away" : `in ${days}`}</b></div>
      <div><span>Stops earning</span><b>${lido ? "when Lido pays out" : sui ? "now" : "at the end of the epoch"}</b></div>
      ${P.st?.feePct ? `<div><span>Ecrin's share</span><b>${P.st.feePct}% of the rewards</b></div>` : ""}
      <div><span>From</span><b>${lido || /\s/.test(x.who || "") ? esc(x.who || "Lido") : `<span class="mono">${esc(short(x.who))}</span>`}</b></div>
    </div>
    <p class="e3-fine">It comes back into your Safe only. To take it out after, withdraw as usual.</p>
    <div class="e3-acts one"><button class="btn primary xl" data-act="do-unstake">Unstake ${amt(x.amount, "native")} ${N.unit}</button></div>
  </div>`;
}
function earnMotion(P) {
  const N = NETS[S.net], k = P.kind || "stake", n = P.sent || 0, usd = usdOf(n, "native"), lido = N.fam === "evm";
  const days = (STAKE_KIND[N.fam] || STAKE_KIND.sol)[1], sui = N.fam === "sui";
  const o = {
    stake: { title: ["Staking", "Staked"], line: "Safe → Staked", note: lido ? "Earning now through Lido. It stays in your Safe." : sui ? "Earning starts next epoch, within a day. It stays in your Safe." : "Earning starts next epoch, in a day or two. It stays in your Safe." },
    unstake: sui ? { title: ["Unstaking", "Back in your Safe"], line: "Staked → Safe", note: "Back in your Safe now, rewards included." } : { title: ["Unstaking", "Unstaking started"], line: "Staked → Safe", note: `Back in your Safe in ${days}. Then choose To Wallet or Keep in Safe in Earn.` },
    reclaim: { title: ["Bringing it back", "Back in your Safe"], line: "Staked → Safe", note: "Back in your Safe, rewards included." },
    reclaimW: { title: ["Starting your withdrawal", "Withdrawal started"], line: "Staked → Safe → Wallet", note: `It can be released to your Wallet in ${P.v?.main?.withdrawDelay ? delay(P.v.main.withdrawDelay) : "your Safe's delay"}. Until you release it, it stays in your Safe and you can cancel it.` },
  }[k];
  return motionView(P, { kind: k === "stake" ? "stake" : k === "reclaimW" ? "withdraw" : "keep", N, title: o.title, amount: `${amt(n, "native")} ${N.unit}`, usd: usd != null ? money(usd) : "", line: o.line, note: o.note, rows: [] });
}

/* ------------------------------------------------------------------ updates and backup check */

// The latest version lives at ecrinprotocol.app/wallet-version.json. Older than "minimum" means a security fix:
// signing stops until the wallet is updated.
const vnum = (v) => String(v || "0").split(/[^\d.]/)[0].split(".").map(Number);
const older = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
async function checkUpdate() {
  if (globalThis.ECRIN_DEMO) return;
  try {
    const j = await (await fetch("https://ecrinprotocol.app/wallet-version.json", { cache: "no-store" })).json();
    const mine = chrome.runtime.getManifest().version, must = older(mine, j.minimum);
    // The phone app: a newer version is one reload away (`latest`). The extension: only a version Chrome's Web Store has
    // approved and published (`chrome`), never one still in review; a required security update always shows.
    const target = globalThis.ECRIN_WEB ? j.latest : j.chrome;
    const newer = must || (!!target && older(mine, target));
    const { updHide } = await local.get("updHide");
    S.upd = newer && (must || updHide !== target) ? { latest: target || j.latest, must, notes: j.notes || "" } : null;
    if (S.screen === "home") render();
  } catch (_) {}
}
function updateBanner() {
  const u = S.upd; if (!u) return "";
  return `<div class="upd-w"><button class="upd ${u.must ? "must" : ""}" data-act="upd-go">${I.warn}<span><b>${u.must ? "Security update required" : "Update available"}</b><small>${u.must ? "Sending and signing are paused until you update." : `Version ${esc(u.latest)} is ready.`} ${globalThis.ECRIN_WEB ? "Tap to reload." : "Tap to get it from the Chrome Web Store."}</small></span></button>${u.must ? "" : `<button class="upd-x" data-act="upd-hide" aria-label="Hide until the next version">${I.x}</button>`}</div>`;
}

const BK_DAYS = 3;
/** Logos of the tokens you hold (Wallet and Safe) on main networks, kept on this device as small pictures: from then on
 *  they are there the moment the wallet opens, even offline. Looked up by contract, never by name. */
const PIC_DAYS = 30, PIC_MAX = 60;
async function tokLogos() {
  if (S.tokLogoBusy || !isMain() || globalThis.ECRIN_DEMO) return; S.tokLogoBusy = true;
  try {
    if (!S.tokPics) S.tokPics = (await local.get("tokPics")).tokPics || {};
    const ix = S.coinIx ? null : coinIndex().then(() => { S.tokLogoIx = null; }).catch(() => {}), now = Date.now(), held = [...heldToks()].filter(([k]) => !OWN_LOGO[k]), need = held.filter(([k]) => !(S.tokPics[k] && now - S.tokPics[k].at < (S.tokPics[k].d ? PIC_DAYS : 2) * 864e5)).slice(0, 24); let got = false;
    await Promise.all(need.map(async ([key, { k, ad }]) => {
      const d = await smallPic(`${LOGO_API}?net=${k}&addr=${encodeURIComponent(ad)}`).catch(() => null); if (d != null) { S.tokPics[key] = { d, at: now }; got = true; } })); // ("": no logo anywhere, its letter shows)
    if (got) {
      const mine = new Set(held.map(([k]) => k)), l = Object.entries(S.tokPics).sort((a, b) => mine.has(b[0]) - mine.has(a[0]) || b[1].at - a[1].at).slice(0, PIC_MAX);
      S.tokPics = Object.fromEntries(l); await local.set({ tokPics: S.tokPics });
    }
    await ix; if (S.screen === "home" && !S.scrubbing && !S.panel) bgDraw("root", () => S.screen === "home" && !S.scrubbing && !S.panel && render());
  } catch (e) { console.warn("logos", e); } finally { S.tokLogoBusy = false; }
}
/** Every token held in the Wallet or a Safe on main networks: "net:address" → where it is. */
function heldToks() {
  const m = new Map(), add = (k, ad) => { if (ad && NETS[k]?.real && BR_TOKNETS.includes(k)) m.set(logoKeyOf(k, ad), { k, ad: String(ad) }); };
  for (const r of S.all || []) for (const [ad, t] of Object.entries((r.v || r.sv || r.last?.v || r.last?.sv)?.toks || {})) add(r.k, t.addr || ad);
  for (const [ad, t] of Object.entries(S.vault?.toks || {})) add(S.net, t.addr || ad);
  for (const t of S.extra || []) if (!t.nft && !tokHidden(t)) add(t.k, t.mint);
  return m;
}
/** A picture drawn small (96 px) as text that fits this device's storage. */
async function smallPic(url) {
  const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(10_000) }); if (r.status === 404) return ""; if (!r.ok) return null;
  const pic = await r.blob(), im = new Image(); // (read as text: iPhone's engine can refuse a blob address here)
  const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(pic); });
  await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = data; }); const W = 96, c = document.createElement("canvas"); c.width = c.height = W;
  const w = im.naturalWidth || W, h = im.naturalHeight || W, f = W / Math.min(w, h), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, (W - w * f) / 2, (W - h * f) / 2, w * f, h * f);
  const d = c.toDataURL("image/webp", 0.9); return d.length < 40_000 ? d : null;
}
// ---- any token in the Safe: which tokens each network's Safe is read for
/** Tells the engines which tokens to read in each network's Safe: tokens put in from this device (remembered), tokens
 *  found in the contract's history (a new device), and the tokens the Wallet holds. Returns a key that changes with them. */
function syncSafeToks() {
  let key = "";
  for (const k of Object.keys(NETS)) {
    if (NETS[k].fam !== "evm") continue;
    // (tokens added by address count even with none left in the Wallet: on a new device, adding one brings back its Safe side)
    const list = [...(S.safeToks?.[k] || []), ...(S.extra || []).filter((t) => t.k === k && !t.nft).map((t) => String(t.mint).toLowerCase()), ...(S.tokList?.[k] || []).map((t) => String(t.mint).toLowerCase())];
    setSafeTokens(k, list); key += `${k}:${[...new Set(list)].sort().join(",")};`;
  }
  return key;
}
async function rememberSafeTok(k, ad) {
  const st = { ...(S.safeToks || {}) }, l = new Set(st[k] || []); l.add(String(ad).toLowerCase()); st[k] = [...l];
  S.safeToks = st; await local.set({ safeToks: st }); syncSafeToks();
}
/** A new device or a re-import: finds the tokens already in each open Safe from the contract's TokenDeposited events,
 *  a slice of its history per visit (where it stopped is kept per wallet and network), then reads them. */
async function scanSafeToks(rows, dev) {
  if (S.scanning || !ACCT) return; S.scanning = true;
  try {
    let found = false;
    for (const r of rows || []) {
      const N = NETS[r.k]; if (N?.fam !== "evm" || !N.tokens || !r.ok || !r.v?.main) continue;
      const e = r.k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: r.k, dev: dev || {} }), id = `${String(e.address).toLowerCase()}:${r.k}${NETS[r.k].E?.prev?.length && e.safeAt?.address ? ":" + e.safeAt.address.toLowerCase() : ""}`; // (once a network has two contracts, each has its own search)
      const c = S.safeScan?.[id]; if (c?.done && Date.now() - c.at < 6 * 3600_000) continue; // finished: look again for new ones every few hours
      const res = await e.scanSafeToks?.(c?.next).catch(() => null); if (!res) continue;
      for (const a of res.found) if (!(S.safeToks?.[r.k] || []).includes(a.toLowerCase())) { await rememberSafeTok(r.k, a); found = true; }
      S.safeScan = { ...(S.safeScan || {}), [id]: { next: res.next, done: res.done, at: Date.now() } }; await local.set({ safeScan: S.safeScan });
    }
    if (found) { refresh(); loadAll(); }
  } catch (_) {} finally { S.scanning = false; }
}
async function loadBackup() { const o = await local.get(["backup", "wbk"]); S.backup = o.backup || null; S.wbk = o.wbk || {}; }
// Wallets made inside Ecrin (their own 12 words) get their own backup check, a day after they are created.
const WBK_DAYS = 1;
const wbkDue = () => { const a = curAcct(), b = a?.kind === "phrase" ? S.wbk?.[a.id] : null; return b && !b.done && Date.now() - b.at >= WBK_DAYS * 86400_000 ? a : null; };
/** Real money in this wallet (a Mainnet balance, Wallet or Safe): test coins don't count. */
const realFunded = () => { const w = worth(); return !!w.ready && (w.items || []).some((i) => i.real && (i.chq || 0) + (i.sav || 0) > 0); };
/** Once per opening, when real coins are in a wallet whose words aren't saved and checked: ask now, in a sheet. */
async function bkNudge() {
  const b = S.backup;
  if (S.bkAsked || !b || b.done || S.panel || S.screen !== "home" || !realFunded()) return;
  S.bkAsked = true;
  const first = !b.asked; S.backup = { ...b, asked: true }; await local.set({ backup: S.backup });
  const c = b.skipped
    ? await choose({ icon: I.shield, title: first ? "Your first coins are here" : "Save your recovery phrase", text: careP(first ? "Coins just arrived in your wallet. Now is the time to save your 12 words: without them, a lost phone means lost coins. It takes about a minute." : "There are coins in this wallet, and your 12 words aren't saved yet. Without them, a lost phone means lost coins. It takes about a minute."), safe: "Save my words", go: "Not now", fine: "Ecrin asks again each time you open it, until your words are checked." })
    : await choose({ icon: I.shield, title: "Check your recovery phrase", text: careP("There are coins in this wallet now. Take 20 seconds to check your 12 words are written down correctly."), safe: "Check my words", go: "Not now", fine: "Ecrin asks again each time you open it, until your words are checked." });
  if (c === "safe" && S.screen === "home") openPanel("backup");
}
function backupCard() {
  const wa = wbkDue();
  if (wa) return `<div class="bk"><span class="bk-ic">${I.shield}</span><span class="bk-t"><b>Check ${esc(acNm(wa.name))}'s backup</b><small>This wallet has its own 12 words. Make sure they are written down correctly. It takes 20 seconds.</small></span>
    <span class="bk-a"><button class="btn sm primary" data-act="panel" data-p="backup">Check</button><button class="btn sm" data-act="bk-later">Later</button></span></div>`;
  // Due after a few days, or as soon as there's money in the wallet (that's when losing the 12 words starts to cost),
  // unless "Later" was tapped in the last day.
  const b = S.backup; if (!b || b.done) return "";
  // Words never shown (Later at setup): the card is there whenever real coins are, until the words are saved.
  if (b.skipped) return realFunded() && !S.bkHide ? `<div class="bk"><span class="bk-ic">${I.shield}</span><span class="bk-t"><b>Save your recovery phrase</b><small>There are coins in this wallet now. Write your 12 words down and check them. It takes about a minute.</small></span>
    <span class="bk-a"><button class="btn sm primary" data-act="panel" data-p="backup">Save</button><button class="btn sm" data-act="bk-later">Later</button></span></div>` : "";
  const w = worth(), funded = !!w.ready && (!!w.total || !!(w.items || []).length);
  if (Date.now() - b.at < BK_DAYS * 86400_000 && !(funded && Date.now() - (b.later || 0) > 86400_000)) return "";
  return `<div class="bk"><span class="bk-ic">${I.shield}</span><span class="bk-t"><b>Check your backup</b><small>Make sure your 12 words are written down correctly. It takes 20 seconds.</small></span>
    <span class="bk-a"><button class="btn sm primary" data-act="panel" data-p="backup">Check</button><button class="btn sm" data-act="bk-later">Later</button></span></div>`;
}
/** A backup whose words were never shown (Later at setup): unlock, show the 12 words, then the same word check as setup. */
function backupNewView() {
  const P = S.panel;
  if (P.step === "done") return bkDoneView();
  if (!P.words) return `${phead("Recovery phrase")}${authView("reveal", "gem", "View your 12 words", "Ecrin")}`;
  const words = P.words.split(" ");
  if (!P.quiz) return `${phead("Recovery phrase")}<div class="bks bk-list">
    <div class="bk-in"><h2>Write these 12 words down</h2><p>On paper, from 1 to 12. Down the left, then down the right.</p></div>${wordList(words, "bk")}
    <div class="bk-warn">${I.warn}<span>Keep your words private. Ecrin will never ask for them.</span></div></div>
    <div class="pfoot"><label class="tick bk-tick"><input type="checkbox" data-bkwrote ${P.wrote ? "checked" : ""}/><span>I wrote it down</span></label><button class="btn primary xl" data-act="bk-to-check" ${P.wrote ? "" : "disabled"}>Check my paper copy</button></div>`;
  const n = P.qn || 0, q = P.quiz[n];
  return `${phead("Check backup")}<div class="bks"><div class="bk-in">${bkMark(n + (q.ok ? 1 : 0), bkFresh(P))}<small>Check ${n + 1} of 3</small><h2>Word ${q.i + 1}</h2><p>Which word is in this position on your paper?</p></div>
    <div class="bk-opts" role="radiogroup" data-notr>${q.opts.map((w) => { const st = q.ok && w === words[q.i] ? "ok" : P.bad === w ? "no" : ""; return `<button class="${st}" role="radio" aria-checked="${!!st}" data-act="bk-pick" data-w="${esc(w)}" ${q.ok ? "disabled" : ""}><span>${esc(w)}</span><i>${st === "ok" ? I.check : st === "no" ? I.x : ""}</i></button>`; }).join("")}</div>
    <p class="bk-res ${q.ok ? "ok" : "no"}" role="status">${q.ok ? "Correct." : P.bad ? "Check your paper and try again." : ""}</p></div>
    <div class="pfoot"><button class="btn primary xl" data-act="bk-next" ${q.ok ? "" : "disabled"}>${n === 2 ? "Finish" : "Continue"}</button></div>`;
}
/** True once, on the redraw right after a right word: its third of the mark draws itself then, never again. */
function bkFresh(P) { const f = !!P.fresh3; if (f) queueMicrotask(() => { P.fresh3 = false; }); return f; }
const bkDoneView = () => `${phead("Check backup")}<div class="bks"><div class="bk-in">${bkMark(3)}<h2>Backup confirmed</h2><p>Your paper copy matches. Keep it somewhere private, away from this device.</p></div>
  ${bkRows([["Backup", "Checked", 1], ["Method", "Paper copy"]])}</div><div class="pfoot"><button class="btn primary xl" data-act="bk-close">Done</button></div>`;
/** Three numbers to check, each with six choices (the right word and five others). */
function wordQuiz(words) {
  const idx = []; while (idx.length < 3) { const i = Math.floor(Math.random() * 12); if (!idx.includes(i)) idx.push(i); }
  return idx.sort((a, b) => a - b).map((i) => { const o = new Set([words[i]]); while (o.size < 6) o.add(WORDS[Math.floor(Math.random() * WORDS.length)]); return { i, ok: false, opts: [...o].sort(() => Math.random() - 0.5) }; });
}
function backupView() {
  const P = S.panel;
  if (P.step === "done") return bkDoneView();
  // Whose words: from an account's own page, that account's; from the reminder on Home, the one it names.
  if (P.who === undefined) { const own = ownPhrase(); P.who = (S.pstack?.some((x) => x.p === "phrase") ? own : wbkDue() || own) || null; }
  const wa = P.who;
  if (!wa && S.backup?.skipped && !S.backup.done) return backupNewView();
  if (!P.ask) { const a = new Set(); while (a.size < 3) a.add(Math.floor(Math.random() * 12)); P.ask = [...a].sort((x, y) => x - y); P.qn = 0; }
  const n = P.qn;
  return `${phead("Check backup")}<form class="bks bk-type" data-form="bkword"><div class="bk-in">${bkMark(n + (P.ok ? 1 : 0), bkFresh(P))}<small>Check ${n + 1} of 3${wa ? ` · <span data-notr>${esc(acNm(wa.name))}</span>` : ""}</small><h2>Word ${P.ask[n] + 1}</h2><p>Type this word from your paper copy.</p></div>
    <label class="bk-pw${P.ok ? " ok" : P.bad ? " no" : ""}"><input name="word" type="text" value="${esc(P.typed || "")}" placeholder="Word ${P.ask[n] + 1}" aria-label="Word ${P.ask[n] + 1}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" autofocus required ${P.ok ? "readonly" : ""}/>${P.ok ? I.check : ""}</label>
    <p class="bk-res ${P.ok ? "ok" : "no"}" role="status">${P.ok ? "Correct." : P.bad ? "Check your paper and try again." : ""}</p>
    <div class="pfoot"><button class="btn primary xl">${!P.ok ? "Check word" : n === 2 ? "Finish" : "Continue"}</button></div></form>`;
}

/* ------------------------------------------------------------------ address book, incoming coins, phone touches */

const bookList = () => Object.entries(S.book?.[NETS[S.net].fam] || {}).sort((a, b) => a[1].localeCompare(b[1]));
const bookName = (a) => (a && S.book?.[NETS[S.net].fam]?.[a]) || null;

// Money arriving while the wallet is open: a toast, and a phone notification if the app is in the background.
function noticeIncoming() {} // replaced by checkIncoming(): every coin, every network, remembered between visits

// Money arriving: every coin on every network, compared with what this device last saw (kept between visits), so an
// arrival while the app was closed still plays the moment you open it. Our own moves (release, swap) are skipped.
// Rules that keep it honest: one check at a time; a network that failed to load is unknown, not zero; a rise only
// counts if it beats the highest value seen in the last 3 minutes (so a stale read flipping back and forth never
// plays); and the same arrival is never announced twice.
let incomingRun = Promise.resolve();
function checkIncoming() { incomingRun = incomingRun.then(checkIncomingNow, checkIncomingNow); return incomingRun; }
async function checkIncomingNow() {
  const w = worth(); if (!w.ready || !ACCT) return;
  if (S.seen === undefined) S.seen = (await local.get("seenBal")).seenBal || {};
  S.seenHi ||= {}; S.announced ||= {};
  const who = curAcct()?.id ?? "0", first = !Object.keys(S.seen).some((k) => k.startsWith(who + ":")), mine = Date.now() - (S.lastTx || 0) < 90_000, t = Date.now();
  const okNets = new Set([...(S.all || []).filter((r) => r.ok).map((r) => r.k), ...(S.bal ? [S.net] : [])]);
  const got = [], now = {};
  for (const i of w.items) now[`${who}:${i.k}:${i.a}`] = { v: i.chq, i };
  // a coin that disappeared only counts as zero when its network actually answered
  for (const k of Object.keys(S.seen)) if (k.startsWith(who + ":") && !(k in now) && okNets.has(k.split(":")[1])) now[k] = { v: 0 };
  for (const [k, { v, i }] of Object.entries(now)) {
    const was = S.seen[k], hist = (S.seenHi[k] || []).filter((h) => t - h.t < 180_000), hi = Math.max(was ?? 0, ...hist.map((h) => h.v));
    const key = `${k}:${v.toFixed(9)}`;
    if (!first && !mine && i && was != null && v > hi + 1e-9 && !S.announced[key]) { got.push({ i, d: v - Math.max(was, ...hist.map((h) => h.v).filter((x) => x <= v)) }); S.announced[key] = t; }
    hist.push({ v, t }); S.seenHi[k] = hist.slice(-12); S.seen[k] = v;
  }
  for (const [key, at] of Object.entries(S.announced)) if (t - at > 600_000) delete S.announced[key];
  local.set({ seenBal: S.seen });
  if (!got.length || S.recvNotify === false) return;
  got.sort((x, y) => (y.i.usd || 0) - (x.i.usd || 0));
  const g = got[0], n = (x) => x.toLocaleString(numLoc(), { maximumFractionDigits: g.i.dec });
  const label = `+${n(g.d)} ${g.i.unit}${got.length > 1 ? ` · +${got.length - 1} more` : ""}`;
  for (const x of got) if (["evm", "sui"].includes(NETS[x.i.k]?.fam)) logActivity({ t: "recv", a: x.i.a, n: Math.round(x.d * (x.i.a === "usdc" ? USDC_BASE : BASE)), k: x.i.k }).then(loadActivity);
  recvSeen(got).catch(() => {});
  notifyHere(`Received ${n(g.d)} ${g.i.unit} on ${g.i.net}`, `Received ${g.i.unit} on ${g.i.net}`);
  for (const x of got.slice(0, 3)) NT.show({ bg: true, x: true, kind: "ok", dur: 6000, tap: ntActivity, title: `${x.d.toLocaleString(numLoc(), { maximumFractionDigits: x.i.dec })} ${x.i.unit} received`, hid: "Received" });
  // one count-up at a time: a newer arrival replaces one that hasn't played yet, and nothing replays on re-render
  // what arrived, in dollars: the net worth counts up by that much, and that coin's part of the diamond glows
  const add = got.reduce((t, x) => { const amt = x.i.chq + (x.i.sav || 0), px = x.i.usd != null && amt > 0 ? x.i.usd / amt : 0; return t + x.d * px; }, 0);
  S.recvMeta = { u: g.i.unit, from: Math.max(0, w.total - add), to: w.total };
  S.recvQ = label; playRecv();
}
// Played only where you can see it: on home, app in front. Otherwise it waits until you are.
function playRecv() {
  if (!S.recvQ || document.hidden || S.screen !== "home" ) return;
  const l = S.recvQ, m = S.recvMeta; S.recvQ = null; S.recvMeta = null; void l; haptic("success");
  if (m && !pressReduced.matches) { if (m.to > m.from && !S.hide) worthCountUp(m.from, m.to); setTimeout(() => glowSeg(m.u), 450); }
}
/** The coin that just arrived lights up its part of the diamond once. */
function glowSeg(u) {
  for (const e of document.querySelectorAll(`.nw-line i[data-u="${CSS.escape(u)}"]`)) e.animate([{ transform: "none" }, { transform: "scaleY(3)", offset: 0.3 }, { transform: "none" }], { duration: 1800, easing: "cubic-bezier(.2, .8, .2, 1)" });
}
/** Kept as a no-op for its callers: Astra's motion has no count-up. */
function worthCountUp() { /* Astra: no count-up; changed digits fade in through rollDigits */ }
document.addEventListener("visibilitychange", playRecv);

// Phone app: pull down to refresh (the Ecrin mark follows your finger, then spins until everything is fresh),
// and a light tap of the vibration motor on important buttons (Android).
if (globalThis.ECRIN_WEB) {
  let y0 = null, d = 0, busy = false;
  const ptr = document.createElement("div"); ptr.className = "ptr"; ptr.innerHTML = `<svg class="ptr-d" viewBox="0 0 40 40" aria-hidden="true"><polygon class="ptr-t" points="20,3 35,20 20,37 5,20" pathLength="100"/><polygon class="ptr-f" points="20,3 35,20 20,37 5,20" pathLength="100"/><polygon class="ptr-r" points="20,3 35,20 20,37 5,20" pathLength="100"/><polygon class="ptr-g" points="20,13 26,20 20,27 14,20"/></svg>`; (document.querySelector(".device") || document.body).append(ptr);
  const set = (v) => { ptr.style.setProperty("--p", v); ptr.classList.toggle("ready", v >= 1); };
  // opening another screen puts the mark away for good (it only belongs to the home screen)
  new MutationObserver(() => { if (document.body.classList.contains("stacked") || S.screen !== "home") { y0 = null; d = 0; ptr.classList.remove("pull", "going", "ready"); set(0); } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("touchstart", (e) => { const r = $("#root"); y0 = !busy && S.screen === "home" && !S.panel && r.scrollTop <= 0 && !e.target.closest("[data-chart]") ? e.touches[0].clientY : null; d = 0; }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (y0 == null) return; d = Math.max(0, e.touches[0].clientY - y0);
    const p = Math.min(1.25, d / 110); ptr.classList.add("pull"); set(p);
    if (p >= 1 && !ptr._tick) { ptr._tick = true; haptic("medium"); } if (p < 1) ptr._tick = false;
  }, { passive: true });
  document.addEventListener("touchend", async () => {
    if (y0 == null) return; y0 = null;
    if (d >= 110) {
      busy = true; ptr.classList.add("going"); set(1);
      // a network that never answers can't keep the spinner up: 10 s at most, the refresh carries on underneath
      S.histAt = 0; await Promise.race([Promise.allSettled([refresh(), loadAll(), loadPrices(), loadActivity(), local.get("dev").then(({ dev }) => findTokens(dev, true))]), new Promise((r) => setTimeout(r, 10_000))]);
      await new Promise((r) => setTimeout(r, 350)); busy = false; ptr.classList.remove("going");
    }
    ptr.classList.remove("pull"); set(0); ptr._tick = false;
  }, { passive: true });
  // The Safe screen has its own pull: the diamond follows the finger a little, and its light runs faster while the
  // Safe refreshes (the same light, sped up, never a separate spinner).
  { let sy = null, sd = 0, sbusy = false;
    const pane = () => [...document.querySelectorAll("#panel .pane")].at(-1);
    const spin = (on) => { let el = document.querySelector("#sb-spin"); if (on && !el) { el = document.createElement("i"); el.id = "sb-spin"; el.setAttribute("aria-hidden", "true"); document.querySelector("#panel")?.append(el); } el?.classList.toggle("on", !!on); };
    document.addEventListener("touchstart", (e) => { const pn = pane(); sy = !sbusy && S.panel?.p === "vault" && pn && pn.scrollTop <= 0 && e.target.closest("#panel") ? e.touches[0].clientY : null; sd = 0; }, { passive: true });
    document.addEventListener("touchmove", (e) => { if (sy == null) return; sd = Math.max(0, e.touches[0].clientY - sy); if (sd >= 90) spin(true); }, { passive: true });
    document.addEventListener("touchend", async () => { if (sy == null) return; sy = null;
      if (sd >= 90) { sbusy = true; spin(true); haptic("light");
        await Promise.race([Promise.allSettled([refresh(), loadAll(), loadPrices()]), new Promise((r) => setTimeout(r, 10_000))]);
        sbusy = false; }
      spin(false); sd = 0; }, { passive: true });
    document.addEventListener("touchcancel", () => { if (sy == null) return; sy = null; if (!sbusy) spin(false); }, { passive: true });
  }
  // iOS can cancel a touch (Control Centre, a system swipe): put the mark away instead of leaving it half-pulled
  document.addEventListener("touchcancel", () => { y0 = null; d = 0; if (!busy) { ptr.classList.remove("pull"); set(0); ptr._tick = false; } }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden && !busy) { y0 = null; ptr.classList.remove("pull", "going"); set(0); } });
}

/* ------------------------------------------------------------------ bridges (LI.FI)
   Move USDC or ETH from one network to another without leaving Ecrin. LI.FI finds the route and builds the
   transaction; Ecrin's server adds Ecrin's fee; the wallet checks the transaction before signing (chains.js
   bridgeSend), sends it, and a small Ecrin pill follows it until it arrives on the other network. */
const BRIDGE = { on: false, fee: 0.00875, api: "https://ecrinprotocol.app/api/bridge", checked: 0 };
// What can bridge: every coin Ecrin holds on a mainnet network, to any coin on any of them (LI.FI swaps on the way when
// the coins differ). An asset is "network:coin" (coin: native | usdc | usdt).
const BR_COINS = { solm: ["native", "usdc"], ethm: ["native", "usdc"], basem: ["native", "usdc"], arbm: ["native", "usdc"], opm: ["native", "usdc"], polm: ["native", "usdc"],
  avaxm: ["native", "usdc"], hypem: ["native", "usdc"], bnbm: ["native"], tronm: ["native", "usdt"], suim: ["native", "usdc"], btcm: ["native"] };
const ZERO_EVM = "0x0000000000000000000000000000000000000000";
async function bridgeStatus() {
  if (globalThis.ECRIN_DEMO) { BRIDGE.on = true; return; }
  if (Date.now() - BRIDGE.checked < 60_000) return; BRIDGE.checked = Date.now();
  try { const d = await (await fetch(BRIDGE.api + "/status", { cache: "no-store" })).json(); BRIDGE.on = !!d.on; BRIDGE.fee = Number(d.fee) || 0.00875; if (Array.isArray(d.nets)) BRIDGE.nets = d.nets; } catch (_) {}
  if (S.panel?.p === "bridge") renderPanel();
}
const brK = (id) => String(id).split(":")[0], brC = (id) => { const x = String(id), i = x.indexOf(":"); return i < 0 ? "native" : x.slice(i + 1); };
/** Any other token, by its address ("arbm:0xf97f…" is LINK on Arbitrum). Its name, decimals, logo and price are in S.brTok. */
const brIsTok = (id) => !/^(native|usdc|usdt)$/.test(brC(id));
const brT = (id) => (S.brTok ||= {})[id];
const sameAddr = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
// Networks where a token you get shows up in your wallet by itself (Ecrin follows it for you).
const BR_TOKNETS = ["ethm", "basem", "arbm", "opm", "polm", "bnbm", "avaxm", "hypem", "solm"];
/** A token's id on a network, or the built-in coin when it's the same one (USDC on Base is "basem:usdc"). */
const brTokId = (k, addr) => (sameAddr(addr, NETS[k]?.usdc) ? `${k}:usdc` : /^(0x0{40}|0xe{40}|1{32}|So11111111111111111111111111111111111111112)$/i.test(addr) ? `${k}:native` : `${k}:${addr}`);
/** Remembers what Ecrin needs to show and swap a token (kept on this device). */
const brRemember = (id, m) => { if (!brIsTok(id)) return; S.brTok = { ...(S.brTok || {}), [id]: { ...(brT(id) || {}), ...m } }; clearTimeout(S.brTokT); S.brTokT = setTimeout(() => local.set({ brTok: S.brTok }).catch(() => {}), 400); };
/** This account's address on a network (bridges always send to your own address on the other side). */
const brAddr = (k) => { const f = NETS[k]?.fam; return (f === "sol" ? ACCT?.sol?.publicKey?.toBase58?.() : f === "evm" ? ACCT?.evm?.address : f === "tron" ? (ACCT?.tron && !ACCT.only ? toTron(ACCT.tron.address) : null) : f === "sui" ? (!ACCT?.only ? suiOf(ACCT) : null) : f === "btc" ? (!ACCT?.only ? btcAddress(ACCT, NETS[k]) : null) : null) || ""; };
/** Every asset this account can bridge from or to. */
const brNetOk = (k) => NETS[k] && netKeys().includes(k) && brAddr(k) && (!BRIDGE.nets || BRIDGE.nets.includes(k));
const brAssets = () => {
  const base = Object.entries(BR_COINS).filter(([k]) => brNetOk(k)).flatMap(([k, cs]) => cs.map((c) => `${k}:${c}`));
  // Tokens you hold (Solana tokens, tokens Ecrin follows on Ethereum-style networks), then coins found with the search.
  for (const t of S.extra || []) {
    if (t.nft || tokHidden(t) || !BR_TOKNETS.includes(t.k) || !brNetOk(t.k) || !(tokAmt(t) > 0)) continue;
    const id = brTokId(t.k, t.mint); if (!brIsTok(id) || base.includes(id)) continue;
    if (!brT(id)?.sym) brRemember(id, { sym: String(t.symbol || "Token").slice(0, 12), name: String(t.name || t.symbol || "").slice(0, 40), dec: t.dec, logo: S.nftMeta?.[t.mint]?.img || t.icon || "" });
    base.push(id);
  }
  for (const id of S.brAdd || []) if (!base.includes(id) && brNetOk(brK(id)) && brT(id)?.sym) base.push(id);
  return base;
};
const brSym = (id) => (brC(id) === "usdc" ? "USDC" : brC(id) === "usdt" ? "USDT" : brIsTok(id) ? brT(id)?.sym || "Token" : NETS[brK(id)].unit);
const brDec = (id) => { if (brIsTok(id)) return Number.isInteger(brT(id)?.dec) ? brT(id).dec : 18; if (brC(id) !== "native") return 6; const f = NETS[brK(id)].fam; return f === "sol" || f === "sui" ? 9 : f === "tron" ? 6 : f === "btc" ? 8 : 18; };
/** What you hold of it, in coins (Wallet side only: the Safe's coins stay in the Safe). */
const brHeld = (id) => {
  const k = brK(id), c = brC(id);
  if (c === "usdt") { const t = (S.extra || []).find((x) => x.k === k && x.symbol === "USDT"); return t ? tokAmt(t) : 0; }
  if (brIsTok(id)) { const t = (S.extra || []).find((x) => x.k === k && sameAddr(x.mint, c)); return t ? tokAmt(t) : 0; }
  const it = worth().items.find((i) => i.k === k && (c === "usdc" ? i.a === "usdc" : i.a !== "usdc")); return it ? it.chq || 0 : 0;
};
const brPx = (id) => (brC(id) === "native" ? S.prices[NETS[brK(id)].cg]?.usd : brIsTok(id) ? S.tokPx?.[id] ?? brT(id)?.px ?? null : 1);
// Typing the swap amount in your currency: one coin in it (null with no price), offered unless the coin already is that money.
const brFx = (id) => { const p = brPx(id); return p ? p * curRate() : null; };
const brFiatOk = (id) => brFx(id) != null && !(!brIsTok(id) && brC(id) !== "native" && curCode() === "USD");
const brInFiat = (P) => !!P.fiat && brFiatOk(P.fa);
// money typed → the coin amount, rounded down so it never spends more than you typed; and back, for showing it
const brF2C = (P) => { const f = Number(P.famt || 0), r = brFx(P.fa); P.amount = f > 0 && r ? trimNum(f / r, Math.min(brDec(P.fa), 9)) : ""; P.famtFor = P.fa; };
const brC2F = (P) => { const r = brFx(P.fa), n = Number(P.amount || 0); P.famt = n > 0 && r ? trimNum(n * r, 2) : ""; P.famtFor = P.fa; };
// "$100" or "100 $": your currency's sign where your language puts it
const fiatFmt = (v) => money0(0, { minimumFractionDigits: 0, maximumFractionDigits: 0 }).replace("0", numShow(v));
/** A token's whole balance in its smallest unit (null for a network's own coin, which keeps its fee aside). */
const brHeldRaw = (id) => {
  const k = brK(id), c = brC(id); if (c === "native") return null; if (c === "usdc") return BigInt(Math.max(0, Math.round(brHeld(id) * 10 ** brDec(id))));
  const t = (S.extra || []).find((x) => x.k === k && (c === "usdt" ? x.symbol === "USDT" : sameAddr(x.mint, c))), more = t ? t.dec - brDec(id) : 0;
  return more < 0 ? null : BigInt(t?.raw || 0) / 10n ** BigInt(more);
};
/** What the swap sends, in the smallest unit: the exact balance after Max, else the amount typed. */
const brRaw = (P) => (P.pct === 100 && P.exact?.id === P.fa && P.exact.s === P.amount ? P.exact.raw : toRaw(P.amount, brDec(P.fa)));
/** Keep a little of the network's own coin behind for its fees (Tron needs more: contract calls burn TRX for energy). */
// The network fee, in the network's own coin, when there's no quote yet to tell (a swap or bridge, approvals included).
const BR_GAS = { solm: 0.003, ethm: 0.0002, basem: 0.00002, arbm: 0.00002, opm: 0.00002, polm: 0.1, bnbm: 0.0002, avaxm: 0.005, hypem: 0.002, tronm: 25, suim: 0.02, btcm: 0.00003 };
/** Like MetaMask: the fee comes from the live quote when there is one (its gas cost, with a margin), else the estimate above. */
const brFee = (id) => {
  const k = brK(id), P = S.panel, q = P?.p === "bridge" && P.quote && brK(P.fa) === k ? P.quote : null, px = brPx(`${k}:native`);
  // Ethereum-style networks want the most the fee could cost set aside (about twice the usual), not the usual fee.
  const fromQuote = q && q.gasUSD > 0 && px ? (q.gasUSD / px) * (NETS[k].fam === "evm" ? 2.6 : 1.3) : 0;
  const seen = P?.p === "bridge" && P.feeSeen?.k === k ? P.feeSeen.need : 0; // what the real check asked for, once it has run
  return seen || Math.max(fromQuote, fromQuote && k !== "tronm" ? 0 : BR_GAS[k] ?? 0.0002);
};
/** The most you can pay: all of a token; for the network's own coin, all but the fee. */
const brMax = (id) => Math.max(0, brHeld(id) - (brC(id) === "native" ? brFee(id) : 0));
/** Is the network's own coin short for the fee? (Paying with it: the amount plus the fee. Paying a token: the fee alone.) */
const brGasShort = (id, amt = 0) => {
  const k = brK(id), P = S.panel, c = P?.p === "bridge" && P.fa === id && P.quote?.key === brKey(P) ? P.quote.chk : null;
  if (c) return c.short ? { need: c.need, have: c.have, unit: NETS[k].unit, net: NETS[k].name, native: brC(id) === "native" } : null; // the real check, on the real transaction
  if (!worth().items.some((i) => i.k === k)) return null; // balances on that network not loaded yet
  const have = brHeld(`${k}:native`), need = brFee(id), spend = brC(id) === "native" ? Number(amt) || 0 : 0;
  return have < spend + need ? { need, have, unit: NETS[k].unit, net: NETS[k].name, native: brC(id) === "native" } : null;
};
/** The coin's logo, with its network's logo in the corner when they differ (USDC on Base, ETH on Arbitrum). */
const brLogo = (id) => { const k = brK(id), c = brC(id); return c === "usdc" ? "usdc" : c === "usdt" ? "usdt" : NETS[k].unit === "ETH" ? "eth" : k; };
/** A token's logo (from its list or market), or its first letter. */
const tokIc = (id) => { const m = brT(id) || {}; return tokPic(brK(id), brC(id), m.sym, m.logo || "", "", true); };
const brMini = (id) => (brIsTok(id) ? netMini("", brK(id), brC(id)) : netMini(brLogo(id), brK(id)));
const brIcon = (id) => `<span class="cstack">${brIsTok(id) ? tokIc(id) : coin(brLogo(id))}${brMini(id)}</span>`;
const brName = (id) => `${brSym(id)} on ${NETS[brK(id)].name}`;
/** "You get" typed in: what to pay for it, from the last quote's rate (or the two coins' prices before any quote),
 *  rounded up so you get at least that much. The quote that follows corrects it (see bridgeQuoteSoon). */
const brUp = (x, id) => { const d = Math.min(brDec(id), 6), m = 10 ** d; return x > 0 ? String(Math.ceil(x * m) / m) : ""; };
function brFromWant(P) {
  const want = Number(P.want); if (!(want > 0)) return "";
  const q = P.quote && P.quote.key === brKey(P) && P.quote.inAmt > 0 ? P.quote : null;
  const rate = q ? fromRaw(q.toAmount, brDec(P.ta)) / q.inAmt : brPx(P.fa) && brPx(P.ta) ? (brPx(P.fa) / brPx(P.ta)) * (1 - BRIDGE.fee - 0.003) : 0;
  return rate > 0 ? brUp(want / rate, P.fa) : "";
}
function bridgeQuoteSoon(ms = 450, quiet = false) {
  const P = S.panel; if (!P || P.p !== "bridge") return;
  clearTimeout(S.brT); clearTimeout(S.brRe); const mine = (P.qSeq = (P.qSeq || 0) + 1); P.qErr = null; P.qGas = false;
  if (P.quote) P.lastQ = { ...P.quote, pair: `${P.fa}>${P.ta}` }; // keeps the last price on screen while the new one loads
  if (!quiet) P.quote = null;
  const raw = brRaw(P); if (!raw || !BRIDGE.on || !P.ta || Number(P.amount) > brHeld(P.fa) + 1e-12) { P.quoting = false; patchPanel(); return; }
  P.quoting = !quiet; if (!quiet) patchPanel();
  const key = brKey(P);
  S.brT = setTimeout(async () => {
    try {
      let d;
      if (globalThis.ECRIN_DEMO) {
        await new Promise((r) => setTimeout(r, 700));
        const out = (Number(P.amount) * (brPx(P.fa) || 1) / (brPx(P.ta) || 1)) * (1 - BRIDGE.fee - 0.0012), dec = brDec(P.ta);
        const outRaw = toRaw(out.toFixed(Math.min(dec, 8)), dec) || 0n;
        d = { toAmount: String(outRaw), toAmountMin: String((outRaw * 995n) / 1000n), seconds: brK(P.fa) === brK(P.ta) ? 15 : 40, feesUSD: 0.03, gasUSD: 0.01, tool: "Across", bridge: "demo" };
      } else {
        const r = await fetch(`${BRIDGE.api}/quote?` + new URLSearchParams({ from: brK(P.fa), to: brK(P.ta), fromCoin: brC(P.fa), toCoin: brC(P.ta), amount: String(raw), fromAddress: brAddr(brK(P.fa)), toAddress: brAddr(brK(P.ta)) }), { cache: "no-store" });
        d = await r.json().catch(() => ({})); if (!r.ok || !d.toAmount) { const er = new Error(d.code === "BALANCE" || GAS_RE.test(d.error || "") ? gasText(brK(P.fa)) : d.error || "No route right now. Try another amount or coin."); er.gas = d.code === "BALANCE" || GAS_RE.test(d.error || ""); throw er; }
      }
      if (P.qSeq !== mine || S.panel !== P || brKey(P) !== key) return;
      // You typed what you want to get: nudge what you pay until the quote gives at least that (twice at most).
      const want = Number(P.want), got = fromRaw(d.toAmount, brDec(P.ta));
      if (!quiet && P.dir === "out" && want > 0 && got > 0 && (P.refine || 0) < 2 && (got < want * 0.9995 || got > want * 1.01)) {
        P.refine = (P.refine || 0) + 1; const amt2 = brUp(Number(P.amount) * (want / got) * (got < want ? 1.0008 : 1), P.fa);
        if (amt2 && amt2 !== P.amount) { P.quote = { ...d, key, at: Date.now(), inAmt: Number(P.amount) }; P.amount = amt2; P.quoting = false; return bridgeQuoteSoon(0); }
      }
      // The same fee check the swap makes when it's sent, before "Review swap" can be tapped.
      const chk = await brCheck(P.fa, d);
      if (P.qSeq !== mine || S.panel !== P || brKey(P) !== key) return;
      if (chk?.need) P.feeSeen = { k: brK(P.fa), need: chk.need * 1.03 };
      P.quote = { ...d, key, at: Date.now(), inAmt: Number(P.amount), chk };
      // Max of the network's own coin, and the real fee is a little higher than guessed: keep that much aside and ask again, once.
      if (!quiet && chk?.short && P.maxed === P.amount && brC(P.fa) === "native") { P.maxed = null; const m = Math.min(chk.have, brHeld(P.fa)) - P.feeSeen.need; if (m > 0) { P.amount = trimNum(m, Math.min(brDec(P.fa), 9)); if (P.fiat) brC2F(P); P.quoting = false; return bridgeQuoteSoon(0); } }
    } catch (e) { if (P.qSeq === mine && !quiet) { P.qErr = e.message || "No route right now"; P.qGas = !!e.gas; P.quote = null; } }
    if (P.qSeq === mine && S.panel === P) {
      P.quoting = false; if (P.step !== "sending" && P.step !== "done") renderPanel();
      // Prices move: refresh quietly every 25 seconds while you look at it.
      S.brRe = setTimeout(() => { if (S.panel === P && (P.step === "form" || P.step === "review") && !P.pick && !document.hidden) bridgeQuoteSoon(0, true); }, 25000);
    }
  }, ms);
}
/** Would sending this swap run short of the network's own coin? Asks the chain, signs nothing. null when it can't tell. */
async function brCheck(fa, d) {
  if (globalThis.ECRIN_DEMO || !d?.tx) return globalThis.__brChk || null;
  try {
    const { dev } = await local.get("dev"), e = engine({ web3, ethers, acct: ACCT, net: brK(fa), dev: dev || {} }); if (!e.bridgeCheck) return null;
    return await Promise.race([e.bridgeCheck({ tx: d.tx, approval: d.approval, fromToken: d.fromToken, fromAmount: d.fromAmount }), new Promise((r) => setTimeout(() => r(null), 6000))]);
  } catch (err) { console.warn("fee check", err); return null; }
}
// ---- Swap's two colours: the top of the page takes the coin you pay, the bottom the coin you get. Ecrin's own logos
// have a known brand colour; a token's is read once from its logo on this device, then remembered.
const COIN_TINT = { btc: "#F7931A", xrp: "", sol: "#9945FF", eth: "#627EEA", base: "#0052FF", arb: "#28A0F0", op: "#FF0420", pol: "#8247E5", bnb: "#F3BA2F", avax: "#E84142", sui: "#4DA2FF", tron: "#EF0027", hype: "#50D2C1", rh: "#A5D600", usdc: "#2775CA", usdt: "#26A17B" };
const toLch = (hex) => { const f = (i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, r = f(1), g = f(3), b = f(5);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]; };
/** A colour from lightness, strength and hue; the strength comes down until a screen can show it. */
const fromLch = (L, C, h) => { for (let c = C; ; c -= 0.004) { const A = Math.max(0, c) * Math.cos(h), B = Math.max(0, c) * Math.sin(h), l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (c <= 0 || v.every((x) => x > -0.0005 && x < 1.0005)) return "#" + v.map((x) => { x = Math.min(1, Math.max(0, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0"); }).join(""); } };
/** The same coin colour, set to a strength where text stays readable: bright and deep, for dark and light themes. */
const tones = (hex) => { let [, c, h] = /^#[0-9a-f]{6}$/i.test(hex || "") ? toLch(hex) : [0, 0, 0]; const grey = c < 0.035; if (grey) { c = 0.032; h = 4.65; }
  const warm = !grey && h > 0.75 && h < 2.1; if (warm) h = Math.min(h, 1.28); // yellow turns to mud when it is darkened: it goes to amber instead
  return [fromLch(grey ? 0.44 : warm ? 0.585 : 0.5, Math.min(c, 0.19), h), fromLch(0.2, Math.min(c, 0.055), h), fromLch(grey ? 0.83 : 0.84, Math.min(c, 0.1), h), fromLch(0.965, Math.min(c, 0.012), h), fromLch(0.25, Math.min(c, 0.05), h)]; };
const tintKey = (id) => (brIsTok(id) ? logoKeyOf(brK(id), brC(id)) : "");
function tintOf(id) {
  const key = tintKey(id), own = key ? OWN_LOGO[key] : logoKey(brLogo(id)); if (own) return COIN_TINT[own] ?? coinMark(own).tint;
  return S.tints?.[key] ?? null;
}
/** The main colour of a logo: the strongest hue that covers enough of it; "" for a black, white or grey one. */
async function picTint(data) {
  const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = data; });
  const W = 48, c = document.createElement("canvas"); c.width = c.height = W; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, W, W); const d = g.getImageData(0, 0, W, W).data, bin = Array.from({ length: 24 }, () => [0, 0, 0, 0]); let all = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; all++; const hex = "#" + [d[i], d[i + 1], d[i + 2]].map((x) => x.toString(16).padStart(2, "0")).join(""), [L, C, h] = toLch(hex); if (C < 0.05 || L < 0.15) continue; const b = bin[Math.floor(((h + Math.PI) / (2 * Math.PI)) * 24) % 24]; b[0] += C; b[1] += d[i] * C; b[2] += d[i + 1] * C; b[3] += d[i + 2] * C; }
  const near = bin.map((b, i) => b[0] + 0.5 * (bin[(i + 1) % 24][0] + bin[(i + 23) % 24][0])), best = Math.max(...near), top = bin[near.indexOf(best)]; if (!all || !top[0] || best / all < 0.006) return "";
  return "#" + [1, 2, 3].map((k) => Math.round(top[k] / top[0]).toString(16).padStart(2, "0")).join("");
}
const tintAsk = new Set();
async function learnTint(id) {
  const key = tintKey(id); if (!key || OWN_LOGO[key] || tintAsk.has(key)) return; tintAsk.add(key);
  try {
    if (!S.tints) S.tints = (await local.get("tokTints")).tokTints || {};
    if (S.tints[key] == null) {
      const d = S.tokPics?.[key]?.d || (await smallPic(`${LOGO_API}?net=${brK(id)}&addr=${encodeURIComponent(brC(id))}`)); if (d == null) throw 0;
      S.tints[key] = d ? await picTint(d) : ""; if (d) await local.set({ tokTints: (S.tints = Object.fromEntries(Object.entries(S.tints).slice(-300))) }); // (no logo yet: asked again next time)
    }
    const P = S.panel; if (P?.p === "bridge" && !P.pick && ["form", "review"].includes(P.step) && (P.fa === id || P.ta === id)) patchPanel();
  } catch (_) { tintAsk.delete(key); }
}
const fieldVars = (a, b) => { const A = tones(a), B = tones(b); return `--a1:${A[0]};--a2:${A[1]};--b1:${B[0]};--b2:${B[1]};--la1:${A[2]};--la2:${A[3]};--lb1:${B[2]};--lb2:${B[3]}`; };
/** The coloured page behind Swap. When a coin changes, the colours before it stay on top for a moment and fade away. */
function swapField(P) {
  learnTint(P.fa); learnTint(P.ta); const v = fieldVars(tintOf(P.fa), tintOf(P.ta));
  if (P.field && P.field !== v) P.fieldWas = { v: P.field, at: performance.now() }; P.field = v;
  const w = P.fieldWas && performance.now() - P.fieldWas.at < 480 ? P.fieldWas : null;
  return `<div class="sc-bg" aria-hidden="true"><i style="${v}"></i>${w ? `<i class="was" style="${w.v}"></i>` : ""}</div>`;
}
function fieldFade(el, P) {
  const w = el.querySelector(".sc-bg .was"); if (!w || !P.fieldWas || w._f === P.fieldWas || !w.animate) return; w._f = P.fieldWas; w._a?.cancel();
  w._a = w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-out", fill: "both" }); w._a.currentTime = performance.now() - P.fieldWas.at;
}
const brSecs = (s) => (!s ? "" : s < 90 ? `about ${Math.max(5, Math.round(s / 5) * 5)} seconds` : `about ${Math.round(s / 60)} minutes`);
function bridgeView() {
  if (!isMain()) return `${phead("Swap")}<div class="cv sw-cv"><div class="sw-demo" aria-hidden="true"><span>${coin("solm")}<b>SOL</b></span><i>${I.arrow}</i><span>${coin("usdc")}<b>USDC</b></span></div><h2>Swaps run on Mainnet</h2><p class="sub">Swap any coin you hold, even across networks, in one step. Swaps move real coins, so they only run on Mainnet.</p></div>
    <div class="pfoot two"><button class="btn xl ghost" data-act="close">Stay on Testnet</button><button class="btn primary xl" data-act="net-mode" data-v="main">Switch to Mainnet</button></div><div class="pfoot sw-f"><p class="sw-fine">Testnet coins have no value, so there is nothing to swap them for. You can switch back in Settings → Networks.</p></div>`;
  const P = S.panel; bridgeStatus();
  const all = brAssets(), usdOf = (id) => brHeld(id) * (brPx(id) || 0);
  if (!all.includes(P.fa)) P.fa = [...all].sort((a, b) => usdOf(b) - usdOf(a) || all.indexOf(a) - all.indexOf(b))[0];
  if (!P.fa || all.length < 2) return `${phead("Swap")}<div class="cv"><div class="cv-art">${I.swap}</div><h2>Nothing to swap here</h2><p class="sub">This account has an address on one network only.</p></div>`;
  if (!all.includes(P.ta) || P.ta === P.fa) {
    // By default, like other wallets: another coin on the same network (SOL → USDC, USDC → ETH), else USDC elsewhere.
    const c = brC(P.fa), k = brK(P.fa);
    P.ta = (c === "native" ? [`${k}:usdc`, `${k}:usdt`, "solm:usdc", "basem:usdc"] : [`${k}:native`, "solm:native", "basem:native"]).find((x) => x !== P.fa && all.includes(x)) || all.find((x) => x !== P.fa);
  }
  const fa = P.fa, ta = P.ta, from = brK(fa), to = brK(ta), sym = brSym(fa), tsym = brSym(ta), cross = from !== to;
  const raw = brRaw(P), max = brMax(fa), over = Number(P.amount || 0) > brHeld(fa) + 1e-12;
  const q = P.quote && P.quote.key === brKey(P) ? P.quote : null, shown = q || (!P.qErr && P.lastQ && P.lastQ.pair === `${fa}>${ta}` ? P.lastQ : null);
  const nf = bxNum;
  const outN = shown ? fromRaw(shown.toAmount, brDec(ta)) : 0, minN = q?.toAmountMin ? fromRaw(q.toAmountMin, brDec(ta)) : 0;
  const px = brPx(fa), inUsd = px ? Number(P.amount || 0) * px : null, tpx = brPx(ta), outUsd = shown && tpx ? outN * tpx : null;
  const rate = q && Number(P.amount) > 0 ? outN / Number(P.amount) : 0, rateTxt = rate ? `1 ${sym} ≈ ${rate.toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumSignificantDigits: 5 })} ${tsym}` : "";
  const fees = q ? q.feesUSD + q.gasUSD : 0;
  const netTag = (id) => `<small class="bx-net">${coin(brK(id))}${esc(NETS[brK(id)].name)}</small>`;

  // ---- after confirming: the same screens as every send (Astra), then a receipt
  if (["sending", "done", "failed", "declined", "unknown", "receipt"].includes(P.step)) return swapStatusView(P);

  // ---- choosing a coin: search, your coins first, then every coin, filtered by network
  if (P.pick && S.sheetBuild) { return `
    <div class="bx-pick${P.nsel ? " fit" : ""}">
      ${P.nsel ? "" : `<div class="bx-top"><label class="bx-search">${I.search || `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>`}<input data-brq placeholder="Search" aria-label="Search a coin" value="${esc(P.q || "")}" autocomplete="off" autocapitalize="none" spellcheck="false"/></label>${bxFilter(P, all)}</div>`}
      <div id="brlist">${bxList(P, all)}</div>
    </div>`; }

  const assetBtn = (side, id) => `<button class="br-net br-asset bx-coin" data-act="br-pick" data-v="${side}">${bxLogo(id)}<span><b>${esc(brSym(id))}</b></span>${I.chev}</button>`;
  const gas = raw && !over ? brGasShort(fa, P.amount) : brC(fa) === "native" ? null : brGasShort(fa);

  // ---- review: what you pay, what you get, what it costs; hold to confirm like every send
  if (P.step === "review" && q) return `${swapField(P)}${phead("Review swap")}
    <div class="br bx-rv sx3">
      <div class="bx-pair">
        <div class="bx-side"><span class="bx-k">You pay</span><div class="bx-amt">${brIcon(fa)}<b>${esc(numShow(P.amount))} <em>${sym}</em></b></div><small class="bx-usd">${inUsd != null ? money(inUsd) : ""}</small>${netTag(fa)}</div>
        <i class="bx-arrow bx-gem" aria-hidden="true"><svg viewBox="0 0 32 32"><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="currentColor"/></svg></i>
        <div class="bx-side"><span class="bx-k">You get</span><div class="bx-amt">${brIcon(ta)}<b>≈ ${nf(outN, ta)} <em>${tsym}</em></b></div><small class="bx-usd">${outUsd != null ? money(outUsd) : ""}</small>${netTag(ta)}</div>
      </div>
      <div class="sx-kv bx-kv">
        <div><span>Rate</span><b>${rateTxt}</b></div>
        ${minN ? `<div><span>At least</span><b>${nf(minN, ta)} ${tsym}</b></div>` : ""}
        <div><span>${cross ? "Arrives in" : "Takes"}</span><b>${brSecs(q.seconds) || "a few minutes"}</b></div>
        <div><span>Network fees</span><b>${fees > 0 ? `≈ ${money(fees)}` : "included"}</b></div>
        <div><span>Ecrin fee</span><b>${feePct(BRIDGE.fee)} (included)</b></div>
      </div>
      <p class="br-note">${I.shield}<span>${cross ? `It arrives at your own address on ${esc(NETS[to].name)}. ` : ""}Ecrin checks the transaction before you sign: only the ${esc(numShow(P.amount))} ${sym} you chose can leave.</span></p>
    </div>
    <div class="pfoot">${brGasShort(fa, P.amount) ? `<button class="btn primary xl" disabled>Not enough ${esc(NETS[from].unit)} for the network fee</button>` : `${hold(`Hold to ${cross ? "swap across" : "swap"}`)}<button class="sr-only" data-act="br-go">Confirm swap</button>`}</div>`;

  // ---- the form: number first. The amount big in the middle, each coin as one button (its network as a badge on the
  // logo and under the name), and on phones the keypad always open under it.
  const quoting = P.quoting && raw && !over, pad = usePad(), fiat = brInFiat(P);
  if (fiat && (P.famtFor !== fa || P.dir === "out")) brC2F(P); // another coin picked, or the amount came from "You get"
  if (pad && !P.kf) P.kf = "in"; // the keypad always types somewhere: the amount you pay, unless you tapped the other
  const btn = !BRIDGE.on ? "Swaps open soon" : !raw ? "Enter an amount" : over ? `Not enough ${sym}` : gas ? `Not enough ${gas.unit} for the network fee` : P.qGas && P.qErr ? `Not enough ${NETS[brK(fa)].unit} for the network fee` : P.qErr ? "No route right now" : !q ? "Getting the best price…" : "Review swap";
  const tokBtn = (side, id) => { const n = bxOpts(P, side, all).length, net = `${coin(brK(id))}<b>${esc(NETS[brK(id)].name)}</b>`;
    return `<div class="sc-pair"><button class="sc-tok" data-act="br-pick" data-v="${side}" aria-label="${side === "from" ? "Coin you pay" : "Coin you get"}">${bxLogo(id)}<b>${esc(brSym(id))}</b>${I.chev}</button>${n > 1 ? `<button class="sc-net" data-act="bx-nsel" data-v="${side}" aria-label="Network: ${esc(NETS[brK(id)].name)}, ${n} networks">${net}${I.chev}</button>` : `<span class="sc-net one">${net}</span>`}</div>`; };
  const outV = P.dir === "out" ? P.want || "" : shown && raw ? bxPlain(outN, ta) : "";
  const payV = fiat ? P.famt || "" : P.amount || "";
  // (--n: how many characters, so a long number gets smaller instead of being cut)
  const payTxt = fiat ? fiatFmt(payV || "0") : numShow(payV || "0"), getTxt = P.dir === "out" ? numShow(outV || "0") : outV ? nf(outN, ta) : "0";
  const payAmt = pad ? `<button class="sc-n${P.kf === "in" ? " on" : ""}${payV ? "" : " zero"}" style="--n:${payTxt.length}" data-act="br-kf" data-v="in" aria-label="Amount you pay">${esc(payTxt)}</button>`
    : `<div class="sc-in${fiat ? " fiat" : ""}">${fiat ? `<span class="sc-cur">${esc(fiatFmt("").trim())}</span>` : ""}<input class="sc-n" style="--n:${Math.max(1, numShow(payV).length)}" data-bramt inputmode="decimal" placeholder="0" value="${esc(numShow(payV))}" autocomplete="off" aria-label="${fiat ? `Amount you pay in ${curCode()}` : "Amount you pay"}"/></div>`;
  const ldg = quoting && P.dir !== "out" ? " ld" : "";
  const getAmt = pad ? `<button class="sc-n get${P.kf === "out" ? " on" : ""}${outV ? "" : " zero"}${ldg}" style="--n:${getTxt.length}" data-act="br-kf" data-v="out" aria-label="Amount you get">${esc(getTxt)}</button>`
    : `<input class="sc-n get${ldg}" style="--n:${Math.max(1, getTxt.length)}" data-brout inputmode="decimal" placeholder="0" aria-label="Amount you get" value="${outV ? esc(getTxt) : ""}" autocomplete="off"/>`;
  const held = brHeld(fa), usdTxt = over ? `<b class="bad">More than you have</b>` : fiat ? `≈ ${nf(Number(P.amount || 0), fa)} ${esc(sym)}` : inUsd != null ? money(inUsd) : "";
  const sub = `${brFiatOk(fa) && !over ? `<button class="sc-fx" data-act="br-fx" aria-label="${fiat ? `Type in ${esc(sym)}` : `Type in ${curCode()}`}">${usdTxt}<svg viewBox="0 0 24 24"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg></button>` : usdTxt ? `<span>${usdTxt}</span>` : ""}<span class="sc-of">of ${nf(held, fa)} ${esc(sym)}</span>`;
  const pcts = `<div class="sc-pct">${[25, 50, 100].map((n) => `<button data-act="br-pct" data-v="${n}" class="${P.pct === n && raw ? "on" : ""}"${held > 0 ? "" : " disabled"}>${n === 100 ? "Max" : pctTxt(n, 0)}</button>`).join("")}</div>`;
  const feeS = fees > 0 ? (fees < 0.01 ? "< " + money(0.01) : money(fees)) : "";
  const line = gas ? `<button class="sc-line warn" data-act="br-gas"><span>Not enough ${esc(gas.unit)} on ${esc(gas.net)} for the fee</span>${I.chev}</button>`
    : raw && !over ? (q ? `<button class="sc-line${P.qOpen ? " open" : ""}" data-act="bx-more" aria-expanded="${!!P.qOpen}" aria-label="Rate and fees"><b>${rateTxt}</b>${feeS ? `<i></i><span>fees ${feeS}</span>` : ""}${I.chev}</button>`
    : P.qErr ? `<p class="sc-line warn"><span>${P.qGas ? `Not enough ${esc(NETS[from].unit)} on ${esc(NETS[from].name)} for the fee` : esc(P.qErr)}</span></p>` : `<p class="sc-line"><span class="bx-dots">Getting the best price<i></i><i></i><i></i></span></p>`)
    : cross ? `<p class="sc-line bare"><span>Swapped and moved to ${esc(NETS[to].name)} in one step</span></p>` : `<p class="sc-line bare"></p>`;
  const det = q && raw && !over && !gas && P.qOpen ? `<div class="sc-det" style="--sc-c:${tones(tintOf(ta))[4]}" role="group" aria-label="Rate and fees">
          <div><span>Rate</span><b>${rateTxt}</b></div>
          ${minN ? `<div><span>You get at least</span><b>${nf(minN, ta)} ${tsym}</b></div>` : ""}
          <div><span>Network fee</span><b>${q.gasUSD > 0 ? `≈ ${q.gasUSD < 0.01 ? "< " + money(0.01) : money(q.gasUSD)}` : "included"}</b></div>
          ${q.feesUSD > 0.004 ? `<div><span>${cross ? "Bridge fee" : "Route fee"}</span><b>≈ ${money(q.feesUSD)}</b></div>` : ""}
          <div><span>Ecrin fee</span><b>${feePct(BRIDGE.fee)} (included)</b></div>
          <div><span>${cross ? "Arrives in" : "Takes"}</span><b>${brSecs(q.seconds) || "a few minutes"}</b></div>
          <p>${I.clock}<span>New quote in <b data-qtimer>${Math.max(0, 25 - Math.floor((Date.now() - (q.at || Date.now())) / 1000))}</b> s</span></p>
        </div>` : "";
  const note = !BRIDGE.on ? "Swaps open very soon: Ecrin is finishing its setup with LI.FI." : from === "tronm" ? "Swapping from Tron burns some TRX for the network (often 10 to 40 TRX). Keep some TRX in this Wallet." : "";
  return `${swapField(P)}${phead("Swap")}
    <div class="sx br bx sxc${pad ? " padded" : ""}">
      <div class="sc-side pay">${tokBtn("from", fa)}${payAmt}<div class="sc-sub">${sub}</div>${pcts}</div>
      <button class="sc-flip" data-act="br-flip" aria-label="Switch"><svg viewBox="0 0 24 24"><path d="M8 4v15M8 19l-4-4M8 19l4-4M16 20V5M16 5l-4 4M16 5l4 4"/></svg></button>
      <div class="sc-side get">${tokBtn("to", ta)}${getAmt}<div class="sc-sub"><span>${outV && outUsd != null ? money(outUsd) : "&nbsp;"}</span></div>
        <div class="sc-lw">${line}${det}</div>${note ? `<p class="sc-note">${note}</p>` : ""}</div>
    </div>
    <div class="pfoot sc-foot${pad ? " kp-foot" : ""}">${pad ? kpHTML("br-key") : ""}<button class="btn primary xl" data-act="br-review" ${BRIDGE.on && raw && !over && !gas && q ? "" : "disabled"}>${btn}</button></div>`;
}
/** The network-fee shortfall in full, one tap from the form's short line. */
async function brGasSheet(P) {
  const fa = P?.fa; if (!fa) return; const k = brK(fa), g = brGasShort(fa, P.amount); if (!g) return;
  const n = (v) => `${bxNum(v, `${k}:native`)} ${g.unit}`, jup = k === "solm" && !g.native;
  const body = g.native ? [`The network fee is about ${n(g.need)}, on top of what you swap.`, "Lower the amount or tap Max, which keeps the fee aside."] : [`Swapping ${brSym(fa)} on ${g.net} costs a small fee paid in ${g.unit}: about ${n(g.need)}.`, `You have ${n(g.have)}. Add a little ${g.unit} on ${g.net} to this Wallet first.`];
  const c = await choose({ icon: I.shield, title: `Not enough ${g.unit} for the fee`, text: body.map((x) => `<p>${esc(trText(x, S.lang))}</p>`).join(""), safe: "Got it", go: jup ? "Use Jupiter instead" : g.native ? "Use Max" : `Receive ${g.unit}` });
  if (c !== "go" || S.panel !== P) return;
  if (jup) return actions["swap-sol"](); if (g.native) return actions["br-pct"]({ dataset: { v: "100" } });
  await useNet(k); openPanel("receive", { a: "native" });
}
/** A swap after you confirm: submitted, then confirmed only once the coins are really there (across networks, that's when
 *  they arrive). Declined says nothing left; failed says where your coins are; unknown never invites a second swap. */
function swapStatusView(P) {
  const nf = (n, id) => bxNum(n, id);
  const { fa, ta } = P, from = brK(fa), to = brK(ta), cross = from !== to, sym = esc(brSym(fa)), tsym = esc(brSym(ta)), A0 = NETS[from], B0 = NETS[to];
  const known = P.got != null, got = known ? P.got : fromRaw(P.quote?.toAmount || "0", brDec(ta)), paid = `${esc(numShow(P.amount))} ${sym}`, gotT = `${known ? "" : "≈ "}${nf(got, ta)} ${tsym}`, what = P.partial ? `${paid} · ${esc(acNm(B0.name))}` : `${paid} → ${gotT}`;
  const nets = cross ? `${esc(acNm(A0.name))} → ${esc(acNm(B0.name))}` : esc(nname(A0)), sent = bxSent(P), act = `<button class="btn xl ghost" data-act="snd-activity">View activity</button>`;
  if (P.step === "receipt") {
    const link = P.sig && !/^demo/.test(P.sig) && A0.explorer ? A0.explorer("tx", P.sig) : null, row = (k, v) => `<div class="rv-r"><span>${k}</span><b>${v}</b></div>`;
    return `${phead("Receipt")}<div class="pr pr-rc"><div class="rc-amt">${brIcon(ta)}<b>${P.partial ? paid : gotT}</b><small class="ok-dot">Confirmed</small></div>
      <div class="rv-card">${row("You paid", paid)}${P.partial ? "" : row("You got", gotT)}${P.rateTxt ? row("Rate", P.rateTxt) : ""}${row("Network", nets)}${P.feesUSD ? row("Network fees", `≈ ${P.feesUSD < 0.01 ? "< " + money(0.01) : money(P.feesUSD)}`) : ""}${row("Ecrin fee", `${feePct(BRIDGE.fee)} (included)`)}</div></div>
      <div class="pfoot ${link && P.link ? "two " : ""}snd-foot pr-acts">${link ? `<a class="btn xl ghost" href="${esc(link)}" target="_blank" rel="noopener">View transaction</a>` : ""}${P.link ? `<a class="btn xl ghost" href="${esc(P.link)}" target="_blank" rel="noopener">Follow on LI.FI</a>` : ""}${link || P.link ? "" : `<button class="btn xl ghost" data-act="close">Done</button>`}</div>`;
  }
  if (P.step === "sending" || P.step === "done") {
    // still waiting on the first network after 20 s: a higher fee, or cancelling, right here
    const stuck = P.step === "sending" && P.mo?.t0 && performance.now() - P.mo.t0 > 20000 ? pendingNow().filter((x) => x.k === from && x.mode !== "cancel").sort((a, b) => b.at - a.at)[0] : null;
    return sealView(P, { icon: "swap", head: "Swap", k: from, net: nets, title: [!sent ? "Swapping" : cross ? `On its way to ${esc(acNm(B0.name))}` : "Swap submitted", cross ? `Arrived on ${esc(acNm(B0.name))}` : "Swap confirmed"], what,
      runNote: !sent ? "Signing on this device." : P.late ? "This is taking longer than usual. You can close this: Activity keeps it." : cross ? "Your coins are moving between networks. You can close this and keep using Ecrin." : `Waiting for confirmation on ${esc(nname(A0))}.`,
      note: P.partial ? "It ended with a different coin than you chose. See the details on LI.FI's page." : `Your ${tsym} is in your Wallet now.`,
      runBtns: stuck ? `<button class="btn xl ghost" data-act="tx-cancel" data-h="${stuck.hash}">Cancel</button><button class="btn primary xl" data-act="tx-speed" data-h="${stuck.hash}">Speed up</button>` : act, runTwo: !!stuck,
      doneBtns: `<button class="btn xl ghost" data-act="snd-receipt">View receipt</button><button class="btn primary xl" data-act="close">Done</button>` });
  }
  const again = `<button class="btn primary xl" data-act="br-again">Edit swap</button>`;
  const st = { declined: ["x", "Swap declined", "Nothing was swapped. Check the details before trying again.", again],
    failed: ["x", P.refunded ? "Swap refunded" : "Swap failed", paid, again],
    unknown: ["clock", "Checking status", "This swap may still go through. Don't make it again.", act] }[P.step];
  return `${phead("Swap")}<div class="pr pr-${st[0]}"><div class="pr-art">${outcomeArt(st[0])}</div><div class="pr-copy"><h2 class="pr-title">${st[1]}</h2><p class="pr-what">${st[2]}</p>${P.err && P.step !== "unknown" ? `<p class="pr-note pr-why">${esc(P.err)}</p>` : ""}</div></div><div class="pfoot snd-foot pr-acts">${st[3]}</div>`;
}
/** Coins by symbol: ETH lives on Ethereum, Base, Arbitrum and Optimism; USDC on most networks. */
const brGrp = (id) => (brIsTok(id) ? String(brT(id)?.ck || brSym(id)).toUpperCase() : brSym(id));
const BR_ORDER = Object.keys(BR_COINS);
const bxCoins = (all) => { const m = new Map(); for (const id of all) { const k = brGrp(id); if (!m.has(k)) m.set(k, []); m.get(k).push(id); } for (const v of m.values()) v.sort((a, b) => BR_ORDER.indexOf(brK(a)) - BR_ORDER.indexOf(brK(b))); return m; };
// A coin logo that doesn't load (blocked, moved) turns into the coin's first letter instead of a broken picture.
// (a token's logo first tries its second address; a letter comes only when neither has a picture)
document.addEventListener("error", (e) => { const im = e.target; if (im?.tagName !== "IMG") return; const cx = im.closest(".cx-a"), c = im.closest(".coin.img"); if (!c && !cx) return;
  LOGO_BAD.add(im.getAttribute("src")); if (cx) return im.remove(); const u2 = im.dataset.u2; if (u2 && !LOGO_BAD.has(u2)) { delete im.dataset.u2; im.src = u2; return; }
  c.className = "coin letter"; c.style.setProperty("--h", String((String(im.dataset.l || "?").charCodeAt(0) * 47) % 360)); c.textContent = im.dataset.l || "?"; }, true);
// Connect and sign screens: while there is more to read below, the edge above the buttons fades, and an arrow says so.
const cxCue = () => { const b = document.querySelector(".cx-body"); if (b) b.classList.toggle("more", b.scrollHeight - b.clientHeight - b.scrollTop > 6); };
document.addEventListener("scroll", (e) => { if (e.target?.classList?.contains("cx-body")) { if (S.req) S.req.y = e.target.scrollTop; cxCue(); } }, { capture: true, passive: true }); document.addEventListener("toggle", (e) => { if (S.req && e.target?.classList?.contains("cx-more")) { S.req.more = e.target.open; cxCue(); } }, true); addEventListener("resize", cxCue);
document.addEventListener("load", (e) => { const a = e.target?.tagName === "IMG" && e.target.closest(".cx-a"); if (a) { a.classList.add("ok"); LOGO_OK.add(e.target.getAttribute("src")); } const c = e.target?.tagName === "IMG" && e.target.closest(".coin.img.ld"); if (c) { c.classList.remove("ld"); LOGO_OK.add(e.target.getAttribute("src")); } }, true);
addEventListener("online", () => LOGO_BAD.clear());
/** The coin's own logo, without a network badge (the network is chosen with the toggles). */
const bxLogo = (id) => (brIsTok(id) ? tokIc(id) : coin(brLogo(id)));
/** A coin amount the way people read it: 2 decimals for dollar coins, 4 from 1 up, 6 significant digits below 1. */
const bxNum = (v, id) => { const n = Number(v) || 0, L = S.lang === "fr" ? "fr-CA" : "en-US";
  return brC(id) === "usdc" || brC(id) === "usdt" || (brIsTok(id) && /USD/i.test(brSym(id))) ? n.toLocaleString(L, { maximumFractionDigits: 2 }) : Math.abs(n) >= 1 ? n.toLocaleString(L, { maximumFractionDigits: 4 }) : n.toLocaleString(L, { maximumSignificantDigits: 6 }); };
/** A coin amount for a list: 2 decimals from 1 up, 6 significant digits below. */
const bxShort = (v) => { const n = Number(v) || 0; return Math.abs(n) >= 1 ? n.toLocaleString(numLoc(), { maximumFractionDigits: 2 }) : n.toLocaleString(numLoc(), { maximumSignificantDigits: 6 }); };
/** The same rounding as bxNum, without thousands separators: for a field you can edit (749.75, not 749.753321). */
const bxPlain = (v, id) => { const n = Number(v) || 0; const usd = brC(id) === "usdc" || brC(id) === "usdt" || (brIsTok(id) && /USD/i.test(brSym(id)));
  return String(Number(usd ? n.toFixed(2) : Math.abs(n) >= 1 ? n.toFixed(4) : n.toPrecision(6))); };
/** A swap can be left once it's on its way (sent, now arriving or confirming): the pill keeps following it. */
const bxSent = (P) => !!P.sig || (P.mo ? P.mo.at >= P.mo.steps.findIndex((x) => x.k === "conf") : false);
// "New quote in N s": counts down to the quiet 25-second refresh, like other wallets.
setInterval(() => { const el = document.querySelector("#panel [data-qtimer]"), q = S.panel?.p === "bridge" ? S.panel.quote : null; if (el && q?.at) el.textContent = String(Math.max(0, 25 - Math.floor((Date.now() - q.at) / 1000))); }, 1000);
/** Which quote matches what's on screen: the same coins and amount. */
const brKey = (P) => `${P.fa}>${P.ta}:${P.amount}`;
/** Every coin Ecrin can swap to (LI.FI's verified tokens, grouped across networks): one file, loaded once, searched on this device. */
function coinIndex() {
  if (S.coinIx) return Promise.resolve(S.coinIx);
  // The website and the phone apps carry the list themselves (the apps have it built in); the extension reads it from the website.
  const own = /^https?:/.test(location.protocol) || !!globalThis.Capacitor?.isNativePlatform?.(), web = "https://ecrinprotocol.app/coins.json";
  const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return (S.coinIxP ||= (own ? get("/coins.json").catch(() => get(web)) : get(web))
    .then((d) => { S.coinIxFail = false; return (S.coinIx = Array.isArray(d?.coins) ? d.coins : []); }).catch(() => { S.coinIxP = null; S.coinIxFail = true; return []; }));
}
/** The networks a coin is on that this account can use: where you hold it, the networks whose own coin it is (ETH,
 *  USDC), and on mainnet every network the coin list knows for it. Best first: where you hold the most, then the usual order. */
function coinNets(u, name, held = []) {
  const U = String(u || "").toUpperCase(), ks = netKeys(), out = new Set(held.map((i) => i.k));
  for (const k of ks) if (U === "USDC" ? NETS[k].usdc : U === "USDT" ? NETS[k].usdt : NETS[k].unit === U) out.add(k);
  if (isMain() && S.coinIx && !["SOL", "ETH", "POL", "BNB", "AVAX", "TRX", "SUI", "BTC", "XRP", "HYPE"].includes(U)) {
    const nm = String(name || "").toLowerCase(), all = S.coinIx.filter((c) => c.s.toUpperCase() === U);
    const c = all.find((x) => x.n.toLowerCase() === nm) || all.sort((x, y) => Object.keys(y.on).length - Object.keys(x.on).length)[0];
    for (const k of Object.keys(c?.on || {})) if (ks.includes(k)) out.add(k);
  }
  const usd = (k) => held.filter((i) => i.k === k).reduce((a, i) => a + (i.usd || 0), 0);
  const own = { ARB: "arbm", OP: "opm", CAKE: "bnbm" }[U]; // a network's own token opens on that network first
  return [...out].sort((a, b) => usd(b) - usd(a) || (b === own) - (a === own) || ks.indexOf(a) - ks.indexOf(b));
}
/** The token you hold behind a search result: matched by contract through the coin list, never by its name alone; the biggest holding if it's on several networks. */
function heldListed(u, name) {
  if (!isMain() || !S.coinIx) return null;
  const U = String(u || "").toUpperCase(), nm = String(name || "").toLowerCase(), all = S.coinIx.filter((c) => c.s.toUpperCase() === U), c = all.find((x) => x.n.toLowerCase() === nm) || (all.length === 1 ? all[0] : null);
  if (!c || MAIN_UNITS().has(U)) return null;
  return (S.extra || []).filter((t) => !t.nft && c.on[t.k] && String(c.on[t.k][0]).toLowerCase() === String(t.mint).toLowerCase()).sort((a, b) => tokAmt(b) - tokAmt(a))[0] || null;
}
/** A listed token's contract on one mainnet network, from the coin list (ARB on Arbitrum); null when the network's own coin is meant or it isn't listed there. */
async function listedTok(u, name, k) {
  const U = String(u || "").toUpperCase(), N = NETS[k]; if (!N?.real || U === N.unit || U === "USDC") return null;
  if (U === "USDT" && k === "tronm") return "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"; // Tron isn't in the coin list
  const nm = String(name || "").toLowerCase(), all = (await coinIndex()).filter((c) => c.s.toUpperCase() === U && c.on[k]);
  const c = all.find((x) => x.n.toLowerCase() === nm) || all.sort((x, y) => Object.keys(y.on).length - Object.keys(x.on).length)[0];
  return c ? String(c.on[k][0]) : null;
}
// Coins people look for most, shown before you type.
const BX_POPULAR = ["WBTC", "LINK", "UNI", "AAVE", "PEPE", "ARB", "SHIB", "LDO", "ONDO", "CRV"];
/** The coins in the list whose symbol or name matches, best first: exact symbol, then starts with, then contains. */
const bxFind = (q) => {
  const out = [], x = q.toLowerCase();
  for (const c of S.coinIx || []) {
    const sy = c.s.toLowerCase(), nm = c.n.toLowerCase();
    const r = sy === x ? 0 : sy.startsWith(x) ? 1 : nm.startsWith(x) ? 2 : nm.includes(x) || (x.length > 2 && sy.includes(x)) ? 3 : -1;
    if (r >= 0 && Object.keys(c.on).some((k) => BR_TOKNETS.includes(k) && brNetOk(k))) out.push([r, c]);
  }
  return out.sort((a, b) => a[0] - b[0] || Object.keys(b[1].on).length - Object.keys(a[1].on).length).slice(0, 25).map((y) => y[1]);
};
/** The live search without Ecrin's server: DexScreener straight from the phone, one row per token (its most liquid market). */
const BX_DS = { ethereum: "ethm", base: "basem", arbitrum: "arbm", optimism: "opm", polygon: "polm", bsc: "bnbm", avalanche: "avaxm", solana: "solm", hyperevm: "hypem" };
async function bxDirect(q) {
  const r = await fetch("https://api.dexscreener.com/latest/dex/search?q=" + encodeURIComponent(q)); if (!r.ok) throw new Error("D" + r.status);
  const best = new Map();
  for (const p of (await r.json())?.pairs || []) {
    const net = BX_DS[p?.chainId], b = p?.baseToken; if (!net || !b?.address) continue;
    const key = `${net}:${String(b.address).toLowerCase()}`, liq = Number(p.liquidity?.usd) || 0, vol = Number(p.volume?.h24) || 0, was = best.get(key);
    const row = { net, address: String(b.address), symbol: String(b.symbol || "").slice(0, 12), name: String(b.name || "").slice(0, 40), price: Number(p.priceUsd) || null, liq, vol: vol + (was?.vol || 0), mcap: Math.max(Number(p.marketCap) || Number(p.fdv) || 0, was?.mcap || 0), icon: /^https:\/\//.test(p.info?.imageUrl || "") ? p.info.imageUrl : "" };
    if (!was || liq > was.liq) best.set(key, row); else { was.vol = row.vol; was.mcap = row.mcap; }
  }
  return [...best.values()].sort((a, b) => b.vol - a.vol || b.mcap - a.mcap || b.liq - a.liq).slice(0, 20);
}
/** Search as you type: the list on the device at once, then the live market search for everything else (one network each). */
function bxSearch(P) {
  if (!S.coinIx) coinIndex().then(() => { if (S.panel === P && P.pick) bxRedraw(P); });
  const q = String(P.q || "").trim(); clearTimeout(S.bxT);
  if (q.length < 2 || globalThis.ECRIN_DEMO || P.dxQ === q || P.pick === "from") { P.dxBusy = false; return; }
  P.dxBusy = true;
  S.bxT = setTimeout(async () => {
    let list = [], err = "";
    // Ecrin's search first (one quiet retry: the market data behind it is busy now and then); if Ecrin can't answer,
    // the phone asks the market data (DexScreener) itself, so a busy server never leaves the search empty.
    const ask = () => fetch("https://ecrinprotocol.app/api/tokens?" + new URLSearchParams({ q, chain: "all" })).then((r) => { if (!r.ok) throw new Error("E" + r.status); return r.json(); }).then((d) => d.tokens || []);
    const still = () => S.panel === P && String(P.q || "").trim() === q;
    try { list = await ask().catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => (still() ? ask() : []))); }
    catch (e) { const code = (x, c) => (new RegExp(`^${c}\\d+$`).test(x?.message || "") ? x.message : c + "N"); // the HTTP status, or N: no answer at all
      err = code(e, "E"); try { list = still() ? await bxDirect(q) : []; err = ""; } catch (e2) { err += " · " + code(e2, "D"); } }
    list = list.filter((t) => t.net && t.address && t.symbol);
    P.dxErr = err;
    if (S.panel !== P || String(P.q || "").trim() !== q) return;
    P.dx = list.map((t) => ({ s: String(t.symbol).slice(0, 12), n: String(t.name || t.symbol).slice(0, 40), l: t.icon || "", p: t.price || null, vol: t.vol || 0, mcap: t.mcap || 0, on: { [t.net]: [t.address, null] } }));
    P.dxQ = q; P.dxBusy = false; bxRedraw(P);
  }, 350);
}
const bxRedraw = (P) => { const fb = $("#panel .bx-fb"); if (fb) { fb.outerHTML = bxFilter(P, brAssets()); translate($("#panel .bx-top"), S.lang); } const el = $("#brlist"); if (el) { el.innerHTML = bxList(P, brAssets()); translate(el, S.lang); } };
/** Live prices for tokens (LI.FI), so amounts show their value. PX_ANS: tokens the price service has answered for (a price,
 *  or none known); the others are asked again, and until then the last price seen stays. */
const PX_ANS = new Set();
async function bxPrices(ids) {
  const want = [...new Set(ids)].filter((id) => brIsTok(id)).slice(0, 30); if (!want.length || globalThis.ECRIN_DEMO || !isMain()) return;
  try {
    const r = await fetch(`${BRIDGE.api}/price?ids=${encodeURIComponent(want.join(","))}`, { signal: AbortSignal.timeout?.(12_000) }); if (!r.ok) return; const d = await r.json(); if (!d.prices) return;
    for (const id of want) if (d.prices[id] != null || !d.missed) PX_ANS.add(id.toLowerCase());
    S.tokPx = { ...(S.tokPx || {}), ...d.prices };
    if (S.panel?.p === "bridge" && !S.panel.pick && S.panel.step === "form") patchPanel(); else if (S.screen === "home" && !S.panel && !S.scrubbing) render();
  } catch (_) {}
}
let pxSoon = null; const heldSoon = () => { clearTimeout(pxSoon); pxSoon = setTimeout(() => heldPrices(true), 120); };
/** The prices of every token you hold, in the Wallet and in your Safes. One that didn't come is asked for again. */
let pxAgain = null;
async function heldPrices(only, tries = 0) {
  if (!isMain() || globalThis.ECRIN_DEMO) return; const acct = ACCT, mode = S.mode;
  const inSafe = new Set((S.all || []).flatMap((r) => Object.keys((r.v || r.sv)?.toks || {}).map((ad) => logoKeyOf(r.k, ad))));
  const ids = [...heldToks()].filter(([key]) => !only || !PX_ANS.has(key)).sort((a, b) => inSafe.has(b[0]) - inSafe.has(a[0])).map(([, x]) => brTokId(x.k, x.ad)).filter((id) => brIsTok(id)); if (!ids.length) return;
  await Promise.all([0, 30, 60].map((i) => bxPrices(ids.slice(i, i + 30)))); if (S.mode !== mode || ACCT !== acct) return;
  saveSnapX(); loadTokCg().catch(() => {});
  if (tries < 4 && ids.some((id) => !PX_ANS.has(id.toLowerCase()))) { clearTimeout(pxAgain); pxAgain = setTimeout(() => { if (S.mode === mode && ACCT === acct) heldPrices(true, tries + 1); }, [2000, 5000, 15_000, 45_000][tries]); }
}
/** Tokens in your total whose price hasn't come yet (not the ones known to have none). */
const pxPending = (w) => (isMain() && !globalThis.ECRIN_DEMO ? [...w.items.filter((i) => i.tok && i.usd == null).map((i) => ({ sym: i.unit, id: logoKeyOf(i.k, tokAddrOf(i.a)) })),
  ...w.toks.filter((x) => x.usd == null && tokCounts(x.t)).map((x) => ({ sym: x.unit, id: logoKeyOf(x.k, x.t.mint) }))].filter((x) => BR_TOKNETS.includes(brK(x.id)) && brIsTok(brTokId(brK(x.id), brC(x.id))) && !PX_ANS.has(x.id)) : []);
/** A token's decimals, read from its network when the search didn't say. */
async function tokDec(k, addr) {
  const { dev } = await local.get("dev"), e = engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} });
  if (NETS[k].fam === "evm") return (await e.tokenInfo(addr)).dec;
  const r = await (k === SWAP_NET ? swapEng() : e).decimals?.(addr); return Number.isInteger(r) ? r : null;
}
/** The coin list in the picker: your coins first, then every other coin; search and network filter. */
/** The list changed in place (networks, or another filter): it comes in from the top. */
const bxIn = () => { const L = $("#brlist"); if (!L) return; L.scrollTop = 0; if (!pressReduced.matches) L.animate([{ opacity: 0.35, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" }); };
/** Picks a row: its check moves there at once, the sheet slides away, then the swap screen shows the new coin. */
function bxChoose(P, el, id) {
  if (P.choosing) return; P.choosing = true; const side = P.pick;
  el?.closest("#brlist")?.querySelectorAll(".arow.on").forEach((r) => { r.classList.remove("on"); r.querySelector(".acc-ok")?.remove(); });
  if (el) { el.classList.add("on"); if (!el.querySelector(".acc-ok")) el.insertAdjacentHTML("beforeend", `<span class="acc-ok">${I.check}</span>`); }
  closeSheet(() => { P.choosing = false; if (S.panel !== P || P.pick !== side) return; actions["br-set"]({ dataset: { k: side, v: id } }); });
}
/** Which coin this really is, whatever its network. Only addresses in Ecrin's checked list are put together: a token that
 *  just calls itself ETH or USDC stays on its own row, never inside the real one. */
const IX_AT = new WeakMap(), ixAt = (k, addr) => { const L = S.coinIx; if (!L) return null; let m = IX_AT.get(L);
  if (!m) { m = new Map(); for (const c of L) for (const [n, [a]] of Object.entries(c.on || {})) m.set(`${n}:${String(a).toLowerCase()}`, c); IX_AT.set(L, m); }
  return m.get(`${k}:${String(addr).toLowerCase()}`) || null; };
const ixKey = (c) => (/^(USDC|USDT)$/.test(c.s) ? c.s : `t:${c.s}:${c.n}`);
const bxKey = (id) => { if (!brIsTok(id)) return brSym(id); const c = ixAt(brK(id), brC(id)); return c ? ixKey(c) : id; };
/** The networks a coin can be used on, for the network list: to pay, those you hold it on; to get, every one. */
function bxOpts(P, side, all) {
  const cur = P[side === "from" ? "fa" : "ta"], other = P[side === "from" ? "ta" : "fa"], key = bxKey(cur), out = [], seen = new Set();
  for (const id of all) if (id === cur || (id !== other && bxKey(id) === key && (side === "to" || brHeld(id) > 0))) { out.push({ id, k: brK(id) }); seen.add(brK(id)); }
  if (side === "to") for (const c of S.coinIx || []) if (ixKey(c) === key) for (const [k, [a]] of Object.entries(c.on)) if (!seen.has(k) && BR_TOKNETS.includes(k) && brNetOk(k) && brTokId(k, a) !== other) { out.push({ c, k }); seen.add(k); }
  const near = side === "to" ? brK(other) : "", v = (x) => (x.id ? brHeld(x.id) : 0);
  return out.sort((a, b) => (b.k === near) - (a.k === near) || v(b) - v(a) || BR_ORDER.indexOf(a.k) - BR_ORDER.indexOf(b.k));
}
/** The network list of one coin, opened from the network button on the swap. */
function bxNetList(P, all) {
  const side = P.pick, cur = P[side === "from" ? "fa" : "ta"], near = side === "to" ? brK(P.fa) : ""; P.found = [];
  return `<section class="list bx-nl">${bxOpts(P, side, all).map((x) => { const on = x.id === cur, h = x.id ? brHeld(x.id) : 0, u = h * (x.id ? brPx(x.id) || 0 : 0); if (x.c) P.found.push({ c: x.c, k: x.k });
    return `<button class="arow${on ? " on" : ""}" ${x.id ? `data-act="br-id" data-v="${esc(x.id)}"` : `data-act="br-find" data-i="${P.found.length - 1}"`}>${coin(x.k)}<span class="ar-t"><b>${esc(NETS[x.k].name)}</b>${x.k === near ? `<small>Same network</small>` : ""}</span><span class="ar-r">${h > 0 ? `<b>${bxNum(h, x.id)}</b>${u ? `<small>${money(u)}</small>` : ""}` : ""}</span>${on ? `<span class="acc-ok">${I.check}</span>` : ""}</button>`; }).join("")}</section>`;
}
/** The networks you can swap on, those you hold coins on first; kept in the same order while the picker is open. */
function bxPnets(P, all) {
  if (P.pnets) return P.pnets;
  const usd = {}; for (const id of all) { const k = brK(id); usd[k] = (usd[k] || 0) + brHeld(id) * (brPx(id) || 0); }
  return (P.pnets = Object.assign([...new Set(all.map(brK))].sort((a, b) => (usd[b] > 0) - (usd[a] > 0) || usd[b] - usd[a] || BR_ORDER.indexOf(a) - BR_ORDER.indexOf(b)), { usd }));
}
const NETS_IC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>`;
/** One button beside the search: every network, or just one. It opens the list of networks in the same sheet. */
const bxFilter = (P, all) => (bxPnets(P, all).length < 2 ? "" : `<button class="bx-fb${P.pnet ? " on" : ""}" data-act="bx-fopen" aria-expanded="${!!P.fopen}" aria-label="Network: ${P.pnet ? esc(NETS[P.pnet].name) : "All networks"}">${P.pnet ? coin(P.pnet) : NETS_IC}<span>${P.pnet ? esc(NETS[P.pnet].name) : "Networks"}</span>${I.chev}</button>`);
const bxFilterList = (P, all) => { const f = P.pnet || "", nets = bxPnets(P, all), row = (v, ic, name, u) => `<button class="arow${f === v ? " on" : ""}" data-act="bx-net" data-v="${v}">${ic}<span class="ar-t"><b>${name}</b></span><span class="ar-r">${u > 0.004 ? `<b>${money(u)}</b>` : ""}</span>${f === v ? `<span class="acc-ok">${I.check}</span>` : ""}</button>`;
  return `<section class="list bx-nl">${row("", `<span class="bx-all">${NETS_IC}</span>`, "All networks", 0)}${nets.map((k) => row(k, coin(k), esc(NETS[k].name), nets.usd[k])).join("")}</section>`; };
/** The coin list in the picker: one row per coin, your coins first; the search and the network button apply. */
function bxList(P, all) {
  if (P.nsel) return bxNetList(P, all);
  if (P.fopen) return bxFilterList(P, all);
  const side = P.pick, q = String(P.q || "").trim().toLowerCase(), f = P.pnet || "", cur = P[side === "from" ? "fa" : "ta"], NF = f ? NETS[f]?.name || "" : "";
  const names = { USDC: "usd coin dollar", USDT: "tether dollar", ETH: "ether ethereum", SOL: "solana", BTC: "bitcoin", BNB: "binance bnb chain", POL: "polygon matic", AVAX: "avalanche", HYPE: "hyperliquid hyperevm", TRX: "tron", SUI: "sui" };
  const onNet = (k) => !f || k === f;
  const order = [...bxCoins(all).keys()];
  // a coin whose own name matches ranks above one that only sits on a matching network ("bit": Bitcoin before USDC on Arbitrum)
  const rows = all.filter((id) => onNet(brK(id))).map((id) => ({ id, held: brHeld(id), usd: brHeld(id) * (brPx(id) || 0),
    rank: !q ? 0 : `${brSym(id)} ${brGrp(id)} ${brIsTok(id) ? brT(id)?.name || "" : ""} ${names[brGrp(id)] || ""}`.toLowerCase().includes(q) ? 0 : NETS[brK(id)].name.toLowerCase().includes(q) ? 1 : 2 }))
    .filter((r) => r.rank < 2);
  const byCoin = (a, b) => a.rank - b.rank || order.indexOf(brGrp(a.id)) - order.indexOf(brGrp(b.id)) || BR_ORDER.indexOf(brK(a.id)) - BR_ORDER.indexOf(brK(b.id));
  // To get: the network you pay on comes first (one network: faster, cheaper), then where you hold the coin.
  const otherId = P[side === "from" ? "ta" : "fa"], near = side === "from" ? "" : brK(otherId);
  const best = (ids) => ids.find((x) => brK(x) === near && x !== otherId) || [...ids].sort((a, b) => brHeld(b) - brHeld(a)).find((x) => x !== otherId) || ids[0];
  // one row per coin: its total, and the network that suits this swap (the button on the swap changes it)
  const many = (l) => [...l.reduce((m, r) => { const g = bxKey(r.id); if (!m.has(g)) m.set(g, []); m.get(g).push(r); return m; }, new Map())].map(([key, l]) => { const ids = l.map((r) => r.id), id = ids.includes(cur) ? cur : best(ids);
    return { ...l.find((r) => r.id === id), key, ids, held: l.reduce((n, r) => n + r.held, 0), usd: l.reduce((n, r) => n + r.usd, 0), rank: Math.min(...l.map((r) => r.rank)) }; });
  const mine = many(rows.filter((r) => r.held > 0)).sort((a, b) => a.rank - b.rank || b.usd - a.usd || byCoin(a, b)), mineK = new Set(mine.map((r) => r.key));
  // what you pay with is what you hold; what you get can be any coin
  const rest = side === "from" ? [] : many(rows.filter((r) => !(r.held > 0) && !mineK.has(bxKey(r.id)))).sort(byCoin);
  const check = (on) => (on ? `<span class="acc-ok">${I.check}</span>` : "");
  const row = (r) => { const on = r.id === cur, px = brPx(r.id);
    const n = r.ids.length;
    return `<button class="arow${on ? " on" : ""}" data-act="br-id" data-v="${esc(r.id)}"><span class="cstack">${bxLogo(r.id)}${n > 1 ? "" : brMini(r.id)}</span><span class="ar-t"><b>${esc(brSym(r.id))}</b><small>${n > 1 ? `${n} networks` : esc(NETS[brK(r.id)].name)}</small></span><span class="ar-r">${r.held > 0 ? `<b>${bxNum(r.held, r.id)}</b>${r.usd ? `<small>${money(r.usd)}</small>` : ""}` : px ? `<b>${tokPx(px)}</b>` : ""}</span>${check(on)}</button>`; };
  // Every other coin (to get): the list on the device (its address on each network) and the live search (one network each).
  const seen = new Set(all.map((id) => id.toLowerCase())), ok = (k, a) => BR_TOKNETS.includes(k) && brNetOk(k) && onNet(k) && !seen.has(brTokId(k, a).toLowerCase());
  const split = (c) => Object.entries(c.on).filter(([k, [a]]) => ok(k, a)).sort(([x], [y]) => BR_ORDER.indexOf(x) - BR_ORDER.indexOf(y)).map(([k]) => ({ c, k }));
  const coins = side === "from" ? [] : q.length >= 2 ? bxFind(q) : !q && S.coinIx ? BX_POPULAR.map((y) => S.coinIx.find((c) => c.s === y)).filter(Boolean) : [];
  const shownK = new Set([...mineK, ...rest.map((r) => r.key)]);
  const listed = coins.filter((c) => !shownK.has(ixKey(c))).map((c) => { const ks = split(c); return ks.length ? { c, k: (ks.find((x) => x.k === near) || ks[0]).k, ks: ks.map((x) => x.k) } : null; }).filter(Boolean).slice(0, 40);
  const inList = new Set(coins.flatMap((c) => Object.entries(c.on).map(([k, [a]]) => `${k}:${String(a).toLowerCase()}`)));
  // A live result named like a verified coin (or one of yours) is a copy: the real one is already in the list above.
  const taken = new Set([...coins.flatMap((c) => [c.s.toUpperCase(), c.n.toUpperCase()]), ...rows.map((r) => brSym(r.id).toUpperCase()), ...(S.coinIx || []).filter((c) => Object.keys(c.on).length >= 3).flatMap((c) => [c.s.toUpperCase(), c.n.toUpperCase()])]);
  const live = side !== "from" && q.length >= 2 && P.dxQ === String(P.q || "").trim() ? (P.dx || []).filter((c) => !taken.has(c.s.toUpperCase()) && !taken.has(c.n.toUpperCase()) && !Object.entries(c.on).some(([k, [a]]) => inList.has(`${k}:${String(a).toLowerCase()}`))).flatMap(split).slice(0, 20) : [];
  P.found = [...listed, ...live];
  const frow = ({ c, k, ks }, i) => { const n = ks?.length || 1, img = safeImg(c.l || ""), id = brTokId(k, c.on[k][0]), on = id.toLowerCase() === String(cur).toLowerCase();
    const face = tokPic(k, c.on[k][0], c.s, img, "", "list");
    return `<button class="arow${on ? " on" : ""}" data-act="br-find" data-i="${i}"><span class="cstack">${face}${n > 1 ? "" : netMini("", k, c.on[k][0])}</span><span class="ar-t"><b>${esc(c.s)}</b><small>${n > 1 ? `${n} networks` : esc(NETS[k]?.name || "")}</small></span><span class="ar-r">${c.p ? `<b>${tokPx(c.p)}</b>` : ""}${tokStats(c.vol, c.mcap) ? `<small>${tokStats(c.vol, c.mcap)}</small>` : ""}</span>${check(on)}</button>`; };
  const H = (t) => `<div class="list-h"><b>${t}</b></div>`;
  const more = `${listed.length ? `${H(q ? "All coins" : f ? `Popular on ${esc(NF)}` : "Popular coins")}<section class="list">${listed.map((x, i) => frow(x, i)).join("")}</section>` : ""}${live.length ? `${H("More results")}<p class="fine pad bx-warn">Anyone can make a token with any name. Check the 24h volume: copies are rarely traded.</p><section class="list">${live.map((x, i) => frow(x, listed.length + i)).join("")}</section>` : ""}`;
  const busy = side !== "from" && q.length >= 2 && (P.dxBusy || (!globalThis.ECRIN_DEMO && P.dxQ !== String(P.q || "").trim())) ? `<p class="bx-none">Searching every network…</p>` : "";
  if (!mine.length && !rest.length && !P.found.length) {
    if (busy) return busy;
    if (!q) return `<p class="bx-none">${side === "from" ? (f ? `No coins on ${esc(NF)} yet.` : "No coins yet") : "No coin matches."}</p>`;
    if (side !== "from" && q.length >= 2 && !S.coinIx && !S.coinIxFail) return `<p class="bx-none">Searching every network…</p>`;
    if (side !== "from" && P.dxErr && P.dxQ === String(P.q || "").trim()) return `<p class="bx-none">Search is busy right now. Try again in a moment.<small class="bx-code">${esc(P.dxErr)}</small></p>`;
    return `<p class="bx-none">No coin matches "${esc(P.q || "")}"${f ? ` on ${esc(NF)}` : ""}.</p>`;
  }
  // the coins people swap to most, one tap each (the real ones: only dollar coins follow the network you pay on)
  const quick = side === "from" || q || f ? [] : ["USDC", "ETH", "SOL", "BTC", "USDT", "BNB"].filter((y) => y !== brGrp(otherId)).map((y) => {
    const ids = bxCoins(all).get(y) || [], id = ids.length ? best(ids) : "", c = !/^USD/.test(y) || (id && brK(id) === near) ? null : (S.coinIx || []).find((x) => x.s === y && x.on[near] && ok(near, x.on[near][0]));
    if (c) { P.found.push({ c, k: near }); return { i: P.found.length - 1, y, pic: `${tokPic(near, c.on[near][0], y, safeImg(c.l || ""), "", "list")}${netMini("", near, c.on[near][0])}`, k: near, on: brTokId(near, c.on[near][0]).toLowerCase() === String(cur).toLowerCase() }; }
    return id ? { id, y, pic: `${bxLogo(id)}${brMini(id)}`, k: brK(id), on: id === cur } : null; }).filter(Boolean).slice(0, 5);
  const qk = quick.length < 3 ? "" : `<div class="bx-qk">${quick.map((x) => `<button ${x.id ? `data-act="br-id" data-v="${esc(x.id)}"` : `data-act="br-find" data-i="${x.i}"`}${x.on ? ` class="on"` : ""} aria-label="${esc(x.y)}, ${esc(NETS[x.k].name)}"><span class="cstack">${x.pic}</span><b>${esc(x.y)}</b></button>`).join("")}</div>`;
  return `${qk}${mine.length ? `${H(f ? `Your coins on ${esc(NF)}` : "Your coins")}<section class="list">${mine.map(row).join("")}</section>` : ""}${rest.length ? `${H(mine.length ? "Other coins" : "Coins")}<section class="list">${rest.map(row).join("")}</section>` : ""}${more}${busy}`;
}
/** A token you swap to shows up in your wallet by itself: Solana lists every token; on Ethereum-style networks Ecrin follows it for you. */
async function followTok(id) {
  const k = brK(id), m = brT(id); if (!brIsTok(id) || NETS[k]?.fam !== "evm" || !m?.sym || globalThis.ECRIN_DEMO) return;
  const addr = brC(id), list = S.tokList?.[k] || []; if (list.some((t) => sameAddr(t.mint, addr))) return;
  S.tokList = { ...(S.tokList || {}), [k]: [...list, { mint: addr, symbol: m.sym, name: m.name || m.sym, dec: m.dec }] }; await local.set({ tokList: S.tokList }).catch(() => {});
}
async function bridgeNow() {
  const P = S.panel; if (!P?.quote || P.p !== "bridge" || P.step === "sending") return;
  if (brGasShort(P.fa, P.amount)) { P.step = "form"; return renderPanel(); }
  if (S.upd?.must) return toast("A security update is required before you can swap. Update Ecrin Wallet first.", "err");
  const fa = P.fa, ta = P.ta, from = brK(fa), to = brK(ta), cross = from !== to, coinK = brC(fa), unit = brSym(fa), tunit = brSym(ta), amount = P.amount, raw = brRaw(P);
  const usd = brPx(fa) ? Number(amount) * brPx(fa) : null, outN = fromRaw(P.quote.toAmount, brDec(ta));
  const lim = await limitCheck(usd); if (lim) { P.step = "form"; renderPanel(); return toast(lim, "err"); }
  P.rateTxt = Number(amount) > 0 ? `1 ${unit} ≈ ${(outN / Number(amount)).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { maximumSignificantDigits: 5 })} ${tunit}` : ""; P.feesUSD = (P.quote.feesUSD || 0) + (P.quote.gasUSD || 0); P.got = null; P.link = null;
  clearTimeout(S.brRe); Object.assign(P, { step: "sending", sig: null, pick: null, err: null, late: false, partial: false, refunded: false, sealDone: false }); let gone = false;
  motionStart(P, [{ k: "sign", run: "Signing on this device", ok: "Signed on this device" }, { k: "sent", run: `Sending on ${NETS[from].name}`, ok: `Sent on ${NETS[from].name}` },
    { k: "conf", run: cross ? `Arriving on ${NETS[to].name}` : "Swapping", ok: cross ? `Arrived on ${NETS[to].name}` : "Swapped" }]);
  ntName(P, cross ? "cross" : "swap", numShow(amount), unit, from, cross ? `${tunit} arrived on ${NETS[to].name}` : tunit);
  renderPanel();
  const here = () => S.panel === P;
  try {
    const { dev } = await local.get("dev"), e = engine({ web3, ethers, acct: ACCT, net: from, dev: dev || {} });
    let d, sig;
    if (globalThis.ECRIN_DEMO) { d = { ...P.quote, bridge: "demo" }; sig = await e.bridgeSend({ demo: true, asset: coinK === "native" ? "native" : "usdc", units: coinK === "native" ? Number(amount) * BASE : Number(amount) * USDC_BASE }); }
    else {
      // A fresh quote for the transaction itself (prices move), with the same checks.
      const r = await fetch(`${BRIDGE.api}/quote?` + new URLSearchParams({ from, to, fromCoin: coinK, toCoin: brC(ta), amount: String(raw), fromAddress: brAddr(from), toAddress: brAddr(to) }), { cache: "no-store" });
      d = await r.json().catch(() => ({})); if (!r.ok || !d.tx) { const g = d.code === "BALANCE" || GAS_RE.test(d.error || ""); throw Object.assign(new Error(g ? gasText(from) : d.error || "LI.FI couldn't build this swap. Try again."), g ? { gas: { short: true, need: brFee(fa), have: brHeld(`${from}:native`) } } : {}); }
      if (BigInt(d.fromAmount) !== raw) throw new Error("The swap quote changed the amount. Ecrin refused it.");
      if (d.toAmountMin && P.quote.toAmount && BigInt(d.toAmountMin) < (BigInt(P.quote.toAmount) * 97n) / 100n) throw new Error("The price moved more than 3% since your review. Check the new price and try again.");
      sig = await e.bridgeSend({ tx: d.tx, approval: d.approval, fromToken: d.fromToken, fromAmount: d.fromAmount });
    }
    gone = true; P.sig = typeof sig === "string" ? sig : P.sig; motionStep(P, "conf");
    followTok(ta);
    S.lastTx = Date.now(); haptic("success");
    await logActivity({ t: "bridge", k: from, to: NETS[to].name, toK: to, got: Number(outN.toPrecision(6)), a: coinK === "usdc" ? "usdc" : "native", n: coinK === "usdc" ? Number(amount) * USDC_BASE : 0, sym: unit, toSym: tunit, amt: amount, sig: P.sig || null });
    if (usd != null) await countSpend(usd);
    refresh().then(() => { loadActivity(); loadAll(); });
    const finish = (got, link) => {
      if (got != null) P.got = fromRaw(got, brDec(ta)); P.link = link || null; motionEnd(P); P.step = "done"; haptic("success");
      if (here()) renderPanel(); else txNote(P, "ok");
      loadAll(); refresh();
    };
    const lost = (why, back, link) => { txEvents.sent = null; Object.assign(P, { step: "failed", mo: null, err: why, refunded: back, link: link || null }); if (here()) renderPanel(); else { txNote(P, "off"); toast(why, back ? "warn" : "err"); } loadAll(); refresh(); };
    if (globalThis.ECRIN_DEMO) { await new Promise((r) => setTimeout(r, 2500)); return finish(d.toAmount, null); }
    // Follow it until it lands (across networks this is where the bridge works).
    for (let i = 0; i < 90; i++) {
      await new Promise((r) => setTimeout(r, i < 6 ? 5000 : 15000));
      const t = await fetch(`${BRIDGE.api}/track?` + new URLSearchParams({ tx: String(sig), from: String(d.fromChain), to: String(d.toChain), bridge: d.bridge || "" }), { cache: "no-store" }).then((x) => x.json()).catch(() => ({}));
      // "Done" at LI.FI can also mean refunded, or finished with another coin: neither is the swap you asked for.
      if (t.status === "DONE" && t.substatus === "REFUNDED") return lost(`LI.FI couldn't complete it and sent your ${unit} back.`, true, t.link);
      if (t.status === "DONE") { P.partial = t.substatus === "PARTIAL"; return finish(P.partial ? null : t.got, t.link); }
      if (t.status === "FAILED") return lost(cross ? `LI.FI couldn't complete it. It refunds your ${unit}, usually on ${NETS[from].name}.` : `Your ${unit} stayed in your Wallet. Only the network fee was spent.`, false, t.link);
      txNote(P, "run", cross ? { title: `Arriving on ${NETS[to].name}` } : {});
    }
    P.late = true; if (here()) patchPanel(); else txNote(P, "warn", { title: cross ? `Still on its way to ${NETS[to].name}` : "Still waiting for confirmation", detail: "Check Activity in a few minutes" });
  } catch (err) {
    // Once anything reached the network, never say "nothing was swapped" and never offer the same swap again.
    console.warn(err); txEvents.sent = null; P.mo = null; const maybe = gone || !!P.sig;
    // Fees jumped since the check: back to the form, which says what's missing. Nothing was swapped.
    if (!maybe && err.gas && P.quote) { P.step = "form"; P.quote = { ...P.quote, key: brKey(P), chk: err.gas }; P.feeSeen = { k: from, need: err.gas.need * 1.15 }; if (here()) { renderPanel(); return toast("The network fee went up, so nothing was swapped.", "warn"); } txNote(P, "off"); return toast(err.message, "err"); }
    P.step = maybe ? "unknown" : "declined"; P.err = errText(err, brK(P.fa));
    if (here()) renderPanel(); else { txNote(P, "off"); toast(maybe ? "Checking status: this swap may still go through. Don't make it again." : P.err, maybe ? "warn" : "err"); }
    if (maybe) refresh().then(() => { loadActivity(); loadAll(); });
  }
}

/* ------------------------------------------------------------------ coin first: pick a coin, Ecrin picks the network */
function fromRow() {
  const P = S.panel, N = NETS[S.net], a = P.asset || "native";
  return `<button class="from" data-act="pick-coin">${coinOn(a)}<span><b>${esc(unitOfA(a))}</b><small>on ${N.name}</small></span>${I.chev}</button>`;
}
/** Opening a Bitcoin or XRP Safe: how its three keys work, the recovery words (shown once, then checked), the waiting
 *  time, and for XRP the three steps on the ledger. The words live only in this panel and are dropped once checked. */
const coName = (k) => (NETS[k].fam === "btc" ? "Bitcoin" : "XRP");
function cosafeView() {
  const P = S.panel, k = P.k || S.net, N = NETS[k], nm = coName(k), title = `${nm} Safe`, st = P.cs || "intro";
  const err = P.err ? `<p class="co-err" role="alert">${esc(P.err)}</p>` : "";
  if (st === "intro") return `${phead(title)}<div class="co pad-x">
    <div class="co-keys" aria-hidden="true"><svg viewBox="0 0 316 200" preserveAspectRatio="none"><path d="M128 25 L66 110 M188 25 L250 110 M90 141 H226"/></svg>
      <div class="co-k" style="left:50%;top:0"><i><svg viewBox="0 0 24 24"><rect x="3.5" y="6.5" width="17" height="12.5" rx="3"/><path d="M15.5 12.75h2M6.5 6.5l8.5-2.5 1 2.5"/></svg></i><b>Your wallet</b><small>signs every move</small></div>
      <div class="co-k" style="left:18%;top:116px"><i><svg viewBox="0 0 24 24"><path d="M12 3.5l7 8.5-7 8.5-7-8.5z"/><path d="M12 9.2l2.3 2.8-2.3 2.8-2.3-2.8z" fill="currentColor" stroke="none"/></svg></i><b>Ecrin</b><small>Keeps the wait</small></div>
      <div class="co-k" style="left:82%;top:116px"><i><svg viewBox="0 0 24 24"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/></svg></i><b>Recovery key</b><small>12 words, on paper</small></div></div>
    <h2 class="co-h">Any two keys move it</h2>
    <div class="co-pts"><p>You and Ecrin: withdrawals leave after your wait, and you can cancel them the whole time.</p><p>You and your recovery key: you can always move your ${N.fam === "btc" ? "bitcoin" : "XRP"}, even without Ecrin.</p><p>Ecrin alone, or a thief alone, can never move it.</p></div>
    <p class="fine co-fine">Not audited. Use small amounts while it's new.</p></div>
    <div class="pfoot snd-foot"><button class="btn primary xl" data-act="co-step" data-s="words">Continue</button></div>`;
  if (st === "words") return `${phead("Recovery key")}<div class="co pad-x">
    <h2 class="co-h">Write these 12 words down</h2>
    <p class="sub co-c">They're your Safe's spare key, separate from your Wallet's words. Ecrin never sees them, and they won't be shown again.</p>
    ${wordsTag("cosafe", N.fam === "btc" ? "Bitcoin Safe" : "XRP Safe")}<div class="co-words k-cosafe">${(() => { const w = P.words.split(" "); return [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11].map((i) => `<span><em>${i + 1}</em>${w[i]}</span>`).join(""); })()}</div>
    <button class="co-chk${P.ok ? " on" : ""}" data-act="co-chk" role="checkbox" aria-checked="${!!P.ok}"><i>${P.ok ? I.check : ""}</i><span>I wrote them on paper and keep them away from this device.</span></button>
    <button class="co-link" data-act="co-step" data-s="enter">I already have Safe recovery words</button></div>
    <div class="pfoot snd-foot"><button class="btn primary xl" data-act="co-step" data-s="quiz" ${P.ok ? "" : "disabled"}>Next: check two words</button></div>`;
  if (st === "quiz") return `${phead("Check two words")}<div class="co pad-x">
    <p class="sub co-c">Type two of your words, so you know they're written down right.</p>
    <div class="stack">${P.q.map((i) => `<label class="fld"><span>Word ${i + 1}</span><input data-co-q="${i}" value="${esc(P.qv?.[i] || "")}" autocapitalize="off" autocomplete="off" spellcheck="false"/></label>`).join("")}</div>${err}
    <button class="co-link" data-act="co-step" data-s="words">See the words again</button></div>
    <div class="pfoot"><button class="btn primary xl" data-act="co-quiz">Continue</button></div>`;
  if (st === "enter") return `${phead("Recovery key")}<div class="co pad-x">
    <p class="sub co-c">Type the 12 words of the recovery key you already use for an Ecrin Safe. They stay on this device.</p>
    <label class="fld"><span>12 words, in order</span><textarea data-co-w rows="4" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>${err}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="co-enter">Continue</button></div>`;
  if (st === "kind") { const kd = P.kind || "strong";
    return `${phead(title)}<div class="co pad-x">
    <div class="cd-top">${openCard(kd)}</div>${waitPick("co-kind", kd)}
    <p class="sub co-c">Making the wait longer later applies at once; making it shorter waits a week.</p>
    ${N.fam === "xrp" ? `<p class="fine co-fine">Opening moves about 1.3 XRP into the Safe: 1.2 XRP stays there for good (the XRP Ledger's reserve for an account and its keys).</p>` : ""}${err}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="co-open">Open my Safe</button></div>`; }
  // opening
  const at = P.at || 0, steps = N.fam === "xrp" ? [["Safe account created", "1.2 XRP stays there for good: the XRP Ledger's reserve."], ["Adding the three keys", "Your wallet, Ecrin and your recovery key; any two."], ["Switching off the Safe's own key", "After this, only two of the three keys can move it."]] : [["Opening your Safe", "Its address comes from your three keys."]];
  return `${phead(title)}<div class="co pad-x">
    <div class="cd-top">${openCard(P.kind || "strong", true)}</div>
    <h2 class="co-h">Setting up your Safe</h2>
    <div class="co-steps" role="status">${steps.map(([b, sm], i) => `<div class="co-st ${i < at ? "d" : i === at ? "w" : "n"}"><i>${i < at ? I.check : ""}</i><span><b>${b}</b><small>${sm}</small></span></div>`).join("")}</div>
    <p class="fine co-fine">${N.fam === "xrp" ? "About 10 seconds. Keep the app open." : "A moment."}</p></div>`;
}
/** Safe settings → Recovery key: what the 12 words can do. They're typed here, used on this device, and forgotten. */
function corecView() {
  const P = S.panel, rows = openVaults().filter((r) => isCo(r.k));
  if (!S.all) return `${phead("Recovery key")}<div class="ap-card ap-load"><span class="sk">&nbsp;</span></div>`;
  if (!rows.length) return `${phead("Recovery key")}<p class="sub pad">Open a Bitcoin or XRP Safe first.</p>`;
  const k = P.k && rows.some((r) => r.k === P.k) ? P.k : (rows.find((r) => r.k === S.net) || rows[0]).k, r = rows.find((x) => x.k === k), N = NETS[k];
  const chips = rows.length > 1 ? `<div class="co-nets">${rows.map((x) => `<button class="chip${x.k === k ? " on" : ""}" data-act="co-net" data-n="${x.k}">${coName(x.k)}</button>`).join("")}</div>` : "";
  const err = P.err ? `<p class="co-err" role="alert">${esc(P.err)}</p>` : "", ok = P.msg ? `<p class="co-ok" role="status">${esc(P.msg)}</p>` : "";
  const words = `<label class="fld"><span>Your 12 recovery words</span><textarea data-co-w rows="4" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>`;
  if (P.mode === "release") { const ws = r.v.main.withdrawals || [], pick = ws.find((w) => String(w.id) === String(P.wid)) || ws[0];
    return `${phead("Release a withdrawal")}<div class="co pad-x">${chips}
      ${ws.length ? `<p class="sub co-c">Your recovery key and Ecrin send a waiting withdrawal now, instead of after the wait.</p>
        <div class="co-ws">${ws.map((w) => `<button class="co-w${w === pick ? " on" : ""}" data-act="co-wid" data-id="${w.id}"><b>${amt(w.amount, "native")} ${N.unit}</b><small>to ${esc(short(String(w.dest)))}</small></button>`).join("")}</div>${words}${err}${ok}</div>
        <div class="pfoot"><button class="btn primary xl" data-act="co-run" data-m="release" data-id="${pick.id}" ${P.busy ? "disabled" : ""}>${P.busy ? "Releasing…" : "Release now"}</button></div>`
      : `<p class="sub co-c">No withdrawal is waiting in your ${coName(k)} Safe.</p>${ok}</div>`}`; }
  if (P.mode === "rescue") return `${phead("Move to a new Safe")}<div class="co pad-x">${chips}
    <p class="sub co-c">For a lost or stolen phone. On your new wallet, open a ${coName(k)} Safe with the same recovery words, then come here: everything in your old Safe moves into this one. It waits 7 days, so a stolen paper alone can't empty a Safe at once. Then type your words here again to finish.</p>${words}${err}${ok}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="co-run" data-m="rescue" ${P.busy ? "disabled" : ""}>${P.busy ? "Moving…" : "Move here"}</button></div>`;
  if (P.mode === "check") return `${phead("Check my recovery key")}<div class="co pad-x">${chips}
    <p class="sub co-c">Type your words to see they're this Safe's recovery key.</p>${words}${err}${ok}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="co-run" data-m="check" ${P.busy ? "disabled" : ""}>Check</button></div>`;
  const item = (m, ic, b, sm) => `<button class="srow co-row" data-act="co-mode" data-m="${m}"><span>${ic}<span class="co-rt"><b>${b}</b><small>${sm}</small></span></span><span class="sv">${I.arrow}</span></button>`;
  return `${phead("Recovery key")}<div class="co pad-x">${chips}
    <p class="sub co-c">For when this phone is lost or stolen, or Ecrin isn't there. You'll type your 12 words on this screen; they stay on this device.</p>
    <div class="sets">${item("release", I.send, "Release a waiting withdrawal", "Now, instead of after the wait")}${item("rescue", `<svg viewBox="0 0 24 24"><path d="M12 3.5l7 8.5-7 8.5-7-8.5z"/><path d="M12 9.2l2.3 2.8-2.3 2.8-2.3-2.8z"/></svg>`, "Move everything to a new Safe", "For a lost or stolen phone")}${item("check", I.words, "Check my recovery key", "Type the words to see they match")}</div>
    ${ok}<p class="fine co-fine">If Ecrin ever stops, your Wallet and your recovery key can still move everything, with no wait.</p></div>`;
}
/** Enough of a coin to show up as more than zero. */
const hasSome = (i) => i.chq >= 0.5 / 10 ** i.dec;
/** The Wallet's other tokens Send can offer (all: likely spam too). */
const sendToks = (all) => (S.extra || []).filter((t) => !t.nft && netKeys().includes(t.k) && BigInt(t.raw || 0) > 0n && (all || !tokHidden(t)));
function pickView() {
  const P = S.panel, w = worth(), need = P.back === "withdraw" ? "sav" : P.back === "receive" ? null : "chq";
  // Protect only offers coins on networks where a Safe can live (the Safe program or contract is deployed there).
  let list = need ? w.items.filter((i) => i[need] > 0 && (P.back !== "send" || hasSome(i)) && (P.back !== "protect" || (i.tok ? tokSafeOk(i.k, tokAddrOf(i.a)) : canSafe(i.k)))) : [];
  // Protect: every token the Wallet holds that a Safe can take, likely spam behind "Show all tokens".
  let hiddenTok = 0;
  if (P.back === "protect" || P.back === "send") {
    const have = new Set(list.filter((i) => i.tok).map((i) => `${i.k}:${i.a}`));
    for (const t of S.extra || []) {
      const a = `tok:${String(t.mint).toLowerCase()}`;
      if (t.nft || have.has(`${t.k}:${a}`) || !(BigInt(t.raw || 0) > 0n) || (P.back === "send" ? !netKeys().includes(t.k) : !tokSafeOk(t.k, t.mint))) continue;
      if (tokHidden(t) && !P.showAllTok) { hiddenTok++; continue; }
      const px = tokUsd(a, t.k), n = tokAmt(t), m = tokMeta(t.k, t.mint), u = MAIN_UNITS().has(m.sym.toUpperCase()) ? `${m.sym}·${String(t.mint).slice(2, 6).toLowerCase()}` : m.sym;
      list.push({ k: t.k, a, coin: tokKey(t.k, a), unit: u, name: m.name, net: nname(NETS[t.k]), real: !!NETS[t.k].real, chq: n, sav: 0, usd: px != null ? n * px : null, dec: 4, tok: true });
    }
  }
  if (!need) list = netKeys().map((k) => NETS[k]).flatMap((N) => [{ k: N.key, a: "native", unit: N.unit, name: COIN_NAME[N.unit] || N.unit, net: nname(N), coin: N.key }, ...(N.usdc ? [{ k: N.key, a: "usdc", unit: "USDC", name: "USD Coin", net: nname(N), coin: "usdc" }] : [])]);
  // Each coin shows once (ETH, USDC…). A coin on several networks opens its networks when tapped, and you pick where:
  // a transaction lives on one network. With balances, the row shows the total and the fullest network comes first.
  const groups = [];
  for (const i of list) { const g = i.tok ? `${i.k}:${i.a}` : i.a === "usdc" ? "USDC" : i.unit; let G = groups.find((x) => x.g === g); if (!G) groups.push((G = { g, items: [] })); G.items.push(i); }
  const amt = (x) => (need ? x[need] || 0 : 0);
  list = groups.map(({ g, items }) => {
    if (items.length === 1) return items[0];
    const nets = need ? [...items].sort((x, y) => amt(y) - amt(x)) : items, tot = (k) => items.reduce((t, i) => t + (i[k] || 0), 0);
    const face = g === "USDC" ? "usdc" : (items.find((i) => NETS[i.k].name === COIN_NAME[g]) || items[0]).coin;
    return { ...items[0], coin: face, k: face, chq: tot("chq"), sav: tot("sav"), usd: need ? tot("usd") : null, net: `${items.length} networks`, merged: g, nets };
  });
  const n = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d });
  return `${phead({ send: "Send which coin?", protect: "Protect which coin?", withdraw: "Withdraw which coin?", receive: "Receive which coin?", payreq: "Request which coin?" }[P.back] || "Choose a coin")}
    <section class="list">${list.length ? list.map((i) => {
      const right = (x) => (need ? `<span class="ar-r"><b>${mask(n(x[need], x.dec))} ${esc(x.unit)}</b><small>${x.usd != null ? mask(money(x.usd * (x[need] / ((x.chq + x.sav) || 1)))) : ""}</small></span>` : "");
      if (i.merged) { const isOpen = P.openG === i.merged; return `<button class="arow pk-u${isOpen ? " open" : ""}" data-act="pick-grp" data-g="${i.merged}" aria-expanded="${isOpen}"><span class="cstack">${coin(i.coin)}</span><span class="ar-t"><b>${i.name}</b><small>${i.net}</small></span>${right(i)}</button>
        ${isOpen ? `<div class="pk-nets">${i.nets.map((x, j) => `<button class="arow sub" data-act="pick-go" data-n="${x.k}" data-a="${x.a}" data-p="${P.back}"><span class="cstack">${coin(x.k)}</span><span class="ar-t"><b>on ${x.net}</b><small>${need && j === 0 && amt(x) > 0 ? "most here" : "&nbsp;"}</small></span>${right(x)}</button>`).join("")}</div>` : ""}`; }
      return `<button class="arow" data-act="pick-go" data-n="${i.k}" data-a="${i.a}" data-p="${P.back}"><span class="cstack">${coin(i.coin)}${netMini(i.coin, i.k, i.tok ? tokAddrOf(i.a) : "")}</span>
      <span class="ar-t"><b>${esc(i.name)}${P.back === "protect" && isCo(i.k) ? ` <em class="co-tag">2 of 3 keys</em>` : ""}</b><small>${i.net}</small></span>${right(i)}</button>`; }).join("") : `<div class="empty">${I.recv}<b>Nothing here yet</b><span>${need === "sav" ? "Your Safe is empty." : isMain() ? "Use Receive to add some." : "Use Receive to get free test coins."}</span></div>`}</section>
    ${hiddenTok ? `<button class="link center pk-all" data-act="pick-all-tok">Show all tokens (${hiddenTok} hidden as likely spam)</button>` : ""}`;
}

/* ------------------------------------------------------------------ the token page */
const ABOUT = {
  SOL: "Solana is a fast, low-cost blockchain used for payments, trading and apps. SOL pays the network fees and can be staked to help secure the network.",
  ETH: "Ether is the coin of Ethereum, the largest network for smart contracts. It pays the fees on Ethereum and on its faster networks such as Base, Arbitrum and Optimism.",
  POL: "POL is the coin of Polygon, a network with low fees that runs the same apps as Ethereum. It pays the fees on Polygon and secures the network.",
  USDC: "USD Coin is a digital dollar issued by Circle. Each USDC is backed by cash and short-term US government bonds, so its price stays close to $1.",
};
function paBlock(P, px) {
  if (S.pxAl === undefined) { S.pxAl = []; paLoad().then(() => { if (S.panel?.p === "tok") patchPanel(); }); }
  const mine = (S.pxAl || []).filter((a) => a.cg === P.cg), f = (n) => { const t = Number(n).toLocaleString(numLoc(), { maximumFractionDigits: n >= 100 ? 0 : n >= 1 ? 2 : 6 }); return S.lang === "fr" ? `${t}\u00a0$` : `$${t}`; };
  const dir = P.paDir || "above", def = px * (dir === "above" ? 1.05 : 0.95), dp = px >= 100 ? 0 : px >= 1 ? 2 : 4;
  return `<div class="tk-pa${P.paOpen ? " open" : ""}">
    <button class="srow" data-act="pa-open"><span>${I.bell}Price alert</span><span class="sv">${mine.length ? `${mine.length} on` : ""} ${I.arrow}</span></button>
    ${P.paOpen ? `<div class="pa-form">
      <div class="seg pa-seg"><button data-act="pa-dir" data-v="above" class="${dir === "above" ? "on" : ""}">Goes above</button><button data-act="pa-dir" data-v="below" class="${dir === "below" ? "on" : ""}">Goes below</button></div>
      <label class="fld pa-in"><span>Price in US dollars · now ${f(px)}</span><input data-pa-price inputmode="decimal" value="${esc(numShow(P.paPrice ?? def.toFixed(dp)))}" autocomplete="off"/></label>
      <button class="btn primary" data-act="pa-set" ${P.paBusy ? "disabled" : ""}>${P.paBusy ? `<i class="spin"></i>` : ""}Notify me</button>
      ${mine.length ? `<div class="pa-list">${mine.map((a) => `<div class="pa-row"><span>${a.dir === "above" ? "Above" : "Below"} <b>${f(a.price)}</b></span><button class="ib sm" data-act="pa-del" data-dir="${a.dir}" data-price="${a.price}" aria-label="Remove this alert">${I.x || "×"}</button></div>`).join("")}</div>` : ""}
      <p class="fine">One notification when it happens, even with Ecrin closed. Prices are checked every 5 minutes.</p>
    </div>` : ""}
  </div>`;
}
/** A token you hold that isn't one of the main coins: its page, found by its contract (logo, chart, price, market data). */
async function openTokPage(t) {
  const ix = S.coinIx || (await coinIndex().catch(() => [])), lc = String(t.mint).toLowerCase();
  const c = ix.find((x) => String(x.on?.[t.k]?.[0] || "").toLowerCase() === lc);
  openPanel("tok", { u: String(t.symbol || c?.s || "?").slice(0, 12), n: t.k, name: c?.n || tokName(t), thumb: c?.l || S.nftMeta?.[t.mint]?.img || null, x: { k: t.k, mint: String(t.mint) } });
  const P = S.panel;
  if (!NETS[t.k]?.real) { P.noMkt = true; return renderPanel(); } // test networks: no market, no price to look up
  try {
    const j = await getJSON(`https://ecrinprotocol.app/api/coin-by-contract?net=${t.k}&addr=${encodeURIComponent(t.mint)}`);
    if (S.panel !== P) return;
    if (!j?.found || !/^[a-z0-9-]+$/.test(j.id || "")) { if (tokUsd(`tok:${String(t.mint).toLowerCase()}`, t.k) == null) { P.noPx = true; renderPanel(); } return; }
    P.cg = j.id; P.thumb ||= j.image; P.about = j.about || "";
    if (j.image && safeImg(j.image)) { S.tokLogos = { ...(S.tokLogos || {}), [`${t.k}:${String(t.mint).toLowerCase()}`]: safeImg(j.image) }; local.set({ tokLogos: S.tokLogos }); }
    S.prices[j.id] = { ...(S.prices[j.id] || {}), ...(j.usd != null ? { usd: j.usd } : {}), usd_24h_change: j.usd_24h_change, usd_market_cap: j.usd_market_cap, usd_24h_vol: j.usd_24h_vol };
    renderPanel();
    if ((await loadSeriesFor(j.id)) && S.panel === P) renderPanel();
  } catch (_) {}
}
function tokenView() {
  const P = S.panel, w = worth(), lc = (x) => String(x).toLowerCase();
  // A token outside the main coins (P.x): its Wallet part (from the wallet's tokens) and its Safe part (from the Safe).
  const xa = P.x ? `tok:${lc(P.x.mint)}` : null, xt = P.x && (S.extra || []).find((t) => t.k === P.x.k && lc(t.mint) === lc(P.x.mint));
  const xpx = P.x ? S.prices[P.cg]?.usd ?? tokUsd(xa, P.x.k) : null, xi = P.x ? w.items.find((i) => i.k === P.x.k && i.a === xa) : null;
  const list = P.x ? (xi ? [{ ...xi, usd: xpx != null ? (xi.chq + xi.sav) * xpx : null, dec: 6 }] : xt ? [{ k: xt.k, a: xa, unit: P.u, name: P.name, chq: tokAmt(xt), sav: 0, stk: 0, usd: xpx != null ? tokAmt(xt) * xpx : null, dec: 6 }] : []) : w.items.filter((i) => i.unit === P.u), f = list[0];
  const name = f?.name || P.name || COIN_NAME[P.u] || P.u, pr = P.u === "USDC" ? { usd: 1 } : P.x ? { ...(S.prices[P.cg] || {}), usd: xpx } : S.prices[P.cg] || (P.u === "USDT" ? { usd: 1 } : {}), px = pr.usd;
  const tot = list.reduce((a, i) => ({ amt: a.amt + i.chq + i.sav, chq: a.chq + i.chq, sav: a.sav + i.sav, stk: a.stk + (i.stk || 0), usd: a.usd + (i.usd || 0) }), { amt: 0, chq: 0, sav: 0, stk: 0, usd: 0 }), dec = f?.dec ?? 4;
  const n = (v, d) => v.toLocaleString(numLoc(), { maximumFractionDigits: d }), big = (v) => (v >= 1e6 ? money(v, { notation: "compact", maximumFractionDigits: v >= 1e9 ? 2 : 1 }) : money(v));
  // Price history for the range: the change shown is over that range, like the home chart.
  const h = P.cg ? S.series[`${P.cg}:${S.range}`] : null, W = 328, H = 110;
  const v = P.u === "USDC" ? Array(40).fill(1) : h ? h.pts.filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 72)) === 0).map((x) => x[1]) : null;
  const tl = P.u === "USDC" ? null : h ? h.pts.filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 72)) === 0).map((x) => x[0]) : null;
  let chart = `<div class="tk-chart"><div class="ch-sk"></div></div>`, dd = 0, pc = 0;
  // the line always ends at the price shown above it
  if (v && tl && px != null && P.u !== "USDC") { v.push(px); tl.push(Date.now()); }
  if (v) {
    // Headroom above the highest point and below the lowest, and a light moving average so one spike never looks clipped.
    const sm = v.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(v.length - 1, i + 2); let t = 0; for (let j = a; j <= b; j++) t += v[j]; return t / (b - a + 1); }); sm[0] = v[0]; sm[sm.length - 1] = v[v.length - 1];
    const XR = W - 16, lo = Math.min(...sm), hi = Math.max(...sm), sp = hi - lo || 1, xy = sm.map((y, i) => [(i / (sm.length - 1)) * XR, 18 + (1 - (y - lo) / sp) * (H - 30)]);
    let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
    for (let i = 0; i < xy.length - 1; i++) { const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2; d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; }
    dd = v[v.length - 1] - v[0]; pc = (dd / (v[0] || 1)) * 100;
    S.tkChart = { v, tl, xy, W, H };
    // Draws left to right each time a coin (or a range) opens; a refresh mid-draw carries on where it was instead of cutting it.
    const dk = `${P.u}:${S.range}`; if (S.tkDrawKey !== dk) { S.tkDrawKey = dk; S.tkDrawAt = performance.now(); }
    const age = Math.round(performance.now() - (S.tkDrawAt || 0)), fresh = age < 1500;
    chart = `<div class="tk-chart${fresh ? " draw" : ""}" data-tkchart${fresh ? ` style="--tk-t:-${age}ms"` : ""}><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="tkf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><linearGradient id="tkmg" x1="0" x2="1" y1="0" y2="0"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="tkm" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#tkmg)"/></mask></defs><path d="${d}L${XR},${H}L0,${H}Z" fill="url(#tkf)" mask="url(#tkm)" class="tk-ar"/><path class="tk-ln" d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line class="tk-x" x1="0" x2="0" y1="0" y2="${H}"/></svg><i class="tk-dot" style="left:${((xy[xy.length - 1][0] / W) * 100).toFixed(2)}%;top:${((xy[xy.length - 1][1] / H) * 100).toFixed(2)}%"></i><i class="tk-pin"></i><span class="ch-tip tk-tip"></span></div>`;
  }
  const rl = { 1: "today", 7: "this week", 30: "this month", 365: "this year" }[S.range];
  const ranges = `<div class="ranges">${[["1", "1D"], ["7", "1W"], ["30", "1M"], ["365", "1Y"]].map(([x, l]) => `<button data-act="range" data-d="${x}" aria-pressed="${S.range === x}">${l}</button>`).join("")}</div>`;
  const icon = P.thumb && P.x ? `<span class="coin img"><img src="${esc(P.thumb)}" alt="" data-l="${esc(P.u.charAt(0).toUpperCase())}" referrerpolicy="no-referrer"/></span>` : P.thumb ? `<img class="coin" src="${esc(P.thumb.replace("/thumb/", "/large/"))}" alt="">` : P.name && !COIN_NAME[P.u] ? `<span class="coin" style="display:grid;place-items:center;background:#3360ff;color:#fff;font-weight:600">${esc(P.u.slice(0, 1))}</span>` : coin({ USDC: "usdc", USDT: "usdt", ETH: "eth", SOL: "sol", POL: "pol", BNB: "bnb", AVAX: "avax", TRX: "tron", HYPE: "hype", SUI: "sui", BTC: "btc", XRP: "xrp" }[P.u] || "eth");
  // Each coin's own brand colour on its page (the home diamond keeps Ecrin's blue palette).
  const BRAND = { SOL: "#9b6bff", ETH: "#7f96ff", USDC: "#3b8ff0", USDT: "#26a17b", POL: "#8f5cf0", BNB: "#f0b90b", AVAX: "#e84142", TRX: "#ff3b4e", SUI: "#4da2ff", HYPE: "#50d2c1", BTC: "#f7931a", XRP: "#8fa3ff" };
  const cc = BRAND[P.u] || COIN_COL[P.u] || "#5b7cff";
  const nets = [...new Set(list.map((i) => NETS[i.k].name))];
  // Which network the buttons below use: a coin on several networks shows them all, where you hold it first.
  if (isMain() && !S.coinIx && !S.coinIxFail) coinIndex().then(() => S.panel?.p === "tok" && patchTok());
  const onNets = P.x ? [P.x.k] : coinNets(P.u, name, list);
  if (!onNets.includes(P.sel)) P.sel = onNets.includes(P.n) ? P.n : onNets[0];
  const netPick = onNets.length > 1 && P.netPop ? `<div class="sxb-pop tk-pop" role="dialog" aria-label="Network"><div class="bx-nets sxb-popn" role="radiogroup" aria-label="Network">${onNets.map((k) => { const h = list.filter((i) => i.k === k).reduce((a, i) => a + i.chq + i.sav, 0);
    return `<button class="chip${k === P.sel ? " on" : ""}" role="radio" aria-checked="${k === P.sel}" data-act="tk-net" data-k="${k}">${coin(k)}${esc(NETS[k].name)}${h > 0 ? `<em>${mask(n(h, dec))}</em>` : ""}</button>`; }).join("")}</div></div>` : "";
  const netBtn = onNets.length > 1 ? `<button class="tk-netb${P.netPop ? " on" : ""}" data-act="tk-netpop" aria-expanded="${!!P.netPop}" aria-label="Network: ${esc(NETS[P.sel].name)}, ${onNets.length} networks">${coin(P.sel)}<span>on ${esc(NETS[P.sel].name)}</span>${I.chev}</button>` : "";
  // This coin's own activity only, read from each entry's own network (not the one you have selected): ETH's page shows
  // ETH moves and swaps in or out of ETH; opened from one network's row, only that network.
  const unitOf = (e) => e.sym || (e.a === "usdc" ? "USDC" : NETS[e.k]?.unit);
  const acts = (S.activity || []).filter((e) => (!P.n || e.k === P.n || e.toK === P.n) && (e.t === "bridge" ? e.sym === P.u || e.toSym === P.u : (e.n || e.t === "swap") && unitOf(e) === P.u)).slice(0, 8);
  const when = (ms) => new Date(ms).toLocaleString(numLoc(), { month: "short", day: "numeric" });
  const savPct = tot.amt ? Math.round((tot.sav / tot.amt) * 100) : 0;
  return `<div class="tk-page" style="--cc:${cc}">${phead(`<span class="tk-ht">${icon}${esc(name)}</span>`)}
    <div class="tk-top">${icon}<span><b>${esc(name)}</b>${onNets.length > 1 ? `<small class="tk-sub2">${esc(P.u)} · ${netBtn}</small>` : `<small>${esc(P.u)}${nets.length ? ` · ${esc(nets.join(", "))}` : ""}</small>`}</span>${netPick}</div>
    <div class="tk-px" data-tkpx>${px != null ? fig(P.x && px < 1 ? tokPx(px) : money(px)) : "—"}</div>
    <div class="tk-ch ${dd >= 0 ? "up" : "dn"}" data-tkch>${P.u === "USDC" ? (curCode() === "USD" ? "Stays close to $1" : `Stays close to 1 US dollar · ${money(1)}`) : v ? `${dd >= 0 ? "+" : "−"}${money(Math.abs(dd))} (${pctTxt(Math.abs(pc), 2)}) <span>${rl}</span>` : "&nbsp;"}</div>
    ${P.x && !v && (P.noMkt || P.noPx) ? `<p class="tk-nomkt">${NETS[P.x.k]?.real ? "No price yet" : "No market price on test networks"}</p>` : `${chart}${ranges}`}
    <nav class="acts tk-acts">${[["send", "Send", I.send], ["receive", "Receive", I.recv], ...(STORE ? [] : [["swap", "Swap", I.swap]]), ["protect", "Protect", I.protect]].map(([p2, l, ic]) => `<button data-act="tok-do" data-p="${p2}"><span>${ic}</span>${l}</button>`).join("")}</nav>
    <div class="tk-bal"><span class="lbl">Your balance</span><b>${S.hide ? "••••" : P.x && px == null ? `${esc(n(tot.amt, 6))} <small>${esc(P.u)}</small>` : fig(money(tot.usd))}</b><small>${mask(n(tot.amt, dec))} ${esc(P.u)}${(() => { const c = pr.usd_24h_change; if (c == null || !tot.usd || P.u === "USDC") return ""; const pl = tot.usd - tot.usd / (1 + c / 100); return ` · <span class="${pl >= 0 ? "up" : "dn"}">${pl >= 0 ? "+" : "−"}${mask(money(Math.abs(pl)))} today</span>`; })()}</small>
      ${tot.amt ? `<div class="tk-split"><i style="width:${100 - savPct}%"></i><i class="s" style="width:${savPct}%"></i></div><div class="tk-leg"><span><i></i>Wallet ${mask(n(tot.chq, dec))}</span><span><i class="s"></i>${I.lock}Safe ${mask(n(tot.sav, dec))}</span></div>${tot.stk ? `<div class="tk-stk">${I.spark}<span>${mask(n(tot.stk, dec))} ${esc(P.u)} staked, earning inside your Safe</span></div>` : ""}` : ""}</div>
    ${paOk() && P.cg && P.u !== "USDC" && px ? paBlock(P, px) : ""}
    ${list.length > 1 ? `<div class="list-h"><b>By network</b><span></span></div><section class="list">${list.map((i) => `<div class="arow">${coin(i.k)}<span class="ar-t"><b>${esc(nname(NETS[i.k]))}</b><small>${i.sav ? `<span class="tk-sv">${I.lock}${mask(n(i.sav, i.dec))} in Safe${i.stk ? ` · ${mask(n(i.stk, i.dec))} staked` : ""}</span>` : "Wallet"}</small></span><span class="ar-r"><b>${i.usd != null ? mask(money(i.usd)) : "—"}</b><small>${mask(n(i.chq + i.sav, i.dec))} ${i.unit}</small></span></div>`).join("")}</section>` : ""}
    <div class="tk-mkt"${P.x && px == null ? " hidden" : ""}>
    <div class="list-h"><b>Market</b><span></span></div>
    <div class="tk-stats">
      <div><span>Price</span><b>${px != null ? (P.x && px < 1 ? tokPx(px) : money(px)) : "—"}</b></div>
      <div><span>24h change</span><b class="${(pr.usd_24h_change ?? 0) >= 0 ? "up" : "dn"}">${pr.usd_24h_change != null ? `${pr.usd_24h_change >= 0 ? "+" : "−"}${pctTxt(Math.abs(pr.usd_24h_change), 2)}` : "—"}</b></div>
      ${pr.usd_market_cap && pr.usd_24h_vol ? `<div><span>Market cap</span><b>${big(pr.usd_market_cap)}</b></div><div><span>24h volume</span><b>${big(pr.usd_24h_vol)}</b></div>` : ""}
      <div><span>You hold</span><b>${mask(money(tot.usd))}</b></div>
      <div><span>In your Safe</span><b>${tot.amt ? pctTxt(savPct, 0) : "—"}</b></div>
    </div>
    </div>
    ${acts.length ? `<div class="list-h"><b>Activity</b><span></span></div><div class="tab-body"><section class="list">${actRows(acts).replace(/<div class="act-day">[^<]*<\/div>/g, "")}</section></div>` : ""}
    <div class="list-h"><b>About ${esc(name)}</b><span></span></div>
    <p class="tk-about">${P.x ? esc(P.about || `${name} (${P.u}) on ${NETS[P.x.k].name}. Contract ${short(P.x.mint)}.`) : ABOUT[P.u] || ""}</p></div>`;
}

/** Scrubbing the token chart: price and date follow the finger. */
function bindTokChart(el) {
  const c = el.querySelector("[data-tkchart]"); if (!c || !S.tkChart) return; c.__ac?.abort(); const ac = (c.__ac = new AbortController()), o = { signal: ac.signal }; // bound again after an in-place update
  const svg = c.querySelector("svg"), x = c.querySelector(".tk-x"), pin = c.querySelector(".tk-pin"), tip = c.querySelector(".tk-tip"), pxEl = el.querySelector("[data-tkpx]"), chEl = el.querySelector("[data-tkch]");
  let tickAt = 0;
  const keep = { px: pxEl?.innerHTML, ch: chEl?.innerHTML, cls: chEl?.className };
  const fmtT = (ms) => new Date(ms).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", S.range === "1" ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", ...(S.range === "365" ? { year: "numeric" } : {}) });
  let last = -1;
  const move = (e) => {
    const r = svg.getBoundingClientRect(), { v, tl, xy, W, H } = S.tkChart, xr = xy[xy.length - 1][0];
    const k = Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width) * (W / xr))), i = Math.round(k * (v.length - 1));
    c.classList.add("scrub"); if (i === last) return; last = i;
    x.setAttribute("x1", xy[i][0]); x.setAttribute("x2", xy[i][0]);
    pin.style.left = `${(xy[i][0] / W) * 100}%`; pin.style.top = `${(xy[i][1] / H) * 100}%`;
    if (tip && tl) { tip.textContent = fmtT(tl[i]); tip.style.left = `${Math.min(88, Math.max(12, (xy[i][0] / W) * 100))}%`; }
    if (Date.now() - tickAt > 90) { tickAt = Date.now(); haptic("select"); }
    if (pxEl && !S.hide) pxEl.innerHTML = fig(money(v[i]));
    if (chEl) { const dd = v[i] - v[0], pc = (dd / (v[0] || 1)) * 100; chEl.className = `tk-ch ${dd >= 0 ? "up" : "dn"}`; chEl.innerHTML = `${dd >= 0 ? "+" : "−"}${money(Math.abs(dd))} (${pctTxt(Math.abs(pc), 2)}) <span>${tl ? fmtT(tl[i]) : ""}</span>`; }
  };
  const leave = () => { last = -1; c.classList.remove("scrub"); if (pxEl) pxEl.innerHTML = keep.px; if (chEl) { chEl.innerHTML = keep.ch; chEl.className = keep.cls; } };
  svg.addEventListener("pointermove", move, o); svg.addEventListener("pointerdown", move, o);
  ["pointerleave", "pointerup", "pointercancel"].forEach((ev) => svg.addEventListener(ev, leave, o));
}

/* ------------------------------------------------------------------ Safe rules and alerts, for every network at once */
// Each kind of Safe takes addresses in its own format; a rule is only ever sent to Safes of the address's kind.
const FAM = { sol: { name: "Solana", unit: "SOL", ph: "Solana address" }, evm: { name: "Ethereum-style networks", short: "Ethereum", unit: "ETH/POL", ph: "0x… address" },
  sui: { name: "Sui", unit: "SUI", ph: "0x… address (64 characters)" }, tron: { name: "Tron", unit: "TRX", ph: "T… address" }, btc: { name: "Bitcoin", unit: "BTC", ph: "bc1… address" }, xrp: { name: "XRP Ledger", unit: "XRP", ph: "r… address" } };
const validFor = (f, t) => ({ evm: /^0x[0-9a-fA-F]{40}$/, sui: /^0x[0-9a-fA-F]{64}$/, tron: /^T[1-9A-HJ-NP-Za-km-z]{33}$/, xrp: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/,
  btc: /^(bc1|tb1|bcrt1)[02-9ac-hj-np-z]{8,87}$|^[123mn2][1-9A-HJ-NP-Za-km-z]{25,34}$/i, sol: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ })[f]?.test(t) || false;
/** The networks' names, each once: "Base and Sui", "Solana, Base and Sui". */
const andList = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ${S.lang === "fr" ? "et" : "and"} ${a[a.length - 1]}`);
// Sui is its own family: its addresses look like Ethereum ones (0x…) but are longer, so an Ethereum guardian or
// trusted address must never be sent to a Sui Safe.
const famOf = (k) => (["sol", "sui", "tron", "btc", "xrp"].includes(NETS[k].fam) ? NETS[k].fam : "evm");
const openVaults = () => (S.all || []).filter((r) => r.ok && r.v);

/** Sends each change to every network with a Safe in that family ("all" = every network), one after another. */
/** A Safe that opens later on a new network takes your current rules from one you already have: the same delay,
 *  freeze date, and (same kind of address only) guardian, trusted addresses and daily limit. Stricter ones apply at
 *  once; anything looser waits, like any rule change. Quiet: only says something if a rule couldn't be copied. */
async function syncRulesTo(k, eng0) {
  const ref = openVaults().find((r) => r.k !== k && famOf(r.k) === famOf(k)) || openVaults().find((r) => r.k !== k); if (!ref) return;
  const m = ref.v.main, same = famOf(ref.k) === famOf(k), t = now(), jobs = [];
  const fresh = await eng0.vault().catch(() => null); if (!fresh) return; const f = fresh.main;
  if (m.withdrawDelay && m.withdrawDelay !== f.withdrawDelay) jobs.push({ kind: "SetWithdrawDelay", value: m.withdrawDelay });
  if (m.lockedUntil && m.lockedUntil > t + 300 && m.lockedUntil !== f.lockedUntil) jobs.push({ kind: "SetLockedUntil", value: m.lockedUntil });
  if (same) {
    if (m.guardian && String(m.guardian) !== String(f.guardian || "")) jobs.push({ kind: "SetGuardian", value: String(m.guardian) });
    for (const a of m.trusted || []) if (!(f.trusted || []).some((x) => String(x) === String(a))) jobs.push({ kind: "AddTrusted", value: String(a) });
    if (m.dailyLimit && NETS[ref.k].unit === NETS[k].unit && m.dailyLimit !== f.dailyLimit) jobs.push({ kind: "SetDailyLimit", value: m.dailyLimit });
  }
  // A Safe keeps at most 4 waiting changes: the stricter ones apply at once, the rest (a shorter delay, trusted addresses)
  // wait, so only as many of those as there's room for are sent. A failed one is tried once more after a short pause (a
  // test network that answers slowly right after the Safe opens).
  const NAME = { SetWithdrawDelay: "withdrawal delay", SetLockedUntil: "lock date", SetGuardian: "guardian", AddTrusted: "trusted address", SetDailyLimit: "daily limit" };
  let room = Math.max(0, 4 - (f.changes || []).length); const missed = [];
  for (const c of jobs) {
    const waits = c.kind === "AddTrusted" || c.kind === "SetGuardian" || (c.kind === "SetWithdrawDelay" && c.value < f.withdrawDelay) || (c.kind === "SetDailyLimit" && f.dailyLimit && c.value > f.dailyLimit);
    if (waits && room <= 0) { missed.push(c); continue; }
    let ok = false;
    for (let tryN = 0; tryN < 2 && !ok; tryN++) { try { await eng0.propose(c); ok = true; } catch (e) { console.warn("sync rule", k, c.kind, e); if (tryN) reportMessage?.(`sync rule ${k} ${c.kind}: ${String(e?.shortMessage || e?.message || e).slice(0, 160)}`); else await new Promise((r) => setTimeout(r, 3000)); } }
    if (ok && waits) room--; if (!ok) missed.push(c);
  }
  if (missed.length) {
    const what = [...new Set(missed.map((c) => NAME[c.kind] || "rule"))].join(", ");
    toast(`Your Safe on ${NETS[k].name} is open. Not copied yet: ${what}. Add ${missed.length > 1 ? "them" : "it"} in Rules.`);
  }
}

/** Apply or cancel a waiting rule change on every network it was made on, then come back to the network you were on. */
/** A waiting change, as one comparable key (the same change made on several networks has the same key). */
const chKey = (c) => `${c?.kind}:${JSON.stringify(c?.value ?? null)}`;
async function rcRun(el, method, done) {
  let list = (el.dataset.list || `${el.dataset.n}:${el.dataset.id}`).split(",").map((x) => x.split(":")); const back = S.net, fails = [];
  el.disabled = true; el.innerHTML = `<i class="spin"></i>`;
  // Cancel or apply it on every Safe that has it right now, not only the ones this screen knew when it was drawn.
  if (el.dataset.ck) {
    await loadAll(); const t = now() + (S.clockOff || 0);
    const fresh = openVaults().flatMap((r) => (r.v.main.changes || []).filter((c) => chKey(c.change) === el.dataset.ck && (method !== "applyChange" || c.readyAt <= t)).map((c) => [r.k, String(c.id)]));
    if (fresh.length) list = fresh;
  }
  const { dev } = await local.get("dev"); void back;
  // each network through its own connection (never by switching the wallet's network: see applyEverywhere)
  for (const [k, id] of list) { try { const e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }); await e[method](Number(id)); } catch (e) { fails.push(`${NETS[k]?.name || k}: ${errText(e)}`); } }
  await refresh();
  toast(fails.length ? fails[0] : list.length > 1 ? `${done} on ${list.length} networks` : done, fails.length ? "err" : "win");
  await loadAll(); renderPanel();
}
/** After a freeze: cancels every rule change still waiting, on every Safe. A freeze stops them all: nothing
 *  asked for before it should take effect during it.
 *  Reads the chain again after the lock and once more at the end; anything still waiting is reported, never assumed gone. */
async function dropWaitingChanges(dev, keys) {
  const waiting = () => openVaults().flatMap((r) => (r.v.main.changes || []).map((c) => [r.k, c.id]));
  if (allRun) await allRun.catch(() => {}); // a read already on its way may have started before the lock
  await loadAll();
  // every network at once (this is urgent), one change after another on each
  const list = waiting();
  await Promise.all([...new Set(list.map(([k]) => k))].map(async (k) => {
    const e = k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} });
    for (const [n, id] of list) if (n === k) try { await e.cancelChange(Number(id)); } catch (_) { /* checked below */ }
  }));
  await loadAll();
  const names = (l) => [...new Set(l)].map((k) => NETS[k]?.name || k).join(", ");
  const left = waiting().map(([k]) => k), unread = keys.filter((k) => !openVaults().some((r) => r.k === k));
  if (!left.length && unread.length) return [`Frozen, but Ecrin couldn't check for waiting rule changes on ${names(unread)}. Open Rules and look.`];
  return left.length ? [`Frozen, but a rule change is still waiting on ${names(left)}. Open Rules and cancel it.`] : [];
}
async function applyEverywhere(jobs) {
  const P = S.panel; P.busy = true; renderPanel();
  const back = S.net, { dev } = await local.get("dev"); let done = 0; const fails = [];
  // A freeze or a rule must reach every Safe you have, including one opened since the list was last read: read it fresh,
  // and count the Safe of the network you're on even if the list hasn't caught up with it.
  await loadAll();
  const targets = [...openVaults()]; if (S.vault && !targets.some((r) => r.k === S.net)) targets.push({ k: S.net, ok: true, v: S.vault });
  for (const [f, change] of jobs) for (const r of targets.filter((r) => f === "all" || (f === "strict" ? !!r.v?.main?.strict : f === "v2" ? !!r.v?.v2 : famOf(r.k) === f))) {
    // each network through its own connection: never by switching the wallet's network, so leaving this screen (or
    // anything else switching networks meanwhile) can't send a change to the wrong network or stop it halfway
    try {
      // already locked for longer: a shorter date would be a loosening, so it isn't sent
      if (change.kind === "SetLockedUntil" && (r.v?.main?.lockedUntil || 0) >= change.value) { done++; continue; }
      const e = r.k === S.net && ENG ? ENG : engine({ web3, ethers, acct: ACCT, net: r.k, dev: dev || {} }); await e.propose(typeof change === "function" ? await change(e) : change); done++;
    } catch (e) { fails.push(`${NETS[r.k].name}: ${errText(e)}`); }
  }
  if (jobs.some(([, c]) => c.kind === "SetLockedUntil")) fails.push(...await dropWaitingChanges(dev, targets.map((r) => r.k)));
  void back; P.busy = false; P.edit = null;
  if (fails.length) toast(fails[0], "err"); else toast(done ? `Done on ${done} network${done > 1 ? "s" : ""}. Stricter rules apply now; looser ones wait.` : "Open your Safe first.", done ? "win" : "err");
  // the network you're on too: its Safe is read again, so a freeze or a stricter rule shows at once on its screens
  await refresh(); await loadAll(); renderPanel();
  return !fails.length;
}

async function alertCall(path, extra) {
  // the same Safes as the phone's alerts: Solana, Ethereum (every network), Sui, Bitcoin and XRP
  const list = pushTargets();
  if (!list.length) throw new Error("Open your Safe first, then turn on alerts.");
  const [first, ...also] = list;
  const base = globalThis.ECRIN_WEB ? "" : "https://ecrinprotocol.app";
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...first, also, lang: "en", ...extra }) });
  return res.json().catch(() => ({}));
}

let rk_; const RK = () => (rk_ ||= createRescueKey(ethers));
async function pendingAct(hash, mode) {
  const r = (S.pendingTx || []).find((x) => x.hash === hash); if (!r) return;
  if (mode === "cancel" && !yesNo("Cancel this transaction?\n\nEcrin sends an empty transaction to yourself in its place, with a higher fee. If it lands first, nothing is sent; you only pay that small fee. If the original has already gone through, it can't be cancelled.")) return;
  try { const { dev } = await local.get("dev"); const e = engine({ web3, ethers, acct: ACCT, net: r.k, dev: dev || {} }); await e.replace(r, mode); toast(mode === "cancel" ? "Cancelling: it's replaced as soon as the network picks it up." : "Sped up: it should land shortly.", "win"); }
  catch (e) { toast(/nonce too low|already known|nonce has already/i.test(String(e?.message)) ? "Too late: it has already gone through." : errText(e), "err"); checkPending(); }
  render(); if (S.panel) renderPanel();
}
/** Ecrin shows three kinds of 12 words. Each card says which one it is and what those words can and can't do. */
function wordsTag(kind, extra = "") {
  const T = {
    phrase: [I.key, "Recovery phrase", "Opens your Wallet", "Anyone with these words can take everything in your Wallet. Never type them anywhere but Ecrin."],
    rescue: [I.shield, "Rescue key", "Can't open a wallet", "These words can't open a wallet or send money. They can only move your Safe to a new wallet, after 7 days."],
    cosafe: [I.lock, "Recovery key", extra || "Bitcoin and XRP Safe", "With your wallet, these words can move this Safe's coins without Ecrin. Keep them as safe as your recovery phrase."],
  }[kind];
  return `<div class="wtag wt-${kind}"><span class="wt-ic">${T[0]}</span><span class="wt-t"><b>${T[1]}</b><small>${T[2]}</small></span></div><p class="wt-l">${T[3]}</p>`;
}

// ---- Safe v2 rescue: from a new wallet, the rescue key's 12 words move a Safe here (waits 7 days, then finishes).
/** Networks of this mode where the Safe v2 contract is deployed (where a rescue can happen). */
const rescueNets = () => (globalThis.ECRIN_DEMO ? [] : netKeys()).filter((k) => NETS[k].fam === "evm" && !NETS[k].real && (NETS[k].E?.safeV2?.address || S.devEvm?.[k]?.safeV2?.address));
/** Rescues this wallet started, kept on the device until they finish: [{ k, from, at }] (at = when it can finish). */
const rescuesHere = () => (S.rescues || []).filter((x) => x.to?.toLowerCase() === ACCT?.evm?.address?.toLowerCase());
/** After a move to a newer contract: the same rules. Stricter ones apply at once; trusted addresses and a guardian wait the rule delay. What's already there or waiting is left alone, so this can run again. */
async function carryRules(e, rules) {
  const v = (await e.vault())?.main; if (!v) return;
  const has = (l, a) => (l || []).some((x) => String(x).toLowerCase() === String(a).toLowerCase());
  if (rules.withdrawDelay > v.withdrawDelay) await e.propose({ kind: "SetWithdrawDelay", value: rules.withdrawDelay });
  if (rules.ruleDelay > v.ruleDelay) await e.propose({ kind: "SetRuleDelay", value: rules.ruleDelay });
  if (rules.dailyLimit && !(v.dailyLimit && v.dailyLimit <= rules.dailyLimit)) await e.propose({ kind: "SetDailyLimit", value: rules.dailyLimit });
  // Four rule changes can wait at once: what doesn't fit is counted, so the owner is told to add the rest later.
  const wait = (v.changes || []).map((c) => c.change || c); let left = 0;
  const add = (c) => e.propose(c).catch(() => { left++; });
  if (rules.guardian && !v.guardian && !wait.some((c) => c.kind === "SetGuardian")) await add({ kind: "SetGuardian", value: rules.guardian });
  for (const a of rules.trusted) if (!has(v.trusted, a) && !has(wait.filter((c) => c.kind === "AddTrusted").map((c) => c.value), a)) await add({ kind: "AddTrusted", value: a });
  return left;
}
async function v2Eng(k) { const { dev } = await local.get("dev"); return engine({ web3, ethers, acct: ACCT, net: k, dev: dev || {} }); }
/**
 * Sends a signed rescue: from this wallet when it has a little ETH for the fee there, otherwise through Ecrin's relay,
 * which pays the fee (test networks). Either way the signature fixes where the Safe goes. Waits until the network has it.
 */
async function sendRescue(e, k, owner, action, to, p, done) {
  const bal = await e.balances().then((b) => b.native).catch(() => 0);
  if (bal >= 2_000_000) { await e.v2.ops.rescue(owner, action, to, p.next, p.pub, p.sig); return "wallet"; } // 0.002 ETH or more
  const base = globalThis.ECRIN_WEB ? "" : "https://ecrinprotocol.app";
  // this wallet's signed yes to receiving the Safe, so the relay can finish the move too (this wallet has no coins for the fee)
  const accept = action === 1 && e.v2.accept ? await e.v2.accept(owner).catch(() => null) : null;
  const j = await fetch(base + "/api/rescue/relay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ net: k, owner, action, to, next: p.next, seed: p.pub, sig: p.sig, accept }) }).then((r) => r.json()).catch(() => ({}));
  if (!j.hash) throw new Error(j.error || "Ecrin's relay couldn't send it. Add a little ETH to this wallet and try again.");
  for (let i = 0; i < 45; i++) { await new Promise((r) => setTimeout(r, 2000)); if (await done().catch(() => false)) return "relay"; }
  throw new Error("Sent, but the network hasn't confirmed it yet. Check again in a few minutes.");
}
function rescueCards() {
  const list = rescuesHere(); if (!list.length) return "";
  const t = now() + (S.clockOff || 0), at = Math.max(...list.map((x) => x.at)), ready = at <= t;
  return vtNote("Your Safe is on its way", ready ? "The wait is over. Finish the move to bring it into this wallet." : `From ${esc(short(list[0].from))} on ${andList(list.map((x) => NETS[x.k].name))}. The old wallet is frozen meanwhile.`,
    ready ? vtBtn("Finish the move", `data-act="rs-finish"`, { pri: true }) : "", vtLeft(at, t), ready ? "go" : "wait");
}
// ---- Safe v2: Safes you watch or would inherit (found from the contract's history, refreshed every few minutes)
function loadPeople(force) {
  if (!ACCT?.evm || (!force && S.people && Date.now() - S.people.at < 300_000) || S.peopleBusy) return;
  S.peopleBusy = true;
  (async () => {
    const list = [];
    for (const k of rescueNets()) { try { const e = await v2Eng(k); for (const x of await e.v2.findMine(ACCT.evm.address)) list.push({ k, owner: String(x.owner), as: x.as }); } catch (_) { /* skipped for now */ } }
    S.people = { at: Date.now(), list }; S.peopleBusy = false; if (S.panel?.p === "vault") renderPanel(); else if (!S.panel) render();
  })();
}
/** Your own Safe v2, when something needs you: a rescue moving it, an heir's claim, or the "Still here?" reminder. */
function ownerCards() {
  const vs = openVaults().filter((r) => r.v?.v2 && r.v.roles), t = now() + (S.clockOff || 0);
  const card = (k, info, txt, btn) => vtNote(k, txt, btn, info);
  const out = openVaults().filter((r) => isCo(r.k) && r.v?.main?.rescue).map((r) => card(`Your ${coName(r.k)} Safe is being moved`, vtLeft(r.v.main.rescue.readyAt, t),
    `To ${esc(short(String(r.v.main.rescue.to)))}, with your recovery key. Nothing else can leave meanwhile. Didn't ask for this? Stop it: someone has your 12 words.`,
    vtBtn("Stop the move", `data-act="co-stop" data-n="${r.k}"`, { pri: true })));
  if (!vs.length) return out.join("");
  const mv = vs.filter((r) => r.v.roles.rescueReadyAt);
  if (mv.length) { const r = mv[0].v.roles;
    out.push(card("Your Safe is being moved", vtLeft(r.rescueReadyAt, t),
      `To ${esc(short(String(r.rescueTo)))}, with your rescue key. Your wallet can't start withdrawals or loosen rules meanwhile. Didn't ask for this? Your watcher can stop it, or stop it yourself with your rescue key.`,
      vtBtn("Stop it with my rescue key", `data-act="panel" data-p="rescue" data-k="stop"`, { pri: true }))); }
  const cl = vs.filter((r) => r.v.roles.claimReadyAt);
  if (cl.length) { const r = cl[0].v.roles;
    out.push(card("Your heir started a claim", vtLeft(r.claimReadyAt, t), "If you're here, one tap stops it.", vtBtn("I'm still here", `data-act="own-ping"`, { pri: true }))); }
  else { const due = vs.filter((r) => r.v.roles.heir && r.v.roles.inactivity).map((r) => r.v.roles.lastActive + r.v.roles.inactivity).sort((a, b) => a - b)[0];
    if (due && due - t < 30 * 86400) out.push(card("Still here?", "", `Your lost access protection starts ${due <= t ? "now" : `in ${Math.max(1, Math.ceil((due - t) / 86400))} days`}. Tap so your heir can't claim your Safe yet.`, vtBtn("I'm still here", `data-act="own-ping"`, { pri: true }))); }
  return out.join("");
}
// ---- Upgrading a v1 Safe to Safe v2 (where v2 is deployed). Nobody can move a Safe's money but its owner, and nothing
// skips the delay: so an upgrade is a normal withdrawal of everything to your own Wallet (it waits your delay, and you can
// cancel it the whole time), then one tap moves it into a new v2 Safe, with your rules.
const upNets = () => openVaults().filter((r) => r.v && !r.v.v2 && (r.v.v2avail || r.v.renew) && famOf(r.k) === "evm");
const UP_SHORT = "Your new Safe is ready. Add your remaining trusted addresses again in Safe settings.";
const upReal = (nets) => nets.length > 0 && nets.every((r) => r.v.renew); // a real network's newer contract (same Safe, a fixed rule), not Safe v2
const upsHere = () => (S.upgrades || []).filter((u) => u.owner?.toLowerCase() === ACCT?.evm?.address?.toLowerCase());
function upgradeCard(want) { // "running": an upgrade under way (it comes first); "offer": the optional upgrade
  if (globalThis.ECRIN_DEMO) return "";
  const t = now() + (S.clockOff || 0), ups = upsHere();
  if (ups.length) {
    if (want !== "running") return "";
    const at = Math.max(...ups.map((u) => u.readyAt)), ready = at <= t;
    return vtNote("Upgrading your Safe", ready ? "The wait is over. Finish to move everything into your new Safe, with your rules." : `Everything is on its way to your Wallet (${andList(ups.map((u) => NETS[u.k].name))}), waiting your usual delay. You can cancel the whole time.`,
      ready ? vtBtn("Finish the upgrade", `data-act="up-finish"`, { pri: true }) : vtBtn("Cancel the upgrade", `data-act="up-cancel"`), vtLeft(at, t), ready ? "go" : "wait");
  }
  if (want !== "offer" || !upNets().length) return "";
  if (upReal(upNets())) return vtNote("Move to the new Safe", "A newer Safe contract closes a gap in how rule changes wait. Your coins move there after your usual delay, and you can cancel until then.", vtBtn("Move my Safe", `data-act="up-start"`, { pri: true }), "Safety update", "go");
  return vtNote("Upgrade your Safe", "Get a quantum-ready rescue key, a watcher and lost access protection. Your coins move to the new Safe after your usual delay, and you can cancel until then.", vtBtn("Upgrade", `data-act="up-start"`, { pri: true }), "Safe v2", "go");
}
function peopleCards() {
  loadPeople();
  const list = S.people?.list || []; if (!list.length) return "";
  return vtSec("Safes you look after", "", list.map((x) => vtRow(x.as === "watcher" ? "eye" : "heir", esc(short(x.owner)), `<span>${x.as === "watcher" ? "You're their watcher" : "You'd inherit it"}</span> · <span>${esc(NETS[x.k].name)}</span>`, `data-act="panel" data-p="watch" data-k="${x.k}" data-o="${esc(x.owner)}" data-as="${x.as}"`)).join(""));
}
/** A token amount from its exact base units, as shown. */
const tokUnits = (raw, dec) => (Number(raw) / 10 ** Number(dec)).toLocaleString(numLoc(), { maximumFractionDigits: Math.min(Number(dec), 6) });
/** The other coins in a Safe you watch: every token it ever took in, and what's waiting for each. What was found is kept
 *  on this device, so the next look only reads what's new. A coin that can't be read is said, never left out quietly. */
async function watchToks(P) {
  if (P.toks?.busy) return; P.toks = { ...(P.toks || {}), busy: true, err: null };
  const id = `${P.k}:${String(P.o).toLowerCase()}`, kept = (await local.get("watchToks")).watchToks || {};
  let list = [], err = null;
  try {
    const v2 = (await v2Eng(P.k)).v2; let had = kept[id] || null, seen = had?.at === v2.contract ? had : null;
    try { seen = { ...(await v2.tokensOf(P.o, seen)), at: v2.contract }; await local.set({ watchToks: { ...kept, [id]: seen } }); } catch (_) { err = true; } // still show the ones already known
    const usdc = String(NETS[P.k].usdc || NETS[P.k].E?.usdc || "").toLowerCase(), hint = String(P.t || "").toLowerCase();
    const all = [...new Set([usdc, hint, ...(seen?.tokens || [])].filter((x) => /^0x[0-9a-f]{40}$/.test(x)))];
    await Promise.all(all.map(async (ad) => { try { const v = await v2.tokenVault(P.o, ad); if (!v || (!v.raw.balance && !v.withdrawals.length && !v.changes.length)) return;
      const i = ad === usdc ? { sym: "USDC", dec: 6 } : await v2.tokInfo(ad); list.push({ ...v, addr: ad, sym: i.sym, dec: i.dec, known: ad === usdc }); } catch (_) { err = true; } }));
  } catch (_) { err = true; }
  P.toks = { list: list.sort((a, b) => a.sym.localeCompare(b.sym)), err, busy: false }; if (S.panel === P) renderPanel();
}
function watchView() {
  const P = S.panel, N = NETS[P.k], title = P.as === "watcher" ? "Watching a Safe" : "A Safe you'd inherit";
  const me = ACCT?.evm?.address;
  // the network's own clock (what the contract checks), not the phone's
  const t = P.data ? P.data.t0 + Math.floor((Date.now() - P.data.at) / 1000) : now();
  if (!P.data) { if (!P.loading && !P.err) { P.loading = true; // a failed read waits for "Try again": retrying on every redraw froze the screen
    (async () => { try { const e = await v2Eng(P.k); const [roles, v, t0] = await Promise.all([e.v2.fetch(P.o), e.v2.vault(P.o), e.chainTime().catch(() => now())]); P.data = { roles, v, t0, at: Date.now() }; if (P.as === "watcher") watchToks(P); } catch (e) { P.err = errText(e).replace(/ and nothing was sent\. Try again in a moment\.$/, ". Try again in a moment."); } P.loading = false; if (S.panel === P) renderPanel(); })(); }
    return `${phead(title)}${P.err ? `<p class="co-err pad">${esc(P.err)}</p><button class="btn" data-act="watch-retry">Try again</button>` : `<div class="ap-card ap-load"><span class="sk">&nbsp;</span></div>`}`; }
  const { roles: r, v } = P.data, day = (s) => new Date(s * 1000).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const b = (act, label, extra = "", pri = false) => `<button class="btn ${pri ? "primary" : ""}" data-act="${act}" ${extra} ${P.busy ? "disabled" : ""}>${label}</button>`;
  // the role is read from the Safe itself, never taken from the link or the list that brought you here
  if (!r || !v || String(P.as === "watcher" ? r.watcher : r.heir || "").toLowerCase() !== String(me || "").toLowerCase()) return `${phead(title)}<div class="pad-x"><div class="ap-card"><b>${P.as === "watcher" ? "You're not this Safe's watcher" : "This Safe doesn't name you"}</b><p class="sub">${P.as === "watcher" ? "If its owner just added you, it starts after their waiting period. Otherwise they picked someone else, or removed you." : "Its owner may have changed it."}</p></div><button class="btn" data-act="watch-retry">Check again</button></div>`;
  const head = `<div class="ap-card w-head"><span class="sx-k w-who">${esc(short(P.o))} · ${esc(N.name)}</span><b class="sx-fig">${amt(v?.balance || 0, "native")} ${N.unit}</b>
    ${r.frozenUntil && r.frozenUntil > t ? `<small class="sx-mut">Frozen until ${day(r.frozenUntil)}</small>` : ""}</div>`;
  let body = "";
  if (P.as === "watcher") {
    const tk = P.toks, mine = String(P.o).toLowerCase(), trusted = (v.trusted || []).map((x) => String(x).toLowerCase());
    const native = (w) => ({ ...w, txt: `${amt(w.amount, "native")} ${N.unit}` });
    const ws = [...(v.withdrawals || []).map(native), ...(tk?.list || []).flatMap((x) => x.withdrawals.map((w) => ({ ...w, tok: x.addr, txt: `${tokUnits(w.raw, x.dec)} ${x.sym}`, tag: x.known ? "" : short(x.addr) })))].sort((a, b) => a.readyAt - b.readyAt);
    const whereTo = (d) => { const a = String(d).toLowerCase(); return a === mine ? "to their own wallet" : trusted.includes(a) ? `to a trusted address, ${short(String(d))}` : `to ${short(String(d))}`; };
    const cs = [...(v.changes || []).map((c) => ({ ...c, txt: ruleWords(c.change, v, r.commits || 0), fixed: c.change.kind === "SetWatcher" })), ...(tk?.list || []).flatMap((x) => (x.changes || []).map((c) => ({ ...c, tok: x.addr, txt: `Daily limit → ${c.change.value ? `${tokUnits(BigInt(Math.round(c.change.value)), x.dec)} ${x.sym}` : "none"}` })))];
    const more = !tk || tk.busy ? `<p class="sub pad-s" role="status">Checking their other coins…</p>` : tk.err ? `<div class="ap-b note" role="alert">${I.warn}<span>Some coins couldn't be checked, so this list may be missing something.</span></div><button class="btn sm" data-act="watch-toks">Check again</button>` : "";
    const canFreeze = !r.lastFreeze || r.lastFreeze + 7 * 86400 <= t, canOff = r.rescueKey && r.watcherSince && r.watcherSince + 30 * 86400 <= t;
    body = `${r.rescueReadyAt ? `<div class="ap-card w-alert"><b>A rescue is moving this Safe</b><p class="sub">To ${esc(short(String(r.rescueTo)))}, ${day(r.rescueReadyAt)}. If they didn't ask for it, stop it.</p>${b("wt-do", "Stop the rescue", 'data-op="cancelRescue"', true)}</div>` : ""}
      ${r.claimReadyAt ? `<div class="ap-card w-alert"><b>Someone is claiming this Safe</b><p class="sub">Their heir can take it over on ${day(r.claimReadyAt)}.</p>${r.claimVetoed ? `<p class="fine">You already stopped one claim; this one can only be stopped by the owner using their Safe.</p>` : b("wt-do", "Stop the claim", 'data-op="cancelClaim"', true)}</div>` : ""}
      <div class="set-h">Leaving the Safe</div>${ws.length ? `<div class="sets">${ws.map((w) => `<div class="srow w-row"><span class="ar-t"><b>${esc(w.txt)}</b>${w.tag ? `<small class="mono">${esc(w.tag)}</small>` : ""}<small><span>${esc(whereTo(w.dest))}</span> · <span>${w.readyAt > t ? clockTxt(w.readyAt - t) : "ready"}</span></small></span>${b("wt-do", "Cancel", `data-op="${w.tok ? "cancelTokenWithdrawal" : "cancelWithdrawal"}" data-id="${w.id}" ${w.tok ? `data-t="${esc(w.tok)}"` : ""} aria-label="${esc(trText("Cancel", S.lang))} ${esc(w.txt)}"`)}</div>`).join("")}</div>` : more ? "" : `<p class="sub pad-s">Nothing is leaving.</p>`}${more}
      ${cs.length ? `<div class="set-h">Rule changes waiting</div><div class="sets">${cs.map((c) => `<div class="srow w-row"><span class="ar-t"><b>${esc(c.txt)}</b><small>${c.readyAt > t ? clockTxt(c.readyAt - t) : "ready"}</small>${c.fixed ? `<small>Only the owner can stop this one.</small>` : ""}</span>${c.fixed ? "" : b("wt-do", "Cancel", `data-op="${c.tok ? "cancelTokenChange" : "cancelChange"}" data-id="${c.id}" ${c.tok ? `data-t="${esc(c.tok)}"` : ""}`)}</div>`).join("")}</div>` : ""}
      <div class="co-pts"><p>You can stop withdrawals and rule changes, and freeze the Safe for 72 hours once a week. You can never move the money or change the rules.</p></div>
      <div class="pfoot w-acts">${b("wt-do", canFreeze ? "Freeze for 72 hours" : "Freeze used this week", `data-op="freeze" ${canFreeze ? "" : "disabled"}`)}${canOff ? b("wt-do", "Switch off their rescue key", 'data-op="disableRescueKey"') : ""}</div>`;
  } else {
    const from = (r.lastActive || 0) + (r.inactivity || 0);
    body = r.claimReadyAt
      ? `<div class="co-pts"><p>${r.claimReadyAt > t ? `Your claim finishes on ${day(r.claimReadyAt)}. The owner, or their watcher once, can still stop it.` : "The wait is over: you can take the Safe over. It comes to this wallet with its rules."}</p></div>
         <div class="pfoot">${r.claimReadyAt > t ? `<button class="btn primary xl" disabled>${clockTxt(r.claimReadyAt - t)}</button>` : b("wt-do", "Take over the Safe", 'data-op="finishClaim"', true).replace('class="btn primary"', 'class="btn primary xl"')}</div>`
      : from > t
        ? `<div class="co-pts"><p>If the owner stays inactive, you can claim this Safe from ${day(from)}. Any action of theirs restarts the count.</p><p>A claim then waits ${Math.round((r.claimDelay || 0) / 86400)} days, with reminders to them.</p></div>`
        : `<div class="co-pts"><p>The owner has been inactive long enough. You can start a claim: it waits ${Math.round((r.claimDelay || 0) / 86400)} days, and they get reminders the whole time.</p></div><div class="pfoot">${b("wt-do", "Start a claim", 'data-op="startClaim"', true).replace('class="btn primary"', 'class="btn primary xl"')}</div>`;
  }
  return `${phead(title)}<div class="pad-x">${head}${body}</div>`;
}

function rescueView() {
  const P = S.panel, err = P.err ? `<p class="co-err" role="alert">${esc(P.err)}</p>` : "";
  if (P.k === "stop") return `${phead("Stop the move")}<div class="co pad-x">
    <p class="sub co-c">Type your rescue key's 12 words to stop the move. Your Safe stays with this wallet. Then set new rescue words: whoever started this has your paper.</p>
    <label class="fld"><span>12 words, in order</span><textarea data-rs-w rows="4" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>${err}</div>
    <div class="pfoot"><button class="btn primary xl" data-act="rs-stop" ${P.busy ? "disabled" : ""}>${P.busy ? "Stopping…" : "Stop the move"}</button></div>`;
  if (P.st === "found") {
    const me = ACCT.evm.address;
    return `${phead("Rescue a Safe")}<div class="co pad-x">
      <h2 class="co-h">Found your Safe</h2>
      <div class="sets">${P.found.map((f) => `<div class="srow"><span class="ar-t"><b>${esc(NETS[f.k].name)}</b><small>${amt(f.balance, "native")} ${NETS[f.k].unit} · from ${esc(short(f.owner))}</small></span>${f.rescuing ? `<small class="sx-mut">already moving</small>` : ""}</div>`).join("")}</div>
      <div class="co-pts"><p>It moves to this wallet, ${esc(short(me))}, in 7 days. Your old wallet is frozen right away: anything it had waiting is cancelled.</p><p>Your watcher, if you have one, gets an alert and can stop it, in case this isn't you.</p><p>${P.found.length > 1 ? "One small network fee per network" : "One small network fee"}: paid from this wallet if it has a little ETH there, otherwise by Ecrin.</p></div>${err}</div>
      <div class="pfoot"><button class="btn primary xl" data-act="rs-go" ${P.busy ? "disabled" : ""}>${P.busy ? "Starting…" : "Move my Safe here"}</button></div>`;
  }
  if (P.st === "sent") return `${phead("Rescue a Safe")}<div class="co pad-x">
      <svg class="co-dia" viewBox="0 0 150 174" aria-hidden="true"><path class="b" d="M75 4 L146 87 L75 170 L4 87 Z" pathLength="100"/></svg>
      <h2 class="co-h">Your Safe is on its way</h2>
      <p class="sub co-c">It arrives in this wallet on ${new Date(P.at * 1000).toLocaleString(S.lang === "fr" ? "fr-CA" : "en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. Come back then and tap Finish on your Safe screen.</p>
      ${P.fails?.length ? `<p class="co-err">${esc(P.fails.join(" · "))}</p>` : ""}</div>
      <div class="pfoot"><button class="btn primary xl" data-act="close">Done</button></div>`;
  return `${phead("Rescue a Safe")}<div class="co pad-x">
    <p class="sub co-c">Type the 12 words of your rescue key. Ecrin finds the Safe they protect and moves it to this wallet. The words stay on this device and are forgotten after.</p>
    <label class="fld"><span>12 words, in order</span><textarea data-rs-w rows="4" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>${err}
    <p class="fine co-fine">${rescueNets().length ? `On ${andList([...new Set(rescueNets().map((k) => NETS[k].name))])}. ` : ""}Not audited.</p></div>
    <div class="pfoot"><button class="btn primary xl" data-act="rs-find" ${P.busy ? "disabled" : ""}>${P.busy ? "Looking for your Safe…" : "Find my Safe"}</button></div>`;
}
/** "6 months" from seconds (the heir's inactivity period). */
const months = (sec) => { const m = Math.round(Number(sec) / (30 * 86400)); return m >= 12 && m % 12 === 0 ? `${m / 12} year${m > 12 ? "s" : ""}` : `${m} month${m === 1 ? "" : "s"}`; };

/** A waiting rule change in words. `m` = the Safe's rules now; `on` = the commitments it already has. */
const ruleWords = (c, m, on = 0) => ({ SetWithdrawDelay: `Withdrawal delay: ${delay(m.withdrawDelay)} → ${delay(c.value)}`, SetRuleDelay: `Rule delay → ${delay(c.value)}`, SetDailyLimit: `Daily limit → ${c.value ? amt(Number(c.value), "native") : "none"}`, SetLockedUntil: "Lock date", SetGuardian: `Guardian → ${c.value ? short(String(c.value)) : "none"}`, AddTrusted: `Trust ${short(String(c.value))}`, RemoveTrusted: `Remove ${short(String(c.value))}`, SetTrustedWaits: c.value ? "Trusted sends wait: on" : "Trusted sends wait: off", SetNoExit: c.value ? "No emergency exit: on" : "No emergency exit: off", SetWatcher: c.value ? `Watcher → ${short(String(c.value))}` : "Remove watcher", SetHeir: c.value ? `Lost access · ${months(c.value.inactivity)}` : "Remove lost access protection", SetRescueKey: c.value ? "New rescue key" : "Remove rescue key", SetCommit: `Commitment: ${COMMIT_LIST.filter(([b]) => Number(c.value) & b && !(on & b)).map((x) => trText(x[1], S.lang)).join(", ")}` }[c.kind] || c.kind);
function rulesView() {
  const P = S.panel, vs = openVaults();
  // the rescue key's words live only while its screens are open
  if (P.edit !== "rescue") { P.rkWords = null; P.rk = null; }
  if (!S.all) return `${phead("Rules")}<div class="ap-card ap-load"><span class="sk">&nbsp;</span></div>`;
  if (!vs.length) return `${phead("Rules")}<div class="cv"><div class="cv-art">${I.shield}</div><h2>Open your Safe first</h2><p class="sub">Rules apply to your Safe on every network.</p></div><div class="pfoot"><button class="btn primary xl" data-act="panel" data-p="protect">${I.protect}Open my Safe</button></div>`;
  const m = vs[0].v.main, t = now() + (S.clockOff || 0);
  const busy = P.busy ? `<div class="ap-b note">${I.clock}<span>Updating every network…</span></div>` : "";
  const fmtLim = (r) => (r.v.main.dailyLimit ? `${amt(r.v.main.dailyLimit, "native")} ${NETS[r.k].unit}` : "No limit");
  const lockTxt = m.lockedUntil && t < m.lockedUntil ? `Frozen until ${new Date(m.lockedUntil * 1000).toLocaleDateString(numLoc())}` : "Off";
  const fams = [...new Set(vs.map((r) => famOf(r.k)))], gFams = fams.filter((f) => !["btc", "xrp"].includes(f));
  const guard = (f) => { const r = vs.find((x) => famOf(x.k) === f); return r?.v.main.guardian ? String(r.v.main.guardian) : ""; };
  const names = andList([...new Set(vs.map((r) => nname(NETS[r.k])))]);
  const intro = (t) => `<p class="p-intro">${t}</p>`;
  const trusted = vs.flatMap((r) => (r.v.main.trusted || []).map((a) => [famOf(r.k), String(a)])).filter((x, i, a) => a.findIndex((y) => y[1] === x[1]) === i);
  const pending = vs.flatMap((r) => (r.v.main.changes || []).map((c) => ({ ...c, k: r.k })));
  const label = (c) => ruleWords(c, m, COMMIT_LIST.reduce((x, [b]) => x | (committed(b) ? b : 0), 0));
  // Strict options exist only on Safes opened on contracts that have them (for now: the newest Sui Safe).
  const sv = vs.filter((r) => r.v.main.strict), stOn = (key) => sv.length > 0 && sv.every((r) => r.v.main.strict[key]);
  // Safe v2's people and keys, read from the first Safe on v2 (they're set on every v2 network together).
  const v2s = vs.filter((r) => r.v.v2), RL = v2s[0]?.v.roles || null;
  if (P.edit) {
    const E = {
      rescue: ["Rescue key", (() => {
        const err = P.err ? `<p class="co-err" role="alert">${esc(P.err)}</p>` : "";
        if (P.rk === "words") return `<div class="co">
          <h2 class="co-h">Write down your rescue key</h2>
          <p class="sub co-c">If your wallet is ever stolen, these 12 words move your Safe to a new wallet. They aren't your recovery phrase: keep them apart, on paper. Ecrin never stores them.</p>
          <p class="sub co-c"><i class="qr-badge">Quantum-ready</i> Built to resist quantum computers. It doesn't rely on the math they could break.</p>
          ${wordsTag("rescue")}<div class="co-words k-rescue">${(() => { const w = P.rkWords.split(" "); return [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11].map((i) => `<span><em>${i + 1}</em>${w[i]}</span>`).join(""); })()}</div>
          <button class="co-chk${P.rkOk ? " on" : ""}" data-act="rk-chk" role="checkbox" aria-checked="${!!P.rkOk}"><i>${P.rkOk ? I.check : ""}</i><span>I wrote them on paper, away from this device.</span></button></div>
          <div class="pfoot"><button class="btn primary xl" data-act="rk-step" data-s="quiz" ${P.rkOk ? "" : "disabled"}>Next: check three words</button></div>`;
        if (P.rk === "quiz") return `<div class="co">
          <p class="sub co-c">Type three of your words, so you know they're written down right. A rescue key with a mistake is worse than none.</p>
          <div class="stack">${P.rkQ.map((i) => `<label class="fld"><span>Word ${i + 1}</span><input data-rk-q="${i}" autocapitalize="off" autocomplete="off" spellcheck="false"/></label>`).join("")}</div>${err}
          <button class="co-link" data-act="rk-step" data-s="words">See the words again</button></div>
          <div class="pfoot"><button class="btn primary xl" data-act="rk-quiz">Set my rescue key</button></div>`;
        const set = !!RL?.rescueKey;
        return `${intro(set ? "Your rescue key is set. If your wallet is stolen, it moves your Safe to a new wallet: the move waits 7 days, and your old wallet is frozen meanwhile." : "12 words on paper that can move your Safe to a new wallet if this one is ever stolen. The move waits 7 days, with alerts, and freezes the old wallet meanwhile.")}
          <div class="co-pts"><p><i class="qr-badge">Quantum-ready</i> Built only from hashing, so quantum computers gain nothing against it.</p><p>Setting it up${set ? " again" : ""} waits ${delay(Math.max(m.ruleDelay, 7 * 86400))}, so nobody holding your wallet can do it in a hurry.</p>${RL?.watcher ? "" : "<p>Add a watcher too: if someone finds your paper, they can stop the move.</p>"}</div>
          <p class="fine">On ${andList(v2s.map((r) => NETS[r.k].name))}: ${v2s.length > 1 ? "one small network fee each" : "one small network fee"}. Not audited.</p>
          <div class="pfoot">${set ? `<button class="btn xl" data-act="rk-off">Remove</button>` : ""}<button class="btn primary xl" data-act="rk-step" data-s="words">${set ? "Replace with new words" : "Create my rescue key"}</button></div>`;
      })()],
      watcher: ["Watcher", `${intro(`Someone you trust who gets your alerts and can stop a withdrawal or freeze your Safe for 72 hours. They can never move your money or change your rules. Adding one waits ${delay(m.ruleDelay)}.`)}
        ${RL?.watcher ? `<div class="set-h">Your watcher</div><div class="sets"><div class="srow"><span class="ar-t"><b class="mono">${short(String(RL.watcher))}</b><small>since ${new Date(RL.watcherSince * 1000).toLocaleDateString(numLoc())}</small></span><button class="btn sm" data-act="rule-set" data-k="watcher" data-v="off">Remove</button></div></div>` : ""}
        <label class="fld"><span>${RL?.watcher ? "Replace with" : "Their wallet address"}</span><input data-watcher spellcheck="false" autocomplete="off" placeholder="0x…"/></label>
        <p class="fine">Set on ${andList(v2s.map((r) => NETS[r.k].name))}. ${v2s.length > 1 ? "One small network fee each." : "One small network fee."}</p>
        <div class="pfoot"><button class="btn primary xl" data-act="rule-set" data-k="watcher" data-need="[data-watcher]" disabled>${RL?.watcher ? "Replace watcher" : "Add watcher"}</button></div>`],
      heir: ["Lost access protection", `${intro("If you stop using your Safe for the time you pick, the person you choose can claim it. Their claim then waits 90 more days, with reminders to you, and your watcher can stop it once.")}
        ${RL?.heir ? `<div class="set-h">Now</div><div class="sets"><div class="srow"><span class="ar-t"><b class="mono">${short(String(RL.heir))}</b><small>after ${months(RL.inactivity)} without activity</small></span><button class="btn sm" data-act="rule-set" data-k="heir" data-v="off">Remove</button></div></div>` : ""}
        <label class="fld"><span>Who</span><input data-heir spellcheck="false" autocomplete="off" placeholder="Their wallet address (0x…)"/></label>
        <div class="set-h">After how long without activity</div>
        <div class="presets p3">${[3, 6, 12].map((mo) => `<button class="preset ${mo === 6 ? "on" : ""}" data-act="heir-m" data-heirm="${mo}" aria-pressed="${mo === 6}"><b>${mo === 12 ? "1 year" : `${mo} months`}</b></button>`).join("")}</div>
        <p class="fine">Any action of yours, even opening Ecrin and tapping “I'm still here”, restarts the count. Setting it up waits ${delay(m.ruleDelay)}.</p>
        <div class="pfoot"><button class="btn primary xl" data-act="rule-set" data-k="heir" data-need="[data-heir]" disabled>Save</button></div>`],
      delay: ["Withdrawal delay", `${intro(`How long anything leaving your Safe waits. Longer applies now; shorter waits ${delay(m.ruleDelay)}.`)}<div class="presets p3">${[[86400, "24 h"], [3 * 86400, "72 h"], [7 * 86400, "7 days"]].map(([v2, l]) => `<button class="preset ${m.withdrawDelay === v2 ? "on" : ""}" data-act="rule-set" data-k="delay" data-v="${v2}"><b>${l}</b></button>`).join("")}</div>`],
      limit: ["Daily limit", `${intro(`The most that can leave your Safe in a day, per network. Lower applies now; higher waits ${delay(m.ruleDelay)}. Enter 0 for no limit.`)}
        <div class="stack">${fams.map((f) => `<label class="fld"><span>${FAM[f].name} · ${FAM[f].unit} per day</span><input data-lim="${f}" inputmode="decimal" placeholder="${f === "evm" || f === "btc" ? "e.g. 0.5" : "e.g. 5"}"/></label>`).join("")}</div>
        <div class="pfoot"><button class="btn primary xl" data-act="rule-set" data-k="limit">Save limit</button></div>`],
      guardian: ["Guardian", `${intro(`Someone you trust who can release a real emergency faster. They can never start a withdrawal or choose where money goes. Changing it waits ${delay(m.ruleDelay)}.`)}
        <div class="stack">${gFams.map((f) => `<label class="fld"><span>Guardian's ${FAM[f].short || FAM[f].name} address${f === "evm" ? " (all Ethereum-style networks)" : ""}</span><input data-g="${f}" spellcheck="false" autocomplete="off" placeholder="${guard(f) ? esc(short(guard(f))) : FAM[f].ph}"/></label>`).join("")}</div>
        <div class="pfoot"><button class="btn primary xl" data-act="rule-set" data-k="guardian">Save guardian</button></div>`],
      trust: ["Trusted addresses", `${intro(`Your own addresses (exchange, cold wallet) that can be paid straight from the Safe. Adding one waits ${delay(m.ruleDelay)}; removing applies now.`)}
        ${trusted.length ? `<div class="set-h">Your trusted addresses</div><div class="sets">${trusted.map(([f, a]) => `<div class="srow tr-row"><span class="ar-t"><b class="mono">${short(a)}</b><small>${FAM[f]?.name || ""}</small></span><button class="btn sm" data-act="rule-set" data-k="untrust" data-f="${f}" data-a="${esc(a)}">Remove</button></div>`).join("")}</div>` : ""}
        <label class="fld"><span>Add an address</span><input data-trust spellcheck="false" autocomplete="off" placeholder="Paste an address"/></label>
        <div class="pfoot"><button class="btn primary xl" data-act="rule-set" data-k="trust" data-need="[data-trust]" disabled>Add address</button></div>`],
      strict: ["Strict options", `${intro(`For when you want no shortcut at all. Turning one on applies now. Turning it off waits ${delay(m.ruleDelay)}, and never before a freeze ends.`)}
        ${[["tw", "trustedWaits", "Trusted sends also wait", "Your trusted addresses lose their instant send. Everything leaving waits for your withdrawal delay."],
           ["nx", "noExit", "No emergency exit", "Your guardian can't release anything early. During a freeze, nothing leaves before its date, whoever asks."]].map(([w, key, t, d]) => {
          const on = stOn(key), forGood = w === "tw" && committed(COMMIT.tw);
          return `<div class="ap-card st-opt"><b>${t}</b><p class="sub">${d}</p>${forGood ? `<p class="cm-on">${I.lock}<span>On for good: a commitment</span></p>` : `<button class="btn ${on ? "" : "primary"}" data-act="rule-set" data-k="strict" data-w="${w}" data-v="${on ? "0" : "1"}">${on ? "Turn off (waits)" : "Turn on"}</button>`}</div>`; }).join("")}
        <p class="fine">On ${sv.map((r) => NETS[r.k].name).join(", ")}. Safes opened before these options existed keep their current rules.</p>`],
      commit: ["Commitments", `${intro(`Promises to yourself that can't be undone, for when you want protection from your own urges. Once one is on, nothing turns it off: not you, not Ecrin. The ones marked "waits first" start after ${delay(m.ruleDelay)}, so nobody can lock your money with a stolen key.`)}
        ${COMMIT_LIST.map(([b, t, d]) => { const on = committed(b), noG = b === COMMIT.guardian && !v2s.some((r) => r.v.main?.guardian);
          return `<div class="ap-card st-opt"><b>${t}</b><p class="sub">${d}</p>${on ? `<p class="cm-on">${I.lock}<span>On for good</span></p>` : noG ? `<p class="fine">Add a guardian first.</p>` : `<button class="btn primary" data-act="rule-set" data-k="commit" data-v="${b}">${b & COMMIT_WAITS ? "Turn on (waits first)" : "Turn on for good"}</button>`}</div>`; }).join("")}
        <p class="fine">On ${v2s.map((r) => NETS[r.k].name).join(", ")}. If your heir ever takes over your Safe, it starts without them.</p>`],
      freeze: ["Freeze your Safe", `${intro("For when something feels wrong: until the date you pick, nothing leaves your Safe on any network, including withdrawals already waiting. Rule changes still waiting are cancelled. You can still cancel a withdrawal, and your guardian can still release an emergency. A freeze can't be ended early.")}
        <div class="presets p3">${[[1, "24 hours"], [7, "7 days"], [30, "30 days"]].map(([d, l]) => `<button class="preset" data-act="rule-set" data-k="freeze" data-v="${d}"><b>${l}</b><small>until ${new Date((now() + d * 86400) * 1000).toLocaleDateString(S.lang === "fr" ? "fr-CA" : "en-US", { day: "numeric", month: "short" })}</small></button>`).join("")}</div>`],
    }[P.edit];
    return `${phead(E[0])}${busy}<div class="pad-x">${E[1]}</div>`;
  }
  const row = (k, ic, title, v) => `<button class="srow" data-act="rule-open" data-k="${k}"><span>${ic}${title}</span><span class="sv">${esc(v)} ${I.arrow}</span></button>`;
  const gSet = gFams.filter((f) => guard(f)).length;
  return `${phead("Rules")}${busy}
    <div class="rl-who"><span class="rl-coins">${["btc", "eth", "sol"].map((k) => `<span class="coin logo c-${k}" aria-hidden="true">${LOGOS[k]}</span>`).join("")}<i class="rl-more">+</i></span><b>Your Safe on all networks</b></div>
    <div class="sets">
      ${row("delay", I.clock, "Withdrawal delay", delay(m.withdrawDelay))}
      ${row("limit", I.out, "Daily limit", (() => { const l = vs.map(fmtLim).filter((x, i, a) => a.indexOf(x) === i); return l.length > 2 ? `${vs.filter((r) => r.v.main.dailyLimit).length} set` : l.join(" · "); })())}
      ${gFams.length ? row("guardian", I.shield, "Guardian", gSet === 0 ? (S.lang === "fr" ? "Aucun" : "None") : gFams.length === 1 ? short(guard(gFams[0])) : gSet === gFams.length ? "Set" : `${gSet} of ${gFams.length} set`) : ""}
      ${row("trust", I.check, "Trusted addresses", trusted.length ? `${trusted.length}` : "None")}
      ${row("freeze", I.lock, "Freeze", lockTxt)}
      ${vs.some((r) => isCo(r.k)) ? `<button class="srow" data-act="panel" data-p="corec"><span>${I.words}Recovery key</span><span class="sv">${esc(vs.filter((r) => isCo(r.k)).map((r) => NETS[r.k].fam === "btc" ? "Bitcoin" : "XRP").join(" · "))} ${I.arrow}</span></button>` : ""}
      ${sv.length ? row("strict", I.shield, "Strict options", [stOn("trustedWaits") && "Trusted wait", stOn("noExit") && "No exit"].filter(Boolean).join(" · ") || "Off") : ""}
    </div>
    ${v2s.length ? `<div class="set-h">People and keys</div><div class="sets">
      <button class="srow" data-act="rule-open" data-k="rescue"><span>${I.key}<span class="rk-t">Rescue key <i class="qr-badge">Quantum-ready</i></span></span><span class="sv">${RL?.rescueKey ? "Set" : "Set up"} ${I.arrow}</span></button>
      ${row("watcher", I.eye, "Watcher", RL?.watcher ? short(String(RL.watcher)) : "Add")}
      ${row("heir", I.users, "Lost access protection", RL?.heir ? months(RL.inactivity) : "Set up")}
      ${row("commit", I.lock, "Commitments", (() => { const n = COMMIT_LIST.filter(([b]) => committed(b)).length; return n ? `${n} on` : "None"; })())}
    </div>
    ${RL?.rescueKey && !RL?.watcher ? `<p class="fine rk-nudge">${I.warn} If someone finds your rescue key, nobody can stop them. Add a watcher.</p>` : ""}` : ""}
    ${pending.length ? `<div class="list-h"><b>Waiting changes</b><span>cancel any time</span></div><section class="list">${(() => {
      // The same change made on several networks is one row: one Apply, one Cancel for all of them.
      const groups = []; for (const c of pending) { const key = label(c.change); let g = groups.find((x) => x.key === key); if (!g) groups.push((g = { key, items: [] })); g.items.push(c); }
      return groups.map((g) => { const at = Math.max(...g.items.map((c) => c.readyAt)), ready = at <= t, list = g.items.map((c) => `${c.k}:${c.id}`).join(","), n = g.items.length;
        return `<div class="wrow ${ready ? "ready" : ""}"><span class="cstack">${coin(g.items[0].k)}${n > 1 ? `<span class="cmini wr-n">${n}</span>` : ""}</span><span class="wr-t"><b>${esc(g.key)}</b><small>${n > 1 ? `${n} networks` : NETS[g.items[0].k].name} · <span class="wr-st">${ready ? "Ready to apply" : `in ${dur(at - t)}`}</span></small></span><span class="wr-r">${ready ? `<button class="btn sm primary" data-act="rc-apply" data-list="${list}" data-ck="${esc(chKey(g.items[0].change))}">Apply</button>` : ""}<button class="btn sm wr-x" data-act="rc-cancel" data-list="${list}" data-ck="${esc(chKey(g.items[0].change))}">Cancel</button></span></div>`; }).join(""); })()}</section>` : ""}`;
}

// Android's back button and back gesture (the app asks this first): close what's on top, like the ‹ arrow.
// Returns false only on the home screen with nothing open, and the app then goes to the background.
globalThis.ecrinBack = () => {
  const bg = [...document.querySelectorAll(".ask-bg")].at(-1); if (bg) { bg.click(); return true; }
  const sbk = document.querySelector("#panel .sheet-bk"); if (sbk) { sbk.click(); return true; }
  if (!S.panel) return false;
  const pane = [...document.querySelectorAll("#panel .pane")].at(-1);
  const b = pane?.querySelector(".phead .ib") || pane?.querySelector("[data-act=close]");
  if (b) b.click(); else closePanel();
  return true;
};
