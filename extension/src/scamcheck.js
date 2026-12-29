// The scam check: you paste a message, a link or an address, and Ecrin says what it recognises. Everything here runs on
// this device; nothing pasted is sent anywhere. Plain checks, no guessing: it never says something is safe, only that
// nothing known was found. (Links are compared with the same public scam lists as websites, see sitecheck.js.)
import { KNOWN, base } from "./sitecheck.js";

/** The text as a person reads it: hidden characters out, look-alike full-width letters back to normal, one kind of quote. */
export const plain = (s) => String(s || "").normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, "").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[^\S\n]+/g, " ").trim();

/** Whether a text holds recovery words: twelve or more in a row from the list the words come from. A sentence never has
 *  twelve in a row; numbers, commas and new lines between them ("1. apple 2. river") don't hide them. */
export function hasPhrase(text, words) {
  const W = words instanceof Set ? words : new Set(words); let run = 0; const seen = new Set();
  for (const w of plain(text).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)) {
    if (W.has(w)) { run++; seen.add(w); if (run >= 12 && seen.size >= 8) return true; } else { run = 0; seen.clear(); }
  }
  return false;
}

const TLDS = "com|org|net|io|app|xyz|finance|fi|co|ai|dev|me|info|site|online|top|live|link|click|shop|store|club|pro|vip|cc|gg|sh|so|ag|trade|exchange|network|foundation|money|cash|world|website|space|tech|cloud|support|help|claims|domains|pump|fun|art|games|biz|us|uk|ca|fr|de|eu|ru|cn|in|to|tv|ws|page|run|today|life|icu|lol|buzz|web3|wallet|crypto|zone|team|ltd|group|digital|agency|center|services|solutions|win|bid|market|markets|capital|fund|financial|tax|ly|gd|gl|gy|it|es|be|nl|ch|pl|br|au|jp|kr|id|ph|ng|ke|za|mx|ar|cl|pe|la|ac|im|lt|ee|cz|at|se|no|dk|gr|pt|tr|ua|vn|th|my|hk|sg|nz|ie|tc|to|bond|cfd|sbs|rest|bar|cam|monster|quest|lat|gift|gifts|bonus|rewards|claim|mint|nft|blog|email|chat|social|media|studio|systems|computer|company|limited|expert|guru|plus|direct|express|report|reviews|news";
const LINK = new RegExp(String.raw`(?:h(?:tt|xx)ps?:\/\/[^\s<>"')\]]+)|(?:[\p{L}\p{N}._%+-]+@)?(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:${TLDS})(?![\p{L}\p{N}-])(?:\/[^\s<>"')\]]*)?`, "giu");
const SHORT = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rebrand.ly", "shorturl.at", "ow.ly", "rb.gy", "t.ly", "tiny.cc", "s.id", "lnkd.in"]);

/** The websites a text points to, as the browser would open them: [{ host, trick }]. trick: a familiar name placed before
 *  an @, which isn't where the link goes ("https://uniswap.org@other.com" opens other.com). */
export function linksIn(text) {
  const out = new Map(), t = plain(text).replace(/\[\.\]|\(\.\)|\[dot\]/gi, ".");
  for (const m of t.matchAll(LINK)) {
    let u = m[0].replace(/[.,;:!?]+$/, ""); const scheme = /^h(tt|xx)ps?:\/\//i.test(u), mail = !scheme && u.includes("@") && !u.split("@")[0].includes("/");
    if (mail) u = u.slice(u.indexOf("@") + 1);
    u = scheme ? u.replace(/^hxxp/i, "http") : "https://" + u;
    try { const x = new URL(u), host = x.hostname.replace(/\.+$/, ""); if (host) out.set(host, { host, trick: out.get(host)?.trick || !!x.username, mail: mail && (out.get(host)?.mail ?? true) }); } catch (_) { /* not a link */ }
  }
  return [...out.values()].slice(0, 12);
}

const ADDR = [/\b0x[0-9a-fA-F]{64}\b/g, /\b0x[0-9a-fA-F]{40}\b/g, /\b(?:bc1|tb1)[02-9ac-hj-np-z]{25,71}\b/g, /\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g, /\br[1-9A-HJ-NP-Za-km-z]{24,34}\b/g, /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g];
export function addressesIn(text) {
  let t = plain(text).replace(/h(?:tt|xx)ps?:\/\/\S+/gi, " "); const out = new Set();
  for (const re of ADDR) t = t.replace(re, (a) => { if (/\d/.test(a)) out.add(a); return " "; });
  return [...out].slice(0, 8);
}

