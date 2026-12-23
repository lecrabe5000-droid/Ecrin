const paths={send:'M5 19 19 5M6 5h13v13',receive:'M19 5 5 19m13 0H5V6',swap:'M3 8h17l-4-4m5 12H4l4 4',protect:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M9 12l2 2 4-5',eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',closed:'M3 3l18 18M3 12q5 8 12 6M3 12l4-5M11 5q7 0 11 7l-3 4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',wallet:'M19 6V4L5 6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h15V7H5M21 11h-6v5h6z',safe:'M12 2 21 12 12 22 3 12z M12 8 15 12 12 16 9 12Z',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',drop:'M6 9l6 6 6-6',copy:'M8 8h12v13H8zM4 16H3V3h12v1',find:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',tune:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0M13 17a2 2 0 1 1 4 0 2 2 0 1 1-4 0',check:'M4 12l5 5L20 6',plus:'M12 4v16M4 12h16',alert:'M12 3 2 21h20zM12 10v4m0 3v.1',site:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q8 9 0 18-8-9 0-18',bell:'M4 17h16q-2-2-2-7a6 6 0 0 0-12 0q0 5-2 7M10 20q2 3 4 0',gear:'M9 4l1-2h4l1 2 2 1 2-.1 2 3.5-1.5 2v3l1.5 2-2 3.5-2-.1-2 1-1 2h-4l-1-2-2-1-2 .1-2-3.5 1.5-2v-3l-1.5-2L5 5l2 .1zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',x:'M6 6l12 12M18 6 6 18',list:'M4 6h16M4 12h16M4 18h10',user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21q0-7 8-7t8 7',bars:'M4 19v-7M10 19V5m6 14V9m5 10H2'}
const ico=(key,n=21)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const $=s=>document.querySelector(s),F=$('#frame'),ui=$('#ui'),scene=$('#scene'),device=$('#device')
let fr=false,light=false,k='',historyStack=[],anim
const T=(a,b)=>fr?b:a
const title=n=>names[n]?.[+fr]||n
const btn=(id,text=title(id),cls='',attr='')=>`<button class="${cls}" data-id="${id}" ${attr}>${text}</button>`
const ib=(id,ic,t)=>btn(id,ico(ic),'','aria-label="'+t+'"')
const pill=(id,t=title(id),cls='primary')=>btn(id,t,'pill '+cls)
const row=(id,t,ic,sub='',right=ico('next',16))=>btn(id,(ic?ico(ic,19):'')+'<span class="grow">'+t+(sub?'<small>'+sub+'</small>':'')+'</span>'+right,'item')
const audit=()=>'<div class="audit">'+T('Early access · Not audited','Accès anticipé · Non audité')+'</div>'
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const note=t=>$('#note').textContent=t
function layout(dir='',scroll=0){
 const [w,h]=device.value.split(' × ')
 F.style.setProperty('--w',w+'px');F.style.setProperty('--h',h+'px')
 F.className=(light?'light ':'')+(+w===360?'small ':'')+(+h===640?'short':'')
 document.documentElement.lang=fr?'fr':'en'
 $('#lang').textContent=fr?'EN':'FR';$('#theme').textContent=light?T('Dark','Sombre'):T('Light','Clair')
 scene.innerHTML=Object.keys(names).map(i=>'<option value="'+i+'">'+title(i)+'</option>').join('')
 scene.value=k
 anim?.cancel()
 paint()
 const m=$('main')
 m.scrollTop=scroll
 if(dir){m.focus({preventScroll:true});if(!reduce())anim=m.animate([{transform:'translateY('+(dir==='back'?-4:6)+'px)',opacity:.45},{transform:'none',opacity:1}],{duration:dir==='back'?200:240,easing:'cubic-bezier(.2,.75,.2,1)'})}
}
function enter(next){historyStack.push([k,$('main').scrollTop]);k=next;layout('open')}
function back(){const [n,y]=historyStack.pop()||[Object.keys(names)[0],0];k=n;layout('back',y)}
function redraw(){layout('',$('main')?.scrollTop||0)}
scene.onchange=()=>reset(scene.value)
device.onchange=()=>redraw()
$('#lang').onclick=()=>{fr=!fr;redraw()}
$('#theme').onclick=()=>{light=!light;redraw()}
ui.onclick=e=>{const b=e.target.closest('button');if(b)act(b.dataset.id)}
document.onkeydown=e=>{if(e.key==='Escape')act('back')}
const names={home:['Home','Accueil'],mainnet:['Home · Mainnet','Accueil · Réseau principal'],normal:['Safe · At rest','Safe · Au repos'],waiting:['Waiting','En attente'],ready:['Ready to release','Prêt à libérer'],protected:['Just protected','Ajout confirmé'],frozen:['Frozen','Gelé'],many:['Several withdrawals','Plusieurs retraits'],empty:['Empty','Vide'],loading:['Loading','Chargement'],unavailable:['Balance unavailable','Solde indisponible']}
const GFX={"eth": "<svg viewBox=\"0 0 32 32\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"16\" cy=\"16\" r=\"16\" fill=\"#627EEA\"></circle><path d=\"M16 4.5v8.6l7.3 3.3z\" fill=\"#fff\" fill-opacity=\".6\"></path><path d=\"M16 4.5L8.7 16.4l7.3-3.3z\" fill=\"#fff\"></path><path d=\"M16 21.9v5.6l7.3-10.1z\" fill=\"#fff\" fill-opacity=\".6\"></path><path d=\"M16 27.5v-5.6l-7.3-4.5z\" fill=\"#fff\"></path><path d=\"M16 20.6l7.3-4.2-7.3-3.3z\" fill=\"#fff\" fill-opacity=\".2\"></path><path d=\"M8.7 16.4l7.3 4.2v-7.5z\" fill=\"#fff\" fill-opacity=\".6\"></path></svg>", "usdc": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\"><circle cx=\"16\" cy=\"16\" r=\"16\" fill=\"#2775CA\"></circle><g fill=\"none\" stroke=\"#fff\" stroke-linecap=\"round\"><path stroke-width=\"1.7\" d=\"M12.6 7.4a9.4 9.4 0 0 0 0 17.2M19.4 7.4a9.4 9.4 0 0 1 0 17.2\"></path><path stroke-width=\"1.9\" d=\"M16 8.6v14.8M19.3 12.6c-.4-1.3-1.6-2.1-3.3-2.1-1.9 0-3.3 1-3.3 2.5 0 3.6 6.8 2 6.8 5.9 0 1.6-1.5 2.7-3.5 2.7-1.9 0-3.3-.9-3.7-2.4\"></path></g></svg>", "sol": "<svg viewBox=\"0 0 32 32\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"ecrin-solg\" x1=\"30\" y1=\"300\" x2=\"370\" y2=\"10\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#9945FF\"></stop><stop offset=\".5\" stop-color=\"#5497D5\"></stop><stop offset=\"1\" stop-color=\"#19FB9B\"></stop></linearGradient></defs><circle cx=\"16\" cy=\"16\" r=\"16\" fill=\"#000\"></circle><g transform=\"translate(7 8.9) scale(.04526 .04556)\"><path fill=\"url(#ecrin-solg)\" d=\"M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1zM64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1zM333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1z\"></path></g></svg>", "sui": "<svg xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" viewBox=\"0 0 24 24\"><g clip-path=\"url(#SUI__a)\"><path fill=\"#4BA2FF\" d=\"M24 0H0v24h24z\"></path><path fill=\"#fff\" d=\"M15.67 10.674a4.84 4.84 0 0 1 1.021 2.983 4.86 4.86 0 0 1-1.05 3.021l-.056.07-.014-.094a5 5 0 0 0-.047-.23c-.33-1.473-1.393-2.739-3.152-3.764-1.186-.687-1.868-1.515-2.047-2.457a3.6 3.6 0 0 1 .14-1.75c.135-.44.343-.854.617-1.223l.687-.857a.295.295 0 0 1 .461 0zm1.082-.856L12.17 4.082a.215.215 0 0 0-.263-.06.2.2 0 0 0-.075.06l-4.584 5.74-.014.014a6.3 6.3 0 0 0-1.35 3.915C5.883 17.201 8.62 20 12 20s6.117-2.8 6.117-6.249a6.3 6.3 0 0 0-1.35-3.915zm-8.408.837.41-.513.013.094.033.226c.268 1.426 1.214 2.612 2.8 3.53 1.379.804 2.178 1.726 2.409 2.738.094.423.113.837.07 1.2v.023l-.018.01c-.64.32-1.346.485-2.061.484-2.588 0-4.691-2.145-4.691-4.79a4.83 4.83 0 0 1 1.035-3.002\"></path></g><defs><clipPath id=\"SUI__a\"><path fill=\"#fff\" d=\"M0 0h24v24H0z\"></path></clipPath></defs></svg>", "btc": "<svg viewBox=\"0 0 64 64\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"32\" cy=\"32\" r=\"32\" fill=\"#F7931A\"></circle><path d=\"M46.11 27.441c.636-4.258-2.606-6.547-7.039-8.074l1.438-5.768-3.512-.875-1.4 5.616c-.922-.23-1.87-.447-2.812-.662l1.41-5.653-3.509-.875-1.439 5.766c-.764-.174-1.514-.346-2.242-.527l.004-.018-4.842-1.209-.934 3.75s2.605.597 2.55.634c1.422.355 1.68 1.296 1.636 2.042l-1.638 6.571c.098.025.225.061.365.117l-.37-.092-2.297 9.205c-.174.432-.615 1.08-1.609.834.035.051-2.552-.637-2.552-.637l-1.743 4.019 4.57 1.139c.85.213 1.683.436 2.502.646l-1.453 5.835 3.507.875 1.44-5.772c.957.26 1.887.5 2.797.726L27.504 50.8l3.511.875 1.453-5.823c5.987 1.133 10.49.676 12.384-4.739 1.527-4.36-.075-6.875-3.226-8.515 2.294-.531 4.022-2.04 4.483-5.157zM38.087 38.69c-1.086 4.36-8.426 2.004-10.807 1.412l1.928-7.729c2.38.594 10.011 1.77 8.88 6.317zm1.085-11.312c-.99 3.966-7.1 1.951-9.083 1.457l1.748-7.01c1.983.494 8.367 1.416 7.335 5.553z\" fill=\"#fff\"></path></svg>", "base": "<svg viewBox=\"0 0 32 32\"><circle cx=\"16\" cy=\"16\" r=\"16\" fill=\"#1256fb\"/><path fill=\"white\" d=\"M6 15a10 10 0 1 1 0 2h12v-2z\"/></svg>"}
const stone=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" fill="none" aria-hidden="true">
 <defs>
  <linearGradient id="rim" x1=".12" y1="0" x2=".84" y2="1">
   <stop stop-color="#7b99ef"/><stop offset=".23" stop-color="#f8ffff"/>
   <stop offset=".46" stop-color="#a5c6ff"/><stop offset=".65" stop-color="#567be1"/>
   <stop offset=".86" stop-color="#dcefff"/><stop offset="1" stop-color="#859aff"/>
  </linearGradient>
  <linearGradient id="edge" x1=".9" y1="0" x2=".1" y2="1">
   <stop stop-color="#ffffff"/><stop offset=".31" stop-color="#638bff"/>
   <stop offset=".63" stop-color="#d8f0ff"/><stop offset="1" stop-color="#4561c9"/>
  </linearGradient>
  <linearGradient id="core" x1=".24" y1="0" x2=".68" y2="1">
   <stop stop-color="#efffff"/><stop offset=".29" stop-color="#9dcaff"/>
   <stop offset=".61" stop-color="#487aff"/><stop offset="1" stop-color="#233ed0"/>
  </linearGradient>
  <radialGradient id="aura">
   <stop stop-color="#558bff" stop-opacity=".44"/><stop offset="1" stop-color="#356aff" stop-opacity="0"/>
  </radialGradient>
 </defs>
 <circle cx="90" cy="90" r="90" fill="url(#aura)"/>
 <g stroke-linejoin="round">
  <path d="M90 15 154 90 90 165 26 90Z" stroke="url(#edge)" stroke-width="9"/>
  <path d="M90 15 154 90 90 165 26 90Z" stroke="url(#rim)" stroke-width="6"/>
  <path d="M90 51 123 90 90 129 57 90Z" fill="url(#core)" stroke="url(#edge)" stroke-width="1.5"/>
 </g>
 <path d="M90 52 72 80 90 128 58 90Z" fill="#e1ffff" opacity=".32"/>
 <path d="M90 52 122 90 90 128 108 100Z" fill="#193bab" opacity=".32"/>
 <path d="M58 90 90 52 72 80Z" fill="white" opacity=".25"/>
 <path d="M90 52 108 100 122 90Z" fill="#bcdcff" opacity=".3"/>
</svg>
`
let hidden=false,total=3059.93,step=true,tab=false,last,until,selAccount=1
const format=(v,d=2)=>v.toLocaleString(fr?'fr-CA':'en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const cash=v=>hidden?'••••':fr?format(v)+' $':'$'+format(v)
const asset=(ic)=>'<span class="coin">'+GFX[ic]+'</span>'
const mark='<span class="mark"><svg viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M12 1 21.4 12 12 23 2.6 12Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.9" fill="none"/><path d="M12 7.4 16 12 12 16.6 8 12Z"/></svg></span>'
const holdings=[['eth','Ethereum',.49,3400,'#8c8cff'],['usdc','USD Coin',.26,1,'#2f8bff'],['btc','Bitcoin',.15,95000,'#f7931a'],['sol','Solana',.10,170,'#c46bff']]
const eye=()=>ib('eye',hidden?'closed':'eye',T('Balance privacy','Confidentialité'))
function number(intro=false){
 const e=$('.number');if(!e)return
 const next=cash(total),separator=next.lastIndexOf(fr?',':'.')
 e.innerHTML=Array.from(next,(c,j)=>'<span class="'+(c==='$'?'currency':separator>=0&&j>=separator?'cents':'')+'">'+c+'</span>').join('')
 e.setAttribute('aria-label',next)
 e.style.fontSize=''
 const basis=parseFloat(getComputedStyle(e).fontSize)
 let width=[...e.children].reduce((a,x)=>a+x.getBoundingClientRect().width,0)
 if(width>e.clientWidth-4)e.style.fontSize=Math.floor(basis*(e.clientWidth-5)/width)+'px'
 if(!reduce()&&!hidden&&(intro||last!==undefined)){
  Array.from(e.children).forEach((el,j)=>{
   const prior=last?.at(j-next.length)
   if(!intro&&(prior===next[j]||!/[0-9]/.test(next[j])))return
   el.animate([{transform:'translateY(.32em)',opacity:0},{transform:'none',opacity:1}],{duration:intro?340:200,delay:intro?j*16:0,easing:'cubic-bezier(.2,.75,.2,1)'})
  })
 }
 last=next
}
function list(){
 if(!total)return '<p class="section">'+T('No assets yet','Aucun actif')+'</p>'
 return holdings.map(([ic,n,f,p])=>'<div class="row holding">'+asset(ic)+'<div class="grow"><b>'+n+'</b><small>'+(k==='mainnet'?T('Mainnet','Réseau principal'):T('Testnet','Réseau test'))+'</small></div><div><b>'+cash(total*f)+'</b><small>'+(hidden?'••••':format(total*f/p,p===1?2:5)+' '+ic.toUpperCase())+'</small></div></div>').join('')
}
function home(){
 const split=(n,f,icon='')=>btn(n,'<span>'+icon+n+'</span><b>'+cash(f)+'</b>')
 const protectedValue=Math.round(total*36)/100
 return `<div class="center hero portfolio">${k==='home'?'<span class="test">TESTNET</span>':''}
 <div class="row eyeline"><span class="label">${T('Net worth','Valeur totale')}</span>${eye()}</div>
 <div class="number" role="img"></div>
 <div class="line ${!total||hidden?'flat':''}" aria-hidden="true">${!total||hidden?'':holdings.map(([i,n,f,p,c])=>'<i style="flex:'+f+';background:'+c+'"></i>').join('')}</div>
 <div class="row gain">${hidden?'••••':total?'<span class="green">+'+cash(total*.02)+' &nbsp; (+'+format(2.04)+'%)</span>':'—'}<small>${T('1W','1 sem.')}</small></div>
 <div class="dots" aria-label="1 / 3"><i></i><i></i><i></i></div></div>
 <div class="split">${split('Wallet',total-protectedValue)}<i></i>${split('Safe',protectedValue,ico('lock',13))}</div>
 <div class="action">${['send','receive','swap','protect'].map((i,j)=>btn(i,'<i>'+ico(i,20)+'</i>'+T(['Send','Receive','Swap','Protect'][j],['Envoyer','Recevoir','Échanger','Protéger'][j]))).join('')}</div>
 ${step?'<div class="row next"><div class="counter">1/3</div><div class="grow"><div class="label">'+T('Next step','Prochaine étape')+'</div><b>'+T('Protect some in your Safe','Placez des fonds dans le Safe')+'</b></div>'+ib('dismiss','x',T('Dismiss','Fermer'))+'</div>':''}
 <div class="row tabs">${btn('tokens',T('Tokens','Jetons'),tab?'':'sel')+btn('activity',T('Activity','Activité'),tab?'sel':'')}</div>
 ${tab?'<p class="section">'+T('No activity yet','Aucune activité')+'</p>':list()}`
}
function jewel(){
 let state=k==='many'?'waiting':k
 const wait=state==='waiting',icon=({protected:'check',frozen:'lock'})[state]
 const ring='<svg viewBox="0 0 180 180" aria-hidden="true"><path class="track" d="M90 4L162 90 90 176 18 90Z"/><path class="arc" pathLength="100" stroke-dasharray="100" d="M90 4L162 90 90 176 18 90Z"/></svg>'
 return '<div class="jewel '+state+'">'+stone+(wait||icon||state==='ready'?ring:'')+(icon?'<span class="stamp">'+ico(icon,18)+'</span>':'')+'</div>'
}
function request(i){
 const ready=k==='ready'||(k==='many'&&i===0&&until<=Date.now())
 return `<div class="request"><div class="row">${asset(i===1?'usdc':'eth')}<div class="grow"><b>${hidden?'••••':i===1?'100 USDC':format(i===0?.1:.02,2)+' ETH'}</b><small>${T('To your Wallet','Vers votre Wallet')}</small></div><span class="${ready?'complete':'gold'}">${ready?T('Ready','Prêt'):'<time data-n="'+i+'"></time>'}</span></div>
 ${ready?'<p class="wait">'+T('It stays in your Safe until you release it.','Les fonds restent dans le Safe jusqu’à la libération.')+'</p>':''}
 <div class="buttons">${pill('cancel',T('Cancel','Annuler'),'')}${ready?pill('release',T('Release','Libérer'),'primary release'):''}</div></div>`
}
function safe(){
 const wait=['waiting','ready','many'].includes(k),fail=k==='unavailable',load=k==='loading',empty=k==='empty',frozen=k==='frozen'
 const info=({ready:title(k),protected:T('Added to Safe','Ajout au Safe confirmé'),frozen:T('Frozen until 12 Jan 2027','Gelé jusqu’au 12 janv. 2027'),many:T('3 withdrawals waiting','3 retraits en attente'),empty:T('No funds in your Safe','Votre Safe est vide'),loading:T('Checking balance…','Vérification du solde…'),unavailable:T('Try again','Réessayer')})[k]||T('24 h withdrawal delay','Délai de retrait de 24 h')
 const secondary=k==='ready'||(k==='many'&&until<=Date.now())
 const controls='<div class="buttons">'+pill('protect',ico('protect',18)+T('Protect','Protéger'),secondary?'':'primary')+(empty||frozen?'':pill('withdraw',ico('receive',18)+T('Withdraw','Retirer'),''))+'</div>'
 return `<div class="hero safe center">${jewel()}<span class="label">${T('In your Safe','Dans le Safe')}</span>
 ${load?'<div class="skel"></div>':fail?'<h2>'+title(k)+'</h2>':'<div class="number" role="img"></div>'}
 ${fail?pill('retry',info,'primary retry'): '<div class="row state '+(k==='protected'?'green':k==='waiting'||k==='many'?'gold':'')+'">'+ico(frozen?'lock':k==='protected'?'check':'clock',16)+(k==='waiting'?'<span id="when"></span>':info)+'</div>'}</div>
 ${load||fail?'':(wait?Array.from({length:k==='many'?3:1},(_,i)=>request(i)).join(''):'')+(frozen?pill('rules',T('View rules','Voir les règles'),'primary wide'):controls)
 +'<div class="pair section"><h3>'+T('Assets','Actifs')+'</h3><small>'+T('All networks','Tous les réseaux')+'</small></div>'+list()+row('rules',T('Protection','Protection'),'protect')+row('history',T('History','Historique'),'clock')}`
}
function tick(){
 const t=Math.ceil((until-Date.now())/1000)
 if(t<=0&&k==='waiting'){k='ready';redraw();return}
 const label=$('#when')
 if(label){
  const mins=Math.ceil(t/60),hours=Math.floor(mins/60)
  const time=t<60?T('under a minute','moins d’une minute'):(hours?hours+' h ':'')+(mins%60?mins%60+' min':'')
  const who=hidden?'':format(.10)+' ETH '
  const str=who+(hidden?T('Ready in ','Disponible dans '):T('ready in ','disponible dans '))+time
  if(label.textContent!==str)label.textContent=str
 }
 if(t<=0&&k==='many'&&!$('.release')){redraw();return}
 const arc=$('.waiting .arc');if(arc)arc.setAttribute('stroke-dashoffset',100*Math.max(t,0)/86400)
 document.querySelectorAll('time').forEach(e=>{const x=t+Number(e.dataset.n)*10800;if(x<=0){e.textContent=T('Ready','Prêt');return}e.textContent=[Math.floor(x/3600),Math.floor(x/60)%60,x%60].map(j=>String(j).padStart(2,'0')).join(':')})
}
function paint(){
 const h=['home','mainnet'].includes(k)
 const head=h?btn('account',mark+T('Account 1','Compte 1')+ico('drop',14),'acc')+'<div class="right">'+ib('network','site',T('Networks','Réseaux'))+ib('settings','gear',T('Settings','Réglages'))+'</div>':ib('back','back',T('Back','Retour'))+'<h1 class="normal">Safe</h1>'+eye()
 const nav='<nav>'+['Wallet',T('Swap','Échanger'),'Safe',T('Search','Chercher')].map((n,j)=>btn(['home','swap','Safe','find'][j],(j?ico(['','swap','lock','find'][j]):mark)+(j===0?n:''),j===0?'on':'','aria-label="'+n+'"')).join('')+'</nav>'
 ui.innerHTML='<header>'+head+(h?'<span class="pinnedEye">'+eye()+'</span>':'')+'<b class="compact"></b></header><main tabindex="-1">'+(h?home():safe())+'</main>'+(h?nav:audit())
 last=undefined;number(!!intro);intro=false;tick()
 const m=$('main'),v=$('.number'),top=$('header')
 m.onscroll=()=>{top.classList.toggle('scrolled',!!v&&v.getBoundingClientRect().bottom<top.getBoundingClientRect().bottom);$('.compact').textContent=cash(total)}
 note(T('Design study · Sample data · Only the top section changes','Étude visuelle · Données fictives · Seul le haut change'))
}
let intro=true
function reset(i){
 k=i;step=true;tab=false;until=Date.now()+8040000;intro=true;historyStack=[]
 total=k==='empty'?0:Number($('#amount').value);if(!total&&!['home','mainnet','loading','unavailable'].includes(k))k='empty';layout()
}
function act(id){
 if(id==='back'||id==='Wallet'||id==='home'){reset('home');return}
 if(id==='Safe'){total=Math.round(total*36)/100;k=total?'normal':'empty';intro=true;layout('open');return}
 if(id==='eye'){hidden=!hidden;redraw();return}
 if(id==='rules'&&k==='frozen'){note(T('Sample freeze ends 12 January 2027. Withdrawals are paused until then.','Fin du gel le 12 janvier 2027. Les retraits sont suspendus jusque-là.'));return}
 if(id==='retry'){reset('normal');return}
 if(id==='dismiss'){step=false;redraw();return}
 if(['tokens','activity'].includes(id)){tab=id==='activity';redraw();return}
 note(T('Context only · No action taken','Aperçu uniquement · Aucune action'))
}
$('#amount').onchange=()=>{hidden=false;reset(k==='empty'?'normal':k)}
$('#roll').onclick=()=>{if(!$('.number')||k==='empty'||hidden)return
 const y=$('main').scrollTop,prev=cash(total)
 total=(Math.round(total*100)+1)/100
 const keep=$('.number'),next=cash(total)
 if(prev.length!==next.length){layout('',y);last=prev;number();return}
 const temp=document.createElement('template')
 temp.innerHTML=['home','mainnet'].includes(k)?home():safe()
 for(const selector of ['.split','.gain','.holding']){
  const nodes=temp.content.querySelectorAll(selector)
  ui.querySelectorAll(selector).forEach((old,j)=>{if(nodes[j])old.replaceWith(nodes[j])})
 }
 keep.setAttribute('aria-label',next)
 $('.compact').textContent=next
 Array.from(keep.children).forEach((el,j)=>{
  if(prev[j]===next[j])return
  el.getAnimations().forEach(a=>a.cancel());el.textContent=next[j]
  if(!reduce())el.animate([{transform:'translateY(.32em)',opacity:0},{transform:'none',opacity:1}],{duration:200,easing:'cubic-bezier(.2,.75,.2,1)'})
 })
 last=next}
reset('home');setInterval(tick,1000)
