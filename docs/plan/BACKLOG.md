# Ecrin backlog

The single list the daily plan is built from. Each morning: pick only what is actionable today and
place it at the time it's relevant: dated checks on their date, work that waits on someone (Apple,
Google, Astra, a build) right after it unblocks, owner tasks inside the owner's hours. Split into
Claude and You, and move nothing down without a reason. Mark items done here as they ship.

## Priority (decides the order every day)
- **P0, safety:** anything that could lose or lock someone's money, a security issue, or a bug in a shipped build that misleads people about their funds. Drops everything else.
- **P1, launch blockers:** what stands between Ecrin and real users: store approvals (Apple, Google, Chrome), mainnet readiness (roles, multisig), true claims on the site and in the Terms.
- **P2, growth:** the website redesign, onboarding, MoonPay.
- **P3, polish and later:** animations, extra networks, Safe v2 phases 4/5, Solana Safe v2.
Inside a level, first what unblocks others (a store review, an Astra hand-off), then the quickest wins.

## Timing facts
- Owner's time zone: Eastern (Quebec). Plan arrives at 8 AM.
- Owner's hours: 8–9 AM for setup and decisions; through the day only small tasks (a quick test on the phone, a yes/no, a screenshot); 5–10 PM for heavier work (long tests, store forms, reviews, Astra hand-offs).
- Claude works whenever it's unblocked: anything needing the owner's go gets asked in the 8–9 AM block, so the day isn't lost waiting.
- Astra's usage resets around 10 PM Eastern; anything for Astra goes into the evening block.
- iOS build about 40 min, Android about 20 min after a push: ship in the morning so the owner tests at midday.
- Apple review: check every morning; answer the same day.

## Dated
- **Thu Dec 31, checked 12:50 UTC:** Google Play public is 0.30.225, Chrome Web Store public is 0.30.223. App Store: 0.30.110 still rejected, nothing sent since; its texts are corrected. 0.30.234 is on the web, TestFlight and Google Play internal testing. Alerts: every main network up to date. No new pull request, nothing new on Astra's fork. New Safe deposits are paused on every main network.
  Why the deposits lead: the App Store version waits for a Safe that accepts deposits, so the reviewer can use it.
  1. **[P1] 0.30.235:** more room in the withdrawals and history rows of the Safe page. Built and tested, waits for the owner's yes; then the App Store version is built from it.
  2. **[P1] Afternoon, with the owner:** the Sui and Arbitrum steps, then which networks reopen deposits (owner decides, network by network).
  3. **[P1] Website:** take "paused" off in both languages for the networks that reopened, right after.
  4. **[P1] App Store:** screen recording of the Safe (owner), then submit 0.30.235 with the owner's yes. Manual release.
  5. **[P1] Google Play and Chrome:** 0.30.235, after the owner's phone check and yes.
  6. **[P1] Avalanche and Ethereum contracts:** approved, wait for the network fees. No date.
  7. **Moves to Fri Jan 1 or later:** Astra's second look (Chrome extension and full screen), watcher invite test, then the guardian test.
- **Wed Dec 30, checked 12:55 UTC. The owner starts at noon today:** Google Play public is now 0.30.225 and Chrome Web Store public is now 0.30.223: both reviews are over. App Store: 0.30.110 still rejected; the newest version goes in on Thursday. 0.30.226 is on TestFlight and Google Play internal testing. Alerts: every main network up to date; only Polygon Amoy (test) lags a little. No new pull request, nothing new on Astra's fork. The daily Safe v2 test run still fails on Hoodi and Base Sepolia (no test coins there).
  Why the contracts lead: new Safe deposits stay paused until the updated contracts are on every main network and checked.
  1. **[P1] Avalanche and Ethereum contracts: the owner said yes (Dec 30, 1 PM).** The network fees arrive around 6 PM; then Claude deploys, checks the code on the network, and pauses new deposits. The app version after 0.30.227 gets the two addresses.
  2. **[P1] Phone test of 0.30.226 (owner):** one small swap and one small send, back between pages, Lock Screen countdown, scam check, reminders. Then Google Play and Chrome get it, with the owner's yes.
  3. **[P2] Safe v2 phase 5: the owner said yes (Dec 30, 1 PM).** The $500 is a suggestion in the app, not a limit in the contract. App part in 0.30.227; the contract goes to the test networks the same day.
  4. **Astra's visual review: received Dec 30** (174 remarks). Part 1, 34 must-fixes: 0.30.228. Part 2: the phone's should-fixes, with a switch to hide amounts in phone alerts. Part 3: Chrome extension, website, emails, then the polish remarks. After that, a second look by Astra at the Chrome extension and full screen.
  **Thu Dec 31:** Sui and Arbitrum steps with the owner, which networks reopen deposits, "paused" off the website in both languages, then the App Store.
