# Ecrin · Home and the Safe jewel

Open [index.html](index.html) locally in the repository. The first menu selects the state. Change the balance or press + 0.01. The eye masks values. Scroll the holdings and return. The dock and rows are context for review. Only the tops of Home and Safe are proposed for implementation. Keep existing platform visibility, networks, account controls, asset rows, request rules, buttons and bottom bar.

| Home | Safe | Waiting |
|---|---|---|
| ![Home](screens/home.png) | ![Jewel](screens/normal.png) | ![Waiting](screens/waiting.png) |

## Layout

IBM Plex Sans, tabular figures. Use the current Ecrin radial light and #0C1A5A → #08134A → #071038 base. White primary, #C3CDF2 secondary. Light uses #F7F9FF, #0B1537 and #425472. Keep production action styles and bottom navigation. The study uses 20 px side insets, 16 at 360, and 44 px minimum targets. Keep the existing device safe area.

The Home amount is 62 px medium, 56 on compact widths, tracking −0.055 em. Measure before paint and shrink to fit the whole line. Cents are 72%, currency 86%. Use locale separators. The line is 2 px high and 64% wide with 2 px breaks. Use the existing diamond’s asset shares and colours. Samples are ETH #8C8CFF, USDC #2F8BFF, BTC #F7931A, SOL #C46BFF. Zero and hidden balances show a neutral rule. Wallet and Safe have a 1 × 32 px divider. The account dots remain conditional on multiple accounts. Keep the test network, visibility control and dismissible Next step.

After the amount scrolls past the fixed header, fade the compact amount in over 150 ms. Keep the eye accessible through the original account controls. Preserve the active account and scroll position. No animation on returning from privacy mode.

## Safe states

The [Ecrin SVG](jewel.svg) has no filters, embedded images, scripts or perpetual animation. Render at 91% of a 170 px square, 120 on short phones. The progress path is a separate 2 px stroke so updating it never redraws the stone. The balance remains selectable text outside the gem.

- [Normal](screens/normal.png) keeps the balance and the effective delay together. Show network-specific rules when delays differ.
- [Waiting](screens/waiting.png) fills the outline clockwise in #FFDA91. Compute elapsed time divided by the actual waiting interval. Clamp to 0–100%. The subline gives the amount and time remaining. The card shows seconds. This sample illustrates 24 hours.
- [Ready](screens/ready.png) uses a complete cool white edge (blue on light) and a single illuminated Release button. Protect and Withdraw become outlines. Eligibility never moves funds. Recheck the request on chain before enabling Release. Keep Cancel until release.
- [Just protected](screens/protected.png) reserves green for the shield and rim after confirmation, then reverts to normal using the existing receipt lifetime.
- [Frozen](screens/frozen.png) uses a lock and ice outline. Show the local unfreeze date and View rules. The date is illustrative and the rules destination is outside this study. Respect existing freeze and cancellation rules.
- [Several](screens/many.png) tracks the earliest active deadline. Each record retains its own timer and decision. Never infer eligibility for other requests.
- [Empty](screens/empty.png) shows a true zero, a pale jewel and Protect.
- [Loading](screens/loading.png) reserves the amount area without estimating a balance or running shimmer.
- [Unavailable](screens/unavailable.png) replaces the amount with Retry. Keep current timestamp and scope rules for cached values.

## Motion and checks

Opening digits rise 0.32 em over 340 ms with 16 ms stagger. Updates roll only changed positions over 200 ms. Both use cubic-bezier(.2,.75,.2,1). Match digits from the decimal separator and keep fixed advances. Never count through fabricated values. Interrupt on new data and stop while hidden. Press 85 ms, return 150 ms ease-out. Reduced motion sets the final value immediately and uses static press feedback. Sample data only. No wallet operations.

Review [short French long balance](screens/home-short-fr-light-long.png), [hidden](screens/home-short-hidden.png) and [large light](screens/home-430-light-six.png). The standalone preview uses CSS viewports 360 × 640, 360 × 780, 393 × 852 and 430 × 932. The keyboard study belongs to the companion security PR.

### Ecrin cut

The uninterrupted 9-unit rim, 6-unit inset bevel and 66 × 78 sapphire centre share a 180-unit viewBox. Keep the negative space open at small sizes. Use the two oblique side cuts to leave the centre face uninterrupted. No centre seam or looping light. A separate fine perimeter shows time.

Compare [Testnet](screens/home.png) and [Mainnet](screens/mainnet.png). The badge collapses when absent. The primary is white on navy and dark ink on light as in Backup. Checked 368 layouts across four viewports, English and French, light and dark, including hidden and four numeric presets for both Home variants and the resting Safe.

## What the app uses (owner's decisions, 23 Dec 2026)

- **Home top: used as designed**, with more open digits: letter-spacing -0.01em (not -0.055em), cents at 60%.
- **Safe: the jewel is not used.** The Safe keeps the outlined diamond it had in 0.30.179, with the number inside. Please start from that one.
- **Words screen** (design/security-settings): numbered 1 to 6 down the left and 7 to 12 down the right, larger words, Copy inside the card, "I wrote it down" as a full-width row.
