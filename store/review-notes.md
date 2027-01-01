# Notes for the reviewers

Paste the block below into **App Store Connect → App Review Information → Notes** and into **Play Console → App
content → App access** (choose "All functionality is available without special access", then add these notes).

Contact for the reviewer: put your own name, phone and email in App Store Connect's review contact fields (they are
not shown publicly).

---

```
Ecrin is a non-custodial (self-custody) crypto wallet, published by Technologies Ecrin Inc. The recovery phrase is
created on the device, encrypted with the user's password, and never leaves it. Ecrin has no accounts and cannot
access or move anyone's funds.

What makes it different is the Safe: a smart contract on the blockchain that makes every withdrawal wait for a delay
the user chooses (24 hours to 31 days). The user can cancel during the whole wait. It protects against stolen keys,
phishing and impulsive decisions.

No login is needed. To review:
1. Open the app, tap "Create a new wallet", choose a password and write down the 12 words (or tap "I have a recovery
   phrase" to import one).
2. Receive shows the wallet's address and QR code on each network. Send checks the address and shows the network fee
   before confirming.
3. Safe > Open my Safe: choose a delay, then move coins in with Protect. Withdraw starts the countdown; Cancel keeps
   the coins in the Safe.

The app works with real networks only, so opening a Safe and sending need a small amount of real cryptocurrency.
New Safe deposits are open on Ethereum, Base, Arbitrum, Optimism, BNB Chain, Polygon, HyperEVM and Avalanche.
If you would like a screen recording of the whole Safe flow (open, protect, withdraw, cancel), we can send one.

Changes since 0.30.110 was reviewed: the description no longer calls the app a beta, and no longer mentions
purchases or swaps, which this version does not have.

This version has no purchase, sale, swap or exchange of cryptocurrency. It does not mine, offer ICOs, lending or
margin trading, and does not take custody of funds.

The camera is used only to scan QR codes. Face ID is optional and only unlocks the wallet on the device.

Website: https://ecrinprotocol.app  ·  Privacy: https://ecrinprotocol.app/privacy/  ·  Support: https://ecrinprotocol.app/support/
```

---

## Things Apple sometimes asks about crypto wallets

- **Guideline 3.1.5(i)** (wallets must be published by an organisation): this is why the Apple account must be an
  organisation account (with the D-U-N-S number), not an individual one.
- **Guideline 3.1.1** (in-app purchases): the app sells nothing, and card purchases of crypto aren't available in this version.
- **Guideline 4.2** (minimum functionality): the wallet is bundled in the app (no website in a frame), with native
  Face ID and the camera.
- If a reviewer can't find something, reply in Resolution Center with the steps above. Most first-time wallet reviews
  are approved after one round of questions.
