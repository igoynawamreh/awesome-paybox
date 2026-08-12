// Circle-issued USDC mint on Solana mainnet.
const USDC_SOL_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const USDC_DECIMALS = 6;

let cachedCredentialId = null;

async function getPayerCredentialId(paybox, config) {
  if (cachedCredentialId) return cachedCredentialId;

  const { credentials } = await paybox.listCredentials();
  const credential = credentials.find((c) => c.address === config.solAddress);

  if (!credential) {
    throw new Error(`No granted credential found for payer Solana address ${config.solAddress}`);
  }

  cachedCredentialId = credential.credential_id ?? credential.credentialId;
  return cachedCredentialId;
}

/**
 * Pays every registered wallet the configured reward, one transfer at
 * a time. A failure on one wallet doesn't stop the rest — each result
 * is recorded individually so a host can see and retry failures.
 */
export async function distributeRewards(paybox, config, wallets) {
  const rawAmount = Math.round(config.rewardAmountUsd * 10 ** USDC_DECIMALS);
  const results = [];

  if (config.dryRun) {
    for (const wallet of wallets) {
      results.push({ address: wallet.address, paid: false, previewOnly: true });
    }
    return results;
  }

  const credentialId = await getPayerCredentialId(paybox, config);

  for (const wallet of wallets) {
    try {
      const result = await paybox.requestTransfer({
        credential_id: credentialId,
        chain: 'solana:mainnet',
        token: USDC_SOL_MINT,
        amount: String(rawAmount),
        recipient: wallet.address,
      });
      results.push({ address: wallet.address, paid: true, result });
    } catch (error) {
      results.push({ address: wallet.address, paid: false, error: error.message });
    }
  }

  return results;
}
