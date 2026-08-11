/**
 * Compares one chain's holdings against its own target percentages.
 * USDC is the funding currency: if it's overweight, its excess funds
 * buys; if underweight, it's topped up automatically by other sells.
 * Because this only ever looks at one chain, sells and buys always
 * balance out exactly within that chain — nothing can strand.
 */
export function computePlan(holdings, targets, thresholdPercent) {
  const totalUsd = holdings.totalUsd;
  const symbols = Object.keys(targets);

  if (totalUsd <= 0) {
    return { sells: [], buys: [], totalUsd: 0, rows: [] };
  }

  const rows = symbols.map((symbol) => {
    const usdValue = holdings[symbol].usdValue;
    const currentPercent = (usdValue / totalUsd) * 100;
    const targetPercent = targets[symbol];
    const targetUsd = (targetPercent / 100) * totalUsd;
    const diffUsd = usdValue - targetUsd;
    const diffPercent = currentPercent - targetPercent;
    return { symbol, usdValue, currentPercent, targetPercent, targetUsd, diffUsd, diffPercent };
  });

  const sells = [];
  const buys = [];

  for (const row of rows) {
    if (Math.abs(row.diffPercent) < thresholdPercent) continue;

    if (row.diffPercent > 0) {
      sells.push({ symbol: row.symbol, usdAmount: row.diffUsd });
    } else if (row.symbol !== 'USDC') {
      buys.push({ symbol: row.symbol, usdAmount: -row.diffUsd });
    }
  }

  return { sells, buys, totalUsd, rows };
}

function fractionOf(holding, usdAmount) {
  if (holding.usdValue <= 0) return 0;
  return Math.min(usdAmount / holding.usdValue, 1);
}

/**
 * Executes one chain's plan via request_swap: sells first (raising
 * USDC on this chain), then buys drawing from that same USDC pool.
 *
 * NOTE: `paybox.requestSwap` is assumed to mirror the PayBox MCP
 * tool's `request_swap` shape. Verify against your installed
 * @paybox-sh/sdk before running with DRY_RUN=false.
 */
export async function executeChainPlan({ paybox, plan, holdings, tokens, credentialId, slippageBps }) {
  const results = [];
  const usdcToken = tokens.USDC;
  const usdcDecimals = usdcToken.decimals ?? 6;

  for (const sell of plan.sells) {
    if (sell.symbol === 'USDC') continue; // excess USDC just funds buys below, no swap needed.

    const token = tokens[sell.symbol];
    const holding = holdings[sell.symbol];
    const fraction = fractionOf(holding, sell.usdAmount);
    if (fraction <= 0) continue;

    const rawAmount = Math.floor(holding.raw * fraction);
    if (rawAmount <= 0) continue;

    console.log(`Selling ~$${sell.usdAmount.toFixed(2)} of ${sell.symbol} → USDC (${token.chain})`);

    const result = await paybox.requestSwap({
      credential_id: credentialId,
      src_chain: token.chain,
      src_token: token.address,
      dst_token: usdcToken.address,
      amount: String(rawAmount),
      slippage_bps: slippageBps,
      value_cents: Math.round(sell.usdAmount * 100),
    });

    results.push({ action: 'sell', symbol: sell.symbol, usdAmount: sell.usdAmount, result });
  }

  for (const buy of plan.buys) {
    const token = tokens[buy.symbol];
    const rawAmount = Math.floor(buy.usdAmount * 10 ** usdcDecimals);
    if (rawAmount <= 0) continue;

    console.log(`Buying ~$${buy.usdAmount.toFixed(2)} of ${buy.symbol} using USDC (${token.chain})`);

    const result = await paybox.requestSwap({
      credential_id: credentialId,
      src_chain: token.chain,
      src_token: usdcToken.address,
      dst_token: token.address,
      amount: String(rawAmount),
      slippage_bps: slippageBps,
      value_cents: Math.round(buy.usdAmount * 100),
    });

    results.push({ action: 'buy', symbol: buy.symbol, usdAmount: buy.usdAmount, result });
  }

  return results;
}
