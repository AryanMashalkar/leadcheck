import test from 'node:test';
import assert from 'node:assert/strict';
import { htmlToText, quoteFound, select, chunk } from '../lib/text.js';
import { isPublicIp, parseUrl, fetchCompany, safeFetch, findLinks, pageCache, shortError } from '../lib/fetch.js';
import { analyzeCompany, cache, cleanProfile, decide, numberChunks, verify, BUDGET } from '../lib/analyze.js';
import sample from '../data/sample.json' with { type: 'json' };
import { csvCell, sign } from '../lib/export.js';
import { analyze, exportRun, start } from '../lib/api.js';
import { callModel, MODELS, QuotaError } from '../lib/llm.js';
import { server } from '../server.js';

const PAGE = 'Acme sells billing software to small businesses.\nOur public REST API is documented for every customer.\n' + 'Filler sentence about the product. '.repeat(10);
const pages = () => [{ name: 'home', url: 'https://acme.test/', text: PAGE }];
const profile = cleanProfile({ product: 'x', criteria: ['Sells software to businesses', 'Has a public API'], excludedPhrases: ['uptime monitoring'] });
const reply = (criteria) => async () => ({ model: 'm', tokens: 100, data: { criteria, doubt: 'May already be served.' } });
const good = [
  { index: 1, met: 'yes', quote: 'Acme sells billing software to small businesses.', chunk: 'C1' },
  { index: 2, met: 'yes', quote: 'Our public REST API is documented for every customer.', chunk: 'C1' },
];

test('html becomes visible text only', () => {
  const t = htmlToText('<style>.a{}</style><script>var secret=1</script><p>Ship &amp; bill &#x1F600;</p><p>Don&rsquo;t</p>');
  assert.equal(t, "Ship & bill \u{1F600}\nDon't");
});

test('short concrete quotes pass; vague, partial or invented ones do not', () => {
  assert.ok(quoteFound('"sells billing software to small businesses."', PAGE));
  assert.ok(quoteFound('billing software', PAGE));
  for (const q of ['$29/mo', 'Book a demo', 'B2B SaaS']) assert.ok(quoteFound(q, 'Plans from $29/mo. B2B SaaS. Book a demo'), q);
  assert.ok(!quoteFound('software', PAGE));
  assert.ok(!quoteFound('Acme sells payroll software', PAGE));
  assert.ok(!quoteFound('cme sells billing software', PAGE));
});

test('curly quotes, long dashes and non-breaking spaces do not break a match', () => {
  assert.ok(quoteFound("we're hiring - join us", htmlToText('<p>We\u2019re&nbsp;hiring \u2014  join us</p>')));
});

test('chunk selection stays inside its budget and keeps relevant text', () => {
  const long = [...Array(400).fill(0).map((_, i) => `row ${i} nothing here`), 'We have a public API for developers'].join('\n');
  const out = select(chunk(long), ['public API'], 700);
  assert.ok(out.join('\n').length <= 700);
  assert.match(out.join('\n'), /public API/);
});

test('meta description is read; main comes before nav; cookie banners are dropped', () => {
  const t = htmlToText('<meta content="We make invoicing software." name="description"><nav>API docs</nav><p>We use cookies. Accept all</p><main><h1>Invoices</h1></main>');
  assert.equal(t, 'We make invoicing software.\nInvoices\nAPI docs');
});

test('links to careers and docs are followed on the same site only', () => {
  const l = findLinks('<a href="/jobs">Join</a><a href="https://developer.acme.com/">Build</a><a href="https://evil.test/pricing">Pricing</a>', 'https://www.acme.com/');
  assert.deepEqual(l, { careers: 'https://www.acme.com/jobs', docs: 'https://developer.acme.com/' });
});

test('a second request for the same site uses the cached pages', async () => {
  pageCache.clear();
  let calls = 0;
  const fake = async (url) => (calls++, { url, text: url + ' ' + PAGE });
  await fetchCompany('cached.com', fake);
  const again = await fetchCompany('cached.com', fake);
  assert.equal(again.cached, true);
  assert.equal(calls, 5);
});

test('private and local addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.1', '169.254.169.254', '172.20.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(!isPublicIp(ip), ip);
  assert.ok(isPublicIp('93.184.216.34'));
  assert.ok(isPublicIp('2606:4700::1111'));
  for (const u of ['http://localhost', 'http://127.0.0.1', 'http://2130706433', 'http://[::1]/', 'file:///etc/passwd', 'http://user:pw@example.com', 'http://example.com:8080', 'http://db.internal']) assert.throws(() => parseUrl(u), u);
});

