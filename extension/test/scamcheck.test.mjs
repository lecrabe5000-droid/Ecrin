// The scam check on real-looking messages, good and bad, in English and French. Run: node extension/test/scamcheck.test.mjs
globalThis.chrome = { storage: { local: { get: async () => ({}), set: async () => {} } } };
const { scamCheck, hasPhrase, linksIn, addressesIn } = await import("../src/scamcheck.js");
const { lookalike } = await import("../src/sitecheck.js");
const { wordlist } = await import("@scure/bip39/wordlists/english");
const { generateMnemonic } = await import("@scure/bip39");
let bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log("FAIL", n, "\n  got", JSON.stringify(a), "\n  want", JSON.stringify(b)); } };
const MINE = "0x1234567890abcdef1234567890abcdef12345678", PAL = "0xAb58012345678901234567890123456789aB9999";
const tools = { words: wordlist, site: async (h) => ({ phish: /(^|\.)claim-sol\.live$/.test(h), like: lookalike(h), listed: true }),
  knows: (a) => (a.toLowerCase() === MINE ? "own" : a === PAL ? "used" : null), twin: (a) => (a.slice(0, 6) === PAL.slice(0, 6) && a.slice(-4) === PAL.slice(-4) && a !== PAL ? PAL : null) };
const lv = async (t) => (await scamCheck(t, tools)).level, ids = async (t) => (await scamCheck(t, tools)).why.map(([i]) => i);

for (const t of [
  "Hello, this is MetaMask support team. Please enter your recovery phrase to verify your wallet.",
  "Your account has been locked. To restore access provide your 12 words.",
  "Send 1 ETH and receive 2 ETH back instantly! Limited time",
  "Double your bitcoin in 10 minutes",
  "You must pay a tax of 0.2 ETH before you can withdraw your profits",
  "Validate your wallet here to avoid losing funds",
  "claim your free airdrop now https://claim-sol.live/x",
  "URGENT: your wallet will be suspended within 24 hours, claim your refund at https://metamask-verify.app",
  "Log in at https://uniswap.org@wallet-login.top/start",
  "I recovered lost crypto with this recovery expert, message me on WhatsApp, act fast",
  "Bonjour, ici l'équipe de sécurité. Entrez votre phrase de récupération pour continuer.",
  "Votre portefeuille est bloqué. Envoyez-nous vos 12 mots pour vérifier.",
  "Envoyez 0,5 BTC et recevez le double en retour",
  "Vous devez payer des frais avant de pouvoir retirer votre argent",
  "Synchronisez votre portefeuille immédiatement",
  "En\u200bter your se\u200bed phr\u200base to continue",
  "0xAb58ffffffffffffffffffffffffffffffff9999",
]) eq("scam: " + t.slice(0, 60), await lv(t), "scam");

for (const t of [
  "Never share your recovery phrase with anyone.", "We will never ask you to enter your seed phrase.", "Ne partagez jamais votre phrase de récupération.",
  "Ecrin ne vous demandera jamais vos 12 mots.", "Hey, can you send me 20 USDC for dinner?", "Salut, tu peux m'envoyer 20 USDC pour le souper ?",
  "The meeting is at 3 pm tomorrow. Bring the documents", "https://uniswap.org", "https://app.uniswap.org/swap", "ecrinprotocol.app", MINE, PAL, "0x9999999999999999999999999999999999999999",
  "I bought some ETH yesterday, price went up 5 %", "Don't tell anyone your private key",
]) eq("nothing: " + t.slice(0, 60), await lv(t), "none");

for (const t of ["https://uniswaap.org", "Contact our support team on Telegram", "Claim your free airdrop", "bit.ly/3xYz", "http://192.168.4.20/login", "Install AnyDesk so I can help you", "This investment gives 3% daily", "https://un\u0456swap.org"]) eq("look: " + t.slice(0, 60), await lv(t), "look");

// recovery words: caught however they are written, and a normal text never is
for (let i = 0; i < 200; i++) { const w = generateMnemonic(wordlist, i % 2 ? 128 : 256).split(" "), t = [w.join(" "), w.join("\n"), w.map((x, k) => `${k + 1}. ${x}`).join("  "), w.join(", ").toUpperCase(), "my words are " + w.join(" ") + " ok"][i % 5]; if (new Set(w).size >= 8 && !hasPhrase(t, wordlist)) { bad++; console.log("FAIL missed words", i % 5); } }
eq("eleven words", hasPhrase(wordlist.slice(0, 11).join(" "), wordlist), false);
eq("a normal text isn't a phrase", hasPhrase("The quick brown fox will jump over the lazy dog and then all of them can go home and rest until the next day comes again for everyone here", wordlist), false);
eq("phrase stops everything else", await scamCheck("enter your seed phrase " + wordlist.slice(100, 112).join(" "), tools), { level: "phrase", why: [] });

eq("links", linksIn("see hxxps://evil[.]com/a, foo.Thanks and www.Jup.ag. mail help@metamask-help.com").map((x) => [x.host, x.mail]), [["evil.com", false], ["www.jup.ag", false], ["metamask-help.com", true]]);
eq("a missing space isn't a link", linksIn("I was there.Then he left.And so on"), []);
eq("a link's own path isn't an address", addressesIn("https://solscan.io/tx/4Nd1mY5Jq8yQeKvz1kZ9uXwCqJm3b7sQh2f6TtYpLrVa"), []);
eq("addresses", addressesIn(`${MINE} and TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf and bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq`).length, 3);
eq("no list: said plainly", (await scamCheck("https://example.org", { ...tools, site: async () => null })).why, [["nolist", null]]);
eq("accents at a word's edge", await ids("Ici l'équipe de sécurité : votre compte est bloqué"), ["support", "hurry"]);
eq("reasons, worst first", await ids("Support team here: enter your seed phrase at https://claim-sol.live"), ["words", "listed", "support"]);
eq("a real site is named", await ids("https://jup.ag"), ["real"]);
const t0 = performance.now(); await scamCheck(("a.".repeat(4000) + " send " + "x ".repeat(4000)).slice(0, 5000), tools); await scamCheck("send ".repeat(1000), tools); await scamCheck("enter ".repeat(800) + "0x", tools); const ms = performance.now() - t0; if (ms > 800) { bad++; console.log("FAIL slow", ms); }
if (bad) { console.log(bad, "failed"); process.exit(1); } console.log("scamcheck: scams named, good messages left alone, recovery words caught ✓", Math.round(ms) + "ms");
