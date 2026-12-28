// What someone typed in Search, understood: small spelling mistakes, nicknames, French words, whole sentences ("send
// SOL to Mom", "prix du bitcoin"), and things that must never leave the device (a recovery phrase, a private key).
// Pure functions: no wallet, no network, so they are tested on their own (test/smart.test.mjs).

/** Lower case, without accents: "Protéger" and "proteger" are the same word. */
export const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`]/g, "'").trim();

/** How many slips apart two words are (a missing, extra or wrong letter, or two swapped): more than `max` is "too far". */
export function slips(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let pp = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
      c.push(v); if (v < low) low = v;
    }
    if (low > max) return max + 1;
    pp = p; p = c;
  }
  return p[b.length];
}
const room = (n) => (n < 4 ? 0 : n < 7 ? 1 : 2); // a short word has no room for a slip: "sui" is never a misspelt "sol"
/** The same word with a slip or two. The first letter counts: people rarely get it wrong, and "wave" isn't "Aave". */
export const near = (typed, word) => { const m = room(Math.min(typed.length, word.length)); if (!m || typed[0] !== word[0]) return 0; const d = slips(typed, word, m); return d <= m ? 3 - d : 0; };

// The coins people look for most: [price id, symbol, name, other ways to say it]. Only used to understand a word.
const KNOWN = [
  ["bitcoin", "BTC", "Bitcoin", "xbt bitcoins"], ["ethereum", "ETH", "Ethereum", "ether"], ["solana", "SOL", "Solana"], ["ripple", "XRP", "XRP", "ripple"], ["hyperliquid", "HYPE", "Hyperliquid"],
  ["binancecoin", "BNB", "BNB", "binance"], ["tron", "TRX", "TRON"], ["sui", "SUI", "Sui"], ["avalanche-2", "AVAX", "Avalanche"], ["polygon-ecosystem-token", "POL", "Polygon", "matic"],
  ["usd-coin", "USDC", "USD Coin", "usd dollar dollars stablecoin stablecoins"], ["tether", "USDT", "Tether"], ["dogecoin", "DOGE", "Dogecoin"], ["cardano", "ADA", "Cardano"], ["chainlink", "LINK", "Chainlink"],
  ["stellar", "XLM", "Stellar"], ["litecoin", "LTC", "Litecoin"], ["bitcoin-cash", "BCH", "Bitcoin Cash"], ["shiba-inu", "SHIB", "Shiba Inu", "shiba"], ["the-open-network", "TON", "Toncoin"], ["polkadot", "DOT", "Polkadot"],
  ["monero", "XMR", "Monero"], ["zcash", "ZEC", "Zcash"], ["uniswap", "UNI", "Uniswap"], ["pepe", "PEPE", "Pepe"], ["aave", "AAVE", "Aave"], ["near", "NEAR", "NEAR Protocol"], ["internet-computer", "ICP", "Internet Computer"],
  ["aptos", "APT", "Aptos"], ["ondo-finance", "ONDO", "Ondo"], ["ethena", "ENA", "Ethena"], ["arbitrum", "ARB", "Arbitrum"], ["optimism", "OP", "Optimism"], ["cosmos", "ATOM", "Cosmos Hub", "cosmos"], ["algorand", "ALGO", "Algorand"],
  ["render-token", "RENDER", "Render"], ["filecoin", "FIL", "Filecoin"], ["bonk", "BONK", "Bonk"], ["dogwifcoin", "WIF", "dogwifhat"], ["official-trump", "TRUMP", "Official Trump"], ["jupiter-exchange-solana", "JUP", "Jupiter"],
  ["bittensor", "TAO", "Bittensor"], ["worldcoin-wld", "WLD", "Worldcoin"], ["celestia", "TIA", "Celestia"], ["injective-protocol", "INJ", "Injective"], ["lido-dao", "LDO", "Lido DAO"], ["pendle", "PENDLE", "Pendle"],
  ["raydium", "RAY", "Raydium"], ["jito-governance-token", "JTO", "Jito"], ["pyth-network", "PYTH", "Pyth Network"], ["pump-fun", "PUMP", "Pump.fun", "pumpfun"], ["fartcoin", "FARTCOIN", "Fartcoin"], ["pudgy-penguins", "PENGU", "Pudgy Penguins"],
  ["virtual-protocol", "VIRTUAL", "Virtuals Protocol", "virtuals"], ["sei-network", "SEI", "Sei"], ["kaspa", "KAS", "Kaspa"], ["hedera-hashgraph", "HBAR", "Hedera"], ["vechain", "VET", "VeChain"], ["the-graph", "GRT", "The Graph"],
  ["maker", "MKR", "Maker"], ["dai", "DAI", "Dai"], ["curve-dao-token", "CRV", "Curve DAO"], ["pancakeswap-token", "CAKE", "PancakeSwap"], ["the-sandbox", "SAND", "The Sandbox"], ["decentraland", "MANA", "Decentraland"],
  ["ethereum-classic", "ETC", "Ethereum Classic"], ["crypto-com-chain", "CRO", "Cronos"], ["tezos", "XTZ", "Tezos"], ["floki", "FLOKI", "FLOKI"], ["immutable-x", "IMX", "Immutable"], ["starknet", "STRK", "Starknet"],
  ["pax-gold", "PAXG", "PAX Gold", "gold"], ["paypal-usd", "PYUSD", "PayPal USD", "paypal"], ["euro-coin", "EURC", "EURC", "euro euros"], ["wrapped-bitcoin", "WBTC", "Wrapped Bitcoin"], ["staked-ether", "STETH", "Lido Staked Ether"],
].map(([id, s, n, more]) => ({ id, s, n, more: more ? more.split(" ") : [], w: [...new Set([fold(n), ...fold(n).split(" ")])] }));
const SYMS = new Map(KNOWN.map((c) => [c.s.toLowerCase(), c]));

/** The coin a word means. `sure`: its symbol, name or nickname. Otherwise the closest spelling, for when nothing real answers. */
export function knownCoin(typed) {
  const q = fold(typed); if (q.length < 2) return null;
  const x = SYMS.get(q) || KNOWN.find((c) => c.w[0] === q || c.more.includes(q)); if (x) return { id: x.id, s: x.s, n: x.n, sure: true };
  let best = null, bs = 0;
  for (const c of KNOWN) { const s = Math.max(near(q, c.w[0]), ...c.more.map((m) => near(q, m))); if (s > bs) { bs = s; best = c; } } // first in the list wins a tie: the bigger coin
  return best ? { id: best.id, s: best.s, n: best.n, sure: false } : null;
}

// Words that say what to do with a coin, in English and French.
const VERBS = { send: "send pay transfer give envoyer envoie envoyez payer paye transferer", receive: "receive deposit request recevoir recois deposer demander", swap: "swap exchange trade convert bridge echanger echange convertir", sell: "sell vendre vends",
  buy: "buy purchase get acheter achete achetez", protect: "protect save lock proteger protege securiser", withdraw: "withdraw unprotect retirer retire retrait", price: "price value worth chart graph prix valeur cours graphique" };
const VERB = new Map(Object.entries(VERBS).flatMap(([k, l]) => l.split(" ").map((w) => [w, k])));
const FILL = new Set("a an the my some of for in on is are how much many what whats what's where show me find i want to need have do does please today now coin coins token tokens crypto cryptos le la les l du de des d un une mon ma mes au aux en est combien c'est quel quelle ou montre moi je veux voudrais ai j'ai maintenant aujourd'hui vaut stp svp".split(" "));
/** A sentence, taken apart: { verb, coin words, amount, who, into (swap to that coin) }. "send 5 sol to mom" → send, "sol", "5", "mom". Null when it's just a word. */
export function sentence(raw) {
  const t = fold(raw).replace(/[?!]+/g, " ").replace(/\b(l|d|qu)'/g, "$1 ").replace(/\s+/g, " ").trim(), all = t.split(" ").filter(Boolean); if (all.length < 2) return null;
  let verb = null, who = "", into = false, words = all;
  const vi = all.findIndex((w) => VERB.has(w)); if (vi >= 0) { verb = VERB.get(all[vi]); words = all.filter((_, i) => i !== vi); }
  if (verb === "send") { const i = words.findIndex((w, j) => j >= 0 && (w === "to" || w === "a") && j < words.length - 1); if (i >= 0) { who = words.slice(i + 1).join(" "); words = words.slice(0, i); } }
  if (verb === "swap" || verb === "buy") { const i = words.findIndex((w) => ["to", "for", "into", "en", "contre", "with", "avec"].includes(w)); if (words[i + 1] && (i > 0 || (i === 0 && verb === "swap"))) { into = verb === "swap"; words = into ? words.slice(i + 1) : words.slice(0, i); } }
  let amount = ""; words = words.filter((w) => { if (!amount && /^\d+([.,]\d+)?$/.test(w)) { amount = w.replace(",", "."); return false; } return true; });
  const left = words.filter((w) => !FILL.has(w));
  if (!verb && left.length === all.length) return null;
  return { verb, coin: left.join(" "), amount, who, into };
}

/** Something that must not leave this device, or be shown again: a recovery phrase, a private key. */
export function secretLike(raw) {
  const t = String(raw || "").trim(), w = t.split(/\s+/);
  if (w.length >= 8 && w.every((x) => /^[a-z]{3,8}$/i.test(x))) return "phrase";
  if (/^(0x)?[0-9a-f]{64}$/i.test(t) || /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(t) || /^suiprivkey1[0-9a-z]+$/i.test(t) || /^\[\s*\d{1,3}(\s*,\s*\d{1,3}){20,}/.test(t) || /^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(t)) return "key";
  return null;
}
/** What kind of address this is (its shape only), or null. */
export function addressKind(raw) {
  const t = String(raw || "").trim();
  return /^0x[0-9a-fA-F]{40}$/.test(t) ? "evm" : /^0x[0-9a-fA-F]{1,64}::\w+::\w+$/.test(t) ? "suitok" : /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(t) ? "tron" : /^(bc1|tb1)[02-9ac-hj-np-z]{8,87}$/i.test(t) ? "btc" : /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(t) ? "xrp" : /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(t) ? "sol" : null;
}

/** Does a page or setting answer the words typed? 3 starts with them, 2 has them, 1 is about them, 0.6 or 0.5 with a slip, -1 no. */
export function pageHit(typed, titles, keys = "") {
  const q = fold(typed), ts = titles.map(fold), h = ` ${ts.join(" ")} ${fold(keys)} `, words = q.split(/\s+/).filter((w) => w && !FILL.has(w)); if (!words.length) return ts.some((t) => t.startsWith(q)) ? 3 : -1;
  if (words.every((w) => (w.length < 3 ? h.includes(` ${w}`) : h.includes(w)))) return ts.some((t) => t.startsWith(q)) ? 3 : ts.some((t) => t.includes(q)) || (words.length < q.split(/\s+/).length && h.includes(` ${q} `)) ? 2 : 1;
  const slip = (l) => words.every((w) => l.some((x) => x.startsWith(w) || near(w, x))), cut = (x) => x.split(/[\s-]+/).filter(Boolean);
  return ts.some((t) => slip(cut(t))) ? 0.6 : slip(cut(h)) ? 0.5 : -1;
}

/** Tokens that borrow a well-known coin's name or symbol without being it: shown last, never first. */
export function copycat(c, ranked = []) {
  if (c.rank && c.rank <= 500) return false;
  const s = fold(c.s).replace(/^\$/, ""), n = fold(c.n), other = (id) => id !== c.id;
  const k = SYMS.get(s); if (k && other(k.id)) return true;
  if (KNOWN.some((x) => other(x.id) && (x.w[0] === n || x.w[0] === s))) return true;
  return ranked.some((r) => other(r.id) && (fold(r.s) === s || fold(r.n) === n));
}
