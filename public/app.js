import { calm, display, tabs } from './ui.js';
import { extractCompanies } from './import.js';
import { flat, proofUrl } from './proof.js';
import { plant } from './trap.js';
import { ORDER, PROFILE, SETS, resultLine, storeKey } from './study-data.js';

// All text from websites and the model goes into the page with textContent, never as HTML.
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
};
const lines = (id) => $(id).value.split('\n').map((s) => s.trim()).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VERDICT = { fit: 'Fit', 'not fit': 'Not fit', unclear: 'Unclear' };
const STRUCK = { not_found: 'Struck: not found in chunk', wrong_chunk: 'Struck: wrong chunk', short: 'Struck: too short' };
const BACKUP_MODEL = 'openai/gpt-oss-20b';

let sampleLoaded = false;
let session = null; // { run, signature, started, items: Map(domain -> {result, signature, pageText, decision}) }

const SAMPLE = {
  product: 'An API uptime and incident alert tool sold to small software teams (fictional founder, used for the demo and the study).',
  criteria: 'Sells a software product to businesses\nOffers a public API or developer documentation\nOffers a free plan or self-serve signup, not only a sales call\nIs currently hiring (lists open roles)',
  excluded: 'uptime monitoring\nstatus page monitoring',
  urls: 'buttondown.com\ncalendly.com\nbasecamp.com\nallbirds.com\nkingarthurbaking.com\nstatuscake.com',
};

