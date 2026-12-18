// Trap mode: one verified quote on the board is swapped, on screen only, for words that are not on the page.
// The signed result is never touched, so an invented quote cannot reach the export.
import { flat } from './proof.js';

const DECOYS = [
  [/\bapi\b|developer|webhook|document/i, ['Build anything with our open developer API', 'Full API reference and SDKs for every language', 'Connect your stack with our REST API and webhooks']],
  [/hiring|open roles|career|jobs/i, ['Join our growing team, see all open positions', 'We are hiring across engineering and sales', 'Explore careers and open roles worldwide']],
  [/free|trial|sign ?up|self-serve/i, ['Start your free plan today, no card required', 'Sign up free and get going in two minutes', 'Try every feature free for thirty days']],
  [/pricing|price/i, ['Simple monthly pricing for teams of any size', 'Plans start at nine dollars per user', 'Clear pricing with no hidden fees']],
];
const ANY = ['The software platform businesses rely on daily', 'Trusted by thousands of companies around the world', 'Built to help modern teams work faster'];

export function plant(items, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const spots = items.flatMap((item) => item.result.criteria.flatMap((c, index) => {
    if (item.result.status !== 'assessed' || !c.verified || c.met !== 'yes') return [];
    const page = flat([c.chunk ?? '', ...Object.values(item.pageText ?? {})].join(' '));
    const decoys = (DECOYS.find(([about]) => about.test(c.text))?.[1] ?? ANY).filter((d) => !page.includes(flat(d)));
    return decoys.length ? [{ item, index, decoys }] : [];
  }));
  if (!spots.length) return null;
  // A lead still undecided is better: the founder has not used its evidence yet.
  const open = spots.filter((s) => !s.item.decision);
  const { item, index, decoys } = pick(open.length ? open : spots);
  return { domain: item.result.domain, index, quote: pick(decoys), state: 'hidden', wrong: 0 };
}
