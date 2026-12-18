# Safe Live Activity · Build sheet

## Reference sizes

Use the 393 × 852 pt iPhone geometry from [Apple’s Live Activities guidelines](https://developer.apple.com/design/human-interface-guidelines/live-activities). Each SVG sheet is 419 × 1336 with separate nested views at 1 SVG unit per pt. The sheet background and labels are review aids. iOS supplies the real surface bounds, hardware cutout and corner masks.

| Surface | Reference size in pt | Layout |
| --- | --- | --- |
| Lock Screen | 371 × 156 | 18 horizontal inset. Use the system container radius, illustrated at 24. |
| Expanded | 371 × 148 | 24 horizontal inset. Keep the camera area clear. Radius 40 in preview. |
| Compact | 52.33 × 36.67 per side | Centre a 21 pt tall diamond on the leading side and the remaining time on the trailing side. The 230 pt combined silhouette includes an illustrative sensor gap. |
| Minimal | 36.67 × 36.67 | Centre the 20 pt tall mark. No text, count or ring. Use the same mark in a reduced 28 × 28 slot. |

Both large views stay within 84–160 pt including padding. At 408 pt width, keep the insets and button size, grow the middle column and line. Centre neither the amount nor the address. Their leading edges stay aligned to support quick comparison.

### Lock Screen

Origin at the top left. Text y values are baselines. Diamond centre (27,23), height 19. Ecrin x43, beta disclosure ends at x353, both y29. USDC icon 32 at (18,48). Ethereum badge 18 at (39,66) with a 2 pt background moat. Amount (68,65), network (181,65), destination (68,86). Cancel frame (254,43), 99 × 46, radius 23. Timer (18,122). Track (18,133), 335 × 4, radius 2.

### Expanded Island

Use the expanded leading and trailing regions for the Ecrin signature and coin pair. Diamond centre (33,22), height 19. Ecrin (49,28). Coin (299,6), badge (320,24). Keep the central top region empty. In the bottom region put amount (24,66), network (131,66), destination (24,87), Cancel (249,47) at 99 × 46. Timer (24,116). Track (24,127), 323 × 4. Keep the system black surface in either appearance. Show the existing public beta warning on the Lock Screen and in the destination screen. The Island keeps only the essential transfer details.

### Type and adaptation

Use SF Pro with tabular digits for amount and time. Numbers below give size in pt / weight.

| Element | Style |
| --- | --- |
| Amount | 21 / 600 on Lock Screen, 20 / 600 expanded |
| Ecrin and Cancel | 16 / 600 |
| Timer or ready | 17 / 600, 15 / 600 for the two-item summary |
| Compact time | 13 / 600 |
| Network and disclosure | 13 / 500 and 13 / 400 |
| Recipient | 14 / 400, SF Mono for address. First and last four 600. |

Keep a minimum 44 × 44 target. At larger type or with longer amounts, let the text column take the logo space first, then move the network to the recipient line or use its badge with an accessible name. Use the shorter summary below. If content still cannot fit, show the count and timer with an Open Safe link instead of an ambiguous Cancel control. Never truncate an amount into a different value. Preserve the audit notice on the banner. Test the largest accessibility sizes in both languages.

## Colour

| Role | Dark | Light | Island |
| --- | --- | --- | --- |
| Surface | #0A1545 | #F2F1ED | #000000 |
| Primary | #FFFFFF | #0A1545 | #FFFFFF |
| Secondary | #C3CDF2 | #485578 | #C3CDF2 |
| Brand and informational | #A7DCFF | #245599 | #A7DCFF |
| Waiting | #FFCF85 | #894609 | #FFCF85 |
| Ready | #76E6C0 | #096246 | #76E6C0 |
| Track | #304077 | #D2D7E6 | #282C36 |

Cancel uses white text over #3456FF → #1E3BFF. Diamond core #5B84FF on dark, #1E3BFF on light. Use the existing USDC and Ethereum artwork from the [demo wallet](../../app/wallet-demo/demo.js). The sheets embed those vectors. Status always has a text equivalent.

## Timer and copy

| Situation | English | Français |
| --- | --- | --- |
| Waiting | 18h 24m left | Encore 18 h 24 min |
| Under an hour | 24m left | Encore 24 min |
| Final minute | Less than 1m left | Moins de 1 min |
| Two | 2 withdrawals · next in 18h 24m | 2 retraits · prochain dans 18 h 24 min |
| Narrow summary | 2 withdrawals · 18h 24m | 2 retraits · 18 h 24 min |
| Ready | Ready · Release in Ecrin | Prêt · Libérer dans Ecrin |
| Action | Cancel | Annuler |
| Compact | 18h24 → 24m → <1m → Ready | 18h24 → 24 min → <1 min → Prêt |
| Disclosure | Public beta · Code not audited | Bêta publique · Code non audité |

Use the Safe’s existing start and eligible timestamps. Show total hours and two minute digits when hours remain. Round positive time up to the next minute. Use nonbreaking spaces in French. In a reduced compact slot use whole hours rounded up, e.g. 19h, then whole minutes, then <1m. For more than 99 hours use a rounded-up day count (3d / 3j, as applicable). VoiceOver reads the full localized duration.

The bar measures elapsed delay. Clamp (now − start) / (eligible − start) to 0…1. The sample has 18 h 24 min remaining of 72 h, so 74.44% is filled. Never restart the bar when the activity restarts. Use a system date-driven timer and progress view. The minute strings are design targets. If the OS version only supports a live numeric timer, use its localized hour/minute/second format on the large surface and a fitting compact duration. Avoid per-minute pushes. [SwiftUI timer intervals](https://developer.apple.com/documentation/swiftui/text/init(timerinterval:pausetime:countsdown:showshours:))

## Interaction and lifecycle

1. **Waiting.** Cancel opens the existing in-app cancel step for the visible withdrawal by stable ID and network. Preserve normal unlock, confirmation, address checks and eligibility. Never sign or cancel from the banner. Body, compact and minimal taps open the relevant Safe detail.
2. **Two waiting.** Use one summary. Display the earliest eligible transfer with its amount, network, destination and clock. Tie-break by stable ID. The body opens the list. Cancel targets only the shown transfer. Recheck that exact ID before confirmation. If it disappeared, show its actual status. Never retarget a pending tap to the next transfer.
3. **Ready.** Only switch to green once the existing Safe logic confirms release eligibility. Tapping the body opens Ecrin for release. Keep Cancel only while permitted. At zero with unverified status, show “Check in Ecrin” / “Vérifier dans Ecrin” in informational blue. Do not infer release, bypass a freeze or display a negative timer.
4. **Cancelled or released.** Remove that item immediately on confirmation. If another remains, refresh the summary to that item. When none remain end the activity with immediate dismissal. Dismissing the activity has no effect on a withdrawal.
5. **Long waits.** [Apple limits active lifetime to eight hours](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities). The Island then disappears. A finished banner can remain for up to four more hours. Keep the original deadline in Ecrin. Allow the person to resume tracking from the Safe when they return. If an expired snapshot remains, use a time-independent “Check in Ecrin” state when a final update is available. Keep existing alerts independent. Never promise uninterrupted coverage or automatic relaunch.

## Privacy and accessibility

Display only the featured transfer amount, network, shortened recipient and timing. Never include balances, combined amounts or full addresses. Respect the system’s privacy redaction and the wallet’s hidden-amount preference. Hide amount and recipient together when required, and route to the authenticated Safe list if the item cannot be identified safely. For an identified item, label the link “Review cancellation of 850 USDC on Ethereum” / “Vérifier l’annulation de 850 USDC sur Ethereum”. Do not announce every timer change. Use native state transitions and honour Reduce Motion.