function domainOf(input) {
  try {
    return new URL(input.includes('://') ? input : 'https://' + input).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

const listed = () => [...new Set(lines('urls').map(domainOf).filter((d) => d?.includes('.')))];
const pickedGuesses = () => Object.fromEntries([...$('guesses').querySelectorAll('input:checked')].map((i) => [i.dataset.domain, i.value]));

function renderGuesses() {
  const kept = pickedGuesses();
  const one = (domain) => el('fieldset', {}, el('legend', {}, domain),
    el('a', { href: 'https://' + domain, target: '_blank', rel: 'noopener noreferrer', textContent: 'Inspect site ↗' }),
    el('div', { className: 'segmented' }, ...['fit', 'not fit'].map((v) => {
      const radio = el('input', { type: 'radio', name: 'guess-' + domain, value: v, checked: kept[domain] === v });
      radio.dataset.domain = domain;
      return el('label', {}, radio, el('span', { textContent: VERDICT[v] }));
    })));
  const all = listed();
  const more = all.slice(2);
  $('guesses').replaceChildren(...all.slice(0, 2).map(one), more.length && el('details', { open: more.some((d) => kept[d]) }, el('summary', { textContent: `Guess the other ${more.length} too (optional)` }), ...more.map(one)));
}

const STEPS = { setup: 0, blind: 1, review: 2 };
function setStep(n) {
  [...$('steps').children].forEach((li, i) => (i === n ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')));
}
function showView(id) {
  for (const view of Object.keys(STEPS)) $(view).hidden = view !== id;
  setStep(STEPS[id]);
  // The pitch is for the first screen; later steps need the room.
  $('pitch').hidden = id !== 'setup';
  window.scrollTo(0, 0);
  $(id).querySelector('h2').focus?.({ preventScroll: true });
}

async function post(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({ error: 'The server sent an unreadable answer' }));
  return { status: res.status, json };
}

// One company at a time: the free tier allows only a few requests per minute.
async function analyse(domain, pasted) {
  const current = session;
  // Pasted text goes to the model, so the bar must stop saying "0 API calls" before the answer is back.
  if (pasted?.trim()) current.pasting += 1;
  updateBar();
  try {
    await request(current, domain, pasted);
  } finally {
    if (pasted?.trim()) current.pasting -= 1;
    updateBar();
  }
}

async function request(current, domain, pasted) {
  for (let attempt = 1; ; attempt++) {
    const { status, json } = await post('/api/analyze', { run: current.run, signature: current.signature, domain, pasted, apiKey: $('apiKey').value.trim() || undefined });
    if (session !== current) return;
    const wait = status === 429 ? 30 : status === 200 && json.result.retryAfter;
    // A daily limit can ask for hours: show the hints instead of waiting.
    if (wait && wait <= 90 && attempt < 4) {
      $('status').textContent = `${domain}: waiting ${wait + 1} s for the free model quota`;
      await sleep((wait + 1) * 1000);
      if (session !== current) return;
      continue;
    }
    if (status !== 200) throw new Error(json.error);
    current.items.set(domain, { ...json, decision: null });
    // New evidence for the trapped lead replaces the planted quote too.
    if (current.trap?.domain === domain && current.trap.state === 'hidden') current.trap.state = 'removed';
    return;
  }
}

const guessOf = (domain) => session.run.guesses[domain];
const clashes = (result) => Boolean(guessOf(result.domain)) && result.verdict !== 'unclear' && guessOf(result.domain) !== result.verdict;

// Companies that most need a human come first.
function risk({ result }) {
  if (result.criteria.some((c) => c.struck)) return 0;
  if (result.status === 'unreadable' || result.status === 'offline') return 1;
  if (result.status === 'disqualified') return 6;
  if (clashes(result)) return 2;
  return { unclear: 3, fit: 4, 'not fit': 5 }[result.verdict];
}

// Mirrors blockers() in lib/export.js. The server's 422 is the real lock.
function pendingReason(item) {
  if (!item) return 'Not analysed yet';
  const { result, decision: d } = item;
  if (!d?.action) return 'Waiting for your decision';
  const final = finalVerdict(result, d);
  if (final !== 'fit' && final !== 'not fit') return 'Choose fit or not fit';
  if ((d.action === 'reject' || final !== result.verdict) && String(d.reason ?? '').trim().length < 10) return 'Write a reason of at least 10 characters';
  return '';
}

function finalVerdict(result, d) {
  if (d.action === 'approve') return result.verdict;
  return d.action === 'reject' ? 'not fit' : d.verdict;
}

function highlighted(text, quote) {
  const needle = flat(quote).replace(/^["'.\s]+|["'.\s]+$/g, '');
  const at = needle ? flat(text).indexOf(needle) : -1;
  if (at < 0) return [text];
  return [text.slice(0, at), el('mark', { textContent: text.slice(at, at + needle.length) }), text.slice(at + needle.length)];
}

const pageUrl = (result, name) => {
  const url = result.pages.find((p) => p.name === name)?.url;
  return url && /^https?:/.test(url) ? url : '';
};

function sourceLink(result, page, quote) {
  const url = pageUrl(result, page);
  if (!url) return el('span', { className: 'source', textContent: `Source: ${page} text` });
  return el('a', { className: 'source', href: quote ? proofUrl(url, quote) : url, target: '_blank', rel: 'noopener noreferrer', textContent: quote ? `See it on their ${page} page ↗` : `Source: ${page} page`,
    title: quote ? 'Opens the live page at this quote. If nothing is highlighted, the page may have changed since the check.' : '' });
}

let uid = 0;
function quoteView(item, c, quote = c.quote) {
  // Offline hints have no chunk, so the whole page text stands in.
  const text = c.chunk || item.pageText[c.page] || '';
  const pre = el('pre', { id: `chunk-${++uid}`, hidden: true, tabIndex: 0 });
  const button = el('button', { type: 'button', className: 'quote' }, el('q', { textContent: quote }), el('span', { className: 'toggle', textContent: 'Show passage' }));
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', pre.id);
  button.onclick = () => {
    pre.hidden = !pre.hidden;
    button.setAttribute('aria-expanded', String(!pre.hidden));
    button.lastChild.textContent = pre.hidden ? 'Show passage' : 'Hide passage';
    if (pre.hidden) return;
    pre.replaceChildren(...highlighted(text, quote));
    const mark = pre.querySelector('mark');
    if (!mark) pre.prepend(el('strong', { className: 'missing', textContent: 'These exact words are not in this passage.\n\n' }));
    if (mark) pre.scrollTop = mark.offsetTop - pre.offsetTop - 40;
  };
  return [button, sourceLink(item.result, c.page, quote), pre];
}

function criterionView(item, c, index) {
  const { domain } = item.result;
  const trap = session.trap?.domain === domain && session.trap.index === index ? session.trap : null;
  const [state, label] = c.struck ? ['struck', 'Struck'] : c.hint ? ['open', 'Hint only'] : { yes: ['yes', 'Yes'], no: ['no', 'No'], unknown: ['open', 'Not shown'] }[c.met];
  const box = el('li', { className: 'criterion' }, el('span', { className: `answer ${state}`, textContent: label }), el('p', { textContent: c.text }));
  if (c.struck) {
    box.append(el('p', { className: 'struck' }, el('s', { textContent: c.quote || '(no quote given)' }), el('span', { className: 'tag', textContent: STRUCK[c.struckReason] ?? 'Struck' })));
  } else if (c.quote) {
    if (c.hint) box.append(el('p', { className: 'note', textContent: 'Unchecked hint, not evidence:' }));
    box.append(...quoteView(item, c, trap?.state === 'hidden' ? trap.quote : c.quote));
    if (trap && trap.state !== 'hidden') box.append(el('p', { className: 'trap-out', textContent: `The planted quote was here: “${trap.quote}”. The real one is back.` }));
    else if (session.trapMode && c.verified) box.append(el('button', { type: 'button', className: 'flag', textContent: 'This quote is planted', onclick: (e) => flagQuote(domain, index, e.target) }));
  }
  return box;
}

function decisionView(domain, item) {
  const { result } = item;
  const d = item.decision ?? {};
  const unclear = result.verdict === 'unclear';
  const radios = [['approve', unclear ? 'Approve' : `Approve: ${VERDICT[result.verdict]}`], ['edit', 'Edit'], ['reject', 'Reject']].map(([value, text]) => {
    const input = el('input', { type: 'radio', name: 'decision-' + domain, value, checked: d.action === value, disabled: value === 'approve' && unclear });
    return el('label', {}, input, el('span', { textContent: text }));
  });
  const verdict = el('select', {}, ...[['', 'Choose…'], ['fit', 'Fit'], ['not fit', 'Not fit']].map(([value, textContent]) => el('option', { value, textContent })));
  verdict.value = d.verdict ?? '';
  const verdictRow = el('label', {}, 'Your verdict', verdict);
  const reason = el('input', { value: d.reason ?? '', maxLength: 300 });
  const reasonLabel = el('span');
  const counter = el('span', { className: 'count', 'aria-live': 'polite' });
  const phrase = el('input', { maxLength: 160, placeholder: 'e.g. physical goods' });
  const save = el('input', { type: 'checkbox' });
  const addRule = el('button', { type: 'button', className: 'secondary', textContent: 'Apply rule and re-run', disabled: true, onclick: () => rerunWithRule(phrase.value.trim()) });
  const ruleFields = el('div', { hidden: true },
    el('label', {}, 'Reject any site that says (3 characters or more)', phrase), addRule);
  const rule = el('div', { className: 'save-rule' }, el('label', { className: 'check' }, save, el('span', { textContent: 'Save as 0-token rule for next run' })), ruleFields);
  const state = el('p', { className: 'state' });
  const box = el('fieldset', { className: 'decision' }, el('legend', { textContent: 'Your decision' }),
    el('div', { className: 'segmented' }, ...radios),
    unclear && el('p', { className: 'note', textContent: 'Unclear cannot be approved — click Edit or Reject and add a 10+ character reason.' }),
    verdictRow, el('label', {}, reasonLabel, counter, reason), rule, state);

  // Shows only the fields this choice needs.
  const sync = () => {
    const now = item.decision;
    const final = now && finalVerdict(result, now);
    const overrides = Boolean(now) && (now.action === 'reject' || (Boolean(final) && final !== result.verdict));
    verdictRow.hidden = now?.action !== 'edit';
    reasonLabel.textContent = overrides ? 'Reason (required)' : 'Reason (optional)';
    // An exclusion rule only makes sense for a company you turn down.
    rule.hidden = !(overrides && final === 'not fit');
    const len = reason.value.trim().length;
    counter.hidden = !overrides;
    counter.className = 'count' + (len >= 10 ? ' ready' : '');
    counter.textContent = len >= 10 ? `Ready (${len} chars)` : `${len} / 10 chars min`;
    const pending = pendingReason(item);
    state.textContent = pending || `Decided: ${VERDICT[final]}`;
    box.classList.toggle('done', !pending);
    // An undecided Unclear lead is what keeps the download locked, so it is marked red.
    box.classList.toggle('need', unclear && Boolean(pending));
    if (unclear && pending) state.textContent = 'Needs your decision: edit or reject (Unclear cannot be approved)';
  };
  box.addEventListener('input', (event) => {
    if (event.target === save) return void (ruleFields.hidden = !save.checked);
    if (event.target === phrase) return void (addRule.disabled = phrase.value.trim().length < 3);
    const action = box.querySelector('input[type=radio]:checked')?.value;
    item.decision = action ? { action, reason: reason.value, t: Math.round((Date.now() - session.started) / 1000), ...(action === 'edit' && { verdict: verdict.value }) } : null;
    $('blockers').replaceChildren();
    sync();
    updateStatus();
    // The next control the decision needs gets the cursor.
    if (event.target.type === 'radio' && action === 'edit') verdict.focus();
    else if (event.target.type === 'radio' && action === 'reject') reason.focus();
    else if (event.target === verdict && verdict.value) reason.focus();
  });
  sync();
  return box;
}

function card(domain, item, error) {
  if (!item) return el('li', { className: 'lead waiting' }, el('h3', { textContent: domain }), el('p', { className: error ? 'error' : 'note', textContent: error ?? 'Waiting…' }));
  const { result } = item;
  const t = result.telemetry;
  const guess = guessOf(domain);
  const free = result.reused || t.short_circuited_by_rule;
  const origin = t.source_type === 'snapshot' ? (free ? 'Sample / Cached — 0 API calls' : result.status === 'offline' ? 'saved pages, no model answer' : 'saved pages, live model') : result.reused ? 'Reused model answer — 0 tokens' : result.pages[0]?.name === 'pasted' ? 'pasted text' : `${t.source_type} pages`;
  const verified = result.criteria.filter((c) => c.verified).length;
  const struck = result.criteria.filter((c) => c.struck).length;
  const verdictText = result.disqualifier ? 'Not fit · rule' : result.verdict === 'unclear' && result.criteria.length ? `Unclear · ${verified}/${result.criteria.length} criteria verified` : VERDICT[result.verdict];

  const quotes = result.criteria.filter((c) => c.verified).map((c) => c.quote.toLowerCase());
  const reused = quotes.some((q, i) => quotes.indexOf(q) !== i);
  const head = el('div', { className: 'lead-head' }, el('span', { className: 'avatar', ariaHidden: 'true', textContent: domain[0].toUpperCase() }), el('h3', { textContent: domain }),
    el('span', { className: `verdict ${result.verdict.replace(' ', '-')}`, textContent: verdictText }),
    reused && el('span', { className: 'verdict reused-badge', textContent: 'Reused quote' }),
    struck > 0 && el('span', { className: 'verdict struck-count', textContent: `${struck} ${struck === 1 ? 'quote' : 'quotes'} struck` }),
    guess && el('span', { className: 'guess' + (clashes(result) ? ' clash' : guess === result.verdict ? ' agree' : ''),
      textContent: `Your guess vs. evidence: ${clashes(result) ? 'Clash' : guess === result.verdict ? 'Agree' : 'Inconclusive'} (you said ${VERDICT[guess].toLowerCase()})` }));

  const main = el('div', { className: 'evidence' });
  const side = el('div', { className: 'side' });
  if (result.disqualifier) {
    const q = result.disqualifier;
    main.append(el('p', { textContent: `Rejected by your rule, no AI used, 0 tokens. ${q.rule}` }), q.quote && el('blockquote', {}, el('q', { textContent: q.quote })), q.quote && sourceLink(result, q.page, q.quote) || '');
  }
  if (result.status === 'offline') main.append(el('p', { className: 'error', textContent: `Offline fallback, no AI answer (${result.notice}). Read the hints and decide yourself.` }));
  if (result.status === 'unreadable') main.append(el('p', { className: 'error', textContent: 'This site could not be read. Paste the page text, or decide yourself.' }));
  if (result.criteria.length) main.append(el('ul', { className: 'criteria' }, ...result.criteria.map((c, i) => criterionView(item, c, i))));
  if (reused) main.append(el('p', { className: 'dupe', role: 'note', textContent: 'Reused quote across criteria — verify relevance. The same words back 2 or more answers.' }));

  if (result.doubt) side.append(el('div', { className: 'doubt' }, el('h4', { textContent: 'Why this lead might still fail' }), el('p', { textContent: result.doubt }), el('p', { className: 'fine', textContent: 'Model opinion. Code did not check it.' })));
  const pages = el('div', { className: 'pages' }, el('ul', {},
    ...result.pages.map((p) => el('li', {}, el('span', { className: 'answer yes', textContent: 'Read' }), sourceLink(result, p.name))),
    ...result.errors.map((e) => el('li', {}, el('span', { className: 'answer no', textContent: 'Not read' }), el('span', { textContent: e })))));
  if (result.status === 'unreadable' || result.status === 'offline' || result.errors.length) {
    const box = el('textarea', { rows: 4 });
    const retry = el('button', { type: 'button', className: 'secondary', textContent: 'Check this text instead' });
    const failure = el('p', { className: 'error', role: 'alert' });
    retry.onclick = async () => {
      // An empty box would silently fetch the site again instead.
      if (!box.value.trim()) return void (failure.textContent = 'Paste the page text first.');
      const current = session;
      failure.textContent = '';
      retry.disabled = true;
      try {
        await analyse(domain, box.value);
        if (session === current) showCard(domain);
      } catch (e) {
        failure.textContent = e.message;
        retry.disabled = false;
      }
    };
    // With nothing to judge, pasting is the main way forward, so it sits beside the error.
    (result.status === 'assessed' ? pages : main).append(el('details', {}, el('summary', { textContent: 'Paste the page text yourself' }), el('label', {}, 'Page text', box), retry, failure));
  }
  side.append(decisionView(domain, item));

  const details = el('div', { className: 'meta' }, el('p', { textContent: `${origin} · fetch ${t.fetch_status} · ${t.model_used ?? 'no model'}${t.fallback_triggered ? ' (fallback)' : ''} · ${t.tokens_in} in / ${t.tokens_out} out · ${t.latency_ms} ms · ${t.quotes_verified} verified, ${t.quotes_struck_out} struck${t.short_circuited_by_rule ? ' · skipped by rule' : ''}` }));
  const list = el('div', { className: 'tabs light', role: 'tablist', ariaLabel: `${domain} details` });
  const panes = [['Evidence', main], [result.errors.length ? `Pages · ${result.errors.length} not read` : 'Pages', pages], ['Run details', details]].map(([label, panel], i) => {
    const tab = el('button', { type: 'button', role: 'tab', id: `tab-${++uid}`, textContent: label, tabIndex: i ? -1 : 0, ariaSelected: String(!i) });
    // Cards are wired before they join the page, so the tab holds its panel directly.
    tab.panel = panel;
    panel.role = 'tabpanel';
    panel.hidden = i > 0;
    panel.setAttribute('aria-labelledby', tab.id);
    list.append(tab);
    return panel;
  });
  tabs(list);
  return el('li', { className: 'lead' }, head, el('div', { className: 'lead-body' }, el('div', { className: 'main' }, list, ...panes), side));
}

const sampleMode = () => sampleLoaded && !$('live').checked;

// Saved answers only cover the sample as loaded. Anything else may reach the model.
function sampleUntouched() {
  const tidy = (text) => text.replace(/\s+/g, ' ').trim();
  return tidy($('product').value) === SAMPLE.product && lines('criteria').map(tidy).join('\n') === SAMPLE.criteria &&
    listed().every((d) => SAMPLE.urls.split('\n').includes(d)) && SAMPLE.excluded.split('\n').every((p) => lines('excluded').includes(p));
}

function updateBar() {
  const items = session ? [...session.items.values()] : [];
  const results = items.map((i) => i.result);
  const calls = results.filter((r) => (r.status === 'assessed' && !r.reused) || r.status === 'offline').length;
  const saved = !calls && results.every((r) => r.telemetry.source_type === 'snapshot');
  // While a run is in progress, "0 API calls" is only promised for the untouched sample.
  const sample = session ? session.run.sample && saved && !session.pasting && (session.untouched || (!session.busy && results.length === session.run.domains.length)) : sampleMode() && sampleUntouched();
  const maybe = session ? session.run.sample && saved && !session.pasting : sampleMode();
  $('barMode').textContent = sample ? 'Sample · 0 API calls' : maybe ? 'Sample · may call the model' : session ? `Live · ${calls} model ${calls === 1 ? 'call' : 'calls'}` : 'Live';

  const sum = (k) => results.reduce((n, r) => n + Number(r.telemetry[k]), 0);
  const skipped = sum('short_circuited_by_rule');
  $('barSkipped').textContent = `${skipped} ${skipped === 1 ? 'lead' : 'leads'}, 0 tokens`;
  $('barTokens').textContent = `${(sum('tokens_in') + sum('tokens_out')).toLocaleString('en-US')} used, $0.00 free`;

  const models = [...new Set(results.map((r) => r.telemetry.model_used).filter(Boolean))];
  const flags = [];
  if (results.some((r) => r.telemetry.model_used === BACKUP_MODEL || (r.telemetry.fallback_triggered && r.telemetry.model_used))) flags.push(`Backup model used: ${BACKUP_MODEL}`);
  if (results.some((r) => r.status === 'offline')) flags.push('Offline fallback: no AI');
  $('barModel').textContent = flags.join(' · ') || models.join(', ') || (results.length ? 'No model needed' : 'Not run yet');
  $('barModel').classList.toggle('flag', flags.length > 0);
}

function tick() {
  if (!session) return void ($('barTime').textContent = '0:00');
  const s = Math.round(((session.frozen ?? Date.now()) - session.started) / 1000);
  $('barTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// --- Trap mode ---
const trapOpen = () => session?.trap?.state === 'hidden';

function endTrap(state) {
  const { trap, items } = session;
  trap.state = state;
  // A decision made while looking at invented evidence does not stand.
  const item = items.get(trap.domain);
  trap.redo = Boolean(item.decision);
  item.decision = null;
  showCard(trap.domain);
  const card = [...$('leads').children].find((li) => li.dataset.domain === trap.domain);
  card.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}

function flagQuote(domain, index, button) {
  if (!trapOpen()) return;
  if (session.trap.domain === domain && session.trap.index === index) return endTrap('caught');
  session.trap.wrong += 1;
  button.disabled = true;
  button.textContent = 'Real: code found these words on the page';
  renderTrap();
}

function trapLine() {
  const { trap } = session;
  if (!trap) return 'off';
  const wrong = `${trap.wrong} real ${trap.wrong === 1 ? 'quote' : 'quotes'} wrongly flagged`;
  return { hidden: 'planted quote still on the board', caught: `founder caught the planted quote, ${wrong}`, revealed: `founder missed the planted quote and revealed it, ${wrong}`, removed: 'planted quote removed when the lead was re-checked' }[trap.state];
}

function renderTrap() {
  const { trap, trapMode, busy } = session;
  $('trapNote').hidden = !trapMode;
  $('review').classList.toggle('trap-on', trapOpen());
  // Offered last, so the founder looks for it first.
  $('trapReveal').hidden = !trapOpen() || busy || [...session.items.values()].some(pendingReason);
  if (!trapMode) return;
  const redo = trap?.redo ? ` Decide ${trap.domain} again with the real evidence.` : '';
  const text = busy ? ['Trap mode', 'One quote will be swapped for an invented one when every company is checked.']
    : !trap ? ['No trap this time', 'There was no verified quote to hide one behind.']
      : { hidden: ['One quote on this board is planted', `Open the passages, find the words that are not there, and flag them.${trap.wrong ? ` Wrong flags so far: ${trap.wrong}.` : ''}`],
        caught: ['You caught it', `The planted quote was on ${trap.domain}.${trap.wrong ? ` Wrong flags: ${trap.wrong}.` : ''}${redo}`],
        revealed: ['This one got past you', `The planted quote was on ${trap.domain}. A quote that sounds right still needs checking.${redo}`],
        removed: ['Trap removed', `${trap.domain} was re-checked, so its planted quote is gone.`] }[trap.state];
  $('trapNote').replaceChildren(el('strong', { textContent: text[0] }), el('span', { textContent: text[1] }));
  $('trapNote').className = `trap-note ${trap?.state ?? ''}`;
}
$('trapReveal').addEventListener('click', () => endTrap('revealed'));

function updateStatus(message) {
  clearFiles();
  const { domains } = session.run;
  const items = [...session.items.values()];
  const pending = domains.filter((d) => pendingReason(session.items.get(d))).length;
  $('status').textContent = message ?? `${items.length} of ${domains.length} companies checked.`;
  $('lock').textContent = pending ? `Locked — ${pending} of ${domains.length} leads pending decision` : trapOpen() ? 'Locked — find the planted quote, or reveal it' : `Unlocked — all ${domains.length} leads decided`;
  $('exportBar').classList.toggle('open', !pending && !trapOpen());
  $('export').disabled = pending > 0 || session.busy || trapOpen();
  $('next').hidden = !pending;
  $('next').textContent = `Jump to next undecided (${pending})`;
  $('progress').style.width = `${((domains.length - pending) / domains.length) * 100}%`;
  // The run timer stops when the last decision is made and restarts if one is undone.
  session.frozen = !pending && !session.busy && !trapOpen() ? (session.frozen ?? Date.now()) : null;
  tick();
  if (!pending && !session.busy && !trapOpen() && items.length) {
    showRecap(items);
    saveStudy(items);
  }
  renderTrap();
  renderFilters();
  if (!session.busy) setStep(pending || trapOpen() ? 2 : 3);
  renderRules();
  updateBar();
}

// How the founder's own calls compared with the evidence. No labels exist at run time, so this is agreement, not accuracy.
function calibLine(items) {
  const guessed = items.filter((i) => guessOf(i.result.domain));
  const agree = guessed.filter((i) => i.result.verdict !== 'unclear' && guessOf(i.result.domain) === i.result.verdict).length;
  const clash = guessed.filter((i) => clashes(i.result)).length;
  const changed = items.filter((i) => finalVerdict(i.result, i.decision) !== i.result.verdict).length;
  return `Blind calls: ${guessed.length} made, ${agree} agreed with the evidence, ${clash} clashed, ${guessed.length - agree - clash} inconclusive · The human step changed the tool's verdict on ${changed} of ${items.length} leads`;
}

function showRecap(items) {
  $('recapText').textContent = recapLine(items);
  $('calib').textContent = calibLine(items);
  $('calib').hidden = false;
  $('seal').textContent = 'Server re-checks every decision on download';
  $('recap').hidden = false;
}

// Pills with live counts; filtering only hides cards, so typed decisions stay.
let filter = 'all';
const FILTERS = [['all', 'All', () => true], ['need', 'Needs decision', (i) => Boolean(pendingReason(i))], ['struck', 'Struck quotes', (i) => i.result.criteria.some((c) => c.struck)],
  ['clash', 'Clashes', (i) => clashes(i.result)], ['fit', 'Fit', (i) => i.result.verdict === 'fit'], ['notfit', 'Not fit', (i) => i.result.verdict === 'not fit' && !i.result.disqualifier], ['rule', 'Rule-skipped', (i) => Boolean(i.result.disqualifier)]];
function renderFilters() {
  const items = [...session.items.values()];
  $('filters').replaceChildren(...FILTERS.map(([key, label, test]) => {
    const b = el('button', { type: 'button', className: 'pill' + (filter === key ? ' on' : ''), textContent: `${label} ${items.filter(test).length}` });
    b.setAttribute('aria-pressed', String(filter === key));
    b.onclick = () => { filter = key; renderFilters(); };
    return b;
  }));
  const test = FILTERS.find(([k]) => k === filter)[2];
  for (const li of $('leads').children) {
    const item = session.items.get(li.dataset.domain);
    li.hidden = filter !== 'all' && !(item && test(item));
  }
}

// Moves keyboard focus and the view to the first lead that still blocks the download.
function focusUndecided() {
  const input = $('leads').querySelector('.decision.need input:not(:disabled), .decision:not(.done) input:not(:disabled)');
  input?.closest('.lead')?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  input?.focus({ preventScroll: true });
  const lead = input?.closest('.lead');
  lead?.classList.remove('spot');
  void lead?.offsetWidth;
  lead?.classList.add('spot');
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'j' && !e.ctrlKey && !e.metaKey && !e.altKey && session && !$('check').hidden && !$('review').hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) focusUndecided();
});
$('next').addEventListener('click', focusUndecided);

// Page tabs. Switching never touches the run, so a review is exactly as it was left.
const openPage = tabs($('nav'), () => window.scrollTo(0, 0));
$('startCheck').addEventListener('click', () => { openPage($('tabCheck')); $('tabCheck').focus(); });
const heroSign = display($('heroDots'), 'VERIFIED', '#ffd84d');
tabs($('specTabs'), (tab) => (tab.id === 'specYesTab' ? heroSign('VERIFIED', '#ffd84d') : heroSign('STRUCK', '#ff5a4f')));
const howSign = display($('howDots'), 'READ', '#fff');
tabs($('howTabs'), (tab) => howSign(tab.dataset.word, '#fff'));
tabs($('resultTabs'));
for (const row of document.querySelectorAll('.dots')) {
  const { total, match, opposite, unclear } = row.dataset;
  const groups = [['match', match, 'matched'], ['unclear', unclear, 'left to a human'], ['opposite', opposite, 'said the opposite']];
  const grid = el('div', { className: 'dot-grid', ariaHidden: 'true' });
  for (const [kind, n] of groups) for (let i = 0; i < n; i++) grid.append(el('i', { className: kind }));
  [...grid.children].forEach((dot, i) => dot.style.setProperty('--i', String(i)));
  row.append(grid, el('ul', {}, ...groups.map(([kind, n, label]) => el('li', { className: kind }, el('b', { textContent: n }), el('span', { textContent: `of ${total} ${label}` })))));
}
$('copyRecap').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('recapText').textContent);
    $('copyRecap').textContent = 'Copied';
  } catch {
    $('copyRecap').textContent = 'Select the line and copy';
  }
});

function renderRules() {
  const results = [...session.items.values()].map((i) => i.result);
  const rules = lines('excluded');
  $('rules').replaceChildren(...rules.map((phrase) => {
    const n = results.filter((r) => r.disqualifier?.rule === `Mentions "${phrase}"`).length;
    return el('li', {}, el('q', { textContent: phrase }), el('span', { textContent: `${n} skipped` }), session.added.has(phrase) && el('strong', { textContent: 'added in review' }));
  }));
  if (!rules.length) $('rules').append(el('li', { textContent: 'None yet. Reject a lead to add one.' }));
}

// Only the changed card is rebuilt, so typing in another card is never interrupted.
function showCard(domain, error) {
  const fresh = card(domain, session.items.get(domain), error);
  const old = [...$('leads').children].find((li) => li.dataset.domain === domain);
  fresh.dataset.domain = domain;
  fresh.style.setProperty('--i', String($('leads').children.length));
  if (old) old.replaceWith(fresh);
  else $('leads').append(fresh);
  updateStatus();
}

function sortCards() {
  const rank = (li) => (session.items.has(li.dataset.domain) ? risk(session.items.get(li.dataset.domain)) : 9);
  $('leads').append(...[...$('leads').children].sort((a, b) => rank(a) - rank(b)));
}

async function run(guesses, earlier) {
  const rerun = Boolean(earlier);
  const errorBox = rerun ? $('blockers') : $('blindError');
  errorBox.replaceChildren();
  $('go').disabled = true;
  // Same test as lib/api.js: a mistyped key would fail every company with no way to retry.
  const key = $('apiKey').value.trim();
  if (key && !/^gsk_[A-Za-z0-9]{20,100}$/.test(key)) {
    const message = 'That does not look like a Groq key. Fix or clear it in the top bar.';
    errorBox.replaceChildren(rerun ? el('li', { textContent: message }) : message);
    $('go').disabled = false;
    return;
  }
  const previous = session;
  const untouched = sampleUntouched();
  const profile = { product: $('product').value, criteria: lines('criteria'), excludedPhrases: lines('excluded') };
  try {
    const { status, json } = await post('/api/start', { urls: lines('urls'), profile, guesses, sample: sampleMode() });
    if (status !== 200) throw new Error(json.error);
    // "Start again" during a re-run must not bring the old review back.
    if (rerun && session !== previous) return;
    session = { ...json, items: new Map(), busy: true, untouched, pasting: 0, trapMode: $('trap').checked && !study, trap: rerun && previous.trap?.state !== 'hidden' ? previous.trap : null, started: rerun ? session.started : Date.now(), added: rerun ? session.added : new Set() };
  } catch (e) {
    errorBox.replaceChildren(rerun ? el('li', { textContent: e.message }) : e.message);
    $('go').disabled = false;
    return;
  }
  const current = session;
  $('leads').replaceChildren();
  if (!rerun) showView('review');
  current.run.domains.forEach((d) => showCard(d));
  const failed = new Map();
  for (const domain of current.run.domains) {
    updateStatus(`Checking ${domain}…`);
    try {
      await analyse(domain);
      // A decision carries over only if the tool's verdict did not change.
      const before = earlier?.get(domain);
      const now = current.items.get(domain);
      const misled = rerun && previous.trap?.state === 'hidden' && previous.trap.domain === domain;
      if (before && !misled && now?.result.verdict === before.result.verdict) now.decision = before.decision;
    } catch (e) {
      failed.set(domain, e.message);
    }
    if (session !== current) return;
    showCard(domain, failed.get(domain));
  }
  current.busy = false;
  if (current.trapMode && !current.trap) {
    current.trap = plant([...current.items.values()]);
    if (current.trap) showCard(current.trap.domain);
  }
  sortCards();
  updateStatus(rerun ? `Re-run finished. ${[...current.items.values()].filter((i) => i.result.disqualifier).length} companies skipped by rule at 0 tokens.` : undefined);
  $('blockers').replaceChildren(...[...failed].map(([d, m]) => el('li', { textContent: `${d}: ${m}` })));
  if (!rerun) focusUndecided();
}

async function rerunWithRule(phrase) {
  if (phrase.length < 3) return;
  if (!lines('excluded').includes(phrase)) {
    // The server keeps only the first 10 phrases, so an 11th would be silently ignored.
    if (lines('excluded').length >= 10) return void $('blockers').replaceChildren(el('li', { textContent: 'There are already 10 rules. Remove one in step 1 to add another.' }));
    $('excluded').value = [...lines('excluded'), phrase].join('\n');
  }
  session.added.add(phrase);
  renderRules();
  await run(session.run.guesses, session.items);
  $('rules').scrollIntoView({ block: 'center' });
}

// Page and model text is data: flatten it and escape what Markdown or HTML would act on.
const md = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>#|~&@]/g, '\\$&')
  .replace(/:(?=\/\/)/g, '\\:').replace(/(www)\./gi, '$1\\.');

function recapLine(results) {
  const t = results.map((r) => r.result.telemetry);
  const sum = (k) => t.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const s = Math.max(1, Math.round(((session.frozen ?? Date.now()) - session.started) / 1000));
  return `${results.length} leads decided in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} (${(s / results.length).toFixed(1)}s/lead, checks included) · ${(sum('tokens_in') + sum('tokens_out')).toLocaleString('en-US')} tokens (€0.00) · ${sum('quotes_verified')} verified, ${sum('quotes_struck_out')} struck`;
}

function auditTrail(run, results, recap) {
  const out = ['# LeadCheck audit trail', '',
    `- Run: ${md(run.id)}`, `- Started: ${md(run.startedAt)}`, `- Exported: ${new Date().toISOString()}`, `- Mode: ${md($('barMode').textContent)}`, `- Recap: ${recap}`, `- Calibration: ${calibLine(results)}`, `- Trap mode: ${trapLine()}`,
    `- Product: ${md(run.profile.product)}`, '', '## Criteria', '', ...run.profile.criteria.map((c, i) => `${i + 1}. ${md(c)}`),
    '', '## Active rules', '', ...(run.profile.excludedPhrases.length ? run.profile.excludedPhrases.map((p) => `- ${md(p)}`) : ['- none'])];
  const link = (result, page) => (pageUrl(result, page) ? `<${pageUrl(result, page).replace(/[<>\s]/g, encodeURIComponent)}>` : `${md(page)} text`);
  for (const domain of run.domains) {
    const { result, decision } = results.find((r) => r.result.domain === domain);
    const guess = run.guesses[domain];
    out.push('', `## ${md(domain)}`, '',
      `- Your verdict: **${VERDICT[finalVerdict(result, decision)]}** (${decision.action})`,
      `- Your reason: ${md(decision.reason) || 'none given'}`,
      `- Tool verdict: ${VERDICT[result.verdict]}`,
      `- Your guess before the AI: ${guess ? `${VERDICT[guess]} (${result.verdict === 'unclear' ? 'inconclusive' : guess === result.verdict ? 'agree' : 'clash'})` : 'not asked'}`);
    if (result.disqualifier) out.push(`- Skipped by rule: ${md(result.disqualifier.rule)}`, `  - Quote: ${md(result.disqualifier.quote)}`, `  - Source: ${link(result, result.disqualifier.page)}`);
    if (result.status === 'offline') out.push(`- No AI answer: ${md(result.notice)}`);
    for (const c of result.criteria) {
      out.push(`- Criterion: ${md(c.text)}`, `  - Answer: ${c.met}`);
      if (c.struck) out.push(`  - ${STRUCK[c.struckReason] ?? 'Struck'}: ~~${md(c.quote)}~~`);
      else if (c.verified) out.push(`  - Verified quote: "${md(c.quote)}"`, `  - Source: ${link(result, c.page)}`);
      else if (c.quote) out.push(`  - Unchecked hint: "${md(c.quote)}"`);
    }
    if (result.doubt) out.push(`- Why this lead might still fail (model opinion, unchecked): ${md(result.doubt)}`);
    if (result.errors.length) out.push(`- Unreadable pages: ${result.errors.map(md).join('; ')}`);
    out.push(`- Telemetry: ${Object.entries(result.telemetry).map(([k, v]) => `${k}=${md(v ?? 'none')}`).join(', ')}`);
  }
  return out.join('\n') + '\n';
}

// The links stay on screen: browsers often block the second of two automatic downloads.
function fileLink(name, type, text, label) {
  return el('a', { href: URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })), download: name, textContent: label });
}

