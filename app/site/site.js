const $ = id => document.getElementById(id)
let fr = document.documentElement.lang.startsWith('fr')
let tab=0, hours=24, cancelled=false, confirming=false
let rule=0
let until=Date.now()+237600000
const T=(en,ca)=>fr?ca:en
const mark=`<svg viewBox="0 0 32 32" aria-hidden="true"><polygon points="16,6.91 23.7,16 16,25.09 8.3,16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="16,12.19 19.23,16 16,19.81 12.77,16" fill="currentColor"/></svg>`
const paths={arrow:'M4 12h16m-7-7 7 7-7 7',out:'M5 19 19 5M6 5h13v13',demo:'M8 3h8M10 3v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3M8 14h8',clock:'M12 6v6l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',back:'M20 12H4m7 7-7-7 7-7',menu:'M3 9h18M3 15h18',close:'M5 5l14 14M5 19 19 5',check:'M4 12l5 5L20 6',bell:'M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3zM10 20h4',down:'M12 3v18M5 14l7 7 7-7',plus:'M5 12h14M12 5v14',lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',screen:'M2 4h20v13H2zM8 21h8M12 17v4',mobile:'M6 2H18V22H6zM11 19h2',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20'}
const platforms={android:'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M5 4.2v15.6c0 .9 1 1.4 1.7.9l13-7.8c.8-.5.8-1.4 0-1.9l-13-7.7C6 2.800 5 3.300 5 4.200zM5.400 3.400 15.500 15.300M5.400 20.600 15.500 8.700"/></svg>',apple:'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.7c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1-2.8-4.1zM13.9 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.5 2.9-1.3z"/></svg>',chrome:'<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 8.4h8.6M8.9 13.8 4.6 6.4M15.1 13.8l-4.3 7.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'}
const ic=k=>platforms[k]||`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const logo=()=>`<a href="#top" class="logo"><i>${mark}</i>Ecrin</a>`
const notice=()=>T('Public beta · Code not audited','Bêta publique · Code non audité')
const get=()=>T('Get Ecrin','Obtenir Ecrin')
const shot=name=>window.previewMedia?.screens?.[(fr?'fr':'en')+name] || `/site/screens/${fr?'fr':'en'}/${name}.webp?v=3`

// Each capture includes the system bars. Only the hardware stays above the fade.
const device=content=>`<span class="glass"><span class="displayMask">
 <span class="island" aria-hidden="true"></span>${content}</span></span>`
const still=matchMedia('(prefers-reduced-motion: reduce)')


const coin=k=>`<i class="coin" aria-hidden="true">${coins[k]}</i>`
const ticker=()=>`<span class="timer"></span>`
const addr='<span class="address">0x7A92…<b>8F21</b></span>'
const site='https://ecrinprotocol.app'
const tabs=()=>['Wallet','Safe',T('Activity','Activité')]
const chapters=()=>[
 [T('You choose<br><em>the delay.</em>','Vous fixez<br><em>le délai.</em>'),T('When you withdraw from your Safe to a new address, the money waits. You can cancel the withdrawal during that time.','Vous choisissez le délai de retrait vers une nouvelle adresse. Vous pouvez annuler le retrait à tout moment pendant ce délai.')],
 [T('The countdown<br><em>starts.</em>','Le décompte<br><em>commence.</em>'),T('You request a withdrawal of 300 USDC to a new address. Your 72-hour delay starts now. The money stays in your Safe.','Vous demandez un retrait de 300 USDC vers une nouvelle adresse. Le délai de 72 h commence. Les fonds restent dans votre Safe.')],
 [T('You check<br><em>the details.</em>','Vous vérifiez<br><em>les détails.</em>'),T('Check the amount and address. When the delay ends, you can release the withdrawal in Ecrin. Nothing is sent automatically.','Vérifiez le montant et l’adresse. Une fois le délai écoulé, vous pouvez libérer le retrait dans Ecrin. Rien ne part automatiquement.')],
 [T('Changed your<br><em>mind?</em>','Vous changez<br><em>d’avis?</em>'),T('Cancel while the withdrawal is waiting. The 300 USDC stay in your Safe. Once sent, the transfer can’t be reversed.','Annulez pendant le délai. Les 300 USDC restent dans votre Safe. Une fois les fonds envoyés, le transfert est irréversible.')]
]

function accordion(rows){
 return rows.map(([q,a])=>`<details><summary>${q}${ic('plus')}</summary><p>${a}</p></details>`).join('')
}
// The Safe card tells the four steps. Every state is in the page; data-step on .tale shows the right one (style.css).
function tale(){
 const usdc=coin('usdc')
 const fact=(cls,label,value)=>`<span class="${cls}"><small>${label}</small><b>${value}</b></span>`
 const row=(a,b)=>`<div><span>${a}</span><b>${b}</b></div>`
 return `<div class="tale" data-step="0" aria-hidden="true"><div class="tale-in">
 <div class="slip"><div class="s0">${row('<b>'+T('72 hours','72 heures')+'</b>','<i class="on"></i>')}${row(T('24 hours','24 heures'),'<i></i>')}</div>
 <div class="s1">${row(usdc+'<b>300 USDC</b>','<em>'+T('Requested just now','Demandé à l’instant')+'</em>')}</div>
 <div class="s2">${row(usdc+'<b>300 USDC</b>','<em class="gold">'+T('Waiting','En attente')+'</em>')}${row(T('To','À'),'0x7A92…8F12')}${row(T('Ready','Prêt'),T('Thu 3:56 p.m.','jeu. 15 h 56'))}</div>
 <div class="s3">${row('<b class="done">✓ '+T('Withdrawal cancelled','Retrait annulé')+'</b>','')}${row(T('Still in your Safe','Toujours dans votre Safe'),'300 USDC')}</div></div>
 <div class="card"><img class="art" src="/site/card-mona.webp" alt="" decoding="async"><span class="brand">${mark}Safe</span>
 <div class="big first"><b>72 h</b><span>${T('to change your mind','pour changer d’avis')}</span></div>
 <div class="big rest"><b>${T('$1,500<small>.00</small>','1 500<small>,00 $</small>')}</b><div class="facts">${fact('',T('Delay','Délai'),'72 h')}<span class="swap">${fact('f1',T('Ready in','À libérer dans'),T('2 d 23 h','2 j 23 h'))}${fact('f2',T('Ready in','À libérer dans'),'21 h')}${fact('f3',T('Daily limit','Limite / jour'),T('None','Aucune'))}</span></div></div></div>
 <svg class="edge"><rect class="glow" pathLength="100"/><rect pathLength="100"/></svg>
 </div></div>`
}
function render(){
 document.documentElement.lang=fr?'fr-CA':'en'
 const nav=[['story',T('How it works','Fonctionnement')],['wallet',T('The Wallet','Le Wallet')],['security',T('Security','Sécurité')],['faq','FAQ']]
 const networks={eth:'Ethereum',base:'Base',arb:'Arbitrum',op:'Optimism',pol:'Polygon',bnb:'BNB Chain',avax:'Avalanche',hype:'HyperEVM',sol:'Solana',sui:'Sui',tron:'Tron',btc:'Bitcoin',xrp:'XRP'}
 $('page').innerHTML=`
 <header><div class="wrap bar">${logo()}<nav id="nav">${nav.map(([id,label])=>`<a href="#${id}">${label}</a>`).join('')}</nav>
 <div class="tools"><button id="lang" lang="${fr?'en':'fr'}">${fr?'EN':'FR'}</button><button class="pill small" data-get>${get()}${mark}</button>
 <button id="menu" aria-label="Menu" aria-expanded="false" aria-controls="nav">${ic('menu')}</button></div></div></header>
 <main>
 <section id="top"><div class="wrap hero">
 <div class="intro">
 <div class="over"><i></i>${'Wallet + Safe'}</div>
 <h1>${T('Crypto has no<br>undo button.<br><em>Ecrin adds one.</em>','La crypto n’a pas<br>de bouton Annuler.<br><em>Ecrin en ajoute un.</em>')}</h1>
 <p>${T('It covers withdrawals from your Safe: you get time to cancel them. Sends from your Wallet are immediate.','Il couvre les retraits de votre Safe : vous avez le temps de les annuler. Les envois de votre Wallet sont immédiats.')}</p>
 <div class="buttons"><button class="pill blue" data-get>${get()}${mark}</button><a href="#try" class="pill ghost">${T('Try the Safe','Essayer le Safe')}</a></div>
 <small>${notice()}</small></div>
 <div class="sculpture" aria-hidden="true"><div class="storeShot">${device(`<img class="capture" alt="" fetchpriority="high" src="${shot('safe')}">`)}</div></div>
 </div><div class="wrap below"><a href="#story">${ic('down')}${T('Discover the Safe','Découvrir le Safe')}</a><span>${T('You hold the keys','Vous gardez vos clés')}</span></div></section>
 <section class="night" id="story"><div class="film"><div class="wrap duo cut">
 <div class="copy">
 <div class="over">Ecrin Safe<span class="divider">/</span>${T('How it works','Fonctionnement')}</div>
 <div class="lines">${chapters().map(([title,body])=>`<div><h2>${title}</h2><p>${body}</p></div>`).join('')}</div>
 <div class="switch">${[T('Delay','Délai'),T('Request','Demande'),T('Review','Vérifier'),T('Cancel','Annuler')].map((label,i)=>`<button data-scene="${i}">${label}</button>`).join('')}</div>
 </div>
 ${tale()}
 </div></div></section>

 <section id="wallet" class="sequence"><div class="wrap duo block pin"><div class="copy"><div class="over">01<span class="divider">/</span>${T('The app','L’application')}</div><h2>${T('One Wallet. <br>One Safe.','Un Wallet. <br>Un Safe.')}</h2><div class="switch">${tabs().map((v,i)=>`<button data-tab="${i}">${v}</button>`).join('')}</div><p id="tabnote"></p>
 <a class="link" href="${site}/wallet-demo/" target="_blank" rel="noopener">${T('Try the full wallet demo','Essayer la démo complète')}${ic('out')}</a></div>
 <div class="phones"><div class="storeShot" id="phone"></div></div></div></section>
 <section id="try"><div class="wrap duo block"><div class="copy"><div class="over"><i></i>${T('Interactive demo','Démo interactive')}</div>
 <h2>${T('Try the<br><em>undo button.</em>','Essayez le<br><em>bouton Annuler.</em>')}</h2>
 <p>${T('You requested 850 USDC for Alex. The address in your alert ends in 8F21. Alex’s ends in 8F12. Cancel before the 72-hour delay ends.','Vous avez demandé un retrait de 850 USDC pour Alex. L’adresse de l’alerte finit par 8F21. Celle d’Alex finit par 8F12. Annulez avant la fin du délai de 72 h.')}</p>
 <small>${T('Simulated funds · No wallet needed','Fonds fictifs · Aucun portefeuille requis')}</small></div>
 <div id="receipt"></div></div></section>
 <section id="time" class="night sequence"><div class="wrap block duo pin">
 <div class="copy"><div class="over">02<span class="divider">/</span>${T('A moment to pause','Un temps de réflexion')}</div><h2>${T('An urge can pass.<br><em>Give it time.</em>','L’envie passe.<br><em>Prenez le temps.</em>')}</h2>
 <p>${T('You request a withdrawal at 3 am. At 9 am, you change your mind. It hasn’t left: a withdrawal stays in your Safe until it’s released, and you can cancel until then.','Retrait demandé à 3 h. À 9 h, vous changez d’avis. Il n’est pas parti : un retrait reste dans votre Safe jusqu’à sa libération, et vous pouvez l’annuler d’ici là.')}</p>
 <div class="switch">${[24,72,168].map((v,i)=>`<button data-hours="${v}">${[T('24 hours','24 heures'),T('3 days','3 jours'),T('7 days','7 jours')][i]}</button>`).join('')}</div></div>
 <div id="clock" aria-live="polite"></div></div></section>
 <section id="protection"><div class="wrap duo block">
 <div class="copy"><div class="over">03<span class="divider">/</span>Protection</div><h2>${T('Your Safe.<br><em>Your rules.</em>','Votre Safe.<br><em>Vos règles.</em>')}</h2>
 <p>${T('Stricter rules apply right away. Looser rules have to wait. Try a change below.','Les règles plus strictes s’appliquent tout de suite. Les assouplir prend du temps. Essayez une modification.')}</p>
 <div class="topics">${examples().map(([name],i)=>`<button data-topic="${i}">${name}</button>`).join('')}</div></div>
 <div class="limit"><div class="row"><b></b><small>Simulation</small></div>
 <div class="limitValue"></div><div class="scenario"></div>
 <div class="options"></div><div class="effect" aria-live="polite" aria-atomic="true"><b></b><p></p></div>
 </div></div></section>
 <section id="rescue" class="wrap research"><div class="keyart" aria-hidden="true">${rescuePaper()}</div>
 <div class="copy"><div class="over"><i></i>${T('In testing · Test networks only','En test · Réseaux de test seulement')}</div>
 <h2>${T('A rescue key<br>for your Safe.','Une clé de secours<br>pour votre Safe.')}</h2>
 <p>${T('We’re testing a rescue key designed to resist quantum attacks. If your wallet is stolen, the key starts a seven-day transfer of your Safe to a new wallet.','Nous testons une clé de secours conçue pour résister aux attaques quantiques. Si votre portefeuille est volé, la clé lance le transfert de votre Safe vers un nouveau portefeuille après un délai de sept jours.')}</p>
 <p>${T('Twelve words, kept on paper. They can’t open a wallet or send money.','Douze mots à garder sur papier. Ils ne permettent ni d’ouvrir un portefeuille ni d’envoyer des fonds.')}</p></div></section>
 <section class="wrap block networks"><div class="over">04<span class="divider">/</span>${T('Networks','Réseaux')}</div><h2>${T('One Wallet on 13 networks.','Un Wallet sur 13 réseaux.')}</h2><p>${T('This is where the Wallet works. The Safe is in early access on some of them.','C’est là que le Wallet fonctionne. Le Safe est en accès anticipé sur certains d’entre eux.')} <a class="link in" href="${T('/security/#status','/fr/securite/#status')}">${T('See where the Safe is open','Voir où le Safe est ouvert')}${ic('arrow')}</a></p>
 <div class="coins">${Object.entries(networks).map(([id,v])=>`<div>${coin(id)}${v}</div>`).join('')}</div></section>
 <section id="security" class="night"><div class="wrap block duo"><div class="copy"><div class="over">05<span class="divider">/</span>${T('Security','Sécurité')}</div>
 <h2>${T('Your keys.<br>Always yours.','Vos clés.<br>Toujours à vous.')}</h2>
 <p>${T('Ecrin never holds your funds or your keys. The Safe’s rules are enforced on the blockchain.','Ecrin ne détient ni vos fonds ni vos clés. La chaîne de blocs applique les règles du Safe.')}</p>
 <a class="link" href="${site}/security">${T('Read about security','En savoir plus sur la sécurité')}${ic('out')}</a></div>
 <div class="trust"><h3>${T('Open source','Code source ouvert')}</h3><p>${T('You can read the code and see how the rules work.','Vous pouvez consulter le code et voir comment les règles fonctionnent.')}</p><a class="link" href="https://github.com/lecrabe5000-droid/Ecrin">GitHub ${ic('out')}</a>
 <h3>${notice()}</h3><p>${T('The Safe has not had an independent audit. Start with test coins or keep amounts small.','Le Safe n’a pas fait l’objet d’un audit indépendant. Commencez avec des jetons de test ou de petits montants.')}</p></div></div></section>
 <section id="faq" class="wrap block duo"><div class="copy"><h2>${T('Questions?','Des questions?')}</h2><a class="link" href="${site}/support">${T('Visit support','Obtenir de l’aide')}${ic('out')}</a></div>
 <div>${accordion([
 [T('Can I undo any transfer?','Puis-je annuler tous les transferts?'),T('No. You can cancel a Safe withdrawal while it waits. Wallet sends and instant transfers to trusted addresses don’t have that waiting period. Ecrin cannot reverse a completed transfer.','Non. Vous pouvez annuler un retrait du Safe pendant le délai. Les envois du Wallet et les transferts instantanés aux adresses de confiance ne passent pas par cette attente. Ecrin ne peut pas inverser un transfert terminé.')],
 [T('What happens when the timer ends?','Que se passe-t-il à la fin du délai?'),T('Open Ecrin to review the withdrawal and release it when it’s eligible. The countdown itself does not send funds.','Ouvrez Ecrin pour vérifier le retrait et le libérer si les conditions sont remplies. Le décompte seul ne déclenche pas l’envoi.')],
 [T('What if someone gets my keys?','Et si quelqu’un obtient mes clés?'),T('Funds in the Wallet are at risk. A Safe withdrawal to a new address still has to wait. If you have access, check pending requests, cancel suspicious ones and review your freeze options.','Les fonds du Wallet sont à risque. Un retrait du Safe vers une nouvelle adresse doit toujours attendre. Si vous avez accès au Safe, vérifiez les demandes, annulez les retraits suspects et consultez les options de gel.')],
 [T('Can I try Ecrin without funds?','Puis-je essayer Ecrin sans argent?'),T('Yes. Try the simulation here or open the full wallet demo. Both use pretend money. Testnet mode in the app uses test coins.','Oui. Essayez la simulation ici ou la démo du portefeuille. Les deux utilisent des fonds fictifs. Dans l’application, le mode Testnet utilise des jetons de test.')],
 [T('Is the rescue key available today?','La clé de secours est-elle disponible?'),T('Only on test networks. It is still in development and separate from the recovery phrase that opens your Wallet.','Uniquement sur les réseaux de test. Elle est en développement et reste distincte de la phrase de récupération qui ouvre votre portefeuille.')]])}</div></section>
 <section class="end"><div class="wrap block"><i>${mark}</i><h2>${T('Time to think twice.','Le temps de réfléchir.')}</h2><button class="pill white" data-get>${get()}${mark}</button><small>${notice()}</small></div></section></main>
 <footer class="wrap"><div>${logo()}<small>© 2026 Technologies Ecrin Inc. · Canada</small></div><div>${[['security',T('Security','Sécurité')],['support',T('Support','Aide')],['terms',T('Terms','Conditions')],['privacy',T('Privacy','Confidentialité')]].map(([k,v])=>`<a href="${site}/${k}">${v}</a>`).join('')}<button id="lang2">${fr?'English':'Français'}</button></div></footer>
 <dialog aria-labelledby="getheading" id="downloads"><div><button class="x" aria-label="${T('Close','Fermer')}">${ic('close')}</button><h3 id="getheading">${get()}</h3><small>${notice()}</small>
 ${[['apple',T('iPhone · TestFlight beta','iPhone · Bêta TestFlight'),'https://testflight.apple.com/join/mX13B43e'],['android',T('Android · Google Play','Android · Google Play'),'https://play.google.com/store/apps/details?id=app.ecrinprotocol.wallet'],['chrome',T('Chrome extension','Extension Chrome'),'https://chromewebstore.google.com/detail/ecrin-wallet/nmehcocofmbhkjgjhbhbnfmhcbjpcpbd'],['globe',T('Web app','Application web'),site+'/app'],['demo',T('Explore with demo funds','Essayer avec des fonds fictifs'),site+'/wallet-demo/']].map(([k,v,u])=>k==='apple'?`<details class="tf"><summary>${ic(k)}${v}${ic('plus')}</summary><div><p>${T('TestFlight is Apple’s free app for trying apps before the App Store.','TestFlight est l’app gratuite d’Apple pour essayer des apps avant l’App Store.')}</p>
 <ol><li>${T('On your iPhone, install TestFlight.','Sur votre iPhone, installez TestFlight.')}</li><li>${T('Then open the Ecrin invitation there.','Ouvrez-y ensuite l’invitation d’Ecrin.')}</li></ol>
 <span><a class="pill blue" href="${u}" target="_blank" rel="noopener">${T('Open the invitation','Ouvrir l’invitation')}</a><button type="button" class="pill ghost" data-copylink="${u}">${T('Copy link','Copier le lien')}</button></span></div></details>`:`<a href="${u}" target="_blank" rel="noopener">${ic(k)}${v}${ic('out')}</a>`).join('')}
 </div></dialog>`
 $('lang').onclick=$('lang2').onclick=()=>{
  const here=[...document.querySelectorAll('main>section,footer')].findIndex(s=>s.getBoundingClientRect().bottom>100)
  const before=document.querySelectorAll('main>section,footer')[here]?.getBoundingClientRect().top
  const active=document.querySelectorAll('main>section,footer')[here]
  const step=active?.dataset.step
  fr=!fr;render();try{history.replaceState(null,'',fr?'/fr/':'/')}catch(_){}
  if(here>0)window.scrollBy({top:document.querySelectorAll('main>section,footer')[here].getBoundingClientRect().top-before,behavior:'instant'})
  if(step!==undefined&&before<100){
   const track=$(active.id),pin=track.querySelector('.pin')
   pin.style.setProperty('--panel',pin.offsetHeight+'px')
   syncStep(active.id,Number(step))
  }
 }
 $('menu').onclick=()=>menu(!$('nav').classList.contains('on'))
 $('nav').onclick=()=>menu(false)
 document.querySelectorAll('[data-get]').forEach(b=>b.onclick=()=>{menu(false);$('downloads').showModal()})
 document.querySelector('#downloads .x').onclick=()=>$('downloads').close()
 $('downloads').onclick=e=>{if(e.target===$('downloads'))$('downloads').close()}
 const copy=document.querySelector('[data-copylink]')
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(copy.dataset.copylink);copy.textContent=T('Copied ✓','Copié ✓');setTimeout(()=>copy.textContent=T('Copy link','Copier le lien'),1600)}catch{}}

 document.querySelectorAll('[data-hours]').forEach(b=>b.onclick=()=>{hours=+b.dataset.hours;showTime();syncStep('time',[24,72,168].indexOf(hours))})
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=+b.dataset.tab;showPhone();syncStep('wallet',tab)})
 document.querySelectorAll('[data-topic]').forEach((b,i)=>b.onclick=()=>{topic=i;rule=0;showRule()})
 document.querySelectorAll('[data-scene]').forEach((b,i)=>b.onclick=()=>chooseScene(i))
 pinSize.disconnect()
 document.querySelectorAll('.pin').forEach(pin=>pinSize.observe(pin))
 showPhone();showTime();showRule();showDemo();tick();queueScroll()
}
function menu(on){
 $('nav').classList.toggle('on',on);$('menu').setAttribute('aria-expanded',String(on));$('menu').innerHTML=ic(on?'close':'menu')
}
// Fade across distant sections without playing every sticky panel in between.
let transition
document.addEventListener('click',async e=>{
 const link=e.target.closest('a[href^="#"]')
 if(!link||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
 const section=$(link.hash.slice(1))
 if(!section)return
 e.preventDefault()
 menu(false)
 const main=document.querySelector('main')
 const opacity=getComputedStyle(main).opacity
 transition?.cancel()
 if(!still.matches){
  transition=main.animate([{opacity},{opacity:0}],{duration:140,fill:'forwards'})
  try{await transition.finished}catch{return}
  transition.cancel()
 }
 if(!section.isConnected)return
 if(location.hash!==link.hash && location.protocol!=='about:'){
  try{history.pushState(null,'',link.hash)}catch{/* Sandboxed file previews can disallow history updates. */}
 }
 window.scrollTo({top:section.id==='top'?0:scrollY+section.getBoundingClientRect().top,behavior:'instant'})
 section.tabIndex=-1
 section.focus({preventScroll:true})
 trackSteps()
 if(!still.matches)transition=main.animate([{opacity:0},{opacity:1}],{duration:340,easing:'ease-out'})
})

let scheduled=false
// Measure the sticky interval independently of browser chrome and caption height.
function trackGeometry(id){
 const track=$(id)
 const story=id==='story'
 const pin=track.querySelector(story?'.film':'.pin')
 const travel=track.offsetHeight-pin.offsetHeight
 const start=track.getBoundingClientRect().top-(parseFloat(getComputedStyle(pin).top)||0)
 const last=story?3:2
 const index=travel>1?Math.max(0,Math.min(last,Math.round(-start*last/travel))):0
 return {start,travel,index,last}
}
function syncStep(id,i){
 const {start,travel,last}=trackGeometry(id)
 if(travel<2)return
 scrollBy({top:start+travel*i/last,behavior:'instant'})
 $(id).dataset.step=i
}
function displayStep(id,index){
 $(id).dataset.step=index
 if(id==='wallet'){tab=index;showPhone()}
 else{hours=[24,72,168][index];showTime()}
}
function trackSteps(){
 for(const id of ['wallet','time']){
  const track=$(id)
  const rect=track.getBoundingClientRect()
  if(rect.top>innerHeight||rect.bottom<0)continue
  const {travel,index}=trackGeometry(id)
  if(travel<2||track.dataset.step===String(index))continue
  displayStep(id,index)
 }
}
// A discrete gesture selects a complete pose on each pinned track.
// The first and last poses let outward gestures continue down or up the page.
let manualScene=0
function filmTravel(){
 return $('story').offsetHeight-$('story').firstElementChild.offsetHeight
}
function sceneAt(top,travel){
 return travel>0?Math.min(3,Math.max(0,Math.round(-3*top/travel))):manualScene
}
function chooseScene(i){
 manualScene=i
 const travel=filmTravel()
 if(travel>0)scrollBy({top:$('story').getBoundingClientRect().top+travel*i/3,behavior:'instant'})
 queueScroll()
}
const tracks=['story','wallet','time']
function canStep(){
 return !still.matches&&!document.querySelector('dialog[open],#nav.on')&&
  (window.visualViewport?.scale??1)<=1
}
// Stop a fast approach at the first visible pose, including a reverse approach.
function entryDistance(dir){
 let distance=Infinity
 for(const id of tracks){
  const {start,travel}=trackGeometry(id)
  if(travel<2)continue
  const gap=dir>0?start:-start-travel
  if(gap>1)distance=Math.min(distance,gap)
 }
 return distance
}
function advance(dir){
 if(!dir)return false
 for(const id of tracks){
  const {travel,start,index,last}=trackGeometry(id)
  if(travel<2||start>1||start<-travel-1)continue
  const next=index+dir
  if(next<0||next>last){
   if(Math.abs(start+travel*index/last)>1)scrollBy({top:start+travel*index/last,behavior:'instant'})
   return false
  }
  if(id==='story')chooseScene(next)
  else{
   scrollBy({top:start+travel*next/last,behavior:'instant'})
   displayStep(id,next)
  }
  return true
 }
 return false
}
let lastWheel=0,wheelDir=0,wheelCaptured=false
addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||!e.cancelable||e.defaultPrevented||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return
 const dir=Math.sign(e.deltaY),now=performance.now()
 const newGesture=dir!==wheelDir||now-lastWheel>110
 lastWheel=now;wheelDir=dir
 if(!canStep()){wheelCaptured=false;return}
 if(newGesture)wheelCaptured=advance(dir)
 if(!wheelCaptured){
  const gap=entryDistance(dir)
  const pixels=Math.abs(e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
  if(gap<=pixels){
   scrollBy({top:dir*gap,behavior:'instant'})
   wheelCaptured=true
  }
 }
 if(wheelCaptured)e.preventDefault()
},{passive:false})
// Native touch inertia can cross the first chapter without another touchmove.
// Arm only for an unconsumed vertical swipe. Links and taps stay independent.
let touchOrigin,swiped=false,landing
function clearLanding(){landing=null}
addEventListener('scroll',()=>{
 if(!landing)return
 const {dir,y}=landing
 if((scrollY-y)*dir>=0){
  clearLanding()
  scrollTo({top:y,behavior:'instant'})
 }
},{passive:true})
for(const event of ['scrollend','touchcancel','click','keydown','wheel','resize']){
 addEventListener(event,clearLanding,{passive:true})
}
addEventListener('touchstart',e=>{
 clearLanding()
 touchOrigin=e.touches.length===1?e.touches[0]:null
 swiped=false
},{passive:true})
addEventListener('touchmove',e=>{
 if(!touchOrigin||e.touches.length!==1)return
 const dy=touchOrigin.clientY-e.touches[0].clientY
 if(!swiped){
  if(Math.abs(dy)<=Math.abs(touchOrigin.clientX-e.touches[0].clientX))return
  const dir=Math.sign(dy)
  swiped=e.cancelable&&canStep()&&advance(dir)
  if(!swiped){
   touchOrigin=null
   if(canStep()){
    const gap=entryDistance(dir)
    if(Number.isFinite(gap))landing={dir,y:scrollY+dir*gap}
   }
  }
 }
 if(swiped&&e.cancelable)e.preventDefault()
},{passive:false})
addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,[contenteditable],dialog'))return
 const dir=({ArrowDown:1,ArrowUp:-1,PageDown:1,PageUp:-1})[e.key]
 if(dir&&canStep()&&advance(dir))e.preventDefault()
})
function drawStory(){
 const story=$('story'), rect=story.getBoundingClientRect()
 if(rect.bottom<0||rect.top>innerHeight*1.6)return
 const distance=filmTravel()
 const current=sceneAt(rect.top,distance)
 const lines=story.querySelectorAll('.lines>div')
 const card=story.querySelector('.tale')
 if(card.dataset.step!==String(current))card.dataset.step=current
 story.querySelectorAll('[data-scene]').forEach((b,i)=>{
  const active=i===current
  const line=lines[i]
  if(line.getAttribute('aria-hidden')!==String(!active)){
   const first=!line.hasAttribute('aria-hidden')
   line.getAnimations().forEach(a=>a.cancel())
   line.style.opacity=active?1:0
   line.setAttribute('aria-hidden',String(!active))
   if(active&&!first&&!still.matches)line.animate(
    [{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:340,easing:'cubic-bezier(.22,1,.36,1)'})
  }
  b.setAttribute('aria-pressed',String(active))
  if(active)b.parentElement.style.setProperty('--active',i)
 })
}
function updateScroll(){
 scheduled=false
 drawStory()
 trackSteps()

}
function queueScroll(){if(!scheduled){scheduled=true;requestAnimationFrame(updateScroll)}}
addEventListener('scroll',queueScroll,{passive:true})
addEventListener('resize',queueScroll)

function selectButtons(name,n){
 document.querySelectorAll('[data-'+name+']').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset[name]===n)))
}
// Fade through the phone's navy surface. Only one capture is ever visible.
function movePhone(host){
 const strip=host.querySelector('.strip')
 const panes=[...strip.children]
 const target=tab
 // The handset holds its pose independently of the screen fade.
 host.dataset.pose=['front','left','right'][target]
 function select(){
  panes.forEach((pane,i)=>pane.hidden=i!==target)
  host.dataset.current=target
 }
 if(host.motion?.target===target)return
 const alpha=Number(getComputedStyle(strip).opacity)
 host.motion?.animation.cancel()
 host.motion=null
 const rect=host.getBoundingClientRect()
 if(still.matches||host.dataset.current===undefined||rect.bottom<0||rect.top>innerHeight){
  select()
  return
 }
 function fade(from,to,duration,done){
  const animation=strip.animate([{opacity:from},{opacity:to}],{
   duration,easing:to?'cubic-bezier(.22,1,.36,1)':'cubic-bezier(.4,0,.7,.4)',fill:'both'
  })
  host.motion={target,animation}
  animation.onfinish=()=>{
   if(host.motion?.animation!==animation)return
   animation.cancel()
   host.motion=null
   if(host.isConnected)done()
  }
 }
 function reveal(){
  select()
  fade(0,1,380,()=>{})
 }
 if(Number(host.dataset.current)!==target)fade(alpha,0,Math.max(1,alpha*210),reveal)
 else if(alpha<1)fade(alpha,1,260,()=>{})
}
function showPhone(){
 selectButtons('tab',tab)
 const note=$('tabnote')
 const copy=[
  T('Send, receive, swap and bridge across networks.','Envoyez, recevez et échangez sur plusieurs réseaux.'),
  T('Set money aside with a withdrawal delay you choose.','Mettez des fonds de côté et fixez le délai de retrait.'),
  T('Review transfers and cancel a waiting withdrawal.','Vérifiez vos envois et annulez un retrait en attente.')
 ][tab]
 if(note.textContent!==copy){
  if(note.textContent&&!still.matches){
   note.getAnimations().forEach(a=>a.cancel())
   note.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.3,0,.15,1)'})
  }
  note.textContent=copy
 }
 const host=$('phone')
 if(!host.children.length){
  host.innerHTML=device('<span class="strip"></span>')
  for(const [i,file] of ['home','waiting','expanded'].entries()){
   const img=new Image()
   img.alt='Ecrin · '+tabs()[i]
   img.className='capture'
   img.lang=fr?'fr-CA':'en'
   img.fetchPriority='low'
   img.src=shot(file)
   const pane=document.createElement('span')
   pane.className='pane'
   pane.append(img)
   host.querySelector('.strip').append(pane)
   img.dataset.view=i
   img.decode().catch(()=>{})
  }
 }
 host.querySelectorAll('img').forEach(img=>img.setAttribute('aria-hidden',String(+img.dataset.view!==tab)))
 movePhone(host)
 const selected=document.querySelector('[data-tab][aria-pressed=true]')
 selected.parentElement.style.setProperty('--active',tab)

}
function rescuePaper(){
 return `<div class="stationery"><div class="sheet">
 <div class="paperTitle">${mark} Ecrin</div>
 <div class="slots">${Array.from({length:12},(_,i)=>`<span>${String(i+1).padStart(2,'0')}</span>`).join('')}</div>
 </div><div class="sleeve"><b>${T('Rescue key','Clé de secours')}</b><span>${T('Can’t open a wallet','Ne peut pas ouvrir un portefeuille')}</span></div></div>`
}

function showTime(){
 selectButtons('hours',hours)
 const clock=$('clock')
 const active=[24,72,168].indexOf(hours)
 $('time').querySelector('.switch').style.setProperty('--active',active)
 if(!clock.firstElementChild){
  clock.innerHTML=`<div class="journal">
   <div class="dateline"><span>${T('Example','Exemple')}</span><span>${T('Monday · 9 am','Lundi · 9 h')}</span></div>
   <div class="waitCard"><img src="/site/card-orbit.webp" alt="" decoding="async">
    <svg class="edge" aria-hidden="true"><rect class="glow" pathLength="100"/><rect pathLength="100"/></svg>
    <span class="brand">${mark}Safe</span>
    <div class="interval"><span></span><span></span></div>
    <div class="windowLabel"></div>
    <div class="ends"><div>${T('Requested','Demande')}<b>${T('Monday · 3 am','Lundi · 3 h')}</b></div><div><span></span><b></b></div></div>
   </div>
   <div class="decision"><span>${coin('usdc')}${T('120 USDC withdrawal','Retrait de 120 USDC')}</span><button></button></div>
  </div>`
 }
 const journal=clock.firstElementChild
 const [number,unit]=journal.querySelector('.interval').children
 const label=journal.querySelector('.windowLabel')
 const button=journal.querySelector('button')
 const [finishLabel,finish]=journal.querySelector('.ends div:last-child').children
 const release=[T('Tuesday','Mardi'),T('Thursday','Jeudi'),T('Next Monday','Lundi suivant')][active]+T(' · 3 am',' · 3 h')
 journal.style.setProperty('--elapsed',600/hours)
 const left=hours-6
 function display(stopped){
  journal.classList.toggle('stopped',stopped)
  number.innerHTML=stopped?T('Cancelled','Annulé'):left>=24?`${Math.floor(left/24)}<small>${T('d','j')}</small> ${left%24}<small>h</small>`:`${left}<small>h</small>`
  unit.textContent=''
  label.textContent=stopped?T('The money stays in your Safe.','Les fonds restent dans votre Safe.'):T('until it can be released','avant qu’il puisse être libéré')
  finishLabel.textContent=stopped?T('Cancelled','Annulé'):T('Earliest release','Retrait possible dès')
  finish.textContent=stopped?T('Monday · 9 am','Lundi · 9 h'):release
  button.textContent=stopped?T('Replay','Rejouer'):T('Cancel','Annuler')
  if(!still.matches){
   for(const el of [number.parentElement,finish]){
    el.getAnimations().forEach(a=>a.cancel())
    el.animate([{transform:'translateY(10px)',opacity:0},{transform:'none',opacity:1}],{duration:560,easing:'cubic-bezier(.3,0,.15,1)'})
   }
  }
 }
 button.onclick=()=>{
  display(!journal.classList.contains('stopped'))
 }
 display(false)
}
const examples=()=>[
 [T('Daily limit','Limite quotidienne'),[
  [T('Current','Actuelle'),'500 USDC',T('Current limit','Limite actuelle'),T('Up to 500 USDC can leave each day.','Vous pouvez retirer jusqu’à 500 USDC par jour.')],
  [T('Lower','Réduire'),'250 USDC',T('Applies immediately','Effet immédiat'),T('A lower limit takes effect as soon as you confirm.','La limite passe à 250 USDC dès votre confirmation.')],
  [T('Raise','Augmenter'),'500 USDC',T('Change pending','En attente'),T('You requested 750 USDC. Until the increase takes effect, your daily limit stays at 500 USDC.','La limite reste à 500 USDC en attendant la hausse à 750 USDC.'),'wait']]],
 [T('Withdrawal delay','Délai de retrait'),[
  [T('Lengthen','Allonger'),T('1 → 3 days','1 → 3 jours'),T('Applies immediately','Effet immédiat'),T('New withdrawals to unapproved addresses will wait three days.','Les nouveaux retraits vers une adresse non approuvée attendront trois jours.')],
  [T('Shorten','Réduire'),T('3 → 1 day','3 → 1 jour'),T('Change pending','En attente'),T('The three-day rule stays in place while the shorter delay waits. Even Ecrin can’t skip the wait.','Le délai reste de trois jours en attendant la réduction. Même Ecrin ne peut pas écourter cette attente.'),'wait']]],
 [T('Trusted addresses','Adresses de confiance'),[
  [T('Add','Ajouter'),'0x4D18…31B9',T('Approval pending','Approbation en attente'),T('Adding an address takes time. Until then, withdrawals to it still have to wait.','L’ajout prend du temps. En attendant, les retraits vers cette adresse restent soumis au délai.'),'wait'],
  [T('Already trusted','Déjà approuvée'),'0x4D18…31B9',T('No withdrawal delay','Sans délai de retrait'),T('Transfers to a pre-approved address can leave immediately, within your daily limit.','Les envois vers une adresse déjà approuvée peuvent partir immédiatement, dans la limite quotidienne.')]]],
 [T('Freeze','Gel'),[
  [T('Before','Avant'),'200 USDC',T('Waiting','En attente'),T('You can cancel this request or freeze the Safe to pause all withdrawals.','Vous pouvez annuler ce retrait ou geler le Safe pour suspendre tous les retraits.'),'wait'],
  [T('Freeze','Geler'),T('Frozen','Gelé'),T('Withdrawals paused','Retraits suspendus'),T('Funds can’t leave during a freeze. Review the end date before you confirm.','Aucun fonds ne peut sortir pendant le gel. Vérifiez la date de fin avant de confirmer.')]]],
 [T('Guardian','Gardien'),[
  [T('Release early','Libérer plus tôt'),'200 USDC',T('Released early','Libéré plus tôt'),T('In an emergency, your guardian can release a withdrawal you asked for before the wait ends. They can’t start one for you.','En cas d’urgence, votre gardien peut libérer avant la fin du délai un retrait que vous avez demandé. Il ne peut pas en demander un à votre place.')],
  [T('Approve','Approuver'),'0x4D18…31B9',T('Approved early','Approuvée plus tôt'),T('Your guardian can approve a new trusted address early. They never move funds on their own.','Votre gardien peut approuver plus tôt une nouvelle adresse de confiance. Il ne déplace jamais de fonds de lui-même.')]]],
 [T('Withdrawal alerts','Alertes de retrait'),[
  [T('Phone','Téléphone'),'200 USDC',T('Phone alert','Alerte sur le téléphone'),T('Get notified when a withdrawal starts. Open Ecrin to check it and cancel while it waits.','Recevez une alerte dès la demande. Ouvrez Ecrin pour vérifier le retrait et l’annuler pendant le délai.')],
  ['Telegram','200 USDC',T('Telegram alert','Alerte Telegram'),T('Get a second alert on Telegram. Check the amount and destination in Ecrin.','Recevez aussi une alerte sur Telegram. Vérifiez le montant et la destination dans Ecrin.')]]]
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
 const context=[
  [T('150 USDC withdrawn today','150 USDC retirés aujourd’hui'),T('Remaining today','Disponible aujourd’hui')+' · '+[350,100,350][rule]+'\u00a0USDC'],
  [T('Request on Monday at 9 am','Demande lundi à 9 h'),T('With a 3-day delay · Thursday at 9 am','Délai de 3 jours · jeudi à 9 h')],
  [T('My wallet · Ethereum','Mon portefeuille · Ethereum'),rule?T('Instant within your limit','Immédiat dans votre limite'):T('Current delay · 24 hours','Délai actuel · 24 h')],
  ['Ethereum · 0x4D18…31B9',rule?T('200 USDC held in your Safe','200 USDC dans votre Safe'):T('You don’t recognize this request','Vous ne reconnaissez pas cette demande')],
  [T('Guardian · Sam','Gardien · Sam'),rule?T('New hardware wallet address','Adresse du portefeuille physique'):T('Your request · Ethereum','Votre demande · Ethereum')],
  ['Ethereum · 0x4D18…31B9',T('Withdrawal requested just now','Retrait demandé à l’instant')]
 ][topic]
 card.querySelector('.scenario').textContent=context.join('  /  ')
 card.querySelector('.effect b').textContent=state
 card.querySelector('.effect p').textContent=body
 if(!still.matches)for(const node of [valueBox,card.querySelector('.effect')]){
  node.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)'})
 }
}
function showDemo(){
 if(!cancelled&&Date.now()>=until){
  $('receipt').innerHTML=`<div class="paper"><div class="row"><b>${mark} Safe</b><span>Simulation</span></div><h3>${T('Ready to release','Retrait prêt')}</h3><p>${T('The delay has ended. This demo moves no funds.','Le délai est écoulé. Cette démo ne déplace aucun fonds.')}</p><button class="pill blue" id="again">${T('Try again','Recommencer')}</button></div>`
  $('again').onclick=()=>{until=Date.now()+237600000;confirming=false;showDemo();tick()}
  return
 }
 $('receipt').innerHTML=`<div class="paper ${cancelled?'ok':''}">
 <div class="row"><b>${mark} Safe</b><span>${T('Simulation','Simulation')}</span></div>
 ${cancelled?`<div role="status" class="success"><i>${ic('check')}</i><h3>${T('Withdrawal cancelled','Retrait annulé')}</h3><p>${T('850 USDC stayed in your Safe.','850 USDC restent dans votre Safe.')}</p></div><button class="pill ghost" id="again">${T('Try again','Recommencer')}</button>`:`
 <div class="amount">${coin('usdc')}850 USDC</div>
 <div class="pairs"><div><span>${T('Requested','Demandée')}</span>${addr}</div><div><span>${T('Alex’s','Celle d’Alex')}</span>${addr.replace('8F21','8F12')}</div>
 <p>${T('The endings don’t match.','Les fins ne correspondent pas.')}</p></div>
 <div class="row">${T('Network','Réseau')}<b>${coin('eth')} Ethereum</b></div>
 <div class="row">${T('Ready to release','Retrait possible dès')}<b>${new Intl.DateTimeFormat(fr?'fr-CA':'en-CA',{weekday:'short',hour:'numeric',minute:'2-digit'}).format(until)}</b></div>
 ${confirming?`<h3>${T('Cancel this withdrawal?','Annuler ce retrait?')}</h3><p>${T('All 850 USDC will stay in your Safe.','Les 850 USDC resteront dans votre Safe.')}</p>
 <button id="confirm" class="pill blue">${T('Confirm cancellation','Confirmer l’annulation')}</button><button id="back">${T('Go back','Retour')}</button>`:`
 <div class="row left">${T('Time left','Temps restant')}<b>${ticker()}</b></div><div class="meter"><i></i></div>
 <button id="cancel" class="pill blue">${T('Cancel withdrawal','Annuler le retrait')}</button>`}`}</div>`
 function step(next,done,id){confirming=next;cancelled=done;showDemo();tick();$(id)?.focus({preventScroll:true})}
 if($('cancel'))$('cancel').onclick=()=>step(true,false,'confirm')
 if($('confirm'))$('confirm').onclick=()=>Date.now()<until?step(false,true,'again'):showDemo()
 if($('back'))$('back').onclick=()=>step(false,false,'cancel')
 if($('again'))$('again').onclick=()=>{until=Date.now()+237600000;step(false,false,'cancel')}
}
function tick(){
 const seconds=Math.max(0,Math.ceil((until-Date.now())/1000))
 if(!seconds&&!cancelled&&!$('again'))showDemo()
 document.querySelectorAll('.timer').forEach(el=>el.textContent=`${Math.floor(seconds/86400)} ${T('d','j')} ${String(Math.floor(seconds/3600)%24).padStart(2,'0')} h ${String(Math.floor(seconds/60)%60).padStart(2,'0')} min`)
 const meter=document.querySelector('.meter i');if(meter)meter.style.width=(100-seconds/2592)+'%'
}
const pinSize=new ResizeObserver(entries=>{
 for(const {target} of entries){
  target.style.setProperty('--panel',target.offsetHeight+'px')
 }
 queueScroll()
})
render()

// Questions open and close smoothly. The browser's own <details> stays in charge, so it works without this too.
document.addEventListener('click',e=>{
 const summary=e.target.closest('details>summary')
 if(!summary||e.defaultPrevented||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const box=summary.parentElement
 e.preventDefault()
 const from=box.offsetHeight,opening=!box.open||box.classList.contains('closing')
 box._move?.cancel()
 box.classList.toggle('closing',!opening)
 box.open=true
 const line=box.offsetHeight-box.clientHeight
 const to=opening?box.offsetHeight:summary.offsetHeight+line
 box.style.overflow='clip'
 const move=box._move=box.animate([{height:from+'px'},{height:to+'px'}],{duration:opening?340:260,easing:'cubic-bezier(.22,1,.36,1)'})
 const done=()=>{if(box._move!==move)return;box._move=null;box.style.overflow='';if(!opening)box.open=false;box.classList.remove('closing')}
 move.onfinish=done
})
setInterval(tick,1000)
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
