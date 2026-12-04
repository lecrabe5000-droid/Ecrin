# Ecrin — notes for Claude

Ecrin is a self-custody wallet (Chrome extension, iPhone and Android apps, web wallet at ecrinprotocol.app/wallet)
with an on-chain **Safe**: money in the Safe can only leave after a waiting time, and any withdrawal can be cancelled.
Tone: supportive and calm, never preachy.

## How we work
- **Plan before code.** For any wallet or site change, first show a clear before/after plan (pictures or mockups
  for visual changes, with options). Edit only after the owner confirms.
- Keep answers short and plain. The owner reads on a phone and often has little usage budget left.
- Send a push notification when a build is ready to test.
- Ask before anything on mainnet (deploys, upgrades, funds). Mainnet keys are secrets.

## Never
- Paste secrets (keys, tokens, passwords, service-account JSON) in chat, commits or GitHub.
  Ask for credentials through the secure credential form.
- Put the owner's name, email or personal info in commits or external requests. No AI model ids in commits.
- Name casino or gambling brands anywhere.
- Remove "not audited" from user-facing text, or claim the code is audited.
- Bring back warnings that were removed on purpose.

## Repo map
- `extension/` — the wallet (one codebase for every platform). Main logic in `extension/src/popup.js`,
  styles in `extension/popup.css`, translations in `extension/src/i18n.js`, native bridge in `extension/src/web-shim.js`.
- `native/` — Capacitor 8 iOS/Android app shell (`native/ios/App/App/*.swift`, `capacitor.config.json`).
- `app/` — website, protocol app and the built web wallet (`app/wallet`, `app/wallet-demo`, `app/sw.js`).
- `worker/` — Cloudflare worker (`/api/*`: prices, coin search/chart, push via FCM, bridge, buy).
- `programs/` (Solana), `evm/`, `sui/` — the Safe contracts.
- `.github/workflows/` — ios-release (TestFlight), ios-sim (simulator screenshots), asc-status, asc-submit,
  android-release (signed .aab), security.

## Release routine (wallet changes)
1. Bump `extension/manifest.json` version (0.30.x) and the cache name `ecrin-vNNN` in `app/sw.js`.
2. `cd native && node sync-version.mjs`
3. `cd extension && node build.mjs` — then check `node build.mjs 2>&1 | grep -c "✘"` prints 0.
   (`grep -c` exits 1 on zero matches: don't chain the commit after it with `&&`.)
4. `cd extension && npm test` — must print `6 passed, 0 failed`.
5. Stage only: `extension app/downloads app/sw.js app/wallet app/wallet-demo native` (plus any other files you changed).
6. Commit, then `git pull --no-rebase -q && git push -q`. Pushing to `main` deploys ecrinprotocol.app and the worker.
7. TestFlight: `gh api -X POST repos/lecrabe5000-droid/Solana-Vault/actions/workflows/ios-release.yml/dispatches -f ref=main`
   A failed npm install (EIDLETIMEOUT) or runner loss is a flake: re-run once.
8. App Store submission: `asc-submit` workflow (`mode=submit`, `build=<number>`).

## Tools and testing
- GitHub: use `gh api` (REST). GraphQL / `gh pr` porcelain is refused.
- UI checks: Playwright with route interception, serving `app/` at https://site.test (wallet demo at
  `/wallet-demo/`), phone viewport, dark and light themes. Look at every screenshot before sending it.
- The demo uses fake prices; real prices only on device.

## Style of the wallet
- Calm and high-end: deep blue gradient, glass cards with thin light edges, blues and silver (no loud colors),
  Geist / system fonts, small pills, the diamond (gem) as the brand mark. Minimal, thin-line icons.
- Every theme (dark, light, Ecrin) must look right. Text must fit its box at 360px width.
- Haptics and gentle motion on key moments; respect reduced motion.

## Where we are (update this at the end of each session)
- Wallet 0.30.64 (network badge on searched coins); 0.30.63 (coin search ranked by 24h volume then market cap, both shown); 0.30.62 (coin picker keeps full height while typing); 0.30.61: refined Safe screen (diamond frame, countdown light, leaving card), iOS keyboard bar and launch
  flash removed, iOS 26 status-bar fade off, Swap is one screen for every coin and network (Solana-only link gone),
  swap from a coin presets it as "You get", mainnet Safe alerts. Site pages restyled in the landing's night look (`app/night.css`); the old "full tour" pages are
  removed (/tour, /classic.html, /fr/visite redirect to the main page; the landing's reading list lives in `app/preview/read.html`).
- Push alerts follow the early-access mainnet Safes too (worker watches EVM_MAIN contracts, read only).
- Google Play: signed .aab from the android-release workflow; owner is finishing the Play Console checklist.
- Chrome Web Store: owner uploads the zip from `app/downloads` (API publishing not set up yet).
- Worker: coin search (CoinGecko with `COINGECKO_KEY`, then LI.FI, then DexScreener), `/api/coin-chart`, FCM push.
- Cloudflare API token saved as a network secret for api.cloudflare.com (first check: `/client/v4/user/tokens/verify`).
- MoonPay: waiting on live keys (`MOONPAY_PK`, `MOONPAY_SECRET_KEY` in Cloudflare).
- On hold until the owner says go: staking on mainnet, activating all Safes on mainnet, cheaper audit options.
- Next, in this order: (0) website restyle in the landing page's style (plan + mockups first), (1) Google Play + Chrome Web Store API publishing, (2) a clear plan for Ecrin
  (goals, launch, growth), (3) connecting with people in crypto (a marketer pitched a "Second Chance" campaign:
  judge any offer on concrete deliverables, price, proof; never pay fully upfront; keep claims honest, "not audited"),
  (4) wallet edits, each with a before/after plan first.
