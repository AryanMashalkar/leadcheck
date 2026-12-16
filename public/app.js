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

let sampleLoaded = false;
let session = null; // { run, signature, items: Map(domain -> {result, signature, pageText, decision}) }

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

function renderGuesses() {
  const box = $('guesses');
  const wanted = [...new Set(lines('urls').map(domainOf).filter((d) => d?.includes('.')))].slice(0, 2);
  const kept = Object.fromEntries([...box.querySelectorAll('input:checked')].map((i) => [i.dataset.domain, i.value]));
  box.hidden = !wanted.length;
  box.replaceChildren(box.querySelector('legend'), ...wanted.map((domain) => el('div', {}, el('strong', { textContent: domain + ': ' }),
    ...['fit', 'not fit'].map((v) => {
      const radio = el('input', { type: 'radio', name: 'guess-' + domain, value: v, checked: kept[domain] === v });
      radio.dataset.domain = domain;
      return el('label', {}, radio, v);
    }))));
}

async function post(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({ error: 'The server sent an unreadable answer' }));
  return { status: res.status, json };
}

// One company at a time: the free tier allows only a few requests per minute.
async function analyse(domain, pasted) {
  const current = session;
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
    return;
  }
}

// Companies that most need a human come first.
function risk({ result }) {
  if (result.status === 'unreadable' || result.status === 'offline') return 0;
  if (result.criteria.some((c) => c.struck)) return 1;
  return { unclear: 2, fit: 3, 'not fit': 4 }[result.verdict];
}

function highlight(pre, text, quote) {
  const needle = quote.toLowerCase().replace(/^["'.\s]+|["'.\s]+$/g, '');
  const at = needle ? text.replace(/\n/g, ' ').toLowerCase().indexOf(needle) : -1;
  if (at < 0) return pre.replaceChildren(text);
  const mark = el('mark', { textContent: text.slice(at, at + needle.length) });
  pre.replaceChildren(text.slice(0, at), mark, text.slice(at + needle.length));
  pre.scrollTop = mark.offsetTop - pre.offsetTop - 40;
}

function sourceLink(result, page) {
  const url = result.pages.find((p) => p.name === page)?.url;
  return url && /^https?:/.test(url) ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: `${page} page` }) : el('span', { textContent: `${page} text` });
}

function criterionView(item, c, show) {
  const answer = { yes: 'Yes', no: 'No', unknown: 'Not shown on the pages' }[c.met];
  const box = el('div', { className: 'criterion' }, el('div', { textContent: `${c.text}: ${answer}` }));
  if (c.struck) {
    const why = { short: 'quote too short to prove anything', wrong_chunk: 'quote is not in the cited passage', not_found: 'quote is not on the site' }[c.struckReason];
    box.append(el('div', { className: 'struck' }, 'Removed by the checker (' + why + '): ', el('s', { textContent: c.quote })));
  } else if (c.quote) {
    box.append(el('button', { type: 'button', className: 'quote', textContent: `${c.hint ? 'Unchecked hint: ' : ''}“${c.quote}”`, onclick: () => show(c.page, c.quote) }));
    box.append(sourceLink(item.result, c.page));
  }
  return box;
}

function decisionView(item) {
  const { result } = item;
  const d = item.decision ?? {};
  const choice = el('select', {},
    el('option', { value: '', textContent: 'Choose…' }),
    // "Unclear" cannot be approved: the founder has to call it.
    result.verdict !== 'unclear' && el('option', { value: 'approve', textContent: `Approve: ${VERDICT[result.verdict]}` }),
    el('option', { value: 'fit', textContent: 'I say: fit' }),
    el('option', { value: 'reject', textContent: 'Reject: not fit' }));
  choice.value = !d.action ? '' : d.action === 'edit' ? d.verdict : d.action;
  const reason = el('input', { value: d.reason ?? '', maxLength: 300, placeholder: 'One sentence' });
  const phrase = el('input', { maxLength: 160, placeholder: 'e.g. physical goods' });
  const addRule = el('button', { type: 'button', className: 'secondary', textContent: 'Add rule and re-run', onclick: () => rerunWithRule(phrase.value.trim()) });
  const rule = el('div', { hidden: d.action !== 'reject' }, el('label', {}, 'Turn this into a rule: reject any site that says', phrase), addRule);
  const save = () => {
    const v = choice.value;
    item.decision = !v ? null : v === 'fit' ? { action: 'edit', verdict: 'fit', reason: reason.value } : { action: v, reason: reason.value };
    $('blockers').replaceChildren();
    rule.hidden = v !== 'reject';
    updateStatus();
  };
  choice.onchange = save;
  reason.oninput = save;
  return el('div', { className: 'decision' }, el('label', {}, 'Your decision', choice), el('label', {}, 'Why (needed if you disagree with the tool)', reason), rule);
}

