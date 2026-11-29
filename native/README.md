# Ecrin: the native iPhone and Android apps

The phone wallet (the same code as ecrinprotocol.app/wallet) wrapped as real apps with Capacitor. The wallet is
**bundled inside the app**: nothing is loaded from the website at run time, so a problem with the website can never
change the code that holds your keys. The app only talks to Ecrin's servers for prices, network access and alerts,
exactly like the website does.

Store listings, screenshots and the privacy and review answers are in `../store/`.

## Every change is built automatically

GitHub builds both apps whenever the wallet changes (Actions → **native**):

- **Android**: a debug APK under the run's *Artifacts* (`ecrin-android-debug`). Unzip it and open the `.apk` on an
  Android phone to install it (allow installs from your browser or Files when Android asks).
- **iPhone**: a simulator build, which proves the app compiles. Builds for the App Store are signed in Xcode.

## Build it yourself

Needs Node.js 22+. iPhone: a Mac with **Xcode**. Android: **Android Studio**.

```sh
cd extension && npm install && node build.mjs     # builds the phone wallet into app/wallet
cd ../native && npm install
npm run ios                                       # copies the wallet in, syncs, opens Xcode
npm run android                                   # same, opens Android Studio
```

After any change to the wallet: `cd extension && node build.mjs`, then `cd ../native && npm run sync`.
The apps take the wallet's version automatically (`sync-version.mjs`): 0.30.19 becomes version 0.30.19, build 3019.

## What's set up

| | iPhone | Android |
|---|---|---|
| App id | `app.ecrinprotocol.wallet` | `app.ecrinprotocol.wallet` |
| Name under the icon | Ecrin | Ecrin |
| Icon | White diamond on Ecrin blue (`brand/app-icon.svg`) | The same, as an adaptive icon |
| Launch screen | Plain Ecrin dark | Plain Ecrin dark, the icon in the system splash |
| Face ID / fingerprint | iOS Keychain, after Face ID or the passcode | Android Keystore, after the fingerprint or face |
| Camera | QR codes only (reason shown by iOS) | QR codes only |
| Orientation | Portrait | Portrait |
| Backups | The wallet's storage stays on the phone | Excluded from Google backup and device transfer |
| Encryption export | Standard only (`ITSAppUsesNonExemptEncryption` = NO) | n/a |

## Publishing

**iPhone (needs the Apple organisation account, which needs the D-U-N-S number):**

1. In Xcode, open `ios/App/App.xcodeproj` → target **App** → *Signing & Capabilities* → choose your team.
2. *Product → Archive*, then *Distribute App → App Store Connect → Upload*.
3. In App Store Connect: create the app (bundle id above), paste the listing from `../store/listing-en.md` and
   `listing-fr.md`, upload the screenshots from `../store/screenshots/ios-6.9/` and `ios-6.5/`, answer privacy from `../store/privacy.md`
   and paste the review notes from `../store/review-notes.md`. Submit.

**Android (a personal Google Play account works now; a company one needs the D-U-N-S number):**

1. In Android Studio: *Build → Generate Signed App Bundle* → create an upload key (keep it safe: losing it means
   asking Google to reset it) → `app-release.aab`.
2. In Play Console: create the app, fill the listing from `../store/`, upload the screenshots from
   `../store/screenshots/android/` and the feature graphic, answer *Data safety* from `../store/privacy.md`.
3. New personal accounts must run a closed test with 12 testers for 14 days before the public release.

## Known limits

- **Phone notifications** (money arriving, something leaving the Safe while the app is closed) use Web Push on the
  website, which apps can't use. In the app they need Apple and Google push keys: a follow-up.
- **WalletConnect** needs the app allowed on cloud.reown.com (project settings → allowed domains) if connecting to a
  site fails in the app.
- Face ID and fingerprint unlock have been built but not yet tried on a real device: test turning them on, unlocking,
  and turning them off before the first release.
