// Run any ideal-customer profile end to end, live, and print verdicts with the verified quotes.
// Usage: node scripts/run-profile.mjs profiles/dtc-back-in-stock.json allbirds.com patagonia.com stripe.com
// Needs GROQ_API_KEY. Profile fields: product, criteria[], excludedPhrases[], excludedDomains[] (see docs/profiles.md).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start, analyze } from '../lib/api.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
} catch {
  // The key may already be in the environment.
}
const [file, ...domains] = process.argv.slice(2);
if (!file || domains.length < 1) throw new Error('Usage: node scripts/run-profile.mjs <profile.json> <domain> [domain...]');
const profile = JSON.parse(readFileSync(file, 'utf8'));
const guesses = Object.fromEntries(domains.slice(0, 2).map((d) => [d, 'fit']));
const started = start({ urls: domains, profile, guesses });
if (started.status !== 200) throw new Error(started.json.error);
const { run, signature } = started.json;
for (const domain of run.domains) {
  const { json } = await analyze({ run, signature, domain });
  const r = json.result;
  const t = r.telemetry;
  console.log(`\n${domain}: ${r.verdict.toUpperCase()} (${r.status}) - ${t.quotes_verified} verified, ${t.quotes_struck_out} struck, ${t.tokens_in + t.tokens_out} tokens, model ${t.model_used ?? 'none'}`);
  for (const c of r.criteria) console.log(`  ${c.met === 'unknown' ? 'NOT SHOWN' : c.met.toUpperCase()}${c.struck ? ' (quote STRUCK)' : c.verified ? ' (quote verified)' : ''} ${c.text ?? c.criterion ?? ''}${c.quote ? ' | "' + c.quote.slice(0, 90) + '"' : ''}`);
  if (r.disqualifier) console.log(`  rule: ${r.disqualifier.phrase ?? JSON.stringify(r.disqualifier)}`);
}
