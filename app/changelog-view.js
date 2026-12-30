// The contract changelog on the security pages (a file, because the site's CSP blocks inline scripts).
import { CHANGES } from "/changelog.js";
const box = document.querySelector("[data-changes]");
if (box) {
  const fr = document.documentElement.lang === "fr", esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const T = fr ? { date: "Date", net: "Réseau", what: "Contrat", addr: "Adresse", main: "Mainnet", test: "Test", none: "date à venir" } : { date: "Date", net: "Network", what: "Contract", addr: "Address", main: "Mainnet", test: "Test", none: "date pending" };
  const W = fr ? { "Safe v2 (rescue key, watcher, heir)": "Safe v2 (clé de secours, veilleur, héritier)", "Safe with staking": "Safe avec staking", "Safe, tighter rule changes": "Safe, changements de règles plus stricts", "Safe, staking-ready": "Safe, prêt pour le staking", "Safe with the deposit brake": "Safe avec le frein des dépôts", "Safe (Move package)": "Safe (paquet Move)", Safe: "Safe" } : {};
  const short = (a) => `${a.slice(0, 8)}…${a.slice(-6)}`;
  const table = (l) => `<div class="table-card"><table class="chg"><thead><tr><th>${T.net}</th><th>${T.what}</th><th>${T.addr}</th></tr></thead><tbody>${l.map((c) => `<tr><td data-label="${T.net}">${esc(c.network)}</td><td data-label="${T.what}">${esc(W[c.what] || c.what)}</td><td data-label="${T.addr}"><a href="${esc(c.url)}" target="_blank" rel="noopener"><code>${esc(short(c.address))}</code></a></td></tr>`).join("")}</tbody></table></div>`;
  // one group per day, main networks first; the newest of each is open, the rest opens on a tap
  const day = (d) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString(fr ? "fr-CA" : "en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : T.none);
  const groups = (l) => { const g = new Map(); for (const c of l) g.set(c.date || "", [...(g.get(c.date || "") || []), c]); return [...g].sort((a, b) => (a[0] < b[0] ? 1 : -1)); };
  const block = (title, l) => `<h3>${title}</h3>${groups(l).map(([d, x], i) => `<details class="fold"${i ? "" : " open"}><summary>${day(d)} <small>${[...new Set(x.map((c) => c.network))].length > 3 ? `${x.length} ${fr ? "réseaux" : "networks"}` : x.map((c) => esc(c.network)).join(", ")}</small></summary>${table(x)}</details>`).join("")}`;
  box.innerHTML = block(fr ? "Réseaux principaux" : "Main networks", CHANGES.filter((c) => c.mainnet)) + block(fr ? "Réseaux de test" : "Test networks", CHANGES.filter((c) => !c.mainnet));
}
