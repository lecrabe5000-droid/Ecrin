const $ = id => document.getElementById(id)
let fr = location.hash==='#fr' || new URLSearchParams(location.search).get('lang')==='fr'
let chapter=0, tab=0, hours=24, cancelled=false, confirming=false
let rule=0
let until=Date.now()+66240000
const T=(en,ca)=>fr?ca:en
const mark=`<svg viewBox="0 0 32 32" aria-hidden="true"><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="currentColor"/></svg>`
const paths={arrow:'M4 12h16m-7-7 7 7-7 7',out:'M5 19 19 5M6 5h13v13',demo:'M8 3h8M10 3v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3M8 14h8',clock:'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',back:'M20 12H4m7 7-7-7 7-7',menu:'M3 9h18M3 15h18',close:'M5 5l14 14M5 19 19 5',check:'M4 12l5 5L20 6',bell:'M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3zM10 20h4',down:'M12 3v18M5 14l7 7 7-7',plus:'M5 12h14M12 5v14',lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',screen:'M2 4h20v13H2zM8 21h8M12 17v4',mobile:'M6 2H18V22H6zM11 19h2',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20'}
const platforms={apple:'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.7c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1-2.8-4.1zM13.9 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.5 2.9-1.3z"/></svg>',chrome:'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 8.4h8.6M8.9 13.8 4.6 6.4M15.1 13.8l-4.3 7.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'}
const ic=k=>platforms[k]||`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const logo=()=>`<a href="#top" class="logo"><i>${mark}</i>Ecrin</a>`
const notice=()=>T('Public beta · Code not audited','Bêta publique · Code non audité')
const get=()=>T('Get Ecrin','Obtenir Ecrin')
const media=window.previewMedia
const shot=n=> media?.shots[(fr?'fr':'en')+n] || '../../store/screenshots/ios-6.9/'+(fr?'fr':'en')+'/'+n+'.png'
const frame=(n,size='hi')=>media?.[size][n] || '../../app/preview/seat4/'+size+'/f-'+String(n).padStart(3,'0')+'.webp'
const still=matchMedia('(prefers-reduced-motion: reduce)')
const stops=[0,50,86,100]
let target=0, position=0, raf=0, last=0
// All frames are native 960px. Keep a short decoded window around the playhead.
const cache=new Map()
function loadFrame(i){
 if(cache.has(i))return cache.get(i)
 const img=new Image()
 cache.set(i,img)
 img.src=frame(i)
 img.decode().then(()=>{if(Math.round(position)===i)requestPaint()}).catch(()=>{})
 return img
}
function warmFilm(){
 if(still.matches)return
 const n=Math.round(position), direction=target>=position?1:-1
 for(let offset=0;offset<=14;offset++) {
  const i=n+direction*offset
  if(i>=0&&i<=100)loadFrame(i)
 }
 for(const i of cache.keys())if(Math.abs(i-n)>17)cache.delete(i)
}
let drawn=-1,previousCanvas
function paint(now){
 raf=0
 const delta=Math.min(25,now-last)
 last=now
 const gap=target-position
 // Limit the speed of fast wheel gestures and ease into each resting frame.
 const step=Math.min(delta*.085,Math.abs(gap)*(1-Math.exp(-delta/105)))
 position=still.matches||Math.abs(gap)<.04?target:position+Math.sign(gap)*step
 const n=Math.round(position), canvas=$('reel')
 if(canvas&&(n!==drawn||canvas!==previousCanvas)){
  const img=loadFrame(n)
  if(img.complete&&img.naturalWidth){
   const ctx=canvas.getContext('2d')
   ctx.clearRect(0,0,960,960)
   ctx.drawImage(img,0,0)
   drawn=n
   previousCanvas=canvas
   warmFilm()
  }
 }
 if(position!==target)requestPaint()
}
function requestPaint(){if(!raf)raf=requestAnimationFrame(paint)}
function seek(n){
 if(target!==n&&Math.sign(n-position)!==Math.sign(target-position)){
  target=n
  warmFilm()
 }
 target=n
 requestPaint()
}
const coin=k=>`<i class="coin" aria-hidden="true">${coins[k]}</i>`
const ticker=()=>`<span class="timer"></span>`
const addr='<span class="address"><b>0x7A</b>92…<b>8F21</b></span>'
const site='https://ecrinprotocol.app'
const tabs=()=>[T('Wallet','Portefeuille'),'Safe',T('Activity','Activité')]
const chapters=()=>[
 [T('Set the delay','Fixez le délai'),T('Give yourself time.','Donnez-vous du temps.'),T('You choose how long a withdrawal to a new address waits. In this example, it’s 24 hours.','Vous choisissez le délai de retrait vers une nouvelle adresse. Ici, il est de 24 heures.')],
 [T('Get an alert','Recevez une alerte'),T('See what’s leaving.','Voyez ce qui va sortir.'),T('Turn on alerts to see a withdrawal request on your phone. Check the amount, network and destination.','Activez les alertes pour voir les demandes de retrait sur votre téléphone. Vérifiez le montant, le réseau et la destination.')],
 [T('Cancel','Annulez'),T('Changed your mind?','Vous avez changé d’avis?'),T('Cancel the withdrawal while it waits. Once confirmed, the funds stay in your Safe.','Annulez le retrait pendant le délai. Une fois l’annulation confirmée, les fonds restent dans votre Safe.')],
 [T('Your rules','Vos règles'),T('Your rules hold.','Vos règles s’appliquent.'),T('Tighten a rule and it applies right away. Loosen it and the change has to wait. Even Ecrin can’t skip the delay.','Une règle plus stricte s’applique immédiatement. Pour l’assouplir, il faut attendre. Même Ecrin ne peut pas sauter le délai.')]
]
function accordion(rows){
 return rows.map(([q,a])=>`<details><summary>${q}${ic('plus')}</summary><p>${a}</p></details>`).join('')
}
function render(){
 document.documentElement.lang=fr?'fr-CA':'en'
 const nav=[['story',T('How it works','Fonctionnement')],['wallet',T('The wallet','Portefeuille')],['security',T('Security','Sécurité')],['faq','FAQ']]
 const networks={eth:'Ethereum',base:'Base',arb:'Arbitrum',op:'Optimism',pol:'Polygon',bnb:'BNB Chain',avax:'Avalanche',hype:'HyperEVM',sol:'Solana',sui:'Sui',tron:'Tron',btc:'Bitcoin',xrp:'XRP'}
 $('page').innerHTML=`
 <header><div class="wrap bar">${logo()}<nav id="nav">${nav.map(([id,label])=>`<a href="#${id}">${label}</a>`).join('')}</nav>
 <div class="tools"><button id="lang" lang="${fr?'en':'fr'}">${fr?'EN':'FR'}</button><button class="pill small" data-get>${get()}${mark}</button>
 <button id="menu" aria-label="Menu" aria-expanded="false" aria-controls="nav">${ic('menu')}</button></div></div></header>
 <main>
 <section id="top"><div class="wrap hero">
 <div class="intro">
 <div class="over"><i></i>${T('Wallet + Safe','Portefeuille + Safe')}</div>
 <h1>${T('Crypto has no<br>undo button.<br><em>Ecrin adds one.</em>','La crypto n’a pas<br>de bouton Annuler.<br><em>Ecrin en ajoute un.</em>')}</h1>
 <p>${T('A wallet for everyday use. A Safe for the rest. Choose how long withdrawals wait and cancel them before they leave.','Un portefeuille pour le quotidien. Un Safe pour le reste. Choisissez le délai de retrait et annulez un retrait avant son départ.')}</p>
 <div class="buttons"><button class="pill blue" data-get>${get()}${mark}</button><a href="#try" class="pill ghost">${T('Try the Safe','Essayer le Safe')}</a></div>
 <small>${notice()}</small></div>
 <div class="sculpture" aria-hidden="true"><div class="floater"><img class="safe" alt="" src="${frame(86,'xl')}"></div></div>
 </div><div class="wrap below"><a href="#story">${ic('down')}${T('Discover the Safe','Découvrir le Safe')}</a><span>${T('You hold the keys','Vous gardez vos clés')}</span></div></section>
 <section class="night" id="story"><div class="cinema"><div class="wrap story">
 <div class="storycopy"><div class="over">Ecrin Safe <span id="count"></span></div><div id="script"></div>
 </div>
 <div id="stage"><canvas id="reel" width="960" height="960" aria-hidden="true"></canvas><div id="caption"></div></div><div id="chapters">${chapters().map(([label],i)=>`<button data-ch="${i}"><span>0${i+1}</span>${label}</button>`).join('')}</div></div></div></section>
 <section id="wallet" class="sequence"><div class="wrap duo block pin"><div class="copy"><div class="over">01　 /　 ${T('The app','L’application')}</div><h2>${T('One Wallet.<br>One Safe.','Un portefeuille.<br>Un Safe.')}</h2><div class="switch">${tabs().map((v,i)=>`<button data-tab="${i}">${v}</button>`).join('')}</div><p id="tabnote"></p>
 <a class="link" href="${site}/wallet-demo/" target="_blank" rel="noopener">${T('Try the full wallet demo','Essayer la démo complète')}${ic('out')}</a></div>
 <div class="phones"><div class="storeShot" id="phone"></div></div></div></section>
 <section id="try"><div class="wrap duo block"><div class="copy"><div class="over"><i></i>${T('Interactive demo','Démo interactive')}</div>
 <h2>${T('Try the<br><em>undo button.</em>','Essayez le<br><em>bouton Annuler.</em>')}</h2>
 <p>${T('A withdrawal to a new address is waiting. Stop it before it leaves your Safe.','Un retrait vers une nouvelle adresse est en attente. Arrêtez-le avant que les fonds ne quittent votre Safe.')}</p>
 <small>${T('Simulated funds · No wallet needed','Fonds fictifs · Aucun portefeuille requis')}</small></div>
 <div id="receipt"></div></div></section>
 <section id="time" class="night sequence"><div class="wrap block duo pin">
 <div class="copy"><div class="over">02　 /　 ${T('A moment to pause','Un temps de réflexion')}</div><h2>${T('An urge can pass.<br><em>Give it time.</em>','Une envie peut passer.<br><em>Donnez-vous du temps.</em>')}</h2>
 <p>${T('Choose your delay on a calm day. If you start a withdrawal at 3 am and change your mind by morning, you can still cancel it.','Choisissez votre délai à tête reposée. Si vous demandez un retrait à 3 h et changez d’avis au réveil, vous pouvez encore l’annuler.')}</p>
 <div class="switch">${[24,72,168].map((v,i)=>`<button data-hours="${v}">${[T('24 hours','24 heures'),T('3 days','3 jours'),T('7 days','7 jours')][i]}</button>`).join('')}</div></div>
 <div id="clock" aria-live="polite"></div></div></section>
 <section id="protection"><div class="wrap duo block">
 <div class="copy"><div class="over">03　 /　 Protection</div><h2>${T('Your Safe.<br><em>Your rules.</em>','Votre Safe.<br><em>Vos règles.</em>')}</h2>
 <p>${T('Stricter rules apply right away. Looser rules have to wait. Try a change below.','Les règles plus strictes s’appliquent tout de suite. Les assouplir prend du temps. Essayez une modification.')}</p>
 <div class="topics">${examples().map(([name],i)=>`<button data-topic="${i}">${name}</button>`).join('')}</div></div>
 <div class="limit"><div class="row"><b></b><small>Simulation</small></div>
 <div class="limitValue"></div><div class="gauge" aria-hidden="true"></div>
 <div class="options"></div><div class="effect" aria-live="polite" aria-atomic="true"><b></b><p></p></div>
 </div></div></section>
 <section id="rescue" class="wrap research"><div class="keyart" aria-hidden="true">${rescuePaper()}</div>
 <div class="copy"><div class="over"><i></i>${T('In development · Testnet only','En développement · Réseau de test')}</div>
 <h2>${T('A rescue key<br>for your Safe.','Une clé de secours<br>pour votre Safe.')}</h2>
 <p>${T('We’re testing a rescue key designed to resist quantum attacks. If your wallet is stolen, the key starts a seven-day transfer of your Safe to a new wallet.','Nous testons une clé de secours conçue pour résister aux attaques quantiques. Si votre portefeuille est volé, la clé lance le transfert de votre Safe vers un nouveau portefeuille après un délai de sept jours.')}</p>
 <p>${T('Twelve words, kept on paper. They can’t open a wallet or send money.','Douze mots à garder sur papier. Ils ne permettent ni d’ouvrir un portefeuille ni d’envoyer des fonds.')}</p></div></section>
 <section class="wrap block networks"><div class="over">04　 /　 ${T('Networks','Réseaux')}</div><h2>${T('13 networks. One wallet.','13 réseaux. Un portefeuille.')}</h2><p>${T('Safe availability varies by network. Check in Ecrin before moving funds.','La disponibilité du Safe varie selon le réseau. Vérifiez dans Ecrin avant de transférer des fonds.')}</p>
 <div class="coins">${Object.entries(networks).map(([id,v])=>`<div>${coin(id)}${v}</div>`).join('')}</div></section>
 <section id="security" class="night"><div class="wrap block duo"><div class="copy"><div class="over">05　 /　 ${T('Security','Sécurité')}</div>
 <h2>${T('Your keys.<br>Always yours.','Vos clés.<br>Toujours à vous.')}</h2>
 <p>${T('Ecrin never holds your funds or your keys. The Safe’s rules are enforced on the blockchain.','Ecrin ne détient ni vos fonds ni vos clés. La chaîne de blocs applique les règles du Safe.')}</p>
 <a class="link" href="${site}/security">${T('Read about security','En savoir plus sur la sécurité')}${ic('out')}</a></div>
 <div class="trust"><h3>${T('Open source','Code source ouvert')}</h3><p>${T('You can read the code and see how the rules work.','Vous pouvez consulter le code et voir comment les règles fonctionnent.')}</p><a class="link" href="https://github.com/lecrabe5000-droid/Ecrin">GitHub ${ic('out')}</a>
 <h3>${notice()}</h3><p>${T('The Safe has not had an independent audit. Start with test coins or keep amounts small.','Le Safe n’a pas fait l’objet d’un audit indépendant. Commencez avec des jetons de test ou de petits montants.')}</p></div></div></section>
 <section id="faq" class="wrap block duo"><div class="copy"><h2>${T('Questions?','Des questions?')}</h2><a class="link" href="${site}/support">${T('Visit support','Obtenir de l’aide')}${ic('out')}</a></div>
 <div>${accordion([
 [T('Can I undo any transfer?','Puis-je annuler tous les transferts?'),T('No. You can cancel a Safe withdrawal while it waits. Wallet sends and instant transfers to trusted addresses don’t have that waiting period. Ecrin cannot reverse a completed transfer.','Non. Vous pouvez annuler un retrait du Safe pendant le délai. Les envois du portefeuille et les transferts instantanés aux adresses de confiance ne passent pas par cette attente. Ecrin ne peut pas inverser un transfert terminé.')],
 [T('What happens when the timer ends?','Que se passe-t-il à la fin du délai?'),T('Open Ecrin to review the withdrawal and release it when it’s eligible. The countdown itself does not send funds.','Ouvrez Ecrin pour vérifier le retrait et le libérer si les conditions sont remplies. Le décompte seul ne déclenche pas l’envoi.')],
 [T('What if someone gets my keys?','Et si quelqu’un obtient mes clés?'),T('Funds in the Wallet are at risk. A Safe withdrawal to a new address still has to wait. If you have access, check pending requests, cancel suspicious ones and review your freeze options.','Les fonds du portefeuille sont à risque. Un retrait du Safe vers une nouvelle adresse doit toujours attendre. Si vous avez accès au Safe, vérifiez les demandes, annulez les retraits suspects et consultez les options de gel.')],
 [T('Can I try Ecrin without funds?','Puis-je essayer Ecrin sans argent?'),T('Yes. Try the simulation here or open the full wallet demo. Both use pretend money. Testnet mode in the app uses test coins.','Oui. Essayez la simulation ici ou la démo du portefeuille. Les deux utilisent des fonds fictifs. Dans l’application, le mode Testnet utilise des jetons de test.')],
 [T('Is the rescue key available today?','La clé de secours est-elle disponible?'),T('Only on test networks. It is still in development and separate from the recovery phrase that opens your Wallet.','Uniquement sur les réseaux de test. Elle est en développement et reste distincte de la phrase de récupération qui ouvre votre portefeuille.')]])}</div></section>
 <section class="end"><div class="wrap block"><i>${mark}</i><h2>${T('Time to think twice.','Le temps de réfléchir.')}</h2><button class="pill white" data-get>${get()}${mark}</button><small>${notice()}</small></div></section></main>
 <footer class="wrap"><div>${logo()}<small>© 2026 Technologies Ecrin Inc. · Canada</small></div><div>${[['security',T('Security','Sécurité')],['support',T('Support','Aide')],['terms',T('Terms','Conditions')],['privacy',T('Privacy','Confidentialité')]].map(([k,v])=>`<a href="${site}/${k}">${v}</a>`).join('')}<button id="lang2">${fr?'English':'Français'}</button></div></footer>
 <dialog aria-labelledby="getheading" id="downloads"><div><button class="x" aria-label="${T('Close','Fermer')}">${ic('close')}</button><h3 id="getheading">${get()}</h3><small>${notice()}</small>
 ${[['apple',T('iPhone · TestFlight beta','iPhone · Bêta TestFlight'),'https://testflight.apple.com/join/mX13B43e'],['chrome',T('Chrome extension','Extension Chrome'),'https://chromewebstore.google.com/detail/ecrin-wallet/nmehcocofmbhkjgjhbhbnfmhcbjpcpbd'],['globe',T('Open the web wallet','Ouvrir le portefeuille web'),site+'/app'],['demo',T('Explore with demo funds','Essayer avec des fonds fictifs'),site+'/wallet-demo/']].map(([k,v,u])=>`<a href="${u}" target="_blank" rel="noopener">${ic(k)}${v}${ic('out')}</a>`).join('')}
 </div></dialog>`
 $('lang').onclick=$('lang2').onclick=()=>{
  const here=[...document.querySelectorAll('main>section,footer')].findIndex(s=>s.getBoundingClientRect().bottom>100)
  const before=document.querySelectorAll('main>section,footer')[here]?.getBoundingClientRect().top
  const active=document.querySelectorAll('main>section,footer')[here]
  const step=active?.dataset.step
  fr=!fr;render()
  if(here>0)window.scrollBy({top:document.querySelectorAll('main>section,footer')[here].getBoundingClientRect().top-before,behavior:'instant'})
  if(step!==undefined&&before<100){
   const track=$(active.id),pin=track.querySelector('.pin')
   pin.style.setProperty('--panel',pin.offsetHeight+'px')
   syncStep(active.id,Number(step),true)
  }
 }
 $('menu').onclick=()=>menu(!$('nav').classList.contains('on'))
 $('nav').onclick=()=>menu(false)
 document.querySelectorAll('[data-get]').forEach(b=>b.onclick=()=>{menu(false);$('downloads').showModal()})
 document.querySelector('#downloads .x').onclick=()=>$('downloads').close()
 $('downloads').onclick=e=>{if(e.target===$('downloads'))$('downloads').close()}
 document.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>jump(+b.dataset.ch))
 document.querySelectorAll('[data-hours]').forEach(b=>b.onclick=()=>{hours=+b.dataset.hours;showTime();syncStep('time',[24,72,168].indexOf(hours))})
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=+b.dataset.tab;showPhone();syncStep('wallet',tab)})
 document.querySelectorAll('[data-topic]').forEach((b,i)=>b.onclick=()=>{topic=i;rule=[0,1,0,1,0,0][i];showRule()})
 pinSize.disconnect()
 splitPanels()
 document.querySelectorAll('.pin').forEach(pin=>pinSize.observe(pin))
 showFilm();showPhone();showTime();showRule();showDemo();tick();queueFilm()
}
function menu(on){
 $('nav').classList.toggle('on',on);$('menu').setAttribute('aria-expanded',String(on));$('menu').innerHTML=ic(on?'close':'menu')
}
function jump(i){chapter=i;showFilm();alignFilm()}
function alignFilm(){
 const track=$('story'), screen=track.firstElementChild
 const distance=track.offsetHeight-screen.offsetHeight
 if(distance>0)window.scrollBy({top:track.getBoundingClientRect().top-0+distance*(chapter+.5)/4,behavior:'instant'})
}
let scheduled=false
// Native sticky tracks. Never intercept wheel, touch or keyboard scrolling.
function splitPanels(){
 for(const panel of document.querySelectorAll('.sequence')){
  const wallet=panel.id==='wallet'
  const split=innerWidth<=810&&(wallet||innerHeight<825)
  const copy=panel.querySelector('.pin .copy')
  const lead=panel.querySelector('.lead')
  if(split&&!lead){
   const box=document.createElement('div')
   box.className='lead wrap copy'
   panel.prepend(box)
   for(const item of copy.querySelectorAll(wallet?'.over,h2,.link':'.over,h2,p'))box.append(item)
  }else if(!split&&lead){
   const link=lead.querySelector('.link')
   if(link)copy.append(link)
   copy.prepend(...lead.children)
   lead.remove()
  }
 }
}
addEventListener('resize',splitPanels)
function syncStep(id,i,restore=false){
 const track=$(id), pin=track.querySelector('.pin')
 const intro=track.querySelector('.lead')?.offsetHeight||0
 const travel=track.offsetHeight-pin.offsetHeight-intro
 if(travel<2)return
 const y=pin.getBoundingClientRect().top
 const edge=parseFloat(getComputedStyle(pin).top)
 if(restore||Math.abs(y-edge)<3)scrollBy({top:track.getBoundingClientRect().top+intro-edge+travel*(i+.5)/3,behavior:'instant'})
 track.dataset.step=i
}
function trackSteps(){
 for(const id of ['wallet','time']){
  const track=$(id),pin=track.querySelector('.pin')
  const intro=track.querySelector('.lead')?.offsetHeight||0
  const travel=track.offsetHeight-pin.offsetHeight-intro
  if(travel<2)continue
  const rect=track.getBoundingClientRect()
  if(rect.top>innerHeight||rect.bottom<0)continue
  const edge=parseFloat(getComputedStyle(pin).top)
  const p=Math.max(0,Math.min(1,(edge-rect.top-intro)/travel))
  const count=3
  const i=Math.min(count-1,Math.floor(p*count))
  if(track.dataset.step===String(i))continue
  track.dataset.step=i
  if(id==='wallet'){tab=i;showPhone()}
  else if(id==='time'){hours=[24,72,168][i];showTime()}
 }
}
function scrollFilm(){
 scheduled=false
 trackSteps()
 const track=$('story'), screen=track.firstElementChild
 const distance=track.offsetHeight-screen.offsetHeight
 if(!distance)return
 const top=track.getBoundingClientRect().top
 if(top>innerHeight || top+track.offsetHeight<0){
  return
 }
 const progress=Math.min(1,Math.max(0,(0-top)/distance))
 const current=Math.min(3,Math.floor(progress*4))
 if(current!==chapter){chapter=current;showFilm()}
 {
  const p=Math.max(0,Math.min(3,progress*4-.5)), i=Math.min(2,Math.floor(p))
  const t=Math.min(1,Math.max(0,(p-i-.16)/.68))
  seek(stops[i]+(stops[i+1]-stops[i])*t*t*(3-2*t))
 }
 $('stage').style.setProperty('--zoom',1+.09*Math.sin(progress*Math.PI))
}
function queueFilm(){if(!scheduled){scheduled=true;requestAnimationFrame(scrollFilm)}}
addEventListener('scroll',queueFilm,{passive:true})
addEventListener('resize',queueFilm)
function swapScene(el,markup){
 if(el.dataset.scene===String(chapter))return
 el.dataset.scene=chapter
 const old=el.firstElementChild
 const layer=document.createElement('div')
 layer.innerHTML=markup
 el.prepend(layer)
 if(!old)return
 if(still.matches){old.remove();return}
 old.setAttribute('aria-hidden','true')
 const ease='cubic-bezier(.22,1,.36,1)'
 old.animate([{opacity:getComputedStyle(old).opacity},{opacity:0,transform:'translateY(-6px)'}],{duration:185,easing:ease,fill:'forwards'}).onfinish=()=>old.remove()
 layer.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:390,delay:75,easing:ease,fill:'backwards'})
}
function showFilm(){
 const [,title,copy]=chapters()[chapter]
 $('count').textContent='0'+(chapter+1)+' / 04'
 swapScene($('script'),`<h2>${title}</h2><p>${copy}</p>`)
 document.querySelectorAll('[data-ch]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===chapter))})
 const subtitles=[
 [ic('clock'),T('Withdrawal delay','Délai de retrait'),T('24 hours','24 heures')],
 [ic('bell'),T('Withdrawal requested','Demande de retrait'),'850 USDC · Ethereum'],
 [ic('check'),T('Withdrawal cancelled','Retrait annulé'),T('850 USDC stayed in your Safe','850 USDC restent dans votre Safe')],
 [ic('lock'),T('Shorter delay requested','Réduction du délai demandée'),T('Change pending','Modification en attente')]][chapter]
 seek(stops[chapter])
 swapScene($('caption'),`<div class="scene s${chapter}">
 <div class="toast">${subtitles[0]}<div><strong>${subtitles[1]}</strong><small>${subtitles[2]}</small></div></div></div>`)
}
function selectButtons(name,n){
 document.querySelectorAll('[data-'+name+']').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset[name]===n)))
}
function showPhone(){
 selectButtons('tab',tab)
 $('tabnote').textContent=[
  T('Keep everyday money in your Wallet. Send, receive, swap and bridge without a Safe delay.','Gardez vos fonds du quotidien dans le portefeuille. Envoyez et échangez sans le délai du Safe.'),
  T('Set aside what you want to keep. A withdrawal delay gives you time to change your mind.','Mettez de côté ce que vous souhaitez garder. Le délai de retrait vous laisse le temps de changer d’avis.'),
  T('Spot a withdrawal you didn’t request? Cancel it from Activity while it’s still waiting.','Un retrait que vous n’avez pas demandé? Annulez-le dans Activité pendant le délai.')
 ][tab]
 const host=$('phone')
 if(!host.children.length){
  host.innerHTML='<span class="glass"><span class="island"></span><span class="sizing"></span><span class="displayMask"><span class="strip"></span></span></span>'
  for(const [i,file] of ['1-home2','safe.jpg','2-activity'].entries()){
   const img=new Image()
   img.alt='Ecrin · '+tabs()[i]
   img.className='capture'
   img.src=i===1?(media?.safe||(fr?'safe-fr.jpg':'safe-en.jpg')):shot(file)
   const pane=document.createElement('span')
   pane.className='pane'
   host.querySelector('.strip').append(pane)
   if(i===1){
    img.classList.add('openSafe')
    img.lang='en'
    pane.append(img)
   }else{
    const viewport=document.createElement('span')
    viewport.className='viewport'
    viewport.append(img)
    pane.append(viewport)
   }
   img.dataset.view=i
  }
 }
 host.querySelectorAll('img').forEach(img=>img.setAttribute('aria-hidden',String(+img.dataset.view!==tab)))
 host.style.setProperty('--screen',tab)
 const selected=document.querySelector('[data-tab][aria-pressed=true]')
 selected.parentElement.style.setProperty('--active',tab)

}
// Draw a fixed landscape once. Only the sky, sun and week indicator move.
function horizon(){
 let seed=37
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const ridge=(points,color,noise)=>{
  let y=0
  return '<path fill="'+color+'" d="M0 303 '+repeat(501,x=>{
   const i=Math.floor(x/50), t=x/50-i
   y=y*.81+(rand()-.5)*noise
   return 'L'+x+' '+Math.round(points[i]*(1-t)+(points[i+1]??points[i])*t+y)
  })+' V303Z"/>'
 }
 return `<div class="horizon" aria-hidden="true">
 <svg viewBox="0 0 500 500" class="land">
 <defs>
  <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#061239"/><stop offset=".42" stop-color="#254ed3"/><stop offset=".74" stop-color="#859aff"/><stop offset=".92" stop-color="#ffc6ae"/><stop offset="1" stop-color="#ffe7c4"/></linearGradient>
  <linearGradient id="lake" x2="0" y2="1"><stop stop-color="#869cfb"/><stop offset=".21" stop-color="#365edc"/><stop offset=".66" stop-color="#122665"/><stop offset="1" stop-color="#050e30"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#fffbe7"/><stop offset=".24" stop-color="#ffbb87" stop-opacity=".8"/><stop offset="1" stop-color="#ff978e" stop-opacity="0"/></radialGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H500V310H0Z"/>
 <g fill="white">${repeat(155,()=>`<circle cx="${rand()*500}" cy="${rand()*212}" r="${rand()*1.25}" opacity="${rand()*.8}"/>`)}</g>
 <g class="sun"><circle cx="250" cy="255" r="148" fill="url(#halo)"/><circle cx="250" cy="255" r="23" fill="#fffce5"/></g>
 ${ridge([174,187,229,210,253,276,253,224,190,233,194],'#666dc6',3)}
 ${ridge([189,206,245,256,271,286,268,254,232,190,173],'#344ca9',2)}
 ${ridge([204,234,260,276,289,296,281,276,248,221,208],'#122c76',1.5)}
 <path fill="url(#lake)" d="M0 297H500V500H0Z"/>
 <g class="glint" fill="#ffdfc1">${repeat(230,()=>{const t=rand();return `<rect x="${242+(rand()-.5)*(36+145*t)}" y="${297+t*183}" width="${rand()*19}" height="1.2" opacity="${(1-t)*rand()}"/>`})}</g>
 <g fill="#bad6ff">${repeat(350,()=>`<rect x="${rand()*500}" y="${297+rand()*175}" width="${rand()*43}" height=".8" opacity="${rand()*.33}"/>`)}</g>
 <path fill="#081948" d="M0 226L108 294L183 308L0 327ZM500 211L391 283L332 301L500 309Z"/>
 <path fill="#050e2b" d="M0 264L65 313L139 330L0 345ZM500 266L439 307L355 324L500 349Z"/>
 </svg>
 <svg class="week" viewBox="0 0 500 500">
 ${repeat(84,i=>`<path transform="rotate(${i*360/84} 250 250)" stroke="white" opacity="${i%12?.35:.94}" stroke-width="1.5" d="M250 0v${i%12?5:11}"/>`)}
 <circle cx="250" cy="250" r="257" fill="none" stroke="#cbe3ff" stroke-opacity=".23"/>
 <circle class="arc" cx="250" cy="250" r="257" pathLength="7" transform="rotate(-90 250 250)" fill="none" stroke="#cbe3ff" stroke-width="2"/>
 </svg><div class="hand"></div><div class="duration"></div></div>`
}

function rescuePaper(){
 return `<div class="stationery"><div class="sheet">
 <div class="paperTitle">${mark} Ecrin</div>
 <div class="slots">${Array.from({length:12},(_,i)=>`<span>${String(i+1).padStart(2,'0')}</span>`).join('')}</div>
 </div><div class="sleeve"><b>${T('Rescue key','Clé de secours')}</b><span>${T('Can’t open a wallet','Ne peut pas ouvrir un portefeuille')}</span></div></div>`
}

function showTime(){
 selectButtons('hours',hours)
 const day=hours===24?T('Tuesday','Mardi'):hours===72?T('Thursday','Jeudi'):T('Next Monday','Lundi suivant')
 const active=[24,72,168].indexOf(hours)
 const clock=$('clock')
 $('time').querySelector('.switch').style.setProperty('--active',active)
 if(!clock.firstElementChild){
  clock.innerHTML=`<div class="dusk">${horizon()}
    <div class="dates"><span>${T('Monday · 3 am','Lundi · 3 h')}</span>${ic('arrow')}<strong></strong></div>
    <small>${T('Example · Earliest release','Exemple · Première libération possible')}</small></div>`
 }
 const date=clock.querySelector('strong')
 date.textContent=day+' · '+T('3 am','3 h')
 clock.style.setProperty('--days',hours/24)
 clock.style.setProperty('--sunX',[-42,0,53][active]+'px')
 clock.style.setProperty('--sunY',[19,0,-27][active]+'px')
 clock.querySelector('.duration').textContent=[T('24 hours','24 heures'),T('3 days','3 jours'),T('7 days','7 jours')][active]
 if(!still.matches)date.animate([{opacity:.2,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:440,easing:'cubic-bezier(.22,1,.36,1)'})
}
const examples=()=>[
 [T('Daily limit','Limite quotidienne'),[
  [T('Current','Actuelle'),'500 USDC',T('Current limit','Limite actuelle'),T('Up to 500 USDC can leave each day.','Vous pouvez retirer jusqu’à 500 USDC par jour.')],
  [T('Lower','Réduire'),'250 USDC',T('Applies immediately','Effet immédiat'),T('A lower limit takes effect as soon as you confirm.','La limite passe à 250 USDC dès votre confirmation.')],
  [T('Raise','Augmenter'),'750 USDC',T('Change pending','En attente'),T('The limit stays at 500 USDC while the increase waits.','La limite reste à 500 USDC en attendant la hausse à 750 USDC.'),'wait']]],
 [T('Withdrawal delay','Délai de retrait'),[
  [T('Lengthen','Allonger'),T('1 → 3 days','1 → 3 jours'),T('Applies immediately','Effet immédiat'),T('New withdrawals to unapproved addresses will wait three days.','Les nouveaux retraits vers une adresse non approuvée attendront trois jours.')],
  [T('Shorten','Réduire'),T('3 → 1 day','3 → 1 jour'),T('Change pending','En attente'),T('The three-day rule stays in place while the shorter delay waits. Even Ecrin can’t skip the wait.','Le délai reste de trois jours en attendant la réduction. Même Ecrin ne peut pas écourter cette attente.'),'wait']]],
 [T('Trusted addresses','Adresses de confiance'),[
  [T('Add','Ajouter'),'0x7A92…8F21',T('Approval pending','Approbation en attente'),T('Adding an address takes time. Until then, withdrawals to it still have to wait.','L’ajout prend du temps. En attendant, les retraits vers cette adresse restent soumis au délai.'),'wait'],
  [T('Already trusted','Déjà approuvée'),'0x7A92…8F21',T('No withdrawal delay','Sans délai de retrait'),T('Transfers to a pre-approved address can leave immediately, within your daily limit.','Les envois vers une adresse déjà approuvée peuvent partir immédiatement, dans la limite quotidienne.')]]],
 [T('Freeze','Gel'),[
  [T('Before','Avant'),'850 USDC',T('Waiting','En attente'),T('A withdrawal is waiting. You can still cancel it.','Un retrait est en attente. Vous pouvez encore l’annuler.'),'wait'],
  [T('Freeze','Geler'),T('Frozen','Gelé'),T('Withdrawals paused','Retraits suspendus'),T('Funds can’t leave during a freeze. Review the end date before you confirm.','Aucun fonds ne peut sortir pendant le gel. Vérifiez la date de fin avant de confirmer.')]]],
 [T('Guardian','Gardien'),[
  [T('Release early','Libérer plus tôt'),'850 USDC',T('Released early','Libéré plus tôt'),T('In an emergency, your guardian can release a withdrawal you asked for before the wait ends. They can’t start one for you.','En cas d’urgence, votre gardien peut libérer avant la fin du délai un retrait que vous avez demandé. Il ne peut pas en demander un à votre place.')],
  [T('Approve','Approuver'),'0x7A92…8F21',T('Approved early','Approuvée plus tôt'),T('Your guardian can approve a new trusted address early. They never move funds on their own.','Votre gardien peut approuver plus tôt une nouvelle adresse de confiance. Il ne déplace jamais de fonds de lui-même.')]]],
 [T('Withdrawal alerts','Alertes de retrait'),[
  [T('Phone','Téléphone'),'850 USDC',T('Phone alert','Alerte sur le téléphone'),T('Get notified when a withdrawal starts. Open Ecrin to check it and cancel while it waits.','Recevez une alerte dès la demande. Ouvrez Ecrin pour vérifier le retrait et l’annuler pendant le délai.')],
  ['Telegram','850 USDC',T('Telegram alert','Alerte Telegram'),T('Get a second alert on Telegram. Check the amount and destination in Ecrin.','Recevez aussi une alerte sur Telegram. Vérifiez le montant et la destination dans Ecrin.')]]]
]
let topic=0
function showRule(){
 const [title,choices]=examples()[topic]
 const [,value,state,body,tone]=choices[rule]
 const card=document.querySelector('.limit')
 selectButtons('topic',topic)
 card.querySelector('.row b').innerHTML=mark+title
 const valueBox=card.querySelector('.limitValue')
 valueBox.textContent=value
 const options=card.querySelector('.options')
 if(options.dataset.group!==String(topic)){
  options.dataset.group=topic
  options.innerHTML=choices.map(([label],i)=>`<button data-choice="${i}">${label}</button>`).join('')
  options.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{rule=i;showRule()})
 }
 selectButtons('choice',rule)
 card.dataset.tone=tone||'active'
 card.style.setProperty('--level',topic===0?[.5,.25,.75][rule]:topic===1?[1,.33][rule]:rule ? .94 : .45)
 card.querySelector('.effect b').textContent=state
 card.querySelector('.effect p').textContent=body
 if(!still.matches)for(const node of [valueBox,card.querySelector('.effect')]){
  node.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)'})
 }
}
function showDemo(){
 if(!cancelled&&Date.now()>=until){
  $('receipt').innerHTML=`<div class="paper"><div class="row"><b>${mark} Safe</b><span>Simulation</span></div><h3>${T('Ready to release','Retrait prêt')}</h3><p>${T('The delay has ended. This demo moves no funds.','Le délai est écoulé. Cette démo ne déplace aucun fonds.')}</p><button class="pill blue" id="again">${T('Try again','Recommencer')}</button></div>`
  $('again').onclick=()=>{until=Date.now()+66240000;confirming=false;showDemo();tick()}
  return
 }
 $('receipt').innerHTML=`<div class="paper ${cancelled?'ok':''}">
 <div class="row"><b>${mark} Safe</b><span>${T('Simulation','Simulation')}</span></div>
 ${cancelled?`<div role="status" class="success"><i>${ic('check')}</i><h3>${T('Withdrawal cancelled','Retrait annulé')}</h3><p>${T('850 USDC stayed in your Safe.','850 USDC restent dans votre Safe.')}</p></div><button class="pill ghost" id="again">${T('Try again','Recommencer')}</button>`:`
 <div class="amount">${coin('usdc')}850 USDC</div>
 <div class="row">${T('Network','Réseau')}<b>${coin('eth')} Ethereum</b></div>
 <div class="row">${T('To','Vers')}${addr}</div>
 ${confirming?`<h3>${T('Cancel this withdrawal?','Annuler ce retrait?')}</h3><p>${T('The funds will stay in your Safe.','Les fonds resteront dans votre Safe.')}</p>
 <button id="confirm" class="pill blue">${T('Confirm cancellation','Confirmer l’annulation')}</button><button id="back">${T('Go back','Retour')}</button>`:`
 <div class="row left">${T('Time left','Temps restant')}<b>${ticker()}</b></div><div class="meter"><i></i></div>
 <button id="cancel" class="pill blue">${T('Cancel withdrawal','Annuler le retrait')}</button>`}`}</div>`
 function step(next,done,id){confirming=next;cancelled=done;showDemo();tick();$(id)?.focus({preventScroll:true})}
 if($('cancel'))$('cancel').onclick=()=>step(true,false,'confirm')
 if($('confirm'))$('confirm').onclick=()=>step(false,true,'again')
 if($('back'))$('back').onclick=()=>step(false,false,'cancel')
 if($('again'))$('again').onclick=()=>{until=Date.now()+66240000;step(false,false,'cancel')}
}
function tick(){
 const seconds=Math.max(0,Math.ceil((until-Date.now())/1000))
 if(!seconds&&!cancelled&&!$('again'))showDemo()
 document.querySelectorAll('.timer').forEach(el=>el.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':'))
 const meter=document.querySelector('.meter i');if(meter)meter.style.width=(100-seconds/864)+'%'
}
const pinSize=new ResizeObserver(entries=>{
 for(const {target} of entries){
  target.style.setProperty('--panel',target.offsetHeight+'px')
 }
 queueFilm()
})
render()
setTimeout(warmFilm,350)
setInterval(tick,1000)
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
