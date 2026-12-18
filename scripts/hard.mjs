// Hard set: borderline companies judged twice on the same pages.
//   Arm A: a raw model prompt, no quote check, no "unclear" option.
//   Arm B: the LeadCheck pipeline (rules, quote verification, code-decided verdict).
// Needs GROQ_API_KEY. Labels must be committed first, see blind-test/hard/INSTRUCTIONS.md.
// Usage: node scripts/hard.mjs [labels.csv] [results.csv] [--limit N]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './score.mjs';
import { start, analyze } from '../lib/api.js';
import { fetchCompany } from '../lib/fetch.js';
import { quoteFound, normalise } from '../lib/text.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
} catch {
  // The key may already be in the environment.
}
const key = process.env.GROQ_API_KEY;
if (!key) throw new Error('Set GROQ_API_KEY (free key from console.groq.com)');

const args = process.argv.slice(2);
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;
const [labelsPath = 'blind-test/hard/labels.csv', outPath = 'blind-test/hard/results.csv'] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--limit');

// The same seller and questions as the 20-company blind test.
const profile = {
  product: 'An API uptime and incident alert tool sold to small software teams',
  criteria: [
    'Sells B2B software or developer infrastructure (not consumer retail, media, or pure consulting)',
    'Offers a public developer API or webhooks with public documentation',
    'Publishes transparent self-serve pricing on its website (not exclusively "Contact Sales" or quote-only)',
    'Offers self-serve signup or a free trial/free tier without requiring a sales demo first',
  ],
  excludedPhrases: ['uptime monitoring', 'status page monitoring'],
};
const system = 'You decide whether a company is a good customer for the seller described. Answer only with JSON: {"verdict":"fit" or "not fit","quote":"words copied exactly from the page text that support the verdict"}. You must choose one verdict.';

async function raw(company, pages) {
  const text = pages.map((p) => `[${p.name}] ${p.text.slice(0, 2500)}`).join('\n\n').slice(0, 9000);
  const user = `Seller: ${profile.product}.\nA good customer: ${profile.criteria.join('; ')}.\n\nCompany: ${company}\nPage text:\n${text}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'openai/gpt-oss-120b', temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 20) * 1000 + 500));
      continue;
    }
    if (!res.ok) throw new Error(`Groq ${res.status}`);
    const json = await res.json();
    const reply = JSON.parse(json.choices[0].message.content);
    const found = Boolean(reply.quote) && quoteFound(normalise(String(reply.quote)), pages.map((p) => p.text).join('\n'));
    return { verdict: reply.verdict, found, tokens: json.usage?.total_tokens ?? 0 };
  }
  throw new Error('quota');
}

const labels = parseCsv(readFileSync(labelsPath, 'utf8')).slice(0, limit);
const rows = [['company', 'label', 'raw_verdict', 'raw_quote_in_page', 'tool_verdict', 'tool_status', 'quotes_verified', 'quotes_struck', 'raw_tokens', 'tool_tokens']];
// A run holds at most 20 companies, so go through them in chunks of 10.
for (let i = 0; i < labels.length; i += 10) {
  const chunk = labels.slice(i, i + 10);
  const { json } = start({ urls: chunk.map((r) => r.company), profile, guesses: { [chunk[0].company]: 'fit', [chunk[1 % chunk.length].company]: 'fit' } });
  for (const { company, label } of chunk) {
    const got = await fetchCompany('https://' + company); // cached, so both arms read the same pages
    const rawArm = got.pages.length ? await raw(company, got.pages) : { verdict: 'page_unreadable', found: '', tokens: 0 };
    const { json: out } = await analyze({ run: json.run, signature: json.signature, domain: company });
    const { result } = out;
    const t = result.telemetry;
    rows.push([company, label, rawArm.verdict, rawArm.found === '' ? '' : rawArm.found ? 'yes' : 'no', result.verdict, result.status, t.quotes_verified, t.quotes_struck_out, rawArm.tokens, t.tokens_in + t.tokens_out]);
    console.error(`${company}: label ${label} | raw ${rawArm.verdict}${rawArm.found === false ? ' (quote NOT on page)' : ''} | tool ${result.verdict} (${result.status})`);
  }
}
writeFileSync(outPath, rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');

const all = rows.slice(1);
const body = all.filter((r) => ['fit', 'not fit', 'unclear'].includes(r[1])); // disputed labels are reported separately
const n = body.length;
const right = (i) => body.filter((r) => r[i] === r[1]).length;
const opposite = (i) => body.filter((r) => ['fit', 'not fit'].includes(r[1]) && ['fit', 'not fit'].includes(r[i]) && r[i] !== r[1]).length;
const unreadable = body.filter((r) => r[2] === 'page_unreadable').length;
console.log(`Hard set, ${n} companies scored (${all.length - n} disputed, not scored), same pages for both arms.
A raw model, no checks:  ${right(2)}/${n} match the label, ${opposite(2)} confidently opposite, ${unreadable} unreadable; ${body.filter((r) => r[3] === 'no').length} of its quotes are NOT on the page
B LeadCheck tool alone:  ${right(4)}/${n} match the label, ${opposite(4)} confidently opposite, ${body.filter((r) => r[4] === 'unclear').length} left unclear; quotes verified ${body.reduce((s, r) => s + Number(r[6]), 0)}, struck ${body.reduce((s, r) => s + Number(r[7]), 0)}
Written to ${outPath}. Run node scripts/order-proof.mjs <labels> ${outPath} after committing it.`);
