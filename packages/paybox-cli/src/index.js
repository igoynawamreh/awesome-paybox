#!/usr/bin/env node
import { loadEnvFile } from 'node:process';
import { select, isCancel, cancel, note } from '@clack/prompts';
import chalk from 'chalk';
import { PayboxClient } from '@paybox-sh/sdk';
import { loadConfig } from './config.js';
import { showBanner, showGoodbye, errorBox } from './ui.js';
import { viewWallets } from './actions/wallets.js';
import { checkPortfolio } from './actions/portfolio.js';
import { sendPayment } from './actions/send.js';

loadEnvFile('.env');

async function main() {
  console.clear();
  showBanner();

  let config;
  try {
    config = loadConfig();
  } catch (error) {
    errorBox(error.message);
    process.exit(1);
  }

  if (config.dryRun) {
    note(chalk.yellow('DRY_RUN is ON — payments will be previewed only, not sent.'), 'Mode');
  }

  const paybox = PayboxClient.fromConfig({ apiKey: config.apiKey });

  // Cache credentials across menu actions so we don't refetch on every loop.
  let credentials = null;

  while (true) {
    const action = await select({
      message: 'What would you like to do?',
      options: [
        { value: 'wallets', label: '🔑  View Connected Wallets' },
        { value: 'portfolio', label: '💰  Check Portfolio' },
        { value: 'send', label: '💸  Send a Payment' },
        { value: 'exit', label: '🚪  Exit' },
      ],
    });

    if (isCancel(action) || action === 'exit') {
      cancel('See you next time!');
      break;
    }

    console.log();

    if (action === 'wallets') {
      credentials = (await viewWallets(paybox)) ?? credentials;
    } else if (action === 'portfolio') {
      await checkPortfolio(paybox);
    } else if (action === 'send') {
      if (!credentials) {
        credentials = (await viewWallets(paybox)) ?? [];
      }
      await sendPayment(paybox, config, credentials);
    }

    console.log();
  }

  showGoodbye();
}

main().catch((error) => {
  errorBox(error.message ?? String(error));
  process.exit(1);
});
