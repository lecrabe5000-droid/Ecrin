import { solConnection, evmProvider as makeEvmProvider, SOLM_RPC_BACKUPS } from "./chains.js";
import { evmByChain, solIsMain, SOL_RPC } from "./netmode.js";
import { readTyped } from "./typed.js";
// Requests from websites: what Ecrin shows before you approve, and how it signs once you do.
// The rule: show exactly what would leave your wallet, in plain words, before anything is signed. Solana
// transactions are simulated against the network (your balances before and after); Ethereum transactions and
// signatures are read field by field, with the dangerous kinds (unlimited approvals, permits, handing over an
// account) called out in red.
import { SOL_USDC } from "../../app/config-tokens.js";
import { ed25519 } from "@noble/curves/ed25519";

const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const SYSTEM = "11111111111111111111111111111111";
const STAKE = "Stake11111111111111111111111111111111111111", PERMIT2 = "0x000000000022d473030f116ddee9f6b43ac78ba3";
const MAX = 2n ** 159n; // "everything" (Permit2 counts on 160 bits, tokens on 256)
const byChain = evmByChain;

/** 12345678901n, 9 → "123.45678901" (trailing zeros trimmed, at most `keep` decimals). */
export function units(v, dec, keep = 6) {
  v = BigInt(v); const neg = v < 0n; if (neg) v = -v;
  const s = v.toString().padStart(dec + 1, "0"), whole = s.slice(0, s.length - dec), frac = s.slice(s.length - dec).slice(0, keep).replace(/0+$/, "");
  return (neg ? "−" : "") + Number(whole).toLocaleString("en-US") + (frac ? "." + frac : "");
}
const tokenName = (s) => { const t = String(s ?? "").trim(); return /^[\p{L}\p{N}.$₮€£_+\-/ ]{1,16}$/u.test(t) ? t : ""; };
const printable = (s) => !/[\u0000-\u0008\u000e-\u001f�]/.test(s);

const b58 = (web3, d, at) => new web3.PublicKey(d.slice(at, at + 32)).toBase58();
/** What one Solana account says about who controls it: a token account (owner, who may spend, who may close) or a
 *  stake account (who may withdraw). `a` is { owner, data, lamports }, or null when it doesn't exist. */
export function solRights(web3, a) {
  const d = a?.data, prog = String(a?.owner?.toBase58?.() || a?.owner || "");
  if (!d?.length) return null;
  const v = new DataView(Uint8Array.from(d).buffer);
  if (prog === TOKEN || prog === TOKEN22) {
    if (d.length < 165 || (d.length > 165 && d[165] !== 2)) return null; // a mint or a multisig, not a token account
    const spender = v.getUint32(72, true) ? b58(web3, d, 76) : null;
    return { t: "token", mint: b58(web3, d, 0), owner: b58(web3, d, 32), amount: v.getBigUint64(64, true), spender, allowed: spender ? v.getBigUint64(121, true) : 0n, closer: v.getUint32(129, true) ? b58(web3, d, 133) : null };
  }
  if (prog === STAKE && d.length >= 76 && [1, 2].includes(v.getUint32(0, true))) return { t: "stake", owner: b58(web3, d, 44) }; // who may withdraw
  return null;
}
/** Compares one account before and after the simulation: what you gain or lose, and any control that goes to someone
 *  else. Read from the result, so it holds however deep in other programs it happened. */
