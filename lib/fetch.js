// Fetches user-supplied URLs server-side, so every hop is checked against private address ranges.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';
import { htmlToText } from './text.js';

const blocked = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) {
  blocked.addSubnet(ip, bits, 'ipv4');
}
// Everything outside 2000::/3 (loopback, link-local, ULA, mapped IPv4) plus tunnelling ranges.
const publicV6 = new net.BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
blocked.addSubnet('2001::', 32, 'ipv6');
blocked.addSubnet('2002::', 16, 'ipv6');

export function isPublicIp(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  if (net.isIPv6(ip)) return publicV6.check(ip, 'ipv6') && !blocked.check(ip, 'ipv6');
  return false;
}

export function parseUrl(input) {
  let s = String(input ?? '').trim();
  if (!s || s.length > 500) throw new Error('Enter a company website, such as example.com');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  const u = new URL(s);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http and https addresses are allowed');
  if (u.username || u.password || u.port) throw new Error('Remove the login or port from the address');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) ? !isPublicIp(host) : !host.includes('.') || /\.(local|internal|localhost)\.?$/i.test(host)) {
    throw new Error('That address is not a public website');
  }
  return u;
}

// Resolution is checked at connect time, so a DNS answer cannot change after the check.
function safeLookup(host, options, cb) {
  dns.lookup(host, { ...options, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some((a) => !isPublicIp(a.address))) return cb(new Error('That address is not a public website'));
    if (options.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

const MAX_BYTES = 1_500_000;

function get(url, signal) {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).get(url, {
      lookup: safeLookup,
      signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; LeadCheck/0.1)', accept: 'text/html,text/plain', 'accept-encoding': 'gzip, br', 'accept-language': 'en' },
    }, (res) => {
      const { statusCode, headers } = res;
      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        res.destroy();
        return resolve({ redirect: headers.location });
      }
      if (statusCode !== 200) {
        res.destroy();
        return reject(new Error(`Site answered ${statusCode}`));
      }
      if (!/text\/(html|plain)|xhtml/i.test(headers['content-type'] ?? '')) {
        res.destroy();
        return reject(new Error('Not a web page'));
      }
      const enc = headers['content-encoding'];
      const body = enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'br' ? res.pipe(zlib.createBrotliDecompress()) : res;
      const chunks = [];
      let size = 0;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve({ body: Buffer.concat(chunks).toString('utf8') });
      };
      body.on('data', (c) => {
        chunks.push(c);
        size += c.length;
        if (size > MAX_BYTES) {
          finish();
          res.destroy();
        }
      });
      body.on('end', finish);
      body.on('error', reject);
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}

export async function safeFetch(input, { timeoutMs = 8000, maxRedirects = 4 } = {}) {
  let url = parseUrl(input);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const r = await get(url, signal);
    if (!r.redirect) return { url: url.href, text: htmlToText(r.body), html: r.body };
    url = parseUrl(new URL(r.redirect, url).href);
  }
  throw new Error('Too many redirects');
}

// [page name, default path, what a link to it looks like]
const PAGES = [
  ['home', '', null],
  ['pricing', 'pricing', /pricing|\bplans\b/i],
  ['careers', 'careers', /careers|\bjobs\b|hiring/i],
  ['docs', 'docs', /developers?\b|\bdocs\b|documentation|\bapi\b/i],
  ['about', 'about', /\babout\b/i],
];
export const MIN_PAGE_CHARS = 200;
// TLS errors can list hundreds of hostnames ("altnames:"). Keep the first sentence, 120 characters at most.
export const shortError = (m) => String(m).replace(/\s*altnames:.*$/is, '').replace(/\s+/g, ' ').trim().slice(0, 120);

// Follows the site's own links, so developer.example.com or /jobs are not missed. Other domains are ignored.
export function findLinks(html, base) {
  const domain = new URL(base).hostname.replace(/^www\./, '');
  const found = {};
  for (const [, href, label] of String(html).matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,300}?)<\/a>/gi)) {
    let u;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || (u.hostname !== domain && !u.hostname.endsWith('.' + domain))) continue;
    const words = `${label.replace(/<[^>]+>/g, ' ')} ${u.hostname.slice(0, -domain.length)} ${u.pathname}`;
    for (const [name, , re] of PAGES) if (re && !found[name] && u.pathname.length < 60 && re.test(words)) found[name] = u.href;
  }
  return found;
}

// shortcut: in memory, so it lasts only as long as one server instance. Use a shared store if that matters.
export const pageCache = new Map();
const PAGE_TTL = 60 * 60 * 1000;

export async function fetchCompany(input, fetcher = safeFetch) {
  const origin = parseUrl(input).origin;
  const hit = pageCache.get(origin);
  if (hit && Date.now() - hit.at < PAGE_TTL) return { ...structuredClone(hit.value), cached: true };

  const [home] = await Promise.allSettled([fetcher(origin + '/')]);
  const links = home.status === 'fulfilled' ? findLinks(home.value.html ?? '', home.value.url) : {};
  const rest = await Promise.allSettled(PAGES.slice(1).map(([name, path]) => fetcher(links[name] ?? `${origin}/${path}`)));
  const pages = [];
  const errors = [];
  [home, ...rest].forEach((r, i) => {
    const name = PAGES[i][0];
    if (r.status === 'rejected') errors.push(`${name}: ${r.reason.name === 'AbortError' ? 'timed out' : shortError(r.reason.message)}`);
    else if (r.value.text.length < MIN_PAGE_CHARS) errors.push(`${name}: no readable text (the page may need JavaScript)`);
    // Sites that answer every path with the home page would otherwise count it five times.
    else if (!pages.some((p) => p.text === r.value.text)) pages.push({ name, url: r.value.url, text: r.value.text.slice(0, 40_000) });
  });
  const value = { pages, errors };
  if (pages.length) {
    if (pageCache.size >= 200) pageCache.clear();
    pageCache.set(origin, { at: Date.now(), value: structuredClone(value) });
  }
  return value;
}
