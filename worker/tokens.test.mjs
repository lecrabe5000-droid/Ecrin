import assert from "node:assert/strict";
import { pickTokens } from "./tokens.js";
const pairs = [
  { chainId: "base", baseToken: { address: "0xAAA", name: "Pepe", symbol: "PEPE" }, priceUsd: "0.00001", liquidity: { usd: 5000 } },
  { chainId: "base", baseToken: { address: "0xaaa", name: "Pepe", symbol: "PEPE" }, priceUsd: "0.00002", liquidity: { usd: 90000 }, info: { imageUrl: "https://x/i.png" } },
  { chainId: "base", baseToken: { address: "0xBBB", name: "Pepe", symbol: "PEPE" }, priceUsd: "0.3", liquidity: { usd: 120 } },
  { chainId: "ethereum", baseToken: { address: "0xCCC", name: "Pepe", symbol: "PEPE" }, priceUsd: "1", liquidity: { usd: 1e9 } },
  { chainId: "base", baseToken: { address: "0xDDD", name: "x", symbol: "X" }, info: { imageUrl: "javascript:alert(1)" } },
];
const r = pickTokens(pairs, "base");
assert.equal(r.length, 3); assert.equal(r[0].address, "0xaaa"); assert.equal(r[0].price, 0.00002); assert.equal(r[0].icon, "https://x/i.png");
assert.equal(r[1].address, "0xBBB"); assert.equal(r[2].icon, null); assert.equal(r[2].price, null);
assert.deepEqual(pickTokens(null, "base"), []);
const a = pickTokens([...pairs, { chainId: "tron", baseToken: { address: "T1", symbol: "PEPE" } }], "all");
assert.equal(a.length, 4); assert.deepEqual(a.map((x) => x.net).sort(), ["basem", "basem", "basem", "ethm"]); // every Ecrin token network, none other
const v = pickTokens([{ chainId: "ethereum", baseToken: { address: "0xFAKE", symbol: "BONK" }, liquidity: { usd: 2e8 }, volume: { h24: 0 } },
  { chainId: "solana", baseToken: { address: "Real", symbol: "Bonk" }, liquidity: { usd: 2e5 }, volume: { h24: 1e5 } }, { chainId: "solana", baseToken: { address: "Real", symbol: "Bonk" }, liquidity: { usd: 1e5 }, volume: { h24: 5e4 } }], "all");
assert.equal(v[0].address, "Real"); assert.equal(v[0].vol, 150000); assert.equal(v[0].liq, 2e5); // traded beats fake liquidity; volume adds up
const m = pickTokens([{ chainId: "base", baseToken: { address: "0xSmall", symbol: "A" }, liquidity: { usd: 9e6 }, volume: { h24: 5e3 }, marketCap: 1e6 },
  { chainId: "base", baseToken: { address: "0xBig", symbol: "A" }, liquidity: { usd: 1e5 }, volume: { h24: 5e3 }, fdv: 4e8 },
  { chainId: "base", baseToken: { address: "0xHot", symbol: "A" }, liquidity: { usd: 1e4 }, volume: { h24: 9e5 }, marketCap: 2e5 }], "base");
assert.deepEqual(m.map((x) => x.address), ["0xHot", "0xBig", "0xSmall"]); assert.equal(m[1].mcap, 4e8); // volume, then market cap
console.log("tokens ok");
// logos come from the token's own address: CoinGecko first, LI.FI next, nothing when neither knows it
{ const { logoFor } = await import("./tokens.js");
  const fake = (map) => async (u) => { const k = Object.keys(map).find((x) => u.includes(x)); return k ? { ok: true, json: async () => map[k] } : { ok: false }; };
  assert.equal(await logoFor("ethereum", "0xabc", {}, fake({ "coingecko.com/api/v3/coins/ethereum/contract/0xabc": { image: { small: "https://cg/l.png" } } })), "https://cg/l.png");
  assert.equal(await logoFor("bsc", "0xdef", {}, fake({ "li.quest/v1/token?chain=56&token=0xdef": { logoURI: "https://lifi/l.png" } })), "https://lifi/l.png");
  assert.equal(await logoFor("base", "0x1", {}, fake({ "coingecko": { image: { small: "https://cg/images/missing_small.png" } } })), null);
  assert.equal(await logoFor("solana", "x", {}, fake({ "li.quest": { logoURI: "javascript:1" } })), null);
  console.log("token logos ok"); }
