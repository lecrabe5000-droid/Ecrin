# Brief for Astra: in-app notifications

Read design/PRINCIPLES.md first. One pull request in `design/notifications/`.

**The idea.** A notification feels like part of the wallet: quiet, precise, reassuring. Inspired by the Dynamic Island, in
Ecrin's own look. The signature is one small diamond that changes state in place, so people recognise it as Ecrin.

## Where the wallet is now (Dec 26)
The wallet changed since the last round: draw over the current screens (`astra-current-screens.png`), not the old ones.
- A bar floats at the bottom of the main screens: Wallet, Safe, Explore. It always stays.
- The Safe is a card people choose themselves (colours, designs, art). Its thin edge fills while a withdrawal waits.
- On Home, a waiting withdrawal already shows as a small pill at the top, "0.3 ETH ready in 2d 23h", with Cancel.
  Start from that pill: a notice should grow out of it or sit in its place, never next to it.

## Design three levels
1. **Routine** (address copied, contact saved): a small floating pill, gone after about 2 seconds.
2. **Transaction** (sending, protecting, withdrawing): one notice that evolves in place. The diamond moves while the network
   works, then becomes a check once it's confirmed. A tap opens the details. It never becomes a second notice.
3. **Security** (a withdrawal you didn't start, a rule change): a banner that stays until it's dealt with, with Review and
   Cancel side by side.

## Exact words (English / French)
| Moment | English | French |
|---|---|---|
| Sent | 300 USDC sent | 300 USDC envoyés |
| Received | 700 SUI received | 700 SUI reçus |
| Protected | 300 SUI kept in your Safe | 300 SUI gardés dans votre Safe |
| Withdrawal starts | Withdrawal of 300 SUI started | Retrait de 300 SUI commencé |
| Can be released | 300 SUI ready to release | 300 SUI prêts à libérer |
| Cancelled | Withdrawal cancelled | Retrait annulé |
| Failed | Not sent. Nothing left your Wallet. | Non envoyé. Rien n'a quitté votre Wallet. |

With balances hidden, amounts disappear: show that version too.

## Rules
- Never interrupt typing, checking an address or confirming. Show the three answers: wait, move aside, collapse.
- Green only once the network has confirmed. Amber for attention, red for danger, as a dot or fine line, never a filled block.
- Never cover the main button, the amount, the address or the bottom bar.
- Swipe up to dismiss, except the security level. Every action also works with a tap.
- Several at once: show how they stack or queue.

## Motion
In about 280 ms, content about 180 ms, out about 220 ms. Give plain cubic-bezier values: spring curves written with `linear()`
don't draw on iPhone. Also give a still version for people who reduce motion.

## Deliver
- 390 × 844 mockups, plus 360 wide; English and French; the blue, dark and light themes (blue is the default).
- Over Home, Safe, Send (while typing) and the review screen.
- The transaction notice frame by frame: started, waiting, confirmed, failed.
- A build sheet with exact values, and a small HTML demo if you can.

Not in this round: sounds and a notification centre.
