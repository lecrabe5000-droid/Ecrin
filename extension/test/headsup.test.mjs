// The heads-up line under a waiting withdrawal. Run: node extension/test/headsup.test.mjs
import { headsUp, twinOf } from "../src/headsup.js"; import { scamSay } from "../src/scamcheck.js"; import { readFileSync } from "node:fs";
let bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log("FAIL", n, a, b); } };
const A = "0xAb58012345678901234567890123456789aB9999", B = "0xab58ffffffffffffffffffffffffffffffff9999", U = "ETH";
eq("twin", [twinOf(B, [A]), twinOf(A, [A.toLowerCase()]), twinOf(A, []), twinOf("0xAb58", [A])], [A, null, null, null]);
eq("solana letters keep their case", twinOf("AbCd" + "1".repeat(36) + "WxYz", ["abcd" + "2".repeat(36) + "WxYz"]), null);
eq("imitation first", headsUp({ twin: A, most: true, unit: U }), { look: true, odd: true, text: "This address looks like one you use, but it's a different one. Cancel if you're not sure." });
eq("new and nearly all", headsUp({ most: true, unit: U }).text, "You've never sent to this address, and it's almost all the ETH in this Safe.");
eq("new", headsUp({ unit: U }), { look: true, text: "You've never sent to this address." });
eq("own is calm", [headsUp({ own: true, most: true, unit: U }).look, headsUp({ own: true, twin: A, unit: U }).look], [false, false]);
eq("known", [headsUp({ seen: true, unit: U }).text, headsUp({ name: "Léa", unit: U }).text, headsUp({ seen: true, most: true, unit: U }).look], ["You've sent to this address before.", "This address is in your contacts.", true]);
eq("nothing", headsUp(null), null);
// every finding the check can make has its sentence, in both languages
const src = readFileSync(new URL("../src/scamcheck.js", import.meta.url), "utf8"), ids = [...new Set([...src.matchAll(/\["(\w+)", [0-3],/g), ...src.matchAll(/add\("(\w+)"/g), ...src.matchAll(/more\.push\(\["(\w+)"/g)].map((m) => m[1]).concat("words", "letters", "like", "mine", "used", "newaddr", "real", "realmail"))];
for (const id of ids) for (const fr of [false, true]) { const t = scamSay(id, ["a.com", "b.com"], fr); if (!t || /undefined/.test(t)) { bad++; console.log("FAIL no sentence for", id, fr); } }
if (bad) process.exit(1); console.log(`headsup: every case, and ${ids.length} scam findings in two languages ✓`);
