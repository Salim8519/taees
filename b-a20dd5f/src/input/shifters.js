// Gear controls for the touch screen. Automatic: an R / N / D lever that stays where it is put.
// Manual: an H-pattern gate (R 1 3 5 on top, 2 4 6 below) whose knob is dragged along the rails like a
// real lever (a tap on a gear also moves it there, skipping gears is allowed), or compact sequential
// + and - buttons (... 2, 1, N, R). Both move the one manual lever in the intent (setGear).
import { writePart, setGear, gearLever } from './intent.js';
import { el, track } from './pedals.js';

export function makeAutoLever(root) {
  const s = el('div', 'real shifter', root);
  el('div', 'slot', s);
  const marks = { R: el('b', 'r', s, 'R'), N: el('b', 'n', s, 'N'), D: el('b', 'd', s, 'D') };
  const knob = el('img', '', s);
  knob.src = 'assets/ui/knob.webp'; knob.draggable = false; knob.alt = '';
  const show = (pos) => {
    writePart('touch', { reverse: pos === 'R', neutral: pos === 'N' });
    s.dataset.pos = pos;
    for (const [k, m] of Object.entries(marks)) m.classList.toggle('lit', k === pos);
  };
  const pick = (pt) => {
    const f = Math.max(0, Math.min(1, (pt.y - s.offsetTop) / s.offsetHeight));
    show(f < 0.36 ? 'R' : f < 0.64 ? 'N' : 'D');
  };
  track(s, { down: (pt) => { s.classList.add('on'); pick(pt); }, move: pick, up: () => s.classList.remove('on') });
  show('D');
  return { el: s, show };
}

// Gate geometry as shares of the control: four columns, top row, neutral rail, bottom row.
const COLS = [0.14, 0.38, 0.62, 0.86], TOP = 0.17, MID = 0.5, BOT = 0.83;
const SLOTS = [[-1, null], [1, 2], [3, 4], [5, 6]];
const where = (g) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) if (SLOTS[c][r] === g) return [c, r]; return null; };

export function makeGate(root) {
  const g = el('div', 'real gate', root);
  g.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M14 17V50H86V17M38 17V83M62 17V83M86 50V83" /></svg>';
  const labels = new Map();
  SLOTS.forEach((pair, c) => pair.forEach((gear, r) => {
    if (gear === null) return;
    const b = el('b', '', g, gear === -1 ? 'R' : String(gear));
    b.style.left = `${COLS[c] * 100}%`; b.style.top = `${(r ? BOT + 0.11 : TOP - 0.11) * 100}%`;
    labels.set(gear, b);
  }));
  const knob = el('i', 'knob', g);
  let kx = COLS[1], ky = MID; // shares of the gate size
  const draw = () => {
    knob.style.left = `${kx * 100}%`; knob.style.top = `${ky * 100}%`;
    const now = gearLever();
    for (const [gear, b] of labels) b.classList.toggle('lit', gear === now);
  };
  const gearAt = () => {
    const c = COLS.findIndex((x) => Math.abs(x - kx) < 0.02);
    if (c < 0) return 0;
    if (ky < TOP + (MID - TOP) * 0.4) return SLOTS[c][0] ?? 0;
    if (ky > BOT - (BOT - MID) * 0.4) return SLOTS[c][1] ?? 0;
    return 0;
  };
  const local = (pt) => {
    return { x: (pt.x - g.offsetLeft) / g.offsetWidth, y: (pt.y - g.offsetTop) / g.offsetHeight };
  };
  // Drag along the rails: sideways only on the neutral rail, up and down only in a column.
  const move = (pt) => {
    const p = local(pt);
    const inRail = Math.abs(ky - MID) < 0.06;
    const col = COLS.reduce((b, x, i) => (Math.abs(x - p.x) < Math.abs(COLS[b] - p.x) ? i : b), 0);
    if (inRail && Math.abs(COLS[col] - kx) > 0.02 && Math.abs(p.y - MID) < 0.3) { kx = Math.max(COLS[0], Math.min(COLS[3], p.x)); ky = MID; }
    else {
      const c = COLS.findIndex((x) => Math.abs(x - kx) < 0.07);
      if (c >= 0) {
        kx = COLS[c];
        const lo = TOP, hi = SLOTS[c][1] === null ? MID : BOT;
        ky = Math.max(lo, Math.min(hi, p.y));
        if (Math.abs(ky - MID) < 0.06 && Math.abs(p.x - kx) > 0.08) { ky = MID; kx = Math.max(COLS[0], Math.min(COLS[3], p.x)); }
      }
    }
    setGear(gearAt());
    draw();
  };
  const snap = () => {
    const gear = gearAt();
    if (gear) { const [c, r] = where(gear); kx = COLS[c]; ky = r ? BOT : TOP; }
    else { ky = MID; kx = COLS.reduce((b, x) => (Math.abs(x - kx) < Math.abs(b - kx) ? x : b), COLS[0]); }
    setGear(gear);
    draw();
  };
  // A tap away from the knob jumps straight to that gear (or neutral).
  let dragging = false;
  track(g, {
    down: (pt) => {
      g.classList.add('on');
      const p = local(pt);
      dragging = Math.hypot(p.x - kx, (p.y - ky) * 0.8) < 0.16;
      if (!dragging) {
        let best = 0, d = Infinity;
        for (const [gear] of labels) { const [c, r] = where(gear); const dd = Math.hypot(COLS[c] - p.x, (r ? BOT : TOP) - p.y); if (dd < d) { d = dd; best = gear; } }
        if (Math.abs(p.y - MID) < 0.14) best = 0;
        if (best) { const [c, r] = where(best); kx = COLS[c]; ky = r ? BOT : TOP; } else ky = MID;
        setGear(best);
        draw();
      }
    },
    move: (pt) => { if (dragging) move(pt); },
    up: () => { g.classList.remove('on'); snap(); },
  });
  // Put the knob where the lever is (keyboard or sequential buttons moved it).
  return { el: g, sync() { if (g.classList.contains('on')) return; const w = where(gearLever()); if (w) { kx = COLS[w[0]]; ky = w[1] ? BOT : TOP; } else ky = MID; draw(); } };
}

export function makeSeq(root, top) {
  const box = el('div', 'seq', root);
  const up = el('div', 'real seqbtn', box, '+');
  const down = el('div', 'real seqbtn', box, '−');
  const step = (d) => setGear(Math.max(-1, Math.min(top(), gearLever() + d)));
  track(up, { down: () => { up.classList.add('on'); step(1); }, up: () => up.classList.remove('on') });
  track(down, { down: () => { down.classList.add('on'); step(-1); }, up: () => down.classList.remove('on') });
  return { el: box };
}
