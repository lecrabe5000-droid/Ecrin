// Captures the raw screens for the store pictures, in English (LOC=en-US) or French (LOC=fr-FR).
const FR=(process.env.LOC||'').startsWith('fr');const T=(en,fr)=>FR?fr:en;
require('./flow.js')(async h=>{const p=h.p;
 h.slide=async()=>{const t=p.locator('.slide').locator('visible=true').first();const bx=await t.boundingBox();const y=bx.y+bx.height/2;await p.mouse.move(bx.x+30,y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(bx.x+30+(bx.width-40)*i/20,y);await h.W(25)}await p.mouse.up();await h.W(1500)};
 await h.open('/wallet/');await h.W(1500);
 for(let i=1;i<4;i++){await h.act('[data-act=tour-next]',3400);if(i===2)await h.shot('tour-shield');if(i===3)await h.shot('tour-every')}
 await h.open('/wallet-demo/');await h.act('[data-act=demo-quick]',2500);
 await h.act('[data-act=ob-hide]',800);
 await h.act('[data-act=panel][data-p=protect]',2500);await h.shot('protect');
 await h.text(T('Open my Safe','Ouvrir mon Safe'),25000);
 await h.act('[data-act=pct][data-v="50"]',800);
 await h.slide();await h.W(10000);await h.shot('protected');
 await h.btn(T('Done','Terminé'),2500);
 await h.act('[data-act=panel][data-p=vault]',3000);
 await h.btn(T('Withdraw','Retirer'),2500);
 await h.text('12.2484 SOL',2000);
 await h.act('[data-act=pct][data-v="25"]',800);
 await h.btn(T('Review','Vérifier'),2500);await h.shot('review');
 await h.slide();await h.W(10000);
 await h.btn(T('Done','Terminé'),4500);await h.W(3000);await h.shot('safe');
 await h.act('[aria-label=Back], [aria-label=Retour]',5000);await h.shot('home');
 await h.text(T('Net worth','Valeur totale'),3000);await h.shot('worth');
});
