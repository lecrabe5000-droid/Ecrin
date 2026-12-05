// Copies the phone wallet (built by ../extension) into www/, with the same paths it has on the website, so the
// native app runs the exact same wallet, from inside the app (nothing is loaded from the website at run time).
import fs from "node:fs";
const A = "../app", W = "www";
fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true });
fs.cpSync(`${A}/wallet`, `${W}/wallet`, { recursive: true });
fs.cpSync(`${A}/fonts`, `${W}/fonts`, { recursive: true });
// The coin list for Swap's search, built in (the website doesn't let the app read its copy).
fs.copyFileSync(`${A}/coins.json`, `${W}/coins.json`);
for (const f of ["icon2-180.png", "icon2-192.png", "icon2-512.png"]) if (fs.existsSync(`${A}/${f}`)) fs.copyFileSync(`${A}/${f}`, `${W}/${f}`);
// The website's service worker isn't needed inside the app.
fs.writeFileSync(`${W}/wallet/sw-reg.js`, "/* native app: no service worker */\n");
// Native: the app owns the whole screen, so use the see-through status bar layout (content behind the clock).
let html = fs.readFileSync(`${W}/wallet/index.html`, "utf8").replace('<meta name="apple-mobile-web-app-status-bar-style" content="black" />', '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />');
// If the wallet ever fails to start inside the app, show why on screen instead of a blank dark page.
const diag = `<script>(function(){var shown=0;function up(){var r=document.getElementById("root");return !!(r&&r.dataset.screen&&r.dataset.screen!=="loading")}function show(m){if(shown++>6)return;var d=document.getElementById("ecrin-diag");if(!d){d=document.createElement("pre");d.id="ecrin-diag";d.style.cssText="position:fixed;left:8px;right:8px;bottom:40px;z-index:99999;white-space:pre-wrap;font:12px/1.4 monospace;color:#ffb4b4;background:#1a0b0b;border:1px solid #5a2020;border-radius:10px;padding:10px;max-height:60vh;overflow:auto";(document.body||document.documentElement).appendChild(d)}d.textContent+=m+"\\n"}addEventListener("error",function(e){if(e.target&&e.target!==window)return;if(up())return;show("Error: "+(e.message||(e.target&&(e.target.src||e.target.href))||e)+(e.filename?" @ "+e.filename+":"+e.lineno:""))},true);addEventListener("unhandledrejection",function(e){if(up())return;show("Promise: "+((e.reason&&(e.reason.stack||e.reason.message))||e.reason))});setTimeout(function(){var r=document.getElementById("root");if(!r||r.dataset.screen==="loading")show("Wallet did not start after 6s. "+location.href+" modules:"+("noModule" in document.createElement("script")))},6000)})();</script>`;
html = html.replace("<head>", "<head>" + diag);
fs.writeFileSync(`${W}/wallet/index.html`, html);
// Open the wallet page itself (no redirect page in between).
fs.writeFileSync(`${W}/index.html`, html);
console.log("www/ ready");
