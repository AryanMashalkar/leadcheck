// Adds the result lines testers send back to the study file, scored against the hand labels.
// Usage: node scripts/study-add.mjs results.txt     (results.txt holds the pasted LCSTUDY lines)
import { appendFileSync, readFileSync } from 'node:fs';
import { parseCsv } from './score.mjs';
import { ORDER, SETS } from '../public/study-data.js';

export function readLine(line, labels) {
  const [tag, tester, set, arm, seconds, list = '', offline = ''] = line.trim().split(',');
  if (tag !== 'LCSTUDY') throw new Error(`Not a result line: ${line.slice(0, 60)}`);
  if (!ORDER[tester]?.some(([a, s]) => a === arm && s === set)) throw new Error(`${tester} ${arm} set ${set} does not match the assignment`);
  if (!/^[1-9]\d*$/.test(seconds)) throw new Error(`${tester} ${arm}: the time is not valid`);
  const verdicts = Object.fromEntries(list.split(';').map((x) => x.split('=')));
  for (const d of SETS[set]) if (!['fit', 'not fit'].includes(verdicts[d])) throw new Error(`${tester} ${arm}: no verdict for ${d}`);
  const fallback = Number(offline.replace('offline=', '')) || 0;
  return { tester, set, arm, companies: 5, correct: SETS[set].filter((d) => verdicts[d] === labels[d]).length, seconds,
    source: 'page timer' + (fallback ? ` (${fallback} of 5 not answered by the model)` : '') };
}

if (process.argv[1]?.endsWith('study-add.mjs')) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/study-add.mjs results.txt');
  const file = new URL('../blind-test/study/sessions.csv', import.meta.url);
  const labels = Object.fromEntries(parseCsv(readFileSync(new URL('../blind-test/labels.csv', import.meta.url), 'utf8')).map((r) => [r.company, r.label]));
  const before = readFileSync(file, 'utf8');
  const seen = new Set(parseCsv(before).map((r) => r.tester + r.arm));
  const rows = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter((l) => l.includes('LCSTUDY')).map((l) => readLine(l.slice(l.indexOf('LCSTUDY')), labels));
  const fresh = rows.filter((r) => !seen.has(r.tester + r.arm) && seen.add(r.tester + r.arm));
  if (fresh.length) appendFileSync(file, (before.endsWith('\n') ? '' : '\n') + fresh.map((r) => Object.values(r).join(',')).join('\n') + '\n');
  for (const r of fresh) console.log(`added ${r.tester} ${r.arm.padEnd(6)} set ${r.set}: ${r.correct}/5 correct in ${r.seconds} s, ${r.source}`);
  if (rows.length > fresh.length) console.log(`${rows.length - fresh.length} line(s) skipped: that tester and arm is already in the file`);
  console.log('Now run: node scripts/study.mjs');
}