export function solChange(web3, me, key, before, after) {
  const out = { deltas: {}, danger: [] }, add = (k, n) => { if (n) out.deltas[k] = (out.deltas[k] || 0n) + n; };
  if (key === me) {
    add("SOL", BigInt(after?.lamports ?? 0) - BigInt(before?.lamports ?? 0));
    const prog = String(after?.owner?.toBase58?.() || after?.owner || SYSTEM);
    if (prog !== SYSTEM && String(before?.owner?.toBase58?.() || before?.owner || SYSTEM) !== prog) out.danger.push(["assign", `Gives your whole account to the program ${short(prog)}. You would lose control of it.`]);
    return out;
  }
  const a = solRights(web3, before), b = solRights(web3, after), was = a?.owner === me, is = b?.owner === me;
  if (!was && !is) return out;
  if ((a || b).t === "stake") {
    add("stake", (is ? BigInt(after.lamports) : 0n) - (was ? BigInt(before.lamports) : 0n));
    if (was && b && !is) out.danger.push(["owner", "Hands control of your staked SOL to someone else."]);
    return out;
  }
  add((b || a).mint, (is ? b.amount : 0n) - (was ? a.amount : 0n));
  if (was && b && !is) out.danger.push(["owner", "Hands control of one of your token accounts to someone else."]);
  if (is) {
    const old = was ? a : null;
    if (b.spender && b.spender !== me && b.allowed > 0n && (b.spender !== old?.spender || b.allowed > old.allowed)) out.danger.push(["spend", `Lets ${short(b.spender)} spend tokens from your account without asking again.`]);
    if (b.closer && b.closer !== me && b.closer !== old?.closer) out.danger.push(["close", `Lets ${short(b.closer)} close one of your token accounts and take the SOL in it.`]);
  }
  return out;
}

