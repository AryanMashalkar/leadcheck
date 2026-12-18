// Scores a LeadCheck export against hand labels made before the run.
// Usage: node scripts/score.mjs [labels.csv] [leadcheck.csv]   (defaults: blind-test/)
import { readFileSync } from 'node:fs';

// Reads quoted CSV (commas, doubled quotes and line breaks inside cells; optional BOM).
export function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      rows.at(-1).push(cell); cell = ''; rows.push([]);
    } else cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0]);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export function score(labelRows, resultRows) {
  const labels = new Map(labelRows.map((r) => [r.company, r.label]));
  // The export has one row per criterion; the verdicts repeat, so take each company once.
  const companies = new Map();
  for (const r of resultRows) if (!companies.has(r.company)) companies.set(r.company, r);
  const missing = [...labels.keys()].filter((c) => !companies.has(c));
  const n = (f) => [...companies.values()].filter(f).length;
  const label = (r) => labels.get(r.company);
  // Quote counts repeat on every row of a company too, so read them once per company.
  const sum = (k) => [...companies.values()].reduce((a, r) => a + Number(r[k] || 0), 0);
  return {
    labelled: labels.size, run: companies.size, missing,
    toolMatchesLabel: n((r) => r.tool_verdict === label(r)),
    toolOpposite: n((r) => ['fit', 'not fit'].includes(r.tool_verdict) && r.tool_verdict !== label(r)),
    toolUnclear: n((r) => r.tool_verdict === 'unclear'),
    finalMatchesLabel: n((r) => r.your_verdict === label(r)),
    humanChangedTool: n((r) => r.your_verdict !== r.tool_verdict),
    humanOverrodeWithReason: n((r) => r.your_reason.trim().length >= 10),
    guessed: n((r) => r.your_guess_before_ai),
    modelCalls: n((r) => r.model_used),
    fallbacks: n((r) => r.fallback_triggered === 'true'),
    struckIn: [...companies.values()].filter((r) => Number(r.quotes_struck_out) > 0).map((r) => r.company),
    tokens: sum('tokens_in') + sum('tokens_out'),
    guessMatched: [...companies.values()].filter((r) => r.your_guess_before_ai && r.your_guess_before_ai === label(r)).map((r) => r.company),
    guessClashed: [...companies.values()].filter((r) => r.your_guess_before_ai && r.your_guess_before_ai !== label(r)).map((r) => r.company),
    guessMatchesLabel: n((r) => r.your_guess_before_ai && r.your_guess_before_ai === label(r)),
    quotesVerified: sum('quotes_verified'), quotesStruck: sum('quotes_struck_out'),
    ruleSkipped: n((r) => r.short_circuited_by_rule === 'true'),
    wrong: [...companies.values()].filter((r) => r.tool_verdict !== label(r)).map((r) => `${r.company} (label ${label(r)}, tool ${r.tool_verdict})`),
  };
}

if (process.argv[1]?.endsWith('score.mjs')) {
  const [labelsPath = 'blind-test/labels.csv', resultsPath = 'blind-test/leadcheck.csv'] = process.argv.slice(2);
  const s = score(parseCsv(readFileSync(labelsPath, 'utf8')), parseCsv(readFileSync(resultsPath, 'utf8')));
  const of = (x) => `${x} of ${s.labelled}`;
  console.log(`Companies labelled: ${s.labelled}, run by the tool: ${s.run}${s.missing.length ? `, MISSING: ${s.missing.join(', ')}` : ''}
Tool verdict matched the blind label:   ${of(s.toolMatchesLabel)}
Tool said the opposite:                 ${of(s.toolOpposite)}
Tool said unclear (human decides):      ${of(s.toolUnclear)}
Final verdict after human step matched: ${of(s.finalMatchesLabel)}
Human changed the tool's verdict:       ${of(s.humanChangedTool)}  (with a written reason: ${s.humanOverrodeWithReason})
Your blind guess matched the label:     ${s.guessMatchesLabel} of ${s.guessed} guessed
Blind guess matched: ${s.guessMatched.join(', ') || 'none'}. Clashed with the label: ${s.guessClashed.join(', ') || 'none'}.
Tokens used: ${s.tokens.toLocaleString('en-US')} (cost €0.00, free models)
Model calls: ${s.modelCalls}, fallbacks: ${s.fallbacks}
Quotes verified by code: ${s.quotesVerified}, struck out: ${s.quotesStruck} (${s.struckIn.join(', ') || 'none'}), leads skipped by rule: ${s.ruleSkipped}
Not matching the label before the human step: ${s.wrong.join('; ') || 'none'}
Note: one labeller, ${s.labelled} companies. The final-verdict line is not an independent accuracy: the same person labelled and decided.`);
}
