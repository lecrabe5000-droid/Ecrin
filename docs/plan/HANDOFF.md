# Ecrin: handover for a new session (written Dec 18, 2026)

Read this first, then CLAUDE.md (rules and release routine), docs/plan/BACKLOG.md (priorities and dates),
design/PRINCIPLES.md (design rules) and tools/e2e/README.md (how to test). The owner reads on a phone, prefers
short plain answers, and is often low on usage: keep work efficient (few rebuilds, no long mockup rounds).

## The owner's standing rules (always apply)
- Plan before any wallet or website change: before/after, mockups for visual work; edit only after "yes".
  (Explicit, specific requests like "remove this line" or "make it blue" count as the go-ahead.)
- Ask before anything on mainnet (deploys, upgrades, roles, moving funds).
- Never paste or commit secrets; never put the owner's name, email or personal details in commits or external
  requests; no AI model ids in commits. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  plus the session link.
- Never name casino or gambling brands. Keep "not audited" in user-facing text; never claim an audit.
- Don't bring back warnings the owner removed. Agreed exception: the Live Activity card has no beta line.
- Push notification when a build is ready to test.
- Design: minimalistic and very high end; spacing measured; text fits its box at 360 px; English and French.
- Report bugs and weak spots found while working. Money-safety issues are P0 and go first.
- Owner's hours (Eastern): 8–9 AM decisions; small tasks during the day; 5–10 PM heavier work.

## What Ecrin is
A self-custody wallet (Chrome extension, iPhone and Android apps from one codebase, web wallet) with an on-chain
Safe: coins in the Safe leave only after a delay you choose, and any withdrawal can be cancelled while it waits.
Stricter rules apply at once; looser ones wait the rule delay (3 days Gentle, 7 Strong). Trusted addresses can skip
the delay unless "Trusted sends also wait" is on. The guardian can only release early a withdrawal you asked for and
approve some changes early; it can't block (the Safe v2 watcher can cancel). Protection against impulsive spending
("urges") is a core purpose: tone is supportive and calm, never preachy.

## Where things run
- Repo: lecrabe5000-droid/Ecrin. Pushing to `main` deploys the website (Cloudflare Pages, app/) and the worker.
- Website: ecrinprotocol.app. Homepage = app/index.html + app/fr/index.html + app/site/ (site.js, style.css,
  coins.js, shots/, safe-en.jpg, safe-fr.jpg). Film frames: app/preview/seat4/{lo,hi,xl}. Caching in app/_headers
  (film frames immutable for a year). Bump `?v=` on site.js/style.css in both index files when they change.
  design/website/ holds Astra's prototype copy (not served).
- Wallet code: extension/src/popup.js (UI), chains.js (network engines), i18n.js (French), popup.css.
  Native shells in native/ (iOS Live Activity in native/ios/App/EcrinLive/).
- Contracts: evm/contracts (EcrinVault v1 live on EVM mainnets as early access; EcrinSafe v2 on testnets only),
  programs/cooldown-vault (Solana, devnet only; app/config-mainnet.js programId null), sui/, Tron, and the
  Bitcoin/XRP co-signer in the worker.
- Workflows (.github/workflows): ios-release (TestFlight; input store=true for App Store builds), android-release
  (inputs track=internal, status=completed), chrome-store (mode status/upload/publish, confirm=PUBLISH),
  asc-version (App Store version/build: check/apply/submit/diag), deploy-* (contracts). Secrets live only in GitHub
  and Cloudflare settings; the workflow files show which ones each job needs.
- Release routine: see CLAUDE.md. Short form: bump extension/manifest.json and the cache name in app/sw.js;
  `cd native && node sync-version.mjs`; `cd extension && node build.mjs` (0 ✘) and `npm test` (6 passed); commit;
  pull; push; dispatch ios-release (store off) and android-release (track=internal, status=completed, store=true: Google Play refuses the lower build number without it); wait; retry a flaky run once; push notification.

## State on Dec 18, 2026
- Wallet 0.30.125 building: safety fix. Protect, "Open my Safe" and the confirm slide refuse networks without a Safe,
  and the Solana engine refuses Safe transactions without a deployed program. Found when Protect opened on Solana
  mainnet (early-access mode); nothing could move, since the program doesn't exist there.
- Recent wallet work (0.30.116–0.30.124): Solana confirmations poll the network (no false "expired"); unconfirmed
  sends close the form; Solana Safe repair_vault (devnet program upgraded); new Safe screen (total alone in the
  diamond, status line, "Leaving" glass panel with coin-coloured diamond rows, Cancel/Release pills, smaller diamond
  while something leaves, hairline style everywhere, 30 s auto refresh, thin pull spinner); Rules header "Your Safe
  on all networks" with BTC/ETH/SOL logos and "+"; blue Live Activity card and blue Dynamic Island mark.
- App Store: 0.30.110 (build 3110.76) submitted, waiting for review. Chrome Web Store: 0.30.124 submitted for review
  on Dec 17. Google Play: internal track current; production submission pending.
