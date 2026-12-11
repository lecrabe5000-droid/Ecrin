const {chromium}=require('playwright');const fs=require('fs');
const S=process.env.SHOTS||'/tmp/claude-0/s/461793468218/scratchpad/',F='file:///home/user/ecrin/app/fonts/';
const LOGO='<svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="7.5" fill="#2F5BFF"/><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="#fff"/></svg>';
const css=`<style>@font-face{font-family:IT;src:url(${F}inter-tight-latin-500-normal.woff2);font-weight:500}@font-face{font-family:IT;src:url(${F}inter-tight-latin-600-normal.woff2);font-weight:600}@font-face{font-family:IT;src:url(${F}inter-tight-latin-800-normal.woff2);font-weight:800}
*{margin:0;box-sizing:border-box}body{font-family:IT;color:#0b0d14;-webkit-font-smoothing:antialiased}
.c{position:relative;overflow:hidden;background:radial-gradient(ellipse 80% 55% at 50% 72%,rgba(47,91,255,.2),rgba(47,91,255,0) 70%),#eef0f5}
h1{font-weight:800;letter-spacing:-.035em;line-height:1.04}h1 em{font-style:normal;color:#2f5bff;display:block}
.brand{display:flex;align-items:center;gap:14px;font-weight:600}
.ph{position:absolute;border-radius:54px;box-shadow:0 0 0 2px rgba(11,13,20,.06),0 80px 140px -40px rgba(20,40,160,.55)}</style>`;
const C={en:[['home','Self-custody,','with a seatbelt.'],['safe','Every withdrawal waits.','Cancel any time.'],['protect','Pick your delay.','24 or 72 hours.'],['tour-shield','Fake sites and drainers,','stopped.'],['review','See exactly','what leaves, and when.'],['worth','All your money,','at a glance.'],['tour-every','13 networks.','One recovery phrase.']],
 fr:[['home',"L'autonomie,",'avec une ceinture.'],['safe','Chaque retrait attend.','Annulez à tout moment.'],['protect','Choisissez votre délai.','24 ou 72 heures.'],['tour-shield','Faux sites et drainers,','bloqués.'],['review','Voyez exactement','ce qui part, et quand.'],['worth','Tout votre argent,',"d'un coup d'œil."],['tour-every','13 réseaux.','Une seule phrase de récupération.']]};
const FG={en:['Self-custody,','with a seatbelt.','Every withdrawal waits. Cancel any time.'],fr:["L'autonomie,",'avec une ceinture.','Chaque retrait attend. Annulez à tout moment.']};
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
const r=async(html,w,h,out)=>{const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});fs.writeFileSync(S+'play/_t.html',`<!doctype html><html><body>${css}${html}</body></html>`);await p.goto('file://'+S+'play/_t.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:out});await p.close()};
for(const l of ['en','fr']){fs.mkdirSync(S+'play/'+l,{recursive:true});
 for(const [i,[img,a,e]] of C[l].entries())await r(`<div class="c" style="width:1080px;height:1920px">
 <div class="brand" style="position:absolute;left:0;right:0;justify-content:center;top:96px;font-size:34px"><span style="width:48px;height:48px;display:block">${LOGO}</span>Ecrin</div>
 <h1 style="position:absolute;left:60px;right:60px;top:200px;text-align:center;font-size:${(a+e).length>44?78:88}px">${a}<em>${e}</em></h1>
 <img class="ph" src="file://${S}raw/${l}/${img}.png" style="width:760px;left:160px;top:520px"></div>`,1080,1920,S+`play/${l}/${i+1}-${img}.png`);
 const [a,e,s]=FG[l];await r(`<div class="c" style="width:1024px;height:500px;background:radial-gradient(ellipse 55% 90% at 78% 70%,rgba(47,91,255,.22),rgba(47,91,255,0) 70%),#eef0f5">
 <div class="brand" style="position:absolute;left:64px;top:56px;font-size:24px"><span style="width:36px;height:36px;display:block">${LOGO}</span>Ecrin</div>
 <h1 style="position:absolute;left:64px;top:150px;width:520px;font-size:60px">${a}<em>${e}</em></h1>
 <p style="position:absolute;left:64px;top:320px;width:460px;font-size:21px;color:rgba(11,13,20,.62);font-weight:500">${s}</p>
 <img class="ph" src="file://${S}raw/${l}/home.png" style="width:300px;left:650px;top:60px;border-radius:30px"></div>`,1024,500,S+`play/feature-${l}.png`);}
fs.unlinkSync(S+'play/_t.html');await b.close()})();
