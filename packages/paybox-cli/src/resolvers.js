// Real shape confirmed from a live listCredentials() call:
// [ { credential: { id, name, metadata: { address, chains } }, grant: {...} }, ... ]

export function resolveAddress(entry) {
  return entry?.credential?.metadata?.address ?? null;
}

export function resolveCredentialId(entry) {
  return entry?.credential?.id ?? null;
}

export function resolveWalletName(entry) {
  return entry?.credential?.name ?? '—';
}

export function resolveChainLabel(entry) {
  const chains = entry?.credential?.metadata?.chains;
  if (Array.isArray(chains) && chains.length > 0) {
    const c = String(chains[0]).toLowerCase();
    if (c.includes('evm')) return 'EVM';
    if (c.includes('sol')) return 'Solana';
  }
  return 'Unknown';
}
