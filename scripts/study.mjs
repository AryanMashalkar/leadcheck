// Summarises a timed by-hand vs tool study from one row per session.
// Usage: node scripts/study.mjs [blind-test/study/sessions.csv]
// Columns: tester,set,arm,companies,correct,seconds,source   (arm = manual | tool; seconds blank = not logged)
import { readFileSync } from 'node:fs';
import { parseCsv } from './score.mjs';

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};

export function summarise(rows) {
  const arms = {};
  for (const r of rows) {
    const a = (arms[r.arm] ??= { sessions: 0, companies: 0, correct: 0, perLead: [], notLogged: 0 });
    a.sessions++;
    a.companies += Number(r.companies);
    a.correct += Number(r.correct);
    if (r.seconds === '') a.notLogged++;
    else a.perLead.push(Number(r.seconds) / Number(r.companies));
  }
  return arms;
}

// Testers who did both arms with a logged time: how much faster was the tool, per lead, for the same person.
export function paired(rows) {
  const by = {};
  for (const r of rows) if (r.seconds !== '') (by[r.tester] ??= {})[r.arm] = Number(r.seconds) / Number(r.companies);
  const saved = Object.entries(by).filter(([, a]) => a.manual && a.tool).map(([tester, a]) => ({ tester, saved: 1 - a.tool / a.manual }));
  return { testers: saved.length, medianSaved: median(saved.map((x) => x.saved)), each: saved };
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

if (process.argv[1]?.endsWith('study.mjs')) {
  const file = process.argv[2] ?? 'blind-test/study/sessions.csv';
  const arms = summarise(parseCsv(readFileSync(file, 'utf8')));
  for (const [arm, a] of Object.entries(arms)) {
    const m = median(a.perLead);
    console.log(`${arm.padEnd(7)} ${a.sessions} sessions, ${a.companies} companies: ${a.correct}/${a.companies} correct (${Math.round((100 * a.correct) / a.companies)}%)` +
      (m === null ? ', no timings' : `, median ${m.toFixed(1)} s/lead (range ${Math.min(...a.perLead).toFixed(1)}-${Math.max(...a.perLead).toFixed(1)}, ${mmss(m * 5)} per 5 leads)`) +
      (a.notLogged ? `, ${a.notLogged} session(s) with no time logged` : ''));
  }
  const p = paired(parseCsv(readFileSync(file, 'utf8')));
  if (p.testers) console.log(`paired ${p.testers} tester(s) with both arms timed: median time saved per lead ${(100 * p.medianSaved).toFixed(0)}% (${p.each.map((x) => x.tester + ' ' + (100 * x.saved).toFixed(0) + '%').join(', ')})`);
  const outside = parseCsv(readFileSync(file, 'utf8')).filter((r) => /^O\d+$/.test(r.tester));
  if (outside.length) {
    console.log('\nOutside testers only:');
    for (const [arm, a] of Object.entries(summarise(outside))) console.log(`${arm.padEnd(7)} ${a.correct}/${a.companies} correct, median ${median(a.perLead)?.toFixed(1) ?? '-'} s/lead, ${a.sessions} session(s)`);
    const o = paired(outside);
    if (o.testers) console.log(`paired ${o.testers}: median time saved ${(100 * o.medianSaved).toFixed(0)}%`);
  }
  console.log('Small sample. Times are as reported in the source column, not measured by the app, unless marked "page timer".');
}
