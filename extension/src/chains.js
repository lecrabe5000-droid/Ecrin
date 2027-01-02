// Every network the wallet supports, behind one shape. Amounts follow the web app: the network's own coin in 1e9
// base units (lamports on Solana, gwei elsewhere), USDC in 1e6 units. The vault code is the web app's own
// (app/chain.js, app/evm.js), so the wallet and the site always agree on the rules.
import { createClient } from "../../app/chain.js";
import { createEvmClient, explainEvmError, abiOf } from "../../app/evm.js";
import { explainError } from "../../app/chain.js";
import { CONFIG } from "../../app/config.js";
import { SOL_MAINNET } from "../../app/config-mainnet.js";
import { SOL_USDC } from "../../app/config-tokens.js";
import { EVM_NETS, EVM_MAIN } from "../../app/config-evm.js";
import { TRON, TRON_MAIN, tronEngine } from "./tron.js";
import { withCoSafe } from "./cosafe.js";
import { SUI, SUI_MAIN, suiEngine } from "./sui.js";
import { BTC, BTC_MAIN, btcEngine } from "./btc.js";
import { XRP, XRP_MAIN, xrpEngine } from "./xrp.js";
import { emitSent, viaProxy } from "./netmode.js";
import { scanTokens } from "./tokenscan.js";
/** "Not enough for the network fee": carries the numbers, so the form can show them instead of a failed swap. */
const feeShort = (msg, need, have) => Object.assign(new Error(msg), { gas: { short: true, need, have } });

// When a network's public server is busy or down, try the next one. Only connection problems (refused, timed out,
// rate limited, 5xx) move on to a backup; an answer from the network, even an error, is final.
export const SOL_RPC_BACKUPS = ["https://ecrinprotocol.app/api/rpc/sol"];
// Mainnet (real money): Ecrin's route first (a private node when SOL_MAINNET_RPC is set), Solana's public server as backup.
// Never mixed with the devnet backups.
export const SOLM_RPC_BACKUPS = ["https://api.mainnet-beta.solana.com"];
const busy = (r) => r.status === 429 || r.status >= 500;
export function solConnection(web3, url, local = false, backups = SOL_RPC_BACKUPS) {
  const urls = local ? [url] : [url, ...backups.filter((u) => u !== url)];
  let at = 0;
  const failover = async (input, init) => {
    // Nothing to ask (an empty batch, e.g. no tokens to look up): answer it here instead of troubling a server.
    if (init?.body === "[]") return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    let last;
    for (let k = 0; k < urls.length; k++) {
      const u = urls[(at + k) % urls.length];
      try { const r = await fetch(u, init); if (busy(r) && k < urls.length - 1) { last = new Error(`HTTP ${r.status}`); continue; } at = (at + k) % urls.length; return r; }
      catch (e) { last = e; }
    }
    throw last;
  };
  return new web3.Connection(url, { commitment: "confirmed", fetch: local ? undefined : failover });
}
export function evmProvider(ethers, E, rpcOverride) {
  const urls = rpcOverride ? [rpcOverride] : [...viaProxy(E.key, E.rpc), E.rpc2].filter(Boolean);
  class Failover extends ethers.JsonRpcProvider {
    // A plain network, not ethers' built-in one: for Polygon that one fetches fees from Polygon's "gas station" website
    // (blocked by the wallet's security rules, and down at times), so every Polygon send and swap failed. The network's own
    // node gives the fee and the tip it needs (eth_maxPriorityFeePerGas), like every other network.
    constructor() { super(urls[0], new ethers.Network(`ecrin-${E.chainId}`, E.chainId), { staticNetwork: true }); this.at = 0; }
    async _post(i, payload) {
      const req = new ethers.FetchRequest(urls[i]);
      req.body = JSON.stringify(payload); req.setHeader("content-type", "application/json"); req.timeout = 12_000; req.setThrottleParams({ maxAttempts: 1 });
      const res = await req.send(); res.assertOk(); const out = res.bodyJson; return Array.isArray(out) ? out : [out];
    }
    /** Is this transaction already known to a node (in its pending pool or mined)? */
    async _known(hash) {
      for (let k = 0; k < urls.length; k++) {
        try { const [r] = await this._post((this.at + k) % urls.length, { jsonrpc: "2.0", id: 1, method: "eth_getTransactionByHash", params: [hash] }); if (r?.result) return true; } catch (_) { /* next node */ }
      }
      return false;
    }
    /**
     * A signed transaction is broadcast once. If the node is slow or answers with an error, Ecrin first asks whether the
     * network already has it (it usually does: the node broadcast it before timing out) and only then tries another node.
     * "already known" or "nonce too low" for a transaction the network has means it was sent: success, not a failure.
     */
    async _sendRaw(p) {
      const hash = ethers.keccak256(p.params[0]), ok = { jsonrpc: "2.0", id: p.id, result: hash };
      let last;
      for (let k = 0; k < urls.length; k++) {
        const i = (this.at + k) % urls.length;
        try {
          const [r] = await this._post(i, p);
          if (!r?.error) { this.at = i; return r; }
          if (/already known|known transaction|alreadyknown|nonce too low|replacement transaction underpriced/i.test(r.error.message || "") && (await this._known(hash))) return ok;
          return r; // a real refusal (not enough for the fee, bad nonce…): the wallet says why
        } catch (e) { last = e; if (await this._known(hash)) return ok; }
      }
      throw last;
    }
    async _send(payload) {
      const list = Array.isArray(payload) ? payload : [payload], raws = list.filter((p) => p.method === "eth_sendRawTransaction");
      if (raws.length) { // sent on their own, in order; anything batched with them goes the usual way
        const rest = list.filter((p) => p.method !== "eth_sendRawTransaction"), out = [];
        for (const p of raws) out.push(await this._sendRaw(p));
        if (rest.length) out.push(...(await this._send(rest.length === 1 ? rest[0] : rest)));
        return list.map((p) => out.find((r) => r.id === p.id));
      }
      let last;
      for (let k = 0; k < urls.length; k++) {
        const i = (this.at + k) % urls.length;
        try { const out = await this._post(i, payload); this.at = i; return out; } catch (e) { last = e; }
      }
      throw last;
    }
  }
  return new Failover();
}

// Every network, test and main, like the network list in any major wallet. `test: true` networks show in Testnet
// mode (Settings → Mainnet or Testnet), the others in Mainnet mode; `real: true` marks real money. The Safe runs where a network
// has a contract: the test networks for now, mainnet after the audit.
const evmNet = (E, test) => [E.key, { key: E.key, fam: "evm", name: E.name, net: E.net, test, real: !test, unit: E.unit, cg: E.cg, explorer: (k, id) => (E.explorer ? `${E.explorer}/${k}/${id}` : null), usdc: E.usdc, contract: E.address, rpc: E.rpc, faucet: E.faucet, E, tokens: E.v >= 2, staking: !!(E.address && E.staking) }];
export const NETS = {
  sol: { key: "sol", fam: "sol", name: "Solana", net: "Devnet", test: true, unit: "SOL", cg: "solana", explorer: (k, id) => `https://explorer.solana.com/${k}/${id}?cluster=devnet`, usdc: SOL_USDC.devnet, contract: CONFIG.programId, rpc: CONFIG.rpc, faucet: "https://faucet.solana.com", staking: CONFIG.staking === true },
  solm: { key: "solm", fam: "sol", name: "Solana", net: "Mainnet", test: false, real: true, unit: "SOL", cg: "solana", explorer: (k, id) => `https://solscan.io/${k === "address" ? "account" : k}/${id}`, usdc: SOL_USDC.mainnet, contract: SOL_MAINNET.programId, rpc: "https://ecrinprotocol.app/api/rpc/solm", faucet: null, staking: !!SOL_MAINNET.programId },
  ...Object.fromEntries(Object.values(EVM_MAIN).map((E) => evmNet(E, false))),
  ...Object.fromEntries(Object.values(EVM_NETS).map((E) => evmNet(E, true))),
  tron: { ...TRON, test: true }, tronm: { ...TRON_MAIN, test: false },
  sui: { ...SUI, test: true }, suim: { ...SUI_MAIN, test: false },
  // Bitcoin and the XRP Ledger: send and receive, and a co-signed Safe (three keys, any two: cosafe.js) on the test networks.
  btc: { ...BTC, test: true, cosafe: true }, btcm: { ...BTC_MAIN, test: false },
  xrp: { ...XRP, test: true, cosafe: true }, xrpm: { ...XRP_MAIN, test: false },
};
/** The networks of one mode: "main" (real money) or "test". */
export const modeNets = (mode) => Object.keys(NETS).filter((k) => !NETS[k].test === (mode === "main"));
export const BASE = 1e9, USDC_BASE = 1e6;

