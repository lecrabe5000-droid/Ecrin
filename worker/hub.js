// AlertHub: one Durable Object (SQLite) that holds alert subscriptions and runs the minute-by-minute check.
// Channels: Telegram (TELEGRAM_BOT_TOKEN secret) and email through Resend (RESEND_API_KEY secret, from
// ALERTS_FROM or alerts@ecrinprotocol.app). Each channel switches on when its secret is set.
import { DurableObject } from "cloudflare:workers";
import { CONFIG } from "../app/config.js";
import { EVM_NETS, EVM_MAIN } from "../app/config-evm.js";
// Every Safe contract alerts follow: the test networks', and the early-access ones on main networks (read only).
const WATCH_EVM = { ...EVM_NETS, ...Object.fromEntries(Object.entries(EVM_MAIN).filter(([, n]) => n.address)) };
// The most blocks a network's RPC returns logs for in one request (2,000 where not listed). Arbitrum's public RPCs
// (publicnode, dRPC free) stop at 100; HyperEVM's at 1,000.
const LOG_SPAN = { arb: 100, arbm: 100, hypem: 1000, hype: 1000 };
// Log requests a minute per network (1 where not listed). One run of the alarm may make only so many requests
// (Cloudflare's per-run cap) and the public RPCs rate-limit bursts, so only Arbitrum, which makes ~240 blocks a
// minute and is read 100 at a time, gets more.
const LOG_REQS = { arb: 6, arbm: 4 }; // (Arbitrum Sepolia is read every other minute)
// Seconds per block, and how many hours behind a network may be before it skips ahead (6 where not listed). Skipped
// blocks are never read, so an alert in them is lost: only skip what's too old to help. Arbitrum catches up slowly.
const BLOCK_SEC = { eth: 12, ethm: 12, hoodi: 12, arb: 0.25, arbm: 0.25, bnbm: 0.45, base: 0.2, basem: 0.2, avaxm: 1, polm: 1.5, hypem: 1, hype: 1, tron: 3 };
// BNB's and Optimism's RPCs answer about 1 and 2 hours back, then "Archive requests require a personal token".
const KEEP_H = { arb: 2, arbm: 2, bnbm: 1, opm: 2 };
// Networks whose logs are read through their second RPC: publicnode's Arbitrum answers only the last few blocks
// ("Archive requests require a personal token"), dRPC answers any depth in 100-block windows.
const LOG_RPC2 = { arbm: true };
// Read before the second RPC when the first refuses. BNB: publicnode turns this server away for minutes at a time, and
// dRPC's free plan refuses most BNB requests. 48 Club (a BNB Chain validator) answers its latest 250 blocks, about two
// minutes: enough when it's asked every minute. Checked Dec 21 against publicnode: same logs.
// Polygon's test network: publicnode refuses this server and dRPC's free plan times out, for minutes at a time (Jan 2).
const LOG_NEAR = { bnbm: { url: "https://rpc-bsc.48.club", span: 240 }, pol: { url: "https://polygon-amoy.api.onfinality.io/public", span: 900 } };
// Requests the second RPC gets in one minute where it answers only now and then: when it does, catch up at once.
const LOG_CATCH = { pol: 8 };
// Tron: the Safe (EcrinVaultTron) logs the same events, and TronGrid answers the same JSON-RPC (eth_getLogs, eth_call).
// Followed by the owner's address in hex; shown in Tron's T… form.
const WATCH_TRON = Object.fromEntries(Object.entries({ tron: ["nile", "https://nile.trongrid.io/jsonrpc"], tronm: ["mainnet", "https://api.trongrid.io/jsonrpc"] })
  .filter(([, [k]]) => TRON_DEPLOYED[k]?.hex).map(([net, [k, rpcUrl]]) => [net, { rpc: rpcUrl, address: TRON_DEPLOYED[k].hex, usdc: null, real: k === "mainnet" }]));
/** A 0x… Ethereum-style address as Tron shows it (T…: base58check of 0x41 and the 20 bytes). */
async function toTronAddr(hex) {
  const b = Uint8Array.from([0x41, ...String(hex).replace(/^0x/, "").padStart(40, "0").match(/../g).map((x) => parseInt(x, 16))]);
  const h1 = new Uint8Array(await crypto.subtle.digest("SHA-256", b)), h2 = new Uint8Array(await crypto.subtle.digest("SHA-256", h1));
  return base58(Uint8Array.from([...b, ...h2.slice(0, 4)]));
}
import { SOL_USDC, RECV_TOKENS } from "../app/config-tokens.js";
import { TRON_DEPLOYED } from "../app/deployments-tron.js";
import { faucetSend } from "./faucet.js";
import { relayRescue, relayFinish, relayAddress, checkRequest, RelayError } from "./relay.js";
import { handlePrices } from "./prices.js";
import { readAmount, usdOfEvent, staysQuiet } from "./alertmin.js";
import { priceAlertInput, priceAlertDue, priceAlertText, priceAlertPrivate } from "./pricealert.js";
import { emailFrom, emailPage, webPage, maskMail } from "./email.js";
import { RECV, goodAddr, readBalances, step as recvStep, receivedText, receivedPrivate, assetKey } from "./received.js";
import { newVapidKeys, vapidPublic, sendPush, allowedEndpoint, setFcm, lastPushErr, fcmReady, realDevice } from "./push.js";
import { CoSafe } from "./cosafe/core.js";
import { realChain } from "./cosafe/chain.js";
import { RuleError } from "./cosafe/rules.js";
import { alertLinks, lookLink, base58, b64, decodeSolVault, decodeSolTokenVault, emptyTokenSnap, tokenVaultAddresses, tokenAmount, diffSol, decodeEvmLog, message, privateAlert, whenFull, ownerTopic, short, esc, NETS, USDC, suiSnap, decodeV2Log, v2Recipients, messageV2, decodeRoles, decodeRoleTimes, GET_ROLES, GET_VAULT, GET_TOKEN_VAULT, heldNow, stillHereDue, reminder } from "./alerts.js";

const SITE = "https://ecrinprotocol.app";
// The Bitcoin and XRP Safes (kept by the co-signer, ./cosafe): alerts follow each Safe's own address on its own network.
const COSAFE_NAME = { btc: "Bitcoin Testnet4", btcm: "Bitcoin", xrp: "XRP Ledger Testnet", xrpm: "XRP Ledger" };
const NET_NAME = { ...Object.fromEntries(Object.entries(NETS).map(([k, n]) => [k, n.name])), ...COSAFE_NAME };
const isCoSafe = (net) => net in COSAFE_NAME;
// Sui and Tron: each network's Safes are followed on their own (an address there isn't an Ethereum address)
const OWN_NETS = new Set(["sui", "suim", "tron", "tronm"]);
const isEvm = (net) => net !== "sol" && !isCoSafe(net) && !OWN_NETS.has(net);
/** One switch covers every network of a family: a Solana wallet's alerts, or an Ethereum address on all EVM networks. */
const famWhere = (net) => (isCoSafe(net) || OWN_NETS.has(net) ? `net = '${net}'` : isEvm(net) ? "net != 'sol' AND net NOT IN ('btc', 'btcm', 'xrp', 'xrpm', 'sui', 'suim', 'tron', 'tronm')" : "net = 'sol'");
const SUI_ADDR = /^0x[0-9a-fA-F]{64}$/, SUI_GQL = { sui: "https://graphql.testnet.sui.io/graphql", suim: "https://graphql.mainnet.sui.io/graphql" };
const SOL_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, ETH_ADDR = /^0x[0-9a-fA-F]{40}$/, EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
/** What one subscription covers, in words: an Ethereum-style owner is watched on every Ethereum network. */
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const scopeName = (net, fr) => (isCoSafe(net) || net in SUI_GQL || !isEvm(net) ? NET_NAME[net] || net : fr ? "tous les réseaux Ethereum" : "every Ethereum network");
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const token = (n = 24) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** The secret Telegram echoes back on every webhook call, derived from the bot token so there is nothing else to configure. */
export const webhookSecret = async (tok) => (await sha256hex("ecrin-webhook:" + tok)).slice(0, 48);

/** A token's symbol and decimals. The coins Ecrin knows need no reading; any other is read once from the token (symbol as
 *  a string or as bytes32; cleaned for display), on the network's second RPC when the first doesn't answer. A failed read
 *  is never remembered: the next alert tries again. Without an answer, the alert names the address and gives no amount. */
const KNOWN_TOK = new Map([["arbm:0x912ce59144191c1204e64559fe8253a0e49e6548", ["ARB", 18]], ["opm:0x4200000000000000000000000000000000000042", ["OP", 18]],
  ...Object.entries(RECV_TOKENS).flatMap(([net, l]) => Object.entries(l).filter(([, [a]]) => ETH_ADDR.test(a)).map(([k, [a, dec]]) => [`${net}:${a.toLowerCase()}`, [k.slice(0, 4).toUpperCase(), dec]]))]);
const TOK_ASSET = new Map();
const NAMES = new Set(["USDC", "USDT", "ETH", "BTC", "SOL", "BNB", "POL", "AVAX", "HYPE", "XRP", "SUI", "TRX", "ARB", "OP"]);
const borrowed = (sym) => /[^\x20-\x7e]/.test(sym) || NAMES.has(sym.toUpperCase().replace(/[^A-Z0-9]/g, ""));
export async function tokenAsset(net, E, asset) {
  const key = `${net}:${String(asset.token).toLowerCase()}`, known = KNOWN_TOK.get(key);
  if (known) return { unit: known[0], decimals: known[1], token: asset.token };
  if (TOK_ASSET.has(key)) return TOK_ASSET.get(key);
  for (const url of [...new Set([E.rpc, E.rpc2].filter(Boolean))]) { const got = await readTok(url, asset); if (got) { TOK_ASSET.set(key, got); return got; } }
  return { ...asset, decimals: null };
}
async function readTok(url, asset) {
  const call = (data) => rpc(url, "eth_call", [{ to: asset.token, data }, "latest"]).catch(() => "0x");
  const [s, d] = await Promise.all([call("0x95d89b41"), call("0x313ce567")]);
  let sym = "";
  try {
    const h = String(s).slice(2);
    if (h.length > 128) { const len = parseInt(h.slice(64, 128), 16); sym = new TextDecoder().decode(Uint8Array.from(h.slice(128, 128 + len * 2).match(/../g) || [], (b) => parseInt(b, 16))); }
    else if (h.length === 64) sym = new TextDecoder().decode(Uint8Array.from(h.match(/../g), (b) => parseInt(b, 16))).replace(/\0+$/, "");
  } catch (_) {}
  sym = sym.replace(/[^\p{L}\p{N}._-]/gu, "").slice(0, 12);
  const dec = parseInt(String(d).slice(2) || "", 16);
  // A token can call itself anything. One that borrows a name Ecrin knows (or uses look-alike letters) goes by its address.
  if (sym && borrowed(sym)) sym = asset.unit;
  return sym && Number.isFinite(dec) && dec <= 36 ? { unit: sym, decimals: dec, token: asset.token } : null;
}
async function rpc(url, method, params) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000) }); // one that hangs doesn't hold up the others
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

