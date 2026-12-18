# Safe B · Review set

The diamond answers “How much is in my Safe?” The first card answers “What’s about to leave, and where?” Each transfer owns its clock and its Cancel action. The Rules row opens the existing editor.

**[Open the animated comparison](index.html)** by downloading the HTML file and opening it locally. Pick a state, switch between English and French and replay the opening. Both themes appear together. Only the comparison controls are interactive. Amounts, addresses, times and networks are examples. The HTML loads IBM Plex from Google Fonts. GitHub previews may use fallback fonts.

[Build sheet and motion](SPEC.md) · 24 standalone 390 × 844 SVGs · 6 states × 2 languages × 2 themes

## One withdrawal pending

The timer and destination sit above one wide Cancel button. The date says when the withdrawal becomes ready, not when it will automatically leave.

| English · dark | English · light |
| --- | --- |
| ![pending en dark](B-pending-en-dark.svg) | ![pending en light](B-pending-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![pending fr dark](B-pending-fr-dark.svg) | ![pending fr light](B-pending-fr-light.svg) |

## Two withdrawals pending

Ethereum comes first because its wait ends first. The Base card has its own time, amount, destination and Cancel. Both controls fit above the disclosure.

| English · dark | English · light |
| --- | --- |
| ![two en dark](B-two-en-dark.svg) | ![two en light](B-two-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![two fr dark](B-two-fr-dark.svg) | ![two fr light](B-two-fr-light.svg) |

## Ready to release

The timer gives way to Ready. Release first appears here. Cancel stays available.

| English · dark | English · light |
| --- | --- |
| ![ready en dark](B-ready-en-dark.svg) | ![ready en light](B-ready-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![ready fr dark](B-ready-fr-dark.svg) | ![ready fr light](B-ready-fr-light.svg) |

## Protected · seven-figure total

The balance keeps every digit at 26 pt. The holdings below are grouped by asset across networks.

| English · dark | English · light |
| --- | --- |
| ![large en dark](B-large-en-dark.svg) | ![large en light](B-large-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![large fr dark](B-large-fr-dark.svg) | ![large fr light](B-large-fr-light.svg) |

## Frozen

This example has the same freeze deadline on all three networks. The state gives the end time and the card explains its scope.

| English · dark | English · light |
| --- | --- |
| ![frozen en dark](B-frozen-en-dark.svg) | ![frozen en light](B-frozen-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![frozen fr dark](B-frozen-fr-dark.svg) | ![frozen fr light](B-frozen-fr-light.svg) |

## Empty

An existing Safe with a zero balance gets a first deposit action. A person without a Safe still follows the existing setup flow.

| English · dark | English · light |
| --- | --- |
| ![empty en dark](B-empty-en-dark.svg) | ![empty en light](B-empty-en-light.svg) |

| Français · sombre | Français · clair |
| --- | --- |
| ![empty fr dark](B-empty-fr-dark.svg) | ![empty fr light](B-empty-fr-light.svg) |

## What changed and why

The original review used the [demo bundle](../../app/wallet-demo/demo.js) and [stylesheet](../../app/wallet-demo/wallet.css). It was a source review. The live demo did not load in the web reader.

1. A tall standalone hero pushed Cancel down. The balance now sits inside the diamond and withdrawals come before actions and Rules.
2. Three representations of time competed. One timer per withdrawal carries the information. The existing orbit stays independent of time remaining.
3. A share-based grade could sound like a security assessment. The label now reports the actual state.
4. Three fixed columns squeezed longer French labels. One open row has a short summary and a single arrow.
5. An aggregate balance needs a visible scope. The networks sit beneath the amount, with details further down. A network named on a withdrawal describes that withdrawal only.
