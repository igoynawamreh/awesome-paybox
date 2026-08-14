import { intro, outro, spinner, select, text, confirm, isCancel, cancel } from '@clack/prompts';
import chalk from 'chalk';
import { successBox, errorBox, warnBox, truncateMiddle } from '../ui.js';
import { resolveAddress, resolveCredentialId, resolveChainLabel, resolveWalletName } from '../resolvers.js';

const USDC_MINTS = {
  evm: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // Ethereum mainnet
  solana: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // Solana mainnet
};
const USDC_DECIMALS = 6;

function isValidRecipient(address, chain) {
  if (chain === 'evm') return /^0x[a-fA-F0-9]{40}$/.test(address);
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
}

export async function sendPayment(paybox, config, credentials) {
  intro(chalk.cyan('💸 Send a Payment'));

  const usableCredentials = (credentials ?? []).filter((c) => resolveAddress(c));

  if (usableCredentials.length === 0) {
    outro(chalk.yellow('No wallets with a resolvable address found — nothing to send from.'));
    return;
  }

  const walletChoice = await select({
    message: 'Send from which wallet?',
    options: usableCredentials.map((c) => {
      const address = resolveAddress(c);
      return {
        value: c,
        label: `${resolveChainLabel(c)}  ${resolveWalletName(c)}  ${truncateMiddle(address, 6)}`,
      };
    }),
  });
  if (isCancel(walletChoice)) return cancel('Cancelled.');

  const walletAddress = resolveAddress(walletChoice);
  const chain = resolveChainLabel(walletChoice) === 'EVM' ? 'evm' : 'solana';
  const credentialId = resolveCredentialId(walletChoice);

  const amountInput = await text({
    message: 'Amount to send (in USDC)',
    placeholder: '1.00',
    validate: (value) => {
      const n = Number(value);
      if (Number.isNaN(n) || n <= 0) return 'Enter a positive number';
    },
  });
  if (isCancel(amountInput)) return cancel('Cancelled.');
  const amountUsdc = Number(amountInput);

  const recipient = await text({
    message: `Recipient address (${chain === 'evm' ? '0x...' : 'base58'})`,
    validate: (value) => {
      if (!isValidRecipient(value, chain)) return `That doesn't look like a valid ${chain} address`;
    },
  });
  if (isCancel(recipient)) return cancel('Cancelled.');

  console.log(
    '\n' +
      chalk.dim('  From:      ') + truncateMiddle(walletAddress, 6) + '\n' +
      chalk.dim('  To:        ') + truncateMiddle(recipient, 6) + '\n' +
      chalk.dim('  Amount:    ') + chalk.bold(`${amountUsdc.toFixed(2)} USDC`) + '\n' +
      chalk.dim('  Network:   ') + (chain === 'evm' ? 'Ethereum' : 'Solana') + '\n'
  );

  if (config.dryRun) {
    warnBox('DRY_RUN is enabled — this is a preview only. Set DRY_RUN=false in .env to actually send.');
    outro(chalk.dim('No funds were moved.'));
    return;
  }

  const proceed = await confirm({ message: 'Broadcast this payment for real?' });
  if (isCancel(proceed) || !proceed) return cancel('Cancelled — nothing was sent.');

  const s = spinner();
  s.start('Broadcasting payment');

  try {
    const rawAmount = Math.round(amountUsdc * 10 ** USDC_DECIMALS);
    const result = await paybox.requestTransfer({
      credential_id: credentialId,
      chain: chain === 'evm' ? 'eip155:1' : 'solana:mainnet',
      token: USDC_MINTS[chain],
      amount: String(rawAmount),
      recipient,
    });
    s.stop('Payment sent!');
    successBox(`Sent ${amountUsdc.toFixed(2)} USDC to ${truncateMiddle(recipient, 6)} — that's how you PayBox 🚀`);
    if (result?.tx_hash || result?.txHash) {
      console.log(chalk.dim(`  Tx: ${result.tx_hash ?? result.txHash}`));
    }
  } catch (error) {
    s.stop('Payment failed');
    errorBox(error.message ?? 'Unknown error while sending payment.');
  }

  outro(chalk.green('Done ✨'));
}
