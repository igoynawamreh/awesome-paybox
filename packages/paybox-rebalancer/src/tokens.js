// Contract addresses verified against Etherscan/Solana explorers at the
// time this project was written — double-check on-chain before relying
// on this for real funds.
export const EVM_TOKENS = {
  BTC: {
    symbol: 'BTC',
    label: 'Bitcoin (as WBTC)',
    chain: 'eip155:1',
    address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', // WBTC, Ethereum mainnet
  },
  ETH: {
    symbol: 'ETH',
    label: 'Ethereum (native)',
    chain: 'eip155:1',
    address: 'native',
  },
  USDC: {
    symbol: 'USDC',
    label: 'USD Coin (Ethereum)',
    chain: 'eip155:1',
    address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // Circle USDC, Ethereum mainnet
    decimals: 6,
  },
};

export const SOL_TOKENS = {
  SOL: {
    symbol: 'SOL',
    label: 'Solana (native)',
    chain: 'solana:mainnet',
    address: 'native',
  },
  USDC: {
    symbol: 'USDC',
    label: 'USD Coin (Solana)',
    chain: 'solana:mainnet',
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // Circle USDC, Solana mainnet
    decimals: 6,
  },
};

export function isSameToken(holdingAddress, tokenAddress) {
  if (tokenAddress === 'native') {
    return !holdingAddress || holdingAddress.toLowerCase() === 'native';
  }
  return (holdingAddress ?? '').toLowerCase() === tokenAddress.toLowerCase();
}
