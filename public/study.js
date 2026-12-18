// Runs one tester through both halves of the timed study and gives two result lines to send back.
import { ORDER, PROFILE, SETS, resultLine, storeKey } from './study-data.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const saved = (tester, arm) => localStorage.getItem(storeKey(tester, arm));
let tester = null;
let running = null;

function manual(box, set, title) {
  const verdicts = {};
  let started = 0;
  const clock = el('p', { className: 'clock', textContent: '0:00' });
  const rows = el('div', { hidden: true }, ...SETS[set].map((domain) => el('div', { className: 'study-row' },
    el('a', { href: `https://${domain}`, target: '_blank', rel: 'noopener noreferrer', textContent: `${domain} ↗` }),
    el('div', { className: 'segmented' }, ...['fit', 'not fit'].map((value) => el('label', {},
      el('input', { type: 'radio', name: domain, value, onchange: () => { verdicts[domain] = value; finish.disabled = !SETS[set].every((d) => verdicts[d]); } }),
      el('span', { textContent: value === 'fit' ? 'Fit' : 'Not fit' })))))));
  const start = el('button', { type: 'button', textContent: 'Start the clock', onclick: () => {
    started = Date.now();
    running = setInterval(() => { clock.textContent = mmss((Date.now() - started) / 1000); }, 250);
    rows.hidden = finish.hidden = false;
    start.hidden = true;
  } });
  const finish = el('button', { type: 'button', textContent: 'All 5 decided, stop the clock', hidden: true, disabled: true, onclick: () => {
    clearInterval(running);
    running = null;
    localStorage.setItem(storeKey(tester, 'manual'), resultLine({ tester, set, arm: 'manual', seconds: Math.round((Date.now() - started) / 1000), verdicts }));
    render();
  } });
  box.replaceChildren(el('h2', { textContent: title }), el('p', { textContent: 'Open each website, look around, and choose fit or not fit. The companies appear when you start.' }), clock, rows, el('div', { className: 'actions' }, start, finish));
}

function tool(box, set, title) {
  box.replaceChildren(el('h2', { textContent: title }),
    el('p', { textContent: 'LeadCheck opens in a new tab with everything filled in. Press Continue, guess two companies, then decide all five. The clock runs by itself. Come back here when it says your time is saved.' }),
    el('div', { className: 'actions' }, el('a', { className: 'button', href: `./?study=${set}&t=${tester}`, target: '_blank', textContent: 'Open LeadCheck ↗' })));
}

function render() {
  for (const b of $('testers').children) b.setAttribute('aria-pressed', String(b.textContent === tester));
  $('plan').hidden = !tester;
  if (!tester) return;
  let open = true;
  ORDER[tester].forEach(([arm, set], i) => {
    const box = $(i ? 'second' : 'first');
    const title = `Part ${i + 1}: ${arm === 'manual' ? 'by hand' : 'with LeadCheck'}`;
    if (saved(tester, arm)) box.replaceChildren(el('h2', { textContent: title }), el('p', { textContent: 'Done and saved.' }));
    else if (open) (arm === 'manual' ? manual : tool)(box, set, title);
    else box.replaceChildren(el('h2', { textContent: title }), el('p', { className: 'note', textContent: 'Opens when part 1 is finished.' }));
    open &&= Boolean(saved(tester, arm));
  });
  $('done').hidden = !open;
  $('lines').value = ORDER[tester].map(([arm]) => saved(tester, arm)).filter(Boolean).join('\n');
}

$('criteria').replaceChildren(...PROFILE.criteria.map((textContent) => el('li', { textContent })));
$('testers').replaceChildren(...Object.keys(ORDER).map((code) => el('button', { type: 'button', className: 'secondary', textContent: code, onclick: () => {
  if (running) return;
  tester = code;
  render();
} })));
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('lines').value);
    $('copied').textContent = 'Copied.';
  } catch {
    $('lines').select();
    $('copied').textContent = 'Press Ctrl+C to copy.';
  }
});
// The LeadCheck tab saves its line to the same browser; this tab picks it up.
window.addEventListener('storage', () => { if (!running) render(); });
window.addEventListener('beforeunload', (event) => { if (running) event.preventDefault(); });
