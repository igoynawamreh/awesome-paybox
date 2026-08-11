import { loadEnvFile } from 'node:process';
import { PayboxClient } from '@paybox-sh/sdk';

loadEnvFile('.env');

async function main() {
  const apiKey = process.env.PAYBOX_API_KEY;
  const evmAddress = process.env.PAYBOX_EVM_ADDRESS;
  const solAddress = process.env.PAYBOX_SOL_ADDRESS;

  if (!apiKey) {
    throw new Error('PAYBOX_API_KEY is not set in .env');
  }
  if (!evmAddress) {
    throw new Error('PAYBOX_EVM_ADDRESS is not set in .env');
  }
  if (!solAddress) {
    throw new Error('PAYBOX_SOL_ADDRESS is not set in .env');
  }

  console.log('Using EVM address:', evmAddress);
  console.log('Using SOL address:', solAddress);

  const paybox = PayboxClient.fromConfig({ apiKey });

  const evmPortfolio = await paybox.getPortfolio({
    address: evmAddress,
    network_ids: '1', // Ethereum mainnet
  });

  // Solana doesn't use numeric network_ids; the SDK detects the network
  // from the base58 address format automatically.
  const solPortfolio = await paybox.getPortfolio({
    address: solAddress,
  });

  console.log('\n--- Ethereum Portfolio ---');
  console.dir(evmPortfolio, { depth: null });

  console.log('\n--- Solana Portfolio ---');
  console.dir(solPortfolio, { depth: null });

  const combinedTotalUsd = (evmPortfolio.total_usd ?? 0) + (solPortfolio.total_usd ?? 0);
  console.log(`\nCombined total (USD): $${combinedTotalUsd.toFixed(2)}`);
}

main().catch((error) => {
  console.error('PayBox request failed:');
  console.error(error);
  process.exit(1);
});