export function makeApprovals({ web3, ethers, getAcct, getDev }) {
  /* ---------- reading what a request does ---------- */
  async function evmProvider(chainId) {
    const N = byChain(chainId), dev = await getDev();
    return { N, provider: makeEvmProvider(ethers, N, dev?.evm?.[N.key]?.rpc) };
  }
  async function tokenMeta(provider, addr) {
    const c = new ethers.Contract(addr, ["function symbol() view returns (string)", "function decimals() view returns (uint8)", "function name() view returns (string)"], provider);
    const [symbol, decimals] = await Promise.all([c.symbol().catch(() => null), c.decimals().catch(() => null)]);
    const name = tokenName(symbol); // a contract names itself: only a short, plain name is shown
    return { symbol: name || "tokens", decimals: decimals == null ? null : Number(decimals), known: !!name };
  }
  const amountText = (v, meta) => (v >= MAX ? "every" : meta.decimals == null ? v.toString() : units(v, meta.decimals));

  /** Permissions given anywhere inside a simulated Ethereum transaction, read from the events it leaves. One that only
   *  goes down (it is being used) says nothing. `known`: the approval already read from the request itself. */
  async function evmGrants(provider, logs, me, known) {
    const id = ethers.id, meL = me.toLowerCase(), who = (t) => ethers.getAddress("0x" + t.slice(26)), last = new Map();
    const A20 = id("Approval(address,address,uint256)"), ALL = id("ApprovalForAll(address,address,bool)"), P2A = id("Approval(address,address,address,uint160,uint48)"), P2P = id("Permit(address,address,address,uint160,uint48,uint48)");
    for (const lg of logs) {
      const t = lg.topics || [], at = String(lg.address).toLowerCase(); if (t.length < 3 || who(t[1]).toLowerCase() !== meL) continue;
      if (t[0] === A20 && t.length === 4) last.set(`${at}:${t[3]}`, { k: "item", to: who(t[2]), n: BigInt(t[3]) });
      else if (t[0] === A20) last.set(`${at}:${t[2]}`, { k: "token", token: lg.address, to: who(t[2]), v: BigInt(lg.data) });
      else if (t[0] === ALL) last.set(`${at}:all:${t[2]}`, { k: "all", to: who(t[2]), v: BigInt(lg.data) });
      else if (at === PERMIT2 && (t[0] === P2A || t[0] === P2P) && t.length === 4) last.set(`p2:${t[2]}:${t[3]}`, { k: "permit2", token: who(t[2]), to: who(t[3]), v: BigInt(lg.data.slice(0, 66)) });
    }
    const out = [];
    for (const g of last.values()) {
      if (known && known.spender === g.to && String(known.token).toLowerCase() === String(g.token).toLowerCase()) continue;
      if (g.k === "item") { if (BigInt(g.to) !== 0n) out.push(`Lets ${short(g.to)} move item #${g.n.toString().slice(0, 8)} from your wallet.`); continue; }
      if (g.k === "all") { if (g.v !== 0n) out.push(`Lets ${short(g.to)} move EVERY item you own in this collection.`); continue; }
      if (g.v === 0n) continue;
      const c = g.k === "token" ? new ethers.Contract(g.token, ["function allowance(address,address) view returns (uint256)"], provider).allowance(me, g.to)
        : new ethers.Contract(PERMIT2, ["function allowance(address,address,address) view returns (uint160,uint48,uint48)"], provider).allowance(me, g.token, g.to).then((x) => x[0]);
      if (g.v <= BigInt(await c.catch(() => 0n))) continue;
      const m = await tokenMeta(provider, g.token);
      out.push(g.v >= MAX ? `Lets ${short(g.to)} take ALL your ${m.symbol}, now and later, without asking again.` : `Lets ${short(g.to)} take up to ${amountText(g.v, m)} ${m.symbol} from your wallet without asking again.`);
    }
    return out;
  }

  async function previewEvmTx(req) {
    const tx = req.tx, me = getAcct().evm.address;
    const { N, provider } = await evmProvider(req.chainId);
    const out = { leaves: [], gets: [], notes: [], danger: [], to: tx.to || null, net: `${N.name} ${N.net}` };
    const value = BigInt(tx.value || 0);
    if (value > 0n) out.leaves.push({ amt: units(value, 18), unit: N.unit, to: tx.to });
    const data = String(tx.data || tx.input || "0x");
    const sel = data.slice(0, 10).toLowerCase();
    const arg = (i) => "0x" + data.slice(10 + i * 64, 10 + (i + 1) * 64);
    const addr = (i) => ethers.getAddress("0x" + arg(i).slice(26));
    try {
      if (!tx.to) out.danger.push("This creates a new contract. Only do this if you are deploying your own code.");
      else if (data === "0x" || data === "") { if (await provider.getCode(tx.to).catch(() => "0x") !== "0x") out.notes.push("The receiver is a contract, not a person's wallet."); }
      else if (sel === "0xa9059cbb") { const m = await tokenMeta(provider, tx.to); out.leaves.push({ amt: amountText(BigInt(arg(1)), m), unit: m.symbol, to: addr(0) }); }
      else if (sel === "0x23b872dd" && addr(0).toLowerCase() === me.toLowerCase()) { const m = await tokenMeta(provider, tx.to); out.leaves.push({ amt: amountText(BigInt(arg(2)), m), unit: m.symbol, to: addr(1) }); }
      else if (sel === "0x095ea7b3" || sel === "0x39509351") {
        const m = await tokenMeta(provider, tx.to), v = BigInt(arg(1)), spender = addr(0);
        if (v === 0n && sel === "0x095ea7b3") out.notes.push(`Removes ${short(spender)}'s permission to spend your ${m.symbol}.`);
        else if (v >= MAX) out.danger.push(`Lets ${short(spender)} take ALL your ${m.symbol}, now and later, without asking again.`);
        else out.danger.push(`Lets ${short(spender)} take up to ${amountText(v, m)} ${m.symbol} from your wallet without asking again.`);
        out.permit = { spender, token: tx.to };
      }
      else if (sel === "0x87517c45" && tx.to.toLowerCase() === PERMIT2) { // Permit2: approve(token, spender, amount, until)
        const token = addr(0), spender = addr(1), v = BigInt(arg(2)), m = await tokenMeta(provider, token);
        if (v === 0n) out.notes.push(`Removes ${short(spender)}'s permission to spend your ${m.symbol}.`);
        else out.danger.push(v >= MAX ? `Lets ${short(spender)} take ALL your ${m.symbol}, now and later, without asking again.` : `Lets ${short(spender)} take up to ${amountText(v, m)} ${m.symbol} from your wallet without asking again.`);
        out.permit = { spender, token };
      }
      else if (sel === "0xa22cb465") {
        const on = BigInt(arg(1)) !== 0n;
        out[on ? "danger" : "notes"].push(on ? `Lets ${short(addr(0))} move EVERY item you own in this collection.` : `Removes ${short(addr(0))}'s access to this collection.`);
      }
      else { out.unseen = true; out.notes.push(`Calls a contract (function ${sel}). Ecrin can't read what it does, so only approve if you trust this site.`); }
    } catch (e) { out.unseen = true; out.notes.push("Ecrin couldn't read this transaction in full."); }
    // Run it for real on a copy of the chain (eth_simulateV1): the coins and tokens that would actually move,
    // whatever the contract is. Nodes without it fall back to the reading above.
    try {
      const sim = await provider.send("eth_simulateV1", [{ blockStateCalls: [{ calls: [{ from: me, ...(tx.to ? { to: tx.to } : {}), data, value: "0x" + value.toString(16) }] }], traceTransfers: true, validation: false }, "latest"]);
      const call = sim?.[0]?.calls?.[0];
      if (call) {
        const T = ethers.id("Transfer(address,address,uint256)"), NATIVE = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", meL = me.toLowerCase(), leaves = [], gets = [];
        const who = (t) => "0x" + t.slice(26).toLowerCase();
        for (const lg of call.logs || []) {
          if (lg.topics?.[0] !== T) continue;
          const from = who(lg.topics[1]), to = who(lg.topics[2]);
          if (from !== meL && to !== meL) continue;
          let item;
          if (lg.topics.length === 4) item = { amt: "1", unit: `item #${BigInt(lg.topics[3]).toString().slice(0, 8)} (${short(lg.address)})` };
          else if (lg.address.toLowerCase() === NATIVE) item = { amt: units(BigInt(lg.data), 18), unit: N.unit };
          else { const m = await tokenMeta(provider, lg.address); item = { amt: amountText(BigInt(lg.data), m), unit: m.symbol, addr: lg.address }; }
          if (from === meL) leaves.push({ ...item, to: ethers.getAddress(to) }); else gets.push(item);
        }
        for (const g of await evmGrants(provider, call.logs || [], me, out.permit)) if (!out.danger.includes(g)) out.danger.push(g);
        out.leaves = leaves; out.gets = gets; out.simulated = true;
        if (call.status === "0x0") out.fail = "Ecrin ran this transaction on a copy of the chain and it fails. Approving it would only waste the fee.";
      }
    } catch (_) {}
    // Would it work, and what does the network charge?
    try {
      const gas = tx.gas || tx.gasLimit ? BigInt(tx.gas || tx.gasLimit) : await provider.estimateGas({ from: me, to: tx.to || undefined, data, value });
      const f = await provider.getFeeData(), price = f.maxFeePerGas || f.gasPrice || 0n;
      out.fee = `up to ${units(gas * price, 18, 6)} ${N.unit}`;
    } catch (e) { out.fail = out.fail || shortErr(e); }
    return out;
  }

  async function previewTyped(req) {
    const t = readTyped(ethers, req.data, req.chainId), m = t.shown, dom = t.domain, pt = t.primary;
    const out = { danger: [], notes: [], fields: [], title: pt }, at = (x) => (x && Number(x) > 0 && Number(x) < 8.64e12 ? `, until ${new Date(Number(x) * 1000).toLocaleDateString()}` : "");
    if (t.chain === null) out.danger.push("This signature names no network, so it could be used on any of them. Only sign it if you fully trust this site.");
    const meta = async (token) => { try { return await Promise.race([tokenMeta((await evmProvider(req.chainId)).provider, token), new Promise((ok) => setTimeout(ok, 5000, null))]).then((k) => (k?.known && k.decimals != null ? k : null)); } catch (_) { return null; } };
    const much = async (v, token) => { const k = token ? await meta(token) : null; return k ? `${amountText(BigInt(v), k)} ${k.symbol}` : `${v} units of a token${token ? ` (${short(token)})` : ""}`; };
    // The same fact in pieces, for the big line on the screen: how much of what, to whom, until when.
    const when = (x) => (x && Number(x) > 0 && Number(x) < 8.64e12 ? Number(x) * 1000 : null);
    const big = async (t, v, token, to, until, all = false) => { const k = token ? await meta(token) : null; out.ask = { t, all, amt: all || v == null ? null : k ? amountText(BigInt(v), k) : String(v), unit: k ? k.symbol : null, addr: token || null, to: to ? String(to) : null, until: when(until), said: out.danger.at(-1) }; };
    // A signed transfer (USDC and others, EIP-3009): whoever holds the signature sends the money, with no other approval.
    if (/^(Transfer|Receive)WithAuthorization$/.test(pt) || ("from" in m && "to" in m && "value" in m && "validBefore" in m)) {
      out.danger.push(`This sends ${await much(m.value, dom.verifyingContract)} from your wallet to ${short(m.to)}. Once signed, anyone can carry it out, without asking you again.`);
      await big("send", m.value, dom.verifyingContract, m.to, m.validBefore);
    } else if (/^Permit/.test(pt) || "spender" in m) {
      const spender = m.spender || m.details?.spender, token = m.details?.token || m.permitted?.token || (pt === "Permit" ? dom.verifyingContract : null);
      const v = m.value ?? m.details?.amount ?? m.permitted?.amount, all = m.allowed === true || (v != null && BigInt(v) >= MAX), k = token && (all || v == null) ? await meta(token) : null;
      const what = all ? `ALL your ${k ? k.symbol : `tokens${token ? ` (${short(token)})` : ""}`}` : v != null ? `up to ${await much(v, token)}` : "your tokens";
      out.danger.push(`This is a permit: it lets ${short(spender || "someone")} take ${what} without another approval${at(m.deadline || m.expiry || m.details?.expiration)}. Scammers use these to empty wallets.`);
      if (token) await big("permit", v, token, spender, m.deadline || m.expiry || m.details?.expiration, all);
    }
    if ("functionSignature" in m) out.danger.push("This lets someone else run a hidden action from your wallet. It could move your tokens.");
    if (/Order/.test(pt)) out.danger.push("This is a marketplace order: signing it can sell or hand over your items.");
    const flat = (o, p = "") => Object.entries(o || {}).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, p + k + ".") : [[p + k, String(v)]]));
    const all = flat(m), SHOW = 40;
    if (all.length > SHOW) out.danger.push(`This request has ${all.length - SHOW} more details than Ecrin can show here. Only sign it if you fully trust this site.`);
    out.fields = [["Signing for", [dom.name, dom.version && `v${dom.version}`].filter(Boolean).join(" ") || "—"], ...(dom.verifyingContract ? [["Contract", dom.verifyingContract]] : []), ...all.slice(0, SHOW)];
    return out;
  }

  // A message that parses as a Solana transaction (or its inner message) could be replayed as one.
  function looksLikeSolTx(b) {
    try { web3.VersionedTransaction.deserialize(b); return true; } catch (_) {}
    try { web3.VersionedMessage.deserialize(b); return true; } catch (_) {}
    return false;
  }
  function previewMessage(bytesOrHex, fam, host) {
    let text, raw = false;
    if (fam === "evm") {
      const s = String(bytesOrHex ?? "");
      if (/^0x[0-9a-f]*$/i.test(s)) { try { text = ethers.toUtf8String(s); if (!printable(text)) throw 0; } catch (_) { text = s; raw = true; } }
      else text = s;
    } else {
      try { text = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytesOrHex)); if (!printable(text)) throw 0; } catch (_) { text = "0x" + [...bytesOrHex].map((b) => b.toString(16).padStart(2, "0")).join(""); raw = true; }
    }
    const out = { text, raw, danger: [], notes: [] };
    const siwe = text.match(/^(\S+) wants you to sign in with your (Ethereum|Solana) account/);
    if (siwe) {
      out.signin = true;
      const dom = siwe[1].replace(/^https?:\/\//, "").replace(/:\d+$/, "");
      out.siwe = plainSignIn(text, host, siwe[2] === "Solana" ? getAcct()?.sol?.publicKey?.toBase58() : getAcct()?.evm?.address);
      if (dom !== host) out.danger.push(`This sign-in is for ${dom}, but the request comes from ${host}. A site is trying to sign in somewhere else as you.`);
    }
    if (raw) out.notes.push("This isn't readable text. Signing unreadable data can authorize things you can't see.");
    if (fam === "sol" && looksLikeSolTx(Uint8Array.from(bytesOrHex))) out.blocked = "This \"message\" is really a Solana transaction in disguise. Ecrin won't sign it.";
    return out;
  }

  async function solConn(chain) {
    const dev = await getDev();
    if (dev?.solRpc) return solConnection(web3, dev.solRpc, true);
    return solIsMain(chain) ? solConnection(web3, SOL_RPC.main, false, SOLM_RPC_BACKUPS) : solConnection(web3, SOL_RPC.test);
  }

  /** Simulates the transaction and compares your balances before and after. */
  async function previewSolTx(req) {
    const conn = await solConn(req.chain), me = getAcct().sol.publicKey, meS = me.toBase58();
    const main = solIsMain(req.chain), out = { leaves: [], gets: [], danger: [], notes: [], net: main ? "Solana Mainnet" : "Solana Devnet" };
    const txs = req.txs.map((b) => web3.VersionedTransaction.deserialize(Uint8Array.from(b)));
    const usdc = main ? SOL_USDC.mainnet : SOL_USDC.devnet, dev = await getDev(), usdcMint = dev?.usdcMint || usdc;
    let feeTotal = 0;
    for (const vtx of txs) {
      const msg = vtx.message;
      // Account keys, including those in lookup tables.
      let keys = msg.staticAccountKeys.map(String);
      if (msg.addressTableLookups?.length) {
        const alts = await Promise.all(msg.addressTableLookups.map((l) => conn.getAddressLookupTable(l.accountKey).then((r) => r.value)));
        const lk = msg.getAccountKeys({ addressLookupTableAccounts: alts.filter(Boolean) });
        keys = [...lk.staticAccountKeys, ...(lk.accountKeysFromLookups?.writable || []), ...(lk.accountKeysFromLookups?.readonly || [])].map(String);
      }
      const signers = keys.slice(0, msg.header.numRequiredSignatures);
      if (!signers.includes(meS)) out.notes.push("This transaction doesn't need your signature.");
      // Dangerous instructions, read directly: they show even when the simulation fails.
      const read = [];
      for (const ix of msg.compiledInstructions) {
        const prog = keys[ix.programIdIndex], acc = (i) => keys[ix.accountKeyIndexes[i]], d = ix.data;
        if (prog === SYSTEM && d[0] === 1 && acc(0) === meS) read.push(["assign", `Gives your whole account to the program ${short(new web3.PublicKey(d.slice(4, 36)).toBase58())}. You would lose control of it.`]);
        if ((prog === TOKEN || prog === TOKEN22) && d[0] === 6 && acc(1) === meS) read.push(["owner", "Hands control of one of your token accounts to someone else."]);
        if ((prog === TOKEN || prog === TOKEN22) && (d[0] === 4 || d[0] === 13) && acc(d[0] === 4 ? 2 : 3) === meS) read.push(["spend", `Lets ${short(acc(d[0] === 4 ? 1 : 2))} spend tokens from your account without asking again.`]);
      }
      const warn = (list) => { for (const [, t] of list) if (!out.danger.includes(t)) out.danger.push(t); };
      // Simulate: every account this transaction can write to, before and after. Nothing else can change.
      const watch = [...new Set(keys.filter((_, i) => msg.isAccountWritable(i)))], pks = watch.map((k) => new web3.PublicKey(k));
      const pre = (await Promise.all([pks.slice(0, 100), pks.slice(100)].map((l) => (l.length ? conn.getMultipleAccountsInfo(l) : [])))).flat();
      const sim = await conn.simulateTransaction(vtx, { sigVerify: false, replaceRecentBlockhash: true, accounts: { encoding: "base64", addresses: watch } });
      if (sim.value.err) {
        const logs = sim.value.logs || [], poor = logs.some((l) => /insufficient/i.test(l));
        const log = logs.filter((l) => /error|failed/i.test(l)).slice(-1)[0];
        out.fail = poor ? "It would fail: there isn't enough in your wallet for this." : `It would fail: ${log ? log.replace(/^Program \w+ /, "") : JSON.stringify(sim.value.err)}`;
        warn(read); continue;
      }
      const post = sim.value.accounts;
      if (!Array.isArray(post) || post.length !== watch.length) { out.unseen = true; out.fail = "Ecrin couldn't see everything this transaction does. Approve it only if you trust this site."; warn(read); continue; }
      const fee = (await conn.getFeeForMessage(msg).catch(() => null))?.value || 5000;
      if (signers[0] === meS) feeTotal += fee;
      const deltas = {}, found = [];
      watch.forEach((k, i) => {
        const b = post[i], after = b ? { owner: b.owner, lamports: b.lamports, data: Uint8Array.from(atob(b.data[0]), (c) => c.charCodeAt(0)) } : null;
        const c = solChange(web3, meS, k, pre[i], after);
        for (const [m, n] of Object.entries(c.deltas)) deltas[m] = (deltas[m] || 0n) + n;
        found.push(...c.danger);
      });
      warn([...found, ...read.filter(([k]) => !found.some(([f]) => f === k))]);
      // Simulation already takes the fee off your SOL when you pay it; show the transfer apart from the fee.
      if (deltas.SOL != null && signers[0] === meS) deltas.SOL += BigInt(fee);
      for (const [k, dl] of Object.entries(deltas)) {
        if (!dl) continue;
        let unit = "SOL", dec = 9;
        if (k === "stake") unit = "staked SOL";
        else if (k !== "SOL") {
          unit = k === usdcMint ? "USDC" : short(k);
          dec = k === usdcMint ? 6 : (await conn.getParsedAccountInfo(new web3.PublicKey(k)).then((r) => r.value?.data?.parsed?.info?.decimals).catch(() => null)) ?? 0;
        }
        (dl < 0n ? out.leaves : out.gets).push({ amt: units(dl < 0n ? -dl : dl, dec), unit, ...(k !== "SOL" && k !== "stake" ? { addr: k } : {}) });
      }
    }
    out.fee = `${units(BigInt(feeTotal), 9)} SOL`;
    if (txs.length > 1) out.notes.push(`${txs.length} transactions, shown together.`);
    return out;
  }

  /* ---------- signing, once you approve ---------- */
  async function sign(req) {
    const A = getAcct();
    if (req.kind === "connect" || req.kind === "mode") return true;
    if (req.fam === "evm") {
      if (req.kind === "sign") { const s = String(req.message ?? ""); return A.evm.signMessage(/^0x[0-9a-f]*$/i.test(s) ? ethers.getBytes(s) : s); }
      if (req.kind === "typed") { const t = readTyped(ethers, req.data, req.chainId); return A.evm.signTypedData(t.domain, t.types, t.message); } // checked again here, whatever the screen said
      if (req.kind === "tx") {
        const { provider, N } = await evmProvider(req.chainId), t = req.tx, w = A.evm.connect(provider);
        const sent = await w.sendTransaction({ to: t.to || null, data: t.data || t.input || "0x", value: BigInt(t.value || 0), chainId: N.chainId, ...(t.gas || t.gasLimit ? { gasLimit: BigInt(t.gas || t.gasLimit) } : {}), ...(t.nonce != null ? { nonce: Number(t.nonce) } : {}) });
        return sent.hash;
      }
    }
    if (req.kind === "solmsg") {
      if (looksLikeSolTx(Uint8Array.from(req.message))) throw new Error("Refused: this \"message\" is really a Solana transaction. Signing it could move your money.");
      return Array.from(ed25519.sign(Uint8Array.from(req.message), A.sol.secretKey.slice(0, 32)));
    }
    if (req.kind === "soltx") {
      const conn = await solConn(req.chain), out = [];
      for (const b of req.txs) {
        const vtx = web3.VersionedTransaction.deserialize(Uint8Array.from(b));
        vtx.sign([A.sol]);
        if (req.send) { await conn.sendRawTransaction(vtx.serialize(), { maxRetries: 5 }); out.push(Array.from(vtx.signatures[0])); }
        else out.push(Array.from(vtx.serialize()));
      }
      return out;
    }
    throw new Error("Unknown request");
  }

  async function preview(req) {
    if (req.kind === "connect" || req.kind === "mode") return {};
    if (req.kind === "sign" || req.kind === "solmsg") return previewMessage(req.fam === "evm" ? req.message : req.message, req.fam, req.site.host);
    if (req.kind === "typed") { try { return await previewTyped(req); } catch (e) { return { blocked: readable(e), danger: [], notes: [], fields: [] }; } }
    if (req.kind === "tx") return previewEvmTx(req);
    if (req.kind === "soltx") return previewSolTx(req);
    return {};
  }
  return { preview, sign };
}

