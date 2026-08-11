import { loadEnvFile } from 'node:process';
import readline from 'node:readline/promises';
import { PayboxClient } from '@paybox-sh/sdk';
import { loadConfig } from './src/config.js';
import { getUsdcBalances, buildPlan, executePlan } from './src/dca.js';

loadEnvFile('.env');

function printPlan(plan) {
  console.log('\nDCA order for this run:');
  console.log('─'.repeat(50));

  for (const [chainLabel, chainPlan] of [
    ['Ethereum (BTC, ETH)', plan.evm],
    ['Solana (SOL)', plan.sol],
  ]) {
    if (chainPlan.orders.length === 0) continue;

    console.log(`\n${chainLabel}`);
    for (const order of chainPlan.orders) {
      console.log(`  BUY  $${order.usdAmount.toFixed(2).padEnd(8)} ${order.symbol}`);
    }
    console.log(
      `  USDC needed: $${chainPlan.needed.toFixed(2)}   available: $${chainPlan.available.toFixed(2)}   ` +
        (chainPlan.sufficient ? '✓ sufficient' : '✗ INSUFFICIENT')
    );
  }
  console.log('\n' + '─'.repeat(50));
}

async function findCredentials(paybox, config) {
  const { credentials } = await paybox.listCredentials();

  const evmCredential = credentials.find(
    (c) => c.address?.toLowerCase() === config.evmAddress.toLowerCase()
  );
  const solCredential = credentials.find((c) => c.address === config.solAddress);

  if (!evmCredential) {
    throw new Error(`No granted credential found for EVM address ${config.evmAddress}`);
  }
  if (!solCredential) {
    throw new Error(`No granted credential found for Solana address ${config.solAddress}`);
  }

  return {
    evmCredentialId: evmCredential.credential_id ?? evmCredential.credentialId,
    solCredentialId: solCredential.credential_id ?? solCredential.credentialId,
  };
}

async function confirm(message) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${message} (yes/no): `);
  rl.close();
  return answer.trim().toLowerCase() === 'yes';
}

async function main() {
  const config = loadConfig();
  const paybox = PayboxClient.fromConfig({ apiKey: config.apiKey });

  console.log('Checking USDC balances on each chain...');
  const usdcBalances = await getUsdcBalances(paybox, config);
  const plan = buildPlan(config.orders, usdcBalances);

  printPlan(plan);

  const anyOrders = plan.evm.orders.length > 0 || plan.sol.orders.length > 0;
  if (!anyOrders) {
    console.log('No orders configured (all DCA_*_USD are 0). Nothing to do.');
    return;
  }

  const anyInsufficient = !plan.evm.sufficient || !plan.sol.sufficient;
  if (anyInsufficient) {
    console.log(
      '\nOne or more chains do not have enough USDC to cover this run\'s orders.\n' +
        'Top up USDC on the affected chain(s) before running with DRY_RUN=false,\n' +
        'or lower the DCA_*_USD amounts in .env.'
    );
  }

  if (config.dryRun) {
    console.log('\nDRY_RUN is enabled — no buys were executed. Set DRY_RUN=false in .env to actually run this DCA.');
    return;
  }

  const proceed = await confirm('\nThis will broadcast real buys. Proceed?');
  if (!proceed) {
    console.log('Cancelled. No buys were executed.');
    return;
  }

  console.log('\nLooking up wallet credentials...');
  const credentials = await findCredentials(paybox, config);

  console.log('Executing DCA buys...');
  const results = await executePlan({ paybox, plan, config, credentials });

  console.log('\nDone. Results:');
  console.dir(results, { depth: null });
}

main().catch((error) => {
  console.error('DCA run failed:');
  console.error(error);
  process.exit(1);
});