test('a public name that resolves to a private address is refused', async () => {
  await assert.rejects(safeFetch('http://127.0.0.1.nip.io/', { timeoutMs: 5000 }));
});

test('identical pages and empty pages are dropped', async () => {
  pageCache.clear();
  const fake = async (url) => ({ url, text: url.endsWith('docs') ? 'short' : PAGE });
  const r = await fetchCompany('acme.com', fake);
  assert.equal(r.pages.length, 1);
  assert.match(r.errors[0], /JavaScript/);
});

test('verified quotes give a fit; an invented quote is struck and blocks it', async () => {
  cache.clear();
  const ok = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply(good));
  assert.equal(ok.verdict, 'fit');
  cache.clear();
  const bad = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply([good[0], { ...good[1], quote: 'Acme just raised a large Series B round' }]));
  assert.equal(bad.verdict, 'unclear');
  assert.equal(bad.criteria[1].struck, true);
  assert.equal(bad.criteria[1].met, 'unknown');
});

test('a quote outside the cited chunk does not count', async () => {
  cache.clear();
  const two = [...pages(), { name: 'docs', url: '', text: 'Nothing relevant here at all.' }];
  const last = `C${numberChunks(two, profile.criteria).size}`;
  const r = await analyzeCompany({ domain: 'acme.test', pages: two, profile }, reply([{ ...good[0], chunk: last }, good[1]]));
  assert.equal(r.criteria[0].verified, false);
  assert.equal(r.criteria[0].struckReason, 'wrong_chunk');
});

test('a missing or garbled model answer never becomes a fit', async () => {
  cache.clear();
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, async () => ({ model: 'm', tokens: 1, data: {} }));
  assert.equal(r.verdict, 'unclear');
  assert.equal(decide([]), 'unclear');
});

test('a hard rule rejects without calling the model', async () => {
  let calls = 0;
  const p = [{ name: 'home', url: '', text: 'The best uptime monitoring for teams.' }];
  const r = await analyzeCompany({ domain: 'rival.test', pages: p, profile }, async () => calls++);
  assert.equal(r.status, 'disqualified');
  assert.equal(r.telemetry.short_circuited_by_rule, true);
  assert.equal(calls, 0);
});

test('when the model is unavailable nothing is decided', async () => {
  cache.clear();
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, async () => { throw new QuotaError(30); });
  assert.equal(r.status, 'offline');
  assert.equal(r.verdict, 'unclear');
  assert.equal(r.retryAfter, 30);
});

const ok = (content) => Response.json({ usage: { prompt_tokens: 4, completion_tokens: 1 }, choices: [{ message: { content } }] });
const GOOD = '{"criteria":[{"met":"yes"}],"doubt":""}';
const ask = (fetchImpl) => callModel({ system: 's', user: 'u', schema: {}, apiKey: 'k', fetchImpl, sleep: async () => {} });
const limit = (s) => new Response('{}', { status: 429, headers: { 'retry-after': s } });

test('the second model takes over on a rate limit, and a short limit is retried first', async () => {
  const used = [];
  const r = await ask(async (_u, o) => (used.push(JSON.parse(o.body).model), used.length === 1 ? limit('12') : ok(GOOD)));
  assert.deepEqual(used, MODELS);
  assert.equal(r.fallback, true);
  let n = 0;
  assert.equal((await ask(async () => (n++ ? ok(GOOD) : limit('1')))).fallback, false);
  await assert.rejects(ask(async () => limit('7')), (e) => e instanceof QuotaError && e.retryAfter === 7);
});

test('rejected JSON under the wrong key is recovered without another call', async () => {
  let n = 0;
  const r = await ask(async () => (n++, Response.json({ error: { code: 'json_validate_failed', failed_generation: '{"assessment":[{"met":"no"}]}' } }, { status: 400 })));
  assert.equal(n, 1);
  assert.equal(r.data.criteria[0].met, 'no');
  assert.equal(r.repaired, true);
});

test('unusable output gets one repair retry, and a real error is not reported as a quota problem', async () => {
  let n = 0;
  assert.equal((await ask(async () => (n++ ? ok(GOOD) : ok('sorry')))).fallback, false);
  assert.equal(n, 2);
  await assert.rejects(ask(async (_u, o) => (JSON.parse(o.body).model === MODELS[0] ? limit('60') : new Response('{"error":{"message":"bad key"}}', { status: 401 }))), (e) => !(e instanceof QuotaError) && /bad key/.test(e.message));
});

