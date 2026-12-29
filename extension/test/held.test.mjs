import { heldMap } from "../src/held.js";
let bad = 0; const eq = (a, b, n) => { if (a === b) return; bad++; console.log("✘", n, "got", a, "expected", b); };
// No ETH on Arbitrum, some ARB: ETH on Arbitrum is zero.
let m = heldMap([{ k: "arbm", a: "tok:0x912c", tok: true, unit: "ARB", chq: 1.2517 }, { k: "arbm", a: "usdc", chq: 5 }]);
eq(m.get("arbm:native") || 0, 0, "ARB is not ETH"); eq(m.get("arbm:usdc"), 5, "USDC");
// a token not flagged as one is still never the network's coin
eq(heldMap([{ k: "basem", a: "tok:0x1", chq: 9 }]).size, 0, "unflagged token");
// both held: each its own amount, and other networks don't mix
m = heldMap([{ k: "arbm", a: "tok:0x912c", tok: true, chq: 7 }, { k: "arbm", a: "native", chq: 0.02 }, { k: "ethm", a: "native", chq: 0.5 }]);
eq(m.get("arbm:native"), 0.02, "ETH on Arbitrum"); eq(m.get("ethm:native"), 0.5, "ETH on Ethereum");
// only in the Safe: nothing to spend from the wallet
eq(heldMap([{ k: "ethm", a: "native", chq: 0, sav: 3 }]).get("ethm:native"), 0, "Safe coins aren't in the wallet"); eq(heldMap(null).size, 0, "nothing yet");
if (bad) process.exit(1); console.log("held: 7 checks passed");
