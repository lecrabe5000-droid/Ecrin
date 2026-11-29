# Notes for the reviewers

Paste the block below into **App Store Connect → App Review Information → Notes** and into **Play Console → App
content → App access** (choose "All functionality is available without special access", then add these notes).

Contact for the reviewer: put your own name, phone and email in App Store Connect's review contact fields (they are
not shown publicly).

---

```
Ecrin is a non-custodial (self-custody) crypto wallet. The user's recovery phrase is created on the device, encrypted
with their password, and never leaves the device. Ecrin has no accounts and cannot access or move user funds.

What makes it different is the Safe: a smart contract on the blockchain that makes every withdrawal wait for a delay
the user chooses (24 or 72 hours), which they can cancel at any time. It protects against stolen keys, phishing and
impulsive decisions.

No login is needed. To review:
1. Open the app and go through the short welcome, then tap "Create a new wallet", choose a password and write down
   the 12 words (or tap "I have a recovery phrase" to import one).
2. The app starts on test networks (shown by the TESTNET badge): no real money is involved. On the Solana network,
   use "Get free test SOL" on the Receive screen to receive free test coins.
3. Tap Protect → Open my Safe, then move some test coins into the Safe.
4. Open the Safe and start a withdrawal: it shows a countdown. Tap Cancel: the coins stay in the Safe.
5. Send, Receive and the network list work the same way on every network.

Swaps run only on mainnet (Settings → Networks → Mainnet) and need real coins, so they can't be tried with test coins.
Buying with a card opens MoonPay, a licensed third-party provider; the app never handles payments or card data.

The camera is used only to scan QR codes. Face ID is optional and only unlocks the wallet on the device.

The app does not mine cryptocurrency, does not offer an exchange, ICOs, lending or margin trading, and does not
take custody of funds. Swaps are executed by decentralized protocols (Jupiter, LI.FI) and signed by the user; a 0.875%
fee is shown before every swap.

Website: https://ecrinprotocol.app  ·  Privacy: https://ecrinprotocol.app/privacy/  ·  Support: https://ecrinprotocol.app/support/
```

---

## Things Apple sometimes asks about crypto wallets

- **Guideline 3.1.5(i)** (wallets must be published by an organisation): this is why the Apple account must be an
  organisation account (with the D-U-N-S number), not an individual one.
- **Guideline 3.1.1** (in-app purchases): the app sells nothing. Card purchases of crypto go to MoonPay in the browser,
  which is allowed for cryptocurrency.
- **Guideline 4.2** (minimum functionality): the wallet is bundled in the app (no website in a frame), with native
  Face ID and the camera.
- If a reviewer can't find something, reply in Resolution Center with the steps above. Most first-time wallet reviews
  are approved after one round of questions.
