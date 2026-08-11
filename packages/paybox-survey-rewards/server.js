import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import { PayboxClient } from '@paybox-sh/sdk';
import { hasAlreadyBeenPaid, saveResponse, markPaid } from './src/storage.js';
import { payReward } from './src/reward.js';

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
  const rewardAmountUsd = Number(process.env.REWARD_AMOUNT_USD ?? '1.00');
  const port = Number(process.env.PORT ?? 3000);
  const dryRun = (process.env.DRY_RUN ?? 'true').trim().toLowerCase() !== 'false';

  if (Number.isNaN(rewardAmountUsd) || rewardAmountUsd <= 0) {
    throw new Error('REWARD_AMOUNT_USD must be a positive number');
  }

  return { apiKey, solAddress, rewardAmountUsd, port, dryRun };
}

const config = loadConfig();
const paybox = PayboxClient.fromConfig({ apiKey: config.apiKey });

const REQUIRED_FIELDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'walletAddress'];

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/config', (req, res) => {
  res.json({ rewardAmountUsd: config.rewardAmountUsd, dryRun: config.dryRun });
});

app.post('/api/submit', async (req, res) => {
  const body = req.body ?? {};

  for (const field of REQUIRED_FIELDS) {
    if (!body[field]) {
      return res.status(400).json({ error: `Field "${field}" is required.` });
    }
  }

  const walletAddress = String(body.walletAddress).trim();

  // One reward per wallet — prevents the same person farming rewards
  // by resubmitting the form repeatedly.
  if (await hasAlreadyBeenPaid(walletAddress)) {
    return res.status(409).json({ error: 'This wallet has already received a reward for this survey.' });
  }

  const entry = {
    submittedAt: new Date().toISOString(),
    answers: { q1: body.q1, q2: body.q2, q3: body.q3, q4: body.q4, q5: body.q5 },
    walletAddress,
    paid: false,
  };
  await saveResponse(entry);

  try {
    const payout = await payReward(paybox, config, walletAddress);

    if (payout.previewOnly) {
      return res.json({
        message:
          `Thank you! (Preview mode) A $${config.rewardAmountUsd.toFixed(2)} USDC reward would be sent to ` +
          `${walletAddress} once DRY_RUN is turned off.`,
      });
    }

    await markPaid(walletAddress, payout.result);
    return res.json({
      message: `Thank you! $${config.rewardAmountUsd.toFixed(2)} USDC has been sent to your Solana wallet.`,
    });
  } catch (error) {
    console.error('Reward payout failed:', error);
    // The response is already saved — the operator can retry the
    // payout manually for this wallet once the underlying issue
    // (e.g. insufficient balance) is fixed.
    return res.status(500).json({
      error: 'Your response was saved, but the reward payout failed. Please contact the survey organizer.',
    });
  }
});

app.listen(config.port, () => {
  console.log(`Survey running at http://localhost:${config.port}`);
  console.log(
    config.dryRun
      ? 'DRY_RUN is enabled — responses are saved but no reward is actually paid.'
      : `LIVE — each completed survey will pay $${config.rewardAmountUsd.toFixed(2)} USDC on Solana.`
  );
});
