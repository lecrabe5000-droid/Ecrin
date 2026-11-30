# Ecrin in the App Store and Google Play

Everything the store forms ask for, ready to paste. The apps themselves are in `../native/` (see its README to build
and upload them).

| File | What it's for |
|---|---|
| `listing-en.md`, `listing-fr.md` | Name, subtitle, keywords, promotional text, descriptions (App Store and Play), all within limits |
| `privacy.md` | App Store privacy labels, Play Data safety, export compliance, age rating, financial-features declaration |
| `review-notes.md` | The note for the reviewers, and answers to what Apple usually asks crypto wallets |
| `screenshots/ios-6.9/` | App Store, 6.9" iPhone (1320×2868), English and French, seven each |
| `screenshots/ios-6.5/` | App Store, 6.5" iPhone (1284×2778), the same |
| `screenshots/android/` | Google Play phone (1080×1920), the same |
| `graphics/` | Play feature graphic (1024×500, EN and FR) and the 512 px store icon |

## The day the D-U-N-S number arrives

1. **Apple Developer**: enroll as an **organisation** at developer.apple.com (needs the D-U-N-S number, the legal company
   name and a website on the company's domain: ecrinprotocol.app). Apple verifies it in a few days. $99 a year.
2. **App Store Connect → My Apps → New App**: platform iOS, name *Ecrin Wallet*, primary language English (U.S.), bundle
   id `app.ecrinprotocol.wallet`, SKU `ecrin-wallet`. Category **Finance**, secondary **Utilities**.
3. Upload the build from Xcode (see `../native/README.md`), fill the listing, screenshots, privacy and review notes
   from this folder, set the price to Free, and submit.
4. **Google Play**: a company account needs the D-U-N-S number too; a personal account works today but must run a
   closed test with 12 testers for 14 days first. Fill the listing, Data safety and declarations from this folder.

Support URL: `https://ecrinprotocol.app/support/` · Marketing URL: `https://ecrinprotocol.app` ·
Privacy URL: `https://ecrinprotocol.app/privacy/`

## Redoing the screenshots

The screens come from the demo wallet (pretend balances) and the welcome tour, captured at iPhone resolution and framed
with a caption. If the app's look changes, they should be captured again so the store never shows an old design.
