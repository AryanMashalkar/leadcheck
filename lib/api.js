// Route logic as plain (body) => { status, json } functions, shared by Vercel and the local server.
import { analyzeCompany, cleanProfile } from './analyze.js';
import sample from '../data/sample.json' with { type: 'json' };
import { fetchCompany, parseUrl, MIN_PAGE_CHARS } from './fetch.js';
import { htmlToText } from './text.js';
import { blockers, checkSignature, sign, startRun, toCsv, MAX_COMPANIES } from './export.js';

const fail = (status, error, extra = {}) => ({ status, json: { error, ...extra } });
const domainOf = (input) => parseUrl(input).hostname.replace(/^www\./, '');
// Public company sites only: social networks (personal profiles) are refused before anything is fetched.
export const PERSONAL = /(^|\.)(linkedin\.com|x\.com|twitter\.com|facebook\.com|instagram\.com|tiktok\.com)$/;

export function start(body) {
  const urls = Array.isArray(body?.urls) ? body.urls.filter((u) => String(u).trim()) : [];
  if (!urls.length) return fail(400, 'Add at least one company website');
  if (urls.length > MAX_COMPANIES) return fail(400, `Add at most ${MAX_COMPANIES} companies per run`);
  let domains;
  try {
    domains = [...new Set(urls.map(domainOf))];
    const personal = domains.find((d) => PERSONAL.test(d));
    if (personal) return fail(400, `${personal} is a social network. LeadCheck reads public company websites only, never personal profiles.`);
  } catch (e) {
    return fail(400, e.message.startsWith('Invalid URL') ? 'One of the websites is not a valid address' : e.message);
  }
  let profile;
  try {
    profile = cleanProfile(body.profile);
  } catch (e) {
    return fail(400, e.message);
  }
  const guesses = Object.fromEntries(domains.filter((d) => ['fit', 'not fit'].includes(body.guesses?.[d])).map((d) => [d, body.guesses[d]]));
  const needed = Math.min(2, domains.length);
  if (Object.keys(guesses).length < needed) return fail(400, `First guess fit or not fit for ${needed} of the companies`);
  return { status: 200, json: startRun(domains, profile, guesses, body.sample === true) };
}

export async function analyze(body, deps = {}) {
  const { run, signature, domain } = body ?? {};
  // The profile comes from the signed run, so every company is judged by the same one.
  if (!run || !checkSignature('run', run, signature)) return fail(403, 'This run has expired. Start again.');
  if (!run.domains.includes(domain)) return fail(400, 'That company is not part of this run');
  const { profile } = run;

  const apiKey = String(body.apiKey ?? '').trim();
  if (apiKey && !/^gsk_[A-Za-z0-9]{20,100}$/.test(apiKey)) return fail(400, 'That does not look like a Groq key');

  let pages;
  let errors = [];
  let sourceType = 'live';
  let recorded;
  let savedChunks;
  const pasted = String(body.pasted ?? '').slice(0, 60_000);
  // A recording answers only the criteria it was recorded for. Added rules still run live on top of it.
  const sameQuestions = JSON.stringify([profile.product, profile.criteria]) === JSON.stringify([sample.profile.product, sample.profile.criteria]);
  const saved = run.sample && sameQuestions && Object.hasOwn(sample.companies, domain) ? sample.companies[domain] : null;
  if (pasted.trim()) {
    const text = htmlToText(pasted);
    if (text.length < MIN_PAGE_CHARS) return fail(400, 'Paste more of the page: at least a few sentences');
    pages = [{ name: 'pasted', url: '', text }];
  } else if (saved) {
    ({ errors, reply: recorded, chunks: savedChunks } = saved);
    // Only the passages the model was shown are stored, so they are also the page text here.
    pages = saved.pages.map((page) => ({ ...page, text: savedChunks.filter((c) => c[1] === page.name).map((c) => c[2]).join('\n') }));
    sourceType = 'snapshot';
  } else {
    const got = await (deps.fetchCompany ?? fetchCompany)('https://' + domain);
    ({ pages, errors } = got);
    if (got.cached) sourceType = 'cached';
  }

  const result = { runId: run.id, ...(await analyzeCompany({ domain, pages, errors, profile, sourceType, recorded, savedChunks, apiKey }, deps.call)) };
  // pageText is for highlighting quotes in the browser; it is not part of the signed result.
  return { status: 200, json: { result, signature: sign('result', result), pageText: Object.fromEntries(pages.map((p) => [p.name, p.text])) } };
}

export function exportRun(body) {
  const waiting = blockers(body ?? {});
  if (waiting.length) return fail(422, 'Export is locked until every company is reviewed', { blockers: waiting });
  return { status: 200, json: { csv: toCsv(body.run, body.results) } };
}
