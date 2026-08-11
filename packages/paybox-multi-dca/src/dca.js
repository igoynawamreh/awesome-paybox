import { TOKENS, USDC_VARIANTS, isSameToken } from './tokens.js';

function resolveHoldingAddress(item) {
  return item.contractAddress ?? item.tokenAddress ?? item.mint ?? item.address ?? 'native';
}

function resolveUsdValue(item) {
  const value = item.priced_usd ?? item.balanceUsd ?? item.usdValue ?? item.value_usd;
  return typeof value === 'number' ? value : 0;
}

/**
 * Reads current USDC balances on both chains, so we can check upfront
 * whether there's enough to fund every order this run.
 */
export async function getUsdcBalances(paybox, config) {
  const [evmPortfolio, solPortfolio] = await Promise.all([
    paybox.getPortfolio({ address: config.evmAddress, network_ids: '1' }),
    paybox.getPortfolio({ address: config.solAddress }),
  ]);

  const evmItems = evmPortfolio.items ?? evmPortfolio.holdings ?? [];
  const solItems = solPortfolio.items ?? solPortfolio.holdings ?? [];

  let evmUsdc = 0;
  for (const item of evmItems) {
    if (isSameToken(resolveHoldingAddress(item), USDC_VARIANTS.EVM.address)) {
      evmUsdc += resolveUsdValue(item);
    }
  }

  let solUsdc = 0;
  for (const item of solItems) {
    if (isSameToken(resolveHoldingAddress(item), USDC_VARIANTS.SOL.address)) {
      solUsdc += resolveUsdValue(item);
    }
  }

  return { evm: evmUsdc, sol: solUsdc };
}

/**
 * Builds the buy plan and flags any order that can't be fully funded
 * by the USDC available on its chain. BTC + ETH both draw from the
 * same EVM USDC balance, so their combined cost is checked together.
 */
export function buildPlan(orders, usdcBalances) {
  const evmOrders = ['BTC', 'ETH'].filter((symbol) => orders[symbol] > 0);
  const solOrders = ['SOL'].filter((symbol) => orders[symbol] > 0);

  const evmNeeded = evmOrders.reduce((sum, symbol) => sum + orders[symbol], 0);
  const solNeeded = solOrders.reduce((sum, symbol) => sum + orders[symbol], 0);

  return {
    evm: {
      orders: evmOrders.map((symbol) => ({ symbol, usdAmount: orders[symbol] })),
      needed: evmNeeded,
      available: usdcBalances.evm,
      sufficient: usdcBalances.evm >= evmNeeded,
    },
    sol: {
      orders: solOrders.map((symbol) => ({ symbol, usdAmount: orders[symbol] })),
      needed: solNeeded,
      available: usdcBalances.sol,
      sufficient: usdcBalances.sol >= solNeeded,
    },
  };
}

/**
 * Executes every order via request_swap (USDC → coin), skipping any
 * chain whose USDC balance wasn't sufficient.
 *
 * NOTE: `paybox.requestSwap` / `paybox.listCredentials` are assumed to
 * mirror the PayBox MCP tool's `request_swap` / `list_credentials`
 * shape. Verify against your installed @paybox-sh/sdk before relying
 * on this with DRY_RUN=false.
 */
export async function executePlan({ paybox, plan, config, credentials }) {
  const results = [];
  const usdcDecimals = 6;

  const chains = [
    { key: 'evm', credentialId: credentials.evmCredentialId, usdcAddress: USDC_VARIANTS.EVM.address },
    { key: 'sol', credentialId: credentials.solCredentialId, usdcAddress: USDC_VARIANTS.SOL.address },
  ];

  for (const chain of chains) {
    const chainPlan = plan[chain.key];
    if (chainPlan.orders.length === 0) continue;

    if (!chainPlan.sufficient) {
      console.warn(
        `Skipping ${chainPlan.orders.map((o) => o.symbol).join(', ')}: ` +
          `need $${chainPlan.needed.toFixed(2)} USDC but only $${chainPlan.available.toFixed(2)} available on this chain.`
      );
      continue;
    }

    for (const order of chainPlan.orders) {
      const token = TOKENS[order.symbol];
      const rawAmount = Math.floor(order.usdAmount * 10 ** usdcDecimals);

      console.log(`Buying ~$${order.usdAmount.toFixed(2)} of ${order.symbol} (${token.chain})`);

      const result = await paybox.requestSwap({
        credential_id: chain.credentialId,
        src_chain: token.chain,
        src_token: chain.usdcAddress,
        dst_token: token.address,
        amount: String(rawAmount),
        slippage_bps: config.slippageBps,
        value_cents: Math.round(order.usdAmount * 100),
      });

      results.push({ symbol: order.symbol, usdAmount: order.usdAmount, result });
    }
  }

  return results;
}
