export function loadConfig() {
  const apiKey = process.env.PAYBOX_API_KEY;
  if (!apiKey) {
    throw new Error('PAYBOX_API_KEY is not set in .env');
  }
  const dryRun = (process.env.DRY_RUN ?? 'true').trim().toLowerCase() !== 'false';
  return { apiKey, dryRun };
}