// Without accents: "bloqué" and "bloque" read the same, and a pattern's edges fall where the words do.
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, ""), rx = (re) => new RegExp(fold(re.source), re.flags);
// What scammers write, in English and French. `s` is how much it says by itself: 3 is a scam on its own, 1 needs company.
const SECRET = String.raw`(?:(?:recovery|seed|secret|backup|mnemonic|wallet) ?(?:phrase|words?|key)|private keys?|(?:12|24|twelve|twenty-four)[ -]?words?|phrase (?:de récupération|secrète|de sauvegarde)|clés? privées?|(?:12|24|douze|vingt-quatre) mots|mots de récupération|seed)`;
const NEVER = /\b(?:never|don't|do not|does not|doesn't|won't|will not|nobody|no one|without|jamais|n'?[a-zé]+(?: [a-zé]+)? (?:pas|jamais)|ne [a-zé']+(?: [a-zé']+)? (?:pas|jamais)|personne ne|sans)\b/i;
const ASK = String.raw`(?:enter|send|share|provide|confirm|verify|validate|give|submit|import|type|tell|show|need|require|input|paste|entrez|entrer|envoyez|envoyer|partagez|partager|fournissez|fournir|confirmez|confirmer|vérifiez|vérifier|validez|valider|donnez|donner|saisissez|saisir|importez|collez|tapez|communiquez)`;
const RULES = [
  ["double", 3, /\b(?:double|triple|multiply) (?:your|any|all)\b.{0,40}\b(?:crypto|btc|bitcoin|eth|sol|usdt|usdc|coins?|money|deposit|investment)|\bsend\b.{0,50}\b(?:get|receive)\b.{0,30}\b(?:back|double|twice|2x|x2)\b|\b(?:doubl|tripl|multipli)(?:ez|er)\b.{0,40}\b(?:crypto|bitcoin|mise|argent|dépôt|investissement)|\benvoy(?:ez|er)\b.{0,50}\brecev(?:ez|oir)\b.{0,30}\b(?:double|retour|2x|x2)/i],
  ["payout", 3, /\bpay\b.{0,40}\b(?:tax|fee|deposit|gas)\b.{0,40}\b(?:withdraw|unlock|release|receive|claim)|\bpay(?:ez|er)\b.{0,40}\b(?:taxe|impôt|frais|dépôt)\b.{0,40}\b(?:retirer|débloquer|libérer|recevoir|réclamer)/i],
  ["sync", 3, /\b(?:validate|synchroni[sz]e|sync|rectify|re-?activate|whitelist|authenticate) (?:your|the) (?:crypto )?wallet|\bwallet (?:validation|synchroni[sz]ation|rectification)|\b(?:valid|synchronis|réactiv|authentifi)(?:ez|er) (?:votre|le) (?:portefeuille|wallet)/i],
  ["remote", 2, /\b(?:anydesk|teamviewer|rustdesk|ultraviewer|quick ?support|screen ?share|share your screen|partage(?:z)? (?:votre|d')\s?écran)\b/i],
  ["recover", 2, /\b(?:recover|retrieve|get back)\b.{0,30}\b(?:lost|stolen|scammed)\b.{0,30}\b(?:crypto|funds?|coins?|money|bitcoin|wallet)|\brecovery (?:expert|agent|specialist|hacker|service)|\brécupér(?:er|ez)\b.{0,30}\b(?:argent|crypto|fonds|cryptos)\b.{0,30}\b(?:volé|perdu)/i],
  ["profit", 2, /\bguaranteed\b.{0,30}\b(?:profits?|returns?|income|gains?)|\b(?:profits?|returns?|gains?) (?:are |is )?guaranteed|\brisk[- ]free\b.{0,30}\b(?:profits?|returns?|investment)|\b\d+ ?% (?:daily|per day|a day|weekly|par jour|par semaine)|\b(?:gains?|rendements?|profits?) garantis?/i],
  ["support", 1, /\b(?:support (?:team|agent|desk|center|centre)|customer (?:support|service|care)|help ?desk|security (?:team|department)|service (?:client|à la clientèle)|équipe (?:de )?(?:support|sécurité|assistance)|service d'assistance)\b/i],
  ["contact", 1, /\b(?:dm me|message me|text me|write me|contact (?:me|him|her|us) (?:on|via|at)|whats ?app|t\.me\/|on telegram|écrivez-moi|contactez-moi|sur (?:telegram|whatsapp))/i],
  ["claim", 1, /\b(?:claim|collect) (?:your|the|my|free)\b|\b(?:free|exclusive) (?:airdrop|mint|tokens?|nft|coins?)\b|\bairdrop\b|\byou(?:'ve| have) (?:won|been (?:selected|chosen))|\bréclamez\b|\bvous avez (?:gagné|été (?:sélectionné|choisi))|\b(?:jetons|cryptos?) gratuit/i],
  ["hurry", 1, /\b(?:within|in the next) \d+ ?(?:h|hours?|minutes?|min)\b|\b(?:immediately|urgent(?:ly)?|act (?:now|fast)|last chance|final (?:notice|warning)|expires? (?:today|soon|in))\b|\b(?:account|wallet|funds?|assets?)\b.{0,40}\b(?:suspended|locked|blocked|frozen|restricted|disabled|compromised|at risk|lost)\b|\b(?:sous|d'ici|dans les) \d+ ?(?:h|heures?|minutes?|prochaines)\b|\b(?:immédiatement|dernière chance|agissez vite|expire (?:bientôt|aujourd'hui))\b|\b(?:compte|portefeuille|wallet|fonds)\b.{0,40}\b(?:suspendu|bloqué|gelé|verrouillé|compromis|perdu|en danger)/i],
];

const RULES_F = RULES.map(([id, w, re]) => [id, w, rx(re)]), NEVER_F = rx(NEVER), SECRET_F = new RegExp(fold(SECRET), "i");
const NEAR = new RegExp(fold(String.raw`\b${ASK}\b.{0,70}\b${SECRET}|\b${SECRET}.{0,40}\b(?:is required|required|needed|to (?:continue|proceed|verify|restore access)|pour (?:continuer|vérifier)|est (?:requise?|nécessaire))`), "i");
/** What the words of a text say, without its links or addresses: [[id, weight]]. */
export function wordsOf(text) {
  const out = [], t = fold(plain(text)).replace(/\n+/g, ". ");
  // Asking for the recovery words, sentence by sentence: "never share your recovery phrase" is good advice, not a scam.
  let ask = 0;
  for (const s of t.split(/(?<=[.!?;])\s+/)) {
    if (SECRET_F.test(s) && NEAR.test(s) && !NEVER_F.test(s)) ask = 3;
  }
  if (ask) out.push(["words", 3]);
  for (const [id, w, re] of RULES_F) if (re.test(t)) out.push([id, w]);
  return out;
}

/**
 * Everything the check found: { level, why }. level: "phrase" (recovery words were pasted: they're to be cleared at once),
 * "scam", "look" or "none". why: [[id, detail]] in the order that matters most.
 * tools: { words: the recovery word list, site(host) → { phish, like, listed }, knows(address) → "own"|"used"|null,
 * twin(address) → the address of yours it imitates, or null }.
 */
export async function scamCheck(text, { words = [], site, knows, twin } = {}) {
  if (hasPhrase(text, words)) return { level: "phrase", why: [] };
  const why = [], more = []; let score = 0, listed = true;
  const add = (id, w, d) => { score += w; why.push([id, d, w]); };
  for (const [id, w] of wordsOf(text)) add(id, w);
  for (const { host, trick, mail } of linksIn(text)) {
    const b = base(host), r = await Promise.resolve(site?.(host)).catch(() => null);
    if (r?.phish) { add("listed", 3, host); continue; }
    if (trick) add("trick", 3, host);
    if (r?.like) add(r.like.kind === "chars" ? "letters" : "like", 2, r.like.like ? [host, r.like.like] : host);
    else if (SHORT.has(b)) add("short", 1, host);
    else if (/^\d+\.\d+\.\d+\.\d+$|^\[/.test(host)) add("number", 1, host);
    else if (KNOWN.some((k) => b === k)) more.push([mail ? "realmail" : "real", host, 0]);
    else if (r && r.listed !== false) more.push(["unlisted", host, 0]);
    if (!r || r.listed === false) listed = false;
  }
  for (const a of addressesIn(text)) {
    const k = await Promise.resolve(knows?.(a)).catch(() => null), t = k ? null : await Promise.resolve(twin?.(a)).catch(() => null);
    if (t) add("twin", 3, [a, t]); else more.push([k === "own" ? "mine" : k ? "used" : "newaddr", a, 0]);
  }
  why.sort((x, y) => y[2] - x[2]);
  if (!listed) more.push(["nolist", null, 0]);
  return { level: score >= 3 ? "scam" : score ? "look" : "none", why: [...why, ...more].map(([id, d]) => [id, d]), score };
}

/** One finding, in a sentence. short(address) shortens it the way the wallet does. */
export function scamSay(id, d, fr, short = (a) => a) {
  const T = (en, f) => (fr ? f : en), h = Array.isArray(d) ? d[0] : d;
  switch (id) {
    case "words": return T("It asks for your recovery words or private key. Nobody honest ever does.", "On vous demande vos mots de récupération ou votre clé privée. Personne d'honnête ne fait ça.");
    case "listed": return T(`${h} is on a public list of scam websites.`, `${h} figure sur une liste publique de sites d'arnaque.`);
    case "trick": return T(`The link shows a familiar name, but it opens ${h}.`, `Le lien montre un nom familier, mais il ouvre ${h}.`);
    case "twin": return T(`${short(h)} starts and ends like ${short(d[1])}, an address you use, but it's a different one.`, `${short(h)} commence et finit comme ${short(d[1])}, une adresse que vous utilisez, mais c'en est une autre.`);
    case "double": return T("It promises to send back more than you send. That's always a scam.", "On promet de vous renvoyer plus que ce que vous envoyez. C'est toujours une arnaque.");
    case "payout": return T("It asks you to pay before you can withdraw. That's a classic trap.", "On vous demande de payer avant de pouvoir retirer. C'est un piège classique.");
    case "sync": return T("It asks you to validate or sync your wallet. No wallet needs that.", "On vous demande de valider ou de synchroniser votre portefeuille. Aucun portefeuille n'en a besoin.");
    case "like": return T(`${h} resembles ${d[1]}, but it isn't that site.`, `${h} ressemble à ${d[1]}, mais ce n'est pas ce site.`);
    case "letters": return T(`${h} may use letters that imitate others.`, `${h} utilise peut-être des lettres qui en imitent d'autres.`);
    case "remote": return T("It mentions sharing your screen or controlling your device.", "Il est question de partager votre écran ou de contrôler votre appareil.");
    case "recover": return T("It offers to get lost crypto back. People who promise that are almost always scammers.", "On offre de récupérer des cryptos perdues. Ceux qui le promettent sont presque toujours des escrocs.");
    case "profit": return T("It promises a sure profit. Nobody can.", "On promet un gain assuré. Personne ne le peut.");
    case "support": return T("It says it comes from a support or security team.", "Le message dit venir d'une équipe d'assistance ou de sécurité.");
    case "contact": return T("It takes you to a private chat.", "On vous amène vers une conversation privée.");
    case "claim": return T("It offers something free or something to claim.", "On vous offre quelque chose de gratuit ou à réclamer.");
    case "hurry": return T("It puts pressure on you: a deadline, or an account in danger.", "On vous met de la pression : un délai, ou un compte en danger.");
    case "short": return T(`${h} hides where the link really goes.`, `${h} cache où mène vraiment le lien.`);
    case "number": return T(`${h} is a number, not a name. Real services have a name.`, `${h} est un numéro, pas un nom. Les vrais services ont un nom.`);
    case "real": return T(`${h} is the address of a well-known app.`, `${h} est l'adresse d'une application connue.`);
    case "realmail": return T(`The email address ends in ${h}. A sender's address can be faked.`, `L'adresse courriel se termine par ${h}. L'adresse d'un expéditeur peut être imitée.`);
    case "unlisted": return T(`${h} isn't on the scam lists Ecrin checks.`, `${h} n'est pas sur les listes d'arnaques qu'Ecrin consulte.`);
    case "nolist": return T("The public scam lists couldn't be loaded, so the link wasn't compared with them.", "Les listes publiques d'arnaques n'ont pas pu être chargées : le lien n'y a pas été comparé.");
    case "mine": return T(`${short(h)} is your own address.`, `${short(h)} est votre propre adresse.`);
    case "used": return T(`${short(h)} is an address you know.`, `${short(h)} est une adresse que vous connaissez.`);
    case "newaddr": return T(`You've never sent to ${short(h)} from Ecrin. Ecrin can't tell whose it is.`, `Vous n'avez jamais envoyé à ${short(h)} avec Ecrin. Ecrin ne peut pas savoir à qui elle est.`);
    default: return "";
  }
}
