# PayBox FCFS Giveaway

A first-come-first-served giveaway page: visitors register their
Solana wallet, a live countdown and progress bar show how much time
and quota is left, and when the timer runs out every registered
wallet is paid automatically in USDC on Solana.

## Setup

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

```
PAYBOX_API_KEY=...
PAYBOX_SOL_ADDRESS=...     # the host's wallet — this pays out rewards

MAX_WALLETS=100
TIMER_HOURS=24
REWARD_AMOUNT_USD=5.00
```

`PAYBOX_SOL_ADDRESS` needs enough USDC on Solana to cover
`MAX_WALLETS × REWARD_AMOUNT_USD` in the worst case (quota fully
filled).

## Run

```bash
pnpm start
```

Open `http://localhost:3000`. `DRY_RUN=true` by default — registration
and the countdown work normally, but when the timer ends, distribution
is only previewed (logged, nothing sent). Set `DRY_RUN=false` once
you're ready to run it for real.

## How timing works

- The countdown starts **the first time the server boots** and is
  persisted to `data/state.json` — restarting the server does **not**
  reset the timer.
- Once `MAX_WALLETS` is reached, the form closes ("quota full") but
  **distribution still waits for the timer to end** — quota filling up
  early doesn't trigger an early payout.
- When the timer ends, distribution is triggered automatically — by
  whichever happens first: a visitor loading the page (`GET
  /api/status`), or a background check that runs every 30 seconds.
  You don't need to be watching it for it to fire.
- Distribution only ever runs once (`state.distributed` guards it),
  even if multiple triggers overlap.

## Duplicate & quota protection

- A wallet address can only be registered once (`src/storage.js`
  rejects duplicates).
- Registration is rejected once `MAX_WALLETS` is reached or the timer
  has already ended.

## Safety notes

- **Test with `DRY_RUN=true` first** through a full cycle (set
  `TIMER_HOURS` to something short, like `0.02` ≈ 1 minute, register a
  couple of test wallets, and watch the console log when it "expires")
  before ever setting `DRY_RUN=false`.
- Distribution pays each wallet **one at a time**; if a payout to one
  wallet fails (e.g. insufficient balance partway through), the
  failure is recorded per-wallet in `distributionResults` — successful
  payouts before it are not rolled back, and you can see exactly which
  wallets still need a manual retry.
- Make sure `PAYBOX_SOL_ADDRESS` is funded with enough USDC **before**
  the timer ends — there's no mid-flight top-up handling.
- This pays automatically with no manual confirmation step, by design
  (that's the point of an FCFS giveaway with a fixed end time) — the
  real safety controls are `MAX_WALLETS` and `REWARD_AMOUNT_USD`
  capping your total possible payout, and `DRY_RUN` for testing first.

## Security

Keep your API key private and avoid committing secrets to version control.
