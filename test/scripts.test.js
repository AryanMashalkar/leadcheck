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
