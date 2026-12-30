// The extension's two small forms for the Chrome Web Store: the popup (360×600) with a scam check, the side panel (400×720) with a send review.
//   STORE=1 VW=360 VH=600 WHAT=popup OUT=<dir> node cap-forms.js ; STORE=1 VW=400 VH=720 WHAT=side OUT=<dir> node cap-forms.js
const PX={solana:170,binancecoin:900,'avalanche-2':14,hyperliquid:30,tron:.28,sui:1.5,ethereum:3400,'polygon-ecosystem-token':.13,bitcoin:95000,ripple:2.1};
require('./flow.js')(async h=>{const p=h.p,W=h.W;p.setDefaultTimeout(8000);
 await p.context().route(u=>u.hostname!=='site.test',r=>r.request().url().includes('/api/prices')?r.fulfill({json:{prices:Object.fromEntries(Object.entries(PX).map(([k,v])=>[k,{usd:v,usd_24h_change:1.4}]))},headers:{'access-control-allow-origin':'*'}}):r.abort());
 const go=async(d,ms=700)=>{await p.evaluate(d=>{const b=document.createElement('button');for(const k in d)b.dataset[k]=d[k];b.style.display='none';document.body.append(b);b.click();b.remove()},d);await W(ms)};
 const shot=async n=>{await p.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.nodeValue.includes(' · demo'))n.nodeValue=n.nodeValue.replace(' · demo','')});await p.mouse.move(2,2);await h.shot(n)};
 await h.open('/wallet-demo/');await h.act('[data-act=demo-quick]',2200);await go({act:'theme',v:'ecrin'},200);
 if(process.env.WHAT==='popup'){await go({act:'panel',p:'scam'},1200);await p.locator('[data-scam]').locator('visible=true').fill('Ecrin Support: your wallet is at risk. Confirm your 12 words within 2 hours at ecrin-help.example or your funds will be locked.');await W(300);await h.act('#panel [data-act=scam-go]',2500);await shot('popup');return}
 await go({act:'panel',p:'send'},1500);await p.locator('#panel input').locator('visible=true').first().fill('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');await W(800);await h.act('#panel [data-act=send-to]',1500);await p.locator('#panel input').locator('visible=true').first().fill('2.5');await W(900);await h.act('#panel [data-act=review]',2500);await shot('side');
});
