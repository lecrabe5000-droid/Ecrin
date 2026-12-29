// What the wallet holds of each network's own coin and USDC, from the wallet's list of balances ("net:coin" → amount).
// Matched by exact name. A network whose own coin is at zero has no line in that list, and its next line can be a token:
// 1.25 ARB on Arbitrum must never be read as 1.25 ETH. Tokens are counted on their own, by their contract.
export function heldMap(items) {
  const m = new Map();
  for (const i of items || []) { if (i.tok || (i.a !== "native" && i.a !== "usdc")) continue; const id = `${i.k}:${i.a}`; if (!m.has(id)) m.set(id, i.chq || 0); }
  return m;
}
