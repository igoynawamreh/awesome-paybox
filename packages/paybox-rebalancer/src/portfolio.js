import { EVM_TOKENS, SOL_TOKENS, isSameToken } from './tokens.js';

// The exact field names returned by getPortfolio() can vary by SDK
// version. These helpers check a few common shapes — if your holdings
// aren't matching, log the raw portfolio and adjust these.
function resolveHoldingAddress(item) {
  return item.contractAddress ?? item.tokenAddress ?? item.mint ?? item.address ?? 'native';
}

function resolveUsdValue(item) {
  const value = item.priced_usd ?? item.balanceUsd ?? item.usdValue ?? item.value_usd;
  return typeof value === 'number' ? value : 0;
}

function resolveRawBalance(item) {
  const value = item.balance ?? item.rawBalance ?? item.amount;
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function emptyHolding() {
  return { usdValue: 0, raw: 0 };
}

/**
 * Fetches both wallets and returns two fully independent snapshots —
 * each chain's holdings and total are scoped to that chain only, since
 * each chain now rebalances against its own 100% target.
 */
export async function fetchPortfolioSnapshot(paybox, config) {
  const [evmPortfolio, solPortfolio] = await Promise.all([
    paybox.getPortfolio({ address: config.evmAddress, network_ids: '1' }),
    paybox.getPortfolio({ address: config.solAddress }),
  ]);

  const evmItems = evmPortfolio.items ?? evmPortfolio.holdings ?? [];
  const solItems = solPortfolio.items ?? solPortfolio.holdings ?? [];

  const evm = { BTC: emptyHolding(), ETH: emptyHolding(), USDC: emptyHolding() };
  for (const item of evmItems) {
    const addr = resolveHoldingAddress(item);
    for (const symbol of Object.keys(EVM_TOKENS)) {
      if (isSameToken(addr, EVM_TOKENS[symbol].address)) {
        evm[symbol].usdValue += resolveUsdValue(item);
        evm[symbol].raw += resolveRawBalance(item);
      }
    }
  }
  evm.totalUsd = evm.BTC.usdValue + evm.ETH.usdValue + evm.USDC.usdValue;

  const sol = { SOL: emptyHolding(), USDC: emptyHolding() };
  for (const item of solItems) {
    const addr = resolveHoldingAddress(item);
    for (const symbol of Object.keys(SOL_TOKENS)) {
      if (isSameToken(addr, SOL_TOKENS[symbol].address)) {
        sol[symbol].usdValue += resolveUsdValue(item);
        sol[symbol].raw += resolveRawBalance(item);
      }
    }
  }
  sol.totalUsd = sol.SOL.usdValue + sol.USDC.usdValue;

  return { evm, sol, raw: { evmPortfolio, solPortfolio } };
}