/** A page an email's link opens (worker/email.js has the design). */
const page = (title, body, icon = "check", lang = "en", form = "", more = {}) => new Response(webPage({ title, body, icon, lang, form, ...more }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
const wantsFr = (request) => /^\s*fr\b/i.test(request?.headers?.get("accept-language") || "");

// ------------------------------------------------------------------ the hub

/** Every check of one minute, in order: real money first. The worker's cron runs them one after the other, because calls
 *  that reach the hub at the same moment share one allowance of outgoing requests (Dec 21–22: with four at once, HyperEVM,
 *  the last network, went without some minutes). */
export const CHECKS = [...Object.keys(WATCH_EVM).filter((k) => WATCH_EVM[k].real).map((k) => `/ticknet?net=${k}`), "/tick", "/recv", "/tickrelay",
  ...Object.keys(WATCH_EVM).filter((k) => !WATCH_EVM[k].real && WATCH_EVM[k].address).map((k) => `/ticknet?net=${k}`)];
export async function runChecks(send, at) {
  const go = async (path) => { // one that fails never stops the others
    try { const r = await send(`${path}${path.includes("?") ? "&" : "?"}at=${at}`); return !!(await r?.json?.())?.again; } catch (e) { console.error("check", path, e); return false; }
  };
  // A real-money network every source refused gets a second try at the end of the round, seconds later: free RPCs refuse
  // in short bursts, and none of nine other free ones tried for Base is usable (Dec 22).
  const again = []; for (const path of CHECKS) if (await go(path)) again.push(path);
  for (const path of again) await go(path);
}
/** One home or phone can use a whole range of IPv6 addresses: count the range (/64) as one connection. */
const netOfIp = (ip) => (ip.includes(":") ? ip.split("::")[0].split(":").slice(0, 4).join(":") : ip);

export class AlertHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    setFcm(env.FCM_SERVICE_ACCOUNT);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pending (code TEXT PRIMARY KEY, net TEXT, owner TEXT, vault TEXT, created INTEGER, chat TEXT);
      CREATE TABLE IF NOT EXISTS subs (chat TEXT, net TEXT, owner TEXT, vault TEXT, created INTEGER, PRIMARY KEY (chat, net, owner));
      CREATE TABLE IF NOT EXISTS emails (email TEXT, net TEXT, owner TEXT, vault TEXT, token TEXT UNIQUE, confirmed INTEGER, created INTEGER, PRIMARY KEY (email, net, owner));
      CREATE TABLE IF NOT EXISTS snaps (net TEXT, k TEXT, data TEXT, PRIMARY KEY (net, k));
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS pushes (endpoint TEXT PRIMARY KEY, net TEXT, owner TEXT, vault TEXT, p256dh TEXT, auth TEXT, lang TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS waitlist (email TEXT PRIMARY KEY, lang TEXT, token TEXT UNIQUE, confirmed INTEGER, created INTEGER);`);
    // Each subscription remembers its language (en / fr); added after launch, so older rows read as English.
    for (const t of ["pending", "subs", "emails"]) { try { this.sql.exec(`ALTER TABLE ${t} ADD COLUMN lang TEXT`); } catch (_) {} }
    // One device can follow several wallets (a Solana one and an Ethereum one), so device subscriptions are keyed by both.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT, net TEXT, owner TEXT, vault TEXT, p256dh TEXT, auth TEXT, lang TEXT, created INTEGER, PRIMARY KEY (endpoint, owner));
      INSERT OR IGNORE INTO push_subs SELECT endpoint, net, owner, vault, p256dh, auth, lang, created FROM pushes;
      DELETE FROM pushes;`);
    // Dec 2026: one device follows a Safe per network (the same Sui address on Testnet and mainnet), so the key adds the
    // network. Moved once; an Ethereum address on several networks still pushes once (notify groups by device).
    if (!/PRIMARY KEY \(endpoint, net, owner\)/.test(this.sql.exec("SELECT sql FROM sqlite_master WHERE name = 'push_subs'").one().sql)) {
      this.sql.exec(`ALTER TABLE push_subs RENAME TO push_subs_old;
        CREATE TABLE push_subs (endpoint TEXT, net TEXT, owner TEXT, vault TEXT, p256dh TEXT, auth TEXT, lang TEXT, created INTEGER, PRIMARY KEY (endpoint, net, owner));
        INSERT OR IGNORE INTO push_subs SELECT endpoint, net, owner, vault, p256dh, auth, lang, created FROM push_subs_old;
        DROP TABLE push_subs_old;`);
    }
    try { this.sql.exec("ALTER TABLE pending ADD COLUMN also TEXT"); } catch (_) {}
    this.sql.exec("CREATE TABLE IF NOT EXISTS faucet (addr TEXT, ip TEXT, at INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS relay_log (k TEXT, at INTEGER)");
    // Safe v2: the amount from which a watcher wants alerts, and what started leaving each watched Safe in the last day
    this.sql.exec("CREATE TABLE IF NOT EXISTS watch_min (watcher TEXT, owner TEXT, usd INTEGER, at INTEGER, PRIMARY KEY (watcher, owner)); CREATE TABLE IF NOT EXISTS watch_day (owner TEXT, k TEXT, usd REAL, at INTEGER, PRIMARY KEY (owner, k));");
    // Safe v2 reminders: when each owner was last looked at and told; claims in progress; and where each Safe has sent before
    this.sql.exec("CREATE TABLE IF NOT EXISTS v2_look (net TEXT, owner TEXT, at INTEGER, active INTEGER, stage INTEGER, PRIMARY KEY (net, owner)); CREATE TABLE IF NOT EXISTS v2_claims (net TEXT, owner TEXT, at INTEGER, told INTEGER, stage INTEGER, PRIMARY KEY (net, owner)); CREATE TABLE IF NOT EXISTS v2_dest (net TEXT, owner TEXT, dest TEXT, PRIMARY KEY (net, owner, dest));");
    this.sql.exec("CREATE TABLE IF NOT EXISTS relay_finish (net TEXT, owner TEXT, at INTEGER, PRIMARY KEY (net, owner))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS reports (at INTEGER, ip TEXT, text TEXT, contact TEXT, info TEXT)");
    // Price alerts: one notification when a coin goes above or below a price, then the alert is gone.
    this.sql.exec("CREATE TABLE IF NOT EXISTS push_private (endpoint TEXT PRIMARY KEY)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS price_alerts (endpoint TEXT, p256dh TEXT, auth TEXT, lang TEXT, cg TEXT, dir TEXT, price REAL, created INTEGER, PRIMARY KEY (endpoint, cg, dir, price))");
    try { this.sql.exec("ALTER TABLE price_alerts ADD COLUMN last TEXT"); } catch (_) {}
    this.sql.exec("CREATE TABLE IF NOT EXISTS cosafes (id TEXT PRIMARY KEY, data TEXT)");
    // Money received in the Wallet (received.js): which devices follow which wallets, each wallet's last balances on each
    // network, and what a Safe just released to its own owner (that has its own alert, so it isn't announced twice).
    this.sql.exec(`CREATE TABLE IF NOT EXISTS recv_subs (endpoint TEXT, fam TEXT, addr TEXT, p256dh TEXT, auth TEXT, lang TEXT, quiet INTEGER, created INTEGER, PRIMARY KEY (endpoint, fam, addr));
      CREATE INDEX IF NOT EXISTS recv_subs_addr ON recv_subs (fam, addr);
      CREATE TABLE IF NOT EXISTS new_devices (ip TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS mail_tries (email TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS recv_emails (email TEXT, fam TEXT, addr TEXT, token TEXT UNIQUE, confirmed INTEGER, created INTEGER, lang TEXT, quiet INTEGER, tries INTEGER, day INTEGER, n INTEGER, PRIMARY KEY (email, fam, addr));
      CREATE TABLE IF NOT EXISTS recv_bal (net TEXT, addr TEXT, data TEXT, PRIMARY KEY (net, addr));
      CREATE TABLE IF NOT EXISTS recv_out (net TEXT, addr TEXT, asset TEXT, amount TEXT, at INTEGER)`);
    // MoonPay purchases and sales, as MoonPay's signed webhooks report them (kept a week): see buy.js
    this.sql.exec("CREATE TABLE IF NOT EXISTS ramp (ext TEXT PRIMARY KEY, data TEXT, at INTEGER)");
  }

  // --- The co-signer for the Bitcoin and XRP Safes (./cosafe/core.js). Off until COSIGNER_SEED is set in Cloudflare.
  // One request at a time, so two requests for the same Safe can never both pass the same rule.
  async cosafe(request) {
    if (!this.env.COSIGNER_SEED) return json({ error: "The Bitcoin and XRP Safes aren't open yet." }, 503);
    if (!this.cs) {
      const sql = this.sql, nets = String(this.env.COSAFE_NETS || "btc,xrp").split(",").map((x) => x.trim()).filter((x) => /^(btc|xrp)m?$/.test(x));
      const store = { get: async (id) => { const r = sql.exec("SELECT data FROM cosafes WHERE id = ?", id).toArray()[0]; return r ? JSON.parse(r.data) : null; },
        put: async (id, v) => { sql.exec("INSERT INTO cosafes (id, data) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data", id, JSON.stringify(v)); } };
      this.cs = new CoSafe({ seed: this.env.COSIGNER_SEED, store, chain: realChain, nets, alert: (s, kind, d) => this.cosafeAlert(s, kind, d) });
    }
    const body = await request.json().catch(() => null);
    const run = (this.csQueue || Promise.resolve()).then(() => this.cs.handle(body || {}));
    this.csQueue = run.catch(() => {});
    try { return json(await run); }
    catch (e) { if (e instanceof RuleError) return json({ error: e.message, code: e.code }, 400); console.error(e); return json({ error: "Ecrin's co-signer couldn't answer right now. Try again." }, 502); }
  }
  async cosafeAlert(s, kind, d) {
    const coin = s.net.startsWith("btc") ? "BTC" : "XRP", div = coin === "BTC" ? 1e8 : 1e6, amt = (a) => `${Number(BigInt(a)) / div} ${coin}`;
    const when = (t) => { const h = Math.max(0, Math.round((t - Date.now() / 1000) / 3600)); return h >= 48 ? `${Math.round(h / 24)} d` : `${h} h`; }, day = (t, fr) => `<b>${whenFull(t, fr)}</b>`; // the countdown for the phone, the date itself for an inbox
    const text = (fr, push) => {
      const by = (t) => (push ? `${fr ? "dans" : "in"} ${when(t)}` : `${fr ? "le" : ""} ${day(t, fr)}`.trim());
      const head = `<b>Safe ${esc(short(s.address))}</b> · ${NET_NAME[s.net]}\n`;
      if (kind === "request") return head + (fr ? `Retrait demandé : ${amt(d.amount)} vers <code>${esc(short(d.dest))}</code>. Il pourra partir ${by(d.readyAt)}.\nCe n'est pas vous ? Annulez-le dans Ecrin.` : `Withdrawal requested: ${amt(d.amount)} to <code>${esc(short(d.dest))}</code>. It can leave ${by(d.readyAt)}.\nNot you? Cancel it in Ecrin.`);
      if (kind === "cancel") return head + (fr ? "Un retrait a été annulé. L'argent reste dans le Safe." : "A withdrawal was cancelled. The money stays in the Safe.");
      if (kind === "change") return head + (fr ? "Un changement de règle a été demandé. Il attend avant de s'appliquer.\nCe n'est pas vous ? Annulez-le dans Ecrin." : "A rule change was requested. It waits before it applies.\nNot you? Cancel it in Ecrin.");
      if (kind === "sent") return head + (fr ? `Retrait libéré : ${amt(d.amount)} vers <code>${esc(short(d.dest))}</code> sort du Safe.` : `Withdrawal released: ${amt(d.amount)} to <code>${esc(short(d.dest))}</code> is leaving the Safe.`);
      if (kind === "trusted") return head + (fr ? `Envoyé à une adresse de confiance : ${amt(d.amount)} vers <code>${esc(short(d.dest))}</code>.` : `Sent to a trusted address: ${amt(d.amount)} to <code>${esc(short(d.dest))}</code>.`);
      if (kind === "rescue") return head + (fr ? `Votre clé de récupération a demandé de tout déplacer vers <code>${esc(short(d.to))}</code>. Ça partira ${by(d.readyAt)}.\nCe n'est pas vous ? Arrêtez-le dans Ecrin.` : `Your recovery key asked to move everything to <code>${esc(short(d.to))}</code>. It can leave ${by(d.readyAt)}.\nNot you? Stop it in Ecrin.`);
      if (kind === "rescueStopped") return head + (fr ? "Le déplacement a été arrêté. L'argent reste dans le Safe." : "The move was stopped. The money stays in the Safe.");
      if (kind === "rescueDone") return head + (fr ? "Votre clé de récupération déplace tout vers un nouveau Safe." : "Your recovery key is moving everything to a new Safe.");
      return null;
    };
    await this.notify(s.net, { col: "owner", val: s.address }, (lang) => { const t = text(lang === "fr"); return t ? { text: t, push: text(lang === "fr", true), links: [] } : null; }).catch((e) => console.error(e));
  }

  get(k) { return this.sql.exec("SELECT v FROM kv WHERE k = ?", k).toArray()[0]?.v ?? null; }
  set(k, v) { this.sql.exec("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", k, String(v)); }

  // --- Telegram
  async tg(method, body) {
    const r = await fetch(`https://api.telegram.org/bot${this.env.TELEGRAM_BOT_TOKEN}/${method}`, { signal: AbortSignal.timeout(10000), method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json().catch(() => ({ ok: false }));
  }
  async say(chat, text, net, links, lang) {
    const body = { chat_id: chat, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } };
    if (net) { const ls = links?.length ? links : [{ label: lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", url: `${SITE}/app?net=${net}&tab=vault` }]; body.reply_markup = { inline_keyboard: ls.map((l) => [{ text: l.label, url: l.url }]) }; }
    const r = await this.tg("sendMessage", body);
    // The person blocked the bot or deleted the chat: stop sending there.
    if (!r.ok && r.error_code === 403) this.sql.exec("DELETE FROM subs WHERE chat = ?", String(chat));
    return r.ok;
  }

  // --- email
  async mail(to, subject, html, unsub) {
    const headers = unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
    const r = await fetch("https://api.resend.com/emails", {
      signal: AbortSignal.timeout(10000), method: "POST", headers: { authorization: `Bearer ${this.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: this.env.ALERTS_FROM || "Ecrin Alerts <alerts@ecrinprotocol.app>", to: [to], subject, html, headers }),
    });
    if (!r.ok) {
      // Resend's own explanation (e.g. "The ecrinprotocol.app domain is not verified"): never contains the key.
      const j = await r.json().catch(() => ({})); this.mailErr = `${r.status} ${j.name || ""}: ${String(j.message || "").slice(0, 200)}`.trim();
      console.error("resend", this.mailErr);
    }
    return r.ok;
  }
  async emailAlert(row, m, net) {
    const { text, links } = m, { subject, ...parts } = emailFrom(text), M = m.mail, unsub = `${SITE}/api/alerts/unsub?t=${row.token}`;
    const [l, l2] = links?.length ? links : [{ label: row.lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", url: `${SITE}/app?net=${net}&tab=vault` }];
    return this.mail(row.email, M ? `Ecrin · ${M.title}${M.lead ? (row.lang === "fr" ? ` : ${M.lead}` : `: ${M.lead}`) : ""}` : subject, emailPage({ ...(M || parts), icon: m.icon || (m.urgent ? "time" : "mail"), button: [l.label, l.url], kind: m.urgent ? "cancel" : "quiet", second: l2 && [l2.label, l2.url], secondNote: l2?.note, unsub, lang: row.lang }), unsub);
  }

  /** Sends one alert to every Telegram chat and confirmed email watching this vault, each in its own language.
   *  `render(lang)` returns { text, links } or null. */
  async notify(net, match, render) {
    const cache = {}, get = (lang) => (lang in cache ? cache[lang] : (cache[lang] = render(lang === "fr" ? "fr" : "en")));
    const fw = famWhere(net);
    if (this.env.TELEGRAM_BOT_TOKEN) for (const s of this.sql.exec(`SELECT chat, MAX(lang) AS lang FROM subs WHERE ${fw} AND ${match.col} = ? GROUP BY chat`, match.val).toArray()) { const m = get(s.lang); if (m) await this.say(s.chat, m.text, net, m.links, s.lang); }
    if (this.env.RESEND_API_KEY) for (const e of this.sql.exec(`SELECT email, MIN(token) AS token, MAX(lang) AS lang FROM emails WHERE confirmed = 1 AND ${fw} AND ${match.col} = ? GROUP BY email`, match.val).toArray()) { const m = get(e.lang); if (m) await this.emailAlert(e, m, net); }
    const pushes = this.sql.exec(`SELECT endpoint, MAX(p256dh) AS p256dh, MAX(auth) AS auth, MAX(lang) AS lang FROM push_subs WHERE ${fw} AND ${match.col} = ? GROUP BY endpoint ORDER BY MIN(created)`, match.val).toArray();
    if (pushes.length) {
      const keys = await this.vapid();
      const send = async (p) => {
        const m = get(p.lang);
        if (!m) return;
        const full = AlertHub.pushPayload(m.push || m.text, m.links, net), status = await sendPush(p, this.hides(p.endpoint) ? privateAlert(full, p.lang) : full, keys).catch(() => 0);
        this.noteSend(p.endpoint.startsWith("fcm:") ? "app" : "web", status);
        // The browser unsubscribed or the subscription expired: forget it.
        if (status === 404 || status === 410) this.forgetDevice(p.endpoint);
      };
      for (let i = 0; i < pushes.length; i += 10) await Promise.all(pushes.slice(i, i + 10).map(send)); // ten at a time: one slow device doesn't hold the others up
    }
  }

  // Test coins: one claim per wallet a day, three per connection a day, and a daily cap for the whole faucet.
  /** Solana devnet for the faucet and alerts: SOL_RPC (a private node, e.g. Helius devnet) when set. Solana's public
   *  server refuses Cloudflare's addresses ("Your IP or provider is blocked"), so without it these calls fail. */
  get solRpc() { return /^https:\/\//.test(this.env.SOL_RPC || "") ? this.env.SOL_RPC : CONFIG.rpc; }

  /** A tester's "Report a problem": kept here, and sent to the team by email (REPORT_EMAIL) and/or Telegram
   *  (REPORT_TELEGRAM_CHAT, through the alerts bot). Never holds keys or balances: the wallet doesn't send them. */
  async report(request) {
    const b = await request.json().catch(() => ({})), clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
    const text = clip(b.text, 2000), contact = clip(b.contact, 80), info = b.info && typeof b.info === "object" ? b.info : {};
    if (text.length < 5) return json({ error: "Tell us a little more about what happened." }, 400);
    const ip = request.headers.get("cf-connecting-ip") || "?", now = Date.now();
    this.sql.exec("DELETE FROM reports WHERE at < ?", now - 90 * 86400_000);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM reports WHERE ip = ? AND at > ?", ip, now - 86400_000).one().n >= 10) return json({ error: "Thanks, we have your reports. Send more tomorrow." }, 429);
    const details = ["version", "net", "screen", "platform", "lang", "size", "agent", "error"].map((k) => [k, clip(info[k], k === "agent" ? 200 : 160)]).filter(([, v]) => v);
    this.sql.exec("INSERT INTO reports (at, ip, text, contact, info) VALUES (?, ?, ?, ?, ?)", now, ip, text, contact, JSON.stringify(Object.fromEntries(details)));
    const support = b.kind === "support", title = support ? "Ecrin support request" : "Ecrin report";
    const body = `${title}\n\n${text}\n\nFrom: ${contact || "anonymous"}\n${details.map(([k, v]) => `${k}: ${v}`).join("\n")}${contact ? "" : "\n(no contact given: they can't be answered directly)"}`;
    const tasks = [], via = [];
    if (this.env.REPORT_TELEGRAM_CHAT && this.env.TELEGRAM_BOT_TOKEN) { via.push("telegram"); tasks.push(this.tg("sendMessage", { chat_id: this.env.REPORT_TELEGRAM_CHAT, text: body.slice(0, 4000), link_preview_options: { is_disabled: true } }).then((r) => !!r?.ok)); }
    if (/@/.test(this.env.REPORT_EMAIL || "") && this.env.RESEND_API_KEY) {
      const h = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
      via.push("email"); tasks.push(this.mail(this.env.REPORT_EMAIL, `${support ? "Support" : "Report"}: ${text.slice(0, 60)}`, `<pre style="white-space:pre-wrap;font:14px/1.5 -apple-system,Segoe UI,sans-serif">${h(body)}</pre>`));
    }
    const done = await Promise.allSettled(tasks);
    // Whether the team was actually told (never where): stored either way, so nothing is lost.
    const delivered = Object.fromEntries(via.map((k, i) => [k, done[i].status === "fulfilled" && done[i].value === true]));
    if (!via.length || Object.values(delivered).some((v) => !v)) console.error("report not delivered", JSON.stringify(delivered), via.length ? this.mailErr || "" : "no REPORT_EMAIL / REPORT_TELEGRAM_CHAT set");
    return json({ ok: true, delivered });
  }

  /** Safe v2 rescue relay (test networks): see relay.js. One at a time, so the relay's transactions never share a nonce. */
  async relay(request) {
    if (!this.env.RELAY_EVM_KEY) return json({ error: "Ecrin's rescue relay isn't switched on yet. Send it from a wallet with a little ETH." }, 503);
    const body = await request.json().catch(() => ({})), ip = request.headers.get("cf-connecting-ip") || "";
    const run = async () => {
      if (body?.status) { // the relay's public address and its test ETH on each network (never the key)
        const address = relayAddress(this.env.RELAY_EVM_KEY), balances = {};
        for (const [k, E] of Object.entries(EVM_NETS)) if (!E.real && E.safeV2?.address) balances[k] = await rpc(E.rpc, "eth_getBalance", [address, "latest"]).then((b) => Number(BigInt(b) / 10n ** 12n) / 1e6).catch(() => null);
        return json({ address, balances });
      }
      if (body?.finish) { // finishing a rescue whose 7 days are over (for a new wallet with no ETH for the fee)
        const E = EVM_NETS[String(body.net || "")];
        if (!E || E.real || !E.safeV2?.address) return json({ error: "The relay works on test networks only, for now." }, 400);
        const since = Date.now() - 86400_000, n = (k) => this.sql.exec("SELECT COUNT(*) AS n FROM relay_log WHERE k = ? AND at > ?", k, since).one().n;
        if ((ip && n(`fin-ip:${ip}`) >= 5) || n(`fin-net:${E.chainId}`) >= 30) return json({ error: "Too many requests today. The relay finishes the moves it started by itself." }, 429);
        try { const r = await relayFinish(String(body.owner || ""), { N: { chainId: E.chainId, safe: E.safeV2.address }, rpc: (m, p) => rpc(E.rpc, m, p), key: this.env.RELAY_EVM_KEY });
          for (const k of [ip && `fin-ip:${ip}`, `fin-net:${E.chainId}`]) if (k) this.sql.exec("INSERT INTO relay_log (k, at) VALUES (?, ?)", k, Date.now());
          return json({ ok: true, hash: r.hash }); }
        catch (e) { return json({ error: e instanceof RelayError ? e.message : "The relay couldn't send it right now. Try again in a minute." }, e.status || 502); }
      }
      let req; try { req = checkRequest(body); } catch (e) { return json({ error: e.message }, 400); }
      const E = EVM_NETS[req.net];
      if (!E || E.real || !E.safeV2?.address) return json({ error: "The relay works on test networks only, for now." }, 400);
      const limits = {
        ok: async (k, max, ms) => { this.sql.exec("DELETE FROM relay_log WHERE at < ?", Date.now() - 30 * 86400_000); return this.sql.exec("SELECT COUNT(*) AS n FROM relay_log WHERE k = ? AND at > ?", k, Date.now() - ms).one().n < max; },
        add: async (k) => { this.sql.exec("INSERT INTO relay_log (k, at) VALUES (?, ?)", k, Date.now()); },
      };
      try {
        const r = await relayRescue(req, { N: { chainId: E.chainId, safe: E.safeV2.address }, rpc: (m, p) => rpc(E.rpc, m, p), key: this.env.RELAY_EVM_KEY, ip, limits });
        // a move it started is finished by the relay too once its 7 days are over (see tickRelay), so nobody is stuck
        if (req.action === 1 && r.readyAt && r.accepted) this.sql.exec("INSERT OR REPLACE INTO relay_finish (net, owner, at) VALUES (?, ?, ?)", req.net, req.owner, r.readyAt);
        if (req.action === 2) this.sql.exec("DELETE FROM relay_finish WHERE net = ? AND owner = ?", req.net, req.owner);
        return json({ ok: true, hash: r.hash });
      } catch (e) { return json({ error: e instanceof RelayError ? e.message : "The relay couldn't send it right now. Try again in a minute." }, e.status || 502); }
    };
    const turn = (this.relayQ || Promise.resolve()).then(run, run);
    this.relayQ = turn.catch(() => {});
    return turn;
  }

  /** Finishes the rescues the relay started, once their 7 days are over (a few at a time, through the relay's queue). */
  async tickRelay(now) {
    if (!this.env.RELAY_EVM_KEY) return;
    for (const row of this.sql.exec("SELECT net, owner FROM relay_finish WHERE at <= ? LIMIT 5", now + 60).toArray()) {
      const E = EVM_NETS[row.net];
      if (!E?.safeV2?.address) { this.sql.exec("DELETE FROM relay_finish WHERE net = ? AND owner = ?", row.net, row.owner); continue; }
      const go = () => relayFinish(row.owner, { N: { chainId: E.chainId, safe: E.safeV2.address }, rpc: (m, p) => rpc(E.rpc, m, p), key: this.env.RELAY_EVM_KEY });
      const turn = (this.relayQ || Promise.resolve()).then(go, go); this.relayQ = turn.catch(() => {});
      try { await turn; this.sql.exec("DELETE FROM relay_finish WHERE net = ? AND owner = ?", row.net, row.owner); }
      catch (e) {
        // nothing moving any more (finished by someone else, or stopped): done. Not over yet: try again later.
        if (e?.status === 404 || (e?.status === 409 && /Nothing is moving/.test(e.message))) this.sql.exec("DELETE FROM relay_finish WHERE net = ? AND owner = ?", row.net, row.owner);
        else if (e?.status === 409) this.sql.exec("UPDATE relay_finish SET at = ? WHERE net = ? AND owner = ?", now + 600, row.net, row.owner);
        else console.error("relay finish", row.net, e?.message);
      }
    }
  }

  async faucet(request) {
    const { address } = await request.json().catch(() => ({})), addr = String(address || "").trim();
    const ip = request.headers.get("cf-connecting-ip") || "?", now = Date.now(), day = now - 86400_000;
    this.sql.exec("DELETE FROM faucet WHERE at < ?", day);
    const last = this.sql.exec("SELECT MAX(at) AS at FROM faucet WHERE addr = ?", addr).one().at;
    if (last) return json({ error: "You already got test coins today. Come back tomorrow.", retryAt: last + 86400_000 }, 429);
    // Phones on mobile data often share one address with many strangers (carrier NAT), so this is generous.
    if (this.sql.exec("SELECT COUNT(*) AS n FROM faucet WHERE ip = ?", ip).one().n >= 10) return json({ error: "Too many claims from this connection today.", busy: true }, 429);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM faucet").one().n >= 400) return json({ error: "Ecrin's faucet has given out today's test coins.", busy: true }, 429);
    try {
      const r = await faucetSend(this.env, this.solRpc, addr);
      this.sql.exec("INSERT INTO faucet (addr, ip, at) VALUES (?, ?, ?)", addr, ip, now);
      return json({ ok: true, sig: r.sig, sol: r.lamports / 1e9 });
    } catch (e) {
      console.error("faucet", e?.message || e); // shows in Cloudflare's logs with the real reason
      const blocked = /blocked|403/i.test(String(e?.message || ""));
      return json({ error: e.status ? e.message : blocked ? "Test coins are paused while Ecrin's test-network server is set up. Try again soon." : "The test network is busy. Try again in a minute." }, e.status || 502);
    }
  }

  async fetch(request) {
    const url = new URL(request.url), tg = !!this.env.TELEGRAM_BOT_TOKEN, mail = !!this.env.RESEND_API_KEY;
    try {
      if (url.pathname === "/start" && request.method === "POST") return tg ? await this.start(await request.json()) : json({ error: "Telegram alerts aren't switched on yet." }, 503);
      if (url.pathname === "/status") return this.status(url.searchParams.get("code") || "");
      if (url.pathname === "/health") return json({ at: Date.now(), watchers: this.sql.exec("SELECT k, v FROM kv WHERE k LIKE 'health:%'").toArray().map((r) => ({ id: r.k.slice(7).replace(/_0x[0-9a-f]+$/i, " (v2)"), ...JSON.parse(r.v) })) });
      if (url.pathname === "/telegram" && request.method === "POST") return tg ? await this.telegram(request) : json({ ok: false }, 503);
      if (url.pathname === "/email" && request.method === "POST") return mail ? await this.subscribeEmail(await request.json()) : json({ error: "Email alerts aren't switched on yet." }, 503);
      if (url.pathname === "/recvemail" && request.method === "POST") return mail ? await this.recvEmailSubscribe(await request.json()) : json({ error: "Email alerts aren't switched on yet." }, 503);
      if (url.pathname === "/confirm") return this.confirmEmail(url.searchParams.get("t") || "", request);
      if (url.pathname === "/unsub") return await this.unsubscribe(url.searchParams.get("t") || "", request);
      const at = Number(url.searchParams.get("at")) || Math.floor(Date.now() / 1000), net = url.searchParams.get("net") || "";
      if (url.pathname === "/recv") return json({ ok: await this.once("recv", () => this.tickReceived()) });
      if (url.pathname === "/ticknet") {
        const ok = await this.once(`net:${net}`, () => this.tickNet(net, at));
        return json({ ok, again: ok && !!WATCH_EVM[net]?.real && !!JSON.parse(this.get(`health:cursor_${net}`) || "{}").err }); // every source refused
      }
      if (url.pathname === "/tickrelay") return json({ ok: await this.once("relay", () => this.tickRelay(Math.floor(Date.now() / 1000))) });
      if (url.pathname === "/recvsub" && request.method === "POST") { const b = await request.json(); return (Array.isArray(b.seen) ? null : await this.newDevice(b.sub, request)) || this.recvSubscribe(b); }
      if (url.pathname === "/tick") return json({ ok: await this.once("tick", () => this.tick(at)) });
      if (url.pathname === "/report" && request.method === "POST") return await this.report(request);
      if (url.pathname === "/waitlist" && request.method === "POST") return mail ? await this.joinWaitlist(await request.json()) : json({ error: "The waitlist isn't open yet." }, 503);
      if (url.pathname === "/wconfirm") return this.confirmWaitlist(url.searchParams.get("t") || "", request);
      if (url.pathname === "/stats") return this.stats();
      if (url.pathname === "/faucet" && request.method === "POST") return await this.faucet(request);
      if (url.pathname === "/relay" && request.method === "POST") return await this.relay(request);
      if (url.pathname === "/pricealert" && request.method === "POST") { const b = await request.json(); return (await this.newDevice(b.sub, request)) || this.priceAlertAdd(b); }
      if (url.pathname === "/pricealertdel" && request.method === "POST") return this.priceAlertDel(await request.json());
      if (url.pathname === "/pricealerts" && request.method === "POST") return this.priceAlertList(await request.json());
      if (url.pathname === "/cosafe" && request.method === "POST") return await this.cosafe(request);
      if (url.pathname === "/rampset" && request.method === "POST") { const { ext, data } = await request.json(); const now = Date.now(); this.sql.exec("DELETE FROM ramp WHERE at < ?", now - 7 * 86400_000); this.sql.exec("INSERT OR REPLACE INTO ramp (ext, data, at) VALUES (?, ?, ?)", String(ext).slice(0, 80), JSON.stringify(data).slice(0, 4000), now); return json({ ok: true }); }
      if (url.pathname === "/rampget") { const r = this.sql.exec("SELECT data, at FROM ramp WHERE ext = ?", url.searchParams.get("ext") || "").toArray()[0]; return json(r ? { ...JSON.parse(r.data), at: r.at } : null); }
      if (url.pathname === "/watchmin" && request.method === "POST") return this.watchMin(await request.json());
      if (url.pathname === "/pushkey") return json({ key: vapidPublic((await this.vapid()).publicJwk) });
      if (url.pathname === "/pushsub" && request.method === "POST") { const b = await request.json(); return (await this.newDevice(b.sub, request)) || this.pushSubscribe(b); }
      if (url.pathname === "/pushprivate" && request.method === "POST") return this.pushPrivate(await request.json());
      if (url.pathname === "/pushtest" && request.method === "POST") return this.pushTest(await request.json());
      if (url.pathname === "/pushunsub" && request.method === "POST") { const { endpoint } = await request.json(); this.sql.exec("DELETE FROM push_subs WHERE endpoint = ?", String(endpoint || "")); return json({ ok: true }); }
    } catch (e) { console.error(e); return json({ error: "Something went wrong. Try again." }, 500); }
    return json({ error: "Not found" }, 404);
  }

  validVault(net, owner, vault) {
    if (!(net in NET_NAME)) return "Unknown network";
    if (isCoSafe(net)) return this.sql.exec("SELECT 1 FROM cosafes WHERE id = ?", `${net}:${owner}`).toArray().length ? null : "There's no Safe at this address";
    if (net in SUI_GQL) return SUI_ADDR.test(owner || "") && SUI_ADDR.test(vault || "") ? null : "That address isn't valid";
    if (net in WATCH_TRON) return ETH_ADDR.test(owner || "") ? null : "That address isn't valid"; // the owner in hex (0x…)
    if (OWN_NETS.has(net)) return "Alerts for this network aren't open yet";
    if (net === "sol" ? !(SOL_ADDR.test(owner || "") && SOL_ADDR.test(vault || "")) : !ETH_ADDR.test(owner || "")) return "That address isn't valid";
    return null;
  }

  /** The wallet asked about, plus up to two more the same device follows (its Solana and Ethereum wallets). */
  targets(net, owner, vault, also) {
    const list = [{ net, owner, vault }, ...(Array.isArray(also) ? also.slice(0, 8) : [])].map((t) => ({ net: String(t?.net || ""), owner: String(t?.owner || ""), vault: t?.vault ? String(t.vault) : "" }));
    const out = [];
    for (const t of list) {
      if (this.validVault(t.net, t.owner, t.vault)) continue;
      t.owner = isEvm(t.net) || t.net in SUI_GQL || t.net in WATCH_TRON ? t.owner.toLowerCase() : t.owner; if (t.net in SUI_GQL) t.vault = t.vault.toLowerCase();
      if (!out.some((o) => (isEvm(o.net) && isEvm(t.net) ? true : o.net === t.net) && o.owner === t.owner && o.vault === t.vault)) out.push(t);
    }
    return out;
  }

  /** The app asks for a Telegram link for one vault; the person proves the chat is theirs by pressing Start. */
  async start({ net, owner, vault, lang, also }) {
    const bad = this.validVault(net, owner, vault);
    if (bad) return json({ error: bad }, 400);
    const now = Date.now();
    this.sql.exec("DELETE FROM pending WHERE created < ?", now - 3600_000);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM pending").one().n > 5000) return json({ error: "Too many requests right now. Try again in a minute." }, 429);
    const code = token(12);
    this.sql.exec("INSERT INTO pending (code, net, owner, vault, created, lang, also) VALUES (?, ?, ?, ?, ?, ?, ?)", code, net, isEvm(net) || net in SUI_GQL || net in WATCH_TRON ? owner.toLowerCase() : owner, net in SUI_GQL ? String(vault || "").toLowerCase() : vault || "", now, lang === "fr" ? "fr" : "en", JSON.stringify(this.targets(net, owner, vault, also).slice(1)));
    let bot = this.get("bot");
    if (!bot) { const me = await this.tg("getMe", {}); bot = me.result?.username; if (!bot) return json({ error: "The Telegram bot isn't reachable." }, 503); this.set("bot", bot); }
    await this.ensureWebhook();
    return json({ code, url: `https://t.me/${bot}?start=${code}` });
  }

  status(code) {
    const row = this.sql.exec("SELECT chat FROM pending WHERE code = ?", code).toArray()[0];
    return json({ linked: !!row?.chat });
  }

  /** Email sign-up is double opt-in: nothing is sent to an address until its owner clicks the link. */
  async subscribeEmail({ net, owner, vault, email, lang, also }) {
    lang = lang === "fr" ? "fr" : "en";
    const bad = this.validVault(net, owner, vault);
    if (bad) return json({ error: bad }, 400);
    email = String(email || "").trim().toLowerCase();
    if (!EMAIL.test(email)) return json({ error: "That email address doesn't look right." }, 400);
    owner = isEvm(net) || net in SUI_GQL || net in WATCH_TRON ? owner.toLowerCase() : owner; if (net in SUI_GQL) vault = String(vault || "").toLowerCase();
    const all = this.targets(net, owner, vault, also);
    const have = (t) => this.sql.exec("SELECT confirmed, created FROM emails WHERE email = ? AND net = ? AND owner = ?", email, t.net, t.owner).toArray()[0];
    const todo = all.filter((t) => !have(t)?.confirmed);
    if (!todo.length) return json({ ok: true, already: true });
    const row = have(todo[0]);
    if (row && Date.now() - row.created < 120_000) return json({ ok: true, sent: true });
    if (this.sql.exec("SELECT COUNT(*) AS n FROM emails WHERE email = ?", email).one().n >= 10) return json({ error: "That address already follows 10 Safes." }, 429);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM emails WHERE confirmed = 0 AND created > ?", Date.now() - 3600_000).one().n > 500) return json({ error: "Too many requests right now. Try again later." }, 429);
    // Five confirmation emails a day to one address: nobody can use Ecrin to flood someone's inbox.
    this.sql.exec("DELETE FROM mail_tries WHERE at < ?", Date.now() - 86400_000);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM mail_tries WHERE email = ?", email).one().n >= 5) return json({ error: "We already sent several emails to that address today. Check your spam folder, or try again tomorrow." }, 429);
    this.sql.exec("INSERT INTO mail_tries (email, at) VALUES (?, ?)", email, Date.now());
    // Never confirmed after a week: forgotten.
    this.sql.exec("DELETE FROM emails WHERE confirmed = 0 AND created < ?", Date.now() - 7 * 86400_000);
    // Every wallet in this request shares one moment, so one click confirms them all.
    const now = Date.now(), t = token();
    todo.forEach((x, i) => this.sql.exec("INSERT OR REPLACE INTO emails (email, net, owner, vault, token, confirmed, created, lang) VALUES (?, ?, ?, ?, ?, 0, ?, ?)", email, x.net, x.owner, x.vault || "", i ? token() : t, now, lang));
    const fr = lang === "fr";
    const ok = await this.mail(email, fr ? "Confirmez vos alertes Ecrin" : "Confirm your Ecrin alerts", emailPage({
      title: fr ? "Confirmez vos alertes" : "Confirm your alerts", kind: "confirm", help: fr ? "Vous n'avez rien demandé? Ignorez ce courriel." : "Didn't ask for this? Ignore this email.",
      rows: [...todo.map((x) => [`Safe <code>${esc(short(x.owner))}</code>`, cap(scopeName(x.net, fr))]), [fr ? "Envoyé à" : "Sent to", esc(maskMail(email))]],
      body: fr ? "Vous recevrez un courriel pour chaque retrait, dépôt ou changement de règle." : "You'll get an email for every withdrawal, deposit or rule change.",
      button: [fr ? "Confirmer les alertes" : "Confirm alerts", `${SITE}/api/alerts/confirm?t=${t}`], lang,
    }));
    return ok ? json({ ok: true, sent: true }) : json({ error: "We couldn't send the email. Try again in a minute." }, 502);
  }

  confirmEmail(t, request) {
    const row = this.sql.exec("SELECT email, net, owner, lang, created FROM emails WHERE token = ?", t).toArray()[0];
    const rv = !row && this.sql.exec("SELECT email, lang, created FROM recv_emails WHERE token = ?", t).toArray()[0];
    if (rv) {
      this.sql.exec("UPDATE recv_emails SET confirmed = 1, tries = 0 WHERE email = ? AND created = ?", rv.email, rv.created);
      return rv.lang === "fr" ? page("Alertes par courriel activées", "Un courriel quand de l'argent arrive dans votre Wallet. Chaque courriel a un lien pour les désactiver.", "check", "fr", "", { rows: [["Envoyé à", esc(maskMail(rv.email))]], link: ["Ouvrir Ecrin", `${SITE}/wallet/`] })
        : page("Email alerts are on", "An email when money arrives in your Wallet. Every email has a link to turn them off.", "check", "en", "", { rows: [["Sent to", esc(maskMail(rv.email))]], link: ["Open Ecrin", `${SITE}/wallet/`] });
    }
    if (!row) return wantsFr(request) ? page("Lien expiré", "Pour en recevoir un nouveau : Réglages → Notifications → Alertes du Safe → Courriel, puis entrez votre adresse.", "end", "fr", "", { link: ["Ouvrir Ecrin", `${SITE}/wallet/`] }) : page("Link expired", "To get a new one: Settings → Notifications → Safe alerts → Email, then enter your address.", "end", "en", "", { link: ["Open Ecrin", `${SITE}/wallet/`] });
    this.sql.exec("UPDATE emails SET confirmed = 1 WHERE email = ? AND created = ?", row.email, row.created);
    const all = this.sql.exec("SELECT net, owner FROM emails WHERE email = ? AND created = ?", row.email, row.created).toArray(), fr = row.lang === "fr";
    const more = { rows: [...all.map((x) => [`Safe <code>${esc(short(x.owner))}</code>`, cap(scopeName(x.net, fr))]), [fr ? "Envoyé à" : "Sent to", esc(maskMail(row.email))]], link: [fr ? "Ouvrir Ecrin" : "Open Ecrin", `${SITE}/wallet/`] };
    if (fr) return page("Alertes par courriel activées", "Un courriel pour chaque retrait, dépôt ou changement de règle, habituellement en moins d'une minute. Chaque courriel a un lien pour les désactiver.", "check", "fr", "", more);
    return page("Email alerts are on", "An email for every withdrawal, deposit or rule change, usually within a minute. Every email has a link to turn them off.", "check", "en", "", more);
  }

  /** Opening the link only asks; nothing stops until the person presses the button (a POST). Mail scanners open
   *  every link in a message, and alerts that stop on their own would defeat the point of Ecrin.
   *  Mail apps' one-click unsubscribe (List-Unsubscribe-Post) is a POST too, and works directly. */
  async unsubscribe(t, request) {
    const who = this.sql.exec("SELECT email, lang FROM emails WHERE token = ? UNION ALL SELECT email, lang FROM recv_emails WHERE token = ?", t, t).toArray()[0];
    const fr = who ? who.lang === "fr" : wantsFr(request), lang = fr ? "fr" : "en";
    const already = () => page(fr ? "Alertes par courriel déjà désactivées" : "Email alerts are already off", fr ? "Ecrin n'écrit plus à cette adresse." : "Ecrin doesn't email this address anymore.", "off", lang);
    if (request.method !== "POST") {
      if (!who) return already();
      return page(fr ? "Désactiver les alertes par courriel?" : "Turn off email alerts?", fr ? "Un retrait lancé dans votre Safe ne vous sera plus signalé par courriel. Les notifications de votre téléphone et Telegram ne changent pas." : "A withdrawal started in your Safe won't reach you by email anymore. Phone notifications and Telegram don't change.", "off", lang, fr ? "Désactiver les alertes" : "Turn off email alerts",
        { rows: [[fr ? "Adresse" : "Address", esc(maskMail(who.email))], [fr ? "Ce qui s'arrête" : "What stops", fr ? "Alertes du Safe et cryptos reçues" : "Safe alerts and coins received"]], link: [fr ? "Garder les alertes" : "Keep alerts", `${SITE}/wallet/`] });
    }
    // One link stops every alert to that address: emails cover a wallet on all its networks, so stop them all.
    const gone = who ? ["emails", "recv_emails"].reduce((n, tb) => n + this.sql.exec(`DELETE FROM ${tb} WHERE email = ? RETURNING email`, who.email).toArray().length, 0) : 0;
    if (!(request.headers.get("content-type") || "").includes("form") || (await request.clone().text()).includes("List-Unsubscribe")) return json({ ok: true });
    if (!gone) return already();
    return page(fr ? "Alertes par courriel désactivées" : "Email alerts are off", fr ? "Pour les réactiver : Réglages → Notifications → Alertes du Safe → Courriel." : "To turn them back on: Settings → Notifications → Safe alerts → Email.", "off", lang, "", { rows: [[fr ? "Adresse" : "Address", esc(maskMail(who.email))], [fr ? "Arrêté" : "Stopped", fr ? "Alertes du Safe et cryptos reçues" : "Safe alerts and coins received"]] });
  }

  // --- phone and browser notifications (Web Push). The signing keys are made here on first use and never leave.
  async vapid() {
    let k = this.get("vapid");
    if (!k) { k = JSON.stringify(await newVapidKeys()); this.set("vapid", k); }
    return JSON.parse(k);
  }

  /** A device seen for the first time: a few dozen a day per connection (phones on mobile data share one address), and it
   *  has to be a real phone. Without this, made-up devices could fill the list and keep real ones out. Returns the
   *  refusal, or null. A device already here is never refused. */
  async newDevice(sub, request) {
    const endpoint = String(sub?.endpoint || ""); if (!allowedEndpoint(endpoint)) return null; // refused with its own words below
    if (["push_subs", "recv_subs", "price_alerts"].some((t) => this.sql.exec(`SELECT 1 AS n FROM ${t} WHERE endpoint = ? LIMIT 1`, endpoint).toArray().length)) return null;
    const ip = netOfIp(request.headers.get("cf-connecting-ip") || "?"), now = Date.now();
    this.sql.exec("DELETE FROM new_devices WHERE at < ?", now - 86400_000);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM new_devices WHERE ip = ?", ip).one().n >= 60) return json({ error: "Too many new devices from this connection today. Try again tomorrow." }, 429);
    this.sql.exec("INSERT INTO new_devices (ip, at) VALUES (?, ?)", ip, now);
    return (await realDevice(endpoint)) ? null : json({ error: "That device can't receive notifications." }, 400);
  }

  pushSubscribe({ net, owner, vault, lang, sub, also, hide }) {
    const bad = this.validVault(net, owner, vault);
    if (bad) return json({ error: bad }, 400);
    const endpoint = String(sub?.endpoint || ""), p256dh = String(sub?.keys?.p256dh || ""), auth = String(sub?.keys?.auth || "");
    if (!allowedEndpoint(endpoint) || (endpoint.startsWith("fcm:") ? p256dh !== "fcm" || auth !== "fcm" : !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(auth))) return json({ error: "That browser can't receive notifications." }, 400);
    // A device already here can always renew, and keeps its first date: the oldest followers of a wallet are told first,
    // so a crowd that follows the same public address can't hold its owner's alerts up.
    const first = this.sql.exec("SELECT MIN(created) AS at FROM push_subs WHERE endpoint = ?", endpoint).one().at;
    if (!first && this.sql.exec("SELECT COUNT(*) AS n FROM push_subs").one().n > 50_000) return json({ error: "Too many devices right now." }, 429);
    for (const t of this.targets(net, owner, vault, also))
      this.sql.exec("INSERT OR REPLACE INTO push_subs (endpoint, net, owner, vault, p256dh, auth, lang, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", endpoint, t.net, t.owner, t.vault || "", p256dh, auth, lang === "fr" ? "fr" : "en", first || Date.now());
    if (hide !== undefined) this.setHides(endpoint, !!hide);
    return json({ ok: true });
  }

  /** "Send a test alert" in the wallet: one push to a device that's already subscribed (it proves that by knowing its
   *  own address), at most every 30 seconds, through the same path as Safe alerts. Says what the push service answered. */
  async pushTest({ endpoint, lang }) {
    endpoint = String(endpoint || "");
    const row = this.sql.exec("SELECT endpoint, MAX(p256dh) AS p256dh, MAX(auth) AS auth FROM (SELECT endpoint, p256dh, auth FROM push_subs WHERE endpoint = ? UNION ALL SELECT endpoint, p256dh, auth FROM recv_subs WHERE endpoint = ?) GROUP BY endpoint", endpoint, endpoint).toArray()[0];
    if (!row) return json({ ok: false, why: "notsub" });
    const k = `pushtest:${endpoint.slice(-32)}`;
    if (Date.now() - Number(this.get(k) || 0) < 30_000) return json({ ok: false, why: "wait" });
    this.set(k, Date.now());
    if (endpoint.startsWith("fcm:") && !fcmReady()) return json({ ok: false, why: "noserver" });
    const fr = lang === "fr", body = fr ? "Alerte de test : les alertes d'Ecrin arrivent sur cet appareil." : "Test alert: Ecrin's alerts reach this device.";
    let status = 0, detail = "";
    try { status = await sendPush(row, { title: "Ecrin", body, url: `${SITE}/wallet/` }, await this.vapid()); } catch (e) { detail = String(e?.message || e).slice(0, 160); }
    if (status === 404 || status === 410) this.forgetDevice(endpoint);
    const ok = status === 200 || status === 201; this.noteSend(endpoint.startsWith("fcm:") ? "app" : "web", status, detail, "test");
    return json({ ok, status, why: ok ? "sent" : status === 404 || status === 410 ? "expired" : status === 401 || status === 403 ? "auth" : status === 503 ? "noserver" : "fail", detail: ok ? "" : detail || lastPushErr() });
  }

  /** Whether alerts really leave: counts and the last refusal per route ("app", "web", "email"), never an address. */
  noteSend(route, status, detail, kind = "alert") {
    const k = `health:push_${route}`, was = JSON.parse(this.get(k) || "{}"), good = status === 200 || status === 201;
    const why = good ? null : `${status || "no answer"} ${route === "email" ? this.mailErr || "" : route === "app" ? detail || lastPushErr() : detail || ""}`.replace(/\S+@\S+|\S{60,}/g, "…").trim().slice(0, 200);
    this.set(k, JSON.stringify({ net: `push_${route}`, behind: 0, at: Date.now(), ok: good ? Date.now() : was.ok || 0, err: why, sent: (was.sent || 0) + (good ? 1 : 0), failed: (was.failed || 0) + (good ? 0 : 1), tests: (was.tests || 0) + (kind === "test" ? 1 : 0), last: kind }));
  }
  /** "Money received" by email, for these wallets. Double opt-in like Safe alerts: nothing is sent before the click. */
  async recvEmailSubscribe({ email, wallets, lang, quiet }) {
    lang = lang === "fr" ? "fr" : "en"; const fr = lang === "fr", now = Date.now();
    email = String(email || "").trim().toLowerCase();
    if (!EMAIL.test(email)) return json({ error: "That email address doesn't look right." }, 400);
    const list = (Array.isArray(wallets) ? wallets : []).slice(0, 6).map((x) => ({ fam: String(x?.fam || ""), addr: x?.fam === "sol" ? String(x?.addr || "") : String(x?.addr || "").toLowerCase() })).filter((x) => goodAddr(x.fam, x.addr));
    if (!list.length) return json({ error: "That address isn't valid" }, 400);
    const rows = this.sql.exec("SELECT fam, addr, confirmed, created, tries FROM recv_emails WHERE email = ?", email).toArray();
    const todo = list.filter((x) => !rows.some((r) => r.confirmed && r.fam === x.fam && r.addr === x.addr));
    if (!todo.length) return json({ ok: true, already: true });
    const waiting = rows.filter((r) => !r.confirmed), tries = waiting.reduce((n, r) => n + (r.tries || 0), 0);
    if (waiting.some((r) => now - r.created < 120_000)) return json({ ok: true, sent: true });
    if (tries >= 5) return json({ error: "Too many requests right now. Try again later." }, 429); // a stranger can't fill someone's inbox (forgotten after a day)
    if (rows.length + todo.length > 30) return json({ error: "That address already follows too many wallets." }, 429);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM recv_emails WHERE confirmed = 0 AND created > ?", now - 3600_000).one().n > 500) return json({ error: "Too many requests right now. Try again later." }, 429);
    this.sql.exec("DELETE FROM recv_emails WHERE email = ? AND confirmed = 0", email);
    const t = token();
    todo.forEach((x, i) => this.sql.exec("INSERT INTO recv_emails (email, fam, addr, token, confirmed, created, lang, quiet, tries, day, n) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, 0, 0)", email, x.fam, x.addr, i ? token() : t, now, lang, quiet ? 1 : 0, i ? 0 : tries + 1));
    
    const ok = await this.mail(email, fr ? "Confirmez vos alertes Ecrin" : "Confirm your Ecrin alerts", emailPage({
      title: fr ? "Confirmez vos alertes" : "Confirm your alerts", kind: "confirm", help: fr ? "Vous n'avez rien demandé? Ignorez ce courriel." : "Didn't ask for this? Ignore this email.",
      rows: [...todo.map((x) => ["Wallet", `<code>${esc(short(x.addr))}</code>`]), [fr ? "Envoyé à" : "Sent to", esc(maskMail(email))]],
      body: fr ? "Vous recevrez un courriel quand de l'argent arrive dans votre Wallet." : "You'll get an email when money arrives in your Wallet.",
      button: [fr ? "Confirmer les alertes" : "Confirm alerts", `${SITE}/api/alerts/confirm?t=${t}`], lang,
    }));
    return ok ? json({ ok: true, sent: true }) : json({ error: "We couldn't send the email. Try again in a minute." }, 502);
  }
  /** One arrival, to every confirmed email following this wallet: 20 a day at most each, so nobody's inbox floods. */
  async recvMail(net, addr, g) {
    if (!this.env.RESEND_API_KEY) return;
    const day = Math.floor(Date.now() / 86400_000);
    for (const e of this.sql.exec("SELECT email, token, lang, quiet, day, n FROM recv_emails WHERE confirmed = 1 AND fam = ? AND addr = ?", RECV[net].fam, addr).toArray()) {
      const n = e.day === day ? e.n : 0; if (n >= 20) continue;
      this.sql.exec("UPDATE recv_emails SET day = ?, n = ? WHERE token = ?", day, n + 1, e.token);
      const { title, body } = receivedText(net, g, e.lang, e.quiet), unsub = `${SITE}/api/alerts/unsub?t=${e.token}`;
      const ok = await this.mail(e.email, `Ecrin · ${title}`, emailPage({ title, body, icon: "transfer", button: [e.lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", `${SITE}/wallet/?net=${net}`], unsub, lang: e.lang }), unsub).catch((x) => { this.mailErr = String(x?.message || x).slice(0, 120); return false; });
      this.noteSend("email", ok ? 200 : 0);
    }
  }

  /** "Show amounts" off on a phone: its alerts say what happened, never how much or to whom (see privateAlert). */
  hides(endpoint) { return !!this.sql.exec("SELECT 1 AS n FROM push_private WHERE endpoint = ?", endpoint).toArray().length; }
  setHides(endpoint, on) { endpoint = String(endpoint || ""); if (on) this.sql.exec("INSERT OR IGNORE INTO push_private (endpoint) VALUES (?)", endpoint); else this.sql.exec("DELETE FROM push_private WHERE endpoint = ?", endpoint); }
  pushPrivate({ endpoint, on }) {
    endpoint = String(endpoint || "");
    if (!["push_subs", "recv_subs", "price_alerts"].some((t) => this.sql.exec(`SELECT 1 AS n FROM ${t} WHERE endpoint = ? LIMIT 1`, endpoint).toArray().length)) return json({ ok: false, why: "notsub" });
    this.setHides(endpoint, !!on); return json({ ok: true });
  }
  forgetDevice(endpoint) { for (const t of ["push_subs", "recv_subs", "push_private"]) this.sql.exec(`DELETE FROM ${t} WHERE endpoint = ?`, endpoint); }

  // --- Money received in the Wallet (received.js)
  /** "Money received" on one device: replaces the wallets it follows (its accounts, real-money networks only). None: off. */
  recvSubscribe({ sub, wallets, lang, quiet, seen, shown, hide }) {
    // The app was open and already said it: the same money isn't pushed a minute later (matched like a Safe's release)
    if (Array.isArray(seen)) {
      // Before 0.30.180 the app said "seen" on any screen, even when it showed nothing: only trust it when it says it was shown
      if (shown !== true) return json({ ok: true });
      const mine = this.sql.exec("SELECT fam, addr FROM recv_subs WHERE endpoint = ?", String(sub?.endpoint || "")).toArray();
      for (const x of seen.slice(0, 10)) { const n = RECV[x?.net], to = mine.find((m) => m.fam === n?.fam && m.addr.toLowerCase() === String(x.addr || "").toLowerCase()); if (to && (x.asset === "nat" || Object.hasOwn(n.toks, x.asset)) && /^\d{1,40}$/.test(x.amount)) this.sql.exec("INSERT INTO recv_out (net, addr, asset, amount, at) VALUES (?, ?, ?, ?, ?)", x.net, to.addr.toLowerCase(), x.asset, x.amount, Date.now()); }
      return json({ ok: true });
    }
    const endpoint = String(sub?.endpoint || ""), p256dh = String(sub?.keys?.p256dh || ""), auth = String(sub?.keys?.auth || "");
    if (!allowedEndpoint(endpoint) || (endpoint.startsWith("fcm:") ? p256dh !== "fcm" || auth !== "fcm" : !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(auth))) return json({ error: "That device can't receive notifications." }, 400);
    const list = (Array.isArray(wallets) ? wallets : []).slice(0, 30).map((x) => ({ fam: String(x?.fam || ""), addr: x?.fam === "sol" ? String(x?.addr || "") : String(x?.addr || "").toLowerCase() })).filter((x) => goodAddr(x.fam, x.addr));
    const first = this.sql.exec("SELECT MIN(created) AS at FROM recv_subs WHERE endpoint = ?", endpoint).one().at; // same rule as Safe alerts
    if (!first && this.sql.exec("SELECT COUNT(*) AS n FROM recv_subs").one().n > 50_000) return json({ error: "Too many devices right now." }, 429);
    this.sql.exec("DELETE FROM recv_subs WHERE endpoint = ?", endpoint);
    for (const x of list) this.sql.exec("INSERT OR REPLACE INTO recv_subs (endpoint, fam, addr, p256dh, auth, lang, quiet, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", endpoint, x.fam, x.addr, p256dh, auth, lang === "fr" ? "fr" : "en", quiet ? 1 : 0, first || Date.now());
    if (hide !== undefined && list.length) this.setHides(endpoint, !!hide);
    return json({ ok: true, following: list.length });
  }
  /** Remembers a Safe's release to its own owner's wallet (kept 20 minutes). */
  noteRelease(net, owner, e) {
    if (!RECV[net] || !["sent", "sentAny", "sentTrusted"].includes(e.type) || !e.amount || (e.dest && String(e.dest).toLowerCase() !== String(owner).toLowerCase())) return;
    const asset = assetKey(net, e.asset); if (!asset) return;
    this.sql.exec("INSERT INTO recv_out (net, addr, asset, amount, at) VALUES (?, ?, ?, ?, ?)", net, String(owner).toLowerCase(), asset, String(e.amount), Date.now());
  }
  /** Every minute, in its own run: read each followed wallet's balances, announce what arrived. */
  async tickReceived() {
    this.sql.exec("DELETE FROM recv_out WHERE at < ?", Date.now() - 1200_000);
    // A wallet nobody follows any more is forgotten: turning alerts on again starts from that day's balance
    this.sql.exec("DELETE FROM recv_emails WHERE confirmed = 0 AND created < ?", Date.now() - 86400_000);
    this.sql.exec("DELETE FROM recv_bal WHERE addr NOT IN (SELECT addr FROM recv_subs UNION SELECT addr FROM recv_emails WHERE confirmed = 1)");
    const byFam = {}; for (const x of this.sql.exec("SELECT fam, addr FROM recv_subs UNION SELECT fam, addr FROM recv_emails WHERE confirmed = 1 ORDER BY fam, addr").toArray()) (byFam[x.fam] ||= []).push(x.addr);
    const jobs = [], minute = Math.floor(Date.now() / 60_000);
    for (const [net, n] of Object.entries(RECV)) {
      const all = byFam[n.fam] || [], parts = []; for (let i = 0; i < all.length; i += n.batch) parts.push(all.slice(i, i + n.batch));
      // At most two requests a network a minute (one run's cap): with more wallets than that, they take turns
      for (const p of parts.length <= 2 ? parts : [parts[(minute * 2) % parts.length], parts[(minute * 2 + 1) % parts.length]]) jobs.push([net, p]);
    }
    if (!jobs.length) return;
    let prices = null; const priceNow = () => (prices ||= handlePrices(new Request("https://hub/api/prices"), this.env).then((r) => r.json()).then((j) => j?.prices || {}).catch(() => ({})));
    const keys = await this.vapid(), bad = [], was = JSON.parse(this.get("health:received") || "{}"), tally = {};
    await Promise.all(jobs.map(async ([net, addrs]) => {
      let cur; try { cur = await readBalances(net, addrs, this.env.SOL_MAINNET_RPC || "https://api.mainnet-beta.solana.com"); } catch (e) { bad.push(`${net}: ${String(e?.message || e).slice(0, 60)}`); return; }
      for (let i = 0; i < addrs.length; i++) {
        const addr = addrs[i], row = this.sql.exec("SELECT data FROM recv_bal WHERE net = ? AND addr = ?", net, addr).toArray()[0], prev = row ? JSON.parse(row.data) : null;
        const same = prev && !Object.keys(prev.p || {}).length && Object.keys(cur[i]).every((k) => cur[i][k] == null || cur[i][k] === prev.b[k]); if (same) continue;
        const outs = this.sql.exec("SELECT rowid AS id, asset, amount FROM recv_out WHERE net = ? AND addr = ?", net, addr.toLowerCase()).toArray();
        const { next, say, used, quiet } = recvStep(net, prev, cur[i], { prices: prev ? await priceNow() : {}, outs });
        // saved before sending: a push that fails is not worth announcing the same money twice
        this.sql.exec("INSERT INTO recv_bal (net, addr, data) VALUES (?, ?, ?) ON CONFLICT (net, addr) DO UPDATE SET data = excluded.data", net, addr, JSON.stringify(next));
        for (const r of [...(prev ? [] : ["first"]), ...say.map(() => "announced"), ...quiet]) tally[r] = (tally[r] || 0) + 1;
        for (const id of used) this.sql.exec("DELETE FROM recv_out WHERE rowid = ?", id);
        for (const g of say) await this.recvMail(net, addr, g);
        const subs = say.length ? this.sql.exec("SELECT endpoint, p256dh, auth, lang, quiet FROM recv_subs WHERE fam = ? AND addr = ? ORDER BY created", RECV[net].fam, addr).toArray() : [];
        for (const g of say) for (let i = 0; i < subs.length; i += 10) await Promise.all(subs.slice(i, i + 10).map(async (s) => {
          const status = await sendPush(s, { ...(this.hides(s.endpoint) ? receivedPrivate(s.lang) : receivedText(net, g, s.lang, s.quiet)), url: `${SITE}/wallet/?net=${net}` }, keys).catch(() => 0);
          this.noteSend(s.endpoint.startsWith("fcm:") ? "app" : "web", status);
          if (status === 404 || status === 410) this.forgetDevice(s.endpoint);
        }));
      }
    }));
    this.set("health:received", JSON.stringify({ net: "received", behind: 0, at: Date.now(), ok: bad.length ? 0 : Date.now(), err: bad.join("; ").slice(0, 300) || null, requests: jobs.length, skipped: 0, wallets: Object.values(byFam).reduce((n, x) => n + x.length, 0),
      // since it started: arrivals announced, and why others weren't (known: shown in the app or from the person's own Safe)
      count: Object.fromEntries([...new Set([...Object.keys(was.count || {}), ...Object.keys(tally)])].map((k) => [k, (was.count?.[k] || 0) + (tally[k] || 0)])), last: Object.keys(tally).length ? { at: Date.now(), ...tally } : was.last || null }));
  }

  // --- Price alerts (phone wallet). Only coins Ecrin prices; a device keeps at most 20; each fires once.
  priceAlertAdd({ sub, lang, cg, dir, price }) {
    const bad = priceAlertInput({ cg, dir, price }); if (bad) return json({ error: bad }, 400);
    const endpoint = String(sub?.endpoint || ""), p256dh = String(sub?.keys?.p256dh || ""), auth = String(sub?.keys?.auth || "");
    if (!allowedEndpoint(endpoint) || (endpoint.startsWith("fcm:") ? p256dh !== "fcm" || auth !== "fcm" : !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(auth))) return json({ error: "That browser can't receive notifications." }, 400);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM price_alerts WHERE endpoint = ?", endpoint).one().n >= 20) return json({ error: "You have 20 price alerts already. Remove one first." }, 429);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM price_alerts").one().n > 200_000) return json({ error: "Too many alerts right now." }, 429);
    if (dir === "move") this.sql.exec("DELETE FROM price_alerts WHERE endpoint = ? AND cg = ? AND dir = 'move'", endpoint, cg); // one daily-move setting per coin
    this.sql.exec("INSERT OR REPLACE INTO price_alerts (endpoint, p256dh, auth, lang, cg, dir, price, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", endpoint, p256dh, auth, lang === "fr" ? "fr" : "en", cg, dir, Number(price), Date.now());
    return json({ ok: true });
  }
  priceAlertDel({ endpoint, cg, dir, price }) {
    this.sql.exec("DELETE FROM price_alerts WHERE endpoint = ? AND cg = ? AND dir = ? AND price = ?", String(endpoint || ""), String(cg || ""), String(dir || ""), Number(price));
    return json({ ok: true });
  }
  priceAlertList({ endpoint }) {
    return json({ alerts: this.sql.exec("SELECT cg, dir, price FROM price_alerts WHERE endpoint = ? AND dir != 'move' ORDER BY created", String(endpoint || "")).toArray() });
  }
  async tickPrices() {
    const cgs = this.sql.exec("SELECT DISTINCT cg FROM price_alerts").toArray().map((r) => r.cg); if (!cgs.length) return;
    const prices = (await (await handlePrices(new Request("https://hub/api/prices"), this.env)).json().catch(() => ({})))?.prices || {};
    const day = new Date().toISOString().slice(0, 10);
    const due = this.sql.exec("SELECT endpoint, p256dh, auth, lang, cg, dir, price, last FROM price_alerts").toArray()
      .filter((a) => priceAlertDue(a, prices, day));
    if (!due.length) return;
    const keys = await this.vapid();
    for (const a of due) {
      const ch = prices[a.cg].usd_24h_change;
      if (a.dir === "move") this.sql.exec("UPDATE price_alerts SET last = ? WHERE endpoint = ? AND cg = ? AND dir = 'move'", `${day}:${ch > 0 ? "up" : "dn"}`, a.endpoint, a.cg);
      else this.sql.exec("DELETE FROM price_alerts WHERE endpoint = ? AND cg = ? AND dir = ? AND price = ?", a.endpoint, a.cg, a.dir, a.price);
      const status = await sendPush(a, { ...(this.hides(a.endpoint) ? priceAlertPrivate(a.lang) : priceAlertText(a, prices[a.cg].usd, a.lang, ch)), url: `${SITE}/wallet/` }, keys).catch(() => 0);
      if (status === 404 || status === 410) this.sql.exec("DELETE FROM price_alerts WHERE endpoint = ?", a.endpoint);
    }
  }

  /** Turns an alert's text and first button into a notification. */
  static pushPayload(text, links, net) {
    const lines = text.split("\n").map((l) => l.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim()).filter(Boolean);
    const url = links?.[0]?.url || `${SITE}/app?net=${net}&tab=vault`;
    // a withdrawal or rule change that can be cancelled: the phone shows a Cancel button on the notification
    const category = /[?&]act=cancel-w/.test(url) ? "SAFE_W" : /[?&]act=cancel-c/.test(url) ? "SAFE_C" : "";
    // A message about someone else's Safe starts with its "Ecrin · network · Safe …" line (a Bitcoin or XRP Safe's, with
    // "Safe …"); the others start with the title
    const t = /^(Ecrin · |Safe \S*…)/.test(lines[0] || "") ? 1 : 0;
    // a Bitcoin or XRP Safe's news is one sentence: what happened is the title, the rest (amount, who, when) the text
    const cut = t && /^Safe /.test(lines[0]) && /^([^.:]+?)\s?[.:]\s(.+)$/.exec(lines[1] || ""), rest = [...(cut ? [cut[2]] : []), ...lines.slice(t + 1)];
    return { title: (cut ? cut[1] : lines[t]) || "Ecrin", body: rest.join(" ").slice(0, 220), url, category };
  }

  // --- Ecrin Wallet waitlist: double opt-in like email alerts (nothing is sent until the link is clicked).
  async joinWaitlist({ email, lang }) {
    email = String(email || "").trim().toLowerCase(); lang = lang === "fr" ? "fr" : "en";
    const fr = lang === "fr";
    if (!EMAIL.test(email)) return json({ error: fr ? "Cette adresse courriel ne semble pas valide." : "That email address doesn't look right." }, 400);
    const row = this.sql.exec("SELECT confirmed, created FROM waitlist WHERE email = ?", email).toArray()[0];
    if (row?.confirmed) return json({ ok: true, already: true });
    if (row && Date.now() - row.created < 120_000) return json({ ok: true, sent: true });
    if (this.sql.exec("SELECT COUNT(*) AS n FROM waitlist WHERE confirmed = 0 AND created > ?", Date.now() - 3600_000).one().n > 300) return json({ error: fr ? "Trop de demandes. Réessayez plus tard." : "Too many requests right now. Try again later." }, 429);
    // Five emails a day to one address, all kinds together.
    this.sql.exec("DELETE FROM mail_tries WHERE at < ?", Date.now() - 86400_000);
    if (this.sql.exec("SELECT COUNT(*) AS n FROM mail_tries WHERE email = ?", email).one().n >= 5) return json({ error: fr ? "On a déjà envoyé plusieurs courriels à cette adresse aujourd'hui. Regardez vos indésirables, ou réessayez demain." : "We already sent several emails to that address today. Check your spam folder, or try again tomorrow." }, 429);
    this.sql.exec("INSERT INTO mail_tries (email, at) VALUES (?, ?)", email, Date.now());
    const t = token();
    this.sql.exec("INSERT OR REPLACE INTO waitlist (email, lang, token, confirmed, created) VALUES (?, ?, ?, 0, ?)", email, lang, t, Date.now());
    const ok = await this.mail(email, fr ? "Confirmez votre place sur la liste Ecrin Wallet" : "Confirm your spot on the Ecrin Wallet list", emailPage({
      title: fr ? "Confirmez votre place" : "Confirm your spot", kind: "confirm", help: fr ? "Vous n'avez rien demandé? Ignorez ce courriel." : "Didn't ask for this? Ignore this email.",
      body: fr ? "Un courriel quand Ecrin Wallet ouvre : le portefeuille où votre épargne est dans un Safe par défaut." : "One email when Ecrin Wallet opens: the wallet where your savings sit in a Safe by default.",
      button: [fr ? "Confirmer" : "Confirm", `${SITE}/api/waitlist/confirm?t=${t}`], lang,
    }));
    return ok ? json({ ok: true, sent: true }) : json({ error: fr ? "Impossible d'envoyer le courriel. Réessayez dans une minute." : "We couldn't send the email. Try again in a minute."  }, 502);
  }

  confirmWaitlist(t, request) {
    const row = this.sql.exec("SELECT lang FROM waitlist WHERE token = ?", t).toArray()[0];
    if (!row) return wantsFr(request) ? page("Lien expiré", "Ce lien n'est plus valide. Inscrivez-vous de nouveau sur ecrinprotocol.app.", "end", "fr") : page("Link expired", "This link isn't valid anymore. Join the list again from ecrinprotocol.app.", "end");
    this.sql.exec("UPDATE waitlist SET confirmed = 1 WHERE token = ?", t);
    return row.lang === "fr" ? page("Vous êtes sur la liste", "On vous écrira quand Ecrin Wallet ouvrira. Rien d'autre.", "check", "fr") : page("You're on the list", "We'll email you when Ecrin Wallet opens. Nothing else.");
  }

  // --- Live numbers for the landing page, read from the chains and cached for 10 minutes.
  async stats() {
    const cached = this.get("stats"), at = Number(this.get("stats_at") || 0);
    if (!cached || Date.now() - at > 10 * 60_000) {
      try { await this.computeStats(); } catch (e) { console.error("stats", e); if (!cached) return json({ error: "unavailable" }, 503); }
    }
    return new Response(this.get("stats"), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
  }

  async computeStats() {
    const out = { vaults: 0, sol: "0", tokenVaults: 0, networks: 0, waitlist: this.sql.exec("SELECT COUNT(*) AS n FROM waitlist WHERE confirmed = 1").one().n, at: Date.now() };
    if (CONFIG.programId) {
      out.networks++;
      const disc = async (name) => base58(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("account:" + name))).slice(0, 8));
      const vaults = await rpc(this.solRpc, "getProgramAccounts", [CONFIG.programId, { encoding: "base64", commitment: "confirmed", dataSlice: { offset: 41, length: 8 }, filters: [{ memcmp: { offset: 0, bytes: await disc("VaultAccount") } }] }]);
      let lamports = 0n;
      for (const a of vaults) { const d = b64(a.account.data[0]); if (d.length === 8) lamports += new DataView(d.buffer, d.byteOffset, 8).getBigUint64(0, true); }
      out.vaults += vaults.length; out.sol = String(lamports);
      const tv = await rpc(this.solRpc, "getProgramAccounts", [CONFIG.programId, { encoding: "base64", commitment: "confirmed", dataSlice: { offset: 0, length: 0 }, filters: [{ memcmp: { offset: 0, bytes: await disc("TokenVaultAccount") } }] }]).catch(() => []);
      out.tokenVaults = tv.length;
    }
    // Ethereum-style networks: count VaultCreated logs, scanning only blocks not seen yet.
    const created = "0x597fbcb71eb7ed6d840f5b85c8b386c7a28ff717ed702eca46f373d330158bb4";
    for (const [net, E] of Object.entries(EVM_NETS)) {
      if (!E.address) continue;
      out.networks++;
      try {
        const key = `stats_${net}_${E.address.toLowerCase()}`;
        let { from, n } = JSON.parse(this.get(key) || "null") || { from: E.fromBlock || 0, n: 0 };
        const head = parseInt(await rpc(E.rpc, "eth_blockNumber", []), 16) - 2;
        for (let i = 0; i < 20 && from <= head; i++) {
          const to = Math.min(head, from + 49_999);
          const logs = await rpc(E.rpc, "eth_getLogs", [{ address: E.address, fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), topics: [created] }]);
          n += logs.length; from = to + 1;
        }
        this.set(key, JSON.stringify({ from, n }));
        out.vaults += n;
      } catch (e) { console.error("stats", net, e.message); }
    }
    this.set("stats", JSON.stringify(out)); this.set("stats_at", Date.now());
  }

  async telegram(request) {
    if (request.headers.get("x-telegram-bot-api-secret-token") !== (await webhookSecret(this.env.TELEGRAM_BOT_TOKEN))) return json({ ok: false }, 401);
    const update = await request.json();
    const msg = update.message, chat = msg?.chat?.id, text = (msg?.text || "").trim();
    if (!chat) return json({ ok: true });
    // Links for the community (groups and private chats): /x /website /wallet /app /ca /chart /links
    const link = this.linkReply(text.split(/\s+/)[0].replace(/@\w+$/, "").toLowerCase(), msg.from?.language_code);
    if (link) { await this.tg("sendMessage", { chat_id: chat, text: link, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...(msg.chat.type !== "private" ? { reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } } : {}) }); return json({ ok: true }); }
    if (msg.chat.type !== "private") return json({ ok: true });
    const [cmd, arg] = text.split(/\s+/);
    const fr = /^fr/i.test(msg.from?.language_code || "") || this.sql.exec("SELECT lang FROM subs WHERE chat = ? AND lang = 'fr' LIMIT 1", String(chat)).toArray().length > 0;
    if (cmd === "/start" && arg) {
      const p = this.sql.exec("SELECT * FROM pending WHERE code = ? AND created > ?", arg, Date.now() - 3600_000).toArray()[0];
      if (!p) { await this.say(chat, fr ? "Ce lien a expiré. Ouvrez Ecrin et touchez <b>Recevoir les alertes sur Telegram</b> de nouveau." : "That link has expired. Open Ecrin and tap <b>Get alerts on Telegram</b> again."); return json({ ok: true }); }
      const pf = p.lang === "fr";
      if (this.sql.exec("SELECT COUNT(*) AS n FROM subs WHERE chat = ?", String(chat)).one().n >= 10) { await this.say(chat, pf ? "Vous suivez déjà 10 Safes ici, le maximum pour une conversation." : "You already follow 10 Safes here, the most one chat can follow."); return json({ ok: true }); }
      let extra = []; try { extra = JSON.parse(p.also || "[]"); } catch (_) {}
      for (const t of [{ net: p.net, owner: p.owner, vault: p.vault }, ...extra].slice(0, 3))
        this.sql.exec("INSERT OR REPLACE INTO subs (chat, net, owner, vault, created, lang) VALUES (?, ?, ?, ?, ?, ?)", String(chat), t.net, t.owner, t.vault || "", Date.now(), p.lang || "en");
      this.sql.exec("UPDATE pending SET chat = ? WHERE code = ?", String(chat), arg);
      const on = [{ net: p.net, owner: p.owner }, ...extra].slice(0, 3).map((t) => `<code>${esc(short(t.owner))}</code> · ${scopeName(t.net, pf)}`).join("\n");
      await this.say(chat, pf ? `<b>Alertes activées</b>\nUn message ici en moins d'une minute à chaque retrait, dépôt ou changement de règle :\n${on}\n\n/list · ce que vous suivez\n/stop · désactiver`
        : `<b>Alerts are on</b>\nA message here within a minute of any withdrawal, deposit or rule change:\n${on}\n\n/list · what you follow\n/stop · turn off`, p.net, null, p.lang);
    } else if (cmd === "/stop") {
      this.sql.exec("DELETE FROM subs WHERE chat = ?", String(chat));
      await this.say(chat, fr ? "<b>Alertes désactivées</b>\nRéactivez-les dans Ecrin quand vous voulez." : "<b>Alerts are off</b>\nTurn them on again in Ecrin any time.");
    } else if (cmd === "/list") {
      const rows = this.sql.exec("SELECT net, owner FROM subs WHERE chat = ?", String(chat)).toArray();
      await this.say(chat, rows.length ? (fr ? "<b>Vous suivez</b>\n" : "<b>You follow</b>\n") + rows.map((r) => `<code>${esc(short(r.owner))}</code> · ${scopeName(r.net, fr)}`).join("\n") : fr ? "Vous ne suivez aucun Safe. Dans Ecrin : Réglages › Alertes du Safe › Telegram." : "You don't follow any Safe yet. In Ecrin: Settings › Safe alerts › Telegram.");
    } else {
      await this.say(chat, fr ? "<b>Alertes Ecrin</b>\nPour connecter un Safe, dans Ecrin : Réglages › Alertes du Safe › Telegram.\n\n/list · ce que vous suivez\n/stop · désactiver"
        : "<b>Ecrin alerts</b>\nTo connect a Safe, in Ecrin: Settings › Safe alerts › Telegram.\n\n/list · what you follow\n/stop · turn off");
    }
    return json({ ok: true });
  }

  /** The community link commands. Ecrin has no token: /ca and /chart say so plainly, so a fake address
   *  posted in a group can't pass for the real one. X_URL (the official X account) is set in Cloudflare. */
  linkReply(cmd, lang) {
    const fr = /^fr/i.test(lang || ""), x = /^https:\/\/(x|twitter)\.com\/\w+\/?$/.test(this.env.X_URL || "") ? this.env.X_URL : null;
    const store = "https://chromewebstore.google.com/detail/nmehcocofmbhkjgjhbhbnfmhcbjpcpbd";
    const noToken = fr
      ? "<b>Ecrin n'a pas de jeton.</b>\nIl n'y a ni adresse de contrat (CA), ni graphique, ni prévente, ni airdrop. Toute adresse de contrat qui circule au nom d'Ecrin est une arnaque : n'achetez rien et ne connectez pas votre portefeuille.\n\nNous ne vous écrirons jamais en privé pour vous demander de l'argent ou votre phrase de récupération."
      : "<b>Ecrin has no token.</b>\nThere is no contract address (CA), no chart, no presale and no airdrop. Any contract address shared in Ecrin's name is a scam: don't buy it and don't connect your wallet.\n\nWe will never DM you asking for money or your recovery phrase.";
    const lines = {
      x: x ? `𝕏 ${x}` : null,
      website: `${SITE}`,
      wallet: fr ? `Portefeuille Ecrin\n• Extension Chrome : ${store}\n• Sur téléphone : ${SITE}/wallet` : `Ecrin Wallet\n• Chrome extension: ${store}\n• On your phone: ${SITE}/wallet`,
      app: fr ? `Application du Safe : ${SITE}/app` : `Safe app: ${SITE}/app`,
      faucet: fr ? `SOL de test gratuits : ouvrez le portefeuille Ecrin (Testnet) et touchez <b>Obtenir des SOL de test</b>.\n${SITE}/wallet` : `Free test SOL: open Ecrin Wallet (Testnet) and tap <b>Get free test SOL</b>.\n${SITE}/wallet`,
    };
    const all = () => [fr ? "<b>Liens officiels Ecrin</b>" : "<b>Official Ecrin links</b>", lines.website, lines.x, lines.wallet, lines.app, "", fr ? "Ecrin n'a pas de jeton : /ca" : "Ecrin has no token: /ca"].filter((l) => l !== null).join("\n");
    switch (cmd) {
      case "/x": case "/twitter": return lines.x || all();
      case "/website": case "/site": case "/web": return lines.website;
      case "/wallet": case "/extension": case "/download": return lines.wallet;
      case "/app": case "/safe": return lines.app;
      case "/faucet": return lines.faucet;
      case "/ca": case "/contract": case "/chart": case "/token": case "/buy": case "/airdrop": case "/presale": return noToken;
      case "/links": case "/help": case "/socials": return all();
      default: return null;
    }
  }

  async ensureWebhook() {
    if (!this.env.TELEGRAM_BOT_TOKEN) return;
    const want = `${SITE}/api/telegram`;
    if (this.get("webhook") === want) return;
    const r = await this.tg("setWebhook", { url: want, secret_token: await webhookSecret(this.env.TELEGRAM_BOT_TOKEN), allowed_updates: ["message"] });
    if (r.ok) this.set("webhook", want);
    // The command menu people see when they type "/" in a group or a chat with the bot.
    const v = "cmds-2";
    if (this.get("cmds") !== v) {
      const group = [["links", "Official Ecrin links"], ["website", "Website"], ["x", "Ecrin on X"], ["wallet", "Get Ecrin Wallet"], ["app", "The Safe app"], ["faucet", "Free test coins"], ["ca", "Is there a token? (No)"]];
      const priv = [...group, ["list", "Safes you get alerts for"], ["stop", "Turn alerts off"]];
      const a = await this.tg("setMyCommands", { commands: group.map(([command, description]) => ({ command, description })), scope: { type: "all_group_chats" } });
      const b = await this.tg("setMyCommands", { commands: priv.map(([command, description]) => ({ command, description })), scope: { type: "all_private_chats" } });
      if (a.ok && b.ok) this.set("cmds", v);
    }
  }

  async tick(at) {
    await this.ensureWebhook();
    const now = Math.floor(Date.now() / 1000);
    if (at % 300 < 60) await this.tickPrices().catch((e) => console.error("prices", e)); // every 5 minutes
    await this.tickSol(now).catch((e) => console.error("sol", e));
    for (const net of Object.keys(SUI_GQL)) await this.tickSui(net, now).catch((e) => console.error(net, e));
    for (const net of Object.keys(WATCH_TRON)) await this.tickEvm(net, now).catch((e) => console.error(net, e));
  }
  /** One Ethereum-style network's Safes. The test networks take turns: v1 Safes on even minutes, v2 ones on odd minutes. */
  async tickNet(net, at) {
    if (!WATCH_EVM[net]) return;
    const now = Math.floor(Date.now() / 1000), real = WATCH_EVM[net].real, even = Math.floor(at / 60) % 2 === 0;
    if (real || even) return this.tickEvm(net, now);
    await this.tickEvmV2(net, now);
    return this.tickRemind(net, now).catch((e) => console.error("remind", net, e));
  }
  /** Runs one check unless the same one is still going from the minute before: two at once would alert twice. */
  async once(name, fn) {
    const busy = (this.busy ||= new Map()), since = busy.get(name);
    if (since && Date.now() - since < 300_000) return false;
    const mine = Date.now(); busy.set(name, mine);
    try { await fn(); return true; } catch (e) { console.error(name, e); return false; } finally { if (busy.get(name) === mine) busy.delete(name); }
  }

  /** Solana vaults someone watches, with their owners. */
  watchedSol() {
    const rows = [...this.sql.exec("SELECT owner, vault FROM subs WHERE net = 'sol'").toArray(), ...this.sql.exec("SELECT owner, vault FROM emails WHERE net = 'sol' AND confirmed = 1").toArray(), ...this.sql.exec("SELECT owner, vault FROM push_subs WHERE net = 'sol'").toArray()];
    return [...new Map(rows.map((r) => [r.vault, r.owner])).entries()].map(([vault, owner]) => ({ vault, owner }));
  }

  /** Vaults (Solana) or owners (Ethereum) someone watches on any channel. */
  watched(net, col) {
    return [...new Set([
      ...this.sql.exec(`SELECT ${col} AS v FROM subs WHERE ${famWhere(net)}`).toArray(),
      ...this.sql.exec(`SELECT ${col} AS v FROM emails WHERE ${famWhere(net)} AND confirmed = 1`).toArray(),
      ...this.sql.exec(`SELECT ${col} AS v FROM push_subs WHERE ${famWhere(net)}`).toArray(),
    ].map((r) => r.v))];
  }

  /** Reads each watched vault, and its USDC token vault and token account, and reports what changed since last time. */
  async tickSol(now) {
    const watched = this.watchedSol();
    if (!watched.length || !CONFIG.programId) return;
    const mint = CONFIG.tokens ? SOL_USDC[CONFIG.cluster] : null;
    const disc = async (name) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("account:" + name))).slice(0, 8);
    const dv = await disc("VaultAccount"), dt = await disc("TokenVaultAccount");
    const is = (acc, d) => { if (!acc || acc.owner !== CONFIG.programId) return null; const data = b64(acc.data[0]); return d.every((b, k) => data[k] === b) ? data : null; };
    const per = mint ? 3 : 1;
    for (let i = 0; i < watched.length; i += Math.floor(99 / per)) {
      const batch = watched.slice(i, i + Math.floor(99 / per));
      const keys = [];
      for (const w of batch) {
        keys.push(w.vault);
        if (mint) { const t = (w.t ||= await tokenVaultAddresses(w.owner, mint, CONFIG.programId).catch(() => null)); keys.push(t?.vault || w.vault, t?.holds || w.vault); }
      }
      const res = await rpc(this.solRpc, "getMultipleAccounts", [keys, { encoding: "base64", commitment: "confirmed" }]);
      for (let j = 0; j < batch.length; j++) {
        const w = batch[j], base = j * per;
        const data = is(res.value[base], dv);
        await this.solDiff(w.vault, w.vault, data ? decodeSolVault(data) : null, now, null);
        if (mint && w.t) {
          const td = is(res.value[base + 1], dt), holds = res.value[base + 2];
          const next = td ? decodeSolTokenVault(td, holds ? tokenAmount(b64(holds.data[0])) : 0) : null;
          await this.solDiff("usdc:" + w.vault, w.vault, next, now, USDC, w.owner);
        }
      }
    }
  }

  /** Sui Safes someone follows: each one's state, compared with the last reading (one object read per Safe). */
  async tickSui(net, now) {
    const rows = [...this.sql.exec("SELECT DISTINCT owner, vault FROM subs WHERE net = ?", net).toArray(), ...this.sql.exec("SELECT DISTINCT owner, vault FROM emails WHERE net = ? AND confirmed = 1", net).toArray(), ...this.sql.exec("SELECT DISTINCT owner, vault FROM push_subs WHERE net = ?", net).toArray()];
    const safes = [...new Map(rows.filter((r) => SUI_ADDR.test(r.vault || "")).map((r) => [r.vault.toLowerCase(), r.owner])).entries()];
    for (let i = 0; i < safes.length; i += 8) {
      await Promise.all(safes.slice(i, i + 8).map(async ([vault, owner]) => {
        const r = await fetch(SUI_GQL[net], { method: "POST", signal: AbortSignal.timeout(10000), headers: { "content-type": "application/json" }, body: JSON.stringify({ query: "query($a:SuiAddress!){object(address:$a){asMoveObject{contents{json}}}}", variables: { a: vault } }) });
        if (!r.ok) return; // unread this time: compared next minute, never counted as empty
        const j = await r.json().catch(() => null); if (!j?.data) return;
        await this.snapDiff(net, vault, vault, suiSnap(j.data.object?.asMoveObject?.contents?.json), now, null, owner);
      }).map((p) => p.catch((e) => console.error(net, e))));
    }
  }

  /** Compares one snapshot with the last one stored under `key` and alerts everyone watching `vault`. */
  async solDiff(key, vault, next, now, asset, owner) { return this.snapDiff("sol", key, vault, next, now, asset, owner); }
  async snapDiff(net, key, vault, next, now, asset, owner) {
    const row = this.sql.exec("SELECT data FROM snaps WHERE net = ? AND k = ?", net, key).toArray()[0];
    if (row) {
      let prev = JSON.parse(row.data);
      // A token vault that just appeared: diff against an empty one, so its first deposit is reported.
      if (asset && !prev && next) prev = emptyTokenSnap;
      for (const ev of diffSol(prev, next)) {
        if (asset) ev.asset = asset;
        const who = next?.owner || prev?.owner || owner || vault;
        this.noteRelease(net, who, ev);
        await this.notify(net, { col: "vault", val: vault }, (lang) => { const m = message(ev, { net, owner: who, now, lang }); return m && { ...m, links: alertLinks(ev, net, SITE, who, lang) }; });
      }
    }
    this.sql.exec("INSERT OR REPLACE INTO snaps (net, k, data) VALUES (?, ?, ?)", net, key, JSON.stringify(next));
  }

  /**
   * Safe v2 (test networks for now): reads every new event of the contract, and tells each person concerned who has
   * alerts on: the owner, their watcher and heir, and anyone a role change names. Unlike v1, the logs aren't filtered by
   * owner: a watcher's alerts must cover Safes whose owner never turned alerts on.
   */
  async tickEvmV2(net, now) {
    const E = WATCH_EVM[net], V = E?.safeV2;
    if (!V?.address || E.real) return;
    const ck = `cursor2_${net}_${V.address.toLowerCase()}`; // a new contract starts from its own fresh cursor
    let prices = null;
    const subs = new Set(this.watched(net, "owner").map((a) => String(a).toLowerCase()));
    await this.scan(net, E, ck, async (from, to, url) => {
    if (subs.size) {
      const logs = await rpc(url, "eth_getLogs", [{ address: V.address, fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16) }]);
      const cache = {};
      const rolesOf = async (o) => (o in cache ? cache[o] : (cache[o] = decodeRoles(await rpc(E.rpc, "eth_call", [{ to: V.address, data: GET_ROLES + o.slice(2).padStart(64, "0") }, "latest"]).catch(() => null))));
      for (const log of logs) {
        const d = decodeV2Log(log, E.usdc);
        if (!d?.event) continue;
        if (d.event.asset?.token) d.event.asset = await tokenAsset(net, E, d.event.asset);
        const key = `wd2:${d.owner}:${d.event.id}`;
        if (d.event.type === "requested") this.sql.exec("INSERT OR REPLACE INTO snaps (net, k, data) VALUES (?, ?, ?)", net, key, JSON.stringify(d.event));
        if (d.event.type === "cancelled" || d.event.type === "watcherCancelled") {
          const q = this.sql.exec("SELECT data FROM snaps WHERE net = ? AND k = ?", net, key).toArray()[0];
          if (q) { Object.assign(d.event, { amount: JSON.parse(q.data).amount }); this.sql.exec("DELETE FROM snaps WHERE net = ? AND k = ?", net, key); }
        }
        const own = d.owner.toLowerCase();
        if (d.event.type === "claimStarted") this.sql.exec("INSERT OR REPLACE INTO v2_claims (net, owner, at, told, stage) VALUES (?, ?, ?, ?, 0)", net, own, now, now);
        if (d.event.type === "claimCancelled") this.sql.exec("DELETE FROM v2_claims WHERE net = ? AND owner = ?", net, own);
        if (/^sent/.test(d.event.type) && d.event.dest) this.sql.exec("INSERT OR IGNORE INTO v2_dest (net, owner, dest) VALUES (?, ?, ?)", net, own, String(d.event.dest).toLowerCase());
        if (d.event.type === "requested" && d.event.dest) d.event.up = await this.headsUpOf(net, E, V, own, d.event);
        const who = v2Recipients(d.event, d.owner, await rolesOf(d.event.type === "moved" ? d.event.to : d.owner));
        // what it's worth, added to the last day's (each withdrawal once): for the watcher's alert amount
        let worth = null;
        if (d.event.type === "requested") {
          prices ||= await handlePrices(new Request("https://hub/api/prices"), this.env).then((x) => x.json()).then((j) => j?.prices || {}).catch(() => ({}));
          worth = usdOfEvent(d.event, E.unit, prices);
          this.sql.exec("DELETE FROM watch_day WHERE at < ?", now - 2 * 86400);
          if (worth != null) this.sql.exec("INSERT OR IGNORE INTO watch_day (owner, k, usd, at) VALUES (?, ?, ?, ?)", d.owner.toLowerCase(), `${net}:${d.event.asset?.unit || ""}:${d.event.id}`, worth, now);
        }
        for (const [addr, role] of who) {
          const a = addr.toLowerCase();
          if (!subs.has(a)) continue;
          if (role === "watcher" && this.watchQuiet(d.event, d.owner, a, worth, now)) continue;
          // (a new owner opens their own Safe; a watcher or an heir opens the wallet's page about this one)
          const open = (lang) => [role === "newOwner" ? { label: lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", url: `${SITE}/wallet/?net=${net}&go=vault` } : lookLink(d.event, net, SITE, d.event.type === "moved" ? d.event.to : d.owner, role, lang)];
          await this.notify(net, { col: "owner", val: a }, (lang) => {
            const m = messageV2(d.event, { net, owner: d.owner, role, now, lang });
            return m && { ...m, links: role === "owner" ? alertLinks(d.event, net, SITE, d.owner, lang) : open(lang) };
          });
        }
      }
    }
    });
  }

  /** What a waiting withdrawal's heads-up is made of: where it goes, and whether it's nearly all the Safe holds of that coin
   *  (90% or more). A balance that can't be read says nothing about the amount. */
  async headsUpOf(net, E, V, owner, event) {
    const dest = String(event.dest).toLowerCase(), token = event.asset?.token || (event.asset?.unit === "USDC" ? E.usdc : null), pad = (a) => String(a).toLowerCase().replace(/^0x/, "").padStart(64, "0");
    const known = this.sql.exec("SELECT 1 AS x FROM v2_dest WHERE net = ? AND owner = ? AND dest = ?", net, owner, dest).toArray().length > 0;
    const held = event.asset && !token ? null : heldNow(await rpc(E.rpc, "eth_call", [{ to: V.address, data: token ? GET_TOKEN_VAULT + pad(owner) + pad(token) : GET_VAULT + pad(owner) }, "latest"]).catch(() => null));
    return { dest: dest === owner ? "own" : known ? "seen" : "new", most: !!held && BigInt(event.amount) * 10n >= held * 9n };
  }

  /** Safe v2 reminders, a few Safes a minute so each is looked at about once a day: "Still here?" 30, 7 and 1 days before
   *  an heir could start a claim; during a claim, the owner and the watcher every 7 days and on its last day; and the heir
   *  once it's ready. Everything is read from the contract at that moment, never from what an old alert said. */
  async tickRemind(net, now) {
    const E = WATCH_EVM[net], V = E?.safeV2, DAY = 86400, AGAIN = 20 * 3600, MAX = 4;
    if (!V?.address || E.real) return;
    const subs = new Set(this.watched(net, "owner").map((a) => String(a).toLowerCase()).filter((a) => ETH_ADDR.test(a)));
    // null: this address has no Safe here. A network that can't answer throws, and it's asked again an hour later.
    const read = async (o) => { try { return decodeRoleTimes(await rpc(E.rpc, "eth_call", [{ to: V.address, data: GET_ROLES + o.slice(2).padStart(64, "0") }, "latest"])); } catch (e) { if (/revert/i.test(String(e?.message))) return null; throw e; } };
    const tell = async (to, role, owner, kind, x) => { if (!to || !subs.has(to.toLowerCase())) return;
      await this.notify(net, { col: "owner", val: to.toLowerCase() }, (lang) => ({ ...reminder(kind, { net, owner, role, now, lang, ...x }), links: [role === "owner" ? { label: lang === "fr" ? "Ouvrir Ecrin" : "Open Ecrin", url: `${SITE}/wallet/?net=${net}&go=vault` } : lookLink({}, net, SITE, owner, role, lang)] })); };
    const later = (table, owner) => this.sql.exec(`UPDATE ${table} SET at = ? WHERE net = ? AND owner = ?`, now - AGAIN + 3600, net, owner);
    for (const c of this.sql.exec("SELECT owner, told, stage FROM v2_claims WHERE net = ? AND at < ? AND stage < 2 ORDER BY at LIMIT ?", net, now - AGAIN, MAX).toArray()) {
      try {
        const r = await read(c.owner), done = (stage, told) => this.sql.exec("UPDATE v2_claims SET at = ?, stage = ?, told = ? WHERE net = ? AND owner = ?", now, stage, told, net, c.owner);
        if (!r?.claimReadyAt) { this.sql.exec("DELETE FROM v2_claims WHERE net = ? AND owner = ?", net, c.owner); continue; } // stopped, or finished
        const left = r.claimReadyAt - now;
        if (left <= 0) { await tell(r.heir, "heir", c.owner, "ready", { at: r.claimReadyAt }); done(2, now); continue; }
        const last = left <= DAY && c.stage < 1;
        if (!last && now - c.told < 7 * DAY) { done(c.stage, c.told); continue; }
        await tell(c.owner, "owner", c.owner, "claim", { at: r.claimReadyAt, last: left <= DAY });
        await tell(r.watcher, "watcher", c.owner, "claim", { at: r.claimReadyAt, last: left <= DAY, vetoed: r.claimVetoed });
        done(left <= DAY ? 1 : 0, now);
      } catch (e) { console.error("claim reminder", net, e); later("v2_claims", c.owner); }
    }
    const looked = new Map(this.sql.exec("SELECT owner, at, active, stage FROM v2_look WHERE net = ?", net).toArray().map((x) => [x.owner, x]));
    for (const owner of [...subs].filter((o) => (looked.get(o)?.at || 0) < now - AGAIN).sort((a, b) => (looked.get(a)?.at || 0) - (looked.get(b)?.at || 0)).slice(0, MAX)) {
      const was = looked.get(owner), keep = (active, stage) => this.sql.exec("INSERT OR REPLACE INTO v2_look (net, owner, at, active, stage) VALUES (?, ?, ?, ?, ?)", net, owner, now, active, stage);
      try {
        const r = await read(owner);
        if (r?.claimReadyAt) this.sql.exec("INSERT OR IGNORE INTO v2_claims (net, owner, at, told, stage) VALUES (?, ?, ?, ?, 0)", net, owner, 0, now);
        const due = stillHereDue(r, now), told = was && was.active === r?.lastActive ? was.stage : 0; // (any action of theirs starts the count again)
        if (due && !(told && told <= due)) { await tell(owner, "owner", owner, "still", { at: r.lastActive + r.inactivity }); keep(r.lastActive, due); } else keep(r?.lastActive || 0, told);
      } catch (e) { console.error("still here", net, e); if (was) later("v2_look", owner); else this.sql.exec("INSERT OR REPLACE INTO v2_look (net, owner, at, active, stage) VALUES (?, ?, ?, 0, 0)", net, owner, now - AGAIN + 3600); }
    }
    for (const o of looked.keys()) if (!subs.has(o)) this.sql.exec("DELETE FROM v2_look WHERE net = ? AND owner = ?", net, o); // alerts turned off: nothing kept
  }

  /** Safe v2: a watcher sets, or reads back, the amount from which withdrawals alert them. Signed by their own wallet, and
   *  never older than what's kept, so an earlier choice can't be sent again by someone else. */
  watchMin(b, now = Math.floor(Date.now() / 1000)) {
    const q = readAmount(b, now); if (q.error) return json({ error: q.error }, 400);
    const cur = this.sql.exec("SELECT usd, at FROM watch_min WHERE watcher = ? AND owner = ?", q.watcher, q.owner).toArray()[0];
    if (q.usd === undefined) return json({ usd: cur?.usd || 0 });
    if (cur && q.at <= cur.at) return json({ error: "That was changed a moment ago. Try again." }, 409);
    if (!cur && (this.sql.exec("SELECT COUNT(*) AS n FROM watch_min WHERE watcher = ?", q.watcher).one().n >= 50 || this.sql.exec("SELECT COUNT(*) AS n FROM watch_min").one().n >= 50_000)) return json({ error: "Too many Safes right now." }, 429);
    this.sql.exec("INSERT OR REPLACE INTO watch_min (watcher, owner, usd, at) VALUES (?, ?, ?, ?)", q.watcher, q.owner, q.usd, q.at);
    return json({ usd: q.usd });
  }
  /** Whether this withdrawal is below what the watcher asked to hear about, all of the last 24 hours added up. */
  watchQuiet(event, owner, watcher, usd, now) {
    if (event.type !== "requested") return false;
    const min = this.sql.exec("SELECT usd FROM watch_min WHERE watcher = ? AND owner = ?", watcher.toLowerCase(), owner.toLowerCase()).toArray()[0]?.usd || 0;
    return min > 0 && staysQuiet(event, min, usd, this.sql.exec("SELECT SUM(usd) AS n FROM watch_day WHERE owner = ? AND at > ?", owner.toLowerCase(), now - 86400).one().n);
  }

  /** Reads new contract events on one Ethereum-style network for the owners someone watches. */
  async tickEvm(net, now) {
    const E = WATCH_EVM[net] || WATCH_TRON[net], tron = net in WATCH_TRON;
    if (!E?.address) return;
    const ck = net === "eth" ? "eth_cursor" : `cursor_${net}`;
    const owners = this.watched(net, "owner");
    await this.scan(net, E, ck, async (from, to, url) => {
    if (owners.length) {
      const logs = await rpc(url, "eth_getLogs", [{ address: E.prev?.length ? [E.address, ...E.prev.map((p) => p.address)] : E.address, fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), topics: [null, owners.map(ownerTopic)] }]);
      for (const log of logs) {
        const d = decodeEvmLog(log, E.usdc), older = E.prev?.length && String(log.address).toLowerCase() !== E.address.toLowerCase();
        if (!d) continue;
        if (d.event.asset?.token) d.event.asset = await tokenAsset(net, E, d.event.asset); // its real symbol and decimals
        const shown = tron ? await toTronAddr(d.owner) : d.owner; // what the alert shows (Tron: T…)
        if (tron && d.event.dest) d.event.dest = await toTronAddr(d.event.dest);
        this.noteRelease(net, d.owner, d.event);
        const key = `wd:${d.owner}:${older ? String(log.address).slice(2, 10).toLowerCase() + ":" : ""}${d.event.id}`; // (each contract counts its own withdrawals)
        // Remember queued amounts so a cancel can say how much stayed (ids are unique across coins).
        if (d.event.type === "requested") this.sql.exec("INSERT OR REPLACE INTO snaps (net, k, data) VALUES (?, ?, ?)", net, key, JSON.stringify(d.event));
        if (d.event.type === "cancelled") {
          const q = this.sql.exec("SELECT data FROM snaps WHERE net = ? AND k = ?", net, key).toArray()[0];
          if (q) { Object.assign(d.event, { amount: JSON.parse(q.data).amount }); this.sql.exec("DELETE FROM snaps WHERE net = ? AND k = ?", net, key); }
        }
        await this.notify(net, { col: "owner", val: d.owner }, (lang) => { const m = message(d.event, { net, owner: shown, now, lang }); return m && { ...m, links: alertLinks(d.event, net, SITE, d.owner, lang) }; });
      }
    }
    });
  }

  /**
   * Walks one network's new blocks in windows its RPC accepts, saving progress after each one. Arbitrum's free RPCs
   * answer 100 blocks at most and HyperEVM's 1,000: asking for 2,000 failed every time, and the same range was retried
   * forever, so no Safe event on those networks ever alerted. A window the RPC calls too large is halved and tried
   * again; Arbitrum gets 4 windows a minute so it keeps up (it makes about 240 blocks a minute). When
   * the first RPC refuses, the second reads that same minute. Only a network hours behind skips ahead (KEEP_H).
   */
  async scan(net, E, ck, run) {
    const url = (LOG_RPC2[net] && E.rpc2) || E.rpc, spare = E.rpc2 && E.rpc2 !== url ? E.rpc2 : null;
    const top = LOG_SPAN[net] || 2000, reqs = LOG_REQS[net] || 1;
    let cursor = Number(this.get(ck) || 0), head = 0, err = null, skipped = 0;
    // A window's end comes from the same RPC that reads it: one that's a little behind would answer "no logs" for blocks
    // it doesn't have yet, and they'd never be read again.
    const headOf = async (u) => parseInt(await rpc(u, "eth_blockNumber", []), 16) - 2; // a couple of confirmations
    const start = (h) => {
      head = h; if (!cursor) { cursor = h; this.set(ck, h); return; }
      const keep = Math.max(top, Math.round((KEEP_H[net] || 6) * 3600 / (BLOCK_SEC[net] || 2)));
      if (h - cursor > keep) { skipped = h - keep - cursor; cursor = h - keep; this.set(ck, cursor); console.warn(net, "far behind, skipped", skipped, "blocks"); }
    };
    const read = async (u, span, max, learn) => {
      for (let n = 0, tries = 0; cursor < head && n < max && tries < 12; tries++) {
        const from = cursor + 1, to = Math.min(head, from + span - 1);
        try { await run(from, to, u); cursor = to; this.set(ck, to); err = null; n++; }
        catch (e) {
          err = String(e?.message || e).slice(0, 160);
          if (/rate.?limit|too many requests|429|subrequests|archive|only the latest/i.test(err)) return false; // busy, or too old for this RPC (a smaller window wouldn't help)
          // too large: halve and try again now (this doesn't use up the minute's requests); the size that works is remembered
          if (span > 10 && /range|block|limit|exceed|too large|plan/i.test(err)) { span = Math.max(10, Math.floor(span / 2)); if (learn) this.set(`span:${ck}`, span); continue; }
          return false;
        }
      }
      // still behind with a smaller window than this network usually takes: try a larger one next minute
      if (learn && cursor < head && span < top) this.set(`span:${ck}`, Math.min(top, span * 2));
      return true;
    };
    // Each source in turn, this same minute, until one reads to the end of its share. dRPC takes 100 blocks at a time, so
    // it gets enough requests for two minutes of the network's blocks: Base makes 300 a minute, and a fixed 200 fell
    // further behind every minute while health showed no error (Dec 21).
    const near = LOG_NEAR[net], catchUp = LOG_CATCH[net] || Math.min(8, Math.max(2, Math.ceil(120 / (BLOCK_SEC[net] || 2) / 100)));
    const sources = [[url, Math.min(top, Number(this.get(`span:${ck}`)) || top), reqs, true], near && [near.url, near.span, 1, false], spare && [spare, Math.min(top, 100), catchUp, false]].filter(Boolean);
    const holes = near ? JSON.parse(this.get(`holes:${ck}`) || "[]") : [], old = holes.length; // left by an earlier minute
    let via = 0, refused = null;
    for (const [u, span, max, learn] of sources) {
      via++;
      try {
        start(await headOf(u));
        // Further behind than this source goes: read the newest blocks now (a withdrawal starting this minute matters
        // most) and keep the part in between as a hole, read below as soon as another source answers.
        if (near && u === near.url && head - cursor > near.span) {
          const from = head - near.span + 1; await run(from, head, u);
          holes.push([cursor + 1, from - 1]); cursor = head; this.set(`holes:${ck}`, JSON.stringify(holes)); this.set(ck, head); err = null; break;
        }
        if (await read(u, span, max, learn)) break;
      } catch (e) { err = String(e?.message || e).slice(0, 160); }
      if (err && !String(refused || "").includes(err)) refused = [refused, err].filter(Boolean).join(" / ").slice(0, 300); // why each one that didn't answer, didn't
    }
    if (old && head) {
      const tooOld = head - (KEEP_H[net] || 6) * 3600 / (BLOCK_SEC[net] || 2);
      while (holes.length && holes[0][1] < tooOld) { const [a, b] = holes.shift(); skipped += b - a + 1; }
      for (const [u, span] of holes.length ? [[url, top], spare && [spare, Math.min(top, 100)]].filter(Boolean) : []) {
        const [a, b] = holes[0], to = Math.min(b, a + span - 1);
        try { await run(a, to, u); if (to >= b) holes.shift(); else holes[0][0] = to + 1; break; } catch (e) { refused ||= String(e?.message || e).slice(0, 160); }
      }
      this.set(`holes:${ck}`, JSON.stringify(holes));
    }
    // (no answer from either: it keeps showing how far behind it was, never "0")
    this.health(ck, net, cursor, head || cursor + (JSON.parse(this.get(`health:${ck}`) || "{}").behind || 0), err, skipped, via, refused, holes.reduce((n, [a, b]) => n + b - a + 1, 0));
  }
  /** What /health shows for one watcher: how far behind it is, its last error, which source
   *  answered (via: 1 is the usual one) and why the usual one didn't, and blocks still
   *  to go back for (holes) (no addresses, nothing personal). */
  health(ck, net, cursor, head, err, skipped, via = 1, refused = null, holes = 0) {
    const was = JSON.parse(this.get(`health:${ck}`) || "{}");
    this.set(`health:${ck}`, JSON.stringify({ net, behind: Math.max(0, head - cursor), at: Date.now(), err, ok: err ? was.ok || 0 : Date.now(), skipped: (was.skipped || 0) + skipped, via, refused, holes }));
  }
}