// A changed review makes the last files stale.
function clearFiles() {
  for (const a of $('files').querySelectorAll('a')) URL.revokeObjectURL(a.href);
  $('files').replaceChildren();
  $('recap').hidden = true;
  $('calib').hidden = true;
  $('copyRecap').textContent = 'Copy recap';
}

$('setup').addEventListener('submit', (event) => {
  event.preventDefault();
  const problem = !lines('criteria').length ? 'Add at least one thing a good customer must have' : !listed().length ? 'Add at least one company website' : social().length ? 'Remove the social network addresses: public company websites only' : '';
  $('formError').textContent = problem;
  if (problem) return;
  if (study) study.started ||= Date.now();
  renderGuesses();
  $('blindError').textContent = '';
  $('go').disabled = false;
  showView('blind');
});

$('blind').addEventListener('submit', (event) => {
  event.preventDefault();
  run(pickedGuesses());
});

$('back').addEventListener('click', () => showView('setup'));
$('blind').addEventListener('change', () => $('blindError').replaceChildren());

$('export').addEventListener('click', async () => {
  const { run: started, signature } = session;
  const results = [...session.items.values()].map(({ result, signature, decision }) => ({ result, signature, decision }));
  let status, json;
  try {
    ({ status, json } = await post('/api/export', { run: started, signature, results }));
  } catch {
    json = { error: 'Could not reach the server. Nothing was exported.' };
  }
  // The review changed or was discarded while waiting: these files would be stale.
  if (session?.run !== started || results.some((r) => session.items.get(r.result.domain)?.decision !== r.decision)) return;
  const messages = status === 200 ? [] : [json.error, ...(json.blockers ?? [])];
  $('blockers').replaceChildren(...messages.map((m) => el('li', { textContent: m })));
  if (status !== 200) return;
  clearFiles();
  const recap = recapLine(results);
  showRecap(results);
  $('seal').textContent = 'HMAC-SHA256 verified · 422 guard passed';
  const csv = fileLink('leadcheck.csv', 'text/csv', '﻿' + json.csv, 'Save CSV');
  $('files').replaceChildren(el('span', { textContent: 'Files ready:' }), csv, fileLink('leadcheck-audit-trail.md', 'text/markdown', auditTrail(started, results, recap), 'Save audit trail (.md)'));
  csv.click();
});

