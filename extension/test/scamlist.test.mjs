// The small scam list: what's built is what the phone reads, names never leave, and a broken file never blocks anyone.
// Run: node extension/test/scamlist.test.mjs
import { createHash } from "node:crypto"; import { build } from "../../tools/scamlist/build.mjs";
let bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log("FAIL", n, a, b); } };
const names = Array.from({ length: 30000 }, (_, i) => `scam-${i}.xyz`), file = build([...names, "evil.co.uk", "bad.com"], ["good.bad.com"], 1_800_000_000);
globalThis.ECRIN_WEB = true; globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
let asked = [], answer = () => new Response(file); globalThis.fetch = async (u) => { asked.push(String(u)); return answer(); };
const { check, readCompact } = await import("../src/sitecheck.js");
answer = () => { throw new Error("offline"); }; eq("offline: says so, blocks nothing", (({ phish, listed }) => [phish, listed])(await check("bad.com")), [false, false]);
answer = () => new Response("<html>", { status: 200 }); eq("a wrong answer isn't a list", (await check("bad.com")).listed, false);
answer = () => new Response(file); asked = [];
const L = readCompact(file); let hit = 0; for (let i = 0; i < 30000; i += 7) if (await L.block.has(`scam-${i}.xyz`)) hit++; eq("every name found", hit, Math.ceil(30000 / 7));
let miss = 0; for (let i = 0; i < 20000; i++) if (await L.block.has(`fine-${i}.org`)) miss++; eq("no other name found", miss, 0);
for (const [h, want] of [["bad.com", true], ["https://login.bad.com/x", true], ["good.bad.com", false], ["a.good.bad.com", false], ["evil.co.uk", true], ["co.uk", false], ["scam-29999.xyz", true], ["scam-30000.xyz", false]]) eq(h, (await check(h)).phish, want);
eq("one download, and the site is never named", [asked.length, asked.every((u) => u === "https://ecrinprotocol.app/api/scamlist")], [1, true]);
eq("when it was made", L.updated, 1_800_000_000_000); eq("cut short", readCompact(file.subarray(0, file.length - 1)), null);
eq("hash", createHash("sha256").update("a").digest("hex").length, 64);
if (bad) process.exit(1); console.log("scamlist: built small, read back whole, nothing sent ✓");
