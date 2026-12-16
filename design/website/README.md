# Ecrin homepage concept

Open index.html in a browser from the repository checkout. Open mobile.html to try the same page in a 390 × 844 viewport. Use FR or EN to switch languages. No build step is needed. The typefaces load from the existing app/fonts folder.

## Review path

1. Start at the blue Safe and use the diamond button to open the platform picker.
2. Scroll through the four chapters of the dark scene, or select a chapter directly. Short viewports and reduced motion use the controls without pinning the scene.
3. Scroll through Wallet, Safe and Activity or tap their names. The handset itself is passive. Try the Safe jumps to a separate simulated withdrawal with a countdown, confirmation and replay.
4. Scroll or select 24 hours, 3 days and 7 days. The dial measures days out of a week. In Protection, compare lowering and raising a limit, then try the delay, trusted address, freeze, guardian and alert examples.

The demo uses fictional values. No wallet connection, signatures, transactions or storage. Links outside the prototype lead to real destinations. The rescue key is in testing. Public beta · Code not audited.

## Handoff

Keep the first screen readable independently of motion. Preserve reduced motion, manual story controls, the trusted-address exception and the distinction between cancelling a waiting withdrawal and reversing a completed transfer. The handset belongs in the gallery. The outer viewport in mobile.html is only for review.

style.css contains the responsive dimensions and timing. site.js pairs English and French strings with each interaction. coins.js contains inline icons from the wallet.

## Media provenance

The hero uses the original 1440 px frame 86. The scroll sequence uses 960 px frames 0 through 100 throughout, with stops at 0, 50, 86 and 100. Playback follows scrolling or chapter selection only. The time and testnet sections reuse stills 220 and 100 as illustrations. The film captions explain an example, not a transaction receipt.

The iPhone bezel and Dynamic Island surround genuine captures. The gallery uses the English and French demo captures 1-home2 and 2-activity in store/screenshots/ios-6.9. CSS frames the original screens without the surrounding store headlines. The founder supplied safe.jpg showing an open Safe. It is in English in both locales until a matching French capture is available. Treat these as separate examples, not a continuous account history.

The three screens move together behind one fixed bezel over 920 ms. Their selector follows over 780 ms. The gallery uses 225svh of scroll travel. The delay and protection examples use 118svh and 305svh respectively. All controls work without animation.