- Website: Astra's redesign is live (PRs 3, 4, 5 integrated into app/site; those PRs can be closed). Every
  scroll-driven section (film 4 stills, phone 3 screens, delay 3 options) moves one step per gesture (filmSpot,
  filmStep, glideTo in app/site/site.js): keep that when integrating future design PRs. Other site pages (How it
  works, Security, Support, Terms) keep the older design; Terms still says "testnet beta" (owner to approve wording).

## Next (see BACKLOG.md for priority and dates)
1. Any token in the Safe: brief at docs/plan/any-token.md (BigInt precision fix first). Approved by the owner.
2. Trust signals (About page, security contact, deployment changelog) and the review wording fixes (P1).
3. Commitments that don't come undone (Safe v2, before mainnet): "Locked for good" and "Needs my guardian to
   loosen". Draft the exact rules for the owner's approval first. Meanwhile, new Safes start with
   "Trusted sends also wait" on.
4. Safe screen polish round 2 (hide 100%, quiet "Protect on another network", coin diamonds in holdings and History,
   glow when ready, "See all").
5. Ethereum mainnet roles (owner funds the deployer, about 0.0006 ETH), multisig (needs 3 signer addresses),
   Android production, MoonPay, audit quotes.

## Scheduled tasks to recreate in the new session
The old session (session_017eN2w4c9iyGoLJRcqiLG7E) owns these; they fire there, not in a new session. Recreate them
in the new session, then disable the old ones (update_trigger enabled=false).
- Old trig_01D5tk9mkZCEhMB9sWaavoDx "Ecrin morning plan": cron `CRON_TZ=America/Toronto 46 7 * * *`, bound to the
  session. Prompt:
  > Morning plan time. Pull the Ecrin repo and read docs/plan/BACKLOG.md: its priority levels (P0 safety, P1 launch
  > blockers, P2 growth, P3 polish), timing facts, the owner's hours and dated items. Check what changed since
  > yesterday: App Store review status (asc-version workflow, check mode), open pull requests on
  > lecrabe5000-droid/Ecrin and Astra's fork, the latest iOS/Android builds, store reviews, crash reports, and
  > anything waiting on the owner. Update BACKLOG.md (mark done items, add new ones with a priority and dates,
  > re-rank if something changed) and push it. Choose today's work strictly by priority: any P0 first and drop the
  > rest if needed; then P1; then P2; P3 only when nothing above can move. Inside a level, first what unblocks
  > others, then quick wins. Say in one line why the top item is the top item. Send it as a timeline built around
  > the owner's hours (Eastern): 8–9 AM decisions and go/no-go for everything Claude needs approval on today, plus
  > quick setup tasks (ask all of today's approvals here so nothing waits); during the day only small owner tasks
  > (a quick phone test once a build lands, a yes/no, a screenshot) while Claude works and ships builds early;
  > 5–10 PM the owner's heavier work (long tests, store forms, reviewing a PR, Astra hand-offs; Astra's usage resets
  > around 10 PM). Only include what can actually move today; anything blocked shows what unblocks it and when.
  > Dated checks go on their date. Each block: time, priority, Claude or You, what done looks like, and how long.
  > About 2–3 hours of the owner's time in total. Short and concrete, nothing stalling. Send a push notification
  > with the first block, then wait for the owner's go before changing the wallet, the website or anything on
  > mainnet.
- (DONE Dec 21: all four complete; the pinned file is deleted.) Old trig_012f6s1UWoWL1KMxrphEoeq4 "Safe v2 live run, day 10": one-shot at 2026-12-21T05:30:00Z. Prompt:
  > Safe v2 live run, day 10 (old 3-day contracts pinned in app/deployments-evm-v2-live.js, networks sepolia,
  > hoodi, arbitrumSepolia, optimismSepolia): dispatch deploy-evm-v2 mode=live network=all on
  > lecrabe5000-droid/Ecrin, wait, read each network's output and report in plain words. On Dec 14 all four said
  > "Waiting: the rescue finishes in 166–167 h", so the rescue should now finish and each network should report
  > complete. If all four are complete, propose deleting app/deployments-evm-v2-live.js (ask the owner first).
- trig_012pF89WpxbBU1WxDf9GECmA (Chrome resubmit) is disabled and obsolete.

## Design partner: Astra
Astra (another AI) works on a fork, Technologies-Ecrin-Inc/Ecrin, and opens pull requests to lecrabe5000-droid/Ecrin
that only touch design/. To ship Astra's homepage work: fetch its branch from https://github.com/Technologies-Ecrin-Inc/Ecrin,
apply its design/website diff onto app/site
(`git diff HEAD...FETCH_HEAD -- design/website/site.js design/website/style.css > p.patch` then
`git apply -p3 --directory=app/site --3way p.patch`), keep the live image paths (/site/..., /preview/seat4/...) and
the one-gesture code, check every claim against the contracts, run tools/e2e live.js and steps.js, bump `?v=`, push.
Astra's usage resets around 10 PM Eastern.
