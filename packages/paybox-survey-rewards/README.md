# PayBox Survey Rewards

A 5-question survey that pays each respondent a fixed reward — once
per survey completion, not per question — in USDC on Solana, as soon
as they submit.

## How it works

1. Respondent fills out 5 questions and enters their **Solana wallet
   address** at the end of the form (that's how the reward reaches
   them — no separate payment setup needed on their side).
2. On submit, the server saves the response, then pays the configured
   `REWARD_AMOUNT_USD` (in USDC) directly to that wallet on Solana.
3. Each wallet address can only be rewarded **once** for this survey —
   resubmitting with the same wallet is rejected.

## Setup

```bash
pnpm install     # or npm install / yarn install
cp .env.example .env
```

Fill in `.env`:

```
PAYBOX_API_KEY=...
PAYBOX_SOL_ADDRESS=...      # the survey owner's wallet — this pays out
REWARD_AMOUNT_USD=1.00
```

`PAYBOX_SOL_ADDRESS` needs enough USDC on Solana to cover every
respondent you expect (e.g. 1.00 USDC times expected number of
respondents).

## Run

```bash
pnpm start
```

Open `http://localhost:3000` in a browser to see the survey.

`DRY_RUN=true` by default — responses are saved and the form shows a
"preview" message, but no reward is actually paid. Set `DRY_RUN=false`
in `.env` once you're ready to pay real respondents.

## Data storage

Responses (including wallet addresses) are saved to
`data/responses.json` — a flat file, fine for testing or small-scale
use. This file is gitignored by default since it contains wallet
addresses. For any real deployment with meaningful traffic, swap this
for a proper database (the read/write logic is isolated in
`src/storage.js`, so that's the only file you'd need to change).

## Safety notes

- Test with `DRY_RUN=true` first, and check the console log plus
  `data/responses.json` to confirm everything records correctly before
  paying real money.
- One reward per wallet is enforced server-side (`src/storage.js`) —
  this is the main anti-abuse control; it doesn't stop someone from
  using a different wallet each time, so pair this with your own
  distribution controls (e.g. only sharing the survey link with a
  known, limited audience) if that matters for your use case.
- If a payout fails after the response is saved (e.g. insufficient
  USDC balance), the response stays recorded as unpaid — you'll need
  to top up `PAYBOX_SOL_ADDRESS` and retry that payout manually (or
  extend `server.js` with a retry endpoint).
- This pays automatically with no manual confirmation step, by
  design, since that's the point of the flow. Keep
  `REWARD_AMOUNT_USD` reasonable and monitor `PAYBOX_SOL_ADDRESS`'s
  balance so an unexpectedly high number of submissions can't drain it
  further than you're comfortable with.

## Security

Keep your API key private and avoid committing secrets to version control.
