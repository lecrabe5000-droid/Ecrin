// Every state of the Safe screen (.vt) from the real contract on the local chain, with layout checks at four phone
// sizes. TAG names the screenshots, LANG2=fr, THEME=light|dark|ecrin. OUT = folder for the shots.
const O=require('./onboard.js'),K=require('./chain.js');
const A0='0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',TAG=process.env.TAG||'d',OUT=(process.env.OUT||'.')+'/';
const ABI=["function createVault(uint8 preset,address guardian,uint64 lockUntil)","function deposit() payable","function requestWithdrawal(address dest,uint256 amount)"];
const store=JSON.parse(JSON.stringify(O.store));if(process.env.THEME)store.theme=process.env.THEME;if(process.env.LANG2)store.lang=process.env.LANG2;
const SIZES=[[360,600],[375,667],[390,844],[430,932]];
require('./h.js')(store,async h=>{const p=h.p;p.on('dialog',d=>d.accept());
 const snap=await K.p.send('evm_snapshot',[]);
 const pw=async()=>{const q=p.locator('input[type=password]');if(await q.count()){await q.first().fill('correct horse battery 9');await q.first().press('Enter');await p.waitForSelector('.home',{timeout:15000}).catch(()=>{});}};
 const check=()=>p.evaluate(()=>{const o=[],r=document.querySelector('#panel .vt');if(!r)return['no .vt'];const W=r.getBoundingClientRect(),vis=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0},lb=e=>(String(e.className?.baseVal??e.className).split(' ')[0]||e.tagName)+':'+(e.textContent||'').trim().slice(0,24);
  r.querySelectorAll('*').forEach(e=>{if(!vis(e)||e.closest('svg')||e.closest('.vt-tr')||e.closest('.vt-hd'))return;const b=e.getBoundingClientRect();if(b.left<W.left-.5||b.right>W.right+.5)o.push('outside '+lb(e));const c=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+1&&c.overflowX!=='visible'&&e.clientWidth&&!e.matches('.vt-stage'))o.push('clipped '+lb(e));});
  r.querySelectorAll('button').forEach(b=>{if(vis(b)&&b.getBoundingClientRect().height<43.5)o.push('small '+Math.round(b.getBoundingClientRect().height)+' '+lb(b));});
  const g=r.querySelector('.vt-stage'),G=g?.getBoundingClientRect();if(G){const k=Math.min(G.width*1.5/390,G.height/270),cx=G.left+G.width/2,cy=G.top+G.height/2;r.querySelectorAll('.vt-in>*').forEach(e=>{const b=e.getBoundingClientRect();const v=Math.max(...[b.top,b.bottom].map(y=>(b.width/2)/(k*114)+Math.abs(y-cy)/(k*123)));if(v>.96)o.push('diamond edge '+v.toFixed(2)+' '+lb(e));});}
  return[...new Set(o)]});
 const open=async(n,o={})=>{for(let i=0;i<8&&await p.evaluate(()=>!!globalThis.ecrinBack?.());i++)await h.W(250);await p.reload();await h.W(1500);await pw();await h.W(2200);
  await p.evaluate(()=>document.querySelector('[data-act="tb-go"][data-p="vault"]')?.click());await h.W(2600);await see(n,o);};
 const see=async(n,o={})=>{const bad=[];for(const [w,H] of SIZES){await p.setViewportSize({width:w,height:H});await h.W(200);const c=await check();if(c.length)bad.push(w+': '+c.join(' | '));}
  await p.setViewportSize({width:390,height:844});await h.W(250);console.log('CHECK',TAG,n,bad.length?bad.join(' // '):'ok');
  await p.evaluate(()=>{const s=document.querySelector('#panel .pane');s.style.scrollBehavior='auto';s.scrollTop=0});await h.W(200);await p.screenshot({path:`${OUT}${TAG}-${n}.png`});
  if(o.low)for(const [i,y] of [[1,560],[2,1300]]){await p.evaluate(y=>{document.querySelector('#panel .pane').scrollTop=y},y);await h.W(300);await p.screenshot({path:`${OUT}${TAG}-${n}-${i}.png`});}};
 try{
 await O.onboard(h);console.log('home',!!(await p.$('.home')));
 const s=new K.ethers.Contract(K.C.v2,ABI,await K.signer(A0));
 if(!process.env.FAST)await open('nosafe');
 await (await s.createVault(0,K.ethers.ZeroAddress,0)).wait();if(!process.env.FAST)await open('empty');
 await (await s.deposit({value:K.ethers.parseEther('5')})).wait();await open('protected',{low:1});
 await p.evaluate(()=>document.querySelectorAll('.vq-t').forEach(b=>b.click()));await h.W(400);console.log('CHECK tips',(await check()).join(' | ')||'ok');
 await (await s.requestWithdrawal(A0,K.ethers.parseEther('0.25'))).wait();await open('one',{low:1});
 await (await s.requestWithdrawal(K.ethers.Wallet.createRandom().address,K.ethers.parseEther('0.85'))).wait();await open('two');
 await p.evaluate(()=>document.querySelector('.vt-hd [data-act=hide]').click());await h.W(600);console.log('hidden leaks:',(await p.evaluate(()=>document.querySelector('#panel .vt').innerText)).match(/\$[\d,.]+|\d[\d.,]* ETH|\d+%/g));await see('hidden');await p.evaluate(()=>document.querySelector('.vt-hd [data-act=hide]').click());await h.W(500);
 await p.evaluate(()=>document.querySelector('.vt [data-act="cancel-w"]').click());await h.W(6500);await p.screenshot({path:`${OUT}${TAG}-receipt.png`});await open('cancelled',{low:1});
 await K.travel(8*86400);await p.context().addInitScript(o=>{const D=Date.now.bind(Date);Date.now=()=>D()+o},8*86400e3);await open('ready');
 await p.evaluate(()=>document.querySelector('.vt [data-act="execute"]').click());await h.W(7000);await open('released');console.log('release text:',(await p.evaluate(()=>document.querySelector('.vt-rec')?.innerText||'none')).replace(/\n+/g,' | '));
 }catch(e){console.log('STEP FAILED',String(e.message).split('\n')[0].slice(0,250));await p.screenshot({path:`${OUT}${TAG}-fail.png`}).catch(()=>{});}
 await K.p.send('evm_revert',[snap]).catch(()=>{});
});
