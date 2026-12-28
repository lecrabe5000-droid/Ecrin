// The store screens from the store build (mainnet only, as people get it), EN or FR. WHAT=a (home, safe, protect, activity, card, worth), b (review), c (shield, every):
//   STORE=1 VW=393 VH=852 TZID=America/Toronto LOC=en-US WHAT=a OUT=raw/en node cap-store.js
const FR=(process.env.LOC||'').startsWith('fr'),T=(a,b)=>FR?b:a,CARD=process.env.CARD||'moon',WHAT=process.env.WHAT;
require('./flow.js')(async h=>{const p=h.p,W=h.W;
 const PX={solana:170,binancecoin:900,'avalanche-2':14,hyperliquid:30,tron:.28,sui:1.5,ethereum:3400,'polygon-ecosystem-token':.13,bitcoin:95000,ripple:2.1};
 const ok=u=>u.hostname!=='site.test'; await p.context().route(ok,r=>{const u=r.request().url();return u.includes('/api/prices')?r.fulfill({json:{prices:Object.fromEntries(Object.entries(PX).map(([k,v])=>[k,{usd:v,usd_24h_change:1.4}]))},headers:{'access-control-allow-origin':'*'}}):r.abort()});
 const go=async(d,ms=700)=>{await p.evaluate(d=>{const b=document.createElement('button');for(const k in d)b.dataset[k]=d[k];b.style.display='none';document.body.append(b);b.click();b.remove()},d);await W(ms)};
 p.setDefaultTimeout(8000);const until=async(sel,ms=12000)=>{try{await p.locator(sel).locator('visible=true').first().waitFor({timeout:ms});return true}catch(e){console.log('NO',sel);return false}};
 const slide=async()=>{await until('.slide');await W(500);const bx=await p.locator('.slide').locator('visible=true').first().boundingBox();const y=bx.y+bx.height/2;await p.mouse.move(bx.x+30,y);await p.mouse.down();for(let i=1;i<=16;i++){await p.mouse.move(bx.x+30+(bx.width-40)*i/16,y);await W(12)}await p.mouse.up()};
 const amt=async v=>{const i=p.locator('#panel input').locator('visible=true').first();await i.click();await i.fill(FR?v.replace('.',','):v);await W(900)};
 const shut=async()=>{for(let i=0;i<4;i++)await go({act:'close'},350)};
 const undemo=()=>p.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.nodeValue.includes(' · demo'))n.nodeValue=n.nodeValue.replace(' · demo','')});
 const shot=async n=>{await undemo();await p.mouse.move(2,2);await h.shot(n)};
 if(WHAT==='c'){await h.open('/wallet/');await W(1200);await h.act('[data-act=tour-next]',900);await h.act('[data-act=tour-next]',3600);await shot('shield');await h.act('[data-act=tour-next]',3200);await shot('every');}
 await h.open('/wallet-demo/');await h.act('[data-act=demo-quick]',2200);await go({act:'theme',v:'ecrin'},200);await go({act:'card',v:CARD},300);
 if(WHAT==='c'){return}
 if(WHAT==='b'){await go({act:'panel',p:'send'},1500);await p.locator('#panel input').locator('visible=true').first().fill('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM');await W(800);await h.act('#panel [data-act=send-to]',1500);await amt('2.5');await h.act('#panel [data-act=review]',2500);await shot('review');return}
 await go({act:'net',n:'ethm'},2200);await go({act:'panel',p:'protect'},2200);if(!await until('[data-act=create-vault]',6000)){await p.screenshot({path:'dbg.png'});return}await shot('protect');await p.locator('[data-act=create-vault]').first().click();
 await until('.vt-hero [data-p=protect],[data-act=pct][data-v="50"],.vt-hero .vt-b.pri',15000);await W(900);
 if(!await p.locator('[data-act=pct][data-v="50"]').locator('visible=true').count()){await shut();await go({act:'panel',p:'protect'},2000)}
 if(!await until('[data-act=pct][data-v="50"]',6000)){await p.screenshot({path:'dbg.png'});await h.dump('stuck');return}await amt('1.2');await slide();await W(5200);await shut();
 await go({act:'panel',p:'withdraw',a:'native'},2500);await p.screenshot({path:'dbg.png'});await until('[data-act=pct][data-v="50"]');await amt('0.3');
 if(!await p.locator('.slide').locator('visible=true').count()){await p.locator('#panel .btn.primary').locator('visible=true').last().click();await W(900)}await slide();await W(5200);await shut();
 await h.act('#tb [data-tab=vault]',6500);await shot('safe');
 await h.act('#tb [data-tab=home]',2500);await shot('home');
 await h.act('.home [data-act=tab]:nth-child(2)',1500);await go({act:'pend-open'},900);await p.evaluate(()=>{const r=document.getElementById('root'),e=[...document.querySelectorAll('.home [data-act=pend-open]')].find(x=>x.offsetParent);if(e)r.scrollTop+=e.getBoundingClientRect().top-150});await W(1200);await shot('activity');
 await p.evaluate(()=>{document.getElementById('root').scrollTop=0});await go({act:'panel',p:'worth'},3000);await shot('worth');await shut();
 await go({act:'card',v:'hands'},300);await go({act:'panel',p:'card'},5000);await shot('card');
});
