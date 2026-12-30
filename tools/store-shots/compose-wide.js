// The wide pictures, in the same blue style as compose-store.js, from the same raw screens (cap-store.js):
//   RAW=<dir with en/ fr/> FULL=<desktop screens from cap-full.js> OUT=<dir> node compose-wide.js
// Writes play-feature-<en|fr>.png (Google Play banner, 1024×500), og.png (link preview, 1200×630) and chrome/*.png
// (Chrome Web Store, on the light background the owner prefers there: five 1280×800 screenshots, the 1400×560 marquee and the 440×280 tile). Opaque PNGs, no alpha.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const RAW = process.env.RAW, OUT = process.env.OUT, F = "file://" + path.join(__dirname, "../../app/fonts/"); fs.mkdirSync(OUT + "/chrome", { recursive: true });
const MARK = '<svg viewBox="0 0 32 32"><polygon points="16,3 28,16 16,29 4,16" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><polygon points="16,11 20.600,16 16,21 11.400,16" fill="#fff"/></svg>';
const css = `<style>${[500, 600, 700].map((w) => `@font-face{font-family:IT;src:url(${F}inter-tight-latin-${w}-normal.woff2);font-weight:${w}}`).join("")}
*{margin:0;box-sizing:border-box}body{font-family:IT,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.c{position:relative;overflow:hidden;background:radial-gradient(ellipse 60% 90% at 74% 20%,#3d6bff 0%,rgba(61,107,255,0) 72%),linear-gradient(115deg,#0a1450 0%,#14258f 48%,#2448e0 100%)}
.t{position:absolute}.b{display:flex;align-items:center;gap:.5em;font-weight:600}.b svg{width:1.5em;height:1.5em}
h1{font-weight:700;letter-spacing:-.025em;line-height:1.07}h1 em{display:block;font-style:normal;color:#b9c8ff}
p{font-weight:500;color:#cdd8ff;line-height:1.45;text-wrap:balance}small{display:block;font-weight:500;color:#a9baf5}
.s{position:absolute;overflow:hidden;background:#0b1240;border:solid #05070f;box-shadow:0 0 0 2px rgba(190,205,255,.25),0 50px 110px -20px rgba(0,0,0,.65)}.s img{display:block;width:100%}
.l{color:#0b0d14;background:radial-gradient(ellipse 55% 85% at 76% 46%,rgba(47,91,255,.24),rgba(47,91,255,0) 72%),linear-gradient(115deg,#fff 0%,#f3f5fc 55%,#e6ecff 100%)}
.l h1 em{color:#2f5bff}.l p{color:rgba(11,13,20,.66)}.l small{color:rgba(11,13,20,.5)}.l .b svg [stroke]{stroke:#2f5bff}.l .b svg [fill="#fff"]{fill:#2f5bff}
.l .s{box-shadow:0 0 0 1px rgba(11,13,20,.1),0 50px 90px -30px rgba(20,40,160,.55),0 20px 40px -20px rgba(10,20,80,.35)}.w{position:absolute;overflow:hidden;border-radius:16px 16px 0 0;background:#0b1240;box-shadow:0 0 0 1px rgba(11,13,20,.14),0 50px 90px -30px rgba(20,40,160,.55),0 20px 40px -20px rgba(10,20,80,.35)}.w img{display:block;width:100%}
.wb{height:30px;display:flex;align-items:center;gap:7px;padding-left:14px;background:#eef1f9}.w.r{border-radius:16px}.w.r img{width:100%}.md{font-size:15px;font-weight:600;color:#2f5bff;padding:9px 16px;border-radius:99px;background:rgba(47,91,255,.1)}
.pg{position:absolute;inset:30px 0 0;background:#fff;padding:44px 40px}.pg b{display:block;height:12px;width:80%;border-radius:6px;background:#e7ebf5;margin-bottom:16px}.pg b:first-child{height:22px;width:44%;background:#d9dfee}.pg u{display:block;height:170px;border-radius:14px;background:#f0f3fa;margin:26px 0}
.xt{margin-left:auto;margin-right:14px;display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#fff}.xt svg{width:14px;height:14px}
.sp{position:absolute;right:0;top:30px;bottom:0;width:366px;background:#070d33;border-left:1px solid rgba(11,13,20,.14)}.pp{position:absolute;right:10px;top:36px;width:372px;height:620px;overflow:hidden;border-radius:12px;box-shadow:0 0 0 1px rgba(11,13,20,.16),0 26px 60px -14px rgba(10,20,80,.5)}
.wb i{width:10px;height:10px;border-radius:50%;background:#c9d1e4}</style>`;
const T = { en: ["Self-custody,", "with a seatbelt.", "Time to cancel a Safe withdrawal."], fr: ["L'autonomie,", "avec une ceinture.", "Le temps d'annuler un retrait du Safe."] };
const scr = (l, n, w, x, y, h) => `<div class="s" style="width:${w}px;left:${x}px;top:${y}px;${h ? `height:${h}px;` : ""}border-width:${Math.round(w * 0.022)}px;border-radius:${Math.round(w * 0.085)}px"><img src="file://${RAW}/${l}/${n}.png"></div>`;
// The desktop wallet in a plain browser window
const win = (n, w, x, y, h) => `<div class="w" style="width:${w}px;left:${x}px;top:${y}px;${h ? `height:${h}px` : ""}"><div class="wb"><i></i><i></i><i></i></div><img src="file://${process.env.FULL}/${n}.png"></div>`;
const head = (z, [a, e, s], y) => `<div class="t" style="left:0;right:0;top:${y}px;text-align:center"><div class="b" style="font-size:22px;justify-content:center;margin-bottom:16px">${MARK}Ecrin</div><h1 style="font-size:${z}px">${a} <em style="display:inline">${e}</em></h1><p style="font-size:19px;margin-top:12px">${s}</p></div>`;
const text = (x, y, w, z, [a, e, s], gap, brand, foot) => `<div class="t" style="left:${x}px;top:${y}px;width:${w}px"><div class="b" style="font-size:${brand}px;margin-bottom:${gap}px">${MARK}Ecrin</div><h1 style="font-size:${z}px">${a}<em>${e}</em></h1>${s ? `<p style="max-width:33em;font-size:${Math.round(z * 0.36)}px;margin-top:${Math.round(z * 0.42)}px">${s}</p>` : ""}${foot ? `<small style="font-size:16px;margin-top:44px">Early access · Not audited</small>` : ""}</div>`;
// Each picture shows one real form of the extension, named under the text: the full screen, the side panel beside a page, the popup under Chrome's toolbar.
const FULL = process.env.FULL, FORMS = process.env.FORMS;
const bar = (x) => `<div class="wb"><i></i><i></i><i></i>${x || ""}</div>`;
const page = `<div class="pg"><b></b><b style="width:62%"></b><u></u><b style="width:88%"></b><b style="width:74%"></b><b style="width:80%"></b></div>`;
const ext = `<span class="xt">${MARK.replaceAll("#fff", "#2f5bff")}</span>`;
const win2 = (n) => `<div class="w r" style="width:800px;height:528px;left:444px;top:136px">${bar()}<img src="file://${FULL}/${n}.png"></div>`;
const side = `<div class="w r" style="width:760px;height:690px;left:484px;top:55px">${bar(ext)}${page}<div class="sp"><img src="file://${FORMS}/side.png"></div></div>`;
const pop = `<div class="w r" style="width:760px;height:690px;left:484px;top:55px">${bar(ext)}${page}<div class="pp"><img src="file://${FORMS}/popup.png"></div></div>`;
const CH = [["2-safe", win2("safe"), "Cancel Safe", "withdrawals.", "Until a withdrawal is released, one click keeps your money in your Safe.", "Full screen"],
  ["3-review", side, "Fee and arrival", "before you send.", "The amount, the address and the network, all on one page.", "Side panel"],
  ["4-scam", pop, "Strange message?", "Check it first.", "Paste it in Ecrin. It's checked on your computer and sent nowhere.", "Popup"],
  ["5-card", win2("card"), "Your Safe,", "your card.", "A colour, a design or a great painting for the card your money sits behind.", "Full screen"]];
