// Runs the live pipeline on the given sites and writes what it saw and what the model said.
// usage: node scripts/record.mjs out.json site.com ...
import { readFileSync, writeFileSync } from 'node:fs';
import { fetchCompany } from '../lib/fetch.js';
import { analyzeCompany, cleanProfile, numberChunks, findDisqualifier } from '../lib/analyze.js';
import { callModel } from '../lib/llm.js';

try {
  process.loadEnvFile(new URL('../.env.local', import.meta.url));
} catch {}
const [out, ...domains] = process.argv.slice(2);
const profile = JSON.parse(readFileSync(new URL('../data/profile.json', import.meta.url)));
const companies = {};
for (const domain of domains) {
  const { pages, errors } = await fetchCompany('https://' + domain);
  let reply;
  const call = async (a) => (reply = await callModel(a));
  const r = await analyzeCompany({ domain, pages, errors, profile: cleanProfile(profile) }, call);
  // Stored: page addresses and only the passages the model was shown, never whole pages.
  const rules = cleanProfile(profile);
  const hit = findDisqualifier(domain, pages, rules);
  const chunks = hit
    ? [['C1', hit.page, hit.quote]]
    : [...numberChunks(pages, rules.criteria)].map(([id, c]) => [id, c.page, c.text]);
  companies[domain] = {
    pages: pages.map(({ name, url }) => ({ name, url })),
    errors,
    chunks,
    reply: reply && { model: reply.model, fallback: reply.fallback, data: reply.data },
    verdict: r.verdict,
  };
  console.log(domain, r.status, r.verdict, r.criteria.map((c) => `${c.met}${c.struck ? `(struck ${c.struckReason}: ${c.quote.slice(0, 50)})` : c.verified ? `[${c.quote.slice(0, 45)}]` : ''}`).join(' | '), `| pages ${pages.map((p) => p.name).join(',')} | ${r.telemetry.tokens_in}+${r.telemetry.tokens_out} tok ${r.notice ?? ''}`);
  writeFileSync(out, JSON.stringify({ profile: { product: profile.product, criteria: profile.criteria }, companies }));
  if (r.status === 'offline') process.exitCode = 1;
  if (reply) await new Promise((x) => setTimeout(x, 25_000));
}
