import assert from "node:assert/strict";
import { knownCoin, sentence, secretLike, addressKind, pageHit, copycat, near, slips } from "../src/smart.js";
const id = (q) => knownCoin(q)?.id || null, sure = (q) => knownCoin(q)?.sure;
// spelling
for (const [q, w] of [["etherium", "ethereum"], ["etheruem", "ethereum"], ["bitcon", "bitcoin"], ["bitcion", "bitcoin"], ["solona", "solana"], ["dogcoin", "dogecoin"], ["litcoin", "litecoin"], ["cardono", "cardano"], ["polkadott", "polkadot"], ["avalanch", "avalanche-2"], ["poligon", "polygon-ecosystem-token"], ["chanlink", "chainlink"], ["hyperliqud", "hyperliquid"], ["monaro", "monero"]]) { assert.equal(id(q), w, q); assert.equal(sure(q), false, q); }
// nicknames and symbols
for (const [q, w] of [["matic", "polygon-ecosystem-token"], ["ripple", "ripple"], ["xbt", "bitcoin"], ["ether", "ethereum"], ["dollar", "usd-coin"], ["binance", "binancecoin"], ["BTC", "bitcoin"], ["usdt", "tether"], ["shiba", "shiba-inu"]]) { assert.equal(id(q), w, q); assert.equal(sure(q), true, q); }
// a short or different word is left alone
for (const q of ["sui2", "wave", "so", "mom", "shuffle", "solayer", "send", "safe", "base", "lock", "help", "zzqq", "theme", "maxime"]) assert.ok(!knownCoin(q) || knownCoin(q).sure, `${q} → ${id(q)}`);
assert.equal(slips("solona", "solana"), 1); assert.equal(slips("bitcion", "bitcoin"), 1); assert.equal(near("aave", "wave"), 0);
// sentences
const s = (t) => { const x = sentence(t); return x && [x.verb, x.coin, x.amount, x.who]; };
assert.deepEqual(s("send 5 sol to mom"), ["send", "sol", "5", "mom"]);
assert.deepEqual(s("envoyer 0,5 eth à Maman"), ["send", "eth", "0.5", "maman"]);
assert.deepEqual(s("price of solana"), ["price", "solana", "", ""]);
assert.deepEqual(s("prix du bitcoin"), ["price", "bitcoin", "", ""]);
assert.deepEqual(s("how much eth do i have?"), [null, "eth", "", ""]);
assert.deepEqual(s("swap eth to usdc"), ["swap", "usdc", "", ""]);
assert.equal(sentence("swap eth to usdc").into, true); assert.equal(sentence("swap eth").into, false); assert.equal(sentence("sell eth").verb, "sell"); assert.equal(sentence("vendre mes sol").coin, "sol"); assert.deepEqual(s("swap to sol"), ["swap", "sol", "", ""]);
assert.deepEqual(s("buy bitcoin"), ["buy", "bitcoin", "", ""]);
assert.deepEqual(s("acheter du bitcoin"), ["buy", "bitcoin", "", ""]);
assert.deepEqual(s("c'est combien le solana"), [null, "solana", "", ""]);
assert.equal(sentence("shiba inu"), null); assert.equal(sentence("bitcoin"), null);
// secrets never leave the device
assert.equal(secretLike("abandon ability able about above absent absorb abstract absurd abuse access accident"), "phrase");
assert.equal(secretLike(`0x${"ab".repeat(32)}`), "key"); assert.equal(secretLike("ab".repeat(32)), "key"); assert.equal(secretLike("5".repeat(88)), "key");
for (const q of ["what is the price of solana today please", "send 5 sol to mom", "0x912ce59144191c1204e64559fe8253a0e49e6548", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "shiba inu"]) assert.equal(secretLike(q), null, q);
// addresses
assert.equal(addressKind("0x912ce59144191c1204e64559fe8253a0e49e6548"), "evm"); assert.equal(addressKind("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), "sol"); assert.equal(addressKind("0x2::sui::SUI"), "suitok"); assert.equal(addressKind("bitcoin"), null);
// pages and settings
assert.equal(pageHit("send", ["Send", "Envoyer"]), 3); assert.equal(pageHit("envoyer", ["Send", "Envoyer"]), 3); assert.equal(pageHit("proteger", ["Protect", "Protéger"]), 3);
assert.equal(pageHit("recieve", ["Receive"], "receive deposit"), 0.6); assert.equal(pageHit("recieve", ["Activity"], "sent received"), 0.5); assert.equal(pageHit("my address", ["Receive"], "receive my address qr"), 2); assert.equal(pageHit("change my currency", ["Currency"], "currency change dollar"), 1); assert.equal(pageHit("bitcoin", ["Send"], "send pay"), -1); assert.equal(pageHit("sol", ["Auto-lock"], "auto lock"), -1);
// copycats go last
assert.equal(copycat({ id: "upsidedowncat", s: "USDC", n: "UpSideDownCat" }), true); assert.equal(copycat({ id: "usd-coin", s: "USDC", n: "USDC", rank: 7 }), false); assert.equal(copycat({ id: "based-pepe", s: "PEPE", n: "Based Pepe" }), true);
assert.equal(copycat({ id: "shuffle-2", s: "SHFL", n: "Shuffle" }), false); assert.equal(copycat({ id: "pepe", s: "PEPE", n: "Pepe", rank: 40 }), false);
assert.equal(copycat({ id: "harry", s: "BITCOIN", n: "HarryPotterObamaSonic10Inu", rank: 900 }), true); assert.equal(copycat({ id: "bitcoin-cash", s: "BCH", n: "Bitcoin Cash", rank: 20 }), false);
console.log("smart search: ok");