const meta = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });

/** Metaplex token metadata account: key, update authority, mint, then name, symbol and uri as borsh strings. */
function readMeta(d) {
  try {
    let o = 65; const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const str = () => { const n = dv.getUint32(o, true); o += 4; if (n > 400) throw 0; const v = new TextDecoder().decode(d.slice(o, o + n)); o += n; return v.replace(/\0/g, "").trim(); };
    return { name: str(), symbol: str(), uri: str() };
  } catch (_) { return {}; }
}

/** The wallet on one network. `acct` comes from keyring.deriveAccount; `dev` overrides RPC and program for local tests. */
export function engine({ web3, ethers, acct, net, dev = {} }) {
  const N = NETS[net];
  if (N.fam === "tron") return tronEngine({ ethers, acct, dev, N });
  if (N.fam === "sui") return suiEngine({ acct, dev, N });
  if (N.fam === "btc") return N.cosafe ? withCoSafe(btcEngine({ acct, dev, N }), { acct, N, dev }) : btcEngine({ acct, dev, N });
  if (N.fam === "xrp") return N.cosafe ? withCoSafe(xrpEngine({ acct, dev, N }), { acct, N, dev }) : xrpEngine({ acct, dev, N });
  return N.fam === "sol" ? solEngine({ web3, acct, N, dev }) : evmEngine({ ethers, acct, N, dev });
}

