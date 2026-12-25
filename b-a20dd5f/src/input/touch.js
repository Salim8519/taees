// Touch controls, placed by a layout the player can edit (src/data/controls.js, layout editor).
// Steering: floating slider (a region) or two arrows. Pedals: gas, brake and, for the manual with a
// clutch, the clutch pedal. Handbrake lever (hold / toggle / analog). Gear control: the automatic's
// R/N/D lever, or for a manual the H gate or the sequential buttons. Nitrous, camera and the engine
// start button (shown while the engine is off). The drivetrain panel and dash switches are made by their
// own modules and handed in with register() so the same layout places them. Each control is a
// real-looking picture on a see-through plate that stays faint until touched (owner, L008/L009).
// Writes only the touch part of the intent.
import { writePart } from './intent.js';
import { el, track, makePedal, makeHand, toLocal } from './pedals.js';
import { slideTo } from './slider.js';
import { makeAutoLever, makeGate, makeSeq } from './shifters.js';
import { CONTROLS, LAYOUT_LIMITS } from '../data/controls.js';
import { bus } from '../core/events.js';
import { t } from '../ui/i18n.js';

export { toLocal };

// Safe area (notches, rounded corners) in game pixels, measured with a probe element.
function safeArea(root) {
  let probe = root.querySelector('.safeprobe');
  if (!probe) probe = el('div', 'safeprobe', root);
  const cs = getComputedStyle(probe), rot = document.getElementById('app').classList.contains('rotated');
  const W = root.clientWidth, H = root.clientHeight;
  const ins = rot ? [0, 0, 0, 0] : ['top', 'right', 'bottom', 'left'].map((k) => parseFloat(cs[`padding-${k}`]) || 0);
  return { left: ins[3], top: ins[0], w: W - ins[1] - ins[3], h: H - ins[0] - ins[2], W, H };
}

