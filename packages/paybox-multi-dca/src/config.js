function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set in .env`);
  }
  return value;
}

function parseUsdAmount(name) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return 0;
  const value = Number(raw);
  if (Number.isNaN(value) || value < 0) {
    throw new Error(`${name} must be a non-negative number`);
  }
  return value;
}

export function loadConfig() {
  const apiKey = requireEnv('PAYBOX_API_KEY');
  const evmAddress = requireEnv('PAYBOX_EVM_ADDRESS');
  const solAddress = requireEnv('PAYBOX_SOL_ADDRESS');

  const orders = {
    BTC: parseUsdAmount('DCA_BTC_USD'),
    ETH: parseUsdAmount('DCA_ETH_USD'),
    SOL: parseUsdAmount('DCA_SOL_USD'),
  };

  const totalUsd = Object.values(orders).reduce((sum, v) => sum + v, 0);
  if (totalUsd <= 0) {
    throw new Error('At least one of DCA_BTC_USD / DCA_ETH_USD / DCA_SOL_USD must be greater than 0');
  }

  const slippageBps = Math.round(parseUsdAmount('SLIPPAGE_BPS') || 150);
  const dryRun = (process.env.DRY_RUN ?? 'true').trim().toLowerCase() !== 'false';

  return { apiKey, evmAddress, solAddress, orders, slippageBps, dryRun };
}
