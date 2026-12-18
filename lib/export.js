// The server is stateless: it signs what it produced, and export refuses anything unsigned or unreviewed.
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const localSecret = randomBytes(32).toString('hex');

function secret() {
  const s = process.env.EXPORT_SECRET;
  if (s) return s;
  // A random key differs between serverless instances, so hosting needs a fixed one.
  if (process.env.VERCEL) throw new Error('EXPORT_SECRET is not set on the server');
  return localSecret;
}

const mac = (kind, value) => createHmac('sha256', secret()).update(kind + JSON.stringify(value)).digest('hex');

export const sign = mac;

export function checkSignature(kind, value, signature) {
  const a = Buffer.from(mac(kind, value));
  const b = Buffer.from(String(signature ?? ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

export const MAX_COMPANIES = 20;

// The profile and the founder's guesses are fixed here, before any analysis exists.
export function startRun(domains, profile, guesses, sample = false) {
  const run = { id: randomUUID(), domains, profile, guesses, sample, startedAt: new Date().toISOString() };
  return { run, signature: sign('run', run) };
}

const VERDICTS = ['fit', 'not fit', 'unclear'];
export const ACTIONS = ['approve', 'edit', 'reject'];

// Returns one message per thing still blocking the export; an empty list means unlocked.
export function blockers({ run, signature, results }) {
  if (!run || !checkSignature('run', run, signature)) return ['This run was not issued by the server, or the server restarted. Start again.'];
  const list = Array.isArray(results) ? results : [];
  return run.domains.flatMap((domain) => {
    const items = list.filter((r) => r?.result?.domain === domain);
    if (items.length !== 1) return [`${domain}: not analysed yet`];
    const { result, signature: sig, decision } = items[0];
    if (result.runId !== run.id || !checkSignature('result', result, sig)) return [`${domain}: the analysis was changed or belongs to another run`];
    if (!ACTIONS.includes(decision?.action)) return [`${domain}: waiting for your decision`];
    const final = finalVerdict(result, decision);
    // "unclear" is never a decision, so approving it cannot unlock the export.
    if (!VERDICTS.includes(final) || final === 'unclear') return [`${domain}: choose fit or not fit`];
    const overrides = decision.action === 'reject' || final !== result.verdict;
    if (overrides && String(decision.reason ?? '').trim().length < 10) return [`${domain}: write one sentence saying why you disagree`];
    return [];
  });
}

export function finalVerdict(result, decision) {
  if (decision.action === 'approve') return result.verdict;
  return decision.action === 'reject' ? 'not fit' : decision.verdict;
}

// Spreadsheet programs run cells that start with these characters as formulas.
export function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

// decided_at_s is reported by the browser (seconds into the run when the lead was last decided); it is not signed.
export const TELEMETRY = ['source_type', 'fetch_status', 'model_used', 'fallback_triggered', 'tokens_in', 'tokens_out', 'latency_ms', 'quotes_verified', 'quotes_struck_out', 'short_circuited_by_rule', 'decided_at_s'];

export function toCsv(run, results) {
  const head = ['company', 'your_verdict', 'tool_verdict', 'your_action', 'your_reason', 'your_guess_before_ai', 'criterion', 'answer', 'quote_checked', 'quote', 'source_url', ...TELEMETRY];
  const rows = run.domains.flatMap((domain) => {
    const { result, decision } = results.find((r) => r.result.domain === domain);
    const common = [domain, finalVerdict(result, decision), result.verdict, decision.action, decision.reason, run.guesses[domain]];
    const meta = TELEMETRY.map((k) => (k === 'decided_at_s' ? (Number.isFinite(decision.t) ? Math.round(Math.max(0, decision.t)) : '') : result.telemetry?.[k] ?? ''));
    const url = (name) => result.pages.find((p) => p.name === name)?.url ?? '';
    if (result.disqualifier) return [[...common, result.disqualifier.rule, 'excluded by rule', 'found by code', result.disqualifier.quote, url(result.disqualifier.page), ...meta]];
    if (!result.criteria.length) return [[...common, '', 'page could not be read', '', '', '', ...meta]];
    return result.criteria.map((c) => [...common, c.text, c.met, c.verified ? 'yes' : 'no', c.verified ? c.quote : '', c.verified ? url(c.page) : '', ...meta]);
  });
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}
