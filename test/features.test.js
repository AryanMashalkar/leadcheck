import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { companyDomain, extractCompanies } from '../public/import.js';
import { proofUrl } from '../public/proof.js';
import { plant } from '../public/trap.js';
import { ORDER, SETS, resultLine } from '../public/study-data.js';
import { readLine } from '../scripts/study-add.mjs';
import { parseCsv } from '../scripts/score.mjs';

test('paste import keeps company sites and drops people', () => {
  const r = extractCompanies('From: Sara Lee <sara.lee@mail.calendly.com>\nbob@gmail.com, Bob@gmail.com\nhttps://www.buttondown.com/pricing?x=evil.com see linkedin.com/in/jane and notes.md, Jane.Smith. Try acme.co.uk.');
  assert.deepEqual(r, { domains: ['calendly.com', 'buttondown.com', 'acme.co.uk'], personal: 1, social: 1 });
  assert.ok(!JSON.stringify(r).includes('sara'));
  assert.deepEqual(extractCompanies('name,email\nA,a@x.io\nB,b@x.io').domains, ['x.io']);
  assert.deepEqual(extractCompanies('').domains, []);
});

test('company domain keeps hosted shops apart', () => {
  assert.equal(companyDomain('app.eu.acme.com'), 'acme.com');
  assert.equal(companyDomain('tea.myshopify.com'), 'tea.myshopify.com');
});

test('paste import stays fast on long text', () => {
  const t = Date.now();
  extractCompanies('a.'.repeat(50_000) + 'a-'.repeat(50_000));
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`);
});

test('proof link escapes the quote and shortens long ones', () => {
  assert.equal(proofUrl('https://a.com/p#x', 'Self-serve, free'), 'https://a.com/p#:~:text=Self%2Dserve%2C%20free');
  assert.equal(proofUrl('https://a.com/', 'one two three four five six seven eight'), 'https://a.com/#:~:text=one%20two%20three,six%20seven%20eight');
});

const item = (over = {}) => ({ result: { domain: 'a.com', status: 'assessed', criteria: [{ text: 'Offers a public API', verified: true, met: 'yes', quote: 'REST API', chunk: 'Our REST API' }], ...over }, pageText: { home: 'Our REST API' }, decision: null });
test('trap never changes the signed result and never plants words that are on the page', () => {
  const one = item();
  const before = JSON.stringify(one);
  const trap = plant([one], () => 0);
  assert.equal(JSON.stringify(one), before);
  assert.ok(!one.pageText.home.includes(trap.quote));
  assert.equal(plant([item({ status: 'offline' })]), null);
  const real = item();
  real.pageText.home = trap.quote.toUpperCase();
  assert.notEqual(plant([real], () => 0).quote, trap.quote);
});

test('study assignment matches the CSV and is balanced', () => {
  const rows = parseCsv(readFileSync(new URL('../blind-test/study/assignments.csv', import.meta.url), 'utf8'));
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.tester, [[r.first_arm, r.first_set], [r.second_arm, r.second_set]]])), ORDER);
  for (const n of [4, 6]) {
    const used = Object.values(ORDER).slice(0, n);
    assert.equal(used.filter((o) => o[0][0] === 'manual').length, n / 2);
    assert.equal(used.flat().filter(([arm, set]) => arm === 'tool' && set === 'A').length, n / 2);
  }
});

test('study result lines are scored and checked', () => {
  const verdicts = Object.fromEntries(SETS.B.map((d) => [d, 'fit']));
  const labels = { ...verdicts, 'workos.com': 'not fit' };
  const line = resultLine({ tester: 'O1', set: 'B', arm: 'tool', seconds: 90, verdicts, offline: 1 });
  assert.deepEqual(readLine(line, labels), { tester: 'O1', set: 'B', arm: 'tool', companies: 5, correct: 4, seconds: '90', source: 'page timer (1 of 5 not answered by the model)' });
  assert.throws(() => readLine(line.replace('O1', 'O2'), labels), /assignment/);
  assert.throws(() => readLine(line.replace(',90,', ',0,'), labels), /time/);
});
