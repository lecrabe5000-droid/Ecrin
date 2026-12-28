// The desktop (full screen) wallet for the Chrome Web Store pictures: CARD=<card> OUT=<dir> node cap-full.js
require('./full.js')({w:1360,h:850,dsf:2,out:process.env.OUT||'full'},async({p,W,go,shot,start,home,slide,errs})=>{const card=process.env.CARD||'crown';
const amt=async v=>{const i=p.locator('#panel input').locator('visible=true').first();await i.click();await i.fill(v);await W(700)};
const undemo=()=>p.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.nodeValue.includes(' · demo'))n.nodeValue=n.nodeValue.replace(' · demo','')});
const s=async n=>{await undemo();await p.mouse.move(700,846);await p.evaluate(()=>document.querySelectorAll('.toast,.ntf,[class*=toast]').forEach(e=>e.style.display='none'));await W(400);await shot(n)};
await start();await go({act:'card',v:card},300);await go({act:'net',n:'ethm'},1800);await go({act:'panel',p:'protect'},1600);await p.locator('[data-act=create-vault]').first().click();await p.locator('[data-act=pct][data-v="50"],.dw-r .dw-b.pri').locator('visible=true').first().waitFor({timeout:15000});await W(900);
if(!await p.locator('[data-act=pct][data-v="50"]').locator('visible=true').count()){await home();await go({act:'panel',p:'protect'},1600)}
await amt('1.2');const pr=p.locator('.pfoot .btn.primary').locator('visible=true').first();if(!await p.locator('.slide').locator('visible=true').count()){await pr.click();await W(900)}await slide();await W(5200);await home();
await go({act:'panel',p:'withdraw',a:'native'},1800);await amt('0.3');if(!await p.locator('.slide').locator('visible=true').count()){await pr.click();await W(900)}await slide();await W(5200);await home();await W(7000);await s('home');
await go({act:'tb-go',p:'vault'},6000);await s('safe');await go({act:'tb-go',p:'search'},1200);await s('explore');console.log(JSON.stringify(errs))}).catch(e=>console.log('FAIL',e.message.slice(0,300)));
