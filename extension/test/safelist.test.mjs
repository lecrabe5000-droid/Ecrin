// The Safe's list never leaves anything out: every coin and every withdrawal, whatever the mix.
import assert from "node:assert";
import { safeListRows } from "../src/safelist.js";
const unitOf = (w) => w.u, numOf = (w) => w.n, run = (c, p) => safeListRows(c, p, unitOf, numOf);
const U = ["SUI", "ETH", "USDC", "ARB", "BNB", "SOL"];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 5000; i++) {
  const coins = U.filter(() => rnd() < 0.6).map((unit) => ({ unit, sav: rnd() < 0.1 ? rnd() * 1e-6 : rnd() * 5000 }));
  const pend = [];
  for (const u of U) for (let k = Math.floor(rnd() * 4); k > 0; k--) {
    const c = coins.find((x) => x.unit === u);
    pend.push({ id: pend.length, u, n: c ? (rnd() < 0.4 ? c.sav : c.sav * rnd()) : rnd() * 10 });
  }
  const rows = run(coins, pend), ws = rows.filter((r) => r.w).map((r) => r.w.id).sort((a, b) => a - b);
  assert.deepEqual(ws, pend.map((w) => w.id), "each withdrawal shows exactly once");
  for (const c of coins) {
    const own = rows.filter((r) => r.c === c).length, mine = pend.filter((w) => w.u === c.unit), leaving = mine.reduce((n, w) => n + w.n, 0);
    assert.ok(own === 1 || (own === 0 && mine.length && leaving >= c.sav * 0.9999), "a coin shows unless all of it is leaving");
    if (own) assert.ok(rows.filter((r) => r.w?.u === c.unit).every((r) => r.part), "its withdrawals read as a part of it");
  }
}
const sui = { unit: "SUI", sav: 80 };
assert.deepEqual(run([sui], []), [{ c: sui }]);
assert.equal(run([sui], [{ u: "SUI", n: 79.9 }]).length, 2);
assert.equal(run([sui], [{ u: "SUI", n: 80 }]).length, 1);
assert.equal(run([], [{ u: "ARB", n: 1 }]).length, 1);
console.log("safe list: ok");
