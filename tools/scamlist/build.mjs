// Builds the small scam list phones and the website version use (about 1.4 MB instead of 13): MetaMask's and ScamSniffer's
// public lists, each name kept as the first 5 bytes of its SHA-256. The wallet downloads the whole list and compares on the
// device, so nobody, Ecrin included, ever learns which site or link was checked.
//   node tools/scamlist/build.mjs out.bin   (run daily by .github/workflows/scam-list.yml, served at /api/scamlist)
import { createHash } from "node:crypto"; import { writeFileSync } from "node:fs"; import { pathToFileURL } from "node:url";
import { KNOWN, clean } from "../../extension/src/sitecheck.js";
const SRC = ["https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json", "https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json"];

/** One set of names: 65,536 one-byte counts (how many share the first two bytes), then the next three bytes of each, sorted. */
export function pack(names) {
  const h = [...new Set([...names].map((n) => createHash("sha256").update(n).digest("hex").slice(0, 10)))].sort(), counts = new Uint8Array(65536), rest = new Uint8Array(h.length * 3);
  h.forEach((x, i) => { const b = parseInt(x.slice(0, 4), 16); if (counts[b] === 255) throw new Error("too many names start alike"); counts[b]++; for (let j = 0; j < 3; j++) rest[i * 3 + j] = parseInt(x.slice(4 + j * 2, 6 + j * 2), 16); });
  return { n: h.length, bytes: Buffer.concat([counts, rest]) };
}
/** "ECS1", when it was made, how many blocked and allowed names, then the two sets. */
export function build(block, allow, at = Math.floor(Date.now() / 1000)) {
  const B = pack(block), A = pack(allow), head = Buffer.alloc(16); head.write("ECS1", 0); head.writeUInt32LE(at, 4); head.writeUInt32LE(B.n, 8); head.writeUInt32LE(A.n, 12);
  return Buffer.concat([head, B.bytes, A.bytes]);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
  const [mm, ss] = await Promise.all(SRC.map(get)), names = (l) => new Set((l || []).map(clean).filter((d) => d.includes(".")));
  const block = new Set([...names(mm.blacklist), ...names(ss)]), allow = names(mm.whitelist);
  // a list that lost most of its names, or that blocks a site everyone uses, is not published: yesterday's stays
  if (names(mm.blacklist).size < 50_000 || names(ss).size < 100_000) throw new Error(`a list looks incomplete: ${names(mm.blacklist).size}, ${names(ss).size}`);
  const wrong = KNOWN.filter((k) => block.has(k) && !allow.has(k)); if (wrong.length) throw new Error("well-known sites are listed: " + wrong.join(", "));
  const out = build(block, allow); if (out.length > 4_000_000) throw new Error("too big: " + out.length);
  writeFileSync(process.argv[2] || "scamlist.bin", out); console.log(`${block.size} scam sites, ${allow.size} allowed, ${out.length} bytes`);
}
