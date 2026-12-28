// The Safe screen's rare states (frozen, rescue, heir, upgrade, several networks, unavailable…) drawn from made-up
// data. Needs a debug build whose popup.js ends with `globalThis.__T = { S, renderPanel, NETS }` (ECRIN_ROOT = its folder).
// TAG, LANG2=fr, THEME=light|dark|ecrin, OUT.
const O=require('./onboard.js'),TAG=process.env.TAG||'m',OUT=(process.env.OUT||'.')+'/';
const store={...O.store,theme:process.env.THEME||'ecrin'};
const src=require('fs').readFileSync(__dirname+'/vt.js','utf8'),check=eval('('+src.match(/const check=\(\)=>p\.evaluate\(([\s\S]*?)\);\n const open/)[1]+')');
const SIZES=[[320,568],[360,600],[375,667],[390,844],[430,932]];
require('./h.js')(store,async h=>{const p=h.p;await O.onboard(h);console.log(TAG,'home',!!(await p.$('.home')));
 if(process.env.LANG2)await p.evaluate(l=>Object.defineProperty(__T.S,'lang',{get:()=>l,set(){}}),process.env.LANG2);
 const put=st=>p.evaluate(st=>{const {S,renderPanel}=__T,now=Math.floor(Date.now()/1000),me='0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',B=1e9;
  const w=(id,n,left,dest=me,dl=86400)=>({id,amount:n,dest,readyAt:now+left});
  const roles=o=>({watcher:me,rescueKey:'0x1',heir:null,inactivity:0,claimReadyAt:0,rescueReadyAt:0,lastActive:now,...o});
  const R=(k,o={},ro,usdc)=>({k,ok:true,b:{native:0.3*B,usdc:0},v:{v2:!!ro,roles:ro||null,main:{balance:1.36*B,withdrawDelay:86400,ruleDelay:86400,dailyLimit:null,lockedUntil:null,withdrawals:[],trusted:[],changes:[],...o},usdc:{balance:500e6,withdrawals:[],...usdc}}});
  let all,act=[],people=[],resc=[],ups=[];const D=86400;
  const hist=[{t:'withdraw',k:'eth',a:'native',n:.1*B,at:(now-60000)*1000},{t:'cancel',k:'eth',a:'usdc',n:100e6,at:(now-1.2*D)*1000},{t:'protect',k:'eth',a:'usdc',n:500e6,at:(now-9*D)*1000},{t:'protect',k:'eth',a:'native',n:1.2*B,at:(now-11*D)*1000},{t:'vault',k:'eth',at:(now-12*D)*1000}];act=hist;
  switch(st){
   case'asked':all=[R('eth',{withdrawals:[w(1,.1*B,D-60000)],trusted:['a','b'],dailyLimit:.5*B},roles())];break;
   case'frozen':all=[R('eth',{lockedUntil:now+3*D},roles())];break;
   case'frozen2':all=[R('eth',{lockedUntil:now+3*D},roles()),R('arb',{lockedUntil:now+2*D},roles())];break;
   case'rescueout':all=[R('eth',{},roles({rescueReadyAt:now+76000,rescueTo:'0x71F2000000000000000000000000000000bebe01'}))];break;
   case'rescuein':all=[R('eth',{},roles())];resc=[{k:'eth',from:'0x71F2000000000000000000000000000000bebe01',to:me,at:now+76000}];break;
   case'heir':all=[R('eth',{},roles({heir:me,inactivity:90*D,claimReadyAt:now+3*D}))];break;
   case'checkin':all=[R('eth',{},roles({heir:me,inactivity:90*D,lastActive:now-78*D}))];break;
   case'upgrading':all=[R('eth')];ups=[{k:'eth',owner:me,readyAt:now+76000}];break;
   case'upgrade':{const r=R('eth');r.v.v2avail=true;all=[r];break}
   case'multi':all=[R('eth',{withdrawals:[w(1,.1*B,8000)],trusted:['a']},roles()),R('arb',{withdrawDelay:3*D,dailyLimit:.5*B},null,{withdrawals:[w(2,120e6,-60,'0x8Dd2000000000000000000000000000000fbfb11')]}),R('base',{withdrawDelay:7*D})];people=[{k:'eth',owner:'0xD81a00000000000000000000000000000000729C',as:'watcher'},{k:'arb',owner:'0xC02b000000000000000000000000000000054A1a',as:'heir'}];break;
   case'big':all=[R('eth',{balance:4115226.337448559*B,withdrawals:[w(1,1234567.891234*B,8000,'0x8Dd2000000000000000000000000000000fbfb11')]},roles())];break;
   case'protected-now':all=[R('eth',{},roles())];act=[{t:'protect',k:'eth',a:'usdc',n:500e6,at:Date.now()},...hist];break;
   case'done':all=[R('eth',{},roles())];act=[{t:'cancel',k:'eth',a:'native',n:.1*B,w:{id:4,dest:me,at:now+8000},at:Date.now()-5000},{t:'release',k:'eth',a:'usdc',w:{id:5,n:120e6,dest:me,at:now-100},at:Date.now()-9000},...hist];break;
   case'stale':{const r=R('eth',{withdrawals:[w(1,.1*B,8000)]});all=[{k:'eth',ok:true,v:null,sv:r.v,b:r.b}];break}
   case'down':all=[{k:'eth',ok:false}];break;
   case'load':all=null;break;}
  const vals={all,vault:undefined,activity:act,people:{at:Date.now(),list:people},rescues:resc,upgrades:ups,allWait:st==='load'?new Set(['eth']):new Set(),allSlow:new Set()};
  for(const k in vals)Object.defineProperty(S,k,{configurable:true,get:()=>vals[k],set(){}});
  S.vtOpen=st==='multi'?{hist:true}:{};S.vtTile=null;
  if(S.panel?.p!=='vault')document.querySelector('[data-act="tb-go"][data-p="vault"]')?.click();else renderPanel()
 },st);
 for(const st of (process.env.ONLY||'asked,frozen,frozen2,rescueout,rescuein,heir,checkin,upgrading,upgrade,multi,big,protected-now,done,stale,down,load').split(',')){
  await p.setViewportSize({width:390,height:844});await put(st);await h.W(st==='asked'?2600:350);const bad=[];
  for(const [w,H] of SIZES){await p.setViewportSize({width:w,height:H});await h.W(120);const c=await p.evaluate(check);if(c.length)bad.push(w+': '+c.join(' | '));}
  await p.evaluate(()=>{const s=document.querySelector('#panel .pane');s.style.scrollBehavior='auto';s.scrollTop=0});
  const H=await p.evaluate(()=>document.querySelector('#panel .vt').offsetHeight);await p.setViewportSize({width:390,height:Math.max(844,Math.min(1700,H))});await p.evaluate(()=>{document.querySelector('#panel .vt-stage')?.style.setProperty('height','332px')});await h.W(200);
  await p.screenshot({path:`${OUT}${TAG}-${st}.png`});console.log('CHECK',TAG,st,bad.length?bad.join(' // '):'ok');}
 if(process.env.LANG2)for(const st of ['asked','frozen','frozen2','rescueout','rescuein','heir','checkin','upgrading','upgrade','multi','protected-now','done','down']){await put(st);await h.W(150);console.log('TEXT',st,(await p.evaluate(()=>document.querySelector('#panel .vt').innerText)).replace(/\n+/g,' | ').slice(0,st==='multi'?2000:520));}
});