export function createTouchControls(root, settings) {
  root.innerHTML = '';
  const st = { arrowL: false, arrowR: false, steer: 0, slider: 0 };
  const els = {};

  // Steering slider region: the bar appears where the thumb lands.
  const zone = el('div', 'steerzone', root);
  const bar = el('div', 'track hidden', zone), knob = el('div', 'knob hidden', zone);
  const slide = { origin: 0 };
  let originY = 0;
  const place = (x) => {
    bar.style.left = `${slide.origin - zone.offsetLeft - 115}px`; bar.style.top = `${originY - zone.offsetTop - 27}px`;
    knob.style.left = `${x - zone.offsetLeft - 31}px`; knob.style.top = `${originY - zone.offsetTop - 31}px`;
  };
  track(zone, {
    down: (p) => { slide.origin = p.x; originY = p.y; bar.classList.remove('hidden'); knob.classList.remove('hidden'); place(p.x); },
    move: (p) => { const now = slideTo(slide, p.x, root.clientWidth); st.slider = now.steer; place(now.x); },
    up: () => { st.slider = 0; bar.classList.add('hidden'); knob.classList.add('hidden'); },
  });
  els.steer = zone;
  els.left = el('div', 'ctl arrowbtn lt', root, '◀');
  els.right = el('div', 'ctl arrowbtn rt', root, '▶');
  track(els.left, { down: () => { st.arrowL = true; els.left.classList.add('on'); }, up: () => { st.arrowL = false; els.left.classList.remove('on'); } });
  track(els.right, { down: () => { st.arrowR = true; els.right.classList.add('on'); }, up: () => { st.arrowR = false; els.right.classList.remove('on'); } });

  els.brake = makePedal(root, 'brk', 'brake', 'brake').el;
  els.gas = makePedal(root, 'gas', 'gas', 'throttle').el;
  const clutch = makePedal(root, 'clutch', 'brake', 'clutch', t('clutch'), 0.15);
  els.clutch = clutch.el;
  const hand = makeHand(root, () => settings.handbrake || 'hold');
  els.hand = hand.el;
  const lever = makeAutoLever(root);
  els.lever = lever.el;
  const gate = makeGate(root);
  els.gate = gate.el;
  els.seq = makeSeq(root, () => 6).el;
  els.nitro = el('div', 'real nitro', root, t('nitro'));
  track(els.nitro, { down: () => { writePart('touch', { nitro: true }); els.nitro.classList.add('on'); }, up: () => { writePart('touch', { nitro: false }); els.nitro.classList.remove('on'); } });
  els.start = el('div', 'ctl startbtn hidden', root, t('start'));
  track(els.start, { down: () => { writePart('touch', { start: true }); els.start.classList.add('on'); }, up: () => { writePart('touch', { start: false }); els.start.classList.remove('on'); } });

  let layout = null, engineOff = false;
  // Which controls this setup shows (steering mode, gearbox, shifter type, engine state).
  function shown(id) {
    const manual = settings.box === 'manual' || settings.box === 'clutch';
    switch (id) {
      case 'steer': return settings.steerMode === 'slider';
      case 'left': case 'right': return settings.steerMode !== 'slider';
      case 'clutch': return settings.box === 'clutch';
      case 'lever': return !manual;
      case 'gate': return manual && settings.shifter !== 'seq';
      case 'seq': return manual && settings.shifter === 'seq';
      case 'start': return engineOff;
      default: return !els[id]?.dataset.absent;
    }
  }

  // Put every control where the layout says, sized for this screen, inside the safe area.
  function applyLayout(next = layout) {
    layout = next;
    if (!layout) return;
    const sa = safeArea(root);
    // Sizes follow the smaller of height and width against a 844 x 390 phone, so narrow phones fit too.
    const k = Math.max(0.72, Math.min(1.2, sa.H / 390, sa.W / 844 * 1.04)) * (settings.uiScale || 1);
    for (const [id, e] of Object.entries(els)) {
      const L = layout[id], d = CONTROLS[id];
      e.classList.toggle('hidden', !shown(id));
      if (!L || !d) continue;
      if (d.zone) {
        Object.assign(e.style, { left: `${sa.left + (L.x - L.w / 2) * sa.w}px`, top: `${sa.top + (L.y - L.h / 2) * sa.h}px`, width: `${L.w * sa.w}px`, height: `${L.h * sa.h}px` });
        continue;
      }
      const w = d.w * (L.s || 1) * k, h = d.h * (L.s || 1) * k, m = LAYOUT_LIMITS.edgePx;
      const x = Math.max(sa.left + m, Math.min(sa.left + sa.w - w - m, sa.left + L.x * sa.w - w / 2));
      const y = Math.max(sa.top + m, Math.min(sa.top + sa.h - h - m, sa.top + L.y * sa.h - h / 2));
      Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, right: 'auto', bottom: 'auto' });
      if (id !== 'switches') e.style.height = `${h}px`; else e.style.minHeight = `${h}px`;
      e.style.setProperty('--idle', String(L.o ?? 0.4));
      e.style.setProperty('--k', String((L.s || 1) * k));
    }
  }

  return {
    els,
    applyLayout,
    get layout() { return layout; },
    shown,
    // The drivetrain panel and dash switches join the layout.
    register(id, e) { els[id] = e; e.classList.add('placed'); applyLayout(); },
    applyMode() { applyLayout(); },
    relabel() { els.nitro.textContent = t('nitro'); els.start.textContent = t('start'); if (clutch.tag) clutch.tag.textContent = t('clutch'); },
    resetHand: () => hand.reset(),
    // Arrow steering ramps in and springs back; the slider is direct. state: the car (engine on/off).
    update(dt, state) {
      if (settings.steerMode === 'slider') st.steer = st.slider;
      else {
        const target = (st.arrowR ? 1 : 0) - (st.arrowL ? 1 : 0);
        const rate = target === 0 ? 6 : 3.5;
        const d = target - st.steer;
        st.steer += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
      }
      writePart('touch', { steer: st.steer });
      const off = !!state && !state.engineOn && !state.engineDead;
      if (off !== engineOff) { engineOff = off; els.start.classList.toggle('hidden', !off); }
      gate.sync();
    },
  };
}
