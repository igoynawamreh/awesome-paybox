# PayBox Portfolio Rebalancer

Rebalances an EVM wallet (BTC as WBTC, ETH, USDC) and a Solana wallet
(SOL, USDC) **independently**, each against its own target allocation.

## Why per-chain targets

Portfolio targets are defined **per chain**, with each chain's allocation
summing to 100%.

This keeps rebalancing self-contained: USDC from a sale remains on the same
chain and can be used to buy underweight assets on that chain, eliminating
the need for bridging.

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

TARGET_BTC_PERCENT=50
TARGET_ETH_PERCENT=30
TARGET_EVM_USDC_PERCENT=20

TARGET_SOL_PERCENT=90
TARGET_SOL_USDC_PERCENT=10
```

`TARGET_BTC_PERCENT + TARGET_ETH_PERCENT + TARGET_EVM_USDC_PERCENT`
must sum to 100, and separately `TARGET_SOL_PERCENT +
TARGET_SOL_USDC_PERCENT` must also sum to 100 — each chain is
validated on its own.

## Run

```bash
pnpm start
```

`DRY_RUN=true` by default — prints the current allocation and planned
swaps for both chains without broadcasting anything. Set
`DRY_RUN=false` in `.env` once you're ready, run again, and confirm
the prompt before any swap fires.

## How it decides what to trade (per chain)

1. Fetches each wallet's holdings, priced in USD.
2. Compares each asset's current % of *that chain's* total to its
   target % (chains never share a total).
3. If drift exceeds `REBALANCE_THRESHOLD_PERCENT` (default 1%):
   - Overweight → sell the excess into that chain's USDC.
   - Underweight (not USDC) → buy more, funded from that chain's USDC.
4. USDC is the funding currency, never swapped into directly — if it's
   overweight, the excess funds buys; if underweight, other sells top
   it back up automatically.

## Safety notes

- Swaps move real funds. Always review the printed plan with
  `DRY_RUN=true` first.
- `REBALANCE_THRESHOLD_PERCENT` avoids fee-wasting swaps from small
  rounding/price noise.
- `SLIPPAGE_BPS` (default 150 = 1.5%) is your safety floor on
  execution price, not a recommendation.
- Each chain rebalances in isolation — there is intentionally no
  cross-chain bridging in this script.

## Security

Keep your API key private and avoid committing secrets to version control.
