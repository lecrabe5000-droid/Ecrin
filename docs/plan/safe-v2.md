# Ecrin Safe v2: the seven phases

From the owner's plan "Ecrin Safe v2: full build plan" (Dec 7, 2026; kept in the owner's Claude docs, with "Safe v2: design
for review", "Safe v2 phase 1: the contract" and "Safe v2 app screens (phase 3)"). Each phase opens only when the gate before
it is passed. Status checked against the code on Dec 27, 2026.

| Phase | What the plan says | Gate | Status |
| --- | --- | --- | --- |
| 1. Contract, Ethereum-style networks | Heir, watcher and agent | Every rule and attack test passes | Done, with the rescue key and commitments added. The agent was moved to a later version. |
| 2. Testnet | On the test networks, with live runs | Live runs pass | Done: Sepolia, Hoodi, Base, Arbitrum, Optimism. The 10-day run ended Dec 21 on the four networks it covered. |
| 3. App screens | Upgrade, watcher, lost access, agent; app and demo; EN + FR | Screens clean on every size | Built (Testnet mode, 0.30.213): watcher invite link, the amount from which the watcher is alerted, every coin and plain rule names for the watcher, and the whole thing in the demo wallet. Left: the owner's phone test (commitments, a guardian approving a loosening). |
| 4. Alerts and AI helper | New events, reminders, heads-up line, scam check | Alert tests pass; warnings show without the AI | Built (0.30.226): the new events alert the owner, watcher and heir; reminders on every channel ("Still here?" 30, 7 and 1 days before; a claim every 7 days and on its last day; the heir once it is ready); the heads-up line on waiting withdrawals and in their alerts; the scam check, all on the device, no AI in this first version. |
| 5. Mainnet, for the owner's testing | A suggested maximum of $500 in the Safe while the code isn't audited (the owner's choice, Dec 29: the app suggests it, nothing is blocked) | The owner's OK before each deploy | Contract ready and tested here: the watcher's 30 days no longer start over when the same watcher is named again, and the rule checks sit in a read-only library (`SafeRules`) to stay under the size limit. The app shows the suggestion from 0.30.227. Next: main networks, each with the owner's OK, after the guardian and watcher tests. |
| 6. Other networks and the quantum-ready key | Tron, Solana, Sui, Bitcoin, XRP | The same tests pass on each | Rescue key done on Ethereum-style networks. The other networks don't have the v2 roles yet. |
| 7. Audit, then promotion | Outside audit of v2, the suggested maximum removed, then the launch | | Not started. The email to the firms is ready. |

What the plan needs from the owner: an AI service key (phase 4, saved as a secret, never in chat), network fees and a yes before
each mainnet deploy (phases 5 and 6), the choice of an audit firm (phase 7).
