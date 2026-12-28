// The contract changelog on the security pages (a file, because the site's CSP blocks inline scripts).
import { CHANGES } from "/changelog.js";
const box = document.querySelector("[data-changes]");
if (box) {
  const fr = document.documentElement.lang === "fr", esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const T = fr ? { date: "Date", net: "Réseau", what: "Contrat", addr: "Adresse", main: "Mainnet", test: "Test", none: "date à venir" } : { date: "Date", net: "Network", what: "Contract", addr: "Address", main: "Mainnet", test: "Test", none: "date pending" };
  const W = fr ? { "Safe v2 (rescue key, watcher, heir)": "Safe v2 (clé de secours, veilleur, héritier)", "Safe with staking": "Safe avec staking", "Safe, tighter rule changes": "Safe, changements de règles plus stricts", "Safe, staking-ready": "Safe, prêt pour le staking", "Safe with the deposit brake": "Safe avec le frein des dépôts", "Safe (Move package)": "Safe (paquet Move)", Safe: "Safe" } : {};
  const short = (a) => `${a.slice(0, 8)}…${a.slice(-6)}`;
  box.innerHTML = `<table class="chg"><thead><tr><th>${T.date}</th><th>${T.net}</th><th>${T.what}</th><th>${T.addr}</th></tr></thead><tbody>${CHANGES.map((c) => `<tr><td data-label="${T.date}">${c.date ? esc(c.date) : `<small>${T.none}</small>`}</td><td data-label="${T.net}">${esc(c.network)} <small class="chg-k${c.mainnet ? " m" : ""}">${c.mainnet ? T.main : T.test}</small></td><td data-label="${T.what}">${esc(W[c.what] || c.what)}</td><td data-label="${T.addr}"><a href="${esc(c.url)}" target="_blank" rel="noopener"><code>${esc(short(c.address))}</code></a></td></tr>`).join("")}</tbody></table>`;
}
