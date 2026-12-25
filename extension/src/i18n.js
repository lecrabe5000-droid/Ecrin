// Ecrin Wallet in French. The screens are written in English; once drawn, this swaps each piece of text for its
// French version: exact phrases first, then patterns for phrases with numbers or names in them. Anything not
// listed stays in English rather than being guessed.
const FR = {
  "A Safe you'd inherit": "Un Safe dont vous hériteriez",
  "Couldn't copy": "Copie impossible",
  "Try again": "Réessayer", "Ecrin alone, or a thief alone, can never move it.": "Ecrin seul, ou un voleur seul, ne peut jamais le déplacer.",
  "Keeps the wait": "Garde le délai", "You and Ecrin: withdrawals leave after your wait, and you can cancel them the whole time.": "Vous et Ecrin : les retraits partent après votre délai, et vous pouvez les annuler pendant tout ce temps.", "You and your recovery key: you can always move your XRP, even without Ecrin.": "Vous et votre clé de récupération : vous pouvez toujours déplacer vos XRP, même sans Ecrin.", "You and your recovery key: you can always move your bitcoin, even without Ecrin.": "Vous et votre clé de récupération : vous pouvez toujours déplacer vos bitcoins, même sans Ecrin.", "Not audited. Use small amounts while it's new.": "Non audité. Utilisez de petits montants tant que c'est nouveau.", "Open a Bitcoin or XRP Safe first.": "Ouvrez d'abord un Safe Bitcoin ou XRP.", "Type the 12 words of your rescue key. Ecrin finds the Safe they protect and moves it to this wallet. The words stay on this device and are forgotten after.": "Saisissez les 12 mots de votre clé de secours. Ecrin trouve le Safe qu'ils protègent et le déplace vers ce wallet. Les mots restent sur cet appareil et sont oubliés ensuite.", "This item isn't available anymore.": "Cet élément n'est plus disponible.", "This token isn't in this account anymore.": "Ce jeton n'est plus dans ce compte.", "Your wallet": "Votre wallet",
  "When I leave": "Dès que je quitte",
  "Safety and limits": "Protection et limites", "Your Safe can't be emptied with this key alone in a hurry: its delay still applies.": "Cette clé seule ne permet pas de vider votre Safe dans l'urgence\u00a0: son délai s'applique toujours.",
  "Accounts & apps": "Comptes et applis", "Help & about": "Aide et informations", "All security settings": "Tous les réglages de sécurité", "Private access": "Accès privé", "Paper copy checked": "Copie papier vérifiée", "Paper copy not checked": "Copie papier non vérifiée", "Make a paper backup": "Préparez une copie papier", "Keep your paper copy somewhere private. You can check it again whenever you need to.": "Gardez votre copie papier en lieu sûr. Vous pouvez la vérifier à nouveau à tout moment.", "Your 12 words let you restore this wallet on another device. Have paper and a pen ready.": "Vos 12 mots permettent de retrouver ce wallet sur un autre appareil. Préparez du papier et un stylo.", "Your 12 words let you restore this wallet on another device. Make sure your paper copy is right.": "Vos 12 mots permettent de retrouver ce wallet sur un autre appareil. Assurez-vous que votre copie papier est exacte.", "View my 12 words": "Voir mes 12 mots", "View your 12 words": "Voir vos 12 mots", "View your private key": "Voir votre clé privée", "Write these 12 words down": "Notez ces 12 mots", "On paper, from 1 to 12. Down the left, then down the right.": "Sur papier, de 1 à 12. La colonne de gauche, puis celle de droite.", "Keep your words private. Ecrin will never ask for them.": "Gardez vos mots secrets. Ecrin ne vous les demandera jamais.", "I wrote it down": "Je les ai notés", "Check backup": "Vérifier la copie", "Which word is in this position on your paper?": "Quel mot est à cette place sur votre feuille\u00a0?", "Correct.": "Correct.", "Check your paper and try again.": "Relisez votre feuille et réessayez.", "Finish": "Terminer", "Backup confirmed": "Sauvegarde confirmée", "Your paper copy matches. Keep it somewhere private, away from this device.": "Votre copie papier est exacte. Gardez-la en lieu sûr, loin de cet appareil.", "Checked": "Vérifiée", "Method": "Méthode", "Paper copy": "Copie papier", "Type this word from your paper copy.": "Saisissez ce mot de votre copie papier.", "Check word": "Vérifier le mot", "Choose a network": "Choisissez un réseau", "Copy private key": "Copier la clé privée", "Anyone with this key can use this account. Never paste it on a website.": "Toute personne ayant cette clé peut utiliser ce compte. Ne la collez jamais sur un site web.", "Ecrin locks itself after this long without being used.": "Ecrin se verrouille après ce délai sans utilisation.", "Real money": "Argent réel", "Account": "Compte", "Not audited": "Non audité", "is an imported private key: it is not in this phrase. Its backup is the key itself.": "est une clé privée importée : elle n'est pas dans cette phrase. Sa sauvegarde est la clé elle-même.", "These 12 words are": "Ces 12 mots sont ceux de", "'s own, separate from your Ecrin recovery phrase.": ", séparés de votre phrase de récupération Ecrin.", "Enter your password for": "Entrez votre mot de passe pour", "Each kind of network has its own key for": "Chaque type de réseau a sa propre clé pour", "only": "uniquement",
  "Find accounts with activity": "Trouver les comptes utilisés", "Couldn't check every network. Tap Find accounts with activity in Settings → Accounts to try again.": "Impossible de vérifier tous les réseaux. Touchez Trouver les comptes utilisés dans Réglages → Comptes pour réessayer.", "Looking for accounts with activity…": "Recherche des comptes utilisés…", "No other accounts with activity on this phrase.": "Aucun autre compte utilisé avec cette phrase.", "Couldn't check right now. Try again in a minute.": "Vérification impossible pour l'instant. Réessayez dans une minute.",
  "Hide balances of $1 or less": "Masquer les soldes de 1\u00a0$ ou moins",
  "Use the Safe": "Utiliser le Safe", "Safe on mainnet · early access": "Safe sur mainnet · accès anticipé",
  "Other Solana tokens →": "Autres jetons Solana →", "Solana tokens": "Jetons Solana", "Swaps open soon": "Les échanges ouvrent bientôt", "Review": "Vérifier",
  "Type amounts in your currency": "Saisir les montants dans votre devise", "Tap the ⇅ button under an amount to type it in dollars, euros or your own currency instead of the coin. The coin amount shows right under it, so you always know what moves.": "Touchez le bouton ⇅ sous un montant pour le saisir en dollars, en euros ou dans votre devise plutôt qu'en crypto. Le montant en crypto s'affiche juste en dessous, pour toujours savoir ce qui part.", "Bitcoin and XRP": "Bitcoin et XRP", "Your recovery phrase now gives you a Bitcoin and an XRP address too: send and receive them next to your other coins.": "Votre phrase de récupération vous donne aussi une adresse Bitcoin et une adresse XRP : envoyez-les et recevez-les à côté de vos autres cryptos.", "Bridge any coin": "Bridge entre toutes les cryptos", "Move coins between networks and change them on the way: USDC on Base into SOL on Solana, or into Bitcoin.": "Déplacez vos cryptos d'un réseau à l'autre en les changeant au passage : de l'USDC sur Base en SOL sur Solana, ou en Bitcoin.", "Import another wallet": "Importer un autre portefeuille", "Settings → Accounts → Import a wallet: add another wallet's recovery phrase and get its account on every network, next to your own.": "Paramètres → Comptes → Importer un portefeuille : ajoutez la phrase de récupération d'un autre portefeuille et retrouvez son compte sur chaque réseau, à côté du vôtre.",
  "Saved by Ecrin": "Sauvé par Ecrin", "Share on X": "Partager sur X", "Save image": "Enregistrer l'image", "Not now": "Plus tard", "Image saved": "Image enregistrée",
  "Pin": "Épinglez",
  "Open as popup": "Ouvrir en popup", "Keep using it in this tab": "Continuer dans cet onglet", "Click the Ecrin icon in your toolbar to open the popup.": "Cliquez sur l'icône Ecrin dans la barre d'outils pour ouvrir la popup.",
  "It's late.": "Il est tard.", "Your Safe will hold this until you're sure. If you still want it in the morning, it'll be here.": "Votre Safe le garde jusqu'à ce que vous soyez sûr. Si vous le voulez encore demain matin, il sera là.", "Sleep on it": "La nuit porte conseil", "Start anyway": "Lancer quand même", "Shown between midnight and 6 AM. Change it in Settings → Safety.": "Affiché entre minuit et 6 h. Modifiable dans Réglages → Sécurité.", "Your Safe has it. Sleep well.": "Votre Safe veille. Bonne nuit.", "This looks like a betting site": "Ceci ressemble à un site de paris", "Still waiting on this one": "Vous attendez encore pour celui-ci", "You asked Ecrin to warn you about betting sites. Take 10 minutes before connecting? If you still want to, it'll be one tap.": "Vous avez demandé à Ecrin de vous prévenir pour les sites de paris. Prendre 10 minutes avant de vous connecter ? Si vous le voulez encore, ce sera un seul geste.", "Wait 10 minutes": "Attendre 10 minutes", "Keep waiting": "Continuer d'attendre", "Connect anyway": "Se connecter quand même", "Betting-site warnings are on. Change it in Settings → Safety.": "Les alertes sites de paris sont activées. Modifiable dans Réglages → Sécurité.", "This looks like a betting site. You asked Ecrin to warn you about these.": "Ceci ressemble à un site de paris. Vous avez demandé à Ecrin de vous prévenir.", "Late-night pause": "Pause de nuit", "Between midnight and 6 AM, starting a withdrawal from your Safe first asks if you'd rather sleep on it. You can always continue.": "Entre minuit et 6 h, lancer un retrait de votre Safe vous propose d'abord d'attendre au lendemain. Vous pouvez toujours continuer.", "Betting-site warning": "Alerte sites de paris", "When a casino or betting site asks to connect, Ecrin suggests waiting 10 minutes first. You can always connect anyway.": "Quand un casino ou un site de paris demande à se connecter, Ecrin propose d'attendre 10 minutes. Vous pouvez toujours vous connecter quand même.",
  "Between midnight and 6 AM, starting a withdrawal from your Safe first offers to sleep on it. You can always continue.": "Entre minuit et 6 h, lancer un retrait de votre Safe vous propose d'abord d'attendre au lendemain. Vous pouvez toujours continuer.",
  "Turn it on in Settings → Safety: when a casino or betting site asks to connect, Ecrin suggests waiting 10 minutes first.": "Activez-la dans Réglages → Sécurité : quand un casino ou un site de paris demande à se connecter, Ecrin propose d'attendre 10 minutes.",
  "Sending test coins…": "Envoi des cryptos de test…", "Get free test SOL": "Obtenir des SOL de test gratuits", "Get free test SOL for now": "Obtenir des SOL de test gratuits pour l'instant", "Couldn't get test coins. Try again in a minute.": "Impossible d'obtenir des cryptos de test. Réessayez dans une minute.", "Couldn't reach Ecrin. Check your connection and try again.": "Impossible de joindre Ecrin. Vérifiez votre connexion et réessayez.",
  "You already got test coins today. Come back tomorrow.": "Vous avez déjà reçu des cryptos de test aujourd'hui. Revenez demain.", "Too many claims from this connection today. Try again tomorrow.": "Trop de demandes depuis cette connexion aujourd'hui. Réessayez demain.", "The faucet has given out today's test coins. Try again tomorrow.": "Le robinet a distribué ses cryptos de test du jour. Réessayez demain.", "The test-coin faucet is empty right now. Try again later.": "Le robinet de cryptos de test est vide pour l'instant. Réessayez plus tard.", "The test network is busy. Try again in a minute.": "Le réseau de test est occupé. Réessayez dans une minute.",
  "The test network is busy right now. Check Activity in a minute, and try again if it didn't go through.": "Le réseau de test est occupé. Vérifiez l'Activité dans une minute, et réessayez si rien n'est passé.",
  "Free test coins, built in": "Cryptos de test gratuites, intégrées", "On Solana, \"Get free test SOL\" now sends test coins straight to your Wallet. No outside faucet, no sign-in.": "Sur Solana, « Obtenir des SOL de test gratuits » envoie maintenant les cryptos de test directement dans votre Portefeuille. Sans robinet externe ni connexion.",
  "Steadier on busy networks": "Plus stable sur les réseaux chargés", "When a network's main server is busy, Ecrin quietly switches to a backup, and tells you plainly if something needs a retry.": "Quand le serveur principal d'un réseau est occupé, Ecrin passe discrètement à un serveur de secours, et vous dit clairement s'il faut réessayer.",
  "A calmer look": "Un style plus calme", "Quieter Settings icons, the Ecrin mark on the welcome screen, and cleaner badges for tokens without a logo.": "Des icônes de Réglages plus discrètes, la marque Ecrin sur l'écran d'accueil, et des pastilles plus nettes pour les jetons sans logo.",
  "A Safe with a delay": "Un Safe avec un délai", "Drainers, casino deposits and 100x leverage meet a wait they can't skip.": "Drainers, dépôts au casino et levier x100 se heurtent à une attente impossible à sauter.",
  "Cancel any time": "Annulez à tout moment", "Something wrong? Stop it before it lands. Alerts by Telegram or email.": "Un problème ? Arrêtez-le avant qu'il n'arrive. Alertes par Telegram ou courriel.",
  "A pause when it matters": "Une pause quand ça compte", "Late at night it offers to sleep on it, and it can warn you before a betting site connects.": "Tard le soir, il propose d'attendre au lendemain, et il peut vous prévenir avant qu'un site de paris se connecte.",
  "Every network, one wallet": "Tous les réseaux, un seul portefeuille", "Solana, Ethereum, Base, Arbitrum and more, with free test coins in one tap.": "Solana, Ethereum, Base, Arbitrum et plus, avec des jetons de test gratuits en un geste.",
  "Ecrin Wallet · testnet beta": "Ecrin Wallet · bêta testnet", "A wallet with a Safe": "Un portefeuille avec un Safe", "nobody can rush.": "que personne ne peut presser.",
  "Spend from your Wallet like any other. Keep the rest in your Safe: anything leaving it waits for a delay you set, enforced on-chain, and you can cancel it.": "Dépensez depuis votre Portefeuille comme avec n'importe quel autre. Gardez le reste dans votre Safe : tout ce qui en sort attend le délai que vous fixez, appliqué on-chain, et vous pouvez l'annuler.",
  "Not audited yet. Never use real funds in the beta.": "Pas encore audité. N'utilisez jamais de vrais fonds pendant la bêta.", "How it works": "Fonctionnement", "Security": "Sécurité", "Testnet beta": "Bêta testnet",
  "A wallet with a Safe nobody can rush.": "Un portefeuille avec un Safe que personne ne peut presser.",
  "Search a token by name, or paste its contract address. Several tokens can share a name: the price tells you which one is real.": "Cherchez un jeton par son nom, ou collez son adresse de contrat. Plusieurs jetons peuvent porter le même nom : le prix vous dit lequel est le vrai.",
  "Name, symbol or 0x… address": "Nom, symbole ou adresse 0x…", "Test token": "Jeton de test", "Added": "Ajouté", "Most traded": "Le plus échangé", "Low liquidity": "Peu de liquidité",
  "Test networks have no markets: test tokens show the price of the real coin they stand for.": "Les réseaux de test n'ont pas de marché : les jetons de test affichent le prix de la vraie crypto qu'ils représentent.",
  "Market prices are unreachable right now. You can still paste a contract address.": "Les prix du marché sont injoignables pour l'instant. Vous pouvez toujours coller une adresse de contrat.",
  "Pick a token or paste its contract address first.": "Choisissez un jeton ou collez d'abord son adresse de contrat.",
  "Looking up the token…": "Recherche du jeton…", "That isn't a contract address.": "Ce n'est pas une adresse de contrat.",
  "Ecrin mode": "Mode Ecrin", "A third look in Settings → Appearance: deep Ecrin blue, white and ivory, with your coins in beige, white, grey and black.": "Un troisième style dans Réglages → Apparence : bleu Ecrin profond, blanc et ivoire, avec vos cryptos en beige, blanc, gris et noir.",
  "Calm price moves": "Des prix tout en douceur", "When a price updates, its digits roll and the figure warms gently toward green or red, then settles.": "Quand un prix change, ses chiffres défilent et il se teinte doucement de vert ou de rouge, puis revient au calme.",
  "A living chart": "Un graphique vivant", "On a coin's page the line draws itself, and a slow pulse marks the latest price.": "Sur la page d'une crypto, la courbe se dessine et une pulsation lente marque le dernier prix.",
  "A cooldown you can watch": "Un délai que l'on voit passer", "The ring on a pending withdrawal drains continuously, and pull-to-refresh turns the Ecrin mark.": "L'anneau d'un retrait en attente se vide en continu, et tirer pour actualiser fait tourner la marque Ecrin.",
  "The Ecrin mark, everywhere": "La marque Ecrin, partout", "The same diamond and wordmark as our website, on home, at start-up and in Settings.": "Le même losange et le même logo que sur notre site, à l'accueil, au démarrage et dans les Réglages.",
  "Instant confirmations": "Confirmations instantanées", "Send and Protect show the result the moment it lands, and your balance updates right away.": "Envoyer et Protéger affichent le résultat dès qu'il arrive, et votre solde se met à jour aussitôt.",
  "Cancel a withdrawal and you can share a card of what you kept, or save it as an image.": "Annulez un retrait et partagez une carte de ce que vous avez gardé, ou enregistrez-la en image.",
  "Ecrin in a full tab": "Ecrin en plein onglet", "Set-up opens in its own page, and Settings → Open in a tab gives you the big view any time.": "La configuration s'ouvre dans sa propre page, et Réglages → Ouvrir dans un onglet vous donne la grande vue à tout moment.",
  "Set up takes a minute, in a full tab with room for your recovery phrase.": "La configuration prend une minute, dans un onglet complet avec de la place pour votre phrase de récupération.",
  "Set up in a new tab": "Configurer dans un nouvel onglet", "Continue here instead": "Continuer ici", "You're all set": "Tout est prêt",
  "Your wallet is ready. Pin Ecrin to your toolbar, then open it as a popup from any page.": "Votre portefeuille est prêt. Épinglez Ecrin à la barre d'outils, puis ouvrez-le en popup depuis n'importe quelle page.",
  "Click the puzzle piece at the top right of Chrome": "Cliquez sur la pièce de puzzle en haut à droite de Chrome", "Open in a tab": "Ouvrir dans un onglet",
  "Send, refined": "Envoyer, en mieux", "A clearer amount, and a card that shows who you're paying, with their logo, before you review.": "Un montant plus clair, et une carte qui montre qui vous payez, avec son logo, avant de vérifier.",
  "A finished look everywhere": "Un rendu soigné partout", "The coin page, Settings, activity receipts and the lock screen now match the rest of Ecrin.": "La page des jetons, les réglages, les reçus d'activité et l'écran de verrouillage sont maintenant assortis au reste d'Ecrin.",
  "New here? Three steps on home show you what the Safe does, with your progress.": "Nouveau ici ? Trois étapes sur l'accueil montrent ce que fait le Safe, avec votre progression.",
  "New address": "Nouvelle adresse", "Submitted": "Envoyée", "Sent to you": "Envoyé vers vous", "Getting started": "Pour commencer",
  "Get free test coins": "Obtenir des jetons de test gratuits", "Some networks didn't answer last time: search again": "Certains réseaux n'ont pas répondu la dernière fois : relancez la recherche", "Accounts used before on your recovery phrase": "Comptes déjà utilisés avec votre phrase de récupération", "Couldn't check every network. Try again in a minute.": "Impossible de vérifier tous les réseaux. Réessayez dans une minute.", "Speed up": "Accélérer", "Taking longer than usual. You can offer a higher fee, or cancel it.": "C'est plus long que d'habitude. Vous pouvez offrir des frais plus élevés, ou l'annuler.", "Sped up: it should land shortly.": "Accélérée : elle devrait passer sous peu.", "Cancelling: it's replaced as soon as the network picks it up.": "Annulation : elle est remplacée dès que le réseau la prend.", "Too late: it has already gone through.": "Trop tard : elle est déjà passée.", "Cancelled: nothing was sent, only a small network fee.": "Annulée : rien n'a été envoyé, seulement de petits frais de réseau.", "Upgrade your Safe": "Améliorer votre coffre", "Get a quantum-ready rescue key, a watcher and lost access protection. Your coins move to the new Safe after your usual delay, and you can cancel until then.": "Obtenez une clé de secours résistante aux ordinateurs quantiques, un surveillant et une protection en cas de perte d'accès. Vos fonds passent au nouveau coffre après votre délai habituel, et vous pouvez annuler d'ici là.", "Upgrade": "Améliorer", "Upgrading your Safe": "Amélioration du coffre", "Finish the upgrade": "Terminer l'amélioration", "Cancel the upgrade": "Annuler l'amélioration", "The wait is over. Finish to move everything into your new Safe, with your rules.": "L'attente est terminée. Terminez pour tout déplacer dans votre nouveau coffre, avec vos règles.", "Upgrade started. Your coins wait your usual delay, then move to your new Safe.": "Amélioration lancée. Vos fonds attendent votre délai habituel, puis passent au nouveau coffre.", "Upgrade cancelled. Everything stays in your Safe.": "Amélioration annulée. Tout reste dans votre coffre.", "Your Safe is upgraded. Set up your rescue key in Safe settings → People and keys.": "Votre coffre est amélioré. Créez votre clé de secours dans Réglages du coffre → Personnes et clés.", "Opens your Wallet": "Ouvre votre portefeuille", "Anyone with these words can take everything in your Wallet. Never type them anywhere but Ecrin.": "Quiconque a ces mots peut prendre tout ce qu'il y a dans votre portefeuille. Ne les tapez nulle part ailleurs que dans Ecrin.", "Rescue key": "Clé de secours", "Can't open a wallet": "N'ouvre aucun portefeuille", "These words can't open a wallet or send money. They can only move your Safe to a new wallet, after 7 days.": "Ces mots ne peuvent ni ouvrir un portefeuille ni envoyer d'argent. Ils peuvent seulement déplacer votre coffre vers un nouveau portefeuille, après 7 jours.", "Bitcoin and XRP Safe": "Coffre Bitcoin et XRP", "Bitcoin Safe": "Coffre Bitcoin", "XRP Safe": "Coffre XRP", "With your wallet, these words can move this Safe's coins without Ecrin. Keep them as safe as your recovery phrase.": "Avec votre portefeuille, ces mots peuvent déplacer les fonds de ce coffre sans Ecrin. Gardez-les aussi précieusement que votre phrase de récupération.", "It keeps going. Activity shows when it lands.": "Ça continue. Activité l'affichera dès que c'est confirmé.", "Test coins are free and have no value. Pick a network: Ecrin copies your address, then opens its faucet, where you paste it.": "Les jetons de test sont gratuits et n'ont aucune valeur. Choisissez un réseau : Ecrin copie votre adresse, puis ouvre son distributeur, où vous la collez.", "When the coins arrive, Protect opens your Safe on that network.": "Quand les jetons arrivent, Protéger ouvre votre coffre sur ce réseau.", "Protect some in your Safe": "En protéger dans votre Safe", "Start a withdrawal, then cancel it": "Lancer un retrait, puis l'annuler",
  "Waiting changes": "Changements en attente", "cancel any time": "annulables à tout moment", "Updating every network…": "Mise à jour de tous les réseaux…",
  "Freeze your Safe?": "Geler votre Safe ?", "Freeze for 24 hours": "Geler pendant 24 heures", "Turn off": "Désactiver", "Forgot your password?": "Mot de passe oublié ?",
  "Remove and re-import": "Retirer et réimporter", "Remove wallet": "Retirer le portefeuille", "Remove this wallet from this device?": "Retirer ce portefeuille de cet appareil ?",
  "Nothing can leave your Safe on any network for 24 hours, including withdrawals already waiting. Rule changes still waiting are cancelled. A freeze can't be ended early.": "Rien ne peut quitter votre Safe, sur aucun réseau, pendant 24 heures, y compris les retraits en attente. Les changements de règles en attente sont annulés. Un gel ne peut pas être levé plus tôt.",
  "Its coins stay on the blockchain, but you'll need its private key to get them back.": "Ses jetons restent sur la blockchain, mais il vous faudra sa clé privée pour les récupérer.",
  "You'll unlock with your password.": "Vous déverrouillerez avec votre mot de passe.",
  "Without the password, the only way back in is your recovery phrase. Remove this wallet from this device and import it again?": "Sans le mot de passe, seule votre phrase de récupération permet de revenir. Retirer ce portefeuille de cet appareil et l'importer à nouveau ?",
  "You'll need your recovery phrase to use it again. Your money stays on the blockchain.": "Il vous faudra votre phrase de récupération pour l'utiliser à nouveau. Votre argent reste sur la blockchain.",
  "Leave empty to let them choose": "Laissez vide pour les laisser choisir", "Add a note (optional)": "Ajouter une note (facultatif)",
  "Notify me outside the app": "Me prévenir hors de l'app", "No alerts yet": "Aucune alerte pour l'instant",
  "On: alerts reach you even when Ecrin is closed.": "Activé : les alertes vous parviennent même quand Ecrin est fermé.",
  "Blocked. Allow notifications for Ecrin in your phone's settings.": "Bloqué. Autorisez les notifications pour Ecrin dans les réglages du téléphone.",
  "Allow notifications so alerts reach you when Ecrin is closed.": "Autorisez les notifications pour recevoir les alertes quand Ecrin est fermé.",
  "Get a note when a coin moves more than you choose in a day. Once per coin and direction, each day.": "Recevez une note quand un jeton bouge plus que prévu dans la journée. Une fois par jeton et par sens, chaque jour.",
  "Notifications are blocked for Ecrin. Allow them in your phone's settings, then try again.": "Les notifications sont bloquées pour Ecrin. Autorisez-les dans les réglages du téléphone, puis réessayez.",
  "Can't reach that network right now. Check your connection and try again.": "Impossible de joindre ce réseau pour le moment. Vérifiez votre connexion et réessayez.",
  "Keeping it safe…": "Mise en sécurité…", "Kept in your Safe": "Gardé dans votre Safe",
  "Testnet": "Testnet", "Test networks only: these coins have no value": "Réseaux de test uniquement : ces jetons n'ont aucune valeur",
  "You're offline · showing your last balances": "Hors ligne · derniers soldes affichés", "What's new": "Nouveautés",
  "Report a bug or give feedback": "Signaler un bug ou donner un avis", "Privacy": "Confidentialité", "Terms": "Conditions", "Got it": "Compris",
  "A calmer, cleaner look": "Un look plus calme et plus net",
  "No more boxes around everything, a lit diamond on home, a smaller bar that steps aside as you scroll.": "Plus de cadres partout, un losange éclairé sur l'accueil, une barre plus petite qui s'efface quand vous faites défiler.",
  "Account logos": "Logos de compte", "Every account gets its own logo drawn from its address. Change it in Accounts.": "Chaque compte a son propre logo, tiré de son adresse. Changez-le dans Comptes.",
  "Colours that match": "Des couleurs qui correspondent", "Each coin has one colour, on the diamond, next to its name and in your activity.": "Chaque jeton a une seule couleur : sur le losange, à côté de son nom et dans votre activité.",
  "Logo": "Logo", "Facets": "Facettes", "Pixels": "Pixels", "Rings": "Anneaux", "Letter": "Lettre", "Another one": "Un autre",
  // added in 0.8: new features
  "spend now": "dépense immédiate",
  "72 h to leave": "72 h pour sortir",
  "Enter your recovery phrase": "Entrez votre phrase de récupération",
  "12 or 24 words, separated by spaces. The same phrase as in Phantom or MetaMask gives the same addresses.": "12 ou 24 mots, séparés par des espaces. La même phrase que dans Phantom ou MetaMask donne les mêmes adresses.",
  "Tip: paste the whole phrase into the first box.": "Astuce : collez toute la phrase dans la première case.",
  "New password for this device": "Nouveau mot de passe pour cet appareil",
  "USD Coin": "USD Coin",
  "Recent activity": "Activité récente",
  "See all": "Tout voir",
  "Shortcuts": "Raccourcis",
  "Request": "Demander",
  "Apps": "Applis",
  "Alerts": "Alertes",
  "Change period": "Changer de période",
  "Withdrawals wait": "Les retraits attendent",
  "Money you move here can't leave in a hurry: every withdrawal waits, and you can cancel it the whole time. Your Wallet stays instant.": "L'argent placé ici ne peut pas partir dans la précipitation : chaque retrait attend, et vous pouvez l'annuler pendant tout ce temps. Votre Wallet reste instantané.",
  "Open my Safe": "Ouvrir mon Safe",
  "Anything leaving waits": "Tout retrait attend",
  ", and you can cancel it.": ", et vous pouvez l'annuler.",
  "Slide to lock in your Safe": "Glissez pour mettre au Safe",
  "Slide to start withdrawal": "Glissez pour lancer le retrait",
  "Arrives": "Arrive le",
  "· cancel any time before": "· annulable jusque-là",
  "this week": "cette semaine",
  "You hold": "Vous détenez",
  "In your Safe": "Dans votre Safe",
  "Solana is a fast, low-cost blockchain used for payments, trading and apps. SOL pays the network fees and can be staked to help secure the network.": "Solana est une blockchain rapide et peu coûteuse, utilisée pour les paiements, le trading et les applis. Le SOL paie les frais du réseau et peut être staké pour aider à le sécuriser.",
  "Paste": "Coller",
  "Scan a QR code": "Scanner un code QR",
  "Request an amount": "Demander un montant",
  "Shield Strong": "Bouclier fort",
  "Shield Fortress": "Bouclier forteresse",
  "Shield Building": "Bouclier en construction",
  "Shield Exposed": "Bouclier exposé",
  "No shield yet": "Pas encore de bouclier",
  "to your Wallet · on Solana": "vers votre Wallet · sur Solana",
  "Locked": "Verrouillé",
  "Leaving": "En sortie",
  "Rules": "Règles",
  "delay · alerts": "délai · alertes",
  "Protect more": "Protéger plus",
  "Blocked": "Bloqué",
  "nothing yet": "rien pour l'instant",
  "Nothing has tried to leave.": "Rien n'a tenté de sortir.",
  "Your Safe on each network": "Votre Safe sur chaque réseau",
  "to your Wallet": "vers votre Wallet",
  "Add a network": "Ajouter un réseau",
  "Open": "Ouvrir",
  "all quiet": "tout est calme",
  "Your everyday wallet. It sends at once, like any wallet. Keep what you trade with here, and the rest in your Safe.": "Votre wallet du quotidien. Il envoie tout de suite, comme n'importe quel wallet. Gardez ici ce qui vous sert, et le reste dans votre Safe.",
  "Connected apps (WalletConnect)": "Applis connectées (WalletConnect)",
  "Price alerts": "Alertes de prix",
  "Sounds": "Sons",
  "Enter your password to see your 12 words. Make sure nobody can see your screen.": "Entrez votre mot de passe pour voir vos 12 mots. Assurez-vous que personne ne voit votre écran.",
  "Preview": "Aperçu",
  "Applies to every number in the wallet.": "S'applique à tous les nombres du wallet.",
  "Withdrawal delay": "Délai de retrait",
  "when a withdrawal is requested": "quand un retrait est demandé",
  "Turn on": "Activer",
  "Alerts cover your Solana and Ethereum addresses on every network. If a withdrawal you didn't make shows up, open your Safe and cancel it.": "Les alertes couvrent vos adresses Solana et Ethereum sur tous les réseaux. Si un retrait que vous n'avez pas fait apparaît, ouvrez votre Safe et annulez-le.",
  "you@example.com": "vous@exemple.com",
  "Ecrin never sees your card details: the partner handles payment and identity checks.": "Ecrin ne voit jamais vos données de carte : le partenaire gère le paiement et la vérification d'identité.",
  "Save people and places you send to often. You can also save an address after you send to it.": "Enregistrez les personnes et les endroits à qui vous envoyez souvent. Vous pouvez aussi enregistrer une adresse après un envoi.",
  "Contacts stay on this device. Sending to a contact still shows the full address to check.": "Les contacts restent sur cet appareil. Un envoi à un contact affiche toujours l'adresse complète à vérifier.",
  "When coins arrive in your Wallet, this share goes straight into your Safe on that network (while Ecrin is open).": "Quand des jetons arrivent dans votre Wallet, cette part va directement dans votre Safe sur ce réseau (tant qu'Ecrin est ouvert).",
  "The limit and the pause protect this device. Your Safe's own rules protect your money even from someone who has your recovery phrase.": "La limite et la pause protègent cet appareil. Les règles de votre Safe protègent votre argent même contre quelqu'un qui a votre phrase de récupération.",
  "Ethereum-style networks don't list every token an address holds. Pick the network, then paste the token's contract address.": "Les réseaux de type Ethereum ne listent pas tous les jetons d'une adresse. Choisissez le réseau, puis collez l'adresse du contrat du jeton.",
  "Add token": "Ajouter le jeton",
  "Never paste a private key a website or a person asked you for. Ecrin keeps it encrypted on this device only.": "Ne collez jamais une clé privée qu'un site ou une personne vous a demandée. Ecrin la garde chiffrée sur cet appareil uniquement.",
  "Paste the key": "Collez la clé",
  "Preview · swaps open with mainnet": "Aperçu · les échanges ouvrent avec le mainnet",
  "You pay": "Vous payez",
  "You receive": "Vous recevez",
  "Best price across every exchange": "Meilleur prix sur toutes les plateformes",
  "Ecrin fee": "Frais Ecrin",
  "Price protection": "Protection du prix",
  "0.5% max slippage": "0,5 % de glissement max",
  "Swaps use your Wallet only. Money in your Safe never moves without its delay.": "Les échanges utilisent seulement votre Wallet. L'argent du Safe ne bouge jamais sans son délai.",
  "Enter an amount": "Entrez un montant",
  "Coming soon · after the audit": "Bientôt · après l'audit",
  "Your SOL stays inside your Safe while it earns. Every delay still applies.": "Votre SOL reste dans votre Safe pendant qu'il rapporte. Chaque délai s'applique toujours.",
  "About 6–7% a year from Solana staking. Rates change; nothing is guaranteed.": "Environ 6 à 7 % par an grâce au staking Solana. Les taux changent ; rien n'est garanti.",
  "Unstaking takes about 2 days on Solana, then your Safe's usual delay.": "Le déstaking prend environ 2 jours sur Solana, puis le délai habituel de votre Safe.",
  "Ecrin keeps a small share of the rewards, shown before you stake.": "Ecrin garde une petite part des récompenses, affichée avant de staker.",
  "Staking opens after Ecrin's security audit, on mainnet.": "Le staking ouvre après l'audit de sécurité d'Ecrin, sur le mainnet.",
  "Connected apps": "Applis connectées",
  "Connect Ecrin to any app or site that shows a": "Connectez Ecrin à toute appli ou tout site qui affiche un",
  "QR code. Every request still shows you exactly what would leave your wallet before you approve.": "code QR. Chaque demande vous montre toujours exactement ce qui sortirait de votre wallet avant d'approuver.",
  "Scan a code": "Scanner un code",
  "No apps connected yet.": "Aucune appli connectée.",
  "or paste a wc: link": "ou collez un lien wc:",
  "Connected": "Connectées",
  "Disconnect": "Déconnecter",
  "Request a payment": "Demander un paiement",
  "Copy the 12 words": "Copier les 12 mots", "Copied · clears in 60 s": "Copiés · effacés dans 60 s", "Copied. Paste it only into a password manager or wallet you trust.": "Copiés. Collez-les seulement dans un gestionnaire de mots de passe ou un portefeuille de confiance.",
  "Copy link": "Copier le lien",
  "Share": "Partager",
  "What it's for (optional)": "Pour quoi (facultatif)",
  "Get a note when a coin moves more than you choose in a day. Once per coin and direction each day.": "Recevez une note quand un jeton bouge plus que vous le choisissez en un jour. Une fois par jeton et par sens chaque jour.",
  "Also notify me when the app is in the background": "Me prévenir aussi quand l'appli est en arrière-plan",
  "Every withdrawal waits": "Chaque retrait attend",
  "Withdrawal started": "Retrait lancé",
  // home
  "Net worth": "Valeur totale", "Wallet": "Wallet", "Safe": "Safe", "Spend instantly": "Dépense immédiate", "Not set up": "Pas encore ouvert",
  "Send": "Envoyer", "Receive": "Recevoir", "Swap": "Échanger", "Protect": "Protéger", "Withdraw": "Retirer", "Buy": "Acheter",
  "Tokens": "Jetons", "Collectibles": "Collection", "Activity": "Activité", "Safety score": "Score de sécurité",
  "Every network · testnet beta": "Tous les réseaux · bêta testnet", "Reading every network… · testnet beta": "Lecture des réseaux… · bêta testnet",
  "Add a token": "Ajouter un jeton", "Details": "Détails", "Status": "Statut", "Confirmed": "Confirmé", "Date": "Date", "Website": "Site", "Transaction": "Transaction", "Contacts": "Contacts", "Add contact": "Ajouter un contact", "No contacts yet": "Aucun contact", "Export private key": "Exporter la clé privée", "Private key": "Clé privée", "Show private key": "Afficher la clé privée", "Save this address as a contact": "Enregistrer cette adresse comme contact", "Monthly report": "Rapport mensuel", "Moved into your Safe": "Mis dans votre Safe", "Received": "Reçu", "Sent": "Envoyé", "Left the Safe": "Sorti du Safe", "Moments Ecrin stepped in": "Quand Ecrin est intervenu", "Cooling-off pauses": "Pauses de réflexion", "Sends stopped by your limit": "Envois bloqués par votre limite", "Withdrawals you cancelled": "Retraits annulés", "Permissions you revoked": "Autorisations révoquées", "Website requests you approved": "Demandes de sites approuvées", "Security": "Sécurité", "Preferences": "Préférences", "Home screen": "Écran d'accueil", "About": "À propos", "Currency": "Devise", "Recovery phrase": "Phrase de récupération", "How the Safe works": "Comment fonctionne le Safe", "Security and audits": "Sécurité et audits", "Help and feedback": "Aide et suggestions", "Hide small balances": "Masquer les petits soldes", "Prices and totals show in this currency at today's rate. Your coins don't change.": "Les prix et totaux s'affichent dans cette devise au taux du jour. Vos jetons ne changent pas.", "Network": "Réseau", "Token contract": "Contrat du jeton", "Reading the token…": "Lecture du jeton…", "What brings you to Ecrin?": "Qu'est-ce qui vous amène chez Ecrin ?", "We'll suggest the right protections first. You can change everything later.": "Nous vous suggérerons d'abord les bonnes protections. Vous pourrez tout changer plus tard.", "Protect my savings": "Protéger mes économies", "From scams, drainers and stolen keys.": "Contre les arnaques, les drainers et les clés volées.", "Help me stay in control": "M'aider à garder le contrôle", "Limits and pauses against impulsive trading or gambling.": "Des limites et des pauses contre le trading impulsif ou le jeu.", "Both": "Les deux", "Protection from others, and from myself.": "Protection contre les autres, et contre moi-même.", "Market": "Marché", "Live": "En direct", "Your wallet is empty": "Votre wallet est vide", "Get test coins": "Obtenir des jetons de test",
  "Get free test coins to try Ecrin. They're not worth anything.": "Obtenez des jetons de test gratuits pour essayer Ecrin. Ils n'ont aucune valeur.",
  "Nothing here yet": "Rien pour l'instant", "Receive your first coins": "Recevez vos premiers jetons",
  "Sends, receives, Safe moves and website approvals show up here.": "Envois, réceptions, mouvements du Safe et autorisations de sites apparaissent ici.",
  "Search names, addresses, sites": "Rechercher un nom, une adresse, un site", "No collectibles yet": "Aucun objet de collection",
  "NFTs you own on Solana show up here.": "Vos NFT sur Solana apparaissent ici.", "Likely spam": "Probablement une arnaque",
  "Check your backup": "Vérifiez votre sauvegarde", "Check": "Vérifier", "Later": "Plus tard",
  "Make sure your 12 words are written down correctly. It takes 20 seconds.": "Assurez-vous que vos 12 mots sont bien notés. Ça prend 20 secondes.",
  // onboarding
  "A wallet for spending.": "Un wallet pour dépenser.", "A safe nobody can rush.": "Un coffre que personne ne peut presser.",
  "Your money,": "Votre argent,", "in its case.": "dans son écrin.", "A Wallet for spending. A Safe for everything else.": "Un Wallet pour dépenser. Un Safe pour tout le reste.",
  "Every way out": "Chaque sortie", "waits.": "attend.", "A delay you choose, and a cancel button the whole time.": "Un délai que vous choisissez, et un bouton pour annuler tout du long.",
  "Scams stopped": "Les arnaques bloquées", "before you sign.": "avant que vous signiez.", "Known scam sites are blocked, and every request is explained in plain words.": "Les sites d'arnaque connus sont bloqués, et chaque demande est expliquée en mots simples.",
  "Every coin.": "Toutes vos cryptos.", "One place.": "Un seul endroit.", "Bitcoin, Ethereum, Solana and ten more networks, with one recovery phrase.": "Bitcoin, Ethereum, Solana et dix autres réseaux, avec une seule phrase de récupération.",
  "spend now": "à dépenser", "protected": "protégé", "until it leaves": "avant qu'il sorte", "Cancelled": "Annulé", "The money stays.": "L'argent reste.", "Blocked": "Bloqué", "known scam site": "site d'arnaque connu",
  "Self-custody, with a": "L'autonomie, avec une", "seatbelt.": "ceinture.",
  "Create a new wallet": "Créer un nouveau wallet", "I have a recovery phrase": "J'ai une phrase de récupération", "Skip": "Passer", "Next": "Suivant", "Get started": "Commencer",
  "Your": "Votre", "is for spending, like any crypto wallet. Your": "sert à dépenser, comme n'importe quel wallet. Votre", "holds the rest, and nothing leaves it in a hurry.": "garde le reste, et rien n'en sort dans la précipitation.",
  "Your Safe is open on every network.": "Votre Safe est ouvert sur tous les réseaux.", "Your Safe is open": "Votre Safe est ouvert", "Waiting to leave": "En attente de sortie", "every network": "tous les réseaux",
  "Nothing protected yet.": "Rien de protégé pour l'instant.", "Tap Protect more and pick any coin you hold, on any network.": "Touchez Protéger plus et choisissez n'importe quelle crypto que vous détenez, sur n'importe quel réseau.",
  "One question": "Une question", "What brings you to": "Qu'est-ce qui vous amène chez", "Two places for": "Deux endroits pour", "your money": "votre argent", "Every withdrawal": "Chaque retrait", "waits": "attend",
  "Scams caught": "Les arnaques bloquées", "before you sign": "avant de signer",
  "spends instantly, like any wallet. Your": "dépense instantanément, comme n'importe quel wallet. Votre", "keeps the rest, and nothing leaves it in a hurry.": "garde le reste, et rien n'en sort dans la précipitation.",
  "A delay you choose, with a countdown you can stop. A thief, a scam or a 2 a.m. decision all hit the same wall: time.": "Un délai que vous choisissez, avec un compte à rebours que vous pouvez arrêter. Un voleur, une arnaque ou une décision à 2 h du matin se heurtent au même mur : le temps.",
  "Ecrin blocks known scam sites, flags look-alikes, and shows exactly what would leave your wallet before you approve.": "Ecrin bloque les sites d'arnaque connus, signale les imitations et montre exactement ce qui quitterait votre wallet avant que vous approuviez.",
  "Withdrawal requested": "Retrait demandé", "Cancel and keep it": "Annuler et le garder", "It never left.": "Il n'est jamais parti.", "hours": "heures",
  "wants you to sign a transaction": "veut que vous signiez une transaction", "Would leave your wallet": "Quitterait votre wallet", "everything you hold": "tout ce que vous avez", "Known scam site": "Site d'arnaque connu",
  "Ecrin blocked this before you could sign.": "Ecrin l'a bloqué avant que vous puissiez signer.",
  "Check later": "Vérifier plus tard", "We'll remind you as soon as money arrives, or tomorrow. Until you check, keep your paper close.": "Nous vous le rappellerons dès que de l'argent arrive, ou demain. D'ici là, gardez votre papier à portée de main.",
  "You can change this any time in Settings.": "Vous pouvez changer cela à tout moment dans les Réglages.",
  "Next step": "Prochaine étape", "Protect some to try it": "Protégez-en un peu", "Try a withdrawal": "Essayez un retrait", "Back to top": "Revenir en haut", "Show less": "Afficher moins", "tap to choose": "touchez pour choisir", "choose one": "choisissez-en un", "most here": "le plus ici",
  "You're offline. Nothing was sent. Reconnect, then try again.": "Vous êtes hors ligne. Rien n'a été envoyé. Reconnectez-vous, puis réessayez.",
  "This took too long to reach the network, so it expired and nothing was sent. Try again.": "L'envoi a pris trop de temps pour atteindre le réseau : il a expiré et rien n'a été envoyé. Réessayez.",
  "The price moved before the swap went through, so nothing was swapped. Get a new quote and try again.": "Le prix a bougé avant l'échange : rien n'a été échangé. Demandez un nouveau prix et réessayez.",
  "The network is getting too many requests right now. Wait a few seconds, then try again.": "Le réseau reçoit trop de demandes en ce moment. Attendez quelques secondes, puis réessayez.",
  "The test network is getting too many requests right now. Wait a few seconds, then try again.": "Le réseau de test reçoit trop de demandes en ce moment. Attendez quelques secondes, puis réessayez.",
  "Cancelled. Nothing was sent.": "Annulé. Rien n'a été envoyé.", "Your last transaction is still going through. Wait a minute, then try again.": "Votre dernière transaction est encore en cours. Attendez une minute, puis réessayez.",
  "The network fee went up while you were confirming. Try again: Ecrin will use the new fee.": "Les frais du réseau ont augmenté pendant votre confirmation. Réessayez : Ecrin utilisera les nouveaux frais.",
  "That address doesn't look right for this network. Check it and paste it again.": "Cette adresse ne semble pas correcte pour ce réseau. Vérifiez-la et collez-la à nouveau.",
  "The network refused this transaction, so nothing was sent. Check the amount and your Safe's rules, then try again.": "Le réseau a refusé cette transaction, rien n'a donc été envoyé. Vérifiez le montant et les règles de votre Safe, puis réessayez.",
  "Something went wrong and nothing was sent. Try again in a moment.": "Un problème est survenu et rien n'a été envoyé. Réessayez dans un instant.",
  "Two places for your money": "Deux endroits pour votre argent", "Nothing leaves the Safe in a hurry": "Rien ne quitte le Safe dans la précipitation", "Scams, caught before you sign": "Les arnaques, repérées avant de signer",
  "Testnet beta · not audited · test coins only": "Bêta testnet · non audité · jetons de test uniquement",
  "Unlock": "Déverrouiller", "Password": "Mot de passe", "Wrong password": "Mot de passe incorrect", "Welcome back": "Bon retour",
  // panels
  "To network": "Réseau d'arrivée", "The demo can't read real tokens. In Ecrin Wallet, any token address works here.": "La démo ne peut pas lire de vrais jetons. Dans Ecrin Wallet, n'importe quelle adresse de jeton fonctionne ici.", "Destination tag": "Étiquette de destination", "(optional)": "(facultatif)", "Only if the exchange gave you one": "Seulement si la plateforme vous en a donné une", "Bitcoin address (bc1…, 1… or 3…)": "Adresse Bitcoin (bc1…, 1… ou 3…)", "Bitcoin testnet address (tb1…)": "Adresse Bitcoin de test (tb1…)", "XRP address (r… or X…)": "Adresse XRP (r… ou X…)", "This is a native SegWit address: every exchange and wallet can send to it. ": "C'est une adresse SegWit native : toutes les plateformes et tous les portefeuilles peuvent y envoyer. ", "A new XRP address becomes active once it receives at least 1 XRP; that 1 XRP stays as its reserve. ": "Une nouvelle adresse XRP s'active quand elle reçoit au moins 1 XRP ; ce 1 XRP reste en réserve. ", "Import a wallet": "Importer un portefeuille", "Recovery phrase": "Phrase de récupération", "Private key": "Clé privée", "Add another wallet with its 12 or 24 words, from Ecrin, MetaMask, Phantom or any standard wallet. You get its account on every network, next to your own.": "Ajoutez un autre portefeuille avec ses 12 ou 24 mots, d'Ecrin, MetaMask, Phantom ou tout portefeuille standard. Vous obtenez son compte sur chaque réseau, à côté du vôtre.", "Keep this phrase's own backup: your Ecrin recovery phrase doesn't cover it. Never type a phrase a website or a person asked you for.": "Gardez la sauvegarde de cette phrase : votre phrase de récupération Ecrin ne la couvre pas. Ne tapez jamais une phrase qu'un site ou une personne vous a demandée.", "That isn't a valid recovery phrase. Check every word and the order (12 or 24 words).": "Ce n'est pas une phrase de récupération valide. Vérifiez chaque mot et l'ordre (12 ou 24 mots).", "That's this wallet's own recovery phrase: its accounts are already here (Add account).": "C'est la phrase de ce portefeuille : ses comptes sont déjà ici (Ajouter un compte).", "This wallet is already in Ecrin Wallet.": "Ce portefeuille est déjà dans Ecrin Wallet.", "Wallet imported": "Portefeuille importé", "Other phrase": "Autre phrase", "From an imported recovery phrase": "D'une phrase de récupération importée", "Its coins stay on the blockchain, but you'll need its own recovery phrase to get them back.": "Ses cryptos restent sur la blockchain, mais il vous faudra sa propre phrase de récupération pour les retrouver.", "Accounts you add come from your recovery phrase, so your backup covers them. Imported wallets (another phrase or a key) are not in your recovery phrase: keep their own backup.": "Les comptes que vous ajoutez viennent de votre phrase de récupération : votre sauvegarde les couvre. Les portefeuilles importés (une autre phrase ou une clé) n'y sont pas : gardez leur propre sauvegarde.", "Settings": "Réglages", "Accounts": "Comptes", "Add account": "Ajouter un compte", "Import key": "Importer une clé", "Import private key": "Importer une clé privée",
  "Name": "Nom", "Import": "Importer", "Save": "Enregistrer", "Remove": "Retirer", "Hide": "Masquer", "Show in list": "Afficher",
  "Review": "Vérifier", "Hold to send": "Maintenir pour envoyer", "Sending…": "Envoi…", "Done": "Terminé", "Back": "Retour",
  "From": "De", "To": "À", "Network fee": "Frais de réseau", "Amount": "Montant", "Send to": "Envoyer à", "Review and send": "Vérifier et envoyer",
  "Max": "Max", "View on the explorer": "Voir dans l'explorateur", "Explorer": "Explorateur", "Token address": "Adresse du jeton",
  "Your balance": "Votre solde", "Info": "Infos", "Price": "Prix", "24h change": "Variation 24 h", "By network": "Par réseau",
  "Wait for the pause": "Attendez la fin de la pause", "Approve": "Approuver", "Reject": "Refuser", "Sign": "Signer", "Connect": "Connecter",
  "What leaves your wallet": "Ce qui quitte votre wallet", "What you receive": "Ce que vous recevez", "Simulated": "Simulé",
  "Approve a transaction": "Approuver une transaction", "Sign a message": "Signer un message",
  // safe
  "Open your Safe": "Ouvrez votre Safe", "Open vault": "Ouvrir le Safe", "Gentle": "Souple", "Strong": "Fort", "Recommended": "Recommandé", "Lighter protection": "Protection légère",
  "Protected": "Protégé", "Every network": "Tous les réseaux", "Rules and alerts": "Règles et alertes", "Earn on your Safe": "Gagner avec votre Safe", "Coming soon": "Bientôt",
  "Coming soon · opens with mainnet": "Bientôt · arrive avec le mainnet", "Cancel": "Annuler", "Release": "Libérer",
  // safety
  "Safety": "Sécurité", "Well protected": "Bien protégé", "Getting there": "En bonne voie", "At risk": "À risque",
  "Each step makes a drainer's job harder.": "Chaque étape complique la tâche des voleurs.",
  "Recovery phrase checked": "Phrase de récupération vérifiée", "Safe set up": "Safe ouvert", "Set up your Safe": "Ouvrez votre Safe",
  "Most of your money is in the Safe": "L'essentiel de votre argent est dans le Safe", "Safe alerts on": "Alertes du Safe activées", "Turn on Telegram or email alerts": "Activez les alertes Telegram ou e-mail",
  "Auto-lock in 15 minutes or less": "Verrouillage auto en 15 minutes ou moins", "Lock the wallet sooner": "Verrouillez le wallet plus tôt",
  "No open token permissions": "Aucune autorisation ouverte", "Spending limit or cooling-off on": "Limite de dépense ou pause activée", "Add a spending limit": "Ajoutez une limite de dépense",
  "Check your 12 words are written down": "Vérifiez que vos 12 mots sont notés", "You're well protected": "Vous êtes bien protégé",
  "Freeze my Safe now": "Geler mon Safe maintenant", "Protect automatically": "Protéger automatiquement", "Daily spending limit": "Limite de dépense quotidienne",
  "Cooling-off pause": "Pause de réflexion", "Off": "Désactivé", "On": "Activé", "None": "Aucune",
  "Nothing leaves your Safe on any network for 24 hours. Use it the moment something feels wrong.": "Rien ne quitte votre Safe, sur aucun réseau, pendant 24 heures. À utiliser dès que quelque chose cloche.",
  // permissions & tokens
  "Permissions": "Autorisations", "Token permissions": "Autorisations des jetons", "Revoke": "Révoquer", "Checking every network…": "Vérification de tous les réseaux…",
  "Nobody can move your tokens without asking you first.": "Personne ne peut déplacer vos jetons sans vous demander.",
  "Collectible": "Objet de collection", "Token": "Jeton", "No market price on test networks": "Pas de prix sur les réseaux de test", "No price yet": "Pas encore de prix",
  "Buy crypto with a card": "Acheter des cryptos par carte",
  "Safe → Staked": "Safe → Staké", "Ready to collect": "Prêt à récupérer", "Starting": "Démarrage", "Back in your Safe from staking": "Revenu du staking au Safe", "Staked → Safe": "Staké → Safe", "Staked → Safe → Wallet": "Staké → Safe → Wallet", "Unstaking": "Retrait en cours",
  "Earning now through Lido. It stays in your Safe.": "Rapporte dès maintenant via Lido. Il reste dans votre Safe.",
  "Earning starts next epoch, in a day or two. It stays in your Safe.": "Rapporte dès la prochaine époque, dans un jour ou deux. Il reste dans votre Safe.",
  "Back in your Safe, rewards included.": "De retour dans votre Safe, récompenses comprises.",
  "Stake more": "Staker plus", "Staked": "Staké", "Ready": "Prêt", "Back in your Safe": "De retour dans votre Safe", "Stops earning": "Ne rapporte plus",
  "at the end of the epoch": "à la fin de l'époque", "when Lido pays out": "quand Lido verse les fonds", "in 2–3 days": "dans 2–3 jours", "in 1–5 days": "dans 1–5 jours",
  "It comes back into your Safe only. To take it out after, withdraw as usual.": "Il revient seulement dans votre Safe. Pour le sortir ensuite, retirez comme d'habitude.",
  "Earning": "Rapporte", "Unstake": "Retirer du staking", "a year": "par an", "without it leaving your Safe": "sans quitter votre Safe",
  "Tap to get it from the Chrome Web Store.": "Touchez pour l'obtenir sur le Chrome Web Store.", "Keep in Safe": "Garder au Safe", "To Wallet": "Vers le Wallet", "Unstaked": "Déstaké",
  "Ready to use": "Prêt", "You'd earn about": "Vous gagneriez environ", "From": "Depuis", "Stake in one step": "Staker en une étape",
  "It goes into your Safe and gets staked in one step.": "Il entre dans votre Safe et est staké en une seule étape.", "It stays inside your Safe the whole time.": "Il reste dans votre Safe tout du long.",
  "Sending it to your Wallet": "Envoi vers votre Wallet", "On its way to your Wallet": "En route vers votre Wallet",
  "Earn on your Safe": "Faire fructifier votre Safe", "Staked": "Staké", "Free": "Libre", "Validators": "Validateurs", "With Lido": "Avec Lido", "Unstaking": "Retrait du staking",
  "Your stakes": "Vos stakes", "stay inside your Safe": "restent dans votre Safe", "Nothing staked yet": "Rien de staké pour l'instant", "Unstake": "Retirer du staking",
  "Back to Safe": "Retour au Safe", "Starting": "Démarrage", "Earning": "Rapporte", "Ready": "Prêt", "Slide to stake": "Glissez pour staker", "Slide to unstake": "Glissez pour retirer",
  "Staking": "Staking en cours", "Unstaking started": "Retrait du staking lancé", "Bringing it back": "Retour en cours", "Back in your Safe": "De retour dans votre Safe",
  "No Ecrin fee on rewards.": "Aucuns frais Ecrin sur les récompenses.", "Open your Safe first": "Ouvrez d'abord votre Safe",
  "More than your Safe has free": "Plus que ce qui est libre dans votre Safe", "then the Safe's delay": "puis le délai du Safe", "staked ETH, as wstETH": "ETH staké, en wstETH",
  "It comes back into your Safe, never anywhere else. To take it out after, withdraw as usual: your Safe's delay still applies.": "Il revient dans votre Safe, jamais ailleurs. Pour le sortir ensuite, retirez comme d'habitude : le délai du Safe s'applique.",
  "It's in your Safe again, rewards included. Anything leaving the Safe still waits the delay.": "Il est de retour dans votre Safe, récompenses comprises. Tout ce qui quitte le Safe attend toujours le délai.",
  "Ecrin never sees your card details: MoonPay handles payment and identity checks.": "Ecrin ne voit jamais vos données de carte : MoonPay gère le paiement et la vérification d'identité.",
  "Test mode · no real money": "Mode test · aucun argent réel", "Test mode": "Mode test", "Not available here": "Pas disponible ici", "Continue to MoonPay": "Continuer vers MoonPay",
  "This is MoonPay's test mode: use their test card, nothing is charged. Real purchases open with mainnet.": "C'est le mode test de MoonPay : utilisez leur carte de test, rien n'est débité. Les vrais achats arrivent avec le mainnet.",
  "MoonPay can't be reached right now. Try again in a moment.": "MoonPay est injoignable pour le moment. Réessayez dans un instant.",
  "Buying on Mainnet opens soon.": "L'achat sur le mainnet arrive bientôt.", "Test purchases are only on Testnet.": "Les achats de test sont seulement sur le Testnet.",
  "Buying with a card is coming soon.": "L'achat par carte arrive bientôt.", "This network can't be bought on yet.": "On ne peut pas encore acheter sur ce réseau.",
  "That address doesn't match this network.": "Cette adresse ne correspond pas à ce réseau.", "MoonPay doesn't offer this coin on this network.": "MoonPay ne propose pas cette crypto sur ce réseau.",
  // settings
  "Auto-lock": "Verrouillage auto", "Appearance": "Apparence", "Light": "Clair", "Dark": "Sombre", "Automatic": "Automatique", "Always": "Toujours", "Numbers": "Chiffres", "Language": "Langue",
  "Connected sites": "Sites connectés", "Notify when I receive coins": "Me prévenir quand je reçois", "Hide balances under $1": "Masquer les soldes sous 1 $", "Show collectibles (NFTs)": "Afficher la collection (NFT)",
  "Order coins by": "Trier les jetons par", "Value": "Valeur", "Show recovery phrase": "Afficher la phrase de récupération", "Lock now": "Verrouiller",
  "Remove wallet from this browser": "Retirer le wallet de ce navigateur", "Remove wallet from this phone": "Retirer le wallet de ce téléphone", "Safety: limits, auto-protect, freeze": "Sécurité : limites, protection auto, gel", "Limits, freeze": "Limites, gel",
  "Vault rules and alerts": "Règles et alertes du Safe", "Move to Safe": "Mettre dans le Safe", "Start withdrawal": "Lancer le retrait", "Hold to protect": "Maintenir pour protéger",
  "Accounts you add come from your recovery phrase, so your backup covers them. Imported keys are not in your recovery phrase: keep their own backup.": "Les comptes ajoutés viennent de votre phrase de récupération : votre sauvegarde les couvre. Les clés importées n'y sont pas : gardez-en une sauvegarde à part.",
  "Imported private key": "Clé privée importée", "From your recovery phrase": "Depuis votre phrase de récupération", "Ethereum and its networks": "Ethereum et ses réseaux", "same address on each": "même adresse partout",
  "Your Solana address": "Votre adresse Solana", "Share address": "Partager l'adresse", "Buy with a card": "Acheter par carte", "Name this address (optional)": "Nommer cette adresse (facultatif)",
  "All assets": "Tous les actifs", "Across every network": "Sur tous les réseaux", "Show": "Afficher", "Copy": "Copier", "Copy address": "Copier l'adresse", "Addresses": "Adresses", "Ethereum-style networks": "Réseaux de type Ethereum", "SOL, USDC and Solana tokens": "SOL, USDC et jetons Solana", "TRX and USDT": "TRX et USDT", "Only send coins to the matching network. Coins sent to the right address on the wrong network may be lost.": "N'envoyez des jetons que sur le bon réseau. Des jetons envoyés à la bonne adresse sur le mauvais réseau peuvent être perdus.", "Face ID": "Face ID", "Biometric unlock": "Déverrouillage biométrique",
  // 0.30.12: full-tab welcome, the swap slide, Swap on Testnet, Receive and the transaction pill
  "Now on the Chrome Web Store": "Maintenant sur le Chrome Web Store",
  "Spend from your Wallet like any other. Keep the rest in your Safe, where every withdrawal waits for a delay you choose, and you can stop it.": "Dépensez depuis votre portefeuille comme avec n'importe quel autre. Gardez le reste dans votre Safe : chaque retrait y attend un délai que vous choisissez, et vous pouvez l'arrêter.",
  "Spend from your Wallet. Keep the rest in a Safe.": "Dépensez depuis votre portefeuille. Gardez le reste dans un coffre.",
  "A delay you set, on-chain. Cancel it any time.": "Un délai que vous fixez, sur la blockchain. Annulable en tout temps.",
  "Swap anything, anywhere": "Échangez tout, partout", "Swap anything,": "Échangez tout,", "anywhere": "partout",
  "Any coin you hold, even across networks, in one step.": "N'importe quelle crypto que vous détenez, même d'un réseau à l'autre, en une étape.",
  "Scams caught before you sign": "Arnaques bloquées avant de signer",
  "Scam sites blocked, look-alike addresses flagged.": "Sites d'arnaque bloqués, adresses imitées signalées.",
  "Bitcoin, Ethereum, Solana, Sui, XRP and more": "Bitcoin, Ethereum, Solana, Sui, XRP et plus",
  "Trade any coin you hold, even from one network to another, in a single step. Ecrin checks every swap before you sign.": "Échangez n'importe quelle crypto que vous détenez, même d'un réseau à l'autre, en une seule étape. Ecrin vérifie chaque échange avant que vous signiez.",
  "You get": "Vous recevez",
  "Base · $1,660": "Base · 1 660 $", "Solana · $1,648": "Solana · 1 648 $",
  "Base → Solana · one step · about 40 s": "Base → Solana · une étape · environ 40 s",
  "Swaps go through Jupiter on Solana mainnet, which has no test version.": "Les échanges passent par Jupiter sur le mainnet de Solana, qui n'a pas de version de test.",
  "Swap any coin you hold, even across networks, in one step. Swaps move real coins, so they only run on Mainnet.": "Échangez n'importe quelle crypto que vous détenez, même d'un réseau à l'autre, en une étape. Les échanges déplacent de vraies cryptos : ils se font seulement sur le Mainnet.",
  "Switch to Mainnet": "Passer au Mainnet",
  "Testnet coins have no value, so there is nothing to swap them for. You can switch back in Settings → Networks.": "Les cryptos de test n'ont aucune valeur : il n'y a rien contre quoi les échanger. Vous pouvez revenir en arrière dans Réglages → Réseaux.",
  "Address copied": "Adresse copiée",
  "Strict options": "Options strictes", "Trusted sends also wait": "Les envois de confiance attendent aussi", "No emergency exit": "Aucune sortie d'urgence",
  "Your trusted addresses lose their instant send. Everything leaving waits for your withdrawal delay.": "Vos adresses de confiance perdent l'envoi instantané. Tout ce qui sort attend votre délai de retrait.",
  "Your guardian can't release anything early. During a freeze, nothing leaves before its date, whoever asks.": "Votre gardien ne peut rien libérer plus tôt. Pendant un gel, rien ne sort avant la date, peu importe qui le demande.",
  "Turn off (waits)": "Désactiver (avec délai)", "Trusted wait": "Confiance avec délai", "No exit": "Sans sortie",
  "Trusted sends wait: on": "Envois de confiance avec délai : activé", "Trusted sends wait: off": "Envois de confiance avec délai : désactivé",
  "No emergency exit: on": "Aucune sortie d'urgence : activé", "No emergency exit: off": "Aucune sortie d'urgence : désactivé",
  "Trusted sends wait too in this Safe: request a withdrawal instead.": "Dans ce Safe, les envois de confiance attendent aussi : demandez plutôt un retrait.",
  "This Safe has no emergency exit: the guardian can't release early.": "Ce Safe n'a aucune sortie d'urgence : le gardien ne peut rien libérer plus tôt.",
  "Your Sui Safe was opened before strict options existed, so it can't use them.": "Votre Safe Sui a été ouvert avant les options strictes, il ne peut donc pas les utiliser.",
  "Sell": "Vendre", "Finish your sale": "Terminez votre vente", "Your sale with MoonPay": "Votre vente avec MoonPay",
  "Waiting for you to finish on MoonPay's page": "En attente : terminez sur la page de MoonPay", "MoonPay is paying out": "MoonPay effectue le versement",
  "Waiting for the payment": "En attente du paiement", "MoonPay sale": "Vente MoonPay", "Not on this network": "Pas sur ce réseau",
  "Pick the amount on MoonPay's page. Ecrin then opens Send with MoonPay's address filled in, and nothing leaves until you confirm. The money goes to your bank or card.": "Choisissez le montant sur la page de MoonPay. Ecrin ouvre ensuite l'envoi avec l'adresse de MoonPay déjà remplie, et rien ne part avant votre confirmation. L'argent arrive sur votre compte bancaire ou votre carte.",
  "This is MoonPay's test mode: no real money is paid out. Real sales open with mainnet.": "Ceci est le mode test de MoonPay : aucun argent réel n'est versé. Les vraies ventes ouvrent avec le mainnet.",
  "Ecrin never sees your bank or card details: MoonPay handles payouts and identity checks.": "Ecrin ne voit jamais vos coordonnées bancaires ni votre carte : MoonPay gère les versements et la vérification d'identité.",
  "Buy and sell SOL, ETH, BTC, XRP and USDC with a card or Apple Pay, through MoonPay. The coins land straight in your Wallet, and you can protect them in your Safe right away.": "Achetez et vendez du SOL, de l'ETH, du BTC, du XRP et de l'USDC par carte ou Apple Pay, avec MoonPay. Les cryptos arrivent directement dans votre Wallet, et vous pouvez les protéger dans votre Safe tout de suite.",
  "Switch to the network of this sale first (Settings → Networks).": "Passez d'abord au réseau de cette vente (Réglages → Réseaux).",
};
// Phrases with numbers or names: [pattern, replacement].
// "0 adresse(s)" reads like a form: say it the way a person would.
const frTrusted = (n) => (n === "0" ? "aucune adresse de confiance" : n === "1" ? "1 adresse de confiance" : `${n} adresses de confiance`);
const FR_RE = [
  [/^Sell (.+) for cash$/, "Vendre du $1 contre de l'argent"], [/^Send (.+) to MoonPay$/, "Envoyer $1 à MoonPay"], [/^Your (.+) purchase$/, "Votre achat de $1"],
  [/^(.+) is on its way$/, "$1 est en route"], [/^To finish your sale, send (.+) to MoonPay$/, "Pour terminer votre vente, envoyez $1 à MoonPay"], [/^Your (.+) has arrived$/, "Vos $1 sont arrivés"],
  [/^Swapped to (.+)$/, "Échangé contre $1"],
  [/^The Safe is in early access on (\d+) networks and not audited yet\.$/, "Le Safe est en accès anticipé sur $1 réseaux et n'est pas encore audité."],
  [/^(\d+) networks$/, "$1 réseaux"], [/^Word (\d+)$/, "Mot $1"], [/^Saved at ([^·]+)$/, "Enregistré à $1"], [/^(\w+) · sent straight to your Wallet$/, "$1 · envoyés directement dans votre Wallet"], [/^Check (\d) of 3$/, "Étape $1 sur 3"],
  [/^(.+) · (\d+) networks( · .+)?$/, (m, a, n, b) => `${a} · ${n} réseaux${b || ""}`],
  [/^Check (.+)'s backup$/, "Vérifier la sauvegarde de $1"],
  [/^Look at the paper where you wrote (.+)'s 12 words and type these words\.$/, "Regardez le papier où vous avez écrit les 12 mots de $1 et tapez ces mots."],
  [/^(.+)'s backup confirmed\. Keep that paper safe\.$/, "Sauvegarde de $1 confirmée. Gardez ce papier en lieu sûr."],
  [/^Recovery phrase of (.+)$/, "Phrase de récupération de $1"],
  [/^Price in US dollars · now (.+)$/, "Prix en dollars US · maintenant $1"],
  [/^We'll tell you when (\S+) goes above (.+)\.$/, "On vous prévient quand $1 dépasse $2."],
  [/^We'll tell you when (\S+) goes below (.+)\.$/, "On vous prévient quand $1 passe sous $2."],
  [/^(\d+) on$/, "$1 active(s)"],
  [/^(\d+) of (\d+) accounts · as last seen on each account$/, "$1 comptes sur $2 · selon la dernière visite de chaque compte"],
  [/^Above (.+)$/, "Au-dessus de $1"],
  [/^Below (.+)$/, "Sous $1"],
  [/^24h volume (.+)$/, "Volume 24 h $1"], [/^(.+) · (\d+) networks$/, "$1 · $2 réseaux"], [/^(\d+) networks$/, "$1 réseaux"],
  [/^Found (\d+) more accounts? with activity$/, "$1 compte(s) utilisé(s) trouvé(s) en plus"], [/^Checking account (\d+)…$/, "Vérification du compte $1…"], [/^Wallet imported, with (\d+) accounts that have activity$/, "Portefeuille importé, avec $1 comptes utilisés"],
  [/^(\d+) balances? of \$1 or less hidden · Show$/, "$1 solde(s) de 1 $ ou moins masqué(s) · Afficher"],
  [/^Your Safe already works on (.+), with USDC and each network's own coin\.$/, "Votre Safe fonctionne déjà sur $1, avec l'USDC et la crypto propre à chaque réseau."],
  [/^Early access: the Safe works on (.+)\. It has not been audited yet\.$/, "Accès anticipé : le Safe fonctionne sur $1. Il n'a pas encore été audité."],
  [/^Needs (\S+) for the fee$/, "Il faut des $1 pour les frais"],
  [/^No token called “(.+)” on (.+)\. Paste its contract address instead\.$/, "Aucun jeton nommé « $1 » sur $2. Collez plutôt son adresse de contrat."], [/^On (.+ (?:Sepolia|Amoy|Fuji|Testnet|Mainnet))$/, "Sur $1"], [/^Liq\. (.+)$/, "Liq. $1"], [/^24h volume (.+)$/, "Volume 24 h $1"],
  [/^Your Safe is open on (\d+) networks\. (.+) opens with your first deposit there\.$/, "Votre Safe est ouvert sur $1 réseaux. $2 s'ouvrira avec votre premier dépôt."], [/^First time on (.+): your Safe opens here as part of this deposit, with the same rules\.$/, "Première fois sur $1 : votre Safe s'ouvre ici avec ce dépôt, avec les mêmes règles."], [/^(\d+) coins?$/, "$1 crypto(s)"],
  [/^Unlock with (.+)\?$/, "Déverrouiller avec $1 ?"], [/^Show all (\d+)$/, "Tout afficher ($1)"], [/^on (.+)$/, "sur $1"], [/^(\d+) networks$/, "$1 réseaux"], [/^Your Wallet needs a little (\w+) to pay the network fee\. Use Receive to get free test coins\.$/, "Votre Wallet a besoin d'un peu de $1 pour payer les frais du réseau. Utilisez Recevoir pour obtenir des jetons de test gratuits."],
  [/^Reading it from (.+)$/, "Lecture sur $1"], [/^Bridges from (.+) open very soon\.$/, "Les ponts depuis $1 ouvrent très bientôt."], [/^USDC is already in your wallet on (.+)\.$/, "L'USDC est déjà dans votre portefeuille sur $1."], [/^That's an? (.+) address, not (.+)\. Pick a coin on (.+) to send there\.$/, "C'est une adresse $1, pas $2. Choisissez une crypto sur $3 pour y envoyer."], [/^That's an? (.+) address\. Ecrin can't send to (.+) yet\.$/, "C'est une adresse $1. Ecrin ne peut pas encore envoyer vers $2."],
  [/^That payment asks for test coins on (.+)\. Switch to Testnet in Settings → Networks to pay it\.$/, "Ce paiement demande des cryptos de test sur $1. Passez en Testnet dans Réglages → Réseaux pour le payer."], [/^That payment is on (.+) Mainnet, with real money\. Switch to Mainnet in Settings → Networks to pay it\.$/, "Ce paiement est sur $1 Mainnet, avec du vrai argent. Passez en Mainnet dans Réglages → Réseaux pour le payer."], [/^(.+) is slow to answer\. Try again in a moment\.$/, "$1 tarde à répondre. Réessayez dans un instant."], [/^(\d+) decimals$/, "$1 décimales"],
  [/^([\d.]+) test SOL is on its way$/, "$1 SOL de test arrivent"],
  [/^You chose to wait before connecting\. (\d+) min left\.$/, "Vous avez choisi d'attendre avant de vous connecter. Encore $1 min."],
  [/^Version (.+) · testnet beta · not audited$/, "Version $1 · bêta testnet · non audité"],
  [/^(\d) of 3$/, "$1 sur 3"], [/^Delete (.+) from your contacts\?$/, "Supprimer $1 de vos contacts ?"], [/^Remove (.+)\?$/, "Retirer $1 ?"], [/^Turn off (.+)\?$/, "Désactiver $1 ?"],
  [/^Requesting (.+)$/, "Demande de $1"], [/^Any amount of (.+)$/, "N'importe quel montant de $1"], [/^(\d+) alerts? on$/, (m, n) => `${n} alerte${n > 1 ? "s" : ""} active${n > 1 ? "s" : ""}`],
  [/^Opens in any (.+) wallet that scans it\.$/, "S'ouvre dans tout portefeuille $1 qui le scanne."],
  [/^Showing ([A-Z]{3})$/, "Affichage en $1"], [/^Couldn't get today's ([A-Z]{3}) rate\. Showing USD until it loads\.$/, "Taux du jour en $1 indisponible. Affichage en USD en attendant."],
  [/^([\d.,]+) (\w+) available$/, "$1 $2 disponibles"], [/^(\d+) days?$/, (m, n) => `${n} jour${n > 1 ? "s" : ""}`], [/^(\d+) days? delay$/, (m, n) => `délai de ${n} jour${n > 1 ? "s" : ""}`],
  [/^Safe opened on (.+)$/, "Safe ouvert sur $1"], [/^([\d.,]+ \w+) is in your Safe\. Anything leaving it waits (\d+) days?\.$/, "$1 est dans votre Safe. Tout retrait attend $2 jours."],
  [/^([\d.,]+ \w+) reaches your Wallet in (\d+) days?\. You can cancel it until then\.$/, "$1 arrive dans votre Wallet dans $2 jours. Vous pouvez l'annuler d'ici là."],
  [/^On (.+)$/, "Sur $1"], [/^Only send (.+) coins or USDC to this address\.$/, "N'envoyez que des jetons $1 ou de l'USDC à cette adresse."],
  [/^(\d+)% of everything you own$/, "$1 % de tout ce que vous possédez"], [/^([\d.,]+ \w+) is leaving your Safe$/, "$1 sort de votre Safe"], [/^to (.+) · on (.+)$/, "vers $1 · sur $2"],
  [/^If anything ever does, even with your own key, it waits (\d+) days? and you can stop it right here\.$/, "Si quelque chose essaie un jour, même avec votre propre clé, ça attend $1 jours et vous pouvez l'arrêter ici."],
  [/^One set of rules for your Safe on every network \((.+)\)\.$/, "Un seul jeu de règles pour votre Safe sur chaque réseau ($1)."],
  [/^(.*)~(.+) a year$/, "$1~$2 par an"], [/^Native Solana staking · stays in your Safe · unstaking (.+) days · no Ecrin fee$/, "Staking natif Solana · reste dans votre Safe · retrait en $1 jours · aucuns frais Ecrin"],
  [/^Staked with Lido · stays in your Safe · unstaking (.+) days · no Ecrin fee$/, "Staké avec Lido · reste dans votre Safe · retrait en $1 jours · aucuns frais Ecrin"],
  [/^Back in your Safe in (.+)\. Then choose To Wallet or Keep in Safe in Earn\.$/, "De retour dans votre Safe dans $1. Choisissez ensuite Vers le Wallet ou Garder au Safe dans Rendement."],
  [/^It reaches your Wallet in (.+)\. You can cancel it until then\.$/, "Il arrive dans votre Wallet dans $1. Vous pouvez l'annuler d'ici là."],
  [/^Not on (.+) in test mode$/, "Pas sur $1 en mode test"], [/^MoonPay's test mode only offers some coins, and (\w+) on (.+) isn't one of them\. Real purchases open with mainnet\.$/, "Le mode test de MoonPay n'offre que certaines cryptos, et $1 sur $2 n'en fait pas partie. Les vrais achats arrivent avec le mainnet."],
  [/^Get free test (\w+) instead$/, "Obtenir des $1 de test gratuits"],
  [/^(\d+) positions? · inside your Safe$/, "$1 position(s) · dans votre Safe"], [/^\+(.+) earned$/, "+$1 gagnés"],
  [/^Stake (\w+)$/, "Staker des $1"], [/^Earn on (\w+)$/, "Rapporte sur $1"], [/^Unstake ([\d.,]+ \w+)$/, "Retirer $1"], [/^Stake ([\d.,]+ \w+)$/, "Staker $1"], [/^back in (.+)$/, "retour dans $1"], [/^(.+) available$/, "$1 disponibles"], [/^Protect (\w+) to stake it$/, "Protégez des $1 pour les staker"], [/^(\d+) of 4 stakes$/, "$1 sur 4 stakes"], [/^About (.+) a year$/, "Environ $1 par an"],
  [/^\+(.+) earned$/, "+$1 gagnés"], [/^(.+) you can stake$/, "$1 à staker"], [/^Stake (\w+) from your Safe and it earns while every rule still holds\.$/, "Stakez des $1 depuis votre Safe : ils rapportent pendant que chaque règle tient."],
  [/^Buy (.+) with a card$/, "Acheter $1 par carte"], [/^You'll pay on MoonPay's secure page\. The (.+) arrives straight in your Wallet on (.+), at (.+)\.$/, "Vous payez sur la page sécurisée de MoonPay. Les $1 arrivent directement dans votre Wallet sur $2, à l'adresse $3."],
  [/^Soon you'll buy (.+)$/, "Bientôt, vous pourrez acheter des jetons par carte ou Apple Pay, via un partenaire agréé. Ils arrivent directement dans votre Wallet, et vous pouvez les protéger dans votre Safe."],
  [/^Get free test (\w+) for now$/, "Obtenir du $1 de test gratuit pour l'instant"], [/^Get free test (\w+)$/, "Obtenir du $1 de test gratuit"],
  [/^Sends from your Wallet stop at this amount per day(.*)$/, "Les envois depuis votre Wallet s'arrêtent à ce montant par jour, sur tous les réseaux. La baisse est immédiate ; la hausse attend 24 heures, pour qu'un escroc pressé ne puisse pas la relever."],
  [/^A short wait before any send over (.+)\. Scams work by rushing you; the pause gives you time to notice\.$/, "Une courte attente avant tout envoi de plus de $1. Les arnaques misent sur la précipitation ; la pause vous laisse le temps de remarquer."],
  [/^Paste a private key from another wallet\.(.*)$/, "Collez une clé privée d'un autre wallet. Les clés Solana viennent de Phantom ou Solflare (Réglages → Afficher la clé privée). Les clés Ethereum font 64 caractères."],
  [/^\. Anyone who sees it can take everything in its Wallet\. Never paste it on a website or give it to anyone, including "support"\.$/, ". Quiconque la voit peut prendre tout ce qu'il y a dans son Wallet. Ne la collez jamais sur un site et ne la donnez à personne, même au « support »."],
  [/^≈ (.+) a year on the ([\d.,]+) SOL in your Safe$/, "≈ $1 par an sur les $2 SOL de votre Safe"],
  [/^Scanning this pays you on (.+)\. Add an amount to ask for an exact sum\. Works with (.+)\.$/, "Scanner ce code vous paie sur $1. Ajoutez un montant pour demander une somme exacte. Fonctionne avec les wallets compatibles."],
  [/^Scanning this asks for (.+) on (.+), paid to you\.(.*)$/, "Scanner ce code demande $1 sur $2, payés à vous."],
  [/^(\d+)% of everything you hold is in your Safe today$/, "$1 % de tout ce que vous détenez est dans votre Safe aujourd'hui"], [/^(.+) today$/, "$1 aujourd'hui"],
  [/^Amounts use today's prices\. (\d+) events? this month\.$/, "Les montants utilisent les prix du jour. $1 événements ce mois-ci."],
  [/^Payment request: (.+)$/, "Demande de paiement : $1"], [/^Connected to (.+)$/, "Connecté à $1"], [/^Unlocking with (.+)$/, "Déverrouillage avec $1"],
  [/^Sending (.+) on (.+) costs a little (.+)$/, "Envoyer $1 sur $2 coûte un peu de $3"],

  [/^Sent to (.+)$/, "Envoyé à $1"], [/^Received from (.+)$/, "Reçu de $1"], [/^Received$/, "Reçu"], [/^Moved to Safe$/, "Déplacé dans le Safe"],
  [/^Withdrawal started$/, "Retrait lancé"], [/^Released to Wallet$/, "Libéré vers le Wallet"], [/^Withdrawal cancelled$/, "Retrait annulé"], [/^Safe opened$/, "Safe ouvert"],
  [/^Protected automatically$/, "Protégé automatiquement"], [/^Safe frozen$/, "Safe gelé"], [/^Connected to (.+)$/, "Connecté à $1"],
  [/^Signed a message on (.+)$/, "Message signé sur $1"], [/^Approved a transaction on (.+)$/, "Transaction approuvée sur $1"], [/^Approved spending on (.+)$/, "Dépense autorisée sur $1"],
  [/^Removed a token permission$/, "Autorisation retirée"], [/^Gave a token permission$/, "Autorisation donnée"],
  [/^(\d+) hidden tokens? · Show$/, "$1 jeton(s) masqué(s) · Afficher"], [/^(\d+) hidden tokens? · Hide them$/, "$1 jeton(s) masqué(s) · Masquer"],
  [/^Move more into your Safe \((\d+)% now\)$/, "Mettez plus dans votre Safe ($1 % aujourd'hui)"], [/^Revoke (\d+) token permissions?$/, "Révoquez $1 autorisation(s)"],
  [/^(\d+)% of net worth$/, "$1 % de la valeur totale"], [/^(\d+)% of each payment$/, "$1 % de chaque paiement"], [/^Addresses of (.+)$/, "Adresses de $1"],
  [/^Get free test (\w+)$/, "Obtenir des $1 de test"], [/^(.+) leaving$/, "$1 en sortie"], [/^Account (\d+)$/, "Compte $1"], [/^One address for all (\d+)$/, "Une adresse pour les $1"], [/^Addresses of Account (\d+)$/, "Adresses du Compte $1"], [/^on (\w+)$/, "sur $1"], [/^(\d+) networks?$/, "$1 réseau(x)"],
];
export const LANGS = [["en", "English"], ["fr", "Français"]];
/** One piece of text in French (for messages that aren't on a screen, like the toast). */
Object.assign(FR, { "For your Safe.": "Pour votre Safe.", "to your Wallet": "vers votre Wallet", "daily limit": "limite par jour", "a day, at most": "par jour, au plus" });
FR_RE.push([/^to (\S+…\S+)$/, "vers $1"]);
FR.trusted = FR.trusted || "fiables";
FR_RE.push([/^Your Safe · (.+)$/, "Votre Safe · $1"], [/^([\d.,\s\u202f]+) (\w+) available · ≈ (.+)$/, "$1 $2 disponibles · ≈ $3"], [/^under (.+)$/, "moins de $1"],
  [/^in (\d+) days?$/, (m, n) => `dans ${n} jour${n > 1 ? "s" : ""}`], [/^(\d+) leaving · (\d+)d (\d+)h$/, "$1 en sortie · $2 j $3 h"], [/^(\d+) leaving$/, "$1 en sortie"], [/^(\d+) leaving ·$/, "$1 en sortie ·"]);
export function trText(t, lang) { if (lang !== "fr" || !t) return t; const k = String(t).trim(); if (FR[k]) return FR[k]; for (const [re, to] of FR_RE) if (re.test(k)) return k.replace(re, to); return t; }
// ---- 0.27–0.28: unlock screen, networks, mainnet, swap, money in motion, the Safe's cards and history, desktop column
Object.assign(FR, {
  "Safe alerts on your phone": "Alertes du Safe sur votre téléphone", "Settings → Safe alerts on this phone: a notification the moment a withdrawal starts, so you can cancel it in time.": "Réglages → Alertes du Safe sur ce téléphone : une notification dès qu'un retrait commence, pour l'annuler à temps.",
  "Safe alerts on this phone": "Alertes du Safe sur ce téléphone", "Safe alerts are on. You'll see a withdrawal the moment it starts.": "Les alertes du Safe sont activées. Vous verrez un retrait dès qu'il commence.", "Safe alerts are off on this phone.": "Les alertes du Safe sont désactivées sur ce téléphone.",
  "Open your Safe first: alerts follow what's in it.": "Ouvrez d'abord votre Safe : les alertes suivent ce qu'il contient.", "Safe alerts follow your Safe, which runs on Testnet for now.": "Les alertes suivent votre Safe, qui fonctionne sur le Testnet pour l'instant.",
  "On iPhone, add Ecrin to your Home Screen first (Share → Add to Home Screen), then turn this on from there.": "Sur iPhone, ajoutez d'abord Ecrin à l'écran d'accueil (Partager → Sur l'écran d'accueil), puis activez ceci depuis là.",
  "Follow your money": "Suivez votre argent", "Every send, protect, withdrawal and swap now shows its journey live, then a receipt with the details.": "Chaque envoi, protection, retrait et échange montre maintenant son trajet en direct, puis un reçu détaillé.",
  "Your Safe at a glance": "Votre Safe en un coup d'œil", "Anything leaving your Safe gets its own countdown ring and a big Cancel button, and the Safe keeps its history.": "Tout ce qui quitte votre Safe a son compte à rebours et un grand bouton Annuler, et le Safe garde son historique.",
  "Every network in one place": "Tous les réseaux au même endroit", "Tap the globe at the top of the home screen to see every network and what you hold on each.": "Touchez le globe en haut de l'accueil pour voir tous les réseaux et ce que vous détenez sur chacun.",
  "Send and receive SUI and USDC on Sui with the same recovery phrase.": "Envoyez et recevez des SUI et des USDC sur Sui avec la même phrase de récupération.",
  "A new unlock screen": "Un nouvel écran de déverrouillage", "The Safe's diamond greets you, with a show-password eye and a Caps Lock warning.": "Le diamant du Safe vous accueille, avec un œil pour afficher le mot de passe et un avertissement de majuscules.",
  "Your keys never leave this device": "Vos clés ne quittent jamais cet appareil", "Show password": "Afficher le mot de passe", "Hide password": "Masquer le mot de passe",
  "Caps Lock is on": "Le verrouillage des majuscules est activé", "Enter your password": "Entrez votre mot de passe", "That password doesn't match. Try again.": "Ce mot de passe ne correspond pas. Réessayez.",
  "That's not it either. Check Caps Lock, or use your recovery phrase.": "Ce n'est pas ça non plus. Vérifiez les majuscules, ou utilisez votre phrase de récupération.",
  "Can't remember it? Your recovery phrase brings your wallet back with a new password.": "Vous l'avez oublié ? Votre phrase de récupération restaure votre portefeuille avec un nouveau mot de passe.",
  "Unlocked": "Déverrouillé", "Unlocking…": "Déverrouillage…",
  "Networks": "Réseaux", "Your networks": "Vos réseaux", "Other networks": "Autres réseaux", "All networks": "Tous les réseaux", "Can't reach it right now": "Injoignable pour l'instant",
  "Ethereum-style networks share one address. Coins sent on the wrong network can be lost: check the network before you send.": "Les réseaux de type Ethereum partagent une adresse. Des cryptos envoyées sur le mauvais réseau peuvent être perdues : vérifiez le réseau avant d'envoyer.",
  "The Safe comes to mainnet after its security audit; until then it runs on Testnet.": "Le Safe arrive sur le mainnet après son audit de sécurité ; d'ici là, il fonctionne sur le Testnet.",
  "Test coins with no value: try everything, the Safe included, for free.": "Des cryptos de test sans valeur : essayez tout, le Safe compris, gratuitement.",
  "Mainnet": "Mainnet", "Request which coin?": "Demander quelle crypto ?", "a year on SOL (estimate)": "par an sur le SOL (estimation)", "a year on SOL": "par an sur le SOL", "estimate": "estimation", "Your Safe already works on Base, with USDC and ETH.": "Votre Safe fonctionne déjà sur Base, avec l'USDC et l'ETH.", "Not audited yet.": "Pas encore audité.", "The other networks get the Safe after Ecrin's independent security audit.": "Les autres réseaux auront le Safe après l'audit de sécurité indépendant d'Ecrin.", "Stays close to $1": "Reste proche de 1 $", "The Safe is in early access": "Le Safe est en accès anticipé", "Everywhere else, the Safe opens on mainnet once an independent security audit is done.": "Ailleurs, le Safe ouvre sur le mainnet une fois l'audit de sécurité indépendant terminé.", "Early access on Base.": "Accès anticipé sur Base.", "The Safe already works on Base with USDC and ETH. It has not been audited yet: only use amounts you could lose.": "Le Safe fonctionne déjà sur Base avec l'USDC et l'ETH. Il n'a pas encore été audité : n'utilisez que des montants que vous pourriez perdre.", "Use the Safe on Base": "Utiliser le Safe sur Base", "Try it on Testnet instead": "L'essayer plutôt sur le Testnet", "Copied": "Copiée", "A link or QR with the amount filled in": "Un lien ou un QR avec le montant déjà rempli", "Through MoonPay, straight to this address": "Avec MoonPay, directement à cette adresse", "Recent": "Récents", "Continue": "Continuer", "Safe on Base · early access": "Safe sur Base · accès anticipé", "Paste an address or a name (like alice.eth or alice.sol). Check the first and last characters before you send.": "Collez une adresse ou un nom (comme alice.eth ou alice.sol). Vérifiez les premiers et derniers caractères avant d'envoyer.", "Paste an address. Check the first and last characters before you send.": "Collez une adresse. Vérifiez les premiers et derniers caractères avant d'envoyer.", "Early access: the Safe works on Base with USDC and ETH. It has not been audited yet.": "Accès anticipé : le Safe fonctionne sur Base avec l'USDC et l'ETH. Il n'a pas encore été audité.", "Staking on Mainnet opens after Ecrin's independent security audit.": "Le staking sur le Mainnet ouvre après l'audit de sécurité indépendant d'Ecrin.", "Testnet: test coins with no value": "Testnet : cryptos de test sans valeur",
  "The Safe comes to mainnet after its audit": "Le Safe arrive sur le mainnet après son audit", "Try the Safe on Testnet": "Essayer le Safe sur le Testnet",
  "Your Wallet works on mainnet today: send, receive and swap. The Safe, which makes every withdrawal wait, opens on mainnet once an independent security audit is done.": "Votre Wallet fonctionne déjà sur le mainnet : envoyer, recevoir et échanger. Le Safe, qui fait attendre chaque retrait, ouvrira sur le mainnet après un audit de sécurité indépendant.",
  "Want to try it now? It runs on Testnet with free test coins, exactly as it will on mainnet.": "Envie de l'essayer ? Il fonctionne sur le Testnet avec des cryptos de test gratuites, exactement comme il le fera sur le mainnet.",
  "The Safe comes to mainnet after its audit. Try it on Testnet.": "Le Safe arrive sur le mainnet après son audit. Essayez-le sur le Testnet.",
  "Swaps run on Mainnet": "Les échanges se font sur le Mainnet", "Swaps go through Jupiter on Solana mainnet, which has no test version. Switch Settings → Networks to Mainnet to swap.": "Les échanges passent par Jupiter sur le mainnet Solana, qui n'a pas de version de test. Passez Réglages → Réseaux sur Mainnet pour échanger.",
  "Swaps use your Wallet on Solana mainnet. Money in your Safe never moves without its delay.": "Les échanges utilisent votre Wallet sur le mainnet Solana. L'argent de votre Safe ne bouge jamais sans son délai.",
  "Solana mainnet": "Mainnet Solana", "Preview · swaps are being switched on": "Aperçu · les échanges arrivent bientôt", "Best price": "Meilleur prix", "via Jupiter": "via Jupiter",
  "Price impact": "Impact sur le prix", "Slippage": "Glissement", "Automatic · Jupiter": "Automatique · Jupiter", "Estimate": "Estimation", "Swap direction": "Inverser le sens", "Review swap": "Vérifier l'échange",
  "Getting the best price…": "Recherche du meilleur prix…", "No price right now": "Pas de prix pour l'instant", "Real money.": "Argent réel.", "This swap happens on Solana mainnet and can't be undone.": "Cet échange a lieu sur le mainnet Solana et ne peut pas être annulé.",
  "These are real coins. Once sent, they can't be brought back.": "Ce sont de vraies cryptos. Une fois envoyées, elles ne reviennent pas.",
  "You pay": "Vous payez", "You receive": "Vous recevez", "You receive about": "Vous recevez environ", "Price impact + fees": "Impact sur le prix + frais", "Ecrin fee": "Frais Ecrin", "Route": "Route",
  "Before you sign, Ecrin checks the swap on the network and refuses it if more would leave than you chose.": "Avant de signer, Ecrin vérifie l'échange sur le réseau et le refuse si plus que prévu devait partir.",
  "Your coins": "Vos cryptos", "Other coins": "Autres cryptos", "Coins": "Cryptos", "All coins": "Toutes les cryptos", "Popular coins": "Cryptos populaires", "More results": "Plus de résultats", "Searching every network…": "Recherche sur tous les réseaux…", "Search a coin": "Chercher une crypto",
  "Anyone can make a token with any name. Check the 24h volume: copies are rarely traded.": "N'importe qui peut créer un jeton avec n'importe quel nom. Regardez le volume sur 24 h : les copies sont rarement échangées.", "Couldn't read this token. Try another.": "Impossible de lire ce jeton. Essayez-en un autre.",
  "Hold to swap": "Maintenez pour échanger", "Swapping…": "Échange…", "Search any Solana token by name": "Chercher un jeton Solana par son nom", "Searching…": "Recherche…",
  "Several tokens can share a name. Check the liquidity: copies usually have very little.": "Plusieurs jetons peuvent porter le même nom. Regardez la liquidité : les copies en ont très peu.",
  "No Solana token by that name. Paste its address instead.": "Aucun jeton Solana de ce nom. Collez plutôt son adresse.", "A smaller amount usually gets a better rate.": "Un montant plus petit obtient souvent un meilleur taux.",
  "This coin has very little trading at this size. Try a smaller amount.": "Cette crypto s'échange très peu à cette taille. Essayez un montant plus petit.",
  "Sending": "Envoi", "Signing on this device": "Signature sur cet appareil", "Signed on this device": "Signé sur cet appareil", "Waiting for confirmation": "En attente de confirmation", "Confirmed": "Confirmé",
  "In your Safe": "Dans votre Safe", "View": "Voir", "You can close this. It keeps going, and Activity shows when it lands.": "Vous pouvez fermer. L'opération continue, et l'Activité l'affichera à l'arrivée.",
  "Close (it keeps going)": "Fermer (l'opération continue)", "Protecting": "Protection", "Starting your withdrawal": "Lancement du retrait", "Withdrawals wait": "Délai des retraits", "Arrives": "Arrivée", "Time": "Heure",
  "Swapped": "Échangé", "Swapping": "Échange en cours", "Finding the best route": "Recherche de la meilleure route", "Best route found": "Meilleure route trouvée", "Ecrin is checking the swap": "Ecrin vérifie l'échange",
  "Checked by Ecrin: nothing extra leaves": "Vérifié par Ecrin : rien d'autre ne part", "You paid": "Vous avez payé", "You got": "Vous avez reçu", "Copy transaction id": "Copier l'identifiant de la transaction",
  "Leaving your Safe": "En train de quitter votre Safe", "you can cancel any time": "annulable à tout moment", "to release": "à libérer", "Waiting for you to release it": "En attente de votre libération",
  "Cancel this withdrawal": "Annuler ce retrait", "Release to Wallet": "Libérer vers le Wallet", "History": "Historique", "latest 8": "les 8 derniers", "Released to your Wallet": "Libéré vers votre Wallet",
  "Not opened": "Non ouvert", "Open your Safe to raise it": "Ouvrez votre Safe pour l'augmenter", "If anything ever does, even with your own key, it waits the delay and you can stop it right here.": "Si quelque chose essaie de partir, même avec votre propre clé, cela attend le délai et vous pouvez l'arrêter ici.",
  "Open": "Ouvrir", "Nothing is leaving. All quiet.": "Rien ne part. Tout est calme.", "tap to cancel": "touchez pour annuler", "Nothing yet. What you send, receive and protect shows here.": "Rien pour l'instant. Vos envois, réceptions et protections s'afficheront ici.",
  "Open your Safe first": "Ouvrez d'abord votre Safe", "Rules and alerts apply to your Safe on every network.": "Les règles et les alertes s'appliquent à votre Safe sur tous les réseaux.",
  "Protect some SOL in your Safe to see your estimate": "Protégez des SOL dans votre Safe pour voir votre estimation", "Estimated rewards": "Récompenses estimées", "Earn": "Rendement", "Stays close to $1": "Reste proche de 1 $",
  "USD Coin is a digital dollar issued by Circle. Each USDC is backed by cash and short-term US government bonds, so its price stays close to $1.": "L'USD Coin est un dollar numérique émis par Circle. Chaque USDC est adossé à des liquidités et à des bons du Trésor américain à court terme : son prix reste proche de 1 $.",
  "SUI and USDC": "SUI et USDC", "Update the list now": "Mettre la liste à jour", "not downloaded yet": "pas encore téléchargée", "When a site asks to connect, Ecrin shows it here.": "Quand un site demande à se connecter, Ecrin l'affiche ici.",
  "No connected sites": "Aucun site connecté", "No open permissions": "Aucune autorisation ouverte", "Phishing protection": "Protection contre l'hameçonnage",
  "Ecrin downloads public lists of scam sites (MetaMask and ScamSniffer) once a day. Look-alike addresses of popular apps are flagged too.": "Ecrin télécharge chaque jour des listes publiques de sites frauduleux (MetaMask et ScamSniffer). Les adresses qui imitent des applications connues sont signalées aussi.",
  "Sites you allowed to see your address and ask for approvals. Disconnecting stops them asking.": "Les sites autorisés à voir votre adresse et à demander des approbations. Les déconnecter les empêche de demander.",
  "Look at the paper where you wrote your recovery phrase and type these words.": "Regardez le papier où vous avez noté votre phrase de récupération et tapez ces mots.", "Confirm": "Confirmer",
  "Amounts use today's prices. No activity this month yet.": "Les montants utilisent les prix d'aujourd'hui. Aucune activité ce mois-ci.", "Previous month": "Mois précédent", "Next month": "Mois suivant",
  "Choose a coin": "Choisir une crypto", "Hide balances": "Masquer les soldes", "Show balances": "Afficher les soldes", "Show QR code": "Afficher le code QR", "Solana address": "Adresse Solana",
  "Address (Solana, 0x… or T…)": "Adresse (Solana, 0x… ou T…)", "Sui address (0x…, 64 characters)": "Adresse Sui (0x…, 64 caractères)", "That isn't a Sui address.": "Ce n'est pas une adresse Sui.",
  "US dollar": "Dollar américain", "Canadian dollar": "Dollar canadien", "British pound": "Livre sterling", "Swiss franc": "Franc suisse", "Australian dollar": "Dollar australien", "Japanese yen": "Yen japonais",
  "Typeface": "Police", "Weight": "Graisse", "Cents": "Centimes", "Display": "Affichage", "Regular": "Normal", "Bold": "Gras", "Full": "Complet", "Dimmed": "Atténué", "Hidden": "Masqué",
  "Ecrin Wallet · beta": "Ecrin Wallet · bêta", "A private key gives full control of": "Une clé privée donne le contrôle total de", "Beta · not audited · starts on test networks": "Bêta · non audité · démarre sur les réseaux de test",
  "Receive coins from an exchange or another wallet to get started.": "Recevez des cryptos d'une plateforme ou d'un autre portefeuille pour commencer.", "Use Receive to add coins on any network.": "Utilisez Recevoir pour ajouter des cryptos sur n'importe quel réseau.",
  "Use Receive to add some.": "Utilisez Recevoir pour en ajouter.", "Sui addresses are 0x and 64 characters, different from your Ethereum one.": "Les adresses Sui commencent par 0x et font 64 caractères ; elles diffèrent de votre adresse Ethereum.",
  "Sites you used may still be allowed to move your tokens without asking again. Drainers rely on old permissions you forgot about. Revoke any you don't need.": "Des sites que vous avez utilisés peuvent encore déplacer vos jetons sans redemander. Les drainers comptent sur ces vieilles autorisations oubliées. Révoquez celles dont vous n'avez plus besoin.",
  "Tron addresses start with T. USDT shows with your tokens.": "Les adresses Tron commencent par T. L'USDT s'affiche avec vos jetons.", "Recent activity": "Activité récente",
});
FR_RE.push(
  [/^([\d.,\s]+[A-Z]{2,6}) leaving$/, "$1 sur le départ"],
  [/^It starts and ends like (.+), but the middle is different\. Scammers create look-alike addresses to trick you\. Check every character, or pick the address from your contacts\.$/, "Elle commence et finit comme $1, mais le milieu est différent. Les escrocs créent des adresses ressemblantes pour vous piéger. Vérifiez chaque caractère, ou choisissez l'adresse dans vos contacts."],
  [/^Test coins with no value\. (\d+) networks\.$/, "Cryptos de test sans valeur. $1 réseaux."], [/^(\d+) networks\.?$/, "$1 réseaux"], [/^Test coins with no value · (\d+) networks$/, "Cryptos de test sans valeur · $1 réseaux"],
  [/^Network: (.+)\. Change network$/, "Réseau : $1. Changer de réseau"], [/^Disconnected (\d+) apps?\. Reconnect them on (.+)\.$/, "$1 application(s) déconnectée(s). Reconnectez-les sur $2."],
  [/^Sending to (.+)$/, "Envoi vers $1"], [/^Your Safe is frozen until (.+), so this arrives (.+) · cancel any time before$/, "Votre Safe est gelé jusqu'au $1 : ceci arrive le $2 · annulable jusque-là"], [/^Change cancelled on (\d+) networks$/, "Changement annulé sur $1 réseaux"], [/^Rule applied on (\d+) networks$/, "Règle appliquée sur $1 réseaux"], [/^Stays close to 1 US dollar · (.+)$/, "Reste proche de 1 dollar américain · $1"], [/^Sending ([\d.,]+ \S+)$/, "Envoi de $1"], [/^Sent ([\d.,]+ \S+)$/, "Envoyé : $1"], [/^to (.+)$/, "à $1"], [/^in ([\d.]+) s$/, "en $1 s"],
  [/^It's in your Safe now\. Anything leaving it waits (.+), and you can cancel it the whole time\.$/, (m, d) => `C'est dans votre Safe. Tout ce qui en sort attend ${frDur(d)}, et vous pouvez l'annuler à tout moment.`],
  [/^It reaches your Wallet in (.+)\. Until then you can cancel it from your Safe\.$/, "Il arrive dans votre Wallet dans $1. D'ici là, vous pouvez l'annuler depuis votre Safe."],
  [/^left of (.+)$/, "restant sur $1"], [/^to your Wallet · (.+)$/, "vers votre Wallet · $1"], [/^Arrives (.+)$/, "Arrive $1"], [/^(\d+) events?$/, "$1 événement(s)"],
  [/^(\d+)% of everything you own is protected$/, "$1 % de tout ce que vous possédez est protégé"], [/^(\d+)% of everything you own is protected · no Safe open yet$/, "$1 % protégé · aucun Safe ouvert"],
  [/^About (.+)$/, "À propos de $1"], [/^Word #(\d+)$/, "Mot n° $1"], [/^(\d+) networks · tap to choose$/, "$1 réseaux · touchez pour choisir"], [/^(\d+)% protected in your Safe$/, "$1 % protégé dans votre Safe"],
  [/^(\d+) of (\d+) done$/, "$1 sur $2 faits"], [/^(\w+) alert$/, "Alerte $1"], [/^Version (.+) · beta · not audited$/, "Version $1 · bêta · non audité"], [/^Rename (.+)$/, "Renommer $1"],
  [/^You'd lose about (\d+)%\.$/, "Vous perdriez environ $1 %."], [/^About ([\d.]+)% goes to price impact and fees\.$/, "Environ $1 % part en impact sur le prix et en frais."],
  [/^Not enough (\S+)$/, "Pas assez de $1"], [/^Balance (.+)$/, "Solde $1"], [/^\+(\d+) more · $/, "+$1 de plus · "],
);

Object.assign(FR, {
  "Report a problem or an idea": "Signaler un problème ou une idée", "Report a problem": "Signaler un problème",
  "A bug, something confusing, or an idea: it goes straight to the Ecrin team.": "Un bogue, quelque chose de confus ou une idée : ça va directement à l'équipe Ecrin.",
  "What happened?": "Que s'est-il passé ?", "How can we reach you? (optional)": "Comment vous joindre ? (facultatif)", "@telegram or email": "@telegram ou courriel",
  "What did you do, what did you expect, and what happened instead?": "Qu'avez-vous fait, à quoi vous attendiez-vous, et que s'est-il passé ?",
  "Send report": "Envoyer", "Cancelling": "Annulation", "Withdrawal cancelled": "Retrait annulé", "Stays in your Safe": "Reste dans votre Safe", "Was going to": "Allait vers", "Kept in your Safe": "Gardé dans votre Safe",
  "Nothing left your Safe. To move it out again, a new withdrawal waits the full delay.": "Rien n'a quitté votre Safe. Pour le sortir, un nouveau retrait attend tout le délai.", "Cancel from the home screen": "Annuler depuis l'accueil", "Anything leaving your Safe now shows at the top of the home screen, with its countdown and a Cancel button. If it wasn't you, one tap stops it.": "Tout ce qui quitte votre Safe s'affiche maintenant en haut de l'accueil, avec son compte à rebours et un bouton Annuler. Si ce n'était pas vous, un toucher l'arrête.", "ready to leave": "prêt à partir", "Your Safe on Sui": "Votre Safe sur Sui", "The Safe now runs on Sui Testnet too: open it, protect SUI, and every withdrawal waits like on Solana and Ethereum.": "Le Safe fonctionne maintenant aussi sur Sui Testnet : ouvrez-le, protégez vos SUI, et chaque retrait attend comme sur Solana et Ethereum.", "Look-alike addresses caught": "Adresses ressemblantes détectées", "If an address starts and ends like one you've used but differs in the middle, a common scam, Ecrin warns you in red before you send.": "Si une adresse commence et finit comme une adresse déjà utilisée mais diffère au milieu, une arnaque courante, Ecrin vous avertit en rouge avant l'envoi.", "Careful: this is not the address you used before.": "Attention : ce n'est pas l'adresse que vous avez utilisée.", "Settings → Help & support: quick answers, and a way to reach a person on the Ecrin team.": "Réglages → Aide et assistance : des réponses rapides, et un moyen de joindre une personne de l'équipe Ecrin.", "Your message is with the Ecrin team. If you left a way to reach you, we'll answer there.": "Votre message est entre les mains de l'équipe Ecrin. Si vous avez laissé un moyen de vous joindre, nous vous répondrons.", "Help & support": "Aide et assistance", "Contact support": "Joindre l'assistance", "Message support": "Écrire à l'assistance",
  "Telegram community": "Communauté Telegram", "Ecrin announcements": "Annonces Ecrin", "All answers": "Toutes les réponses", "Email": "Courriel", "How can we answer you?": "Comment vous répondre ?",
  "Tell us what you need. A person from the Ecrin team reads every message.": "Dites-nous ce dont vous avez besoin. Une personne de l'équipe Ecrin lit chaque message.",
  "We never ask for your recovery phrase or private key, and never message you first.": "Nous ne demandons jamais votre phrase de récupération ni votre clé privée, et ne vous écrivons jamais en premier.",
  "My withdrawal hasn't arrived": "Mon retrait n'est pas arrivé", "I can't get test coins": "Je n'obtiens pas de cryptos de test",
  "Can Ecrin reverse a transaction?": "Ecrin peut-il annuler une transaction ?", "Someone offered help in my messages": "Quelqu'un m'a offert de l'aide en privé",
  "Every withdrawal waits the delay you chose, longer if your Safe is locked. Your Safe shows the countdown; when it ends, open the Safe to finish it. Until then you can cancel it.": "Chaque retrait attend le délai choisi, plus longtemps si le Safe est verrouillé. Le Safe affiche le compte à rebours; à la fin, ouvrez-le pour terminer. D'ici là, vous pouvez annuler.",
  "On Testnet, tap Get free test SOL (once a day). If Ecrin's faucet is empty or busy, Solana's own faucet opens with your address copied.": "En Testnet, touchez Obtenir des SOL de test (une fois par jour). Si le robinet d'Ecrin est vide ou occupé, celui de Solana s'ouvre avec votre adresse copiée.",
  "No. Ecrin never holds your keys or your money. You can cancel your own withdrawal while it waits; money that has left can't be brought back by anyone.": "Non. Ecrin ne détient jamais vos clés ni votre argent. Vous pouvez annuler votre propre retrait pendant qu'il attend; l'argent parti ne peut être ramené par personne.",
  "That isn't Ecrin. We never message you first, and never ask for your recovery phrase or private key.": "Ce n'est pas Ecrin. Nous ne vous écrivons jamais en premier et ne demandons jamais votre phrase de récupération ni votre clé privée.", "Sending…": "Envoi…", "Thank you": "Merci",
  "Your report is with the Ecrin team. Reports like yours are how Ecrin gets better before mainnet.": "Votre signalement est entre les mains de l'équipe Ecrin. C'est grâce à vous qu'Ecrin s'améliore avant le réseau principal.",
  "Tell us a little more about what happened.": "Dites-nous-en un peu plus.", "Couldn't send it. Try again in a minute.": "Envoi impossible. Réessayez dans une minute.",
  "Withdraw to": "Retirer vers", "Your Wallet": "Votre portefeuille", "Another address": "Autre adresse", "Change": "Modifier", "To": "Vers",
  "Use this address": "Utiliser cette adresse", "Review withdrawal": "Vérifier le retrait", "From": "De", "Can leave": "Peut partir", "Network fee": "Frais de réseau",
  "Start the countdown": "Lancer le compte à rebours",
  "Withdraw anywhere, after a last look": "Retirez vers n'importe quelle adresse, après vérification",
  "Choose your Wallet or any address, then review the amount, the destination and when it can leave before the countdown starts.": "Choisissez votre portefeuille ou une autre adresse, puis vérifiez le montant, la destination et le moment du départ avant de lancer le compte à rebours.",
  "Settings → Report a problem or an idea: it goes straight to the Ecrin team. Thank you to every tester.": "Réglages → Signaler un problème ou une idée : ça va directement à l'équipe Ecrin. Merci à tous les testeurs.",
  "The countdown starts when you confirm. You can cancel it any time before it ends.": "Le compte à rebours commence quand vous confirmez. Vous pouvez l'annuler à tout moment avant la fin.",
  "Check this address carefully: once it leaves your Safe it can't come back. Until then, you can cancel.": "Vérifiez bien cette adresse : une fois sorti du Safe, l'argent ne revient pas. D'ici là, vous pouvez annuler.",
});

// This week: Send's coin and accounts, sheets, the keypad, the release sheet, fee messages, Activity swaps.
Object.assign(FR, {
  "Your accounts": "Vos comptes", "Pay with": "Payer avec", "Get": "Recevoir", "Choose a coin": "Choisir une crypto",
  "Send which coin?": "Envoyer quelle crypto ?", "Receive which coin?": "Recevoir quelle crypto ?", "Protect which coin?": "Protéger quelle crypto ?", "Withdraw which coin?": "Retirer quelle crypto ?",
  "Releasing from your Safe": "Libération depuis votre Safe", "Back in your Wallet": "De retour dans votre Portefeuille", "Sent from your Safe": "Envoyé depuis votre Safe",
  "Safe → Wallet": "Safe → Portefeuille", "Waited": "Attente", "In your Wallet": "Dans votre Portefeuille", "Sent": "Envoyé",
  "It waited the full delay. It's in your Wallet now, ready to spend.": "Il a attendu tout le délai. Il est maintenant dans votre Portefeuille, prêt à être dépensé.",
  "It waited the full delay and has now left your Safe.": "Il a attendu tout le délai et a maintenant quitté votre Safe.",
  "One moment: loading your Safe": "Un instant : chargement de votre Safe",
  "Beta": "Bêta", "Close": "Fermer", "Delete": "Effacer", "Amount you get": "Montant reçu", "Amount you pay": "Montant payé",
  "Swapping across networks": "Échange entre réseaux",
  "Paste address": "Coller l'adresse", "Scan QR code": "Scanner un code QR",
  "The Safe on Sui": "Le Safe sur Sui",
  "With early access on, the Safe now runs on Sui mainnet too, next to Base, Ethereum, Arbitrum, Optimism, Polygon, BNB Chain and Avalanche. It hasn't been audited yet.": "Avec l\u2019acc\u00e8s anticip\u00e9, le Safe fonctionne maintenant aussi sur le mainnet Sui, avec Base, Ethereum, Arbitrum, Optimism, Polygon, BNB Chain et Avalanche. Il n\u2019a pas encore \u00e9t\u00e9 audit\u00e9 : gardez de petits montants.",
  "Small fixes": "Petites corrections",
  "Searching \"bit\" puts Bitcoin first, an address with spaces around it is accepted, typing an address from another network no longer loses letters, and the Accounts sheet stays centred.": "Chercher \u00ab bit \u00bb met Bitcoin en premier, une adresse entour\u00e9e d\u2019espaces est accept\u00e9e, taper une adresse d\u2019un autre r\u00e9seau ne perd plus de lettres, et la feuille Comptes reste centr\u00e9e.",
  "New wallet": "Nouveau portefeuille",
  "New": "Nouveau",
  "Create wallet": "Cr\u00e9er le portefeuille",
  "A new wallet with its own 12 words, separate from your Ecrin recovery phrase. Useful to keep money apart. It gets an account on every network.": "Un nouveau portefeuille avec ses propres 12 mots, s\u00e9par\u00e9 de votre phrase de r\u00e9cup\u00e9ration Ecrin. Pratique pour garder de l\u2019argent \u00e0 part. Il a un compte sur chaque r\u00e9seau.",
  "I wrote these 12 words on paper, in order": "J\u2019ai \u00e9crit ces 12 mots sur papier, dans l\u2019ordre",
  "Your Ecrin recovery phrase does not cover this wallet. Lose these 12 words and this device, and its money is gone. You can see them again in Settings \u2192 Recovery phrase while this wallet is open.": "Votre phrase de r\u00e9cup\u00e9ration Ecrin ne couvre pas ce portefeuille. Si vous perdez ces 12 mots et cet appareil, son argent est perdu. Vous pouvez les revoir dans R\u00e9glages \u2192 Phrase de r\u00e9cup\u00e9ration quand ce portefeuille est ouvert.",
  "Accounts you add come from your recovery phrase, so your backup covers them. New and imported wallets (their own phrase, or a key) are not in your recovery phrase: keep their own backup.": "Les comptes ajout\u00e9s viennent de votre phrase de r\u00e9cup\u00e9ration : votre sauvegarde les couvre. Les nouveaux portefeuilles et ceux import\u00e9s (leur propre phrase, ou une cl\u00e9) n\u2019y sont pas : gardez leur propre sauvegarde.",
  "Price alert": "Alerte de prix",
  "Goes above": "Dépasse",
  "Goes below": "Passe sous",
  "Notify me": "Me prévenir",
  "One notification when it happens, even with Ecrin closed. Prices are checked every 5 minutes.": "Une notification quand ça arrive, même avec Ecrin fermé. Les prix sont vérifiés toutes les 5 minutes.",
  "Alerts show while Ecrin is open. On your phone, the Ecrin app can notify you even when it's closed.": "Les alertes s'affichent quand Ecrin est ouvert. Sur votre téléphone, l'app Ecrin peut vous prévenir même fermée.",
  "Open in the side panel": "Ouvrir dans le panneau latéral",
  "Ecrin now opens in the side panel.": "Ecrin s'ouvre maintenant dans le panneau latéral.",
  "Ecrin opens as a popup again.": "Ecrin s'ouvre de nouveau en fenêtre.",
  "The Ecrin button opens the popup again. You can close this panel.": "Le bouton Ecrin ouvre de nouveau la fenêtre. Vous pouvez fermer ce panneau.",
  "Done. Click the Ecrin button in Chrome's toolbar to open it in the side panel.": "C'est fait. Cliquez sur le bouton Ecrin dans la barre de Chrome pour l'ouvrir dans le panneau latéral.",
  "Your version of Chrome doesn't have the side panel yet. Update Chrome to use it.": "Votre version de Chrome n'a pas encore le panneau latéral. Mettez Chrome à jour pour l'utiliser.",
  "All wallets": "Tous les portefeuilles",
  "as last seen on each account": "selon la dernière visite de chaque compte",
  "This wallet has its own 12 words. Make sure they are written down correctly. It takes 20 seconds.": "Ce portefeuille a ses propres 12 mots. Vérifiez qu'ils sont bien notés. Ça prend 20 secondes.",
  "Enter a price above zero.": "Entrez un prix supérieur à zéro.",
  "Price alerts aren't available right now. Try again in a minute.": "Les alertes de prix ne sont pas disponibles pour le moment. Réessayez dans une minute.",
  "Price alerts that reach you": "Des alertes de prix qui vous trouvent",
  "On your phone, open a coin and set a price: Ecrin tells you when it goes above or below, even when the app is closed. Daily-move alerts now reach you closed too.": "Sur votre téléphone, ouvrez une crypto et choisissez un prix : Ecrin vous prévient quand il passe au-dessus ou en dessous, même app fermée. Les alertes de variation du jour arrivent aussi app fermée.",
  "Safer sending": "Des envois plus sûrs",
  "A look-alike of an address you used gets a red warning, and an address you've never sent to gets a gentle check. Your contacts and your own accounts don't.": "Une adresse qui imite une adresse déjà utilisée reçoit un avertissement rouge, et une adresse jamais utilisée un rappel discret. Vos contacts et vos propres comptes, non.",
  "Several wallets, tidy": "Plusieurs portefeuilles, bien rangés",
  "Create a new wallet with its own 12 words (with its own backup check), see all wallets' total, and reorder your accounts. In Chrome, Ecrin can stay open in the side panel.": "Créez un nouveau portefeuille avec ses propres 12 mots (et sa propre vérification de sauvegarde), voyez le total de tous vos portefeuilles et réordonnez vos comptes. Dans Chrome, Ecrin peut rester ouvert dans le panneau latéral.",
  "Feels like an app": "Comme une vraie app",
  "Swipe from the left edge to go back, swipe between Tokens and Activity, pickers slide up as sheets, and everything you tap answers with a soft press.": "Glissez depuis le bord gauche pour revenir, glissez entre Jetons et Activité, les choix s'ouvrent en feuilles, et tout ce que vous touchez répond d'une légère pression.",
  "A keypad for amounts": "Un pavé pour les montants",
  "On your phone, Send and Swap have their own number keypad. In Swap, type what you pay or what you want to get.": "Sur téléphone, Envoyer et Échanger ont leur propre pavé numérique. Dans Échanger, tapez ce que vous payez ou ce que vous voulez recevoir.",
  "Send to any address": "Envoyer à n'importe quelle adresse",
  "Paste a Solana, Ethereum, Tron or Bitcoin address and Send moves to that network. Your other accounts are one tap away.": "Collez une adresse Solana, Ethereum, Tron ou Bitcoin et Envoyer passe sur ce réseau. Vos autres comptes sont à un geste.",
  "Release, with a moment": "La libération, avec un moment",
  "Releasing from your Safe gets its own sheet: a padlock that opens, the steps, and how long it waited.": "Libérer depuis votre Safe a sa propre feuille : un cadenas qui s'ouvre, les étapes, et combien de temps il a attendu.",
  "Freeze reaches every Safe": "Le gel atteint chaque Safe",
  "Freezing, and every rule change, now reaches your Safe on every network, even if you leave the screen.": "Le gel, et chaque changement de règle, atteint maintenant votre Safe sur chaque réseau, même si vous quittez l'écran.",
});
FR_RE.push(
  [/^That's an Ethereum-style address, so Ecrin switched to (.+)\. Tap the coin above to send another one\.$/, "C'est une adresse de type Ethereum : Ecrin est passé sur $1. Touchez la crypto ci-dessus pour en envoyer une autre."],
  [/^That's an? (.+) address, so Ecrin switched to (.+)\. Tap the coin above to send another one\.$/, "C'est une adresse $1 : Ecrin est passé sur $2. Touchez la crypto ci-dessus pour en envoyer une autre."],
  [/^Swapped (.+) → (.+)$/, "Échangé $1 → $2"], [/^Moved (.+) to (.+)$/, "Déplacé $1 vers $2"],
  [/^Not enough (\S+) on (.+) for this and the network fee\. Use Receive to add some\.$/, "Pas assez de $1 sur $2 pour ce montant et les frais de réseau. Utilisez Recevoir pour en ajouter."],
  [/^Not enough (\S+) on (.+) for this and the network fee\. Use Receive to get free test coins\.$/, "Pas assez de $1 sur $2 pour ce montant et les frais de réseau. Utilisez Recevoir pour obtenir des cryptos de test gratuites."],
  [/^Not enough (\S+) on (.+) for the network fee: it can take up to (.+) on top of what you swap, and you have (.+)\. Lower the amount, or tap Max: it keeps the fee aside\.$/, "Pas assez de $1 sur $2 pour les frais de réseau : ils peuvent atteindre $3 en plus de ce que vous échangez, et vous avez $4. Baissez le montant, ou touchez Max : il met les frais de côté."],
  [/^Not enough (\S+) on (.+) for the network fee: it can take up to (.+) on top of what you swap, and you have (.+)\. Add a little (\S+) to this Wallet first\.$/, "Pas assez de $1 sur $2 pour les frais de réseau : ils peuvent atteindre $3 en plus de ce que vous échangez, et vous avez $4. Ajoutez d'abord un peu de $5 à ce Portefeuille."],
  [/^Frozen, but Ecrin couldn't check for waiting rule changes on (.+)\. Open Rules and look\.$/, "Safe gelé, mais Ecrin n'a pas pu vérifier les changements de règles en attente sur $1. Ouvrez Règles pour regarder."],
  [/^Frozen, but a rule change is still waiting on (.+)\. Open Rules and cancel it\.$/, "Safe gelé, mais un changement de règle attend encore sur $1. Ouvrez Règles et annulez-le."],
  [/^Done on (\d+) networks?\. Stricter rules apply now; looser ones wait\.$/, "Fait sur $1 réseau(x). Les règles plus strictes s'appliquent tout de suite ; les plus souples attendent."],
  [/^Show all (\d+) networks$/, "Afficher les $1 réseaux"],
  [/^Paste an? (.+) address or a name \(like alice\.eth or alice\.sol\)\. Check the first and last characters before you send\.$/, "Collez une adresse $1 ou un nom (comme alice.eth ou alice.sol). Vérifiez les premiers et derniers caractères avant d'envoyer."],
  [/^Paste an? (.+) address\. Check the first and last characters before you send\.$/, "Collez une adresse $1. Vérifiez les premiers et derniers caractères avant d'envoyer."], [/^(.+) arrived on (.+)$/, "$1 arrivé sur $2"],
);
export function translate(root, lang) {
  if (lang !== "fr" || !root) return;
  const tr = (t) => { const k = t.trim(); if (!k) return null; if (FR[k]) return t.replace(k, FR[k]); for (const [re, to] of FR_RE) if (re.test(k)) return t.replace(k, k.replace(re, to)); return null; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script,style,.mono,code,pre,[data-notr]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const v = tr(n.nodeValue); if (v != null) n.nodeValue = v; }
  root.querySelectorAll("[placeholder],[aria-label],[title]").forEach((el) => { for (const a of ["placeholder", "aria-label", "title"]) { const v = el.getAttribute(a); const t = v && tr(v); if (t != null) el.setAttribute(a, t); } });
}

// ---- 0.30.28–0.30.33: readable history, the Safe line, sending, net worth, accounts, haptics, search, add money
Object.assign(FR, {
  "In progress": "En cours", "leaves in": "part dans", "ready to leave": "prêt à partir", "Open your Safe": "Ouvrir votre Safe", "Cancel": "Annuler",
  "Arrives": "Arrivée", "in a few seconds": "en quelques secondes", "in about a second": "en environ une seconde", "in about 15 seconds": "en environ 15 secondes", "in 10 to 60 minutes": "en 10 à 60 minutes",
  "Arrives in a few seconds": "Arrive en quelques secondes", "Arrives in about a second": "Arrive en environ une seconde", "Arrives in about 15 seconds": "Arrive en environ 15 secondes", "Arrives in 10 to 60 minutes": "Arrive en 10 à 60 minutes",
  "By coin": "Par crypto", "Net worth details": "Détails de la valeur totale",
  "Coins, people, settings": "Rechercher", "Actions": "Actions", "Coins": "Cryptos", "People": "Personnes", "Networks": "Réseaux", "Settings": "Réglages", "Your coins": "Vos cryptos", "Popular": "Populaires",
  "Price alerts": "Alertes de prix", "Appearance": "Apparence", "Auto-lock": "Verrouillage auto", "Haptics and sounds": "Vibrations et sons", "Haptics": "Vibrations", "Token permissions": "Autorisations des jetons",
  "Report a problem": "Signaler un problème", "Lock now": "Verrouiller", "Try a coin, a network, a contact's name or a setting.": "Essayez une crypto, un réseau, le nom d'un contact ou un réglage.", "Search": "Rechercher",
  "Get some test coins": "Obtenez des cryptos de test", "Add money to get started": "Ajoutez de l'argent pour commencer", "Free test coins": "Cryptos de test gratuites",
  "Test coins are free and have no value. Use them to try sending and the Safe.": "Les cryptos de test sont gratuites et sans valeur. Servez-vous-en pour essayer les envois et le Safe.",
  "Buy crypto with a card, or move coins in from an exchange or another wallet.": "Achetez des cryptos par carte, ou transférez-en depuis une plateforme d'échange ou un autre wallet.",
  "Move coins in from an exchange or another wallet: share your address.": "Transférez des cryptos depuis une plateforme d'échange ou un autre wallet : partagez votre adresse.",
  "No coins yet": "Aucune crypto pour l'instant", "Your coins show up here as soon as they arrive.": "Vos cryptos s'affichent ici dès leur arrivée.",
});
FR_RE.push(
  [/^(.+) leaving your Safe$/, "$1 quittent votre Safe"], [/^to (.+) · confirming$/, "à $1 · confirmation"], [/^to (.+) ·$/, "à $1 ·"], [/^Sending (.+)$/, "Envoi de $1"],
  [/^Swapped (.+) for (.+)$/, "Échangé $1 contre $2"], [/^(\d+)% of your money is in your Safe$/, "$1 % de votre argent est dans votre Safe"],
  [/^(\S+) \+ network fee$/, "$1 + frais de réseau"], [/^\+ network fee$/, "+ frais de réseau"], [/^(\S+) · you have (.+)$/, "$1 · vous avez $2"], [/^(.+) · current$/, "$1 · actuel"],
  [/^Nothing for “(.+)”$/, "Rien pour « $1 »"], [/^Account (\d+) of (\d+)\. Swipe the balance to change$/, "Compte $1 sur $2. Glissez le solde pour changer"],
);

Object.assign(FR, {
  "Search everything": "Tout chercher", "Tap the magnifier in the bar at the bottom: coins, people, networks, actions and settings, found as you type.": "Touchez la loupe dans la barre du bas : cryptos, personnes, réseaux, actions et réglages, trouvés pendant que vous tapez.",
  "Feel every tap": "Sentez chaque toucher", "One set of haptics across the wallet: a tick when you pick something, a firmer tap when you confirm. Settings → Haptics turns them off.": "Les mêmes vibrations partout : un petit clic quand vous choisissez, une touche plus ferme quand vous confirmez. Réglages → Vibrations pour les couper.",
  "Your net worth, in full": "Votre valeur totale, en détail", "Tap your balance: its line over a day, a week, a month or a year, your Wallet and Safe, and each coin's share.": "Touchez votre solde : sa courbe sur un jour, une semaine, un mois ou un an, votre Wallet et votre Safe, et la part de chaque crypto.",
  "Swipe between accounts": "Glissez d'un compte à l'autre", "Swipe your balance sideways to change account. The Accounts sheet now shows every account's balance.": "Glissez votre solde sur le côté pour changer de compte. La liste des comptes montre maintenant le solde de chacun.",
  "Faster sending": "Envoyer plus vite", "The people you send to most are one tap away, and Send tells you when the money will arrive.": "Les personnes à qui vous envoyez le plus sont à un toucher, et l'envoi vous dit quand l'argent arrivera.",
  "A clearer history": "Un historique plus clair", "Activity reads Today, Yesterday, Tuesday, and what's happening now sits on top: a send on its way, or money leaving your Safe, with Cancel.": "L'activité se lit Aujourd'hui, Hier, Mardi, et ce qui se passe en ce moment est en haut : un envoi en route, ou de l'argent qui quitte votre Safe, avec Annuler.",
  "Your Safe on the home screen": "Votre Safe sur l'accueil", "When money is leaving your Safe, one quiet line under your account shows how long is left, with Cancel.": "Quand de l'argent quitte votre Safe, une ligne discrète sous votre compte montre le temps restant, avec Annuler.",
  "A new look": "Un nouveau look", "The Ecrin theme in deep blue with white buttons for the action to take, and every account with its own gemstone.": "Le thème Ecrin en bleu profond, avec des boutons blancs pour l'action à faire, et chaque compte avec sa propre pierre précieuse.",
});
// ---- The refined Safe screen
Object.assign(FR, { "No limit": "Sans limite", "Daily limit": "Limite quotidienne", "1 second chance": "1 seconde chance", "Exposed": "Exposé", "Building": "En construction", "Strong": "Solide", "Fortress": "Forteresse" });
FR_RE.push(
  [/^(\d+)% of everything you own$/, "$1 % de tout ce que vous possédez"],
  [/^\+(.+) this month$/, "+$1 ce mois-ci"],
  [/^(\d+) trusted$/, "$1 de confiance"],
  [/^(\d+) second chances$/, "$1 secondes chances"],
  [/^· (.+) stayed in your Safe$/, "· $1 est resté dans votre Safe"],
  [/^(\d+) days? to leave$/, "$1 jour(s) pour sortir"],
  [/^(\d+) h to leave$/, "$1 h pour sortir"],
  // the back of the Safe's gem
  [/^([\d.,]+ \w+) a day$/, "$1 par jour"],
);
Object.assign(FR, { "to leave": "pour sortir", "Show your Safe's rules": "Voir les règles de votre Safe", "Show your Safe": "Voir votre Safe" });
// ---- Coin search: ranked by 24h volume, then market cap
FR_RE.push(
  [/^Vol (\$\S+) · MC (\$\S+)$/, "Vol. $1 · Cap. $2"],
  [/^Vol (\$\S+)$/, "Vol. $1"],
  [/^MC (\$\S+)$/, "Cap. $1"],
);
FR_RE.push([/^(\d+) networks · (.+)$/, "$1 réseaux · $2"]);
Object.assign(FR, { "Search is busy right now. Try again in a moment.": "La recherche est occupée pour le moment. Réessayez dans un instant." });
FR_RE.push([/^Your coins on (.+)$/, "Vos cryptos sur $1"], [/^Popular on (.+)$/, "Populaires sur $1"], [/^No coins on (.+) yet\.$/, "Aucune crypto sur $1 pour l'instant."], [/^No coin matches "(.*)" on (.+)\.$/, "Aucune crypto ne correspond à « $1 » sur $2."], [/^No coin matches "(.*)"\.$/, "Aucune crypto ne correspond à « $1 »."]);
Object.assign(FR, { "All": "Tous", "No coin matches.": "Aucune crypto ne correspond." });
FR_RE.push([/^Apple didn't give this phone a notification address yet(.*)\. Check that notifications are on for Ecrin in the iPhone's Settings, then try again in a minute\.$/, "Apple n'a pas encore donné d'adresse de notification à ce téléphone$1. Vérifiez que les notifications sont activées pour Ecrin dans les Réglages de l'iPhone, puis réessayez dans une minute."]);
Object.assign(FR, { "Notifications": "Notifications", "Everything below, with one switch": "Tout ce qui suit, d'un seul geste", "What you're told about": "Ce dont on vous prévient",
  "Coins received": "Cryptos reçues", "What arrived, on which network": "Ce qui est arrivé, et sur quel réseau", "Coins sent": "Cryptos envoyées", "When your send is confirmed": "Quand votre envoi est confirmé",
  "Safe alerts": "Alertes du Safe", "A withdrawal starting, a rule change, money moving": "Un retrait qui commence, une règle qui change, de l'argent qui bouge", "By Telegram or email": "Par Telegram ou courriel",
  "The prices you chose": "Les prix que vous avez choisis", "None": "Aucune", "Notifications on this device": "Notifications sur cet appareil",
  "Blocked for Ecrin. Allow them in your device's settings.": "Bloquées pour Ecrin. Autorisez-les dans les réglages de votre appareil.",
  "Safe alerts and price alerts reach you even when Ecrin is closed. Coins received and sent show while Ecrin is open.": "Les alertes du Safe et de prix vous parviennent même quand Ecrin est fermé. Les cryptos reçues et envoyées s'affichent quand Ecrin est ouvert.",
  "Coins received and sent show while Ecrin is open or in the background.": "Les cryptos reçues et envoyées s'affichent quand Ecrin est ouvert ou en arrière-plan.",
  "Notifications are on.": "Les notifications sont activées.", "Notifications are off.": "Les notifications sont désactivées.",
  "Turn them on to get alerts with Ecrin closed.": "Activez-les pour recevoir les alertes quand Ecrin est fermé.",
  "Settings → Notifications: a notification the moment a withdrawal starts, so you can cancel it in time.": "Réglages → Notifications : une notification dès qu'un retrait commence, pour l'annuler à temps." });
FR_RE.push([/^Sent (.+) to (.+)$/, "Envoyé : $1 à $2"], [/^Notifications are on\. Safe alerts: (.+)$/, "Les notifications sont activées. Alertes du Safe : $1"]);
// 0.30.92: Rules, trusted addresses, Safe alerts, and gaps found in the phone sweep
const frDur = (d) => d.replace(/^(\d+) hours?$/, (m, n) => `${n} heure${n === "1" ? "" : "s"}`).replace(/^(\d+) days?$/, (m, n) => `${n} jour${n === "1" ? "" : "s"}`).replace(/^(\d+) minutes?$/, "$1 min");
Object.assign(FR, {
  "This phone": "Ce téléphone", "Update now": "Mettre à jour", "Find used accounts": "Trouver les comptes utilisés", "Send crash reports": "Envoyer les rapports de plantage",
  "Freeze your Safe": "Geler votre Safe", "Test coins with no value": "Cryptos de test sans valeur", "Turn all on or off": "Tout activer ou désactiver",
  "Details not available": "Détails indisponibles", "This movement isn't on this device anymore. Your Safe's history shows every withdrawal.": "Ce mouvement n'est plus sur cet appareil. L'historique de votre Safe montre chaque retrait.",
  "Your trusted addresses": "Vos adresses de confiance", "Trusted addresses": "Adresses de confiance", "Email": "E-mail", "Delay, limits, guardian": "Délai, limites, gardien",
  "In your Safe · every network": "Dans votre Safe · tous les réseaux", "On-chain · not audited · only you can move it": "On-chain · non audité · vous seul pouvez le déplacer",
  "Send alerts to this email": "Envoyer les alertes à cet e-mail", "This phone, Telegram or email": "Ce téléphone, Telegram ou e-mail", "By Telegram or email": "Par Telegram ou e-mail",
  "A note when a withdrawal starts on your Safe or a rule changes, on every network. If it wasn't you, open your Safe and cancel it.": "Un message quand un retrait commence sur votre Safe ou qu'une règle change, sur tous les réseaux. Si ce n'était pas vous, ouvrez votre Safe et annulez-le.",
  "Add an address": "Ajouter une adresse", "Add address": "Ajouter l'adresse", "Save limit": "Enregistrer la limite", "Save guardian": "Enregistrer le gardien", "Guardian": "Gardien", "Set": "Défini",
  "Telegram": "Telegram", "24 hours": "24 heures", "3 days": "3 jours", "7 days": "7 jours", "30 days": "30 jours", "24 h": "24 h",
  "0x… address": "Adresse 0x…", "0x… address (64 characters)": "Adresse 0x… (64 caractères)", "T… address": "Adresse T…", "bc1… address": "Adresse bc1…", "r… address": "Adresse r…",
  "Remove wallet from this browser": "Retirer le wallet de ce navigateur", "Turn on (waits)": "Activer (avec délai)",
  "For when something feels wrong: until the date you pick, nothing leaves your Safe on any network, including withdrawals already waiting. Rule changes still waiting are cancelled. You can still cancel a withdrawal, and your guardian can still release an emergency. A freeze can't be ended early.": "Pour quand quelque chose cloche : jusqu'à la date choisie, rien ne quitte votre Safe, sur aucun réseau, y compris les retraits en attente. Les changements de règles en attente sont annulés. Vous pouvez toujours annuler un retrait, et votre gardien peut toujours débloquer une urgence. Un gel ne peut pas être levé plus tôt.",
});
FR_RE.push(
  [/^For your Safe on (.+)\.$/, "Pour votre Safe sur $1."], [/^That isn't an address for (.+)\.$/, "Ce n'est pas une adresse pour $1."],
  [/^That isn't an? (.+) address\.$/, "Ce n'est pas une adresse $1."],
  [/^(\d+) on$/, "$1 actives"], [/^(\d+) set$/, "$1 définies"], [/^(\d+) of (\d+) set$/, "$1 sur $2 définis"], [/^until (.+)$/, "jusqu'au $1"],
  [/^(.+) · (.+) per day$/, (m, n, u) => `${n === "Ethereum-style networks" ? "Réseaux de type Ethereum" : n} · ${u} par jour`], [/^Guardian's (.+) address \(all Ethereum-style networks\)$/, "Adresse $1 du gardien (tous les réseaux de type Ethereum)"], [/^Guardian's (.+) address$/, "Adresse $1 du gardien"],
  [/^((?:Solana|Ethereum|Sui|Tron|Bitcoin|XRP Ledger)(?:(?:, | and | et )(?:Solana|Ethereum|Sui|Tron|Bitcoin|XRP Ledger))*) address$/, (m, n) => `Adresse ${n.replace(/ and /g, " et ")}`],
  [/^How long anything leaving your Safe waits\. Longer applies now; shorter waits (.+)\.$/, (m, d) => `Combien de temps attend tout ce qui quitte votre Safe. Plus long s'applique tout de suite ; plus court attend ${frDur(d)}.`],
  [/^The most that can leave your Safe in a day, per network\. Lower applies now; higher waits (.+)\. Enter 0 for no limit\.$/, (m, d) => `Le maximum qui peut quitter votre Safe par jour, par réseau. Plus bas s'applique tout de suite ; plus haut attend ${frDur(d)}. Entrez 0 pour aucune limite.`],
  [/^Someone you trust who can release a real emergency faster\. They can never start a withdrawal or choose where money goes\. Changing it waits (.+)\.$/, (m, d) => `Une personne de confiance qui peut débloquer plus vite une vraie urgence. Elle ne peut jamais lancer un retrait ni choisir où va l'argent. Le changer attend ${frDur(d)}.`],
  [/^Your own addresses \(exchange, cold wallet\) that can be paid straight from the Safe\. Adding one waits (.+); removing applies now\.$/, (m, d) => `Vos propres adresses (plateforme d'échange, portefeuille à froid) qui peuvent être payées directement depuis le Safe. En ajouter une attend ${frDur(d)} ; en retirer s'applique tout de suite.`],
  [/^For when you want no shortcut at all\. Turning one on applies now\. Turning it off waits (.+), and never before a freeze ends\.$/, (m, d) => `Pour quand vous ne voulez aucun raccourci. En activer une s'applique tout de suite. La désactiver attend ${frDur(d)}, et jamais avant la fin d'un gel.`],
);
Object.assign(FR, {
  "Paste an address": "Collez une adresse",
  "Stake from your Safe: SOL with a Solana validator, ETH through Lido (on Hoodi for now). It stays inside your Safe the whole time, and when you unstake it can only come back there.": "Staking depuis votre Safe : le SOL avec un validateur Solana, l'ETH avec Lido (sur Hoodi pour l'instant). Il reste dans votre Safe tout du long, et quand vous retirez votre stake, il ne peut revenir que là.",
  "Buy SOL, ETH and USDC through MoonPay, straight into your Wallet. Test mode on Testnet; real purchases open with mainnet.": "Achetez du SOL, de l'ETH et de l'USDC avec MoonPay, directement dans votre Portefeuille. Mode test sur Testnet ; les vrais achats ouvrent avec le mainnet.",
});
FR_RE.unshift([/^Test coins with no value · (\d+) networks$/, "Cryptos de test sans valeur · $1 réseaux"], [/^Added to help us fix it: version (.+?), (.+), (.+?)(, the last error)?\. Never your recovery phrase, keys or balances\.$/, (m, v, n, pf, e) => `Ajouté pour nous aider à corriger : version ${v}, ${n}, ${pf}${e ? ", la dernière erreur" : ""}. Jamais votre phrase de récupération, vos clés ni vos soldes.`]);
Object.assign(FR, { "Rules apply to your Safe on every network.": "Les règles s'appliquent à votre Safe sur tous les réseaux." });
Object.assign(FR, { "Freeze": "Gel", "e.g. 5": "ex. 5", "e.g. 0.5": "ex. 0,5" });
Object.assign(FR, { "You can cancel any time before": "Vous pouvez annuler jusque-là" });
FR_RE.unshift([/^Your Safe is frozen until (.+), so this arrives (.+)$/, "Votre Safe est gelé jusqu'au $1 : ceci arrive le $2"]);
Object.assign(FR, { "Review": "Vérifier", "Slide to start the countdown": "Glissez pour lancer le compte à rebours", "Start the countdown": "Lancer le compte à rebours" });
// 0.30.97: adding a wallet, step by step
Object.assign(FR, {
  "Add a wallet": "Ajouter un portefeuille", "Create a new wallet": "Créer un nouveau portefeuille", "New account": "Nouveau compte",
  "Another address from your recovery phrase. Your backup covers it.": "Une autre adresse de votre phrase de récupération. Votre sauvegarde la couvre.",
  "Its own 12 words, kept apart from your Ecrin phrase.": "Ses propres 12 mots, séparés de votre phrase Ecrin.",
  "Import with a recovery phrase": "Importer avec une phrase de récupération",
  "12 or 24 words from Ecrin, MetaMask, Phantom or another wallet.": "12 ou 24 mots d'Ecrin, MetaMask, Phantom ou d'un autre portefeuille.",
  "Import with a private key": "Importer avec une clé privée", "One account from one key.": "Un compte, à partir d'une clé.",
  "Accounts used before on your phrase are found and added for you when you import.": "Les comptes déjà utilisés avec votre phrase sont trouvés et ajoutés pour vous à l'import.",
  "Write these 12 words on paper, in order. They are this wallet's only backup.": "Écrivez ces 12 mots sur papier, dans l'ordre. C'est la seule sauvegarde de ce portefeuille.",
  "I wrote them down": "Je les ai notés", "Check your words": "Vérifiez vos mots",
  "Pick the right word for each number, from your paper.": "Choisissez le bon mot pour chaque numéro, d'après votre papier.",
  "Not that one. Check your paper.": "Pas celui-là. Vérifiez votre papier.", "See the words again": "Revoir les mots", "All correct": "Tout est bon",
  "Name your wallet": "Nommez votre portefeuille",
  "Your Ecrin recovery phrase doesn't cover this wallet.": "Votre phrase de récupération Ecrin ne couvre pas ce portefeuille.",
  "Keep its own 12 words safe: with this device and those words gone, its money is gone too. While this wallet is open, you can see them again in Settings → Recovery phrase.": "Gardez ses 12 mots en lieu sûr : sans cet appareil ni ces mots, son argent est perdu. Tant que ce portefeuille est ouvert, vous pouvez les revoir dans Réglages → Phrase de récupération.",
  "Type or paste the 12 or 24 words of a wallet from Ecrin, MetaMask, Phantom or any standard wallet.": "Tapez ou collez les 12 ou 24 mots d'un portefeuille Ecrin, MetaMask, Phantom ou de tout portefeuille standard.",
  "12 words": "12 mots", "24 words": "24 mots", "This phrase opens this wallet:": "Cette phrase ouvre ce portefeuille :",
  "Keep this phrase's own backup.": "Gardez une sauvegarde de cette phrase.",
  "Your Ecrin recovery phrase doesn't cover an imported wallet. Never type a phrase a website or a person asked you for.": "Votre phrase de récupération Ecrin ne couvre pas un portefeuille importé. Ne tapez jamais une phrase qu'un site ou une personne vous a demandée.",
  "Import wallet": "Importer le portefeuille",
  "These words don't form a valid phrase. Check the order.": "Ces mots ne forment pas une phrase valide. Vérifiez l'ordre.",
  "Paste a private key from another wallet. Solana keys come from Phantom or Solflare (Settings → Show private key); Ethereum keys are 64 characters.": "Collez la clé privée d'un autre portefeuille. Les clés Solana viennent de Phantom ou Solflare (Réglages → Afficher la clé privée) ; les clés Ethereum font 64 caractères.",
  "Never paste a key a website or a person asked you for.": "Ne collez jamais une clé qu'un site ou une personne vous a demandée.",
  "Ecrin keeps it encrypted on this device only. Your Ecrin recovery phrase doesn't cover it: keep its own backup.": "Ecrin la garde chiffrée sur cet appareil seulement. Votre phrase de récupération Ecrin ne la couvre pas : gardez-en une sauvegarde.",
  "Ethereum key ·": "Clé Ethereum ·", "Solana key ·": "Clé Solana ·", "That isn't a private key Ecrin can read.": "Ce n'est pas une clé privée qu'Ecrin peut lire.",
  "Paste into the first box instead (long-press, then Paste).": "Collez plutôt dans la première case (appui long, puis Coller).",
  "Paste into the box instead (long-press, then Paste).": "Collez plutôt dans la case (appui long, puis Coller).",
  "That's this wallet's own recovery phrase: its accounts are already here (New account).": "C'est la phrase de récupération de ce portefeuille : ses comptes sont déjà ici (Nouveau compte).",
});
FR_RE.push([/^Word (\d+) isn't a recovery word$/, "Le mot $1 n'est pas un mot de récupération"], [/^All (\d+) words look right$/, "Les $1 mots semblent bons"], [/^(\d+) of (12|24)$/, "$1 sur $2"]);
FR_RE.push([/^Not enough (\S+) on (.+) to pay the network fee\. Nothing was sent\. Add a little (\S+) on (.+), or try a smaller amount\.$/, "Pas assez de $1 sur $2 pour payer les frais de réseau. Rien n'a été envoyé. Ajoutez un peu de $3 sur $4, ou essayez un montant plus petit."],
  [/^Not enough (\S+) on (.+) to pay the network fee\. Nothing was sent\. Use Receive to get free test coins\.$/, "Pas assez de $1 sur $2 pour payer les frais de réseau. Rien n'a été envoyé. Utilisez Recevoir pour obtenir des jetons de test gratuits."]);
FR_RE.push([/^Not enough (\S+) for the network fee$/, "Pas assez de $1 pour les frais de réseau"]);
FR_RE.push([/^on (Ethereum|Base|Arbitrum|Optimism|Polygon|BNB Chain|Avalanche|HyperEVM|Solana|Sui|TRON|Tron|Bitcoin|XRP Ledger|Hyperliquid)$/, "sur $1"]);
Object.assign(FR, { "That doesn't look like a private key. Paste a Solana key (from Phantom or Solflare) or an Ethereum key (64 characters).": "Ça ne ressemble pas à une clé privée. Collez une clé Solana (de Phantom ou Solflare) ou une clé Ethereum (64 caractères).",
  "Something went wrong. Nothing was sent.": "Un problème est survenu. Rien n'a été envoyé.", "Couldn't copy. Long-press it to copy instead.": "Copie impossible. Faites un appui long pour copier." });
FR_RE.push([/^Account (\d+) added$/, "Compte $1 ajouté"]);
// ---- 0.30.109: fee speeds, pending details, contacts, Rules
Object.assign(FR, {
  "Slow": "Lent", "Normal": "Normal", "Fast": "Rapide", "about 1 min": "environ 1 min", "about 30 s": "environ 30 s", "about 15 s": "environ 15 s",
  "under a minute": "moins d'une minute", "a few seconds": "quelques secondes",
  "Add to contacts": "Ajouter aux contacts", "Name": "Nom", "Save": "Enregistrer",
  "It went through": "C'est passé", "It failed": "Ça a échoué", "You'll find it in Activity.": "Vous la trouverez dans Activité.",
  "Nothing was sent but its fee.": "Rien n'a été envoyé, sauf les frais.", "Pending": "En attente", "Pending · sped up": "En attente · accélérée",
  "Cancelling": "Annulation", "Sent": "Envoyée", "Just now": "À l'instant", "Fee, at most": "Frais, au plus", "Transaction": "Transaction",
  "Ready to apply": "Prête à appliquer", "Submitted": "Soumise",
});
FR_RE.push(
  [/^Sending to (.+)$/, "Envoi à $1"],
  [/^(\d+) min ago$/, "il y a $1 min"],
  [/^Withdrawal delay: (.+) → (.+)$/, "Délai de retrait : $1 → $2"],
  [/^Your Safe on (.+)$/, "Votre Safe sur $1"],
  [/^(Ethereum|Base|Arbitrum|Optimism|OP|Polygon|BNB Chain|Avalanche|HyperEVM|Solana|Sui|Tron|Bitcoin|XRP) Safe$/, "Safe $1"],
  [/^in (\d.*)$/, "dans $1"],
  [/^Safe v2 \(rescue key, watcher, lost access protection\) isn't on (.+) yet\.$/, "Safe v2 (clé de secours, veilleur, protection en cas de perte d'accès) n'est pas encore sur $1."],
);
Object.assign(FR, {
  "Arrives in about 1 min": "Arrive dans environ 1 min", "Arrives in about 30 s": "Arrive dans environ 30 s", "Arrives in about 15 s": "Arrive dans environ 15 s",
  "Arrives in under a minute": "Arrive en moins d'une minute", "Arrives in a few seconds": "Arrive en quelques secondes",
});
// ---- 0.30.111: the Safe, design B
Object.assign(FR, {
  "Empty Safe": "Safe vide", "No Safe yet": "Pas encore de Safe", "Ready to release": "Prêt à libérer", "1 withdrawal pending": "1 retrait en attente",
  "Add your first funds": "Premier dépôt", "Move funds here from your Wallet. You can cancel a withdrawal while it waits.": "Transférez des fonds depuis votre Wallet. Vous pouvez annuler un retrait pendant le délai.",
  "Protect funds": "Protéger des fonds", "View rules": "Voir les règles", "Varies by network": "Selon le réseau", "No assets yet": "Aucun actif pour le moment",
  "Funds can't leave during the freeze. Check the freeze in Rules.": "Les fonds restent ici pendant le gel. Consultez le gel dans Règles.",
  "Both networks frozen": "Les deux réseaux sont gelés", "All three networks frozen": "Les trois réseaux sont gelés", "left": "restant",
  "To your Wallet": "Vers votre Wallet", "Updating: showing the last known amounts.": "Mise à jour : derniers montants connus affichés.",
});
FR_RE.push(
  [/^(\d+) withdrawals pending$/, "$1 retraits en attente"], [/^(\d+) ready to release$/, "$1 prêts à libérer"],
  [/^Frozen until (.+)$/, "Gelé jusqu'à $1"], [/^Frozen · (.+)$/, "Gelé · $1"], [/^Frozen on (.+)$/, "Gelé sur $1"], [/^(.+) frozen$/, "$1 gelé"], [/^All (\d+) networks frozen$/, "Les $1 réseaux sont gelés"],
  [/^(\d+) days? delay · (\d+) trusted address(es)?$/, (_, d, n) => `Délai de ${d} jour${d === "1" ? "" : "s"} · ${frTrusted(n)}`],
  [/^(\d+) h delay · (\d+) trusted address(es)?$/, (_, d, n) => `Délai de ${d} h · ${frTrusted(n)}`],
  [/^Ready (.+)$/, "Prêt $1"], [/^To (.+)$/, "Vers $1"], [/^(.+) slow to answer: showing the last known amounts\.$/, "$1 répond lentement : derniers montants connus affichés."],
);
Object.assign(FR, { "Protect on another network": "Protéger sur un autre réseau", "Move a Safe here with your rescue key": "Déplacez un Safe ici avec votre clé de secours" });
FR_RE.push([/^(.+) didn't confirm it\. (.+) wasn't done\.$/, "$1 n'a pas confirmé. Rien n'a été fait."]);
Object.assign(FR, { "Release": "Libérer" });
Object.assign(FR, { "Cancel this withdrawal?": "Annuler ce retrait ?", "Cancel withdrawal": "Annuler le retrait", "This withdrawal was already released or cancelled.": "Ce retrait a déjà été libéré ou annulé." });
FR_RE.push([/^(.+) on (.+) is waiting to leave your Safe\. Cancel it\? The money stays in your Safe\.$/, "$1 sur $2 attend de quitter votre Safe. L'annuler ? L'argent reste dans votre Safe."]);
Object.assign(FR, { "Cancel withdrawal": "Annuler le retrait" });
FR_RE.push([/^Withdrawal · (.+)$/, "Retrait · $1"], [/^ready (.+)$/, "prêt $1"]);
Object.assign(FR, { "Your Safe needed a one-time update to work with the latest version. Try again: Ecrin now includes it.": "Votre Safe avait besoin d'une mise à jour unique pour fonctionner avec la dernière version. Réessayez : Ecrin l'inclut maintenant.",
  "The network refused this, so nothing was sent. Try again in a moment.": "Le réseau a refusé, donc rien n'a été envoyé. Réessayez dans un instant." });
Object.assign(FR, { ". You can cancel any time before.": ". Vous pouvez annuler d'ici là." });

Object.assign(FR, { "It was sent, but the network hasn't confirmed it yet. Check Activity in a minute before trying again.": "C'est envoyé, mais le réseau ne l'a pas encore confirmé. Vérifiez l'Activité dans une minute avant de réessayer." });
Object.assign(FR, { "In your Safe": "Dans votre Safe", "Leaving": "En sortie", "1 withdrawal": "1 retrait", "Release it now": "Libérez-le maintenant", "Release": "Libérer", "Cancel": "Annuler" });
FR_RE.push([/^(\d+) withdrawals$/, "$1 retraits"]);
Object.assign(FR, { "All protected": "Tout est protégé" });
FR_RE.push([/^Next one leaves (.+)$/, "Prochain départ $1"]);
Object.assign(FR, { "Your Safe on all networks": "Votre Safe sur tous les réseaux" });
Object.assign(FR, { "Choose a coin": "Choisir une crypto", "The Safe isn't on this network yet. Nothing was sent.": "Le Safe n'est pas encore sur ce réseau. Rien n'a été envoyé.", "The Safe isn't available on this network yet.": "Le Safe n'est pas encore disponible sur ce réseau." });
FR_RE.push([/^The Safe isn't on (.+) yet\. Nothing was sent\.$/, "Le Safe n'est pas encore sur $1. Rien n'a été envoyé."], [/^Your Safe works on (.+)\. Choose a coin there to protect it\. Nothing was moved\.$/, "Votre Safe fonctionne sur $1. Choisissez une crypto sur l'un de ces réseaux pour la protéger. Rien n'a été déplacé."]);

// ---- 0.30.128: recovery phrase "Later" at setup, saved and checked when real coins arrive; setup gaps
Object.assign(FR, {
  "Your recovery phrase": "Votre phrase de récupération",
  "These 12 words are your wallet. Write them on paper, in order. Anyone who has them can spend your Wallet at once; your Safe still makes them wait.": "Ces 12 mots sont votre portefeuille. Écrivez-les sur papier, dans l'ordre. Quiconque les a peut dépenser votre Portefeuille tout de suite; votre Safe le fait quand même attendre.",
  "Tap to reveal": "Touchez pour afficher", "Make sure nobody can see your screen": "Assurez-vous que personne ne voit votre écran",
  "I wrote it down somewhere safe, offline": "Je l'ai écrite en lieu sûr, hors ligne",
  "Pick the right word for each number. This proves your copy is complete.": "Choisissez le bon mot pour chaque numéro. Ça prouve que votre copie est complète.",
  "Your wallet works right away. Ecrin will ask you to save these words when your first coins arrive.": "Votre portefeuille fonctionne tout de suite. Ecrin vous demandera de noter ces mots à l'arrivée de vos premières cryptos.",
  "Save them before money arrives": "Notez-les avant l'arrivée de l'argent",
  "Your wallet works now. These 12 words are the only way back into it if this phone is lost or broken. When your first coins arrive, Ecrin will ask you to write them down and check them.": "Votre portefeuille fonctionne déjà. Ces 12 mots sont le seul moyen d'y revenir si ce téléphone est perdu ou brisé. À l'arrivée de vos premières cryptos, Ecrin vous demandera de les noter et de les vérifier.",
  "Write them now": "Les noter maintenant", "You can also do it any time in Settings, Recovery phrase.": "Vous pouvez aussi le faire à tout moment dans Réglages, Phrase de récupération.",
  "Your first coins are here": "Vos premières cryptos sont arrivées",
  "Coins just arrived in your wallet. Now is the time to save your 12 words: without them, a lost phone means lost coins. It takes about a minute.": "Des cryptos viennent d'arriver dans votre portefeuille. C'est le moment de noter vos 12 mots : sans eux, un téléphone perdu veut dire des cryptos perdues. Ça prend environ une minute.",
  "There are coins in this wallet, and your 12 words aren't saved yet. Without them, a lost phone means lost coins. It takes about a minute.": "Il y a des cryptos dans ce portefeuille, et vos 12 mots ne sont pas encore notés. Sans eux, un téléphone perdu veut dire des cryptos perdues. Ça prend environ une minute.",
  "Save my words": "Noter mes mots", "Check my words": "Vérifier mes mots",
  "Ecrin asks again each time you open it, until your words are checked.": "Ecrin vous le redemande à chaque ouverture, jusqu'à ce que vos mots soient vérifiés.",
  "Check your recovery phrase": "Vérifiez votre phrase de récupération",
  "There are coins in this wallet now. Take 20 seconds to check your 12 words are written down correctly.": "Il y a maintenant des cryptos dans ce portefeuille. Prenez 20 secondes pour vérifier que vos 12 mots sont bien notés.",
  "Save your recovery phrase": "Notez votre phrase de récupération",
  "Write these 12 words on paper, in order. Keep the paper somewhere safe, offline.": "Écrivez ces 12 mots sur papier, dans l'ordre. Gardez le papier en lieu sûr, hors ligne.",
  "There are coins in this wallet now. Write your 12 words down and check them. It takes about a minute.": "Il y a maintenant des cryptos dans ce portefeuille. Notez vos 12 mots et vérifiez-les. Ça prend environ une minute.",
  "Your recovery phrase is saved. Keep that paper safe.": "Votre phrase de récupération est notée. Gardez ce papier en lieu sûr.",
  "Your recovery phrase is saved": "Votre phrase de récupération est notée", "Keep that paper safe.": "Gardez ce papier en lieu sûr.", "Keep that paper safe": "Gardez ce papier en lieu sûr",
});

// ---- 0.30.129: any token in the Safe
Object.assign(FR, {
  "This coin can't be sent from here. Nothing was sent.": "Cette crypto ne peut pas être envoyée d'ici. Rien n'a été envoyé.",
});
FR_RE.push(
  [/^Show all tokens \((\d+) hidden as likely spam\)$/, "Afficher tous les jetons ($1 masqués, probablement indésirables)"],
  [/^You don't have any (.+) on (.+) in your Wallet yet\.$/, "Vous n'avez pas encore de $1 sur $2 dans votre Portefeuille."], [/^The Safe can't hold (.+) on (.+) yet\.$/, "Le Safe ne peut pas encore garder de $1 sur $2."],
  [/^No (.+) in your Wallet to send\. What's in your Safe leaves with Withdraw\.$/, "Aucun $1 à envoyer dans votre Portefeuille. Ce qui est dans votre Safe en sort avec Retirer."],
);
FR_RE.unshift([/^Your Safe on (.+) is open\. Not copied yet: (.+)\. Add (them|it) in Rules\.$/, (_, net, what, n) => {
  const fr = { "withdrawal delay": "délai de retrait", "lock date": "date de verrouillage", guardian: "gardien", "trusted address": "adresse de confiance", "daily limit": "limite quotidienne", rule: "règle" };
  return `Votre Safe sur ${net} est ouvert. Pas encore copié : ${what.split(", ").map((w) => fr[w] || w).join(", ")}. Ajoutez-${n === "them" ? "les" : "le"} dans Règles.`;
}]);

// Withdrawals are released by hand after the wait: the wording says so everywhere.
Object.assign(FR, {
  "Ready to release": "Prêt à libérer",
  ". Until you release it, it stays in your Safe and you can cancel.": ". Tant que vous ne l'avez pas libéré, il reste dans votre Safe et vous pouvez l'annuler.",
});
FR_RE.unshift(
  [/^Your Safe is frozen until (.+), so this is ready to release (.+)$/, "Votre Safe est gelé jusqu'au $1 : ceci sera prêt à libérer le $2"],
  [/^It can be released to your Wallet in (.+)\. Until you release it, it stays in your Safe and you can cancel it\.$/, (_, d) => `Il pourra être libéré vers votre Wallet dans ${frDur(d)}. Tant que vous ne l'avez pas libéré, il reste dans votre Safe et vous pouvez l'annuler.`],
  [/^It can be released to (.+) in (.+)\. Until you release it, it stays in your Safe and you can cancel it\.$/, (_, w, d) => `Il pourra être libéré vers ${w} dans ${frDur(d)}. Tant que vous ne l'avez pas libéré, il reste dans votre Safe et vous pouvez l'annuler.`],
);

// Chart ranges in French: 1 j, 1 sem., 1 mois, 1 an.
Object.assign(FR, { "1D": "1 j", "1W": "1 sem.", "1M": "1 mois", "1Y": "1 an" });

// Leftovers found in the French pass: hidden amounts, "was", the fee row, Receive's notes.
Object.assign(FR, {
  "The same address works on every Ethereum-style network.": "La même adresse fonctionne sur tous les réseaux de type Ethereum.",
  "This is a native SegWit address: every exchange and wallet can send to it.": "C'est une adresse SegWit native : toutes les plateformes et tous les portefeuilles peuvent y envoyer.",
  "A new XRP address becomes active once it receives at least 1 XRP; that 1 XRP stays as its reserve.": "Une nouvelle adresse XRP s'active quand elle reçoit au moins 1 XRP ; ce 1 XRP reste en réserve.",
  "Tron addresses start with T. Test USDT on Nile shows with your tokens.": "Les adresses Tron commencent par T. L'USDT de test sur Nile s'affiche avec vos jetons.",
});
FR_RE.unshift(
  [/^(•+) (\w+) available · ≈ (•+)$/, "$1 $2 disponibles · ≈ $3"], [/^(•+) (\w+) available$/, "$1 $2 disponibles"],
  [/^was (.+)$/, "avant : $1"],
  [/^a little (\S+)$/, (_, u) => `un peu ${/^[AEIOUYH]/i.test(u) ? "d'" : "de "}${u}`],
  [/^Only send (.+) coins to this address\.$/, "N'envoyez que des jetons $1 à cette adresse."],
);

// The Safe's waiting line: "Ready to release in 2 h 14 min".
FR_RE.unshift([/^Ready to release in (.+)$/, "Prêt à libérer dans $1"]);

// Home's withdrawal banner: nothing leaves until you release it (the shared-key Safe keeps "leaves").
Object.assign(FR, { "ready in": "prêt dans", "ready to release": "prêt à libérer" });

// Account avatars and the Edit account page (Astra's set).
Object.assign(FR, {
  "Edit account": "Modifier le compte", "Account name": "Nom du compte", "Logo": "Logo", "Colour": "Couleur", "Current logo": "Logo actuel", "Fixed": "Fixe",
  "Ecrin": "Ecrin", "Diamond": "Losange", "Circle": "Cercle", "Square": "Carré", "Triangle": "Triangle", "Hexagon": "Hexagone", "Double diamond": "Double losange",
  "Orbit": "Orbite", "Cross": "Croix", "Initial": "Initiale",
  "Ecrin blue": "Bleu Ecrin", "Slate": "Ardoise", "Sage": "Sauge", "Sand": "Sable", "Rose": "Rose", "Iris": "Iris",
  "Move up": "Monter", "Move down": "Descendre", "This account isn't here anymore.": "Ce compte n'est plus là.",
});
FR_RE.unshift([/^Edit (.+)$/, "Modifier $1"]);

// Home connection states (Astra round 2).
Object.assign(FR, { "Balance unavailable": "Solde indisponible", "Retry": "Réessayer", "Last balance": "Dernier solde", "Updating…": "Mise à jour…", "Offline": "Hors ligne" });
FR_RE.unshift([/^Saved at (.+) · (.+)$/, "Enregistré à $1 · $2"]);

// Safe and protection receipt (Astra round 2).
Object.assign(FR, { "Until you release it, it stays in your Safe.": "Tant que vous ne l'avez pas libéré, il reste dans votre Safe.",
  "Funds protected": "Fonds protégés", "Protecting funds": "Protection en cours", "New Safe total": "Nouveau solde du Safe", "Waiting for network confirmation.": "En attente de confirmation du réseau.",
  "View Safe": "Voir le Safe", "View activity": "Voir l'activité", "Done": "Terminé" });
FR_RE.unshift([/^Withdrawals wait (.+)\. You can cancel while you wait\.$/, (_, d) => `Les retraits attendent ${frDur(d)}. Vous pouvez les annuler pendant ce délai.`]);

// Send (Astra round 2).
Object.assign(FR, { "Paste": "Coller", "Contacts": "Contacts", "Scan": "Scanner", "Search by name": "Rechercher par nom", "My accounts": "Mes comptes", "No matches. Try another name.": "Aucun résultat. Essayez un autre nom.",
  "Couldn't read the clipboard. Paste straight into the field.": "Presse-papiers inaccessible. Collez directement dans le champ.", "Enter an amount within your available balance.": "Saisissez un montant dans la limite de votre solde disponible.",
  "Stay on Testnet": "Rester sur Testnet", "Transfer submitted": "Transfert envoyé", "Sending": "Envoi", "Signing on this device.": "Signature sur cet appareil.", "Transfer confirmed": "Transfert confirmé",
  "Transfer declined": "Transfert refusé", "Nothing was sent. Check the details before trying again.": "Rien n'a été envoyé. Vérifiez les détails avant de réessayer.", "Transfer failed": "Échec du transfert",
  "Checking status": "Vérification en cours", "This transfer may still go through. Don't send it again.": "Ce transfert peut encore aboutir. Ne l'envoyez pas une seconde fois.", "View receipt": "Voir le reçu",
  "Edit transfer": "Modifier le transfert", "Receipt": "Reçu", "Confirmed": "Confirmé", "View transaction": "Voir la transaction" });
FR_RE.unshift([/^Check the first and last characters of the (.+) address before sending\.(?: A name works too \(like (.+)\)\.)?$/, (_, n, ex) => `Vérifiez les premiers et les derniers caractères de l'adresse ${n} avant l'envoi.${ex ? ` Un nom fonctionne aussi (comme ${ex}).` : ""}`],
  [/^Waiting for confirmation on (.+)\.$/, "En attente de confirmation sur $1."]);
Object.assign(FR, { "The transaction failed on-chain.": "La transaction a échoué sur le réseau." });

// Activity and Search (Astra round 2).
Object.assign(FR, { "Pending requests": "Demandes en attente", "Shortcuts": "Raccourcis", "Withdrawal delay": "Délai de retrait", "Ready to release": "Prêt à libérer", "Ready to leave": "Prêt à partir", "Leaves": "Part", "Leaves in": "Part dans", "Ready to release in": "Prêt à libérer dans" });
FR_RE.unshift([/^Withdrawal · (.+)$/, "Retrait · $1"]);

// Settings, Wallet list, empty states (Astra round 2).
Object.assign(FR, { "Backup": "Sauvegarde", "Save my phrase": "Sauvegarder ma phrase", "Check your 12 words": "Vérifiez vos 12 mots", "Protected access": "Accès protégé",
  "Accounts": "Comptes", "Switch account": "Changer de compte", "Wallet security": "Sécurité du Wallet", "Your Wallet is empty": "Votre Wallet est vide", "Receive funds to get started.": "Recevez des fonds pour commencer.",
  "Get test coins": "Obtenir des jetons de test", "Everything is in your Safe": "Tout est dans votre Safe", "Request a withdrawal to move funds to your Wallet.": "Demandez un retrait pour transférer des fonds vers votre Wallet.",
  "No matches": "Aucun résultat", "Try another name or network.": "Essayez un autre nom ou réseau.", "Clear search": "Effacer la recherche", "Reading your balance…": "Lecture de votre solde…" });
// Send review: the new-address warning, and a total whose coin amount has a space ("6,1249 SOL + network fee").
Object.assign(FR, { "You've never sent to this address from Ecrin. Check the first and last characters against where you copied it.": "Vous n'avez jamais envoyé à cette adresse depuis Ecrin. Vérifiez les premiers et derniers caractères avec l'endroit où vous l'avez copiée." });
FR_RE.unshift([/^(.+) \+ network fee$/, "$1 + frais de réseau"]);
// Protecting a stablecoin: the issuer's freeze note.
FR_RE.unshift([/^(Circle|Tether) can freeze (USDC|USDT) at any address, your Safe included\.$/, "$1 peut geler des $2 à n'importe quelle adresse, votre Safe compris."]);
// Commitments (Safe v2): one-way switches.
Object.assign(FR, { "Commitments": "Engagements", "Trusted sends always wait": "Les envois de confiance attendent toujours",
  "Your trusted addresses lose their instant send for good. Everything leaving waits for your withdrawal delay.": "Vos adresses de confiance perdent leur envoi immédiat pour de bon. Tout ce qui sort attend votre délai de retrait.",
  "No shorter delays": "Jamais de délais plus courts", "Your withdrawal delay and rule delay can only go up.": "Votre délai de retrait et votre délai des règles ne peuvent qu'augmenter.",
  "No higher daily limits": "Jamais de limites quotidiennes plus hautes", "Your daily limits, for every coin, can only go down.": "Vos limites quotidiennes, pour chaque crypto, ne peuvent que baisser.",
  "My guardian approves any loosening": "Mon gardien approuve tout assouplissement",
  "Anything looser also needs your guardian's approval, on top of the wait. Your guardian can be replaced with their approval, never removed.": "Tout assouplissement demande aussi l'accord de votre gardien, en plus de l'attente. Votre gardien peut être remplacé avec son accord, jamais retiré.",
  "Betting-site warning, for good": "Alerte sites de paris, pour de bon", "Ecrin always warns you before a betting site connects. The warning can't be switched off.": "Ecrin vous avertit toujours avant qu'un site de paris se connecte. L'alerte ne peut pas être désactivée.",
  "Promises to yourself that can't be undone, for when you want protection from your own urges. Turning one on applies now. Nothing turns it off: not you, not Ecrin, not after any delay.": "Des promesses à vous-même qui ne peuvent pas être défaites, pour vous protéger de vos propres impulsions. En activer une s'applique tout de suite. Rien ne la désactive : ni vous, ni Ecrin, ni aucun délai.",
  "On for good": "Activé pour de bon", "Turn on for good": "Activer pour de bon", "Add a guardian first.": "Ajoutez d'abord un gardien.",
  "On for good: a commitment": "Activé pour de bon : un engagement", "On for good: a commitment on your Safe": "Activé pour de bon : un engagement sur votre Safe",
  "This can never be undone: not by you, not by Ecrin, not after any delay. It applies now, on every network where your Safe has commitments.": "Ceci ne peut jamais être défait : ni par vous, ni par Ecrin, ni après aucun délai. Ça s'applique tout de suite, sur chaque réseau où votre Safe a des engagements.",
  "A commitment on this Safe rules that out, for good.": "Un engagement sur ce Safe l'interdit, pour de bon.", "Your guardian must approve this change first.": "Votre gardien doit d'abord approuver ce changement." });
FR_RE.unshift([/^(\d+) on$/, "$1 activés"]);
FR_RE.unshift([/^On (.+)\. If your heir ever takes over your Safe, it starts without them\.$/, "Sur $1. Si votre héritier reprend un jour votre Safe, il repart sans eux."]);
// Rules > People and keys (Safe v2).
Object.assign(FR, { "People and keys": "Personnes et clés", "Watcher": "Veilleur", "Lost access protection": "Protection en cas de perte d'accès", "Quantum-ready": "Prêt pour le quantique", "Set up": "Configurer", "Add": "Ajouter" });
// Safe receipts (Astra's confirmation for withdraw and cancel).
Object.assign(FR, { "It stays in your Safe. To move it out again, a new withdrawal waits the full delay.": "Il reste dans votre Safe. Pour le sortir, un nouveau retrait attend tout le délai.",
  "Until you release it, it stays in your Safe. You can cancel it until then.": "Tant que vous ne l'avez pas libéré, il reste dans votre Safe. Vous pouvez l'annuler d'ici là." });
// Send confirmed (Astra's confirmation for Send).
Object.assign(FR, { "It's in the recipient's wallet now.": "C'est maintenant dans le portefeuille du destinataire." });
FR_RE.unshift([/^It's in (.+)'s wallet now\.$/, "C'est maintenant dans le portefeuille de $1."]);
// Swap that couldn't be prepared.
Object.assign(FR, { "Your approval went through, but the swap couldn't be prepared, so nothing was swapped. Try again: the approval is already done.": "Votre autorisation est passée, mais l'échange n'a pas pu être préparé : rien n'a été échangé. Réessayez : l'autorisation est déjà faite.",
  "The swap couldn't be prepared, so nothing was swapped. Get a new quote and try again.": "L'échange n'a pas pu être préparé : rien n'a été échangé. Obtenez un nouveau devis et réessayez." });

// ---- 0.30.166: visual review (a checkmark is a promise; one status per problem; real fees; local times)
Object.assign(FR, {
  "Still in your Safe · release or cancel": "Encore dans votre Safe · libérez ou annulez",
  "Safe balance unavailable": "Solde du Safe indisponible",
  "Ecrin couldn't reach the networks just now. Nothing in your Safe has changed.": "Ecrin n'a pas pu joindre les réseaux pour l'instant. Rien n'a changé dans votre Safe.",
  "Ecrin can't reach the networks right now. Your coins are safe where they are.": "Ecrin ne peut pas joindre les réseaux pour l'instant. Vos cryptos sont en sécurité là où elles sont.",
  "Fee estimate unavailable": "Estimation des frais indisponible",
  "Retry": "Réessayer",
});
Object.assign(FR, { "Device & backup": "Appareil et sauvegarde", "Safe rules": "Règles du Safe" });
Object.assign(FR, {
  "To this device": "Sur cet appareil",
  "Coins received by email": "Cryptos reçues, par courriel",
  "When money arrives in your Wallet": "Quand de l'argent arrive dans votre Wallet",
  "An email when coins, USDC or USDT arrive in this account, on Ethereum networks, Solana and Sui. Every email has a link to stop.": "Un courriel quand des cryptos, des USDC ou des USDT arrivent dans ce compte, sur les réseaux Ethereum, Solana et Sui. Chaque courriel a un lien pour arrêter.",
  "That address already follows too many wallets.": "Cette adresse suit déjà trop de portefeuilles.",
  "You have no coins to send yet. Use Receive to add some.": "Vous n'avez encore rien à envoyer. Utilisez Recevoir pour en ajouter.",
  "Send a test alert": "Envoyer une alerte de test",
  "Test alert sent. It should arrive in a few seconds.": "Alerte de test envoyée. Elle devrait arriver dans quelques secondes.",
  "One test every 30 seconds. Try again in a moment.": "Un test toutes les 30 secondes. Réessayez dans un instant.",
  "This phone isn't registered for alerts. Turn them off and on again.": "Ce téléphone n'est pas inscrit aux alertes. Désactivez-les puis réactivez-les.",
});
Object.assign(FR, { "Coins received, Safe alerts and price alerts reach you even when Ecrin is closed. Coins sent show while Ecrin is open.": "Les cryptos reçues, les alertes du Safe et de prix vous parviennent même quand Ecrin est fermé. Les cryptos envoyées s'affichent quand Ecrin est ouvert." });
// ---- 0.30.169: the Safe screen (Astra)
Object.assign(FR, {
  "Show balances": "Afficher les soldes", "Hide balances": "Masquer les soldes",
  "Every network frozen": "Tous les réseaux gelés", "Delays vary by network": "Délais selon le réseau", "Funds can't leave": "Fonds bloqués", "Check the freeze in Rules.": "Consultez le gel dans les règles.", "View rules": "Voir les règles", "Frozen until": "Gelé jusqu'au",
  "Withdraw": "Retirer", "Ready in": "Prêt dans", "Leaves in": "Part dans", "Requested": "Demandé", "Eligible for release": "Libération possible", "Original ready time": "Date initiale",
  "Cancelled": "Annulé", "Released": "Libéré", "Funds stay in your Safe until you release them.": "Les fonds restent dans votre Safe jusqu'à leur libération.", "Funds protected": "Fonds protégés",
  "Assets": "Actifs", "All networks": "Tous les réseaux", "Protection": "Protection", "Rules": "Règles", "Varies": "Variable", "On": "Activé", "Not set": "Non configuré", "Change in Rules": "Modifier dans les règles",
  "Every withdrawal waits this long before you can release it. You can cancel until then.": "Chaque retrait attend ce délai avant de pouvoir être libéré. Vous pouvez l'annuler d'ici là.",
  "The most that can leave your Safe in one day.": "Le maximum qui peut quitter votre Safe en une journée.", "Addresses you approved in your Safe rules.": "Les adresses que vous avez approuvées dans les règles du Safe.",
  "12 words on paper that can move your Safe to a new wallet. Never share them.": "12 mots sur papier qui peuvent déplacer votre Safe vers un nouveau portefeuille. Ne les partagez jamais.",
  "Your watcher can stop withdrawals. They can never move your funds.": "Votre veilleur peut arrêter des retraits. Il ne peut jamais déplacer vos fonds.",
  "Trusted addresses": "Adresses de confiance", "Rescue key": "Clé de secours", "Released to Wallet": "Libéré vers le Wallet", "Kept after cancellations": "Conservé après annulation", "1 withdrawal": "1 retrait", "View all": "Tout voir",
  "Give yourself time to reconsider.": "Prenez le temps de réfléchir.", "Choose a withdrawal delay. Cancel any time before release.": "Choisissez un délai de retrait. Annulez à tout moment avant la libération.",
  "Your Safe is open. Move funds here to protect them.": "Votre Safe est ouvert. Déplacez-y des fonds pour les protéger.", "Protect funds": "Protéger des fonds", "On-chain · Code not audited": "On-chain · Code non audité",
});
FR_RE.unshift([/^(.+) withdrawal delay$/, (_, d) => `Délai de retrait de ${trText(d, "fr")}`], [/^(.+) frozen$/, "Gelé : $1"], [/^(\d+) days?$/, (_, n) => `${n} jour${n > 1 ? "s" : ""}`], [/^(\d+) networks$/, "$1 réseaux"], [/^(\d+) withdrawals$/, "$1 retraits"],
  [/^added to your Safe on (.+)\.$/, "ajoutés à votre Safe sur $1."], [/^Your Safe is open\. Move funds here to protect them with a (.+) delay\.$/, (_, d) => `Votre Safe est ouvert. Protégez vos fonds avec un délai de ${trText(d, "fr")}.`]);
Object.assign(FR, {
  "Rescue a Safe": "Récupérer un Safe", "Safes you look after": "Safes sous votre garde", "You're their watcher": "Vous êtes son veilleur", "You'd inherit it": "Vous en hériteriez",
  "Your Safe is being moved": "Votre Safe est en cours de transfert", "Stop it with my rescue key": "Arrêter avec ma clé de secours", "Your heir started a claim": "Votre héritier a fait une demande", "If you're here, one tap stops it.": "Si vous êtes là, une touche suffit à l'arrêter.",
  "I'm still here": "Je suis toujours là", "Still here?": "Toujours là ?", "Your Safe is on its way": "Votre Safe est en route", "The wait is over. Finish the move to bring it into this wallet.": "L'attente est terminée. Terminez le transfert pour l'amener dans ce portefeuille.", "Finish the move": "Terminer le transfert",
  "Upgrading your Safe": "Mise à niveau en cours", "The wait is over. Finish to move everything into your new Safe, with your rules.": "L'attente est terminée. Terminez pour tout déplacer dans votre nouveau Safe, avec vos règles.", "Finish the upgrade": "Terminer la mise à niveau", "Cancel the upgrade": "Annuler la mise à niveau",
  "Upgrade your Safe": "Mettre votre Safe à niveau", "Upgrade": "Mettre à niveau",
  "Get a quantum-ready rescue key, a watcher and lost access protection. Your coins move to the new Safe after your usual delay, and you can cancel until then.": "Obtenez une clé de secours prête pour le quantique, un veilleur et une protection en cas de perte d'accès. Vos cryptos passent dans le nouveau Safe après votre délai habituel, et vous pouvez annuler d'ici là.",
});
FR_RE.unshift(
  [/^To (.+), with your rescue key\. Your wallet can't start withdrawals or loosen rules meanwhile\. Didn't ask for this\? Your watcher can stop it, or stop it yourself with your rescue key\.$/, "Vers $1, avec votre clé de secours. D'ici là, votre portefeuille ne peut ni lancer de retraits ni assouplir les règles. Ce n'est pas vous ? Votre veilleur peut l'arrêter, ou arrêtez-le vous-même avec votre clé de secours."],
  [/^From (.+) on (.+)\. The old wallet is frozen meanwhile\.$/, "Depuis $1 sur $2. L'ancien portefeuille est gelé d'ici là."],
  [/^Your lost access protection starts now\. Tap so your heir can't claim your Safe yet\.$/, "Votre protection en cas de perte d'accès commence maintenant. Touchez pour que votre héritier ne puisse pas encore demander votre Safe."],
  [/^Your lost access protection starts in (\d+) days\. Tap so your heir can't claim your Safe yet\.$/, (_, n) => `Votre protection en cas de perte d'accès commence dans ${n} jour${n > 1 ? "s" : ""}. Touchez pour que votre héritier ne puisse pas encore demander votre Safe.`],
  [/^Everything is on its way to your Wallet \((.+)\), waiting your usual delay\. You can cancel the whole time\.$/, "Tout est en route vers votre Wallet ($1) et attend votre délai habituel. Vous pouvez annuler à tout moment d'ici là."]);
Object.assign(FR, { "Your phrase & keys": "Votre phrase et vos clés", "This device": "Cet appareil", "Check my paper copy": "Vérifier ma copie papier", "Show my 12 words": "Afficher mes 12 mots",
  "Your paper copy is checked. You can see your 12 words again or check the copy any time.": "Votre copie papier est vérifiée. Vous pouvez revoir vos 12 mots ou revérifier la copie à tout moment.",
  "These 12 words are the only way back to your Wallet if you lose this device. Check that your paper copy is right.": "Ces 12 mots sont le seul moyen de retrouver votre Wallet si vous perdez cet appareil. Vérifiez que votre copie papier est exacte." });
// Swap: the same status screens as Send, and the one-line fee shortfall.
Object.assign(FR, { "Swap submitted": "Échange envoyé", "Swap confirmed": "Échange confirmé", "Swap declined": "Échange refusé", "Swap failed": "Échec de l'échange", "Swap refunded": "Échange remboursé", "Edit swap": "Modifier l'échange",
  "Nothing was swapped. Check the details before trying again.": "Rien n'a été échangé. Vérifiez les détails avant de réessayer.",
  "This swap may still go through. Don't make it again.": "Cet échange peut encore aboutir. Ne le refaites pas.",
  "Checking status: this swap may still go through. Don't make it again.": "Vérification en cours : cet échange peut encore aboutir. Ne le refaites pas.",
  "This is taking longer than usual. You can close this: Activity keeps it.": "C'est plus long que d'habitude. Vous pouvez fermer : l'échange reste dans Activité.",
  "Your coins are moving between networks. You can close this and keep using Ecrin.": "Vos cryptos passent d'un réseau à l'autre. Vous pouvez fermer et continuer à utiliser Ecrin.",
  "It ended with a different coin than you chose. See the details on LI.FI's page.": "Vous avez reçu une autre crypto que celle choisie. Voyez les détails sur la page de LI.FI.",
  "Follow on LI.FI": "Voir sur LI.FI", "View transaction": "Voir la transaction", "Still waiting for confirmation": "Toujours en attente de confirmation",
  "Lower the amount or tap Max, which keeps the fee aside.": "Baissez le montant ou touchez Max, qui garde les frais de côté.", "Use Max": "Utiliser Max", "Use Jupiter instead": "Passer par Jupiter" });
FR_RE.unshift([/^On its way to (.+)$/, "En route vers $1"], [/^Arrived on (.+)$/, "Arrivé sur $1"], [/^Not enough (\S+) on (.+) for the fee$/, "Pas assez de $1 sur $2 pour les frais"], [/^Not enough (\S+) for the fee$/, "Pas assez de $1 pour les frais"],
  [/^Your (.+) is in your Wallet now\.$/, "Vos $1 sont maintenant dans votre Wallet."],
  [/^LI\.FI couldn't complete it\. It refunds your (.+), usually on (.+)\.$/, "LI.FI n'a pas pu terminer. Vos $1 vous sont remboursés, en général sur $2."], [/^LI\.FI couldn't complete it and sent your (.+) back\.$/, "LI.FI n'a pas pu terminer et vous a rendu vos $1."],
  [/^Your (.+) stayed in your Wallet\. Only the network fee was spent\.$/, "Vos $1 sont restés dans votre Wallet. Seuls les frais de réseau ont été payés."],
  [/^The network fee is about (.+), on top of what you swap\.$/, "Les frais de réseau sont d'environ $1, en plus de ce que vous échangez."],
  [/^Swapping (.+) on (.+) costs a small fee paid in (\S+): about (.+)\.$/, "Échanger des $1 sur $2 coûte de petits frais payés en $3 : environ $4."],
  [/^You have (.+)\. Add a little (\S+) on (.+) to this Wallet first\.$/, "Vous avez $1. Ajoutez d'abord un peu de $2 sur $3 dans ce Wallet."], [/^Receive ([A-Z]{2,6})$/, "Recevoir des $1"]);
Object.assign(FR, { "Rate": "Taux", "At least": "Au moins", "Network fees": "Frais de réseau", "included": "inclus", "a few minutes": "quelques minutes", "Bridge fee": "Frais de passage", "Route fee": "Frais de route",
  "The price moved more than 3% since your review. Check the new price and try again.": "Le prix a bougé de plus de 3 % depuis votre vérification. Regardez le nouveau prix et réessayez." });
FR_RE.unshift([/^Swapped and moved to (.+) in one step$/, "Échangé et envoyé sur $1 en une étape"], [/^about (\d+) seconds$/, "environ $1 secondes"], [/^about (\d+) min(?:utes?)?$/, "environ $1 min"], [/^([\d.,]+\s?%) \(included\)$/, "$1 (inclus)"],
  [/^(1 .+ ≈ .+) · about (\d+) seconds$/, "$1 · environ $2 s"], [/^(1 .+ ≈ .+) · about (\d+) min(?:utes?)?$/, "$1 · environ $2 min"],
  [/^It arrives at your own address on (.+)\. Ecrin checks the transaction before you sign: only the (.+) you chose can leave\.$/, "Ça arrive à votre propre adresse sur $1. Ecrin vérifie la transaction avant que vous signiez : seuls les $2 choisis peuvent partir."],
  [/^Ecrin checks the transaction before you sign: only the (.+) you chose can leave\.$/, "Ecrin vérifie la transaction avant que vous signiez : seuls les $1 choisis peuvent partir."]);
Object.assign(FR, { "The network fee went up, so nothing was swapped.": "Les frais de réseau ont augmenté : rien n'a été échangé." });
// The Safe card (0.30.182): what the card says, and the page where you choose it.
Object.assign(FR, { "Your card": "Votre carte", "Safe card": "Carte du Safe", "Your Safe": "Votre Safe", "Not open yet": "À ouvrir", "It takes a minute": "Cela prend une minute", "Ready": "Prêt", "Nothing protected yet": "Rien de protégé pour l'instant",
  "Protected": "Protégé", "ready to release": "à libérer", "ready in": "à libérer dans", "leaves in": "part dans", "Leaves in": "Part dans", "Ready in": "À libérer dans", "delays vary by network": "délais selon le réseau",
  "to your Wallet": "vers votre Wallet", "Still in your Safe until you release it": "Reste dans votre Safe jusqu'à ce que vous le libériez", "Withdrawal waiting": "Retrait en attente", "Now in your Wallet": "Maintenant dans votre Wallet",
  "kept in your Safe": "gardé dans votre Safe", "released": "libéré", "Your card, saved on this device": "Votre carte, enregistrée sur cet appareil",
  "Colours": "Couleurs", "Designs": "Motifs", "Art": "Art", "Ecrin engraving": "Gravure Ecrin", "Navy": "Marine", "Black": "Noir", "Silver": "Argent", "Champagne": "Champagne", "Emerald": "Émeraude", "Burgundy": "Bordeaux",
  "Explore": "Explorer", "to change your mind": "pour changer d'avis", "Delay": "Délai", "Frozen": "Gelé", "Frozen until": "Gelé jusqu'au", "Waiting": "En attente", "Change the design": "Changer le style", "Originals": "Originales", "Astronaut": "Astronaute", "Your diamond in the visor": "Votre diamant dans la visière", "Hourglass": "Sablier", "Time on your side": "Le temps de votre côté", "Vault door": "Porte de coffre", "The Safe itself": "Le Safe lui-même",
  "King": "Roi", "The piece you never lose": "La pièce qu'on ne perd jamais", "Jellyfish": "Méduse", "Adrift, unhurried": "À la dérive, sans hâte", "Moon": "Lune", "Always the same side": "Toujours la même face",
  "Summit": "Sommet", "Silk": "Soie", "Mountain map lines": "Lignes de carte de montagne", "Flowing thread": "Fil en mouvement", "Stars over one long night": "Les étoiles au fil d'une longue nuit",
  "Mona Lisa": "La Joconde", "The Pearl Earring": "La Perle", "The Great Wave": "La Grande Vague", "The Rhinoceros": "Le Rhinocéros", "Self-portrait, 1887": "Autoportrait, 1887",
  "Leonardo da Vinci, about 1503": "Léonard de Vinci, vers 1503", "Johannes Vermeer, about 1665": "Johannes Vermeer, vers 1665", "Katsushika Hokusai, about 1831": "Katsushika Hokusai, vers 1831" });
FR_RE.unshift([/^(\d+) withdrawals ready$/, "$1 retraits à libérer"], [/^(\d+) withdrawals waiting$/, "$1 retraits en attente"], [/^(\d+) (h|days?) delay$/, (_, n, u) => `délai de ${n} ${u === "h" ? "h" : n > 1 ? "jours" : "jour"}`]);
Object.assign(FR, { "Withdrawals wait": "Retrait après", "Cancel any time before release": "Annulable avant la libération", "Opening your Safe": "Ouverture de votre Safe", "72 hours": "72 heures", "24 hours": "24 heures", "See all": "Tout voir",
  "Making the wait longer later applies at once; making it shorter waits a week.": "Allonger le délai plus tard s'applique tout de suite ; le raccourcir attend une semaine." });
