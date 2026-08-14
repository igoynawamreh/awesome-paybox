import { intro, outro, spinner } from '@clack/prompts';
import Table from 'cli-table3';
import chalk from 'chalk';
import { truncateMiddle } from '../ui.js';
import { resolveAddress, resolveChainLabel, resolveWalletName } from '../resolvers.js';

export async function viewWallets(paybox) {
  intro(chalk.cyan('🔑 Connected Wallets'));

  const s = spinner();
  s.start('Fetching credentials granted to this API key');

  let credentials;
  try {
    const response = await paybox.listCredentials();
    credentials = Array.isArray(response) ? response : (response.credentials ?? []);
  } catch (error) {
    s.stop('Failed to fetch credentials');
    outro(chalk.red(error.message));
    return;
  }

  s.stop(`Found ${credentials.length} wallet(s)`);

  if (credentials.length === 0) {
    outro(chalk.yellow('No wallets are granted to this API key yet.'));
    return;
  }

  const table = new Table({
    head: [chalk.cyan('Chain'), chalk.cyan('Address'), chalk.cyan('Wallet Name')],
    style: { head: [], border: [] },
  });

  let anyUnresolved = false;

  for (const cred of credentials) {
    const address = resolveAddress(cred);
    const chainLabel = resolveChainLabel(cred);
    table.push([chainLabel, address ? truncateMiddle(address, 6) : chalk.red('(unresolved)'), resolveWalletName(cred)]);
    if (!address) anyUnresolved = true;
  }

  console.log(table.toString());

  if (anyUnresolved) {
    console.log(chalk.yellow('\n⚠ Could not find the address field on one or more credentials.'));
    console.log(chalk.dim('  Raw credential object(s), for debugging:'));
    console.log(chalk.dim(JSON.stringify(credentials, null, 2)));
  }

  outro(chalk.green('Done ✨'));

  return credentials;
}