(async () => { const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const r = async (w, h, out, html) => { const p = await b.newPage({ viewport: { width: w, height: h } }), f = `${OUT}/_${path.basename(out)}.html`; fs.writeFileSync(f, `<!doctype html><meta charset="utf-8">${css}<div class="c${out.startsWith("chrome/") ? " l" : ""}" style="width:${w}px;height:${h}px">${html}</div>`); await p.goto("file://" + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${out}` }); await p.close(); fs.unlinkSync(f); };
  await Promise.all([...["en", "fr"].map((l) => r(1024, 500, `play-feature-${l}.png`, text(64, 92, 560, l === "fr" ? 57 : 62, T[l], 40, 25) + scr(l, "home", 306, 652, 54, 620))),
    r(1200, 630, "og.png", text(76, 120, 640, 74, T.en, 48, 30, true) + scr("en", "home", 372, 750, 62, 760)),
    r(1280, 800, "chrome/screenshot-1-home.png", head(52, ["Self-custody,", "with a seatbelt.", "Spend from your Wallet. Keep the rest in your Safe, where withdrawals wait."], 40) + win("home", 1060, 110, 208, 600) + `<small style="position:absolute;right:20px;top:20px;font-size:14px">Early access · Not audited</small>`),
    ...CH.map(([f, art, a, e, t, mode]) => r(1280, 800, `chrome/screenshot-${f}.png`, `${text(64, 214, 370, 47, [a, e, t], 34, 25)}<div class="t md" style="left:64px;top:600px">${mode}</div><small style="position:absolute;left:64px;top:660px;font-size:15px">Early access · Not audited</small>${art}`)),
    r(1400, 560, "chrome/promo-marquee-1400x560.png", text(64, 118, 500, 60, T.en, 40, 28) + win("home", 760, 588, 72, 560)),
    r(440, 280, "chrome/promo-small-440x280.png", text(34, 44, 380, 42, [T.en[0], T.en[1]], 34, 26))]);
  await b.close(); console.log("done"); })();
