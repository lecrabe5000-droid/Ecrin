// The dated list of Safe contract deployments on the Security page (app/changelog.js).
// Reads the deploy records (app/deployments-*.js), asks each chain when the deploy block or transaction happened,
// and keeps dates already found (the chain's answer never changes). Run: node tools/changelog/build.mjs
import fs from "node:fs";
const R = (f) => import(new URL(`../../app/${f}`, import.meta.url));
const { EVM_NETS, EVM_MAIN } = await R("config-evm.js");
const { DEPLOYED } = await R("deployments-evm.js");
const { DEPLOYED_V2 } = await R("deployments-evm-v2.js");
const { SUI_SAFE } = await R("deployments-sui.js");
const { TRON_DEPLOYED } = await R("deployments-tron.js");
const OUT = new URL("../../app/changelog.js", import.meta.url);
const old = fs.existsSync(OUT) ? (await import(OUT.href + "?" + Date.now())).CHANGES : [];
const known = new Map(old.map((c) => [`${c.chain}:${c.address}`, c.date]));
const nets = Object.fromEntries([...Object.values(EVM_NETS), ...Object.values(EVM_MAIN)].filter((n) => n.hardhat).map((n) => [n.hardhat, n]));
const post = async (url, body) => { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); return r.json(); };
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
async function evmDate(n, block) {
  for (const rpc of [n.rpc, n.rpc2].filter(Boolean)) {
    try { const j = await post(rpc, { jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: ["0x" + Number(block).toString(16), false] }); if (j.result?.timestamp) return day(Number(j.result.timestamp) * 1000); } catch {}
  }
  return null;
}
const what = (v) => (v >= 6 ? "Safe v2 (rescue key, watcher, heir)" : v === 5 ? "Safe with staking" : v === 4 ? "Safe, staking-ready" : v === 3 ? "Safe with the deposit brake" : "Safe");
const rows = [];
const add = async (r, find) => { const k = `${r.chain}:${r.address}`; r.date = known.get(k) || (await find().catch(() => null)); rows.push(r); console.log(r.date || "????-??-??", r.chain, r.address); };
const v1What = (v) => (v >= 6 ? "Safe, tighter rule changes" : what(v));
for (const [h, d0] of Object.entries(DEPLOYED)) for (const d of [d0, ...(d0.prev || [])]) { const n = nets[h]; if (!n) continue;
  await add({ chain: h, network: !n.net || /mainnet/i.test(n.net) ? n.name : `${n.name} ${n.net}`, mainnet: !n.net || /mainnet/i.test(n.net), what: v1What(d.v), v: d.v, address: d.address, url: `${n.explorer}/address/${d.address}` }, () => evmDate(n, d.fromBlock)); }
for (const [h, d] of Object.entries(DEPLOYED_V2)) { const n = nets[h]; if (!n) continue;
  await add({ chain: h + ":v2", network: !n.net || /mainnet/i.test(n.net) ? n.name : `${n.name} ${n.net}`, mainnet: !n.net || /mainnet/i.test(n.net), what: what(d.v), v: d.v, address: d.address, url: `${n.explorer}/address/${d.address}` }, () => evmDate(n, d.fromBlock)); }
for (const [net, d] of Object.entries(SUI_SAFE)) {
  await add({ chain: "sui:" + net, network: net === "mainnet" ? "Sui" : "Sui Testnet", mainnet: net === "mainnet", what: "Safe (Move package)", address: d.package, url: `https://suiscan.xyz/${net}/object/${d.package}` },
    async () => { // full nodes prune old transactions: try archive-backed endpoints too
      for (const rpc of [`https://fullnode.${net}.sui.io`, `https://sui-${net}.publicnode.com`, `https://sui-${net}-endpoint.blockvision.org`]) {
        try { const j = await post(rpc, { jsonrpc: "2.0", id: 1, method: "sui_getTransactionBlock", params: [d.digest, {}] }); if (j.result?.timestampMs) return day(Number(j.result.timestampMs)); } catch {}
      }
      return null; }); }
for (const [net, d] of Object.entries(TRON_DEPLOYED)) {
  await add({ chain: "tron:" + net, network: net === "nile" ? "Tron Nile" : "Tron", mainnet: net !== "nile", what: what(d.v), v: d.v, address: d.address, url: `https://${net === "nile" ? "nile." : ""}tronscan.org/#/contract/${d.address}` },
    async () => { const j = await post(`https://${net === "nile" ? "nile" : "api"}.trongrid.io/wallet/gettransactioninfobyid`, { value: d.tx }); return j.blockTimeStamp ? day(j.blockTimeStamp) : null; }); }
rows.sort((a, b) => (b.mainnet - a.mainnet) || String(b.date || "").localeCompare(String(a.date || "")) || a.network.localeCompare(b.network));
fs.writeFileSync(OUT, `// Written by tools/changelog/build.mjs (changelog workflow): every Safe contract deployment, with the date the chain records.\nexport const CHANGES = ${JSON.stringify(rows, null, 1)};\n`);
console.log(`${rows.length} deployments, ${rows.filter((r) => !r.date).length} without a date`);
