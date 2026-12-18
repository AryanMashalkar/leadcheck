import test from 'node:test';
import assert from 'node:assert/strict';
import { median, summarise } from '../scripts/study.mjs';
import { kappa } from '../scripts/kappa.mjs';
import { parseCsv } from '../scripts/score.mjs';
import { toCsv } from '../lib/export.js';

test('median handles odd, even and empty lists', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 10]), 2.5);
  assert.equal(median([]), null);
});

test('study summary keeps not-logged sessions out of the timing', () => {
  const a = summarise(parseCsv('tester,set,arm,companies,correct,seconds,source\nT1,A,tool,5,4,100,x\nT2,B,tool,5,5,,not logged\n')).tool;
  assert.deepEqual([a.companies, a.correct, a.perLead, a.notLogged], [10, 9, [20], 1]);
});

test("Cohen's kappa: identical labels give 1, opposite give a negative value", () => {
  const a = [{ company: 'a', label: 'fit' }, { company: 'b', label: 'not fit' }, { company: 'c', label: 'fit' }, { company: 'd', label: 'not fit' }];
  assert.equal(kappa(a, a).kappa, 1);
  assert.ok(kappa(a, a.map((r) => ({ ...r, label: r.label === 'fit' ? 'not fit' : 'fit' }))).kappa < 0);
});

test('the export carries the browser-reported decision time', () => {
  const run = { domains: ['acme.com'], guesses: {} };
  const result = { domain: 'acme.com', verdict: 'fit', pages: [], criteria: [], telemetry: {} };
  const csv = toCsv(run, [{ result, decision: { action: 'approve', t: 42.4 } }]);
  assert.match(csv.split('\r\n')[0], /"decided_at_s"$/);
  assert.match(csv.split('\r\n')[1], /"42"$/);
});

test('order proof needs labels committed strictly before results', async () => {
  const { order } = await import('../scripts/order-proof.mjs');
  const a = { hash: 'aaa', time: '2026-12-18T09:00:00+05:30' };
  const b = { hash: 'bbb', time: '2026-12-18T10:00:00+05:30' };
  assert.equal(order(a, b).proof, true);
  assert.equal(order(b, a).proof, false);
  assert.equal(order(a, { ...a }).proof, false, 'same commit proves nothing');
  assert.equal(order(null, b).proof, false);
});

test('kappa counts unclear as its own label and lists disagreements', () => {
  const rows = (v) => v.map(([company, label]) => ({ company, label }));
  const r = kappa(rows([['a', 'fit'], ['b', 'unclear'], ['c', 'not fit']]), rows([['a', 'fit'], ['b', 'not fit'], ['c', 'not fit']]));
  assert.deepEqual(r.disagreements, ['b: unclear vs not fit']);
  assert.ok(r.kappa < 1 && r.kappa > 0);
});

test('whole sample flow: locked export is 422, then 200 once every lead is decided', async () => {
  const sample = (await import('../data/sample.json', { with: { type: 'json' } })).default;
  const { start, analyze, exportRun } = await import('../lib/api.js');
  const urls = Object.keys(sample.companies);
  const { json: { run, signature } } = start({ urls, profile: sample.profile, sample: true, guesses: { [urls[0]]: 'fit', [urls[1]]: 'not fit' } });
  const results = [];
  for (const domain of urls) {
    const { status, json } = await analyze({ run, signature, domain });
    assert.equal(status, 200);
    results.push({ result: json.result, signature: json.signature });
  }
  const send = (decisions) => exportRun(JSON.parse(JSON.stringify({ run, signature, results: results.map((r, i) => ({ ...r, decision: decisions(r.result, i) })) })));
  const locked = send(() => undefined);
  assert.equal(locked.status, 422);
  assert.equal(locked.json.blockers.length, urls.length);
  // Approve what is clear; unclear leads must be edited with a written reason.
  const done = send((r, i) => (r.verdict === 'unclear' ? { action: 'edit', verdict: 'not fit', reason: 'Checked the site myself', t: 5 + i } : { action: 'approve', t: 5 + i }));
  assert.equal(done.status, 200);
  const rows = parseCsv(done.json.csv);
  assert.equal(new Set(rows.map((r) => r.company)).size, urls.length);
  assert.ok(rows.every((r) => r.decided_at_s !== ''));
});

test('paired summary compares each tester with themselves', async () => {
  const { paired } = await import('../scripts/study.mjs');
  const r = paired([
    { tester: 'O1', arm: 'manual', companies: '5', seconds: '300' }, { tester: 'O1', arm: 'tool', companies: '5', seconds: '100' },
    { tester: 'O2', arm: 'manual', companies: '5', seconds: '200' }, { tester: 'O2', arm: 'tool', companies: '5', seconds: '' },
  ]);
  assert.equal(r.testers, 1);
  assert.ok(Math.abs(r.medianSaved - 2 / 3) < 1e-9);
});
