// Official program and contract addresses, listed on the security pages (a file, because the site's CSP blocks inline scripts).
import { CONFIG } from "/config.js";
import { EVM_NETS, EVM_MAIN } from "/config-evm.js";
import { SUI_SAFE } from "/deployments-sui.js";
const PAUSED = false; // new deposits on the main networks, Sui aside (docs/plan: say it here and in the Status section together)
const box = document.querySelector("[data-addresses]");
if (box) {
  const fr = document.documentElement.lang === "fr", T = (en, f) => (fr ? f : en);
  const main = [...Object.values(EVM_MAIN).filter((n) => n.address).map((n) => [n.name, n.address, `${n.explorer}/address/${n.address}`]), ["Sui", SUI_SAFE.mainnet.package, `https://suiscan.xyz/mainnet/object/${SUI_SAFE.mainnet.package}`]];
  const test = [["Solana Devnet", CONFIG.programId, `https://explorer.solana.com/address/${CONFIG.programId}?cluster=devnet`],
    ...Object.values(EVM_NETS).flatMap((n) => [...(n.safeV2?.address ? [[`${n.name} ${n.net}`, n.safeV2.address, `${n.explorer}/address/${n.safeV2.address}`]] : []), ...(n.address ? [[`${n.name} ${n.net}${n.safeV2?.address ? T(" · first version", " · première version") : ""}`, n.address, `${n.explorer}/address/${n.address}`]] : [])]),
    ["Sui Testnet", SUI_SAFE.testnet.package, `https://suiscan.xyz/testnet/object/${SUI_SAFE.testnet.package}`]];
  const row = ([net, a, url]) => `<div class="ad-i"><b>${net}</b><code>${a}</code><span><button type="button" data-copy="${a}">${T("Copy", "Copier")}</button><a href="${url}" target="_blank" rel="noopener">${T("Explorer", "Explorateur")}</a></span></div>`;
  box.innerHTML = `<div class="ad-h"><h3>${T("Main networks", "Réseaux principaux")}</h3><em class="${PAUSED ? "warn" : ""}">${PAUSED ? T("In use · new deposits paused", "Utilisés · nouveaux dépôts en pause") : T("In use · new deposits paused on Sui", "Utilisés · nouveaux dépôts en pause sur Sui")}</em></div><div class="ad">${main.map(row).join("")}</div>
    <details class="fold"><summary>${T("Test networks", "Réseaux de test")} <small>${test.length}</small></summary><div class="ad">${test.map(row).join("")}</div></details>`;
  box.addEventListener("click", async (e) => { const b = e.target.closest("[data-copy]"); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = T("Copied ✓", "Copié ✓"); setTimeout(() => (b.textContent = T("Copy", "Copier")), 1600); } catch (_) {} });
}
