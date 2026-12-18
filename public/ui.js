// Interface pieces that know nothing about leads: sliding tabs and the dot-matrix display.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Wires a role=tablist: click, arrow keys, Home and End, and the pill that slides behind the active tab.
export function tabs(list, onSelect = () => {}) {
  const all = [...list.querySelectorAll('[role=tab]')];
  const slide = () => {
    const on = all.find((t) => t.getAttribute('aria-selected') === 'true');
    if (!on?.offsetWidth) return;
    list.style.setProperty('--x', `${on.offsetLeft}px`);
    list.style.setProperty('--w', `${on.offsetWidth}px`);
  };
  const select = (tab) => {
    for (const t of all) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = t.panel ?? document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    }
    slide();
    onSelect(tab);
  };
  for (const t of all) t.addEventListener('click', () => select(t));
  list.addEventListener('keydown', (e) => {
    const at = all.indexOf(document.activeElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    const next = all[(to + all.length) % all.length];
    next.focus();
    select(next);
  });
  // Also fires when a hidden or detached list first gets a size.
  new ResizeObserver(slide).observe(list);
  return select;
}

// 5 x 7 letters, one base-32 digit per row.
const GLYPHS = {
  A: 'ehhvhhh', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', H: 'hhhvhhh', I: 'e44444e', K: 'hikokih',
  O: 'ehhhhhe', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4',
};
const COLS = 53;
const ROWS = 15;

// A dot-matrix sign. Words sweep in from the left and dots light up under the pointer.
export function display(canvas, word, color = '#fff') {
  const ctx = canvas.getContext('2d');
  const now = new Float32Array(COLS * ROWS);
  const goal = new Float32Array(COLS * ROWS);
  let pointer = null;
  let frame = 0;
  let started = 0;

  function aim(text) {
    goal.fill(0);
    const left = Math.floor((COLS - (text.length * 6 - 1)) / 2);
    [...text].forEach((ch, i) => [...GLYPHS[ch]].forEach((digit, y) => {
      for (let x = 0; x < 5; x++) if (parseInt(digit, 32) & (16 >> x)) goal[(y + 4) * COLS + left + i * 6 + x] = 1;
    }));
  }
  function paint() {
    const w = canvas.clientWidth;
    if (!w) return;
    const step = w / COLS;
    const scale = Math.min(devicePixelRatio || 1, 2);
    const [pw, ph] = [Math.round(w * scale), Math.round(step * ROWS * scale)];
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, step * ROWS);
    for (let i = 0; i < now.length; i++) {
      const x = ((i % COLS) + 0.5) * step;
      const y = (Math.floor(i / COLS) + 0.5) * step;
      const near = pointer ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / (step * 7)) : 0;
      ctx.globalAlpha = Math.min(1, 0.13 + now[i] * 0.87 + near * 0.5);
      ctx.fillStyle = now[i] > 0.05 ? color : '#fff';
      ctx.beginPath();
      ctx.arc(x, y, step * (0.3 + now[i] * 0.1 + near * 0.08), 0, 7);
      ctx.fill();
    }
  }
  function tick(t) {
    started ||= t;
    const front = ((t - started) / 450) * COLS;
    let busy = front < COLS;
    for (let i = 0; i < now.length; i++) {
      if (i % COLS > front) continue;
      const gap = goal[i] - now[i];
      now[i] = Math.abs(gap) < 0.02 ? goal[i] : now[i] + gap * 0.22;
      busy ||= now[i] !== goal[i];
    }
    paint();
    frame = busy ? requestAnimationFrame(tick) : 0;
  }
  function show(text, ink) {
    color = ink;
    aim(text);
    cancelAnimationFrame(frame);
    frame = started = 0;
    if (calm.matches || document.hidden) {
      now.set(goal);
      paint();
    } else frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointermove', (e) => {
    if (calm.matches) return;
    pointer = { x: e.offsetX, y: e.offsetY };
    if (!frame) paint();
  });
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
    if (!frame) paint();
  });
  aim(word);
  now.set(goal);
  new ResizeObserver(paint).observe(canvas);
  return show;
}
