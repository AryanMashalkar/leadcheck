// Agreement between two labellers on the same companies (Cohen's kappa).
// Usage: node scripts/kappa.mjs blind-test/labels.csv blind-test/labels-labeller2.csv
import { readFileSync } from 'node:fs';
import { parseCsv } from './score.mjs';

export function kappa(a, b) {
  const companies = a.map((r) => r.company).filter((c) => b.some((x) => x.company === c));
  const la = new Map(a.map((r) => [r.company, r.label]));
  const lb = new Map(b.map((r) => [r.company, r.label]));
  const n = companies.length;
  if (!n) throw new Error('no companies in common');
  const agree = companies.filter((c) => la.get(c) === lb.get(c)).length / n;
  const p = (m, v) => companies.filter((c) => m.get(c) === v).length / n;
  const chance = [...new Set([...la.values(), ...lb.values()])].reduce((s, v) => s + p(la, v) * p(lb, v), 0);
  return { n, agreement: agree, kappa: chance === 1 ? 1 : (agree - chance) / (1 - chance), disagreements: companies.filter((c) => la.get(c) !== lb.get(c)).map((c) => `${c}: ${la.get(c)} vs ${lb.get(c)}`) };
}

if (process.argv[1]?.endsWith('kappa.mjs')) {
  const [f1, f2] = process.argv.slice(2);
  const r = kappa(parseCsv(readFileSync(f1, 'utf8')), parseCsv(readFileSync(f2, 'utf8')));
  console.log(`${r.n} companies labelled by both: agreement ${(100 * r.agreement).toFixed(0)}%, Cohen's kappa ${r.kappa.toFixed(2)}`);
  for (const d of r.disagreements) console.log('  disagree ' + d);
}