function card(domain, item) {
  if (!item) return el('li', { className: 'lead' }, el('h3', { textContent: domain }), el('p', { textContent: 'Waiting…' }));
  const { result, pageText } = item;
  const li = el('li', { className: 'lead ' + result.verdict.replace(' ', '-') });
  const pre = el('pre');
  const source = el('details', {}, el('summary', { textContent: 'Page text the quote came from' }), pre);
  const show = (page, quote) => {
    source.open = true;
    highlight(pre, pageText[page] ?? '', quote);
  };
  const guess = session.run.guesses[domain];
  const t = result.telemetry;
  const free = result.reused || t.short_circuited_by_rule;
  const origin = t.source_type === 'snapshot' ? (free ? 'Sample / Cached — 0 API calls' : 'saved pages, live model') : result.reused ? 'Reused model answer — 0 tokens' : `${t.source_type} pages`;
  li.append(el('h3', { textContent: domain }),
    el('p', {}, el('span', { className: 'tag', textContent: `Tool says: ${VERDICT[result.verdict]}` }), guess ? `. You guessed: ${VERDICT[guess]}` : ''),
    el('p', { className: 'note', textContent: `${origin} · fetch ${t.fetch_status} · ${t.model_used ?? 'no model'}${t.fallback_triggered ? ' (fallback)' : ''} · ${t.tokens_in} in / ${t.tokens_out} out · ${t.latency_ms} ms · ${t.quotes_verified} verified, ${t.quotes_struck_out} struck${t.short_circuited_by_rule ? ' · skipped by rule' : ''}` }));
  if (result.verdict === 'unclear' && result.criteria.length) {
    const open = result.criteria.filter((c) => c.met === 'unknown');
    li.append(el('p', {}, el('span', { className: 'pill', textContent: `${result.criteria.length - open.length}/${result.criteria.length} criteria verified · ${open.length} missing` }),
      ` ${open.map((c) => c.text).join('; ')}`));
  }
  if (result.disqualifier) {
    li.append(el('p', { textContent: `Rejected by your rule, no AI used. ${result.disqualifier.rule}` }), result.disqualifier.quote && el('blockquote', { textContent: result.disqualifier.quote }));
  }
  if (result.status === 'offline') li.append(el('p', { className: 'struck', textContent: `No AI answer (${result.notice}). Read the hints and decide yourself.` }));
  li.append(...result.criteria.map((c) => criterionView(item, c, show)));
  if (result.doubt) li.append(el('p', {}, el('strong', { textContent: 'Model opinion, not checked: ' }), result.doubt));
  if (result.criteria.some((c) => c.quote && !c.struck)) li.append(source);
  if (result.status === 'unreadable' || result.status === 'offline' || result.errors.length) {
    const box = el('textarea', { rows: 4 });
    const retry = el('button', { type: 'button', className: 'secondary', textContent: 'Check this text instead' });
    const error = el('p', { className: 'error', role: 'alert' });
    retry.onclick = async () => {
      retry.disabled = true;
      try {
        await analyse(domain, box.value);
        showCard(domain);
      } catch (e) {
        error.textContent = e.message;
        retry.disabled = false;
      }
    };
    li.append(el('details', {}, el('summary', { textContent: `Some pages could not be read${result.errors.length ? ': ' + result.errors.join('; ') : ''}` }), el('label', {}, 'Paste the page text', box), retry, error));
  }
  li.append(decisionView(item));
  return li;
}

