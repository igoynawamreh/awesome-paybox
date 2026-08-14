import { intro, outro, spinner } from '@clack/prompts';
import Table from 'cli-table3';
import chalk from 'chalk';
import { truncateMiddle, formatUsd } from '../ui.js';
import { resolveAddress, resolveChainLabel } from '../resolvers.js';

function resolveSymbol(item) {
  return (
    item.symbol ??
    item.token_symbol ??
    item.tokenSymbol ??
    item.name ??
    item.token_name ??
    item.tokenName ??
    '(unknown asset)'
  );
}

function resolveUsdValue(item) {
  const value = item.priced_usd ?? item.balanceUsd ?? item.usdValue ?? item.value_usd;
  return typeof value === 'number' ? value : 0;
}

export async function checkPortfolio(paybox) {
  intro(chalk.cyan('💰 Portfolio Overview'));

  const s = spinner();
  s.start('Loading connected wallets');

  let credentials;
  try {
    const response = await paybox.listCredentials();
    credentials = Array.isArray(response) ? response : (response.credentials ?? []);
  } catch (error) {
    s.stop('Failed to fetch credentials');
    outro(chalk.red(error.message));
    return;
  }

  if (credentials.length === 0) {
    s.stop('No wallets found');
    outro(chalk.yellow('No wallets are granted to this API key yet.'));
    return;
  }

  s.message(`Fetching balances for ${credentials.length} wallet(s)`);

  let grandTotal = 0;
  let loggedRawSample = false;
  const table = new Table({
    head: [chalk.cyan('Chain'), chalk.cyan('Asset'), chalk.cyan('Value')],
    style: { head: [], border: [] },
  });

  for (const cred of credentials) {
    const address = resolveAddress(cred);
    const chainLabel = resolveChainLabel(cred);

    if (!address) {
      table.push([chainLabel, chalk.red('(no address found)'), chalk.dim('skipped')]);
      continue;
    }

    try {
      const portfolio = await paybox.getPortfolio({ address });
      const items = portfolio.items ?? portfolio.holdings ?? [];

      if (items.length === 0) {
        table.push([chainLabel, chalk.dim('(empty)'), formatUsd(0)]);
        continue;
      }

      for (const item of items) {
        const usd = resolveUsdValue(item);
        const symbol = resolveSymbol(item);
        grandTotal += usd;
        table.push([chainLabel, symbol, formatUsd(usd)]);

        if (symbol === '(unknown asset)' && !loggedRawSample) {
          console.log(chalk.dim('\n  Raw portfolio item (for debugging unresolved fields):'));
          console.log(chalk.dim(JSON.stringify(item, null, 2)));
          loggedRawSample = true;
        }
      }
    } catch (error) {
      table.push([chainLabel, chalk.red(truncateMiddle(address, 6)), chalk.red(error.message ?? 'error')]);
    }
  }

  s.stop('Portfolio loaded');

  console.log(table.toString());
  console.log(chalk.bold(`\nTotal: ${formatUsd(grandTotal)}\n`));
  outro(chalk.green('Done ✨'));
}
