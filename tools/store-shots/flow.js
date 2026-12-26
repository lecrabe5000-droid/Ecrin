const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=require('path').join(__dirname,'../../app'),OUT=process.env.OUT||'s',LOC=process.env.LOC||'en-US';fs.mkdirSync(OUT,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.jpg':'image/jpeg','.webmanifest':'application/json'};
const CSS=()=>'.stage{display:block!important;padding:0!important;min-height:0!important}.copy,#reset{display:none!important}.frame{padding:0!important;background:none!important;box-shadow:none!important;border-radius:0!important}.frame::after{display:none!important}.device{width:'+(process.env.VW||390)+'px!important;height:'+(process.env.VH||844)+'px!important;max-height:none!important;border-radius:0!important;margin:0!important}body{margin:0!important;overflow:hidden}';
module.exports=async function(fn){const b=await chromium.launch();const c=await b.newContext({viewport:{width:+(process.env.VW||390),height:+(process.env.VH||844)},deviceScaleFactor:3,...(process.env.VW?{}:{isMobile:true,hasTouch:true,userAgent:devices['iPhone 13'].userAgent}),locale:LOC,timezoneId:process.env.TZID||'Asia/Tokyo'});
if(process.env.STORE)await c.addInitScript(()=>{globalThis.ECRIN_STORE=true});
await c.addInitScript(l=>{try{if(l.startsWith('fr')){for(const k of ['ecrin-wallet-web','ecrin-demo-local']){const o=JSON.parse(localStorage.getItem(k)||'{}');if(!o.lang){o.lang='fr';localStorage.setItem(k,JSON.stringify(o))}}}}catch(e){}},LOC);
await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='site.test'){if(process.env.LOGNET)console.log('NET',r.request().method(),u.href.slice(0,120));return r.abort()}let p=path.join(ROOT,decodeURIComponent(u.pathname));if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.existsSync(p))return r.fulfill({status:404,body:''});r.fulfill({body:fs.readFileSync(p),headers:{'content-type':types[path.extname(p)]||'application/octet-stream'}})});
const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.text().startsWith('BTNS'))console.log(m.text())});
const W=(ms)=>p.waitForTimeout(ms);
const H={p,W,
 open:async(u)=>{await p.goto('https://site.test'+u);if(u.includes('demo'))await p.addStyleTag({content:CSS()});await W(2500)},
 act:async(sel,ms=1200)=>{try{await p.locator(sel).locator('visible=true').first().click({timeout:5000})}catch(e){console.log('FAIL',sel,e.message.split('\n')[0])}await W(ms)},
 btn:async(t,ms=1200)=>{try{await p.getByRole('button',{name:t,exact:true}).locator('visible=true').last().click({timeout:5000})}catch(e){console.log('FAIL btn',t)}await W(ms)},
 text:async(t,ms=1200)=>{try{await p.getByText(t).locator('visible=true').first().click({timeout:5000})}catch(e){console.log('FAIL text',t)}await W(ms)},
 fill:async(sel,v)=>{await p.locator(sel).locator('visible=true').first().fill(v)},
 dump:async(l)=>console.log('>>',l,(await p.evaluate(()=>{const e=[...document.querySelectorAll('.panel,[class*=panel]')].filter(x=>x.offsetParent&&x.getBoundingClientRect().width>300).pop();return (e||document.body).innerText})).replace(/\s*\n+\s*/g,' | ').slice(0,600)),
 shot:async(n)=>{const d=await p.$('.device');await (d?p.locator('.device'):p).screenshot({path:path.join(OUT,n+'.png')});console.log('shot',n)}};
try{await fn(H)}finally{await b.close()}}