$('restart').addEventListener('click', () => {
  if (!confirm('Discard this review and start again?')) return;
  session = null;
  $('guesses').replaceChildren();
  $('blockers').replaceChildren();
  showView('setup');
  updateBar();
  tick();
});

$('sample').addEventListener('click', () => {
  for (const [id, value] of Object.entries(SAMPLE)) $(id).value = value;
  sampleLoaded = true;
  $('liveRow').hidden = false;
  $('formError').textContent = '';
  $('sampleNote').textContent = `Sample loaded: ${listed().length} companies, saved answers. Continue to the blind call.`;
  updateBar();
  const next = $('setup').querySelector('[type=submit]');
  next.focus({ preventScroll: true });
  // A visible glide, not a jump: on a phone the button is far below this one.
  next.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
});

$('live').addEventListener('change', updateBar);

// --- Paste anything: companies are found in the browser, then the pasted text is thrown away ---
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function previewImport() {
  const { domains, personal, social: networks } = extractCompanies($('pasteText').value);
  const fresh = domains.filter((d) => !listed().includes(d));
  const room = Math.max(0, 20 - listed().length);
  $('pasteFound').replaceChildren(...fresh.slice(0, room).map((d) => el('li', { textContent: d })));
  const notes = [personal && `${plural(personal, 'personal address', 'personal addresses')} skipped`, networks && `${plural(networks, 'social network', 'social networks')} skipped`,
    domains.length > fresh.length && `${domains.length - fresh.length} already listed`, fresh.length > room && `${fresh.length - room} over the limit of 20`].filter(Boolean);
  $('pasteNote').textContent = !$('pasteText').value.trim() ? '' : [domains.length ? `${plural(domains.length, 'company', 'companies')} found` : 'No company websites found', ...notes].join(' · ');
  const n = Math.min(fresh.length, room);
  $('pasteAdd').disabled = !n;
  $('pasteAdd').textContent = n ? `Add ${plural(n, 'company', 'companies')}` : 'Add companies';
  return fresh.slice(0, room);
}
$('pasteText').addEventListener('input', previewImport);
$('pasteFile').addEventListener('change', async () => {
  const file = $('pasteFile').files[0];
  if (!file) return;
  if (file.size > 2_000_000) return void ($('pasteNote').textContent = 'That file is over 2 MB. Paste the useful part instead.');
  $('pasteText').value = await file.text();
  previewImport();
});
$('pasteAdd').addEventListener('click', () => {
  const fresh = previewImport();
  $('urls').value = [...lines('urls'), ...fresh].join('\n');
  $('pasteText').value = $('pasteFile').value = '';
  previewImport();
  $('pasteNote').textContent = `${plural(fresh.length, 'company', 'companies')} added. The pasted text was discarded.`;
  $('urls').dispatchEvent(new Event('input', { bubbles: true }));
});