function solEngine({ web3, acct, N, dev }) {
  const conn = solConnection(web3, dev.solRpc || N.rpc, !!dev.solRpc, N.real ? SOLM_RPC_BACKUPS : SOL_RPC_BACKUPS);
  const programId = dev.programId || N.contract, mintAddr = dev.usdcMint || N.usdc;
  // No Safe program on this network (mainnet): the client is only used for token-account maths, never for the Safe.
  const client = createClient({ web3, connection: conn, programId: programId || web3.SystemProgram.programId.toBase58() });
  const me = acct.sol.publicKey, kp = acct.sol;
  const mint = new web3.PublicKey(mintAddr), tok = client.token(mint);
  const TOKEN22 = new web3.PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"), MPL = new web3.PublicKey("metaqbxxUerdq28cj1RAAXmS3jR5o5uKWQ1kXYp2yMR");
  const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"), ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
  const createAta = (payer, who) => new web3.TransactionInstruction({ programId: ATA, data: Uint8Array.of(1), keys: [meta(payer, true, true), meta(client.ata(who, mint), false, true), meta(who, false, false), meta(mint, false, false), meta(web3.SystemProgram.programId, false, false), meta(TOKEN, false, false)] });

  async function run(...ixs) {
    const list = (await Promise.all(ixs.flat())).flat();
    // No Safe program on this network (mainnet today): never build a Safe transaction against a stand-in program
    if (!programId && list.some((i) => i.programId?.equals?.(client.programId))) throw new Error("The Safe isn't on this network yet. Nothing was sent.");
    // a Safe from before the program's last update may need a one-time repair first: same transaction, nothing to do
    if (programId && list.some((i) => i.programId?.equals?.(client.programId))) {
      const v = await client.fetchVault(me).catch(() => null); if (v?.needsRepair) list.unshift(await client.build.repairVault(me));
    }
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
    const tx = new web3.Transaction({ feePayer: me, blockhash, lastValidBlockHeight }).add(...list);
    tx.sign(kp);
    const raw = tx.serialize();
    const sig = await conn.sendRawTransaction(raw, { maxRetries: 5 });
    emitSent(sig);
    await confirmSol(sig, raw, lastValidBlockHeight);
    return sig;
  }
  // Confirms by asking the network directly (no websocket, which the proxy doesn't carry), re-sending while the
  // transaction can still land. It only reports "expired" after the chain has passed its last valid block AND a
  // full history lookup still can't find it, so a transaction that landed is never shown as failed.
  async function confirmSol(sig, raw, lastValid) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let seen = false; // did the network answer at least once at the end? if not, we can't say it expired
    const look = async (full) => { try { const v = (await conn.getSignatureStatuses([sig], { searchTransactionHistory: full }))?.value?.[0] || null; if (full) seen = true; return v; } catch (_) { return null; } };
    const done = (st) => {
      if (st.err) throw new Error("The transaction failed on-chain.");
      return st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized";
    };
    for (let i = 0; ; i++) {
      const st = await look(false);
      if (st && done(st)) return;
      if (i % 3 === 2) {
        const h = await conn.getBlockHeight("confirmed").catch(() => 0);
        if (h > lastValid) {
          for (let k = 0; k < 3; k++) { const f = await look(true); if (f && done(f)) return; if (f) { await sleep(2000); continue; } await sleep(1500); }
          throw new Error(seen ? "block height exceeded" : "UNCONFIRMED");
        }
        if (!st) conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
      }
      await sleep(1500);
    }
  }
  const key = (s) => { try { const k = new web3.PublicKey(String(s).trim()); return k; } catch (_) { return null; } };

  return {
    N, address: me.toBase58(), key, explain: explainError,
    isAddress: (s) => !!key(s),
    async balances() {
      const [native, usdc] = await Promise.all([conn.getBalance(me, "confirmed"), tok.walletBalance(me)]);
      return { native, usdc };
    },
    async vault() {
      if (!programId) return null;
      // the Safe and its USDC side are read together (one round trip, not two in a row)
      const [v, t] = await Promise.all([client.fetchVault(me), tok.fetch(me).catch(() => null)]);
      if (!v) return null;
      return { main: v, usdc: t };
    },
    /** What to keep back so "100%" still pays the network fee. */
    reserve: (asset) => (asset === "native" ? 10_000 : 0),
    feeText: () => "≈ 0.000005 SOL",
    async send(asset, to, amount) {
      const dest = key(to);
      if (asset === "native") return run(web3.SystemProgram.transfer({ fromPubkey: me, toPubkey: dest, lamports: amount }));
      // transferChecked (12): amount u64, decimals u8; the receiver's token account is created first if missing.
      const data = new Uint8Array(10); data[0] = 12; new DataView(data.buffer).setBigUint64(1, BigInt(amount), true); data[9] = 6;
      return run(createAta(me, dest), new web3.TransactionInstruction({ programId: TOKEN, data, keys: [meta(client.ata(me, mint), false, true), meta(mint, false, false), meta(client.ata(dest, mint), false, true), meta(me, true, false)] }));
    },
    /** Every other token this address holds (both token programs), with on-chain names where they exist. */
    async listTokens() {
      const progs = [TOKEN, TOKEN22];
      const lists = await Promise.all(progs.map((pid) => conn.getParsedTokenAccountsByOwner(me, { programId: pid }, "confirmed").then((r) => r.value.map((a) => ({ a, pid }))))); // (a failed read is an error, never "no tokens")
      const out = [];
      for (const { a, pid } of lists.flat()) {
        const i = a.account.data?.parsed?.info; if (!i) continue;
        const raw = BigInt(i.tokenAmount.amount), deleg = i.delegate && BigInt(i.delegatedAmount?.amount || 0) > 0n ? { delegate: i.delegate, delegated: i.delegatedAmount.amount } : null;
        if (i.mint === mintAddr ? !deleg : raw === 0n && !deleg) continue;
        out.push({ mint: i.mint, acct: a.pubkey.toBase58(), raw: String(raw), dec: i.tokenAmount.decimals, prog: pid.toBase58(), nft: i.tokenAmount.decimals === 0 && raw === 1n, usdc: i.mint === mintAddr, ...(deleg || {}) });
      }
      // Metaplex metadata: name, symbol, link to the picture.
      const pdas = out.map((t) => web3.PublicKey.findProgramAddressSync([new TextEncoder().encode("metadata"), MPL.toBytes(), new web3.PublicKey(t.mint).toBytes()], MPL)[0]);
      for (let i = 0; i < pdas.length; i += 100) {
        const infos = await conn.getMultipleAccountsInfo(pdas.slice(i, i + 100)).catch(() => []);
        infos.forEach((acc, j) => { if (acc) Object.assign(out[i + j], readMeta(acc.data)); });
      }
      // Token-2022 keeps its name inside the token itself (metadata extension).
      const t22 = out.filter((t) => !t.name && t.prog === TOKEN22.toBase58());
      for (let i = 0; i < t22.length; i += 100) {
        const r = await conn.getMultipleParsedAccounts(t22.slice(i, i + 100).map((t) => new web3.PublicKey(t.mint))).catch(() => null);
        r?.value?.forEach((acc, j) => { const md = acc?.data?.parsed?.info?.extensions?.find((x) => x.extension === "tokenMetadata")?.state; if (md) Object.assign(t22[i + j], { name: String(md.name || "").slice(0, 60), symbol: String(md.symbol || "").slice(0, 16), uri: String(md.uri || "") }); });
      }
      return out;
    },
    /** How many decimals a token has (read from its mint), or null if it isn't a token. */
    async decimals(m) { const a = await conn.getParsedAccountInfo(new web3.PublicKey(m)); const d = a?.value?.data?.parsed?.info?.decimals; return Number.isInteger(d) ? d : null; },
    /**
     * Swap safety: before signing a swap built by Jupiter, run it on the network as a dry run and compare your
     * accounts before and after. Refuses anything a swap shouldn't do: another signer or fee payer, more of the coin
     * you pay leaving than you typed, any other coin leaving, a token account handed to someone else or given a
     * spending permission, or more SOL than the swap plus fees. Returns the signed transaction (base64) if it passes.
     */
    async swapSign(txB64, { inMint, inRaw, outMint = null, outMin = 0, coPayer = false, dry = false }) {
      const SOL_MINT = "So11111111111111111111111111111111111111112", FEE_ROOM = 30_000_000n; // 0.03 SOL: network + priority fees and new token accounts
      const tx = web3.VersionedTransaction.deserialize(Uint8Array.from(atob(txB64), (c) => c.charCodeAt(0)));
      const keys = tx.message.staticAccountKeys;
      // Normally you are the only signer. Jupiter can pay the network fee for you when you have almost no SOL ("gasless"):
      // then Jupiter is the fee payer (first signer) and you sign second, nothing else. Only allowed on Jupiter's own
      // route (coPayer), whose server adds its signature. The dry run below checks your accounts either way.
      const nSig = tx.message.header.numRequiredSignatures;
      // Some routes (Circle's CCTP, Mayan) add a single-use key that creates a temporary message account: it arrives
      // already signed by the route and has no say over your coins. Allowed only when you pay the fee (first signer) and
      // every other signer has signed already, so nothing waits on anyone else and Ecrin adds no other signature.
      const preSigned = nSig >= 2 && nSig <= 3 && keys[0]?.equals(me) && tx.signatures.slice(1, nSig).every((g) => g.some((x) => x !== 0)) && keys.slice(1, nSig).every((k) => !k.equals(me));
      const okSigners = (nSig === 1 && keys[0]?.equals(me)) || preSigned || (coPayer && nSig === 2 && keys[1]?.equals(me) && !keys[0]?.equals(me));
      if (!okSigners) throw new Error("This swap asks for another signer. Ecrin refused it.");
      const progs = [TOKEN, TOKEN22];
      const held = (await Promise.all(progs.map((pid) => conn.getTokenAccountsByOwner(me, { programId: pid }, "confirmed").then((r) => r.value)))).flat();
      const u64 = (d, o) => new DataView(d.buffer, d.byteOffset + o, 8).getBigUint64(0, true);
      // who else has a say over a token account: a spender (and up to how much), and who may close it
      const say = (d, o) => (new DataView(d.buffer, d.byteOffset + o, 4).getUint32(0, true) ? new web3.PublicKey(d.slice(o + 4, o + 36)).toBase58() : null);
      const readTok = (d) => ({ amount: u64(d, 64), spender: say(d, 72), allowed: u64(d, 121), closer: say(d, 129) });
      const pre = held.map((h) => { const d = h.account.data; return { key: h.pubkey.toBase58(), mint: new web3.PublicKey(d.slice(0, 32)).toBase58(), ...readTok(d) }; });
      // The coin you buy: its usual account is watched too, even when the swap itself opens it.
      const outAccs = outMint && outMint !== SOL_MINT ? progs.map((pid) => web3.PublicKey.findProgramAddressSync([me.toBytes(), pid.toBytes(), new web3.PublicKey(outMint).toBytes()], ATA)[0].toBase58()).filter((k) => !pre.some((x) => x.key === k)) : [];
      const solPre = BigInt(await conn.getBalance(me, "confirmed"));
      const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed", accounts: { encoding: "base64", addresses: [me.toBase58(), ...pre.map((x) => x.key), ...outAccs] } });
      if (sim.value.err) {
        const why = JSON.stringify(sim.value.err) + " " + (sim.value.logs || []).join(" ");
        if (/InsufficientFundsForFee|InsufficientFundsForRent|insufficient lamports|AccountNotFound|no record of a prior credit/i.test(why)) throw feeShort(`Not enough SOL for the network fee. Keep about 0.005 SOL in this Wallet (you have ${(Number(solPre) / 1e9).toFixed(4)} SOL).`, 0.005, Number(solPre) / 1e9);
        if (/insufficient funds/i.test(why)) throw new Error("Not enough of the coin you're sending. Lower the amount and try again.");
        if (/slippage|0x1771|exceeds desired slippage/i.test(why)) throw new Error("The price moved while you were reviewing. Try again.");
        throw new Error("This transaction would fail right now on Solana. Try again in a moment.");
      }
      const [solAcc, ...rest] = sim.value.accounts || [], toks = rest.slice(0, pre.length), fresh = rest.slice(pre.length);
      if (!solAcc || toks.length !== pre.length || fresh.length !== outAccs.length) throw new Error("Couldn't check this swap. Try again.");
      const spentSol = solPre - BigInt(solAcc.lamports), want = BigInt(inRaw);
      // Added up over all your accounts of the coin you pay, closed ones included. Wrapped SOL counts as SOL: unwrapping
      // it brings it back to your wallet, so only what really leaves is left in the sum.
      let paid = 0n, wrapped = 0n, got = 0n;
      toks.forEach((acc, i) => {
        const p0 = pre[i], count = (n) => { if (p0.mint === outMint) got -= n; if (p0.mint === SOL_MINT) wrapped += n; else if (p0.mint === inMint) paid += n; else if (n > 0n) throw new Error(acc?.lamports ? "This swap would take a coin you didn't choose. Ecrin refused it." : "This swap would close one of your token accounts. Ecrin refused it."); };
        if (!acc?.lamports) return count(p0.amount); // closed: everything that was in it left
        const d = Uint8Array.from(atob(acc.data[0]), (c) => c.charCodeAt(0));
        if (!new web3.PublicKey(d.slice(32, 64)).equals(me)) throw new Error("This swap would hand one of your token accounts to someone else. Ecrin refused it.");
        const t = readTok(d);
        if (t.spender && (t.spender !== p0.spender || t.allowed > p0.allowed)) throw new Error("This swap would give someone permission to spend your tokens. Ecrin refused it.");
        if (t.closer && t.closer !== p0.closer && t.closer !== me.toBase58()) throw new Error("This swap would let someone else close one of your token accounts. Ecrin refused it.");
        count(p0.amount - t.amount);
      });
      if (spentSol + wrapped > (inMint === SOL_MINT ? want : 0n) + FEE_ROOM) throw new Error("This swap would take more SOL than you asked. Ecrin refused it.");
      if (inMint !== SOL_MINT && paid > want) throw new Error("This swap would take more than you typed. Ecrin refused it.");
      // And what you buy has to arrive, on your account: at least the least the quote promised (a hair less for rounding).
      if (outMint) {
        fresh.forEach((acc) => { if (!acc?.lamports || !acc.data?.[0]) return; const d = Uint8Array.from(atob(acc.data[0]), (c) => c.charCodeAt(0)); if (d.length >= 72 && new web3.PublicKey(d.slice(0, 32)).toBase58() === outMint && new web3.PublicKey(d.slice(32, 64)).equals(me)) got += u64(d, 64); });
        if (outMint === SOL_MINT) got = FEE_ROOM - spentSol - wrapped;
        if (got <= 0n || got * 1000n < BigInt(outMin || 0) * 995n) throw new Error("This swap would bring you less than the amount shown. Ecrin refused it.");
      }
      if (dry) return null;
      tx.sign([kp]);
      let s = ""; const b = tx.serialize(); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
      return btoa(s);
    },
    /** Bridges (LI.FI) from Solana: the same dry-run check as swaps (only the coin and amount you chose leave), then
     *  sends it. Returns the signature. */
    /** Before you confirm: would this swap run short of SOL for its fee? The same dry run, nothing signed. null: couldn't tell. */
    async bridgeCheck({ tx, fromToken, fromAmount }) {
      try { await this.swapSign(tx.sol, { inMint: fromToken === "11111111111111111111111111111111" ? "So11111111111111111111111111111111111111112" : fromToken, inRaw: String(fromAmount), dry: true }); return { short: false }; }
      catch (e) { return e.gas || null; }
    },
    async bridgeSend({ tx, fromToken, fromAmount }) {
      const signed = await this.swapSign(tx.sol, { inMint: fromToken === "11111111111111111111111111111111" ? "So11111111111111111111111111111111111111112" : fromToken, inRaw: String(fromAmount) });
      const sig = await conn.sendRawTransaction(Uint8Array.from(atob(signed), (c) => c.charCodeAt(0)), { skipPreflight: false, maxRetries: 3 });
      emitSent?.(sig); return sig;
    },
    /** Takes back a permission you gave someone to move your tokens (SPL "Revoke"). */
    revoke: (t) => run(new web3.TransactionInstruction({ programId: new web3.PublicKey(t.prog), data: Uint8Array.of(5), keys: [meta(new web3.PublicKey(t.acct), false, true), meta(me, true, false)] })),
    /** Recent coins that arrived, read from the chain: who sent them, how much, when. */
    async history(limit = 15) {
      const sigs = await conn.getSignaturesForAddress(me, { limit }, "confirmed");
      const txs = await conn.getParsedTransactions(sigs.map((x) => x.signature), { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch(() => []);
      const mine = me.toBase58(), ata = client.ata(me, mint).toBase58(), out = [];
      txs.forEach((tx, i) => {
        if (!tx || tx.meta?.err) return;
        const at = (sigs[i].blockTime || 0) * 1000, sig = sigs[i].signature;
        for (const ix of tx.transaction.message.instructions) {
          const p = ix.parsed; if (!p?.info) continue;
          if (ix.program === "system" && p.type === "transfer" && p.info.destination === mine && p.info.source !== mine) out.push({ t: "recv", a: "native", n: p.info.lamports, from: p.info.source, at, sig });
          if (ix.program === "system" && p.type === "transfer" && p.info.source === mine && p.info.destination !== mine) out.push({ t: "send", a: "native", n: p.info.lamports, to: p.info.destination, at, sig });
          if (ix.program === "spl-token" && /transfer/.test(p.type) && p.info.destination === ata) out.push({ t: "recv", a: "usdc", n: Number(p.info.tokenAmount?.amount ?? p.info.amount), from: p.info.authority || p.info.source, at, sig });
          else if (/^spl-token/.test(ix.program) && /transfer/.test(p.type) && p.info.authority === mine && p.info.tokenAmount) out.push({ t: "tsend", n: Number(p.info.tokenAmount.uiAmountString), sym: p.info.mint === mintAddr ? "USDC" : "tokens", at, sig });
          if (/^spl-token/.test(ix.program) && p.type === "revoke" && p.info.owner === mine) out.push({ t: "revoke", at, sig });
          if (/^spl-token/.test(ix.program) && /^approve/.test(p.type) && p.info.owner === mine) out.push({ t: "ap", kind: "delegate", at, sig, permit: true });
        }
      });
      return out;
    },
    /** What sending a token really costs in SOL (lamports): the signature, plus the receiver's account for that coin when
     *  they don't have one yet. `keep`: an account above Solana's minimum can't end below it, or the network refuses. */
    async tokenFee(t, to) {
      const dest = key(to), pid = t?.prog ? new web3.PublicKey(t.prog) : TOKEN, m = t ? new web3.PublicKey(t.mint) : mint;
      const ata = web3.PublicKey.findProgramAddressSync([dest.toBytes(), pid.toBytes(), m.toBytes()], ATA)[0];
      const has = await conn.getAccountInfo(ata), open = has ? 0 : pid.equals(TOKEN) ? 2_039_280 : 2_100_000;
      return { fee: 5_000 + open, open, keep: 890_880 };
    },
    async sendToken(t, to, raw) {
      const dest = key(to), m = new web3.PublicKey(t.mint), pid = new web3.PublicKey(t.prog);
      const ata = (o) => web3.PublicKey.findProgramAddressSync([o.toBytes(), pid.toBytes(), m.toBytes()], ATA)[0];
      const create = new web3.TransactionInstruction({ programId: ATA, data: Uint8Array.of(1), keys: [meta(me, true, true), meta(ata(dest), false, true), meta(dest, false, false), meta(m, false, false), meta(web3.SystemProgram.programId, false, false), meta(pid, false, false)] });
      const data = new Uint8Array(10); data[0] = 12; new DataView(data.buffer).setBigUint64(1, BigInt(raw), true); data[9] = t.dec;
      return run(create, new web3.TransactionInstruction({ programId: pid, data, keys: [meta(ata(me), false, true), meta(m, false, false), meta(ata(dest), false, true), meta(me, true, false)] }));
    },
    /** Staking from the Safe (native Solana staking): one shape for both networks (see evmEngine). */
    staking: N.staking && programId ? {
      kind: "sol", apy: "6–7%", unstakeTime: "about 2 to 3 days",
      async fetch() {
        const k = await client.staking.fetch(me);
        if (!k) return { open: false, staked: 0, rewards: 0, items: [], room: true };
        const items = k.list.map((x) => ({ id: x.idx, amount: Math.max(0, x.lamports - x.reserve), principal: x.principal, rewards: x.rewards, status: x.status,
          eta: x.status === "cooling" || x.status === "activating" ? k.epochEndsIn : 0, who: x.vote.toBase58() }));
        const fees = await conn.getAccountInfo(client.staking.feesAddress).catch(() => null); // programs with Ecrin's share of rewards
        return { open: true, staked: items.reduce((t, x) => t + x.amount, 0), rewards: items.reduce((t, x) => t + x.rewards, 0), items, room: k.freeIdx !== null, feePct: fees ? client.staking.REWARD_FEE_BPS / 100 : 0 };
      },
      /** Stakes `amount`; from the Wallet, it goes into the Safe and gets staked in the same transaction. */
      async stake(amount, from = "safe") {
        const k = await client.staking.fetch(me), idx = k ? k.freeIdx : 0;
        if (idx === null) throw new Error("Your Safe already has 4 stakes. Unstake one first.");
        const { vote } = await client.staking.pickValidator();
        return run(...(from === "wallet" ? [client.build.deposit(me, amount)] : []), ...(k ? [] : [client.staking.build.open(me)]), client.staking.build.stake(me, idx, amount, vote));
      },
      unstake: (item) => run(client.staking.build.unstake(me, item.id)),
      /** Back into the Safe; to the Wallet also starts the usual withdrawal (it waits the delay), in one transaction. */
      async reclaim(item, to = "safe") {
        const withFees = !!(await conn.getAccountInfo(client.staking.feesAddress).catch(() => null)); // a program with the staking fee
        return run(client.staking.build.reclaim(me, me, item.id, withFees), ...(to === "wallet" ? [client.build.requestWithdrawal(me, me, item.amount)] : []));
      },
    } : null,
    createVault: (kind) => run(client.build.initialize(me, { kind })),
    async protect(asset, amount) {
      if (asset === "native") return run(client.build.deposit(me, amount));
      const t = await tok.fetch(me).catch(() => null);
      return run(...(t ? [] : [tok.build.open(me)]), tok.build.deposit(me, amount));
    },
    request: (asset, dest, amount) => run(asset === "native" ? client.build.requestWithdrawal(me, key(dest), amount) : tok.build.requestWithdrawal(me, key(dest), amount)),
    cancel: (asset, id) => run(asset === "native" ? client.build.cancelWithdrawal(me, id) : tok.build.cancelWithdrawal(me, id)),
    execute: (asset, id, dest) => run(asset === "native" ? client.build.executeWithdrawal(me, me, id, key(dest)) : tok.build.executeWithdrawal(me, me, id, key(dest))),
    chainTime: () => client.chainTime(),
    vaultAddress: () => client.vaultAddress?.(me)?.toBase58?.() || null,
    // Rule changes: stricter ones apply at once, looser ones wait the Safe's rule delay (the program decides).
    propose: (c) => run(client.build.proposeChange(me, { kind: c.kind, value: ["SetGuardian", "AddTrusted", "RemoveTrusted"].includes(c.kind) ? (c.value ? new web3.PublicKey(c.value) : null) : c.value })),
    cancelChange: (id) => run(client.build.cancelChange(me, id)),
    applyChange: (id) => run(client.build.applyChange(me, me, id)),
  };
}

/** The wallet hears about every transaction it sends (for Speed up / Cancel and Activity). */
let onPending = null;
export const setPendingHook = (f) => { onPending = f; };
/** Tokens (other than USDC) whose Safe side each EVM network reads with the Safe: tokens held in the wallet, tokens
 *  remembered from deposits, and tokens found in the contract's TokenDeposited events. Set by the app. */
const SAFE_TOKS = {}, SAFE_TOKS_N = {}; // SAFE_TOKS_N counts changes: a newly known token can show that an older contract still holds something
export const setSafeTokens = (net, addrs) => { const l = [...new Set((addrs || []).map((a) => String(a).toLowerCase()))]; if (l.join() !== (SAFE_TOKS[net] || []).join()) SAFE_TOKS_N[net] = (SAFE_TOKS_N[net] || 0) + 1; SAFE_TOKS[net] = l; };
const SAFE_LAST = {}; // each Safe token's last good reading, for when a network doesn't answer
const TOK_INFO = {}; // address (lowercase) → { sym, dec }, read once from the token

function evmEngine({ ethers, acct, N, dev }) {
  const E = { ...N.E, ...(dev.evm?.[N.key] || {}) };
  const provider = evmProvider(ethers, E, dev.evm?.[N.key]?.rpc);
  const wallet = acct.evm.connect(provider);
  // ---- Sending like MetaMask: one at a time, each with the next nonce, remembered until it lands (for Speed up / Cancel)
  const raw = wallet.sendTransaction.bind(wallet);
  let queue = Promise.resolve(), lastNonce = -1;
  wallet.sendTransaction = (tx) => {
    const go = async () => {
      if (tx.nonce == null) { const n = await provider.getTransactionCount(wallet.address, "pending"); tx = { ...tx, nonce: Math.max(n, lastNonce + 1) }; }
      const t = await raw(tx); lastNonce = Math.max(lastNonce, t.nonce);
      onPending?.({ k: N.key, from: wallet.address, hash: t.hash, nonce: t.nonce, to: t.to, value: String(t.value), data: t.data, gasLimit: String(t.gasLimit), maxFee: String(t.maxFeePerGas ?? t.gasPrice ?? 0), tip: String(t.maxPriorityFeePerGas ?? 0), legacy: t.maxFeePerGas == null, at: Date.now() });
      return t;
    };
    const p = queue.then(go, go); queue = p.catch(() => {}); return p;
  };
  const mk = (EVM) => createEvmClient({ ethers, EVM, readProvider: provider, getSigner: async () => wallet });
  // Safe v2 (test networks only for now): new Safes open on it; a Safe already on the v1 contract stays there.
  const c1 = E.address ? mk(E) : null, c2 = !E.real && E.safeV2?.address ? mk({ ...E, ...E.safeV2, v2: true }) : null;
  // Newest first. A Safe that still holds anything stays on the contract it was opened on, whichever that is; older
  // contracts of a real network (prev) are kept reachable after a replacement.
  const gens = [c2, c1, ...(E.prev || []).map((p) => mk({ ...E, ...p }))].filter(Boolean), gen = new Map(gens.map((c) => [c, c === c2 ? E.safeV2 : c === c1 ? E : E.prev[gens.indexOf(c) - gens.indexOf(c1) - 1]]));
  let client = c1 || c2, picked = gens.length < 2, pickedN = 0;
  const usdc = E.usdc && new ethers.Contract(E.usdc, abiOf(ethers, ["function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)"]), wallet);
  const GWEI = 1_000_000_000n;
  // Waits for the transaction; if it was sped up, the faster copy counts; if it was cancelled, it says so.
  const done = async (t) => {
    emitSent(t.hash);
    let r; try { r = await t.wait(); } catch (e) {
      if (e?.code === "TRANSACTION_REPLACED") { if (e.cancelled || e.reason === "cancelled") throw new Error("Cancelled: nothing was sent, only a small network fee."); r = e.receipt; return r?.hash || t.hash; }
      // the network stopped answering while we waited: ask for the receipt directly before saying anything
      for (let k = 0; k < 4 && !r; k++) { await new Promise((ok) => setTimeout(ok, 2500)); r = await provider.getTransactionReceipt(t.hash).catch(() => null); }
      if (!r) throw new Error("UNCONFIRMED");
    }
    if (!r || r.status !== 1) throw new Error("The transaction failed on-chain."); return t.hash;
  };
  let vt = client && E.usdc ? client.token(E.usdc) : null;
  const use = (c) => { client = c; vt = c && E.usdc ? c.token(E.usdc) : null; picked = true; pickedN = SAFE_TOKS_N[N.key] || 0; };
  /** Does this contract hold anything of this Safe: the coin, USDC, any token Ecrin knows of, or something waiting? */
  const holds = async (c, v) => {
    if (v.balance > 0 || v.withdrawals.length) return true;
    if (!N.tokens) return false;
    const list = [...new Set([E.usdc?.toLowerCase(), ...(SAFE_TOKS[N.key] || [])].filter(Boolean))].slice(0, 41);
    return (await Promise.all(list.map((a) => c.token(ethers.getAddress(a)).fetch(wallet.address)))).some((t) => t && (t.raw.balance > 0n || t.withdrawals.length)); // (a failed read throws: never guess that a Safe is empty)
  };
  let forced = false;
  /** Which contract this wallet's Safe is on: the oldest one still holding something (so nothing is ever left out of sight
   *  until it's moved), else the newest where a Safe is open, else the newest (where a new Safe opens). */
  async function pick() {
    const vs = await Promise.all(gens.map((c) => c.fetchVault(wallet.address)));
    for (let i = gens.length - 1; i > 0; i--) if (vs[i] && (await holds(gens[i], vs[i]))) return use(gens[i]);
    use(gens[Math.max(0, vs.findIndex(Boolean))]);
  }
  /** "tok:0x…" (any token in the Safe) → its address, or null. */
  const tokOf = (asset) => (typeof asset === "string" && asset.startsWith("tok:") ? ethers.getAddress(asset.slice(4)) : null);
  const tokSide = (asset) => client.token(tokOf(asset));
  async function tokInfo(a) {
    const k = a.toLowerCase(); if (TOK_INFO[k]) return TOK_INFO[k];
    const c = new ethers.Contract(a, abiOf(ethers, ["function symbol() view returns (string)", "function decimals() view returns (uint8)"]), provider);
    const [sym, dec] = await Promise.all([c.symbol().catch(() => "?"), c.decimals().catch(() => 18)]); // never hide a token for a missing decimals()
    return (TOK_INFO[k] = { sym: String(sym).replace(/[^\p{L}\p{N}._-]/gu, "").slice(0, 12) || "?", dec: Number(dec) });
  }
  /** Each listed token's side of this Safe, kept when it holds something or has something waiting. */
  async function safeToks() {
    const usdcL = E.usdc?.toLowerCase(), list = (SAFE_TOKS[N.key] || []).filter((a) => a !== usdcL).slice(0, 40);
    const out = {};
    await Promise.all(list.map(async (a) => {
      try {
        const addr = ethers.getAddress(a), t = await client.token(addr).fetch(wallet.address);
        if (!t || (t.raw.balance === 0n && !t.withdrawals.length && !t.changes.length)) { delete SAFE_LAST[`${N.key}:${wallet.address}:${a}`]; return; }
        out[a] = SAFE_LAST[`${N.key}:${wallet.address}:${a}`] = { ...t, addr, ...(await tokInfo(addr)) };
      } catch (_) { const l = SAFE_LAST[`${N.key}:${wallet.address}:${a}`]; if (l) out[a] = l; } // couldn't read it now: its last reading, never "gone"
    }));
    return out;
  }
  /**
   * The fee you offer, MetaMask style: the tip is what changes with Slow / Normal / Fast; the ceiling (max fee) always
   * covers the network's base fee doubling, so even a Slow send doesn't get stuck. `expect` is the per-gas price you
   * will most likely pay (base fee + tip), `max` the most it can cost.
   */
  // What the last 20 blocks actually paid as a tip (cheap 10%, typical 50%, top 90%), as MetaMask's Low / Market /
  // Aggressive do. Kept apart so the three speeds always differ: Normal at least 25% over Slow, Fast at least 50% over
  // Normal. Cached for 10 s, so switching speeds doesn't ask the network again.
  let tipsAt = 0, tipsP = null;
  async function tips(fallback) {
    if (tipsP && Date.now() - tipsAt < 10_000) return tipsP;
    tipsAt = Date.now();
    tipsP = provider.send("eth_feeHistory", ["0x14", "latest", [10, 50, 90]]).then((h) => {
      const col = (i) => { const v = (h.reward || []).map((r) => BigInt(r[i] || "0x0")).filter((x) => x > 0n).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); return v.length ? v[v.length >> 1] : 0n; };
      return [col(0), col(1), col(2)];
    }).catch(() => [0n, 0n, 0n]).then(([lo, mid, hi]) => {
      const f = fallback > 0n ? fallback : 1_000_000n;
      const slow = lo > 0n ? lo : (f * 8n) / 10n || 1n;
      let normal = mid > 0n ? mid : f; if (normal < (slow * 125n) / 100n) normal = (slow * 125n) / 100n;
      let fast = hi > 0n ? hi : f * 2n; if (fast < (normal * 150n) / 100n) fast = (normal * 150n) / 100n;
      return { slow, normal, fast };
    });
    return tipsP;
  }
  async function feeParams(speed = "normal") {
    const [f, b] = await Promise.all([provider.getFeeData(), provider.getBlock("latest").catch(() => null)]);
    if (f.maxFeePerGas != null && b?.baseFeePerGas != null) {
      const base = b.baseFeePerGas, tip = (await tips(f.maxPriorityFeePerGas ?? 0n))[speed] ?? f.maxPriorityFeePerGas ?? 1_000_000n;
      const maxFee = base * 2n + tip + (speed === "fast" ? base / 4n : 0n);
      return { tx: { maxFeePerGas: maxFee, maxPriorityFeePerGas: tip }, expect: base + tip, max: maxFee };
    }
    const gp = f.gasPrice ?? 0n, g = speed === "fast" ? (gp * 13n) / 10n : gp;
    return { tx: { gasPrice: g }, expect: g, max: g };
  }
  async function feeFor(speed) { return (await feeParams(speed)).tx; }
  // OP-style networks (Base, Optimism) also charge for posting the transaction to Ethereum: their GasPriceOracle says how much.
  const OPSTACK = new Set([8453, 84532, 10, 11155420]);
  async function l1Fee(bytes = 140) {
    if (!OPSTACK.has(Number(E.chainId))) return 0n;
    try { const o = new ethers.Contract("0x420000000000000000000000000000000000000F", abiOf(ethers, ["function getL1FeeUpperBound(uint256) view returns (uint256)"]), provider); return await o.getL1FeeUpperBound(bytes); } catch (_) { return 0n; }
  }
  /** What to keep aside for a transaction's fee (in gwei): its gas at the max fee, plus the posting fee, plus 5%. */
  async function gasUnits(limit, speed) {
    const [p, l1] = await Promise.all([feeParams(speed), l1Fee()]);
    return Number(((BigInt(limit) * p.max + l1) * 105n) / 100n / GWEI) + 1;
  }
  return {
    N, address: wallet.address, key: (s) => { try { return ethers.getAddress(String(s).trim()); } catch (_) { return null; } },
    isAddress: (s) => { try { ethers.getAddress(String(s).trim()); return true; } catch (_) { return false; } },
    explain: (e) => explainEvmError(e, client?.iface), hasVaults: !!client, tokens: N.tokens,
    async balances() {
      const [w, u] = await Promise.all([provider.getBalance(wallet.address), (usdc ? usdc.balanceOf(wallet.address).catch(() => 0n) : 0n)]);
      return { native: Number(w / GWEI), usdc: Number(u), usdcRaw: BigInt(u) }; // usdcRaw: exact, for Max and checks
    },
    async vault() {
      if (!client) return null;
      // a Safe still holding something stays on its contract (until it's moved); an emptied one gives way to the newer one
      if (!picked || (!forced && gens.length > 1 && pickedN !== (SAFE_TOKS_N[N.key] || 0))) await pick();
      const [v, u, roles] = await Promise.all([client.fetchVault(wallet.address), N.tokens && vt ? vt.fetch(wallet.address).catch(() => null) : null,
        client.roles ? client.roles.fetch(wallet.address).catch(() => null) : null]);
      if (!v) return null;
      const toks = N.tokens ? await safeToks() : {};
      return { main: v, usdc: u, toks, roles, v2: !!client.roles, v2avail: !!c2 && client !== c2, renew: !c2 && client !== gens[0] };
    },
    /** Safe v2's roles, on a network whose Safe is on v2: the watcher's and heir's actions, and the rescue. */
    get roles() { return client?.roles || null; },
    /** Upgrading: from now on this network's Safe actions go to the newest contract (the older Safe is being emptied into it). */
    useNew() { if (gens.length > 1) { use(gens[0]); forced = true; } return gens.length > 1; },
    /** The contract this Safe is on right now, and the block it was deployed in. */
    /** Is this network's Safe taking new money? Asked of the contract this wallet's Safe is on; an older one that can't answer throws. */
    depPaused: client ? async () => { if (!picked) await pick(); return !!(await client.depositsPaused()); } : null,
    get safeAt() { return client ? { address: (gen.get(client) || E).address, fromBlock: Number((gen.get(client) || E).fromBlock || 0) } : null; },
    /** The v2 contract's roles whichever contract this wallet's own Safe is on: for rescuing another wallet's Safe here. */
    get v2() { return c2?.roles ? { ...c2.roles, accept: (owner) => c2.roles.acceptSig(owner, wallet, wallet.address), tokInfo } : null; },
    reserve: async (asset, speed) => (asset === "native" ? gasUnits(21_000, speed) : 0),
    feeText: () => "a little " + N.unit + " for gas",
    /** Today's fee for a plain send, in the network's coin: the current gas price times a transfer's gas (a token: about 65,000). */
    async feeEstimate(asset, speed) { return (await this.feeQuote(asset, speed)).expect; },
    /** A Safe operation's fee in the coin (asking for a withdrawal measures about 137,600 gas; 150,000 covers it). */
    async opFee(gas = 150_000, speed = "normal") { const [p, l1] = await Promise.all([feeParams(speed), l1Fee()]); return Number(BigInt(gas) * p.expect + l1) / 1e18; },
    /** A send's fee in the coin: what it will most likely cost, and the most it can (both with the posting fee). */
    async feeQuote(asset, speed = "normal") {
      const gas = asset === "native" ? 21_000n : 65_000n, [p, l1] = await Promise.all([feeParams(speed), l1Fee()]);
      return { expect: Number(gas * p.expect + l1) / 1e18, max: Number(gas * p.max + l1) / 1e18 };
    },
    /**
     * Speed up (same transaction, higher fee) or Cancel (an empty send to yourself, same nonce, higher fee) a pending
     * transaction, as MetaMask does. Each raises both fees at least 10% over the old ones (what nodes require) and to at
     * least today's Fast. Returns the new hash.
     */
    async replace(rec, mode) {
      const now = await feeParams("fast"), up = (old, cur) => { const b = (BigInt(old) * 115n) / 100n + 1n; return b > cur ? b : cur; };
      const fee = rec.legacy ? { gasPrice: up(rec.maxFee, now.tx.gasPrice ?? now.max) } : { maxFeePerGas: up(rec.maxFee, now.max), maxPriorityFeePerGas: up(rec.tip, now.tx.maxPriorityFeePerGas ?? 0n) };
      const tx = mode === "cancel" ? { to: wallet.address, value: 0n, data: "0x", gasLimit: 21_000n } : { to: rec.to, value: BigInt(rec.value), data: rec.data, gasLimit: BigInt(rec.gasLimit) };
      const t = await raw({ ...tx, ...fee, nonce: rec.nonce, chainId: E.chainId });
      onPending?.({ ...rec, hash: t.hash, replaces: rec.hash, mode, maxFee: String(t.maxFeePerGas ?? t.gasPrice ?? 0), tip: String(t.maxPriorityFeePerGas ?? 0), at: Date.now() });
      return t.hash;
    },
    /** Where a transaction stands: "pending", "ok", "failed", or "gone" (replaced by another with the same nonce). */
    async txState(hash, nonce) {
      const r = await provider.getTransactionReceipt(hash).catch(() => null);
      if (r) return r.status === 1 ? "ok" : "failed";
      if (nonce != null && Number(await provider.send("eth_getTransactionCount", [wallet.address, "latest"]).catch(() => "0x0")) > nonce) return "gone";
      return "pending";
    },
    /**
     * Bridges (LI.FI): checks the transaction before sending. The coin must go to the same contract the quote names,
     * an ETH bridge sends exactly the amount you chose, a USDC bridge sends no ETH and only approves that contract for
     * that amount (never "unlimited"). Returns the transaction hash once it's on the network.
     */
    /** Before you confirm: does this address hold the most the fee could cost (approval included), on top of the amount?
     *  `margin` leaves room for fees moving between this check and sending. null: couldn't tell. */
    async bridgeCheck({ tx, approval, fromToken, fromAmount }, margin = 115n) {
      const gas = BigInt(tx?.gasLimit || 0), value = BigInt(tx?.value || 0); if (!gas) return null;
      const need1 = fromToken !== "0x0000000000000000000000000000000000000000" && approval;
      const [fd, bal, l1, okd] = await Promise.all([provider.getFeeData(), provider.getBalance(wallet.address), l1Fee(Math.ceil(String(tx.data || "").length / 2) + 140),
        need1 ? new ethers.Contract(fromToken, abiOf(ethers, ["function allowance(address,address) view returns (uint256)"]), provider).allowance(wallet.address, approval) : 0n]);
      const max = fd.maxFeePerGas ?? fd.gasPrice ?? 0n; if (!max) return null;
      const ap = need1 && okd < BigInt(fromAmount) ? (Number(E.chainId) === 42161 ? 150_000n : 70_000n) : 0n; // Arbitrum counts Ethereum's posting cost as gas
      const need = ((gas + ap) * max * margin) / 100n + l1;
      return { short: bal < value + need, need: Number(need) / 1e18, have: Number(bal) / 1e18 };
    },
    async bridgeSend({ tx, approval, fromToken, fromAmount }) {
      const ZERO = "0x0000000000000000000000000000000000000000", want = BigInt(fromAmount), to = ethers.getAddress(tx.to), value = BigInt(tx.value || 0);
      let approved = false;
      const f = (x) => Number(x).toLocaleString("en-US", { maximumSignificantDigits: 3 });
      const shortErr = (c) => feeShort(`Not enough ${E.unit} on ${E.name} for the network fee: it can take up to ${f(c.need)} ${E.unit} on top of what you swap, and you have ${f(c.have)} ${E.unit}. ${value ? "Lower the amount, or tap Max: it keeps the fee aside." : `Add a little ${E.unit} to this Wallet first.`}`, c.need, c.have);
      // Checked before the approval too: never pay for an approval the swap can't follow.
      const c0 = await this.bridgeCheck({ tx, approval, fromToken, fromAmount }, 100n).catch(() => null); if (c0?.short) throw shortErr(c0);
      if (fromToken === ZERO) { if (value !== want) throw new Error("This bridge would send a different amount than you chose. Ecrin refused it."); }
      else {
        if (value !== 0n) throw new Error("This bridge asks for more coins on top of your token. Ecrin refused it.");
        if (!approval || ethers.getAddress(approval) !== to) throw new Error("This bridge asks to approve a different contract. Ecrin refused it.");
        const erc = new ethers.Contract(fromToken, abiOf(ethers, ["function allowance(address,address) view returns (uint256)", "function approve(address,uint256) returns (bool)"]), wallet);
        if ((await erc.allowance(wallet.address, to)) < want) {
          const a = await erc.approve(to, want); const r = await a.wait(); if (!r || r.status !== 1) throw new Error("The approval failed on-chain.");
          approved = true;
          // The network's servers don't all see a new approval at the same moment: wait until the one we ask does,
          // or the swap's check right after fails as if there were no approval.
          for (let i = 0; i < 15 && (await erc.allowance(wallet.address, to).catch(() => 0n)) < want; i++) await new Promise((res) => setTimeout(res, 1000));
        }
      }
      // The network only accepts it if you hold the amount plus the most the fee could cost (gas limit × max fee), so
      // check that here and say it plainly in the right coin, instead of the node's "insufficient funds".
      const gasLimit = tx.gasLimit ? BigInt(tx.gasLimit) : await provider.estimateGas({ from: wallet.address, to, data: tx.data, value }).catch(() => null);
      const fd = await provider.getFeeData(), maxFee = fd.maxFeePerGas ?? fd.gasPrice ?? 0n, bal = await provider.getBalance(wallet.address);
      if (gasLimit && maxFee && bal < value + gasLimit * maxFee) {
        throw shortErr({ need: Number(gasLimit * maxFee) / 1e18, have: Number(bal) / 1e18 });
      }
      let t;
      try { t = await wallet.sendTransaction({ to, data: tx.data, value, ...(gasLimit ? { gasLimit } : {}) }); }
      catch (e) {
        // The swap failed its check before it was sent (a stale quote, or an approval not seen yet): say so plainly,
        // and say when an approval already went through, so "nothing was sent" is never half true.
        if (/CALL_EXCEPTION|missing revert data|execution reverted|UNPREDICTABLE_GAS_LIMIT|cannot estimate gas/i.test(String(e?.code || "") + " " + String(e?.shortMessage || e?.message || e))) {
          const why = new Error(approved ? "Your approval went through, but the swap couldn't be prepared, so nothing was swapped. Try again: the approval is already done." : "The swap couldn't be prepared, so nothing was swapped. Get a new quote and try again.");
          why.cause = e; throw why;
        }
        throw e;
      }
      emitSent(t.hash); return t.hash;
    },
    /** Slow, normal or fast: the network fee you offer (normal = the network's own suggestion). */
    /** Is there a contract at this address? (A wallet with delegated code, EIP-7702, is still a person's wallet.) */
    async isContract(a) { const c = String(await provider.getCode(ethers.getAddress(a))).toLowerCase(); return c !== "0x" && !c.startsWith("0xef0100"); },
    async send(asset, to, amount, opts = {}) {
      const ov = await feeFor(opts.speed);
      if (asset === "native") return done(await wallet.sendTransaction({ to: ethers.getAddress(to), value: BigInt(amount) * GWEI, ...ov }));
      // Any other token sends itself, never USDC in its place.
      if (tokOf(asset)) return done(await new ethers.Contract(tokOf(asset), abiOf(ethers, ["function transfer(address,uint256) returns (bool)"]), wallet).transfer(ethers.getAddress(to), BigInt(amount), ov));
      if (asset !== "usdc" || !usdc) throw new Error("This coin can't be sent from here. Nothing was sent.");
      return done(await usdc.transfer(ethers.getAddress(to), BigInt(amount), ov));
    },
    /** ERC-20 tokens you added by address (Ethereum has no standard way to list every token an address holds). */
    async listTokens(list = []) {
      return (await Promise.all(list.map(async (t) => {
        try {
          const c = new ethers.Contract(t.mint, abiOf(ethers, ["function balanceOf(address) view returns (uint256)"]), provider);
          return { ...t, raw: String(await c.balanceOf(wallet.address)) };
        } catch (_) { return { ...t, raw: "0", err: true }; }
      })));
    },
    /** The tokens in Ecrin's coin list this address holds here (read-only, see tokenscan.js). */
    findTokens: (coins, skip) => scanTokens({ who: wallet.address, k: N.key, coins, skip: new Set([...skip, String(E.usdc || "").toLowerCase()]), call: (data) => provider.send("eth_call", [{ data }, "latest"]) }),
    async tokenInfo(addr) {
      const c = new ethers.Contract(ethers.getAddress(addr), abiOf(ethers, ["function symbol() view returns (string)", "function name() view returns (string)", "function decimals() view returns (uint8)"]), provider);
      const [symbol, name, dec] = await Promise.all([c.symbol(), c.name().catch(() => ""), c.decimals()]);
      return { mint: ethers.getAddress(addr), symbol: String(symbol).slice(0, 12), name: String(name || symbol).slice(0, 40), dec: Number(dec) };
    },
    /** How much `spender` may still take of `token` (an ERC-20 allowance). */
    allowance: async (token, spender) => BigInt(await new ethers.Contract(token, abiOf(ethers, ["function allowance(address,address) view returns (uint256)"]), provider).allowance(wallet.address, spender)),
    revoke: async (t) => done(await new ethers.Contract(t.token, abiOf(ethers, ["function approve(address,uint256) returns (bool)"]), wallet).approve(t.spender, 0n)),
    sendToken: async (t, to, raw) => done(await new ethers.Contract(t.mint, abiOf(ethers, ["function transfer(address,uint256) returns (bool)"]), wallet).transfer(ethers.getAddress(to), BigInt(raw))),
    /** Staking from the Safe through Lido: the staked ETH (as wstETH) and each unstake request in Lido's exit queue. */
    staking: N.staking && client?.staking ? {
      kind: "lido", apy: "3%", unstakeTime: "about 1 to 5 days",
      async fetch() {
        const k = await client.staking.fetch(wallet.address);
        if (!k) return { open: false, staked: 0, rewards: 0, items: [], room: true };
        const earned = k.principal != null ? Math.max(0, k.value - k.principal) : 0;
        const items = [...(BigInt(k.wst) > 0n ? [{ id: "wst", wst: k.wst, amount: k.value, rewards: earned, status: "active", who: "Lido" }] : []),
          ...k.requests.map((r) => ({ id: r.id, amount: r.amount, status: r.status, eta: 0, who: "Lido" }))];
        return { open: true, staked: items.reduce((t, x) => t + x.amount, 0), rewards: k.principal != null ? earned : null, items, room: k.requests.length < 4, feePct: k.feeBps / 100 };
      },
      async stake(amount, from = "safe") { if (from === "wallet") await client.ops.deposit(amount); return client.staking.ops.stake(amount); },
      unstake: (item) => client.staking.ops.unstake(item.wst),
      async reclaim(item, to = "safe") { const h = await client.staking.ops.claim(wallet.address, item.id); return to === "wallet" ? client.ops.requestWithdrawal(wallet.address, item.amount) : h; },
    } : null,
    // A new Safe starts with "Trusted sends also wait" on, where the contract has it (Safe v2): stricter, so it applies at once.
    async createVault(kind) { const r = await client.ops.create({ kind }); if (client.roles) await client.ops.proposeChange({ kind: "SetTrustedWaits", value: 1 }).catch((e) => console.warn("trusted waits", e)); return r; },
    protect: (asset, amount) => (asset === "native" ? client.ops.deposit(amount) : tokOf(asset) ? tokSide(asset).ops.deposit(amount) : vt.ops.deposit(amount)),
    request: (asset, dest, amount) => (asset === "native" ? client.ops.requestWithdrawal(dest, amount) : tokOf(asset) ? tokSide(asset).ops.requestWithdrawal(dest, amount) : vt.ops.requestWithdrawal(dest, amount)),
    cancel: (asset, id) => (asset === "native" ? client.ops.cancelWithdrawal(id) : tokOf(asset) ? tokSide(asset).ops.cancelWithdrawal(id) : vt.ops.cancelWithdrawal(id)),
    execute: (asset, id) => (asset === "native" ? client.ops.executeWithdrawal(wallet.address, id) : tokOf(asset) ? tokSide(asset).ops.executeWithdrawal(wallet.address, id) : vt.ops.executeWithdrawal(wallet.address, id)),
    /** How much of a token ("tok:0x…") the Wallet holds, exactly. */
    tokWallet: (asset) => tokSide(asset).walletRaw(wallet.address),
    /** Finding tokens already in this Safe (a new device, a re-import): reads the contract's TokenDeposited events for
     *  this wallet, a slice at a time from `from` (the deployment block at first). Returns what it found and where to go on. */
    async scanSafeToks(from) {
      if (!client || !N.tokens) return { found: [], next: null, done: true };
      const latest = await client.latestBlock(), since = Number((gen.get(client) || E).fromBlock || 0), start = Math.max(Number(from ?? since), since);
      let step = 50_000, found = [], at = start;
      for (let calls = 0; calls < 12 && at <= latest; calls++) {
        const to = Math.min(latest, at + step - 1);
        try { found.push(...(await client.depositedTokens(wallet.address, at, to))); at = to + 1; }
        catch (_) { if (step <= 1000) break; step = Math.floor(step / 5); calls--; }
      }
      return { found: [...new Set(found)], next: at, done: at > latest };
    },
    chainTime: () => client.chainTime(),
    propose: (c) => client.ops.proposeChange(c),
    cancelChange: (id) => client.ops.cancelChange(id),
    applyChange: (id) => client.ops.applyChange(wallet.address, id),
  };
}
