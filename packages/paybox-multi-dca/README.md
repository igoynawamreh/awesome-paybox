# PayBox Multi-Coin DCA

Buys a fixed USD amount of BTC, ETH, and SOL in a single run, funded
by USDC — one run each time you execute it (schedule it yourself with
cron, a CI job, etc. for recurring DCA).

## Setup

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

```
PAYBOX_API_KEY=...
PAYBOX_EVM_ADDRESS=0x...
PAYBOX_SOL_ADDRESS=...

DCA_BTC_USD=50
DCA_ETH_USD=40
DCA_SOL_USD=30
```

Set any amount to `0` to skip that coin for a given run.

## Run

```bash
pnpm start     # or: node index.js
```

`DRY_RUN=true` by default — the script only checks balances and prints
what it *would* buy. Set `DRY_RUN=false` in `.env` once you're ready,
run again, and confirm the prompt before anything is broadcast.

## ⚠️ Make sure USDC on each chain is sufficient

This is the most important thing to get right with this script:

- **BTC and ETH are bought on Ethereum**, funded by USDC that lives on
  Ethereum (`PAYBOX_EVM_ADDRESS`'s wallet).
- **SOL is bought on Solana**, funded by USDC that lives on Solana
  (`PAYBOX_SOL_ADDRESS`'s wallet).
- These are **two separate USDC balances** — USDC on one chain cannot
  fund a purchase on the other (no bridging in this script).

So before running with `DRY_RUN=false`:

```
Ethereum wallet USDC balance  ≥  DCA_BTC_USD + DCA_ETH_USD
Solana wallet USDC balance    ≥  DCA_SOL_USD
```

If a chain's USDC balance is too low, the script **skips every order
on that chain** for the run (rather than partially filling one and not
the other) and prints exactly how much is missing, e.g.:

```
Skipping BTC, ETH: need $90.00 USDC but only $62.30 available on this chain.
```

Top up the short chain's USDC (transfer, bridge, or buy via MoonPay),
then run again.

## Safety notes

- Buys move real funds. Always review the printed plan with
  `DRY_RUN=true` first.
- `SLIPPAGE_BPS` (default 150 = 1.5%) is your safety floor on execution
  price, not a recommendation — adjust to your risk tolerance.
- Run this on a schedule (cron, GitHub Actions, etc.) for recurring
  DCA — the script itself is a single one-shot run each time.

## Security

Keep your API key private and avoid committing secrets to version control.
