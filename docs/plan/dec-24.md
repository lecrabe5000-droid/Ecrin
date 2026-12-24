# Thursday Dec 24: multisig, Safe v2 phase 3, buying crypto

## 1. Multisig (P1)
**Why:** one key (the mainnet deployer) can stop new deposits on every network. It can't touch money or block a withdrawal.
Two of three signatures should be needed instead.

**Already built:** Actions → evm-pauser (evm/scripts/multisig.js). `multisig` creates a standard 2-of-3 Safe{Wallet} account with
the same address on every network; `propose` offers it the role; the multisig then accepts.

1. Owner: 3 signer addresses, on 3 separate devices, at least one a hardware wallet, one kept somewhere else. Their order sets
   the multisig's address, so it must be the same everywhere. Never one recovery phrase for two of them.
2. Owner: prove all 3 signers with two empty test transactions in the multisig (created on Base Dec 22), before it holds a role.
3. Owner: top up the deployer on Ethereum only, about 0.001 ETH (read Dec 22: the other seven have enough at current prices).
4. Claude, after a go per step: create it on one cheap network, propose, owner accepts (two signatures), check with `status`.
5. Then the other networks, Ethereum last. HyperEVM also has a fee role (`propose-fee`).
6. Update admin-keys.md and the Security page.
7. Sui: done Dec 8, both mainnet packages are immutable (sui-cap run 47970787684). admin-keys.md still says otherwise: fix with step 6.

## 2. Buying crypto (P2)
**Already built:** MoonPay buying and selling, in test mode. What's missing is a live account.

| | MoonPay | Transak | Banxa |
|---|---|---|---|
| Canada: buy | Interac, cards | Interac, cards | Interac, wires, cards |
| Canada: sell | Bank, PayPal or card listed; Interac is for buying only | not confirmed | Interac under $25,000 a day, EFT above |
| Quebec | Terms have Quebec clauses; availability not confirmed | not confirmed | not confirmed |
| Fees | "from 1%" by bank; cards not confirmed | not confirmed | not published as numbers |
| To go live | Company check, then live keys | Company check, then live keys | not confirmed |
| Work for us | none to little | about the same as MoonPay took | about the same as MoonPay took |

From the providers' own pages, read through search on Dec 22; each site still has to be checked directly.

**Recommendation:** start MoonPay's company check, since the work is done. Ask all three the same questions first:
Are Quebec residents covered, for buying and selling, and under whose licence? What does a customer pay in total by Interac and by
card? Is there a minimum volume or a setup fee? Is our role anything more than a link to your page?

**Coinbase added Dec 22 (owner prefers Transak or Coinbase).** From search summaries of their pages, not yet checked directly:
- Coinbase: says it is a restricted dealer in all provinces and territories, and a 2026 order says the same, so Quebec is likely
  covered; interim status after April 2026 not confirmed. Interac funds a Coinbase account; Interac in Onramp itself not confirmed.
  Fees listed: 2.5% credit card, 0.5% ACH; zero-fee USDC only for selected partners. Buying without an account (guest checkout)
  was due to end June 30, 2026, and its replacement is US only: people in Canada may need a Coinbase account. New integration.
- Transak: FINTRAC registered, cards and Interac in Canada (2024 announcement). Its own guide says Quebec needs an AMF licence and
  doesn't say Transak has one. Fees for Canada not found.
- Dec 22: Coinbase Business signup offers only Singapore and the USA (owner saw it). Whether a Canadian company can use the
  developer platform for Onramp is not confirmed, so Coinbase is parked.
- MoonPay is not an option for now (owner, Dec 22). This replaces the recommendation below.
- Transak company check sent Dec 22 (owner); waiting for their answer.
- Order now: Transak, then Banxa. Quebec and Canadian companies still to be confirmed with each.

Whether Ecrin itself needs a registration (AMF, FINTRAC) for this is a question for a lawyer.

## 3. Safe v2 phase 3 (P3)
Testnet screens in the app, then the rescue relay. Only after 1 is moving.