- **Tue Dec 29, checked 12:55 UTC:** Google Play public is now 0.30.222. Chrome Web Store public is now 0.30.210, so its review is over. **App Store: 0.30.110 was rejected this morning** (guideline 2.2, "beta" wording in our description; 2.3, the description mentions swap and card purchase, which the App Store version doesn't have). Alerts: every main network up to date. No new pull request, nothing new on Astra's fork.
  1. **[P0] 0.30.223, owner's yes, publishing:** Swap shows the right balance for a coin you don't hold on that network; pages no longer redraw when you come back; faster page opening. Then web, phone test tracks and Chrome.
  2. **[P1] App Store:** correct the description, keywords and review notes; take every mention of swap, card purchase, beta and test coins out of the App Store version (its What's new and help pages too); show which networks accept new Safe deposits; set the release to manual; keep "not audited". Send the current version, not 0.30.110. Best sent once Safe deposits are open again (Thu Dec 31), so the reviewer finds a Safe that works.
  3. **[P2] Extension, full screen:** plan, then polish.
  4. **Safe v2:** plan for phase 4 (reminders, scam check), then the list of what phase 5 needs.
  5. **[P2] Evening:** Astra's full visual review.
- **Still to do, checked Dec 28 at night (each has its details further down):**
  1. **[P0] Google Play: the owner said yes (Dec 28, night)** to replacing 0.30.206 with 0.30.222; Claude sends it once the build is ready. **App Store: the owner keeps 0.30.110 waiting** (owner's call, Dec 28, night): don't withdraw it. Decide first thing Dec 29: it is set to go public by itself on approval; ask the owner whether to switch it to a manual release, which should keep its place in line (check that Apple allows the change while it waits), then ship the current version as its first update. Chrome: upload 0.30.222 once the review of 0.30.210 is over.
  2. **[P0] Claude:** the rest of the security notes received Dec 28, one by one, then an answer to each person. Details stay out of this file until every store has the fixed version.
  3. **Sending from @ecrinprotocol.app addresses: DONE** (Dec 28, the owner's tests passed).
  4. **Tue Dec 29:** full-screen polish of the extension (plan first), then Safe v2: plan for phase 4, then what phase 5 needs (deposit cap and a few contract changes, before any main network). Evening: Astra's full visual review (item 9).
  5. **Wed Dec 30:** Ethereum and Avalanche contracts, once the owner has sent the network fees; then an app version that knows them.
  6. **Thu Dec 31:** Sui and Arbitrum steps with the owner, then decide which networks reopen deposits, and undo "paused" on the website in both languages.
  7. **Owner, when there's time:** phone test of the watcher invite (Testnet mode), one small swap and one small send; the guardian test on Sepolia comes last.
  8. **Waiting on others:** Banxa's answer (Transak asks for a deposit even for its standard widget, so no for now, Dec 30), App Store review, Chrome review.
  9. **[P2] Tue Dec 29, evening: ask Astra for a full visual review of all of Ecrin (owner's ask).** Absolutely everything you can see: every screen, box, text, icon, colour, spacing and animation.
     Wallet on iPhone, Android, the Chrome extension (side panel and full screen), the website (phone and computer), emails, notifications and store pages; every theme; English and French; small and large screens; empty, loading and error states.
     Claude prepares the pack (pictures of every screen in every state, plus the list) and the message; the owner sends it to Astra in the evening block. Best after the full-screen polish, so the review covers the final screens.
  10. **Later:** Tron Safe on mainnet after Sui, Polygon Amoy publish, audit quotes after Safe v2, French Privacy and Terms, alerts for more received coins, guardian screen in the app, test coins for Hoodi and Base Sepolia.
- **Mon Dec 28: a full afternoon, from 12 PM Eastern (owner's ask, Dec 27, late). Nothing for the owner before noon. The morning plan starts from this list.**
  **Checked 12:55 UTC:** Google Play public is 0.30.206. App Store 0.30.110 still waiting for review (day 14). Chrome's review of 0.30.205 can't be read
  from here (owner checks the dashboard). Alerts: every main network up to date; only Polygon Amoy (test) lags, its free servers refuse. Phone builds of
  0.30.206 passed; only its iOS simulator check was cancelled. No new pull request, nothing new on Astra's fork.
  Done before noon: plan for the main network contracts written and approved, every test and the full rehearsal passed; `docs/security/admin-keys.md` is up to date.
  Polygon Amoy: publish once, with the updated contract code, rather than twice. The daily v2 test run works on 3 networks; Hoodi and Base Sepolia need free test coins.
  Why the contracts lead: new Safe deposits stay paused on every main network until they are replaced.
  Claude, before noon: write the plan for the updated main network contracts (what each network holds, the app reading older contracts, a deploy script that refuses to replace a contract in use, exact cost); refresh `docs/security/admin-keys.md`; try the Polygon Amoy publish again.
  **Buying:** Our reply to Transak (standard widget, no deposit) and Banxa's partner form both went out Dec 28; waiting for their answers. Nothing gets built before the terms fit.
  **Main network contracts (Dec 28, owner's go): DONE on six.** Optimism, HyperEVM, Base, BNB Chain, Polygon and Arbitrum have the updated version, each checked on the network itself against the reviewed code; new deposits are paused on all of them until the owner says so. Older contracts stay reachable in Ecrin. **Avalanche and Ethereum: Wednesday Dec 30.** Phone test of 0.30.210 passed (Dec 28). Next, Thursday Dec 31: the first move to an updated contract, with the owner; then the owner decides when deposits open, network by network. In the app, opening a Safe needs deposits open first.
  **Safe v2 phase 3 (owner's go, Dec 28): building**, Testnet mode: 1) the watcher sees and can stop every coin, plain rule names, alerts that open the right page; 2) invite link; 3) alert amount chosen by the watcher; 4) the demo wallet; 5) all checks, then the owner's phone test. After part 1: a polish of Swap and Send (owner, Dec 28), plan first.
  **Tomorrow, Tue Dec 29 (owner):** 1) polish the full-screen version of the Chrome extension, plan first. 2) Then Safe v2 is the main work of the day: start with a plan for phase 4 (reminders by push and email, "Still here?", a claim reminder every 7 days, the heads-up line, the scam check), then what phase 5 needs (a deposit cap in the contract). Status in docs/plan/safe-v2.md. Guardian test on Sepolia goes last.
  **After Ethereum and Avalanche, in this order (owner, Dec 28):** 1) Sui's updated contract; 2) **[P2] Tron Safe on mainnet** (TRX and USDT). Today it runs on Tron's test network only.
  Tron steps: bring `EcrinVaultTron.sol` to the current contract version and publish it on Nile; rerun the Tron tests and `smoke-nile`; measure the real cost there (estimate: 500 to 600 TRX, about $150 to $170 on Dec 28; the script stops at 1000 TRX); then mainnet, only with the owner's explicit go. The wallet already sends and receives TRX and USDT.
  Owner, from noon, in order: 1) read that plan and decide; 2) phone test of 0.30.206 (search); 3) store reviews: App Store, Google Play 0.30.206, Chrome 0.30.205; 4) guardian test on Sepolia; 5) say whether Safe v2 starts, and with which phase.
  If time is left: French Privacy and Terms, then received alerts for more coins.