/** A sign-in in the standard form (EIP-4361) for this very site and this wallet, with nothing added: { says }. Anything
 *  else (another site or address, extra lines, permissions listed under "Resources") gives null: the full text is shown. */
export function plainSignIn(text, host, me) {
  const L = String(text).replace(/\n+$/, "").split("\n"), m = L[0].match(/^(?:https?:\/\/)?(\S+) wants you to sign in with your (?:Ethereum|Solana) account:$/), who = L[1] || "";
  if (!m || !me || m[1].replace(/:\d+$/, "") !== host) return null;
  if (/^0x/i.test(me) ? who.toLowerCase() !== me.toLowerCase() : who !== me) return null;
  let says = ""; const seen = new Set();
  for (const l of L.slice(2)) {
    if (!l) continue;
    const f = l.match(/^(URI|Version|Chain ID|Nonce|Issued At|Expiration Time|Not Before|Request ID): (.{1,300})$/);
    if (!f) { if (says || seen.size || l.length > 200) return null; says = l; continue; } // one sentence, before the details
    if (seen.has(f[1])) return null; seen.add(f[1]);
    if (f[1] === "URI") { try { if (new URL(f[2]).hostname !== host) return null; } catch (_) { return null; } }
  }
  return { says };
}
// Ecrin's own refusals read as they are; anything a library says about broken data is one plain line.
const readable = (e) => (/^This (signature|request) /.test(e?.message || "") ? e.message : "This signature request is malformed.");
const short = (a) => (a ? `${String(a).slice(0, 6)}…${String(a).slice(-4)}` : "");
function shortErr(e) {
  const m = e?.shortMessage || e?.info?.error?.message || e?.message || String(e);
  return /could not coalesce|fetch|network|ENOTFOUND|failed to fetch/i.test(m) ? "Ecrin couldn't reach the network to check this transaction." : `It would fail: ${m.replace(/\(.*$/, "").slice(0, 160)}`;
}