test('every saved sample replays to a result with no model call', async () => {
  for (const [domain, saved] of Object.entries(sample.companies)) {
    const pages = saved.pages.map((p) => ({ ...p, text: saved.chunks.filter((c) => c[1] === p.name).map((c) => c[2]).join('\n') }));
    const r = await analyzeCompany({ domain, pages, profile: cleanProfile({ ...sample.profile, excludedPhrases: ['uptime monitoring'] }), recorded: saved.reply, savedChunks: saved.chunks }, async () => assert.fail('model called'));
    assert.equal(r.verdict, saved.verdict, domain);
  }
});

test('a visitor key reaches the model call but never the result', async () => {
  cache.clear();
  let seen;
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile, apiKey: 'gsk_secret' }, async (a) => ((seen = a.apiKey), { model: 'm', data: { criteria: good } }));
  assert.equal(seen, 'gsk_secret');
  assert.ok(!JSON.stringify(r).includes('gsk_secret'));
});

test('export stays locked until every company is reviewed and nothing was altered', async () => {
  cache.clear();
  const { json: { run, signature } } = start({ urls: ['acme.com', 'https://www.beta.com/pricing'], profile, guesses: { 'acme.com': 'fit', 'beta.com': 'not fit' } });
  assert.deepEqual(run.domains, ['acme.com', 'beta.com']);
  const deps = { fetchCompany: async () => ({ pages: pages(), errors: [] }), call: reply(good) };
  const results = [];
  for (const domain of run.domains) {
    const out = await analyze({ run, signature, domain }, deps);
    results.push({ result: out.json.result, signature: out.json.signature });
  }
  const tryExport = (list, r = run) => exportRun(JSON.parse(JSON.stringify({ run: r, signature, results: list })));
  assert.equal(tryExport(results).status, 422);
  const approve = results.map((r) => ({ ...r, decision: { action: 'approve' } }));
  assert.match(tryExport(approve).json.csv, /"not fit"/);
  assert.equal(tryExport(approve.slice(0, 1)).status, 422);
  assert.equal(tryExport([approve[0], { ...approve[1], result: { ...approve[1].result, verdict: 'not fit' } }]).status, 422);
  assert.equal(tryExport(approve, { ...run, domains: ['acme.com'] }).status, 422);
  const rejected = (reason) => [approve[0], { ...approve[1], decision: { action: 'reject', reason } }];
  assert.equal(tryExport(rejected('no')).status, 422);
  assert.equal(tryExport(rejected('They already built this in house')).status, 200);
});

test('a result from another run is refused', async () => {
  const body = { urls: ['acme.com'], profile, guesses: { 'acme.com': 'fit' } };
  const a = start(body).json;
  const b = start(body).json;
  const result = { runId: a.run.id, domain: 'acme.com', verdict: 'fit', pages: [], criteria: [] };
  assert.equal(exportRun({ run: b.run, signature: b.signature, results: [{ result, signature: sign('result', result), decision: { action: 'approve' } }] }).status, 422);
});

test('bad input is rejected with a reason', async () => {
  assert.equal(start({ urls: [] }).status, 400);
  assert.equal(start({ urls: ['http://localhost'] }).status, 400);
  assert.equal(start({ urls: ['not a url'] }).status, 400);
  assert.equal(start({ urls: Array(30).fill('a.com') }).status, 400);
  assert.equal((await analyze({ domain: 'a.com' })).status, 403);
});

test('spreadsheet formulas are neutralised', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
});

test('server: routes, bad JSON, wrong method and path traversal', async (t) => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, type = 'application/json') => fetch(base + '/api/start', { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await post('{"urls":["acme.com"],"profile":{"criteria":["Has an API"]},"guesses":{"acme.com":"fit"}}')).status, 200);
  assert.equal((await post('{bad')).status, 400);
  assert.equal((await post('{}', 'text/plain')).status, 415);
  assert.equal((await fetch(base + '/api/start')).status, 405);
  assert.equal((await fetch(base + '/..%2fpackage.json')).status, 404);
});

test('an unclear result cannot be approved; the founder must decide and say why', async () => {
  cache.clear();
  const { run, signature } = start({ urls: ['acme.com'], profile, guesses: { 'acme.com': 'fit' } }).json;
  const out = await analyze({ run, signature, domain: 'acme.com' }, { fetchCompany: async () => ({ pages: pages(), errors: [] }), call: async () => { throw new QuotaError(5); } });
  const tryWith = (decision) => exportRun({ run, signature, results: [{ result: out.json.result, signature: out.json.signature, decision }] }).status;
  assert.equal(out.json.result.verdict, 'unclear');
  assert.equal(tryWith({ action: 'approve' }), 422);
  assert.equal(tryWith({ action: 'edit', verdict: 'fit' }), 422);
  assert.equal(tryWith({ action: 'edit', verdict: 'fit', reason: 'I checked their site myself' }), 200);
});

