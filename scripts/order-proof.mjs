// Proves from git history that hand labels were committed before the results they are scored against.
// Usage: node scripts/order-proof.mjs blind-test/hard/labels-a.csv blind-test/hard/results.csv
import { execFileSync } from 'node:child_process';

// The commit that first added the file: { hash, time } or null when it was never committed.
export function firstCommit(file) {
  const out = execFileSync('git', ['log', '--diff-filter=A', '--follow', '--format=%h %cI', '--', file], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).pop();
  if (!out) return null;
  const [hash, time] = out.split(' ');
  return { hash, time };
}

export function order(labels, results) {
  if (!labels) return { proof: false, why: 'labels are not committed' };
  if (!results) return { proof: false, why: 'results are not committed' };
  if (labels.hash === results.hash) return { proof: false, why: 'labels and results were added in the same commit, so git cannot show which came first' };
  return Date.parse(labels.time) < Date.parse(results.time)
    ? { proof: true, why: 'labels were committed before the results' }
    : { proof: false, why: 'results were committed before the labels' };
}

if (process.argv[1]?.endsWith('order-proof.mjs')) {
  const [labelsFile, resultsFile] = process.argv.slice(2);
  const [labels, results] = [firstCommit(labelsFile), firstCommit(resultsFile)];
  for (const [name, c] of [[labelsFile, labels], [resultsFile, results]]) console.log(`${name}: ${c ? `${c.hash} ${c.time}` : 'not committed'}`);
  const r = order(labels, results);
  console.log(`${r.proof ? 'PROOF' : 'NO PROOF'}: ${r.why}`);
  process.exitCode = r.proof ? 0 : 1;
}