- **Sun Dec 27: the owner's day, about 3 h (owner's ask, Dec 26, late: a full day, no stalling). The morning plan starts from this list.**
  **Checked 12:50 UTC:** Google Play public is now 0.30.196 (updated Dec 26). App Store 0.30.110 still waiting for review (day 13). Chrome's review of 0.30.172
  can't be read from here (owner checks the dashboard). Alerts: every main network up to date. 0.30.201 on TestFlight and Google Play internal testing. No new
  pull request, nothing new on Astra's fork. The Polygon Amoy publish (test network) was cancelled by its time limit: try again when its network answers.
  Google Play next: 0.30.201 takes the place of 0.30.198, after the phone test and the owner's go.
  Why the first item leads: new Safe deposits stay paused on every main network until the updated contracts replace the old ones.
  **From 9:30 to 17:00 the owner has a phone only, no computer.** On the phone, in order: phone test of 0.30.201; the 6 security replies (texts sent in chat Dec 27); example
  pictures for the cards; card approvals; new connect screens (pictures sent). Computer work stays for the evening: contracts, multisig, Chrome.
  Guardian test moved to the computer: a guardian can only act on the website today, with a second wallet.
  Done this morning: Apple message sent again; "How it works" says who releases a withdrawal (EN/FR, live); Chrome tonight goes out with a current card if the new ones aren't built.
  Contracts for tonight: finished, every Ethereum-style test suite passes, and the whole replacement was rehearsed on a private copy.
  Morning, from 8:00 (about 1 h 05)
  1. **[P0] Today's yes or no answers, 10 min.** Everything Claude needs approved, asked in one message.
  - **0.30.205 (Dec 27, owner's phone notes): SHIPPED to the web and the phone test tracks.** New Explore search (best answer as a card with price and day line, live prices on every result, exact symbol first, recent coins kept on the device, field under the clock fixed); the earlier bottom bar is back (Wallet, Safe, Explore, round Swap), Activity behind the clock on Home; coins held in a Safe get their day line; a finger that scrolls lights nothing; more room and a shorter fade at the end of pages. Phone test passed (owner, Dec 27); submitted to the Chrome Web Store.
  - **0.30.214 (Dec 28): on the web, phone builds started.** The last row of Home scrolls clear of the bottom bar in the real wallet too (a line added by the web and phone build undid the 0.30.205 fix; a test now checks every built version), and the bar is solid, so labels no longer show through it. Alerts name every coin: known coins need no reading, a second server is asked, a failed read is never remembered, and an unknown token shows no made-up amount; Safe v2 alerts now name tokens too.
  - **0.30.215 (Dec 28): on the web, TestFlight and Android testing.** New Receive: the coin list opens first, with one tap to copy the right address for each network, then an address page in the coin's colour with the QR code, Copy, Share and Request an amount. "Buy with a card" is no longer on this page (it stays in Shortcuts). The QR eases in with the colour, and your own address shows as "your Wallet" on Sui, Tron, Bitcoin and XRP too. A new test checks each network's address against that network's own code (28 networks)
  - **0.30.216 (Dec 28): on the web, TestFlight and Android testing.** The Safe screen is shorter. One list, "In your Safe", shows every coin with its amount and value, and each withdrawal sits right under its coin with its time left, Cancel or Release (a permanent test checks that nothing can go missing from it). The rules are small tiles, tap one for its explanation. History, the move to the new Safe and past details stay folded. A withdrawal to an address that isn't yours says so first. Checked on the real contracts on a private chain: deposit, two withdrawals, cancel, release.
  - **Website (Dec 28): updated.** Homepage phones show the current app in English and French. Support, Security and Roadmap say new Safe deposits are paused on every main network (undo this, in both languages, when deposits reopen). Roadmap lists 13 networks, the rescue key, watcher and Tron Safe in testing. Official places to get Ecrin now include Google Play and TestFlight. Questions open smoothly, pages fade into each other (off with reduced motion), lighter shadows on phones. Next wallet polish: the double outline around a waiting request in Activity, and the early access page, which still says the Safe works on networks where deposits are paused.
- **0.30.235 (Dec 31, owner's yes):** the Safe page's withdrawals and history rows keep room above and below when their text takes more lines, and the line about the next withdrawal is shorter.
- **0.30.234 (Dec 30, owner's yes): phone test fixes.** The green check in a notice is drawn with a small animation; Protect, Withdraw and Stake fit above the keypad on every phone size and the page no longer slides; the first-deposit note is one line shorter; staking is called Stake and is on coin pages and the Safe page too (Testnet only until the audit); the Scam check's text no longer runs under its buttons; new store pictures in the repo. Balances and prices refresh faster: Home shows each network as it answers instead of waiting for the slowest, token prices update every 30 seconds and at once when you come back to the app, and the server keeps them 45 seconds instead of 2 minutes.
- **0.30.233 (Dec 30)**: the last small items of Astra's review. Net worth explains Protect and opens it; a coin's page shows the lowest and highest price of the range, and says "No change" when it didn't move; the build number moved from Help & about to What's new; the hint on Home's Safe card no longer runs under the Protect button in French; "today", "this month" and "this year" in French. Website: phone pictures retaken from the current app (EN/FR). Left from the review: the store pictures.
- **0.30.232 (Dec 30)**: Astra's review, part 3. Chrome full screen: windows of one width that open at the same height, with an X; Send names the account; Request has the code beside the amount; Swap opens its costs under both amounts and its lists over their own side; the network list of a coin never covers its price; Cancel withdrawal always in view in Activity; rule names before their values; one place for Appearance. Website, both languages: urgent help first in Support, a status panel on the Roadmap, quick links and full addresses with Copy on Security (the paused label there is `PAUSED` in `app/addresses.js`: undo it with the others when deposits reopen, and the Roadmap panel), clearer examples on the home page. Emails: one title, one icon, one row per fact, masked addresses. Polish: the demo opens first, a tick on the chosen look, shorter price flashes, a neutral French tone. Left from the review: its remarks on the store pictures.
- **0.30.231 (Dec 30)**: Astra's review, part 2B. Notifications in three groups with a new **Show amounts** switch (off: Lock Screen alerts never say how much, which coin or to whom), price alerts one coin at a time, clearer first steps (password rules ticked as you type, Show, words left when restoring, a warning never to share the words), contacts that read the network from the address, addresses (one for Ethereum and its networks), report a problem with a warning first, monthly report without a score, test coins by group, Buy on Testnet. Withdrawal alerts start with the time left. French.
- **0.30.230 (Dec 30): the visual review's phone items, first half.** Home: the network sits under the account's name, coins fade out before the bar. Safe: with several withdrawals, the one that needs you first has its own card with Cancel, the rest unfold in time order. Withdraw review: the slide is at the bottom. Sent: amount, time, and a row to save the recipient. Safety: setup progress and one next step instead of a score, Freeze on its own row. Scam check: what to do, in order. Swap: "Use available amount". Coin page: Withdraw from Safe. Pages open and close faster. Next, second half: settings and first steps.
- **0.30.229 (Dec 30, owner's yes): new Protect, Withdraw and staking.** Protect shows where the money comes from and your own Safe card with its new total; Withdraw is the same page in reverse. Staking has one colored card per coin with the rate and a yearly estimate on what you hold, stakes on every test network in one place, a page that says what happens before you unstake, and receipts that match Protect's. The Sui minimum (1 SUI) is said before you confirm. On Mainnet the same cards say "After the audit". Code not audited.
- **0.30.228 (Dec 30, owner's yes): Astra's review, part 1, the 34 must-fixes.** Send shows the full recipient and network on one card, and a look-alike address is shown next to the one used before with the differences marked; fee and total are separate; Receive names the account and the networks; Swap shows what's available on the chosen network, every fee and the minimum received; withdrawals say "requested" and "ready to release", the destination is a clear choice repeated on the review with the full network name and date; the rescue key has 12 numbered boxes and says it is not the recovery phrase; the scam check leads with what to do; on a computer a request has its own row at the top of the Safe. Alerts and emails give a fixed date, network and request number. The website and store texts say what waits (Safe withdrawals) and what doesn't (Wallet sends). New store pictures.
- **0.30.227 (Dec 30, owner's yes): Safe v2 phase 5, app part.** A friendly suggestion of up to $500 in the Safe until the code is audited: one line when a Safe opens, and again when a deposit would take the whole Safe past it (converted to the chosen currency). Nothing is blocked. On Explore, coin cards grow with the coin's name; the slide button is no longer cut on small phones; "more than you have" is easier to read in light mode. New Safe v2 contract on the test networks: test Safes opened on the earlier test contract no longer show in Testnet mode.
- **0.30.226: Safe v2 phase 4.** Reminders (server, test networks: "Still here?" 30, 7 and 1 days before an heir could start a claim; during a claim the owner and watcher every 7 days and on the last day; the heir once it is ready). One heads-up sentence on every waiting withdrawal, in the app and in its alerts. Scam check (Settings, Help, Search): paste a message, link or address; everything runs on the device, recovery words are cleared at once. The scam lists now work on phones and the website version too: a small file made daily by `scam-list.yml` and served at `/api/scamlist` (run that workflow once after publishing).
- **0.30.225 (Dec 29, owner's yes): on the web, phone builds started, Google Play after the Android build.** The full-screen wallet, tidied up: the coin page and Activity in two columns, one box style, windows that fit their content, Settings with its menu always beside it. Settings now fit every form of the Chrome extension (popup, narrow or wide side panel, full screen). Also fixed: a field you are typing in keeps its cursor when a price arrives; Safety and Settings now agree on whether the paper copy was checked; switches that are on look on in the light theme; help texts name today's Settings pages. Chrome Web Store: waits for the owner's word. The website's Privacy page and the app's WalletConnect hint name today's Settings pages too (Dec 29, owner's yes; the Support pages were already right).
- **0.30.224 (Dec 29, owner's yes): on the web, phone builds started.** Where a network's new deposits are paused, Home and the Safe say so right away (read from the network's contract, checked again by itself, back to normal when deposits reopen; no answer never shows "paused"). Withdrawals, cancels and rules are unaffected. The App Store version no longer mentions what it doesn't have. New store texts are set (App Store: manual release, nothing submitted; Google Play: live with its next review). The Security page's first line is up to date.
- **0.30.223 (Dec 29, owner's yes): on the web, phone builds started, sent to Chrome's review.** Swap shows the right balance for a coin you don't hold on that network. Nothing redraws when you come back to a page: Home updates quietly behind the open page, the glow, shadow and bottom bar stay in place. Pages change with far less work, so taps answer sooner. A new test checks the balance rule.
- **0.30.222 (Dec 28):** new Activity: one plain list, withdrawals under "Leaving your Safe" with their own coin's logo and not repeated below, short amounts, tiny deposits folded away with a warning. The Networks page and its button are gone (Mainnet or Testnet stays in Settings). The version line says "smart contracts not audited".
- **0.30.221 (Dec 28, owner's note): on the web, phone builds started.** Receive opens straight on the address and QR code; the coin button opens the list, now one line per address (every Ethereum-style network under "EVM networks") in a menu only as tall as it needs. The iPhone goes from 0.30.219 to 0.30.221.
- **0.30.220 (Dec 28, owner's yes): on the web, phone builds started.** Smaller safety improvements in the wallet, the approval window, the phone apps and the server; permissions covering several coins list each coin; a line in the phone apps says that phone backups don't include the wallet. Details stay out of this file until every store has it.
- **0.30.219 (Dec 28, owner's yes): on the web, phone builds started.** Clearer approval screens (collectibles, control handed over, test network requests), stricter swap checks, locking one window locks them all, the daily limit and cooling-off cover every token, and steadier alert sign-up.
- **0.30.218 (Dec 28), P0:** phone apps: Face ID and app links updated, removing the wallet also clears Face ID. On the web, TestFlight and Android testing. Left: the owner's Face ID check on the iPhone (inside 0.30.219 once that build is in).
- **Safe delays (owner's ask, Dec 28): DONE in 0.30.219.** 24h, 48h, 72h, 7 days and 31 days. Every contract already allows them (1 hour to 365 days), so no contract had to change.
  - **0.30.217 (Dec 28): on the web, Android testing has it; the iPhone goes straight to 0.30.218.** Taps answer sooner, and only on the screen they were made on. When a phone was busy, a second tap made while waiting went through after the first page had opened and pressed whatever was now under the finger (a coin in Receive's list), or opened the old Swap screen; such a tap now does nothing (taps.js, with a permanent test). Preparing the networks in the background is about twice as light, one network at a time, and waits while you touch the screen. Home's moving light and frosted glass rest while a page opens. On phones, a withdrawal's value sits above Cancel, so long amounts keep one line. Measured on test engines; the wait itself still has to be confirmed on an iPhone in Low Power Mode.
  - **0.30.213 (Dec 28, Safe v2 phase 3, parts 2 to 5; Testnet mode): on the web, phone builds started.** An invite link to ask someone to be your watcher: their wallet signs the reply, the link works 7 days, and nothing is added without the owner's own confirmation. A watcher picks the amount from which withdrawals alert them (small ones in a day add up; rule changes, rescues and claims always alert). The demo wallet shows the watcher, the rescue key and lost access protection with pretend money, and can skip the waits (marked Demo). Fixed: a greyed-out Save after a page refreshed. To do: owner's phone test.
  - **0.30.212 (Dec 28, Swap and Send, owner's pick and yes): on the web, phone builds started.** Swap: the page takes the colour of each coin, the coin and its network are two buttons, each coin shows once in the list with its total, one button narrows the list to a network (only coins in the checked list are grouped, so a copycat token stays on its own row), a failed price no longer leaves the old amount on screen, Escape closes the open list first. Send: contacts on the first page, one-page review with the total and the three speeds, one Hold button. To do: owner's phone test.
  - **0.30.211 (Dec 28, Safe v2 phase 3, part 1; Testnet mode): on the web.** Someone watching a Safe sees every coin that is leaving, not only the network's own, and can stop each one; rule changes read in plain words, in the app and in alerts; a watcher's alert says how much, where to, and opens that Safe. Store status: Chrome serves 0.30.205, 0.30.210 is in Google's review.
  - **0.30.210 (Dec 28, owner: Protect always there): SHIPPED to the web and the phone test tracks.** Every coin page has Protect; where the Safe can't take a coin yet it says why (deposits paused, network not covered, token not supported) and opens no deposit. Knows the updated contracts on six main networks next to the older ones. The multisig approvals page points at Base's current contract.
  - **0.30.208 (Dec 28, owner's notes on the full-screen wallet, part 2): SHIPPED to the web and the extension.** The left menu's labels are no longer cut (a clashing style name), no grey bar behind the amounts in Swap, and one rule for the small network badge in every list, Swap and Send: it shows only when the network isn't the coin's own.
  - **0.30.207 (Dec 28, owner's notes on the full-screen wallet): SHIPPED to the web and the extension.** The chart answers only when the pointer is on its line, marks the point with a dot and says its date and time above the total; the range buttons no longer move. Coin logos are drawn the same as everywhere else (an icon rule outlined them), and a network's own coin no longer carries that network's badge. A Safe that is already open always shows on Home, early access on or not; putting more in still asks for early access first.
  - **0.30.206 (Dec 27, owner: make the search smart): SHIPPED to the web and the phone test tracks.** Search understands spelling slips, nicknames, English and French, whole sentences ("send sol to mom", "prix du bitcoin"), contacts of every network, token and wallet addresses, .sol and .eth names; copies of known coins go last; a pasted recovery phrase or private key is never sent anywhere and gets a warning. Rules in `extension/src/smart.js`, tested. Sent to Google Play production Dec 27 (owner's go), in Google's review.
  - **Before replacing any mainnet Safe contract:** check its native coin AND its tokens, and make the app keep showing an older contract that still holds something. Never replace one that isn't empty.
  2. **[P1] Phone test of 0.30.204 (includes 0.30.201 to 0.30.203, and the five new cards), 30 min.** Pages, swiping back, buttons, new Home, Explore, Activity; also copied words and keys leaving the clipboard after 60 s, and
     Android refusing screenshots of them. If it is good: the owner's go for Google Play production.
  3. **DONE Dec 27: new Safe cards picked by the owner and built in 0.30.204 (item 14).**
  4. **[P1] App Store, 10 min.** 0.30.110 has been waiting since Dec 14: ask Apple again, Claude writes the message.
  During the day (about 15 min)
  5. **DONE Dec 27: new Safe cards picked by the owner and built in 0.30.204 (item 14).**
  Evening, from 17:00 (about 1 h 45)
  6. **[P0] Updated contracts on the main networks, 25 min.** Read the order, the exact amounts and the checks, then yes or no. Nothing is sent before the owner's go.
  7. **[P1] Guardian test on Sepolia, 30 min.** The one part of the Safe not yet tried by hand from start to finish. On a computer, with two wallets: open the new Safe on the website with the guardian already named (adding one later waits the rule delay), then release from the website's Guardian tab.
  8. **[P1] Multisig: signer setup check, 20 min.** Needed before it holds any role (docs/plan/dec-24.md).
  9. **DONE Dec 27: new Safe cards picked by the owner and built in 0.30.204 (item 14).**
  10. **[P1] Chrome Web Store: SUBMITTED Dec 27 (owner).** 0.30.205 with the new pictures and listing text, waiting for Google's review. 0.30.172 is public until then.
  Claude, no approval needed: finish and test the remaining contract fixes and rehearse the replacement on a private copy; refresh the amounts; draw the mockups;
  prepare the Chrome zip and pictures; write the Apple message; refresh docs/security/admin-keys.md.
  If something is blocked, the next in line: Safe v2, choose what goes in the final version (20 min), since the audit waits for it.
- **Sat Dec 26, checked 12:50 UTC:** Google Play public is now 0.30.192. App Store 0.30.110 still waiting for review (day 12). Chrome 0.30.172 in review,
  public version not readable from here. Alerts: every main network up to date. 0.30.193 on TestFlight and Android internal; its iOS simulator check was
  cancelled, the real iPhone build passed. No new pull request or Astra branch.
- **Sat Dec 26: everything waiting on the owner** (about 2 h 10; the morning plan starts from this list, and drops only what is confirmed done).
  0. **[P0] Ship 0.30.194, yes or no, 2 min.** In 0.30.192 (public on Google Play) and 0.30.193, a token's price that comes late leaves it at "—" and out
     of the total until it arrives: a wrong total on screen, no money at risk. Built and tested, branch token-price-first. Also: coin logos at once,
     never a letter while one loads. Needs: go for TestFlight, Android testers, then Google Play after the phone test.
  1. **[P0] New deposits paused on all 8 mainnet contracts: DONE Dec 26, on the owner's yes** (Ethereum last: a smaller tip, no top-up needed).
     Withdrawals, cancels and rules work as before. The Sui contract has no such brake, so 0.30.197 stops offering new Sui mainnet Safes and
     deposits (owner's yes, Dec 26); a Sui Safe already open is still shown, withdrawn from and managed. To open them again after the new
     contracts: evm-pauser unpause, and `noDeposits` in extension/src/sui.js.
  2. **[P0] Security reports: DONE Dec 26.** The first reply is sent; credit the reporter once the contracts are replaced.
     The second report (Dec 26, test networks only) is confirmed and answered Dec 26; publish its fix with the review branch, then tell the reporter to retest and credit them.
  3. **[P0] Security replies:** ALL SENT (owner, Dec 27), the last two included; one other email was a copy of the Dec 22 report, already fixed and answered. Tell each reporter to retest, and credit them, once their fix is published.
  4. **[P0] Reown dashboard: DONE Dec 26, confirmed Dec 27** (owner).
  5. **[P1] 0.30.196: phone test DONE Dec 26 (owner: everything works); public on Google Play since Dec 26.** Left to check on a phone when there's a moment:
     copied words and keys leave the clipboard after 60 s, Android refuses screenshots of them, the moving Safe cards are smooth.
     (0.30.192 was sent to Google Play production on Dec 25, on the owner's yes.)
  6. **[P1] Free test coins: DONE Dec 26** (owner; both arrived). Polygon Amoy and Sui testnet contracts being published.
  7. **[P1] Multisig, two empty tests: DONE Dec 26** (owner; checked on Base: 2 transactions, all three signers have approved). Next, before it holds any role: go over the signer setup in docs/plan/dec-24.md once more, then the deposit brake, only on the owner's yes.
  8. **[P2] Audit firms: AFTER Safe v2 is done (owner, Dec 26), so the quotes are for the final code.** The email is written (sent to the owner as a file on Dec 25), with 3 firms and a polite answer for SYVORN
     (no named team or published report found). When v2 is done: bring the email up to date with the final contracts, then send it to 2 or 3 firms. "Not audited" stays everywhere until an audit is finished.
  9. **[P1] Money alert by email: DONE Dec 26** (owner).
  - DONE Dec 25, on the owner's yes: phone and computer website fixes live; the wallet bug hunt ships as 0.30.191 to TestFlight and Android
    internal (French everywhere, amounts typed with a comma or a point, welcome screen on computers, tablets and in light mode, small phones,
    Chrome full tab). The phone test and the Google Play yes or no in item 5 are now for 0.30.191.
  - DONE Dec 25 (evening), 0.30.192, on the owner's yes, Google Play included: every token with a price now counts in the total, the colour
    line, the Net worth page and the 1D change (before, tokens held only in the Wallet were left out; the owner's SHFL showed it). Solana
    tokens count only if they are on Ecrin's coin list or chosen by the user ("Not in your total" otherwise). A network or token that
    can't be read keeps its last amount; tokens and prices are saved for the next opening; switching accounts clears the token list.
    Token rows match the other coins, sorted by value. The page fades out under the phone's clock.
  - DONE Dec 26, 0.30.194, on the owner's yes (TestFlight and Android testers; Google Play after the phone test): a token's price that came late left it at "—" and out of the total (one slow
    network held every price back). Now each network's tokens and prices are used as they arrive, a price that didn't come is asked for again,
    and the total waits up to 6 seconds, then says which coin is missing. Coin logos: ARB, OP, POL and USDT are built in, the others come from
    /api/token-logo (by contract) and are kept on the device; a shimmer while one loads, a letter only for a coin with no logo.
  - DONE Dec 25 (late evening), 0.30.193, on the owner's yes (TestFlight and Android testers, not Google Play): Protect, Withdraw and Send
    confirmations glide (no empty screen after the slide, no receipt flash, the diamond moves instead of jumping); Max in Swap sends a
    token's exact balance, so nothing is left behind. The phone test in item 5 moved to 0.30.194.
  10. **[P2] In-app notifications: DONE Dec 26, 0.30.198 to testers.** One slim notice that changes in place; copy feedback inside the button; a question on Home when a withdrawal or rule change was not started on this device. Phone test DONE Dec 26 (owner: animations work perfectly). Goes to Google Play with 0.30.201.
  11. **[P2] Transak: APPROVED (owner, Dec 28).** Next: see item 10 in the ranked list.
  12. **[P2] Telegram bot picture: DONE Dec 26** (owner).
  12b. **[P1] Chrome extension 0.30.199 (owner approved design A, Dec 26): BUILT, tested by the owner in Brave (Dec 26): side panel and full screen both work. Ready for the Chrome Web Store with item 13; retake the store pictures with this design.** Opens in the side panel by default (Settings, Preferences, Open Ecrin in: side panel, full screen or popup; a full-screen button in the panel). Full screen is now a desktop wallet: slim menu, one open Home with the net-worth line across the window, the Safe card on the right, actions in a panel on the right, Safe in two columns, Explore with the market, Activity, Settings with its sections on the left. Test file: ecrinprotocol.app/downloads/ecrin-wallet-beta.zip. Goes in the same Chrome upload as item 13.
  12c. **[P1] Phone Home A and new Explore, 0.30.200 (owner chose A, Dec 26): BUILT, waiting for the owner's phone test.** Send, Receive and Swap as named buttons; a bigger Safe card with its delay and Protect on it; each coin with its last 24 hours; Activity as its own tab; the total floating at the top while scrolling; Explore with what moves today, the market with filters and staking. Buy stays under Shortcuts until a provider approves real purchases, then it joins the top buttons.
  12f. **[P0] Signature screen, 0.30.202 (owner's yes, Dec 27):** clearer signature requests from sites and WalletConnect: shows what is signed, with amounts and names. On TestFlight and Google Play testing since Dec 27, 4:34 PM. To test on the phone in place of 0.30.201 (it includes it), then Google Play and Chrome.
  12g. **[P0] Connect, sign, approve and connected apps screens, 0.30.203 (owner's yes, Dec 27): BUILT.** Tested in the real Chrome extension, in English and French, in every theme and size. To test on the phone (it includes 0.30.201 and 0.30.202), then Google Play and Chrome.
  12h. **[P2] Guardian screen in the wallet.** The phone and Chrome wallet can name a guardian, but a guardian can only release or approve on the website. Add a Guardian screen and an alert when they are needed. Plan and pictures first, then the owner's yes.
  12e. **[P1] Feel, 0.30.201 (owner's ask, Dec 26, late): SHIPPED to phone testing and the web wallet, waiting for the owner's phone test.** Pages slide in whole from the right with the page under them moving back; inner pages and Back do the same; swiping back shows the real previous page; buttons dip deeper and spring back with a light tap; the bar's light glides between tabs; the edge glints after a page opens are gone and charts draw twice as fast. On TestFlight and Google Play internal testing since Dec 26, late.
  12d. **Next, in the owner's order (Dec 26, late):** new Safe card designs for the blue theme (mockups first), then the Chrome Web Store upload with new pictures (item 13).
  13. **[P1] LAST, once everything else is done (owner's order, Dec 26): Chrome Web Store, new version and new pictures together, about 10 min, by hand.** Waits for the new cards (item 14), because the pictures show the Safe card; if the cards take too long, use the current ones.
     Version: the newest one, 0.30.197 or later (safer approval screen for websites). Pictures: extension/store/*.png (5 screenshots, 2 banners, icon).
     First check that 0.30.172's review has ended. Claude sends the zip and the pictures when it's time.
  14a. **New Safe cards, 0.30.204 (owner's yes, Dec 27): BUILT, waiting for the owner's phone test.** Five paintings in blue and gold: Torn Paper, The Coronation, The Creation, Starry Night, The School of Athens. They come a little closer once when the Safe opens. No coins and no Bitcoin logos (owner's call). Sources in `design/safe-card/README.md`. Replaces item 14.
  14. **[P1] TOMORROW (Sun Dec 27): new Safe cards, start over with a new direction.** The owner saw two rounds on Dec 26 and liked neither enough to build:
     round 1, blue patterns (Sapphire, Satin, Aurora, Guilloche, Lagoon); round 2, 3D wealth pictures (jet, villa, yacht, watch, globe, ring, Caesar, diamonds, gold bars, coins).
     What the owner asked for: real wealth, relevant today, not just objects, nothing that looks AI-made, no crypto symbols. Limits: no living famous people and no characters owned by others; historical figures are fine.
     First step tomorrow: ask what was wrong and for 2 or 3 example pictures the owner likes, then two or three mockups, not ten. Nothing is built into the wallet.
  - Not tomorrow: sending real coins for the new mainnet contracts (wait for Claude's amounts, after the emails are sorted), the guardian test on
    Sepolia (30 min), the Chrome upload (after 0.30.172's review), the App Store update (after 0.30.110's review).
  - Claude, no approval needed: search every Safe contract for the same kind of gap as the Dec 25 report; prepare and test the mainnet pause and
    deploy scripts on a private copy, run nothing; audit draft and firm check; check the words on /how-it-works/ against the home page
    ("Nothing is sent automatically" against "Anyone may trigger it"); refresh docs/security/admin-keys.md (Sui caps destroyed, HyperEVM missing).
- **Fri Dec 25, checked 12:50 UTC:** Google Play public is now 0.30.187. 0.30.189 (freezing the Safe also cancels waiting rule changes) is on the
  website, TestFlight and Android internal. Alerts: every main network up to date. No new pull request.
  1. **[P0] 0.30.189 to Google Play production.** SENT Dec 25 (17:39 UTC), in Google's review.
  2. **[P0] Updated Safe contracts** (a lock also holds rule changes queued before it). Test networks: v1 on Sepolia, Hoodi, Base, Arbitrum,
     Optimism; v2 on the same five; all verified on the explorers. Left: Polygon Amoy (deployer needs test POL), Sui testnet (deployer needs
     about 0.3 test SUI). Then mainnet, only with the owner's explicit go.
  3. **[P0] Owner's inbox:** answer the open security report, sort the other emails, check the Reown dashboard (team and allowed domains).
- **Thu Dec 24, checked 12:50 UTC:** Google Play public is now 0.30.177. App Store 0.30.110 still waiting for review (day 10). Chrome 0.30.172 in
  review, public version not readable from here. Alerts: every main network up to date, 5 pushes sent, 0 failed. 0.30.183 on TestFlight and
  Android internal; its iOS simulator check was cancelled, the real iPhone build passed. No new pull request or Astra branch.
  1. **[P0] Get 0.30.184 to Google Play production.** Up to 0.30.179, "Save your recovery phrase" on an account imported with its own 12
     words checked those words, then marked the main phrase as saved. Fixed since 0.30.180; public builds still have it. 0.30.184 (branch
     launch-fix) also opens faster, starts in the theme's colour and shows the Safe card's picture at once. Needs: the owner's go to build, a phone
     test, then his go for production. Chrome and the App Store get it with their next version, once the current reviews end.
- **0.30.190 (Dec 25): one press feel for every button.** It dips by its size with a soft light; rows light up to the edges of their card; a quick tap is always seen, a scroll lights nothing. 64 older press styles removed. Also carries the updated test-network contracts.
- **0.30.189 (Dec 25): freezing the Safe also cancels rule changes still waiting,** on every network, and says where one could not be cancelled. The quick freeze button only says "Frozen on every network" when every network confirmed.
- **Website (Dec 24, live): the Safe card tells the four steps.** It replaces the drawn diamond on the home page: choice of delay, gold edge that fills, details to check, cancelled. New phone pictures of today's app (EN/FR). The example delay is now 72 hours, as the app recommends.
- **Website, "A moment to pause": star trails Safe card** (Dec 25, live): the countdown sits on the card, its gold edge shows the time passed, Cancel turns it to "Cancelled". EN/FR, desktop to 360 px.
- **0.30.188 (Dec 24): a quiet loading line under the total.** While balances and prices load, the line is neutral with a soft light travelling along it; each coin's colour draws in once, at the end. Fixed with it: when no price from the last day was saved, the total first counted only the dollars; it now waits for prices (6 seconds at most).
- **0.30.187 (Dec 24, layout B chosen by the owner): the Safe card laid out like a bank card.** Diamond and "Safe" on top, balance and two facts at the foot (Delay, and Daily limit or what is happening now). Same on the design chooser and when opening a Safe. The Search tab is now called Explore, with a compass.
- **0.30.186 (Dec 24): the bar that stays and six new cards.** Wallet, Safe and Search are tabs that remember their place; Swap is its own round button. Home: three buttons, next step in the Safe card, total in the top bar on scroll, the Safe card opens in one movement. Six original cards that move, finer engraving on the art cards, an edge that fills during a withdrawal, a pen on the Safe card to change it.
     Then 0.30.185 (shipped to TestFlight and Android internal the same morning): the line under the balance shows loading and settles once; no bar
     beside network names. It replaces 0.30.184 for the phone test and for production.
  2. **[P1] Multisig:** the two empty tests are DONE (Dec 26), on ecrinprotocol.app/approve/ in place of the Safe{Wallet}
     site. Next: the signer setup check, then the deposit brake once it is offered (the owner's go first). Tested on a private copy of Base.
  3. **[P2] Audit quotes: after Safe v2 is done (owner, Dec 26).** Message to 2 or 3 firms (draft ready, owner sends). SYVORN Security wrote in on its own: check them first.
  4. **[P1] Emails in real inboxes** (owner): the email version of the money alert.
  5. **[P2] Transak** asked how the Safe and staking work; answered by the owner Dec 24, waiting for them. Staking is on test networks only.
- **Wed Dec 23 (light day, about 20 min for the owner):** (1) **[P0]** one small real swap on 0.30.177, then his go to send it to Google Play
  production: builds before 0.30.177 (public 0.30.169 included) can offer the same swap again when the answer is lost after it was
  sent. (2) money-received alert test (Ecrin closed, a little over $1 of USDC). (3) evening: send Astra the in-app notifications brief.
  Claude: French Play listing after his go; a simpler way to approve with the multisig than the Safe{Wallet} site.
  Chrome and the App Store get the swap fix with their next version, once the current reviews end.
- **Dec 23, results:** real swap on 0.30.177 OK (owner); 0.30.177 sent to Google Play production. 0.30.178: "Review swap" stays shut
  unless the wallet can pay the network fee (same check as when sending, approval included). French Play listing sent (fr-CA, fr-FR), no MoonPay.
- **[P0] Dec 23: phone app gets no alerts, Brave does.** 
  Checked OK: app signed with push permission, Firebase config in the build, server key set, registration accepted from the app.
  Found (0.30.179): the "Coins received" switch showed On by default on phones while the server wasn't following the wallet. It now shows the
  truth; a failed registration turns it back off; "Send a test alert" is in Notifications. Delivered/refused counts in /api/alerts/health (push_app,
  push_web, push_email). NOT proven to be the only cause: Brave's extension notices are local, so they say nothing about the server.
  **0.30.180:** Astra's new Home top (number and colour line, open digits; the Safe keeps its diamond, owner's call), guided paper backup, private key
  by network, Settings regrouped. Fixed: checking or revealing an account with its own 12 words used the main phrase. Phones: copied words and keys leave
  the clipboard after 60 s; Android blocks screenshots while they show, and the recent-apps picture of the wallet. To check on a real phone.
  **0.30.181:** smoothness and bug pass. Home redraws no longer land during a page's slide or behind a page; the edge light starts after the slide; Home's
  number no longer forces a page layout; offline keeps Home in place. Fixed: "Watching a Safe" froze the app when its first read failed; a refused copy
  showed nothing. Checks: every screen EN/FR, 1,100+ random taps online and offline.
  Also 0.30.179: money received by email (double opt-in, 20 a day at most); Send lists only coins held, other tokens included.
  Dec 23, 18:05 UTC: the phone's first push was accepted by Firebase (17:56:57) but nothing showed; $1.20 USDC on Arbitrum not announced or not shown.
  Fixed on the server: an open app silenced the push even when it showed nothing. /api/alerts/health "received" now counts why it stays silent.
  Dec 23, 18:09 UTC, second test: the server saw the money and took it for a swap (another coin seemed to fall in the same minute). That guess is
  removed: every arrival of 10 cents or more is announced, swaps included (the tests were 0.79 USDC, under the old $1 minimum). "swaplike" in health says which coins triggered it, to find why. Confirmed working by the owner on a phone, Dec 23 (1 arrival announced, 0 failed). Left: the email version in a real inbox, and `shown: true` from the app (branch seen-fix) in 0.30.180.
  Next app version: the app only says "shown" when it really was on Home (branch seen-fix, extension/src/popup.js recvSeen).
  Left: the phone's registration, or Apple's push key missing in Firebase. "Send a test alert" on the phone shows which. Then: record every
  refused push (counts only) in /api/alerts/health, offer the test for "Coins received" too. 
- Checked Dec 23, 12:50 UTC: App Store 0.30.110 still waiting for review (day 9). Google Play public: 0.30.169. Chrome draft 0.30.172, public
  version not readable from here. Alerts: main networks up to date; Polygon Amoy (test) a little late, as known. In /health, the
  "(v2)" lines stuck on Dec 22 are the contracts replaced that night: harmless, to be cleaned up with the next worker change.
- Thursday's plan and the on/off ramp comparison: docs/plan/dec-24.md. Astra's in-app notification brief: docs/design/astra-in-app-notifications.md
  (owner sends it Dec 23, around 10 PM).
- Tue Dec 22 (owner, 2 h 30): Apple expedite request (sent Dec 21, evening), reply to the guardian-report researcher (done), 10 USDC (done), Chrome pictures (done),
  0.30.171 phone check (done), received-money alert (later, owner); evening: guardian test on a new Sepolia Safe, emails in real inboxes, pick the 3 signers.
  Claude, after the owner's go: received alerts for USDT and USDC on BNB, Polygon Amoy address, multisig plan and on/off ramp
  comparison for Thursday, brief for Astra on in-app notifications.
- DONE Dec 22 (owner says sent): the promised 10 USDC on Arbitrum to the researcher who reported the trailing-dot phishing-shield
  bypass (fixed in 0.30.159; their address is in the security@ email). If they want credit, add a thanks line on the Security page.
- From Dec 22 (owner): 2 h 30 of owner work a day, from 8 AM Eastern. The light days until Thursday are over (usage was reset).
- Thu Dec 24 (owner's pick, Dec 20): start (1) the multisig (owner brings 3 signer addresses), (2) the next Safe v2 phases
  (phase 3: Testnet app screens + rescue relay; then 4 and 5), (3) MoonPay or an alternative on/off ramp (compare options first).
- Dec 19, 8–9 AM block (owner, ~25 min, P1): phone test of the redesign, 0.30.140–0.30.145, iPhone + Android,
  Testnet, English then French once. Done = each line OK or a screenshot of what's off.
  1. Home: everything above the bottom bar on your phone; airplane mode → "Balance unavailable" or last balance
     with its time, never $0; Retry works.
  2. Protect a small amount: closed lock until confirmed, then lock → check once; new Safe total; View Safe, Done.
  3. Safe: start a withdrawal; it shows a full-width Cancel; cancel it and the amount stays in the Safe.
  4. Send: Paste button inside the field, Contacts picker, an amount over balance shows the error; send a small
     amount: Sending → Submitted → Confirmed → View receipt.
  5. Activity: pending withdrawal is one record that expands. Search: pending first, then pills; typing is instant.
  6. Settings: Security section on top with Backup status. Empty account: "Your Wallet is empty" with Get test coins.
  7. Hide balances: no amounts anywhere (Home, Send available, notifications).
  8. Accounts: pencil → edit page, pick a mark and colour, Save; Cancel discards.
  9. Motion: pages slide in smoothly, buttons press without bounce, Home opens fast, only changed digits fade.
- Dec 22: phone test PASSED (owner; daily use for days, up to 0.30.169). Don't ask for it again; the lists around this line are done.
- Dec 20 (owner, P1): deeper phone test. Dec 19 evening: most of 0.30.140–0.30.153 checked on iPhone and OK (owner).
  Still to go deeper on: commitments on Sepolia (new account), Withdraw/Release/Cancel/Send confirmations, French once.
- Dec 21, 05:30 UTC: Safe v2 live test, day-10 check: DONE, all four complete (Sepolia, Hoodi, Arbitrum Sepolia,
  Optimism Sepolia; run 50735771107). Each: the rescue finished, the new wallet owns the Safe, the old wallet has
  no way in and can't request anything, every coin still inside. app/deployments-evm-v2-live.js deleted (owner OK, Dec 21).

## Done Dec 17–18
- Dec 19 evening: security@ecrinprotocol.app live (security.txt, Security, About; EN/FR); 0.30.152 Send with Astra's confirmation; homepage gallery stills and turning phone live.
- Dec 19: About page (EN/FR), dated contract changelog on Security (auto-updated after deploys), 9b wording (guardian optional, Solana note, USDC/USDT freeze; wallet note in 0.30.148), store pictures for both stores (8, from the store build), Android store build in Play production review, Chrome 0.30.147 in review, Astra PR #6 already live (files synced), website spacing pass.
- Dec 19: 0.30.146 Send review fixes (buttons on the bottom edge on iPhone, readable fees, Ethereum arrival times, plain
  Total line, no drag handle), steps slide between phases, Home "Beta" footer removed (not audited stays on Safe/Settings/onboarding).
- Terms page: "testnet beta" wording replaced for real money in early access (44332a3b). 0.30.145 on TestFlight and Android (Dec 19, 4 AM UTC).
- Dec 18 night: Astra round 2 redesign shipped in blocks: 0.30.139 avatars, 0.30.140 Home, 0.30.141 Safe and
  protection receipt, 0.30.142 Send, 0.30.143 Activity and Search, 0.30.144 Settings and empty states,
  0.30.145 motion. Tested in the demo only; phone test is the Dec 19 dated item.
- 0.30.125 Solana mainnet Safe fix, 0.30.126 exact token amounts (precision fix), 0.30.127 a page for every token
  (chart, logo, market data), visible checkmark, review warning above the buttons, extension Safe spacing,
  0.30.128 recovery phrase "Later" (checked when real coins arrive). All on TestFlight and Android.
- Website: support form no longer stuck on "Sending…"; old pages, home-screen shortcut and the homepage link open the
  web wallet ("Web app"). Worker: /api/coin-by-contract.
- Contract tests for unusual tokens (evm/test/TokensOdd.test.js): exact 18-decimal amounts, issuer pause/freeze,
  USDT approve; tokens that grow or shrink by themselves shown unsafe (the app refuses them). No contract change.
- When Astra's usage is back: website pull request review (item 2).
- Decided Dec 17: the 8 AM plan stays in the long session (owner's choice).

## Now (this week)
0. **[P1] Google Play: LIVE; the public page shows 0.30.169 since Dec 22 (morning check).** History: approved Dec 21 with 0.30.146. Next, after the owner's go: send the latest version
   to production (0.30.146 lacks the 0.30.159 phishing-shield fix and everything since), add Google Play to the site's
   download window. The upload flag that failed on Dec 19 (changesNotSentForReview) is removed: Google now sends every
   upload for review by itself. French listing still missing.
0b. **[P2] Any token in the Safe**: shipped in 0.30.129 (Dec 18). Phone test on Testnet: add a test token, Protect
   with Max, withdraw, cancel, check Safe and History. On a new device, Safe tokens appear once the token is in the
   Wallet or added by address (the background scan of past deposits is slow on long chains).
1. **[P1] App Store review of 0.30.110** (waiting for review since Dec 14; still WAITING_FOR_REVIEW Dec 23, day 9; owner sent the expedited request Dec 21, evening; owner can request an expedited review). Check status daily; answer Apple the same day; after approval upload new screenshots and submit the latest store build.
5. **[P1] Chrome Web Store**: 0.30.172 and the light pictures submitted for review Dec 22 (owner). Before that: 0.30.169 submitted for review Dec 21 (evening, owner's go); 0.30.159 was submitted Dec 20. Pictures by hand (owner).

## Next
- **New store pictures (Dec 26, the current design):** Google Play uploaded on the owner's yes. Chrome: extension/store/*.png, by hand (owner), together with the next version sent to Chrome.
- **Chrome Web Store pictures:** done Dec 22 (owner), light blue-white set (extension/store/*.png). Link preview live; Google
  Play banner sent for review Dec 21.
- Safe alerts, Dec 21: BNB reads 48 Club then dRPC when publicnode refuses; Base (300 blocks a minute) keeps up on its
  backup; test networks run in their own call. /api/alerts/health shows via (1 = usual source) and refused. Watch both a day.
  Polygon Amoy (test network): its dead second RPC is replaced by dRPC in 0.30.172 (Dec 22): good for the
  wallet, but it times out on event reads, so alerts there come late when the first is busy. No free source is reliable for that; left as is.
- **[P1] Google Play production:** 0.30.169 is public (checked Dec 22). New pictures: owner to confirm on the page.
  French listing still missing (pictures ready in store/screenshots/android/fr).
- Alerts request cap (HyperEVM missed a few minutes, Dec 21-22): the minute's checks started together and shared one
  allowance; they now run one after the other (worker/hub.js CHECKS). Confirmed Dec 22: 25 minutes, no
  such error. A network
  every source refuses is tried again at the end of the round (Dec 22; nine other free Base RPCs tried, none usable).
- **[P1] Received alerts:** built in 0.30.168 (docs/plan/received-alerts.md). USDT on every network
  and USDC on BNB Chain added Dec 22. Next: owner's phone test; then BTC, XRP, Tron, other tokens.
- **[P1] Emails: check in real inboxes (owner).** Astra's design is live since Dec 21 (572b64f4). Ask for alerts with a
  new address, screenshot Gmail and Apple Mail (light and dark), and one real alert email.
- **[P1] Notifications, right after Astra's visual work (owner, Dec 21).** Push alerts don't reach the owner's phone:
  find why first (subscription, worker watcher, APNs/FCM delivery) and make delivery reliable on every network.
  Dec 21 found and fixed in the worker (14c77c5d): the watcher asked RPCs for 2,000 blocks of logs; Arbitrum's
  free RPCs allow 100 and HyperEVM's 1,000, and the failing range was retried forever, so Arbitrum and HyperEVM
  never alerted, and Base mainnet was ~90 days behind. Now read in accepted windows, health at
  /api/alerts/health (all networks ~0 behind; public-RPC rate limits delay a minute at times). Still to do:
  confirm a real alert arrives (Telegram and iPhone push; 0.30.167 has Settings › Safe alerts › Send a test
  alert, which shows the push service's answer). Short wording done Dec 21 (title + one line, EN/FR).
  Next (separate step, owner OK'd planning it): "700 SUI received" alerts for money arriving in the Wallet; the
  bot watches only Safes today, so measure the RPC load first (Sui, Solana, Ethereum-style first).
  Wording as short as possible, e.g. "Withdrawal of 300 SUI started", "300 SUI kept in your Safe", "700 SUI received".
- **[P2] (built in 0.30.198; push alerts are separate) In-app notifications as a signature interaction (owner's design, Dec 21; look is Astra's).** Three levels:
  routine pill (~2 s), transaction notice that evolves in place (diamond animating → check when confirmed; tap opens
  details), security banner that stays until resolved. Safe notices (withdrawal requested with Review/Cancel, ready
  to release, cancelled) weigh more than routine ones. Never interrupt typing, address review or confirming: wait,
  move or collapse instead. Swipe up to dismiss. Entrance ~280 ms (no linear() spring curves: iOS doesn't draw them),
  content ~180 ms, exit ~220 ms; haptics; green only for confirmed success, amber attention, red danger. Chime and a
  notification centre (bell) are new features, decided separately.
6. **[P1] Ethereum mainnet roles**: owner funds the deployer (about 0.0006 ETH), then move the brake and fee roles (owner approves first).
7. **[P1] Multisig**: 2 of 3, created on Base Dec 22; first test transaction signed, not executed yet (Dec 23) (`0x1Eca8d2EFCcAEacB7de14f625d5C77Cbfcc29295`, same address planned on
   every network); it holds no role yet. Next, with the owner: a little ETH on Base for the signer that sends, two empty test
   transactions so that all 3 signers approve at least once, then (his go) propose the brake on Base and accept it. Then the
   other networks, Ethereum last (deployer needs a top-up there only, about 0.001 ETH; checked Dec 22).
8. **[P3] Safe v2: finish phase 3, then 4 to 7.** The phases, their gates and what is left: docs/plan/safe-v2.md.
9. **[P3] Safe v2 live test**: day-10 check on Dec 21 (scheduled).
9c. **[P1] Commitments (Safe v2)**: on every v2 test network (Sepolia Dec 19; Hoodi, Base/Arbitrum/Optimism Sepolia
    Dec 20; wallet 0.30.154), guardian approval in the protocol app (Dec 20). New Safes start with "Trusted sends also
    wait" on (0.30.150; not on Solana yet). Phone test pending (owner): commitments + a guardian approving a loosening.
    In scope for the audit.
    **Private report, Dec 22 (confirmed, fixed):** with "My guardian approves any loosening" on, changes to the watcher, heir
    and rescue key skipped the guardian. Now everything that waits needs them, except naming a first watcher. v2 only, so
    test networks only; redeployed on all five (v7). Then: tell the reporter it's ready to retest, credit and reward (owner decides).
    The next wallet build picks up the new contracts; test Safes on the old ones stay there.
10b. **Done Dec 21 (0.30.169): Astra's Safe screen** (design/safe) built in, from real data only. Rescue key says "On", never
    "Backed up"; Requested time only from this device's record; "Ready to release" is blue, green stays for confirmed outcomes.
10c. **Done Dec 21 (0.30.170, 0.30.171):** wallet on the v7 test contracts; Safe screen polish (cards line up, confirmations clear on
    time, cancel receipt). Owner keeps the diamond's gold while a withdrawal waits. The yellow glow
    under the tip is removed in 0.30.173 (owner, Dec 22). 0.30.174: in the
    Ecrin theme the Safe uses the same background as Home (owner). Light theme still differs (Home warm, Safe cool): owner to decide.
10a. **[P2] Any token in the Safe** (approved Dec 16; precision fix shipped in 0.30.126; wallet side: see 0b): the contract already accepts any ERC-20; let Protect pick any token held on the network (warn on rebasing tokens like stETH, hide unknown tokens behind "Show all").
    - Must first: the Safe client keeps token amounts as JS numbers, which lose precision past 2^53 base units (an 18-decimal token above ~0.009 units). Switch Safe token amounts to exact BigInt end to end before allowing any 18-decimal token. Money correctness, so tests on the local chain with an 18-decimal token, deposit, withdraw, cancel, release.
    - Token discovery: tokens held in the wallet + tokens remembered from deposits + TokenDeposited events for this owner.
    - About a day, then a phone test.
10. **[P2] On/off ramp: Transak approved Dec 28 (owner), but its terms are being discussed: nothing is signed, paid or built until they fit. Banxa asked in parallel.** To settle: Quebec
    and Canada coverage in writing, fees by Interac and card, selling in Canada; their rules ask for a server with fixed addresses, ours
    has none, so check what they accept. Keys go into the server's secrets, never in chat or the repo. Then Banxa (docs/plan/dec-24.md).
10c. **[P2] Homepage "Ecrin Safe / How it works" redesign (Astra)**: her design (one glowing diamond showing "24 h",
    "300 USDC", "0x71…9A3C", then a check; headings "The wait begins", "Check the address"; shorter copy) was never
    pushed (not in PR #2–6 or any of her branches as of Dec 19). Keep the current section for now. When her usage is
    back: Astra pushes it (or the 308-screen handoff); Claude merges it with her exact text, adds French, checks, ships.

## Later
11. **[P1] Independent audit**: get 2–3 quotes; it gates the Solana mainnet Safe and the "not audited" wording.
    When the Solana mainnet Safe is deployed (none exists: app/config-mainnet.js programId is null), Safe alerts must follow
    it in the same release: worker/hub.js tickSol, famWhere, validVault and the wallet's pushTargets know devnet only.
12. **[P3] Solana Safe v2**.
13. Optional: relay key, Arbitrum test ETH.

## Rules that always apply
- Plan before any change to the wallet or website; edit after the owner says yes.
- Ask before anything on mainnet.
- Keep "not audited" visible in the app and on the site; never claim an audit.
- Push notification when a build is ready to test.

## 0.30.182 (Dec 24, 2026): the Safe card
- The Safe's balance is on an engraved card, with a matching strip on Home. Six colours, three designs, five art cards (four of them move once when the Safe opens). Chosen by tapping the card or in Appearance; saved on the device. Details: design/safe-card/README.md.
- Dark and Light redone: one background on every page, one main button colour, fine print readable (it was under 3:1).
- To check on real phones: how smooth the moving art is (it falls back to the still picture when slow).
- Later: art that follows the phone's tilt, limited cards.
- 0.30.183: the "Open your Safe" page uses the card (delay and look chosen on one page), also for Bitcoin and XRP Safes.
