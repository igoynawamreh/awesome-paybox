# PayBox CLI

A stylish terminal dashboard for PayBox's core features: connected
wallets, portfolio, and payments — no browser needed.

## Setup

```bash
pnpm install     # or npm install / yarn install
cp .env.example .env
```

Fill in `.env`:

```
PAYBOX_API_KEY=...
```

## Run

```bash
pnpm start
```

You'll get a gradient ASCII banner, then an interactive menu (use
arrow keys + Enter):

- 🔑 **View Connected Wallets** — lists every wallet granted to your
  API key, in a clean table.
- 💰 **Check Portfolio** — fetches and totals balances across every
  connected wallet, with a spinner while loading.
- 💸 **Send a Payment** — pick a wallet, enter an amount + recipient,
  review the summary, confirm, and watch it broadcast live.
- 🚪 **Exit** — a small goodbye banner.

`DRY_RUN=true` by default — "Send a Payment" walks through the full
flow but stops before broadcasting, showing exactly what would be
sent. Set `DRY_RUN=false` in `.env` once you're ready to send for
real.

## Safety notes

- Test the full "Send a Payment" flow with `DRY_RUN=true` first.
- Every send requires an explicit confirmation prompt before
  broadcasting — nothing goes out just from filling in the form.
- This sends USDC only, on whichever chain (Ethereum or Solana) your
  selected wallet is on — no cross-chain bridging.

## Security

Keep your API key private and avoid committing secrets to version control.
