# Ecrin · Safe withdrawals on iPhone

**Cancel is the only filled action.** It opens Ecrin at the existing confirmation for the withdrawal shown. Tapping the rest of a two-withdrawal banner opens the Safe list. A ready withdrawal stays visible until it is cancelled, released or the system ends the activity.

[Build sheet and interaction notes](SPEC.md) · [English dark](en-dark.svg) · [English light](en-light.svg) · [Français sombre](fr-dark.svg) · [Français clair](fr-light.svg)

Each column shows the Lock Screen in three states, the compact and minimal Island, then all three expanded states. The Island keeps its system black background in both appearances. All transfers are illustrative.

| English · Dark | English · Light |
| --- | --- |
| ![English dark Lock Screen and Island](en-dark.svg) | ![English light Lock Screen and Island](en-light.svg) |

| Français · Sombre | Français · Clair |
| --- | --- |
| ![Écran verrouillé et Dynamic Island en mode sombre](fr-dark.svg) | ![Écran verrouillé et Dynamic Island en mode clair](fr-light.svg) |

## Review decisions

- The network badge, amount and abbreviated recipient identify the one withdrawal Cancel acts on. The second withdrawal contributes only to the count. No Wallet or Safe total appears.
- The line fills as the delay elapses. Amber means waiting. A green line and explicit release instruction distinguish eligibility from a completed transfer.
- The 18h 24m example shows the remaining Safe delay. [ActivityKit limits each activity to eight active hours](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities). The build sheet covers expiry and resuming.
- Static design references only. The SVGs use system font fallbacks. Final typography, Dynamic Type, system masks and deep links need verification in the iOS build.