function updateStatus(message) {
  const items = [...session.items.values()];
  const done = items.filter((i) => i.decision).length;
  const seconds = Math.round((Date.now() - session.started) / 1000);
  $('status').textContent = message ?? `${items.length} of ${session.run.domains.length} checked, ${done} decided. ${Math.floor(seconds / 60)} min ${seconds % 60} s so far.`;
  const t = items.map((i) => i.result.telemetry);
  const sum = (k) => t.reduce((n, x) => n + Number(x[k]), 0);
  const calls = items.filter((i) => i.result.status === 'assessed' && !i.result.reused).length;
  $('hud').textContent = `Frugality: ${calls} model calls · ${sum('tokens_in')} tokens in, ${sum('tokens_out')} out · ${sum('short_circuited_by_rule')} skipped by rule · ${t.filter((x) => x.source_type !== 'live').length} from saved or cached pages · ${sum('quotes_verified')} quotes verified, ${sum('quotes_struck_out')} struck`;
}

// Only the changed card is rebuilt, so typing in another card is never interrupted.
function showCard(domain) {
  const fresh = card(domain, session.items.get(domain));
  const old = [...$('leads').children].find((li) => li.dataset.domain === domain);
  fresh.dataset.domain = domain;
  if (old) old.replaceWith(fresh);
  else $('leads').append(fresh);
  updateStatus();
}

function sortCards() {
  const rank = (li) => (session.items.has(li.dataset.domain) ? risk(session.items.get(li.dataset.domain)) : 9);
  $('leads').append(...[...$('leads').children].sort((a, b) => rank(a) - rank(b)));
}

async function run(guesses, earlier = new Map()) {
  $('formError').textContent = '';
  $('go').disabled = true;
  const profile = { product: $('product').value, criteria: lines('criteria'), excludedPhrases: lines('excluded') };
  try {
    const { status, json } = await post('/api/start', { urls: lines('urls'), profile, guesses, sample: sampleLoaded && !$('live').checked });
    if (status !== 200) throw new Error(json.error);
    session = { ...json, items: new Map(), started: Date.now() };
  } catch (e) {
    $('formError').textContent = e.message;
    $('go').disabled = false;
    return;
  }
  const current = session;
  $('setup').hidden = true;
  $('review').hidden = false;
  $('export').disabled = true;
  $('leads').replaceChildren();
  current.run.domains.forEach(showCard);
  const failed = [];
  for (const domain of current.run.domains) {
    updateStatus(`Checking ${domain}…`);
    try {
      await analyse(domain);
      // A decision carries over only if the tool's verdict did not change.
      const before = earlier.get(domain);
      const now = current.items.get(domain);
      if (before && now?.result.verdict === before.result.verdict) now.decision = before.decision;
    } catch (e) {
      failed.push(`${domain}: ${e.message}`);
    }
    if (session !== current) return;
    showCard(domain);
  }
  sortCards();
  updateStatus();
  $('export').disabled = false;
  $('blockers').replaceChildren(...failed.map((f) => el('li', { textContent: f })));
}

function rerunWithRule(phrase) {
  if (phrase.length < 3) return;
  $('excluded').value = [...lines('excluded'), phrase].join('\n');
  run(session.run.guesses, session.items);
}

$('setup').addEventListener('submit', (event) => {
  event.preventDefault();
  run(Object.fromEntries([...$('guesses').querySelectorAll('input:checked')].map((i) => [i.dataset.domain, i.value])));
});

$('export').addEventListener('click', async () => {
  const results = [...session.items.values()].map(({ result, signature, decision }) => ({ result, signature, decision }));
  const { status, json } = await post('/api/export', { run: session.run, signature: session.signature, results });
  const messages = status === 200 ? [] : [json.error, ...(json.blockers ?? [])];
  $('blockers').replaceChildren(...messages.map((m) => el('li', { textContent: m })));
  if (status !== 200) return;
  const url = URL.createObjectURL(new Blob(['﻿' + json.csv], { type: 'text/csv;charset=utf-8' }));
  el('a', { href: url, download: 'leadcheck.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('restart').addEventListener('click', () => {
  if (!confirm('Discard this review and start again?')) return;
  session = null;
  $('review').hidden = true;
  $('setup').hidden = false;
  $('go').disabled = false;
  $('blockers').replaceChildren();
});

$('sample').addEventListener('click', () => {
  for (const [id, value] of Object.entries(SAMPLE)) $(id).value = value;
  sampleLoaded = true;
  $('liveRow').hidden = false;
  renderGuesses();
});

$('urls').addEventListener('input', renderGuesses);
window.addEventListener('beforeunload', (e) => session && e.preventDefault());
