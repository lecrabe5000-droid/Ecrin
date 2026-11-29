# Privacy answers for the stores

These match the privacy policy at https://ecrinprotocol.app/privacy/ (updated November 29, 2026). If the app starts
collecting anything new, update the policy and these answers together.

What the app itself keeps on Ecrin's servers is small: **only if someone turns on alerts**, their email (after they
confirm it) or Telegram chat ID, the public Safe address they follow, and their language. Everything else (the
encrypted recovery phrase, settings, address names) stays on the phone. Blockchain servers, price feeds and swap
providers see requests as they're made, but Ecrin doesn't store them; the stores don't count that as "collected".

---

## App Store Connect → App Privacy

**Privacy policy URL:** `https://ecrinprotocol.app/privacy/`

**Do you or your third-party partners collect data from this app?** Yes.

Then declare exactly these three data types. For **each** one, answer:
- Used for: **App Functionality** only.
- Linked to the user's identity: **Yes** (it's tied to the Safe address they follow).
- Used for tracking: **No**.

| Category | Data type | Why |
|---|---|---|
| Contact Info | **Email Address** | Optional email alerts when something leaves the Safe (only after the person confirms). |
| Contact Info | **Other User Contact Info** | Optional Telegram alerts: the Telegram chat ID. |
| Financial Info | **Other Financial Info** | The public Safe address followed by the alerts. |

Everything else: **not collected** (no name, phone, physical address, location, contacts, photos, browsing or search
history, purchases, usage data, diagnostics, identifiers, health, or sensitive info).

The resulting label should read: *Data Linked to You: Contact Info, Financial Info*. *Data Used to Track You: none.*

## App Store Connect → other questions

- **Export compliance (encryption):** the app uses only standard encryption (AES-GCM, PBKDF2, the system's HTTPS),
  which is exempt. `ITSAppUsesNonExemptEncryption` is already set to NO in the app, so App Store Connect won't ask.
- **Age rating questionnaire:** answer **None** to every content question (no violence, gambling, contests, mature
  themes…), **No** to unrestricted web access (links open in Safari, outside the app), **No** to user-generated
  content and messaging. The app is a wallet, not a gambling or trading-on-margin app.
- **Content rights:** the app shows no third-party content except coin logos and public network names.

---

## Google Play Console → App content → Data safety

**Does your app collect or share any of the required user data types?** Yes.
**Is all of the user data collected by your app encrypted in transit?** Yes.
**Do you provide a way for users to request that their data is deleted?** Yes (unsubscribe links, /stop, the Turn off
button, or a request through the Support page).

Collected (not shared), **optional**, for **App functionality** only:

| Category | Data type |
|---|---|
| Personal info | **Email address** |
| Personal info | **Other info** (Telegram chat ID) |
| Financial info | **Other financial info** (the public Safe address alerts follow) |

Not collected: location, contacts, photos and videos, audio, files, calendar, messages, health, app activity, web
browsing, app info and performance, device or other IDs.

**Shared with third parties:** No. (Cloudflare, Resend and Telegram only process data on Ecrin's behalf to deliver the
alerts, which Google counts as service providers, not sharing.)

## Google Play Console → App content → other declarations

- **Privacy policy:** `https://ecrinprotocol.app/privacy/`
- **Ads:** No ads.
- **App access:** no login. Everything can be reviewed without an account (see the review notes).
- **Target audience:** 18 and over.
- **Financial features:** declare **Cryptocurrency wallet (non-custodial)**. Ecrin doesn't hold users' funds, isn't an
  exchange, and doesn't offer loans or margin trading. Buying with a card goes to MoonPay, a licensed provider.
- **Government apps, news, health, COVID:** not applicable.
