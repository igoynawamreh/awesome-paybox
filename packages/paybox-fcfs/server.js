import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import { PayboxClient } from '@paybox-sh/sdk';
import { loadState, registerWallet, markDistributed } from './src/storage.js';
import { distributeRewards } from './src/reward.js';

loadEnvFile('.env');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in .env`);
  return value;
}

function loadConfig() {
  const apiKey = requireEnv('PAYBOX_API_KEY');
  const solAddress = requireEnv('PAYBOX_SOL_ADDRESS');
  const maxWallets = Number(process.env.MAX_WALLETS ?? 100);
  const timerHours = Number(process.env.TIMER_HOURS ?? 24);
  const rewardAmountUsd = Number(process.env.REWARD_AMOUNT_USD ?? '5.00');
  const port = Number(process.env.PORT ?? 3000);
  const dryRun = (process.env.DRY_RUN ?? 'true').trim().toLowerCase() !== 'false';

  if (!Number.isInteger(maxWallets) || maxWallets <= 0) {
    throw new Error('MAX_WALLETS must be a positive integer');
  }
  if (Number.isNaN(timerHours) || timerHours <= 0) {
    throw new Error('TIMER_HOURS must be a positive number');
  }
  if (Number.isNaN(rewardAmountUsd) || rewardAmountUsd <= 0) {
    throw new Error('REWARD_AMOUNT_USD must be a positive number');
  }

  return { apiKey, solAddress, maxWallets, timerHours, rewardAmountUsd, port, dryRun };
}

function isValidSolanaAddress(address) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address ?? '');
}

const config = loadConfig();
const paybox = PayboxClient.fromConfig({ apiKey: config.apiKey });

let distributionInFlight = false;

function endsAt(state) {
  return new Date(state.startedAt).getTime() + config.timerHours * 60 * 60 * 1000;
}

/**
 * Checked on a timer and on every status request — whichever notices
 * the countdown has ended first triggers the (idempotent) distribution.
 */
async function maybeDistribute() {
  if (distributionInFlight) return;

  const state = await loadState();
  if (state.distributed) return;
  if (Date.now() < endsAt(state)) return;

  distributionInFlight = true;
  console.log(`Timer expired with ${state.wallets.length} registered wallet(s). Distributing rewards...`);
  try {
    const results = await distributeRewards(paybox, config, state.wallets);
    await markDistributed(results);
    console.log('Distribution complete.', config.dryRun ? '(dry run — nothing was actually sent)' : '');
  } catch (error) {
    console.error('Distribution failed:', error);
  } finally {
    distributionInFlight = false;
  }
}

// Safety net in case no HTTP request comes in right as the timer ends.
setInterval(maybeDistribute, 30_000);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/status', async (req, res) => {
  await maybeDistribute();
  const state = await loadState();

  res.json({
    startedAt: state.startedAt,
    endsAt: new Date(endsAt(state)).toISOString(),
    timerHours: config.timerHours,
    maxWallets: config.maxWallets,
    registeredCount: state.wallets.length,
    quotaFull: state.wallets.length >= config.maxWallets,
    rewardAmountUsd: config.rewardAmountUsd,
    dryRun: config.dryRun,
    distributed: state.distributed,
    distributedAt: state.distributedAt,
    distributionResults: state.distributed ? state.distributionResults : null,
  });
});

app.post('/api/register', async (req, res) => {
  const address = String(req.body?.walletAddress ?? '').trim();

  if (!isValidSolanaAddress(address)) {
    return res.status(400).json({ error: 'Invalid Solana wallet address format.' });
  }

  const state = await loadState();

  if (state.distributed || Date.now() >= endsAt(state)) {
    return res.status(410).json({ error: 'This giveaway has already ended.' });
  }
  if (state.wallets.length >= config.maxWallets) {
    return res.status(409).json({ error: 'Quota is full — no more wallets can be registered.' });
  }

  try {
    const updated = await registerWallet(address);
    return res.json({
      message: `Registered! You are entry ${updated.wallets.length} of ${config.maxWallets}.`,
      registeredCount: updated.wallets.length,
    });
  } catch (error) {
    if (error.message === 'DUPLICATE') {
      return res.status(409).json({ error: 'This wallet is already registered.' });
    }
    console.error('Registration failed:', error);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

app.listen(config.port, () => {
  console.log(`FCFS giveaway running at http://localhost:${config.port}`);
  console.log(
    `Quota: ${config.maxWallets} wallets, timer: ${config.timerHours}h, reward: $${config.rewardAmountUsd.toFixed(2)} USDC each`
  );
  console.log(
    config.dryRun ? 'DRY_RUN is enabled — distribution will only be previewed.' : 'LIVE — real payouts will be sent.'
  );
});
