import { loadEnvFile } from 'node:process';
import readline from 'node:readline/promises';
import { PayboxClient } from '@paybox-sh/sdk';
import { loadConfig } from './src/config.js';
import { fetchPortfolioSnapshot } from './src/portfolio.js';
import { computePlan, executeChainPlan } from './src/rebalance.js';
import { EVM_TOKENS, SOL_TOKENS } from './src/tokens.js';

loadEnvFile('.env');

function printTable(label, rows, totalUsd) {
  console.log(`\n${label}  (total: $${totalUsd.toFixed(2)})`);
  console.log('Asset   Current $     Current %   Target %   Drift %');
  console.log('─'.repeat(56));
  for (const row of rows) {
    console.log(
      `${row.symbol.padEnd(6)}  ` +
        `$${row.usdValue.toFixed(2).padEnd(12)} ` +
        `${row.currentPercent.toFixed(2).padStart(8)}%   ` +
        `${row.targetPercent.toFixed(2).padStart(6)}%   ` +
        `${row.diffPercent >= 0 ? '+' : ''}${row.diffPercent.toFixed(2)}%`
    );
  }
  console.log('─'.repeat(56));
}

function printActions(plan) {
  if (plan.sells.length === 0 && plan.buys.length === 0) {
    console.log('  Within threshold — no action needed.');
    return;
  }
  for (const sell of plan.sells) {
    console.log(`  SELL  ~$${sell.usdAmount.toFixed(2)}  ${sell.symbol}`);
  }
  for (const buy of plan.buys) {
    console.log(`  BUY   ~$${buy.usdAmount.toFixed(2)}  ${buy.symbol}`);
  }
}

async function findCredentials(paybox, config) {
  // NOTE: assumed to mirror the PayBox MCP tool's `list_credentials`.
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

  console.log('Fetching current portfolio...');
  const snapshot = await fetchPortfolioSnapshot(paybox, config);

  const evmPlan = computePlan(snapshot.evm, config.evmTargets, config.thresholdPercent);
  const solPlan = computePlan(snapshot.sol, config.solTargets, config.thresholdPercent);

  printTable('EVM wallet (BTC / ETH / USDC)', evmPlan.rows, evmPlan.totalUsd);
  console.log('\nPlanned actions:');
  printActions(evmPlan);

  printTable('\nSolana wallet (SOL / USDC)', solPlan.rows, solPlan.totalUsd);
  console.log('\nPlanned actions:');
  printActions(solPlan);

  const anyAction =
    evmPlan.sells.length + evmPlan.buys.length + solPlan.sells.length + solPlan.buys.length > 0;

  if (!anyAction) {
    console.log('\nBoth chains are within threshold. Nothing to do.');
    return;
  }

  if (config.dryRun) {
    console.log('\nDRY_RUN is enabled — no swaps were executed. Set DRY_RUN=false in .env to actually rebalance.');
    return;
  }

  const proceed = await confirm('\nThis will broadcast real swaps on one or both chains. Proceed?');
  if (!proceed) {
    console.log('Cancelled. No swaps were executed.');
    return;
  }

  console.log('\nLooking up wallet credentials...');
  const credentials = await findCredentials(paybox, config);

  const allResults = [];

  if (evmPlan.sells.length + evmPlan.buys.length > 0) {
    console.log('\nExecuting EVM rebalance...');
    const evmResults = await executeChainPlan({
      paybox,
      plan: evmPlan,
      holdings: snapshot.evm,
      tokens: EVM_TOKENS,
      credentialId: credentials.evmCredentialId,
      slippageBps: config.slippageBps,
    });
    allResults.push(...evmResults);
  }

  if (solPlan.sells.length + solPlan.buys.length > 0) {
    console.log('\nExecuting Solana rebalance...');
    const solResults = await executeChainPlan({
      paybox,
      plan: solPlan,
      holdings: snapshot.sol,
      tokens: SOL_TOKENS,
      credentialId: credentials.solCredentialId,
      slippageBps: config.slippageBps,
    });
    allResults.push(...solResults);
  }

  console.log('\nDone. Results:');
  console.dir(allResults, { depth: null });
}

main().catch((error) => {
  console.error('Rebalance failed:');
  console.error(error);
  process.exit(1);
});
