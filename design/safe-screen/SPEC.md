# Safe B · Build sheet

All geometry in points. In the SVG files, text y values are baselines. The examples show one scroll position. Preserve the existing scroll content and security behaviour.

## Frame and hero

- 390 × 844. Top safe area 47, navigation 44, bottom safe area 34. Read real device insets. Title centred x195, baseline 76. Back target at least 44 × 44. Outer margins 20, content width 350. Disclosure begins at y780 with text baseline 804. Keep the existing full on-chain warning below the content as well. Make room for wrapping above the actual bottom inset.
- Diamond centred at (195,234). Top y94, bottom y374, sides x76.42 and 313.58. Rim 2. Seven contours step out 9 vertically and 7.623 horizontally with 1 pt strokes. Fade their ends using the SVG mask. Use the demo’s exact outline and smaller solid polygon at (195,155), height 36. Retain the blue face in both themes.
- State, total and included networks share the x195 axis. Baselines 201, 244 and 270. The total is the existing all-network sum, including the current treatment of waiting funds. Names identify contributing Safes. No per-network balances in the hero. If they exceed 158 pt use the first fitting names and a localized +N, with the complete list in details and the accessibility label.
- Fit the formatted number as one unit within 204 pt. Measure after font loading at 32, then 30, 28, 26. Both seven-figure examples use **26 pt** for parity. Keep the currency mark, full cents and tabular digits. English $1,234,567.89 and French 1 234 567,89 $. Use nonbreaking spaces in French. For an even longer total or larger accessibility sizes, expand the hero area and let the total sit on an unobstructed full-width line over the face. Never compress glyphs, clip digits or abbreviate the value.
- Use the actual Safe status. A global freeze date is valid only when all shown Safes share it. If scope or times differ, name the affected networks and deadlines separately. Preserve pending items and any eligible controls during a freeze. Do not infer a security rating from the amount.

## Vertical layout

| State | First content y / height | Actions y | Rules y | Holdings heading baseline |
| --- | --- | --- | --- | --- |
| Waiting or ready | 395 / 164 | 579 | 648 | 754 |
| Two waiting | 386 and 516 / 120 each | 650 | 710 | Below fold |
| Frozen | 395 / 143 | 579 | 648 | 754 |
| Empty | 395 / 174 including deposit | — | 590 | 698 |
| Protected, large total | Actions first | 400 | 471 | 585 |

- Cards use x20, width 350, radius 18, 1 pt border, 18 horizontal padding. Pills are 48 high, radius 24. Protect more and Withdraw are 169 each with 12 gap. Preserve eligibility and stale-data handling from the wallet.
- Single card baselines from its top are +29 for network and timer, +62 for amount, +86 for destination and ready time. Cancel at x38, y+102, width 314. While waiting omit Release entirely, including from keyboard and accessibility order. Once eligible, use Cancel at x38 and Release at x202, width 150 each. Preserve the existing confirmation flows.
- Stack by earliest ready time, 10 gap. Compact waiting card uses those same three baselines plus ready time at +108. Cancel x238, y+49, width 114. Bind each button to its own withdrawal ID. Announce network, quantity and destination for each. For a long amount or translated time switch to the taller layout. Keep the list scrollable. A ready withdrawal uses the ready layout even in a mixed stack.
- **Rules** is an open 60 pt tap row with a single top hairline. Title x22 and summary x96 at +35, arrow x356–362. No box or cells. The sample Safes share a three-day delay and two trusted addresses. When rules differ use “Varies by network” / “Selon le réseau”. Use a second line at larger text sizes. The whole row opens the unchanged editor.
- Retain per-network detail, existing conditional v2 sections, history, address warnings and full audit warning below. Screen readers get the full address. Refresh timer text from the existing clock, without replaying entry motion or announcing every tick. No changes to delays, trusted addresses, freeze, guardian, cancellation or release conditions.

## Type and colour

IBM Plex Sans, size / weight. Total 32 / 500 or 26 / 500. Withdrawal 24 / 500 or 21 / 500 compact. Title and empty heading 20 / 600. Freeze 18 / 600. Rules and holdings 17 / 600. Timer 16 / 600. Buttons 16 / 500. State and network label 15 / 500. Details and warning 14 / 400. IBM Plex Mono 14 / 400 for address, first and last four 600. Tabular figures. Allow 1.15 line height for amounts and 1.35 for copy.

| Role | Dark | Light |
| --- | --- | --- |
| Page | #0A1545 → #050A1E | #F9F9FF → #F2F1ED |
| Card / hairline | #111F5C / #304077 | #FFFFFF / #D2D7E6 |
| Text / secondary | #FFFFFF / #C3CDF2 | #0A1545 / #485578 |
| Arrow | #A1BBFF | #1E3BFF |
| Waiting / ready | #FFCF85 / #76E6C0 | #894609 / #096246 |
| Frozen | #A7DCFF | #245599 |

Primary #3456FF → #1E3BFF with #FFFFFF text. Face #3456FF → #142E9A → #0A1545. Rim #DDEAFF → #5B84FF → #1E3BFF → #709EFF → #EFF6FF. Hero text #FFFFFF, networks #E5EBFF, waiting #FFE1AB, ready #B4FFDC, frozen #CDEFFF. Exact stop positions in the artboards.

## Motion

Keep the existing orbit. No new timer behaviour. All entry transforms use cubic-bezier(0.22, 1, 0.36, 1).

| Time | Layer | Motion |
| --- | --- | --- |
| 0 ms | Navigation, cards, Rules and disclosure | Final position, immediately available |
| 0–540 ms | Diamond, contours and mark | Scale 0.96 to 1 about centre, opacity 0.58 to 1 |
| 90–350 ms | State, total and networks | Translate Y +6 to 0, opacity 0.65 to 1 |
| Continuous | Existing perimeter light | Keep the demo’s 8,000 ms linear lap, four trailing strokes, 1,200 ms ease-out fade on entry and continuous phase across refreshes |

Keep quick press feedback at 120 ms. In production reuse the existing orbit component. The viewer illustrates it from a fixed phase for comparison. Static exports capture one instant. Reduce Motion renders the final frame with a stationary highlight. Composite the reveal with transform and opacity. Keep the gradient static. Profile the existing orbit separately against the 8.33 ms frame budget at 120 Hz.

## Review limits

The artboards are mockups. The viewer compares themes, languages and states without connecting to a wallet. Dimensions, text states, references and control counts were checked programmatically. Device typography, visual rendering and 120 Hz performance remain unverified.