test('no run without a guess first', () => {
  assert.equal(start({ urls: ['a.com', 'b.com'], profile, guesses: { 'a.com': 'fit' } }).status, 400);
});

test('answers numbered from zero stay on the right criterion', async () => {
  cache.clear();
  const zero = [{ ...good[0], index: 0 }, { ...good[1], index: 1, met: 'no' }];
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply(zero));
  assert.deepEqual(r.criteria.map((c) => c.met), ['yes', 'no']);
  cache.clear();
  const partial = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply([{ ...good[1], index: 1 }]));
  assert.deepEqual(partial.criteria.map((c) => c.met), ['unknown', 'unknown']);
});

test('a struck quote says why', async () => {
  cache.clear();
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply([{ ...good[0], quote: 'software' }, { ...good[1], quote: 'Acme just raised a large Series B round' }]));
  assert.deepEqual(r.criteria.map((c) => c.struckReason), ['short', 'not_found']);
  assert.equal(r.telemetry.quotes_struck_out, 2);
});

test('links do not split sentences', () => {
  assert.equal(htmlToText('<p>Read our <a href="/d">public API</a>.</p>'), 'Read our public API.');
});

test('attributes containing ">" do not leak into the text', () => {
  assert.equal(htmlToText('<div data-x="a>b" data-product="shoe">Visible</div><p class=\'>\'>Also visible</p>'), 'Visible\nAlso visible');
});

test('the sample form matches the recording, so Load sample makes no model call', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const field = (k) => app.match(new RegExp(`\\n  ${k}: '([^']*)'`))[1].split('\\n');
  const body = { sample: true, urls: field('urls'), profile: { product: field('product')[0], criteria: field('criteria'), excludedPhrases: field('excluded') } };
  const { run, signature } = start({ ...body, guesses: { 'buttondown.com': 'fit', 'calendly.com': 'fit' } }).json;
  for (const domain of run.domains) {
    const { result } = (await analyze({ run, signature, domain }, { fetchCompany: () => assert.fail('fetched'), call: () => assert.fail('model called') })).json;
    assert.equal(result.telemetry.source_type, 'snapshot', domain);
  }
});

test('a two-word quote cannot reject a company', async () => {
  cache.clear();
  const r = await analyzeCompany({ domain: 'acme.test', pages: pages(), profile }, reply([{ ...good[0], met: 'no', quote: 'billing software' }, good[1]]));
  assert.equal(r.verdict, 'unclear');
  assert.equal(r.criteria[0].struckReason, 'short');
});

test('one company never sends more than the total text budget to the model', () => {
  assert.ok(Object.entries(BUDGET).filter(([k]) => k !== 'pasted').reduce((n, [, v]) => n + v, 0) <= 5500);
});

test('the first-screen specimen matches what the sample run really shows', async () => {
  const { readFile } = await import('node:fs/promises');
  const { start, analyze } = await import('../lib/api.js');
  const sample = JSON.parse(await readFile(new URL('../data/sample.json', import.meta.url)));
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const { json } = start({ urls: ['calendly.com', 'basecamp.com'], profile: sample.profile, guesses: { 'calendly.com': 'fit', 'basecamp.com': 'fit' }, sample: true });
  const criteria = async (domain) => (await analyze({ ...json, domain })).json.result.criteria;
  const verified = html.match(/<strong>calendly\.com<\/strong> <q>(.+?)<\/q>/)[1];
  const struck = html.match(/<strong>basecamp\.com<\/strong> <s>(.+?)<\/s>/)[1];
  assert.ok((await criteria('calendly.com')).some((c) => c.verified && c.quote === verified));
  assert.ok((await criteria('basecamp.com')).some((c) => c.struckReason === 'wrong_chunk' && c.quote === struck));
});

test('a TLS error with a wall of hostnames is cut to one short line', () => {
  const wall = "Hostname/IP does not match certificate's altnames: Host: bonappetit.com. is not in the cert's altnames: " + 'DNS:*.condenast.com, '.repeat(40);
  const short = shortError(wall);
  assert.ok(short.length <= 120 && !/altnames:|condenast/.test(short));
});

test('social network addresses are refused before any fetch', () => {
  const profile2 = { product: 'x', criteria: ['Sells software to businesses'] };
  for (const url of ['https://www.linkedin.com/in/someone', 'x.com/someone', 'https://uk.linkedin.com/company/acme']) {
    const out = start({ urls: [url], profile: profile2, guesses: {} });
    assert.equal(out.status, 400);
    assert.match(out.json.error, /public company websites only/);
  }
  assert.equal(start({ urls: ['notlinkedin.com'], profile: profile2, guesses: { 'notlinkedin.com': 'fit' } }).status, 200);
});
