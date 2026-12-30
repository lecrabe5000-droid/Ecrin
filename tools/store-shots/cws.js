const {chromium}=require('playwright');const fs=require('fs');
const S=process.env.SHOTS||__dirname+'/',F='file:///home/user/ecrin/app/fonts/';
const LOGO='<svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="7.5" fill="#2F5BFF"/><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="#fff"/></svg>';
const base=`<style>
@font-face{font-family:IT;src:url(${F}inter-tight-latin-400-normal.woff2);font-weight:400}
@font-face{font-family:IT;src:url(${F}inter-tight-latin-500-normal.woff2);font-weight:500}
@font-face{font-family:IT;src:url(${F}inter-tight-latin-600-normal.woff2);font-weight:600}
@font-face{font-family:IT;src:url(${F}inter-tight-latin-800-normal.woff2);font-weight:800}
@font-face{font-family:JB;src:url(${F}jetbrains-mono-latin-500-normal.woff2);font-weight:500}
*{box-sizing:border-box;margin:0}body{font-family:IT;color:#0b0d14;-webkit-font-smoothing:antialiased}
.c{position:relative;overflow:hidden;background:radial-gradient(ellipse 55% 75% at 76% 50%,rgba(47,91,255,.16),rgba(47,91,255,0) 70%),#eef0f5}
.brand{position:absolute;display:flex;align-items:center;gap:11px;font-weight:600;letter-spacing:-.01em}
.k{font-family:JB;font-weight:500;letter-spacing:.16em;text-transform:uppercase;color:#2f5bff}
h1{font-weight:800;letter-spacing:-.035em;line-height:1.02}h1 em{font-style:normal;color:#2f5bff}
.sub{color:rgba(11,13,20,.62);line-height:1.5}
ul{list-style:none;padding:0}li{position:relative;padding-left:22px;color:rgba(11,13,20,.78)}li:before{content:"";position:absolute;left:2px;top:.55em;width:8px;height:8px;border-radius:50%;background:#2f5bff}
.foot{position:absolute;font-family:JB;font-weight:500;letter-spacing:.16em;text-transform:uppercase;color:rgba(11,13,20,.42)}
.ph{position:absolute;border-radius:26px;box-shadow:0 0 0 1px rgba(11,13,20,.08),0 50px 90px -30px rgba(20,40,160,.55),0 20px 40px -20px rgba(10,20,80,.35);display:block}
</style>`;
const shot=(name,file)=>({name,src:S+file});
const SH=[
 {f:'screenshot-1-home.png',img:'ext2/home.png',k:'The wallet with an undo button',h:'Crypto has no undo button. <em>Ecrin adds one.</em>',s:'Spend from your Wallet. Keep the rest in your Safe, where withdrawals wait and you can cancel them.',b:['Anything leaving your Safe shows first, with a Cancel button','13 networks with one recovery phrase','Keys encrypted on your computer, never sent anywhere']},
 {f:'screenshot-2-safe.png',img:'ext3/safe.png',k:'Your Safe',h:'Cancel Safe withdrawals <em>before release.</em>',s:'You choose the delay: 24 hours, 3 days or more. A stolen key, a drainer or a bad night all hit the same wall: time.',b:['A live countdown for every withdrawal','Cancel at any moment before it ends','Daily limits, time locks and a guardian']},
 {f:'screenshot-3-cancel.png',img:'ext2/cancel2.png',k:'Changed your mind?',h:'Cancel it. <em>The money stays.</em>',s:'One tap stops a withdrawal before it leaves. Nothing moves until the delay you chose is over.',b:['Cancel from the home screen or your Safe','Loosening a rule waits too, so a thief can\'t switch it off','Enforced by a smart contract, not by us']},
 {f:'screenshot-4-lookalike.png',img:'ext2/look4.png',k:'Safer sending',h:'Look-alike addresses, <em>caught.</em>',s:'Scammers copy the start and end of an address you use. Ecrin checks every character and warns you before you send.',b:['Known scam sites blocked before they can ask for anything','A clear review of exactly what leaves','See and revoke what sites can spend']},
 {f:'screenshot-5-alerts.png',img:'ext2/alerts.png',k:'Alerts',h:'Know the moment <em>anything moves.</em>',s:'A Telegram or email alert the moment a withdrawal is requested from your Safe, and a notification when coins arrive.',b:['Safe alerts by Telegram or email','Coins received and sent','Price alerts for the coins you choose']},
];
const shotHTML=x=>`${base}<div class="c" style="width:1280px;height:800px">
<div class="brand" style="left:72px;top:56px;font-size:21px"><span style="width:30px;height:30px;display:block">${LOGO}</span>Ecrin Wallet</div>
<div style="position:absolute;left:72px;top:190px;width:560px">
<p class="k" style="font-size:13px;margin-bottom:22px">${x.k}</p>
<h1 style="font-size:62px">${x.h}</h1>
<p class="sub" style="font-size:20px;margin-top:24px;max-width:31em">${x.s}</p>
<ul style="margin-top:30px;font-size:17px">${x.b.map(b=>`<li style="margin-bottom:12px">${b}</li>`).join('')}</ul></div>
<p class="foot" style="left:72px;bottom:52px;font-size:12px">Public beta · not audited · ecrinprotocol.app</p>
<img class="ph" src="file://${S+x.img}" style="height:${x.img.startsWith('ext3')?712:690}px;right:110px;top:50%;transform:translateY(-50%)"></div>`;
const small=`${base}<div class="c" style="width:440px;height:280px;background:radial-gradient(ellipse 80% 90% at 50% 0%,rgba(47,91,255,.18),rgba(47,91,255,0) 70%),#eef0f5">
<div style="position:absolute;left:36px;top:40px;width:64px;height:64px">${LOGO}</div>
<h1 style="position:absolute;left:36px;top:124px;font-size:40px">Ecrin Wallet</h1>
<p class="sub" style="position:absolute;left:36px;top:178px;font-size:18px;width:360px">The wallet with an <b style="color:#2f5bff;font-weight:600">undo button.</b></p></div>`;
const marquee=`${base}<div class="c" style="width:1400px;height:560px;background:radial-gradient(ellipse 50% 90% at 78% 60%,rgba(47,91,255,.2),rgba(47,91,255,0) 70%),#eef0f5">
<div class="brand" style="left:80px;top:60px;font-size:22px"><span style="width:32px;height:32px;display:block">${LOGO}</span>Ecrin Wallet</div>
<div style="position:absolute;left:80px;top:160px;width:620px"><h1 style="font-size:64px">Crypto has no undo button. <em>Ecrin adds one.</em></h1>
<p class="sub" style="font-size:20px;margin-top:22px">A self-custody wallet with a Safe: withdrawals wait the delay you chose, and you can cancel them until they\'re released.</p></div>
<img class="ph" src="file://${S}ext2/home.png" style="height:620px;left:820px;top:70px">
<img class="ph" src="file://${S}ext3/safe.png" style="height:660px;left:1060px;top:40px"></div>`;
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
const r=async(html,w,h,out)=>{const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});fs.writeFileSync(S+'cws/_t.html',`<!doctype html><html><body>${html}</body></html>`);await p.goto('file://'+S+'cws/_t.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);await p.screenshot({path:S+'cws/'+out});await p.close()};
for(const x of SH)await r(shotHTML(x),1280,800,x.f);
await r(small,440,280,'promo-small-440x280.png');await r(marquee,1400,560,'promo-marquee-1400x560.png');await b.close()})();
