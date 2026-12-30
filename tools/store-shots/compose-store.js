// Store pictures from the raw screens of cap-store.js, in the App Store style (blue, white headline, phone below):
//   RAW=<dir with en/ fr/> OUT=<dir> node compose-store.js
// Writes ios-6.9 (1320×2868, iPhone), ios-6.5 (1284×2778, iPhone) and android (1080×1920, Android phone), EN and FR.
const {chromium}=require('playwright');const fs=require('fs');const {execSync}=require('child_process');
// The top colour of each screen, for the status bar drawn above it.
const topColor=(f)=>execSync(`python3 -I -c "from PIL import Image;i=Image.open('${f}').convert('RGB');print('#%02x%02x%02x'%i.getpixel((i.width//2,2)))"`).toString().trim();
const RAW=process.env.RAW,OUT=process.env.OUT,F='file://'+require('path').join(__dirname,'../../app/fonts/');
// Order: what the Safe does, then cancelling and the fee review, then the card (Astra, Dec 30). A 4th item is the small line under the headline.
const NA={en:'Early access · Code not audited',fr:'Accès anticipé · Code non audité'};
const C={en:[['home','Self-custody,','with a seatbelt.'],['safe','Time to cancel','a Safe withdrawal.',1],['activity','See every withdrawal,','and cancel it.'],['review','Fee and arrival time,','before you send.'],['shield','Warnings','before you sign.'],['protect','Pick your delay,','from 24 hours.',1],['card','Your Safe,','your card.'],['every','13 networks.','One recovery phrase.']],
 fr:[['home',"L'autonomie,",'avec une ceinture.'],['safe',"Le temps d'annuler",'un retrait du Safe.',1],['activity','Voyez chaque retrait,','et annulez-le.'],['review','Frais et délai,',"avant d'envoyer."],['shield','Des avertissements','avant de signer.'],['protect','Choisissez le délai,','dès 24 heures.',1],['card','Votre Safe,','votre carte.'],['every','13 réseaux.','Une phrase de récupération.']]};
const SIG='<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="#fff"/><rect x="2" y="2" width="17" height="8" rx="1.5"/><rect x="23.5" y="4" width="2" height="4" rx="1"/></svg>';
const SIZES=[['ios-6.9',1320,2868,'ios'],['ios-6.5',1284,2778,'ios'],['android',1080,1920,'android']];
const css=`<style>@font-face{font-family:IT;src:url(${F}inter-tight-latin-600-normal.woff2);font-weight:600}@font-face{font-family:IT;src:url(${F}inter-tight-latin-700-normal.woff2);font-weight:700}
*{margin:0;box-sizing:border-box}body{font-family:IT,sans-serif;-webkit-font-smoothing:antialiased}
.c{position:relative;overflow:hidden;background:radial-gradient(ellipse 90% 45% at 50% 0%,#3d6bff 0%,rgba(61,107,255,0) 70%),linear-gradient(180deg,#2448e0 0%,#14258f 38%,#0a1450 70%,#070d33 100%)}
h1{position:absolute;left:6%;right:6%;text-align:center;color:#fff;font-weight:700;letter-spacing:-.025em;line-height:1.08}h1 em{display:block;font-style:normal;color:#b9c8ff}.na{position:absolute;left:0;right:0;text-align:center;color:#d5deff;font-weight:600}
.ph{position:absolute;overflow:hidden;background:#0b1240;box-shadow:0 0 0 2px rgba(190,205,255,.25),0 60px 120px -30px rgba(0,0,0,.6)}
.ph img{display:block;width:100%}.sb{display:flex;align-items:center;justify-content:space-between;color:#fff;font-weight:600}.sb span{display:flex;gap:.35em;align-items:center}.sb svg{height:.85em;fill:#fff}.ios .cam{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:999px}
.android .cam{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:50%}</style>`;
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
for(const [dir,W,H,kind] of SIZES.filter((x)=>!process.env.ONLY||x[0]===process.env.ONLY))for(const l of ['en','fr']){fs.mkdirSync(`${OUT}/${dir}/${l}`,{recursive:true});
 for(const [i,[img,a,e,na]] of C[l].entries()){
  const fs1=Math.round(W*(Math.max(a.length,e.length)>24?0.068:0.078)), pw=Math.round(W*(kind==='ios'?0.76:0.72)), top=Math.round(H*(kind==='ios'?0.205:0.215)), bez=Math.round(pw*(kind==='ios'?0.032:0.022)), rad=Math.round(pw*(kind==='ios'?0.15:0.09)), sbh=Math.round(pw*(kind==='ios'?0.13:0.08));
  const cam=kind==='ios'?`<i class="cam" style="top:${Math.round(pw*.035)}px;width:${Math.round(pw*.3)}px;height:${Math.round(pw*.085)}px"></i>`:`<i class="cam" style="top:${Math.round(pw*.03)}px;width:${Math.round(pw*.045)}px;height:${Math.round(pw*.045)}px"></i>`;
  const html=`<!doctype html><html><body>${css}<div class="c ${kind}" style="width:${W}px;height:${H}px"><h1 style="top:${Math.round(H*.055)}px;font-size:${fs1}px">${a}<em>${e}</em></h1>${na?`<p class="na" style="top:${Math.round(H*.055+fs1*2.36)}px;font-size:${Math.round(W*.03)}px">${NA[l]}</p>`:''}
  <div class="ph" style="left:${(W-pw)/2}px;top:${top}px;width:${pw}px;height:${H}px;border-radius:${rad}px ${rad}px 0 0;border:${bez}px solid #05070f;border-bottom:0"><div class="sb" style="height:${sbh}px;background:${topColor(`${RAW}/${l}/${img}.png`)};border-radius:${rad-bez}px ${rad-bez}px 0 0;font-size:${Math.round(pw*.04)}px;padding:0 ${Math.round(pw*.09)}px"><b>9:41</b><span>${SIG}</span></div><img src="file://${RAW}/${l}/${img}.png">${cam}</div></div></body></html>`;
  const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});fs.writeFileSync(`${OUT}/_t.html`,html);await p.goto('file://'+OUT+'/_t.html');await p.waitForTimeout(400);
  await p.screenshot({path:`${OUT}/${dir}/${l}/${i+1}-${img}.png`});await p.close();}}
await b.close();console.log('done')})();
