// Arm A of the ablation: the same companies judged by a raw model prompt with NO quote check and NO "unclear" option.
// Arms B (tool alone) and C (tool + human) come from blind-test/leadcheck.csv. Needs GROQ_API_KEY (free tier).
// Usage: node scripts/ablation.mjs   -> writes blind-test/ablation.csv and prints the comparison.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './score.mjs';
import { fetchCompany } from '../lib/fetch.js';
import { quoteFound, normalise } from '../lib/text.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env.local', import.meta.url)));
} catch {
  // The key may already be in the environment.
}
const key = process.env.GROQ_API_KEY;
if (!key) throw new Error('Set GROQ_API_KEY (free key from console.groq.com)');

const labels = parseCsv(readFileSync('blind-test/labels.csv', 'utf8'));
const tool = new Map();
for (const r of parseCsv(readFileSync('blind-test/leadcheck.csv', 'utf8'))) if (!tool.has(r.company)) tool.set(r.company, r);
const criteria = [...new Set(parseCsv(readFileSync('blind-test/leadcheck.csv', 'utf8')).map((r) => r.criterion).filter(Boolean))];

const system = 'You decide whether a company is a good customer for the seller described. Answer only with JSON: {"verdict":"fit" or "not fit","quote":"words copied exactly from the page text that support the verdict"}. You must choose one verdict.';

async function ask(user) {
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
    return { reply: JSON.parse(json.choices[0].message.content), tokens: json.usage?.total_tokens ?? 0 };
  }
  throw new Error('quota');
}

const rows = [['company', 'label', 'raw_model_verdict', 'quote_found_in_page', 'tool_verdict', 'final_after_human', 'tokens']];
for (const { company, label } of labels) {
  const got = await fetchCompany('https://' + company);
  const text = got.pages.map((p) => `[${p.name}] ${p.text.slice(0, 2500)}`).join('\n\n').slice(0, 9000);
  if (!text) {
    rows.push([company, label, 'page_unreadable', '', tool.get(company)?.tool_verdict, tool.get(company)?.your_verdict, 0]);
    continue;
  }
  const { reply, tokens } = await ask(`Seller: an API uptime and incident alert tool sold to small software teams.\nA good customer: ${criteria.join('; ')}.\n\nCompany: ${company}\nPage text:\n${text}`);
  const found = Boolean(reply.quote) && quoteFound(normalise(String(reply.quote)), got.pages.map((p) => p.text).join('\n'));
  rows.push([company, label, reply.verdict, found ? 'yes' : 'no', tool.get(company)?.tool_verdict, tool.get(company)?.your_verdict, tokens]);
  console.error(`${company}: raw ${reply.verdict}, quote ${found ? 'found' : 'NOT found'}`);
}
writeFileSync('blind-test/ablation.csv', rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');

const body = rows.slice(1);
const n = body.length;
const right = (i) => body.filter((r) => r[i] === r[1]).length;
const opposite = (i) => body.filter((r) => ['fit', 'not fit'].includes(r[i]) && r[i] !== r[1]).length;
console.log(`Same ${n} companies, pages fetched today (they may differ from the original run).
A raw model, no checks:     ${right(2)}/${n} right, ${opposite(2)} confidently wrong; ${body.filter((r) => r[3] === 'no' && r[2] !== 'page_unreadable').length} of its quotes are NOT in the page
B LeadCheck tool alone:     ${right(4)}/${n} right, ${opposite(4)} confidently wrong, ${body.filter((r) => r[4] === 'unclear').length} left unclear
C tool + human decision:    ${right(5)}/${n} right, ${opposite(5)} wrong`);
