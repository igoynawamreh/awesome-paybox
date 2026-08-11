// Circle-issued USDC mint on Solana mainnet.
const USDC_SOL_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const USDC_DECIMALS = 6;

let cachedCredentialId = null;

/**
 * NOTE: `paybox.listCredentials` / `paybox.requestTransfer` are
 * assumed to mirror the PayBox MCP tool's `list_credentials` /
 * `request_transfer` shape. Verify against your installed
 * @paybox-sh/sdk before running with DRY_RUN=false.
 */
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

function isValidSolanaAddress(address) {
  // Base58, no 0/O/I/l, typical Solana address length.
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address ?? '');
}

/**
 * Pays the fixed reward, in USDC, to the respondent's Solana wallet.
 * Returns { paid: false, previewOnly: true } in dry-run mode instead
 * of actually transferring anything.
 */
export async function payReward(paybox, config, recipientAddress) {
  if (!isValidSolanaAddress(recipientAddress)) {
    throw new Error('Invalid Solana wallet address format');
  }

  const rawAmount = Math.round(config.rewardAmountUsd * 10 ** USDC_DECIMALS);

  if (config.dryRun) {
    return {
      paid: false,
      previewOnly: true,
      wouldSend: `${config.rewardAmountUsd.toFixed(2)} USDC`,
      to: recipientAddress,
    };
  }

  const credentialId = await getPayerCredentialId(paybox, config);

  const result = await paybox.requestTransfer({
    credential_id: credentialId,
    chain: 'solana:mainnet',
    token: USDC_SOL_MINT,
    amount: String(rawAmount),
    recipient: recipientAddress,
  });

  return { paid: true, previewOnly: false, result };
}
