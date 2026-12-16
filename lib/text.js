// One normalisation for everything: what the model reads, what the verifier checks and what the UI highlights.
export function normalise(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    // Tags become spaces, which would otherwise leave "API ." where the page shows "API."
    .replace(/ ([.,;:!?)])/g, '$1')
    .trim();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '-', ndash: '-', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: '...', pound: '£', euro: '€', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•' };

const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

// Attribute values may contain ">", so quoted strings are consumed whole.
const ATTRS = String.raw`(?:[^<>"']|"[^"]*"|'[^']*')*>`;
const BLOCK_TAG = new RegExp(String.raw`</?(?:p|div|li|ul|ol|h[1-6]|br|tr|td|th|section|article|header|footer|nav|main|title)\b` + ATTRS, 'gi');
const ANY_TAG = new RegExp('</?[a-zA-Z!]' + ATTRS, 'g');
const META_TAG = new RegExp(String.raw`<meta\b` + ATTRS, 'gi');

const toLines = (html) =>
  decode(html.replace(BLOCK_TAG, '\n').replace(ANY_TAG, ' ')
    // Leftovers from broken markup.
    .replace(/<\/?[a-zA-Z][^<>]*>/g, ' '))
    .split('\n');

const cookieBanner = (l) => l.length < 400 && /\bcookies?\b/i.test(l) && /\b(accept|consent|preferences|we use|we'd like to use|policy|allow|reject)\b/i.test(l);

const attr = (tag, name) => tag.match(new RegExp(String.raw`\s${name}\s*=\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((v) => v !== undefined);

// Returns one normalised line per visible block: meta description, then <main>, then the rest, then nav and footer.
export function htmlToText(html) {
  const clean = String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const meta = (clean.match(META_TAG) ?? [])
    .filter((t) => /^(og:)?description$/i.test(attr(t, 'name') ?? attr(t, 'property') ?? ''))
    .map((t) => decode(attr(t, 'content') ?? ''));
  const chrome = [];
  const main = [];
  const take = (src, re, into) => src.replace(re, (m) => (into.push(m), '\n'));
  const rest = take(take(clean, /<(nav|footer)\b[\s\S]*?<\/\1\s*>/gi, chrome), /<main\b[\s\S]*?<\/main\s*>/gi, main);
  const seen = new Set();
  return [...meta, ...toLines(main.join('\n')), ...toLines(rest), ...toLines(chrome.join('\n'))]
    .map(normalise)
    .filter((l) => l && !cookieBanner(l) && !seen.has(l) && seen.add(l))
    .join('\n');
}

// A short quote still has to be concrete: two words, a price or a percentage. A lone "API" or "Free" is not.
export const longEnough = (q) => q.split(' ').filter(Boolean).length >= 2 || /[$€£₹]\s?\d|\d%/.test(q);

// A quote counts only if it is an exact substring of the text, on word boundaries.
export function quoteFound(quote, text) {
  const q = normalise(quote).toLowerCase().replace(/^["'.\s]+|["'.\s]+$/g, '');
  if (!longEnough(q)) return false;
  const hay = normalise(text).toLowerCase();
  const wordChar = /[\p{L}\p{N}]/u;
  for (let i = hay.indexOf(q); i !== -1; i = hay.indexOf(q, i + 1)) {
    if (!wordChar.test(hay[i - 1] ?? '') && !wordChar.test(hay[i + q.length] ?? '')) return true;
  }
  return false;
}

// Neighbouring short lines are joined, long ones split at sentence ends.
export function chunk(text, max = 240) {
  const out = [];
  for (const line of text.split('\n')) {
    for (const piece of line.length > max ? line.split(/(?<=[.!?]) /) : [line]) {
      if (out.length && out.at(-1).length + piece.length < max) out[out.length - 1] += ' ' + piece;
      else if (piece) out.push(piece);
    }
  }
  return out;
}

// Keeps the top of a page plus the chunks with the most evidence words, within a character budget.
export function select(chunks, criteria, budget) {
  const words = new Set((criteria.join(' ') + ' pricing price month free trial signup sign started api docs developer developers integrations careers hiring jobs join team open roles positions software app platform shop')
    .toLowerCase().match(/[a-z]{3,}/g));
  const keep = new Set();
  let used = 0;
  const add = (i) => {
    if (!keep.has(i) && used + chunks[i].length + 7 <= budget) {
      keep.add(i);
      used += chunks[i].length + 7;
    }
  };
  for (let i = 0; i < chunks.length && used < budget * 0.35; i++) add(i);
  const score = (l) => new Set((l.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => words.has(w))).size + (/[$€£]\s?\d/.test(l) ? 2 : 0);
  chunks.map((l, i) => [score(l), i]).filter(([s]) => s).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => add(i));
  return [...keep].sort((a, b) => a - b).map((i) => chunks[i]);
}
