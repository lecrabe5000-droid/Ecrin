# Who controls what, and the path to nobody

Ecrin is self-custody: no key held by Ecrin can move anyone's money, start a withdrawal, change a Safe's rules
or skip a delay. Three powers exist outside the Safes themselves. This page lists each one, who holds it today
(test networks), and who must hold it before mainnet.

| Power | What it can do | What it can never do | Today (testnet) | Before mainnet |
|---|---|---|---|---|
| **Solana program upgrade authority** | Replace the program's code | (In principle anything: that is why it must not stay with one key) | One devnet key (`DEVNET_DEPLOYER_KEY`) | A **Squads** multisig (e.g. 2 of 3, keys on separate hardware wallets), then **removed** (program made immutable) after the audit and a quiet period |
| **Deposit brake** (Solana `config.authority`, EVM `pauser`) | Stop and restart **new deposits** | Touch withdrawals, cancels, rules, guardians, or any balance | The deployer key on each network | The same multisig (Squads on Solana, **Safe** on each EVM network) |
| **Sui package upgrade (UpgradeCap)** | Publish a new version of the Sui package | Change existing Safes' rules or balances by itself | The Sui testnet deployer | **Done Dec 8, 2026:** destroyed, both mainnet packages are immutable |

The Ethereum contract has **no upgrade path at all** (no proxy): what is deployed is final. A new version is a new
address.

## The deposit brake

One switch per network. It only stops money coming **in**; every way out keeps working, so it can never trap
funds:

| Paused? | Deposit / new Safe with money | Withdraw, cancel, rules, guardian |
|---|---|---|
| No | ✅ | ✅ |
| Yes | ❌ `DepositsPaused` | ✅ |

When to use it: a bug is suspected in deposits or accounting, a token behaves unexpectedly, or during an incident
while people withdraw. It is not a freeze: nobody can stop withdrawals.

Handover is two steps on both chains (the new holder must accept), so a typo can't lose the switch:

- Solana: `propose_config_authority(next)` by the current holder, then `accept_config_authority` signed by `next`.
- EVM: `proposePauser(next)`, then `acceptPauser()` from `next`.

## Mainnet today (early access)

| Network | Contract / package | Power | Held by |
|---|---|---|---|
| Optimism, BNB Chain, Polygon | `0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B` (current, same address on each) | Deposit brake (`pauser`), **on since Dec 28, 2026**: new deposits are paused | The mainnet deployer (`MAINNET_DEPLOYER_KEY`), one key |
| Base, Arbitrum | `0x32be8416aE857e7f4739F8D4a3c3643321C1eDEC` (current, same address on both) | Deposit brake (`pauser`), **on since Dec 28, 2026**: new deposits are paused | The mainnet deployer (`MAINNET_DEPLOYER_KEY`), one key |
| HyperEVM | `0xB4C707Cb1812Fc6C8D4d6c5847CA591b457A55D0` (current) | Deposit brake (`pauser`), **on since Dec 28, 2026**: new deposits are paused | The mainnet deployer (`MAINNET_DEPLOYER_KEY`), one key |
| Ethereum, Avalanche (current until Dec 30); Arbitrum, Optimism, Polygon, BNB Chain, Base (older, still reachable in Ecrin) | `0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2` (same address on each) | Deposit brake (`pauser`), **on since Dec 26, 2026**: new deposits are paused | The mainnet deployer, one key |
| HyperEVM (older, still reachable in Ecrin) | `0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B` | Deposit brake (`pauser`), **on since Dec 26, 2026** | The same mainnet deployer, one key |
| Sui | packages `0xf7596108666540ce411c4f50d077f395dfd267ba02c2af065f6e92ee3a0f8d55` (current) and `0xd22a40381899f83fdac18f34f1364815de3e9ee72841f921b0847ad488a94154` (older) | None: both UpgradeCaps were destroyed on Dec 8, 2026 | Nobody |
| Solana | not on mainnet yet: Actions → **deploy-solana-mainnet** (`status` shows the deployer and what it needs; `deploy` with `SOLANA` to confirm) | Upgrade authority and deposit brake | The Solana mainnet deployer (`SOL_MAINNET_DEPLOYER_KEY`), one key, until Squads |

Checked on the networks themselves on Dec 28, 2026. A 2 of 3 multisig exists and has been tried with two empty transactions on
Base; it holds no role yet.

Live state at any time: run the **evm-pauser** and **sui-cap** workflows with `status` (read only, no key used).

### Handover steps, as they will be run

**EVM brake → Safe multisig (once per network)**
1. In the Safe app (app.safe.global), create a Safe on that network: 2 of 3 owners, each owner a hardware wallet
   (or at least separate wallets kept in separate places). The same owners on every network.
2. Actions → **evm-pauser** → `propose`, pick the network, paste the Safe's address, type the network's name in
   capitals. The script refuses a plain key (no code at the address) and checks the deployer still holds the brake.
3. In the Safe app on that network: New transaction → Transaction builder → contract
   that network's current contract (table above) → method `acceptPauser` → two owners sign → execute.
4. Run evm-pauser `status`: that network's pauser now reads "a contract (multisig)".

**Sui UpgradeCap → destroyed (done Dec 8, 2026, both mainnet packages; again after any new package)**
- On Sui an upgrade can't safely fix anything (every published version stays callable on the same Safes), while it
  could add code that reaches into them. So the cap is a risk with no benefit: new features ship as new packages.
- Actions → **sui-cap** → network `mainnet` → `make-immutable` → type `IMMUTABLE`. It destroys the cap of every Ecrin
  package listed for that network (the current one and older ones). Irreversible by design.
- Alternative: `transfer` to a Sui multisig address (`sui keytool multi-sig-address`, 2 of 3) and type `TRANSFER`.
- Each new package (for example the one with the strict options) publishes with a new cap held by the deployer:
  run make-immutable again after each publish.

## Moving to multisigs (mainnet checklist)

1. **Create the multisigs**: Squads (Solana) and Safe (each EVM network), same signers, threshold 2 of 3.
   Signers on hardware wallets, held by different people or places. Write down who holds which.
2. **Deploy** from a fresh deployer key that has never touched the internet-facing machines.
3. **Solana program**: `solana program set-upgrade-authority <PROGRAM_ID> --new-upgrade-authority <SQUADS_VAULT> --skip-new-upgrade-authority-signer-check`
4. **Solana brake**: run `scripts/init-config.mjs` with the deployer, then `propose_config_authority(<SQUADS_VAULT>)`,
   then accept it through a Squads transaction.
5. **EVM brake** on each network: `proposePauser(<SAFE_ADDRESS>)`, then `acceptPauser()` through the Safe app.
6. **Check**: the program's upgrade authority, `config.authority` and each `pauser()` all show the multisigs.
   Publish the addresses on the Security page.
7. **Later**: after the audit and a quiet period on mainnet, make the Solana program immutable
   (`solana program set-upgrade-authority <PROGRAM_ID> --final`, through Squads). The brake can stay with the
   multisig: it can't take money.

## Launch scope

The Safe launches first on **Solana** and the Ethereum-style networks **Ethereum, Base, Arbitrum, Optimism and
Polygon** (one contract, the same code everywhere). BNB Chain and Avalanche follow when deployed. HyperEVM and
Robinhood Chain are wallet-only (send and receive), with no Safe, and are not part of the audit. Sui is a separate
contract, optional for the first audit round.
