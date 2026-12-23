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
Object.assign(paths,{
 key:'M14.5 14.2a6.2 6.2 0 1 0-4.7-4.7L2.5 17V22h5v-3h3v-2zM16 7h.1',
 pages:'M6 6V3h14v15h-3M4 6h13v15H4zM7 10h7M7 13.5h7M7 17h4',
 shield:'M12 2l8 3v6c0 5-4 8.5-8 11-4-2.5-8-6-8-11V5Z M8.5 11l2.5 2.5 4.5-5',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 1 1 5 2.3L12 13v1M12 17v.1',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM10 18h4',
 face:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M8 9v1m8-1v1M9 15q3 3 6 0',
})
const names={
 settings:['Settings','Réglages'],saved:['Settings · Checked','Réglages · Vérifiés'],backup:['Recovery phrase','Phrase de récupération'],checked:['Backup checked','Sauvegarde vérifiée'],first:['First backup','Première sauvegarde'],password:['Password','Mot de passe'],wrong:['Wrong password','Mot de passe incorrect'],words:['12 words','12 mots'],written:['Written down','Copie sur papier'],check:['Check paper copy','Vérifier la copie'],mistake:['Wrong word','Mot incorrect'],correct:['Right word','Mot correct'],done:['Backup confirmed','Sauvegarde confirmée'],keypass:['Private key','Clé privée'],keywrong:['Private key · Error','Clé privée · Erreur'],key:['View private key','Voir la clé privée'],copied:['Key copied','Clé copiée'],security:['Security','Sécurité'],accounts:['Accounts & apps','Comptes et applis'],prefs:['Preferences','Préférences'],support:['Help & about','Aide et informations'],remove:['Remove wallet','Retirer le wallet'],
 typedCheck:['Type a word','Saisir un mot'],typedWrong:['Typed · Incorrect','Saisie · Erreur'],typedRight:['Typed · Correct','Saisie · Correct'],second:['Two correct','Deux mots corrects'],
}
const menu={
security:[
 ['backup','Recovery phrase','Phrase de récupération','pages'],
 ['auto','Auto-lock','Verrouillage auto','clock'],
 ['bio','Face ID or fingerprint','Reconnaissance biométrique','face'],
 ['lock','Lock now','Verrouiller','lock'],
 ['safety','Safe rules and limits','Règles et limites du Safe','shield'],
 ['keypass','Export private key','Exporter la clé privée','key']
],
accounts:[
 ['switch','Switch account','Changer de compte','user'],
 ['contacts','Contacts','Contacts','list'],
 ['report','Monthly report','Rapport mensuel','bars'],
 ['perms','Token permissions','Autorisations des jetons','shield'],
 ['sites','Connected sites','Sites connectés','site'],
 ['wc','Connected apps','Applis connectées','phone'],
 ['net','Networks','Réseaux','site'],
 ['early','Safe on Mainnet · Early access','Safe sur le réseau principal · Accès anticipé','lock']
],
prefs:[
 ['currency','Currency','Devise'],['numbers','Numbers','Nombres'],['language','Language','Langue'],['theme','Appearance','Apparence'],['alerts','Price alerts','Alertes de prix'],['notifications','Notifications','Notifications'],['sounds','Sounds','Sons'],['haptics','Haptics','Vibrations'],['nft','Show collectibles','Afficher les objets de collection'],['small','Hide balances of $1 or less','Masquer les soldes de 1 $ ou moins'],['sort','Order coins by','Trier les actifs par'],['tab','Open in a tab','Ouvrir dans un onglet'],['popup','Open as popup','Ouvrir en fenêtre'],['side','Open in side panel','Ouvrir dans le panneau latéral']
],
support:[
 ['help','Help & support','Aide et assistance'],['problem','Report a problem or idea','Signaler un problème ou une idée'],['whatsnew','What’s new','Nouveautés'],['how','How the Safe works','Fonctionnement du Safe'],['audits','Security and audits','Sécurité et audits'],['crash','Send crash reports','Envoyer les rapports de plantage'],['website','Website','Site web'],['privacy','Privacy','Confidentialité'],['terms','Terms','Conditions']
]}
const noun=()=>T('Private key','Clé privée'),phrase=()=>title('backup'),again=()=>T('Try again','Réessayer')
const samples=['velune','sorali','brinor','lufira','noveli','tirane','orenza','maveli','zelune','rivelo','calune','fioran']
const demoKey='DEMO_ONLY_NOT_A_KEY__XR7V-ZP24-MOCK-ALPHA_58KV-T9WR_0Q2J-B93Z_ECRIN_INVALID_SAMPLE_7X2P_END'
const targets=[2,6,10]
let checked=false,keyboard=false,typed=false,fail=false,wrote=false,step=0,choice=-1,first=false,copied=false,copyTimer,unlocked=''
const crest=(i,cls='')=>'<div class="crest '+cls+'">'+ico(i,34)+'</div>'
const intro=(icon,h,p,cls='')=>'<div class="intro center">'+(icon==='gem'?mark(checked&&!gate()?3:0):icon?crest(icon,cls):'')+'<h2>'+h+'</h2><p>'+p+'</p></div>'
const warn=s=>'<div class="warning">'+ico('alert',18)+'<span>'+s+'</span></div>'
const summary=rows=>'<div class="group summary">'+rows.map(([a,b])=>'<div class="pair"><p>'+a+'</p><b>'+b+'</b></div>').join('')+'</div>'
const hint=()=>checked?T('Paper copy checked','Copie papier vérifiée'):T('Paper copy not checked','Copie papier non vérifiée')
const toggles={bio:true,sounds:true,haptics:true,nft:false,small:false,crash:false,notifications:true,alerts:false,early:false}
function optionRow([id,en,f,ic]){
 const label=T(en,f)
 if(Object.hasOwn(toggles,id))return btn(id,(ic?ico(ic,19):'')+'<span class="grow">'+label+'</span><i class="toggle"></i>','item','role="switch" aria-checked="'+toggles[id]+'"')
 const value={backup:hint(),auto:'15 min',switch:T('Account 1','Compte 1'),currency:'USD',numbers:T('1,234.56','1 234,56'),language:T('English','Français'),theme:light?T('Light','Clair'):T('Dark','Sombre'),sort:T('Value','Valeur'),net:T('All networks','Tous les réseaux'),wc:'0',sites:'0',contacts:'2',perms:'0',audits:T('Not audited','Non audité'),safety:'24 h',report:T('December','Décembre')}
 if(id==='backup')return row(id,label,ic,hint())
 return row(id,label,ic,'',(value[id]?'<small class="value">'+value[id]+'</small>':'')+ico('next',16))
}
function settings(){
 const card=checked?'':btn('backup','<i></i><span class="grow">'+T('Recovery phrase','Phrase de récupération')+'<small>'+hint()+'</small></span>'+ico('next',18),'attn')
 const r=optionRow
 if(menu[k]){
  const collection=menu[k]
  const groups=k==='prefs'?[collection.slice(0,4),collection.slice(4,8),collection.slice(8,11),collection.slice(11)]:k==='accounts'?[collection.slice(0,3),collection.slice(3,6),collection.slice(6)]:k==='security'?[collection.slice(0,5),collection.slice(5)]:[collection.slice(0,3),collection.slice(3)]
  return '<div class="settings">'+groups.map((g,j)=>(k==='prefs'&&j===3?'<div class="label">Chrome</div>':k==='security'&&j===1?'<div class="label">'+T('Private access','Accès privé')+'</div>':'')+'<div class="group stackgroup">'+g.map(r).join('')+'</div>').join('')+(k==='security'?btn('remove',T('Remove wallet from this phone','Retirer le wallet de ce téléphone'),'danger'):'')+'</div>'
 }
 return '<div class="settings">'+card+'<div class="label">'+title('security')+'</div><div class="group">'+menu.security.slice(checked?0:1,4).map(r).join('')+row('security',T('All security settings','Tous les réglages de sécurité'),'shield')+'</div><div class="label">'+T('Wallet','Wallet')+'</div><div class="group">'+row('accounts',title('accounts'),'user')+row('prefs',title('prefs'),'tune')+row('support',title('support'),'help')+'</div></div>'
}
const keyState=()=>['keypass','keywrong','key','copied'].includes(k)
const gate=()=>['password','wrong','keypass','keywrong'].includes(k)
const onPaper=()=>['words','written'].includes(k)
const later=(i=k)=>['typedCheck','typedWrong','typedRight'].includes(i)
const quiz=()=>later()||['check','mistake','correct','second'].includes(k)
let entry=''
function mark(n){
 const path='d="M90 15 154 90 90 165 26 90Z" pathLength="3" fill="none" stroke="currentColor" stroke-width="10" stroke-linejoin="round"'
 return '<svg viewBox="0 0 180 180" class="mark" aria-hidden="true"><path '+path+' opacity=".22"/><path '+path+' class="ink" stroke-dasharray="3" stroke-dashoffset="'+(3-n)+'"/><path d="M90 57 119 90 90 123 61 90Z" fill="currentColor"/></svg>'
}
function draw(n){
 if(!reduce())$('.ink').animate([{strokeDashoffset:String(4-n)},{strokeDashoffset:String(3-n)}],{duration:360,easing:'cubic-bezier(.2,.75,.2,1)'})
}
const demo=()=>T('Preview only · Tap the field to use the sample password. Never enter a real one.','Aperçu · Touchez le champ pour utiliser le mot de passe fictif. Ne saisissez rien de réel.')
function gatePage(){
 const purpose=keyState()?T('View your private key','Voir votre clé privée'):(later(target)||['check','correct','mistake','second'].includes(target))?T('Check your paper copy','Vérifier la copie papier'):T('View your 12 words','Voir vos 12 mots')
 const sub=T('Enter your password for Account 1.','Entrez le mot de passe du compte 1.')
 return '<div class="gate">'+intro(keyState()?'key':'gem',purpose,sub)+btn('type',ico('lock',18)+(typed?'••••••••••':title('password')),'field '+(typed?'full ':'')+(fail?'error':''),'aria-label="'+title('password')+'"')+'<div class="feedback bad" role="status">'+(fail?T('Incorrect password. Try again.','Mot de passe incorrect. Réessayez.'):'')+'</div></div>'
}
function keys(){
 return '<div class="keybed" aria-hidden="true">'+(fr?['AZERTYUIOP','QSDFGHJKLM','WXCVBN']:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']).map(s=>'<div class="row">'+[...s].map(l=>'<span>'+l+'</span>').join('')+'</div>').join('')+'<div class="row"><span>123</span><span class="space">'+T('space','espace')+'</span><span class="return">'+T('return','retour')+'</span></div></div>'
}
const copyButton=(key)=>btn('copy',ico(copied?'check':'copy',17)+(copied?T('Copied','Copié'):key?T('Copy private key','Copier la clé privée'):T('Copy the words','Copier les mots')),'copy '+(copied?'done':''),'aria-live="polite"')
function paper(){
 return '<p>'+T('Write these words on paper in numbered order.','Notez ces mots sur papier dans l’ordre indiqué.')+'</p><ol class="paper">'+samples.map((s,j)=>'<li><small>'+String(j+1).padStart(2,'0')+'</small>'+s+'</li>').join('')+'</ol>'+warn(T('Keep your words private. Ecrin will never ask for them.','Gardez vos mots secrets. Ecrin ne vous les demandera jamais.'))+copyButton(false)
}
function secret(){
 return '<div class="keypage">'+intro('key','Ethereum',T('For Account 1 only','Pour le compte 1 uniquement'))+'<div class="group keybox"><span class="label">'+T('Sample key','Clé fictive')+'</span><code class="code">'+demoKey.match(/.{1,23}/g).map(s=>'<span>'+s+'</span>').join('')+'</code>'+copyButton(true)+'</div>'+warn(T('Anyone with this key can use this account. Never paste it on a website.','Toute personne ayant cette clé peut utiliser ce compte. Ne la collez jamais sur un site web.'))+'</div>'
}
function check(){
 const ix=targets[step],correct=choice===ix
 const options=[[4,2,11,8,1,7],[3,9,1,6,8,0],[5,8,3,7,10,1]][step]
 const progress=Math.min(2,step+Number(correct))
 const introText=later()?T('Type this word from your paper copy.','Saisissez ce mot de votre copie papier.'):T('Which word is in this position on your paper?','Quel mot est à cette place sur votre feuille ?')
 const label=T('Word ','Mot ')+(ix+1)
 const field='<input id="answer" class="field '+(choice===-2?'error':'')+'" aria-label="'+label+'" aria-describedby="result" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="12" '+(correct?'readonly':'')+'>'
 const grid='<div class="choices">'+options.map(j=>btn('choose'+j,samples[j]+(choice===j?ico(correct?'check':'x'):'<i class="optionmark"></i>'),'choice '+(choice===j?correct?'right':'wrong':''),correct?'disabled':'')).join('')+'</div>'
 return '<div class="challenge"><div class="intro center">'+mark(progress)+'<small>'+T('Check ','Étape ')+(step+1)+T(' of 3',' sur 3')+'</small><h2>'+label+'</h2><p>'+introText+'</p></div>'+(later()?field:grid)+'<div id="result" role="status" class="feedback '+(correct?'green':'bad')+'">'+(choice===-1?'':correct?T('Correct.','Correct.'):T('Check your paper and try again.','Relisez votre feuille et réessayez.'))+'</div></div>'
}
let target='',openedFrom='backup'
function body(){
 if(k==='settings'||k==='saved'||menu[k])return settings()
 if(gate())return gatePage()
 if(onPaper()&&unlocked==='phrase')return paper()
 if((k==='key'||k==='copied')&&unlocked==='key')return secret()
 if(quiz()&&unlocked==='phrase')return check()
 if(k==='remove')return intro('alert',T('Remove this wallet?','Retirer ce wallet ?'),T('This removes access on this device. Make sure you have a checked paper copy before continuing.','Vous perdrez l’accès sur cet appareil. Vérifiez votre copie papier avant de continuer.'))+summary([[T('Account','Compte'),T('Account 1','Compte 1')],[T('Backup','Sauvegarde'),checked?T('Checked','Vérifiée'):T('Not checked','Non vérifiée')]])
 if(k==='done')return intro('gem',T('Backup confirmed','Sauvegarde confirmée'),T('Your paper copy matches. Keep it somewhere private, away from this phone.','Votre copie papier est exacte. Gardez-la en lieu sûr, loin de ce téléphone.'),'good')+summary([[T('Backup','Sauvegarde'),'<span class="green">'+T('Checked','Vérifiée')+'</span>'],[T('Method','Méthode'),T('Paper copy','Copie papier')]])
 return intro('gem',first?T('Make a paper backup','Préparez une copie papier'):hint(),checked?T('Keep your paper copy somewhere private. You can check it again whenever you need to.','Gardez votre copie papier en lieu sûr. Vous pouvez la vérifier à nouveau à tout moment.'):T('Your 12 words let you restore this wallet on another device. Have paper and a pen ready.','Vos 12 mots permettent de retrouver ce wallet sur un autre appareil. Préparez du papier et un stylo.'),checked?'good':'')+
 summary([[T('Account','Compte'),T('Account 1','Compte 1')],[T('Recovery phrase','Phrase de récupération'),T('12 words','12 mots')]])+
 (!first?'<div class="section">'+row(checked?'reveal':'verify',checked?T('View my 12 words','Voir mes 12 mots'):T('I already have a paper copy','J’ai déjà une copie papier'),checked?'pages':'check')+'</div>':'')
}
function footer(){
 if(gate())return btn('unlock',T('Continue','Continuer'),'pill primary',typed&&!fail?'':'disabled')
 if(onPaper())return btn('wrote','<span class="square '+(wrote?'checked':'')+'">'+(wrote?ico('check',16):'')+'</span>'+T('I wrote it down','J’ai noté les 12 mots'),'checkline','aria-pressed="'+wrote+'"')+btn('verify',T('Check my paper copy','Vérifier ma copie papier'),'pill primary',wrote?'':'disabled')
 if(later()&&choice!==targets[step])return btn('submit',T('Check word','Vérifier le mot'),'pill primary',entry?'':'disabled')
 if(quiz())return btn('continue',step===2?T('Finish','Terminer'):T('Continue','Continuer'),'pill primary',choice===targets[step]?'':'disabled')
 if(k==='key'||k==='copied'||k==='done')return pill('finish',T('Done','Terminé'))
 if(k==='remove')return pill('back',T('Keep my wallet','Garder mon wallet'))+btn('stop',T('Review removal','Vérifier le retrait du wallet'),'secondary')
 if(['backup','first','checked'].includes(k))return checked?pill('verify',T('Check my paper copy','Vérifier ma copie papier')):pill('reveal',T('View my 12 words','Voir mes 12 mots'))+(first?btn('later',T('Later','Plus tard'),'secondary'):'')
 return ''
}
function paint(){
 F.classList.toggle('typing',keyboard&&(gate()||later()))
 const heading=keyState()?noun():onPaper()||gate()||['checked','first','backup'].includes(k)?phrase():quiz()||k==='done'?T('Check backup','Vérifier la copie'):k==='saved'?title('settings'):title(k)
 const start=k==='settings'||k==='saved'
 let feet=footer()
 ui.innerHTML='<header>'+(start?'<span style="width:44px"></span>':ib('back','back',T('Back','Retour')))+'<h1>'+heading+'</h1><span style="width:44px"></span></header><main tabindex="-1">'+body()+'</main>'+(feet?'<div class="foot securityFoot">'+feet+'</div>':'')+audit()+(keyboard&&(gate()||later())?keys():'')
 $('#keys').hidden=!gate()&&!later();$('#keys').textContent=keyboard?T('Hide keyboard','Masquer le clavier'):T('Keyboard','Clavier')
 if($('#answer')){
  const input=$('#answer')
  input.value=entry
  input.onpaste=e=>e.preventDefault()
  input.oninput=()=>{
   entry=input.value.replace(/[^a-z]/gi,'').toLowerCase()
   input.value=entry
   choice=-1;input.classList.remove('error');$('#result').textContent=''
   $('[data-id="submit"]').disabled=!entry
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&entry&&!input.readOnly)act('submit')}
 }
 note(later()?T('Preview · Use invented words only. Never enter a real recovery word.','Aperçu · Utilisez uniquement des mots fictifs.'):gate()?demo():T('Design preview · Invented examples · Copy feedback is simulated','Aperçu · Exemples fictifs · Copie simulée'))
}
function reset(i){
 clearTimeout(copyTimer);historyStack=[];entry='';unlocked='';step=i==='second'||i==='typedWrong'||i==='typedRight'?1:0;target='';first=i==='first';wrote=false;checked=['saved','checked','done'].includes(i)
 fail=['wrong','keywrong'].includes(i);typed=fail;keyboard=false;choice=i==='mistake'?4:i==='correct'?2:-1;copied=false
 if(i==='second'||i==='typedRight')choice=6
 if(i==='typedWrong')choice=-2
 if(later(i))entry=i==='typedWrong'?'orensa':i==='typedRight'?'orenza':'brin'
 if(later(i)||i==='second'||['words','written','key','copied','check','mistake','correct'].includes(i)){target=i;i=['key','copied'].includes(i)?'keypass':'password'}
 k=i;keyboard=gate()&&device.selectedIndex===3
 layout()
}
function act(id){
 if(id==='back'){
  if(onPaper()||gate()||quiz()||['key','copied','done'].includes(k)){
   const to=keyState()?'security':checked?'checked':'backup';reset(to);return
  }
  if(!historyStack.length){reset(checked?'saved':'settings');return}
  back();return
 }
 if(id==='type'){typed=true;fail=false;keyboard=true;redraw();return}
 if(id==='unlock'&&gate()&&typed&&!fail){
  const key=keyState()
  unlocked=key?'key':'phrase';copied=target==='copied';wrote=target==='written'
  typed=false;keyboard=false;k=target||(key?'key':'words');target='';keyboard=later()&&choice!==targets[step];layout('open');return
 }
 if(id==='reveal'||id==='keypass'){
  target='';unlocked='';typed=fail=false;keyboard=device.selectedIndex===3
  enter(id==='reveal'?'password':'keypass');return
 }
 if(id==='wrote'){wrote=!wrote;redraw();return}
 if(id==='verify'){entry=''
  if(onPaper()&&!wrote)return
  step=0;choice=-1
  if(unlocked!=='phrase'){target=checked?'typedCheck':'check';fail=typed=false;keyboard=device.selectedIndex===3;enter('password');return}
  k=checked?'typedCheck':'check';keyboard=later();layout('open');return
 }
 if(Object.hasOwn(toggles,id)){
  toggles[id]=!toggles[id]
  $('[data-id="'+id+'"]').setAttribute('aria-checked',toggles[id]);return
 }
 if(id==='submit'&&later()&&entry&&choice!==targets[step]){
  const ok=entry===samples[targets[step]]
  choice=ok?targets[step]:-2
  keyboard=!ok;redraw()
  if(ok&&step<2)draw(step+1)
  if(!ok){$('#answer').focus();$('#answer').select()}
  return
 }
 if(id.startsWith('choose')&&quiz()&&!later()&&choice!==targets[step]){
  choice=Number(id.slice(6));redraw();if(choice===targets[step]&&step<2)draw(step+1);return
 }
 if(id==='continue'&&choice===targets[step]){
  entry=''
  if(step===2){checked=true;unlocked='';k='done';keyboard=false}
  else{step++;choice=-1;k=later()?'typedCheck':'check';keyboard=later()}
  layout('open');if(k==='done')draw(3);return
 }
 if(id==='copy'&&unlocked){
  clearTimeout(copyTimer);copied=true;redraw()
  copyTimer=setTimeout(()=>{if(copied&&unlocked){copied=false;redraw()}},1700);return
 }
 if(id==='finish'||id==='later'){reset(checked?'saved':'settings');return}
 if(id==='backup'){enter(checked?'checked':'backup');return}
 if(id==='theme'){light=!light;redraw();return}
 if(id==='language'){fr=!fr;redraw();return}
 if(menu[id]||id==='remove'){enter(id);return}
 note(T('Design boundary · No settings changed','Aperçu · Aucun réglage modifié'))
}
$('#keys').onclick=()=>{keyboard=!keyboard;redraw()}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&unlocked)reset(unlocked==='key'?'keypass':'password')
})
reset('settings')
