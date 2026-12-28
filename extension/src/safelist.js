// What the Safe's list shows, in order. The rule: everything in the Safe is always on screen.
// A coin's own row steps aside only when all of it is leaving: its withdrawals then say how much, and Cancel or Release.
export function safeListRows(coins, pend, unitOf, numOf) {
  const rows = [], known = new Set(coins.map((c) => c.unit));
  for (const w of pend) if (!known.has(unitOf(w))) rows.push({ w, part: false });
  for (const c of coins) {
    const mine = pend.filter((w) => unitOf(w) === c.unit), all = mine.length > 0 && mine.reduce((n, w) => n + numOf(w), 0) >= c.sav * 0.9999;
    if (!all) rows.push({ c });
    for (const w of mine) rows.push({ w, part: !all });
  }
  return rows;
}
