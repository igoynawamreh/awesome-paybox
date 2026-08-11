import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, '..', 'data', 'responses.json');

async function readAll() {
  const raw = await readFile(DATA_FILE, 'utf-8').catch(() => '[]');
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeAll(responses) {
  await writeFile(DATA_FILE, JSON.stringify(responses, null, 2));
}

/** Returns true if this wallet has already been paid — prevents claiming the reward more than once. */
export async function hasAlreadyBeenPaid(walletAddress) {
  const responses = await readAll();
  return responses.some((r) => r.walletAddress === walletAddress && r.paid);
}

export async function saveResponse(entry) {
  const responses = await readAll();
  responses.push(entry);
  await writeAll(responses);
  return entry;
}

export async function markPaid(walletAddress, payoutResult) {
  const responses = await readAll();
  const entry = [...responses].reverse().find((r) => r.walletAddress === walletAddress && !r.paid);
  if (entry) {
    entry.paid = true;
    entry.payoutResult = payoutResult;
    entry.paidAt = new Date().toISOString();
  }
  await writeAll(responses);
}