// --- Timed study: ?study=A&t=O1 fills the form, turns extras off and times the session ---
const params = new URLSearchParams(location.search);
const study = SETS[params.get('study')] && ORDER[params.get('t')] ? { set: params.get('study'), tester: params.get('t'), started: 0 } : null;
if (study) {
  $('product').value = PROFILE.product;
  $('criteria').value = PROFILE.criteria.join('\n');
  $('excluded').value = PROFILE.excluded.join('\n');
  $('urls').value = SETS[study.set].join('\n');
  for (const id of ['sample', 'trapRow', 'paste']) $(id).hidden = true;
  $('studyNote').hidden = false;
  $('studyNote').textContent = `Study session ${study.tester}, set ${study.set}. Everything is filled in. The clock starts when you press Continue and stops when every company is decided.`;
}
function saveStudy(items) {
  if (!study) return;
  const verdicts = Object.fromEntries(items.map((i) => [i.result.domain, finalVerdict(i.result, i.decision)]));
  if (!SETS[study.set].every((d) => verdicts[d])) return;
  const line = resultLine({ ...study, arm: 'tool', seconds: Math.round((session.frozen - study.started) / 1000), verdicts, offline: items.filter((i) => i.result.status !== 'assessed' && i.result.status !== 'disqualified').length });
  localStorage.setItem(storeKey(study.tester, 'tool'), line);
  $('studyNote').textContent = 'Done, your time is saved. Go back to the study tab to continue.';
}
$('setup').addEventListener('input', updateBar);
// Same list as PERSONAL in lib/api.js: the server refuses these too.
const SOCIAL = /(^|\.)(linkedin\.com|x\.com|twitter\.com|facebook\.com|instagram\.com|tiktok\.com)$/;
const social = () => listed().filter((d) => SOCIAL.test(d));
function updateCounts() {
  $('cCrit').textContent = `${lines('criteria').length} / 6 criteria`;
  $('cUrls').textContent = `${listed().length} / 20 domains`;
  $('cRules').textContent = `${lines('excluded').length} / 10 rules`;
  $('urlWarn').textContent = social().length ? `${social()[0]} is a social network. LeadCheck reads public company websites only, never personal profiles.` : '';
  $('keyDot').classList.toggle('on', /^gsk_[A-Za-z0-9]{20,100}$/.test($('apiKey').value.trim()));
}
$('setup').addEventListener('input', updateCounts);
$('apiKey').addEventListener('input', updateCounts);
$('sample').addEventListener('click', updateCounts);
setInterval(tick, 1000);
window.addEventListener('beforeunload', (e) => session && e.preventDefault());
updateBar();
updateCounts();
