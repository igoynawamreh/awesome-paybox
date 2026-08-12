import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.join(__dirname, '..', 'data', 'state.json');

function defaultState() {
  return {
    startedAt: new Date().toISOString(),
    wallets: [], // { address, registeredAt }
    distributed: false,
    distributionResults: null,
    distributedAt: null,
  };
}

/**
 * Loads state, creating it (with a fresh startedAt) on first run.
 * Once created, startedAt is never overwritten by later reads — this
 * is what makes the countdown survive server restarts.
 */
export async function loadState() {
  try {
    const raw = await readFile(STATE_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    const fresh = defaultState();
    await writeFile(STATE_FILE, JSON.stringify(fresh, null, 2));
    return fresh;
  }
}

async function saveState(state) {
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2));
}

export async function registerWallet(address) {
  const state = await loadState();

  if (state.wallets.some((w) => w.address === address)) {
    throw new Error('DUPLICATE');
  }

  state.wallets.push({ address, registeredAt: new Date().toISOString() });
  await saveState(state);
  return state;
}

export async function markDistributed(results) {
  const state = await loadState();
  state.distributed = true;
  state.distributionResults = results;
  state.distributedAt = new Date().toISOString();
  await saveState(state);
  return state;
}
