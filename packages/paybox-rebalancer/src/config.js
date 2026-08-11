function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set in .env`);
  }
  return value;
}

function parsePercent(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (Number.isNaN(value) || value < 0) {
    throw new Error(`${name} must be a non-negative number`);
  }
  return value;
}

function validateSum(label, targets) {
  const sum = Object.values(targets).reduce((s, v) => s + v, 0);
  if (Math.abs(sum - 100) > 0.01) {
    const parts = Object.entries(targets).map(([k, v]) => `${k} ${v}`).join(' + ');
    throw new Error(`${label} targets must sum to 100, got ${sum} (${parts})`);
  }
}

export function loadConfig() {
  const apiKey = requireEnv('PAYBOX_API_KEY');
  const evmAddress = requireEnv('PAYBOX_EVM_ADDRESS');
  const solAddress = requireEnv('PAYBOX_SOL_ADDRESS');

  const evmTargets = {
    BTC: parsePercent('TARGET_BTC_PERCENT', 0),
    ETH: parsePercent('TARGET_ETH_PERCENT', 0),
    USDC: parsePercent('TARGET_EVM_USDC_PERCENT', 0),
  };
  validateSum('EVM', evmTargets);

  const solTargets = {
    SOL: parsePercent('TARGET_SOL_PERCENT', 0),
    USDC: parsePercent('TARGET_SOL_USDC_PERCENT', 0),
  };
  validateSum('Solana', solTargets);

  const thresholdPercent = parsePercent('REBALANCE_THRESHOLD_PERCENT', 1);
  const slippageBps = Math.round(parsePercent('SLIPPAGE_BPS', 150));
  const dryRun = (process.env.DRY_RUN ?? 'true').trim().toLowerCase() !== 'false';

  return {
    apiKey,
    evmAddress,
    solAddress,
    evmTargets,
    solTargets,
    thresholdPercent,
    slippageBps,
    dryRun,
  };
}
