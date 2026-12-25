// Real-looking analog pedals (gas, brake, clutch) and the handbrake lever for the touch controls.
// Pedals: press higher on the pedal = harder; a meter on the side shows how hard (owner, L008).
// Handbrake modes (settings): hold to pull, tap to toggle on/off, or an analog lever pulled by sliding the
// thumb up (more pull = more braking). Each control tracks its own finger, so all work at once.
import { writePart } from './intent.js';

export const app = () => document.getElementById('app');
// Screen point to game-local point (the game container may be rotated 90 degrees on a portrait phone).
export function toLocal(cx, cy) {
  if (app().classList.contains('rotated')) return { x: cy, y: window.innerWidth - cx };
  return { x: cx, y: cy };
}

export function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
}

// Track one pointer on an element: down / move / up callbacks with game-local points.
export function track(e, { down, move, up }) {
  let id = null;
  e.addEventListener('pointerdown', (ev) => {
    if (id !== null) return;
    id = ev.pointerId;
    try { e.setPointerCapture(id); } catch { /* synthetic pointer in tests */ }
    down?.(toLocal(ev.clientX, ev.clientY));
    ev.preventDefault();
    ev.stopPropagation();
  });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerId === id) move?.(toLocal(ev.clientX, ev.clientY)); });
  const end = (ev) => { if (ev.pointerId !== id) return; id = null; up?.(); };
  e.addEventListener('pointerup', end);
  e.addEventListener('pointercancel', end);
  e.addEventListener('lostpointercapture', end);
}

// Analog pedal writing intent[key]. floor: value at the bottom edge of the pedal.
export function makePedal(root, cls, img, key, label, floor = 0.35) {
  const p = el('div', `real pedal ${cls}`, root);
  const pic = el('img', '', p);
  pic.src = `assets/ui/${img}.webp`; pic.draggable = false; pic.alt = '';
  el('i', '', el('div', 'meter', p));
  const tag = label ? el('b', 'tag', p, label) : null;
  const set = (pt) => {
    const h = p.offsetHeight; // offsets are game-local (the controls layer fills the game area)
    const v = pt ? floor + (1 - floor) * Math.max(0, Math.min(1, (p.offsetTop + h - pt.y) / h)) : 0;
    writePart('touch', { [key]: v });
    p.style.setProperty('--v', v.toFixed(2));
    p.classList.toggle('on', v > 0);
  };
  track(p, { down: set, move: set, up: () => set(null) });
  return { el: p, tag };
}

// Handbrake lever; mode() returns 'hold' | 'toggle' | 'analog'.
export function makeHand(root, mode) {
  const hand = el('div', 'real lever', root);
  const pic = el('img', '', hand);
  pic.src = 'assets/ui/handbrake.webp'; pic.draggable = false; pic.alt = '';
  el('i', '', el('div', 'meter', hand));
  let pulled = 0, startY = 0;
  const show = (v) => {
    pulled = v;
    writePart('touch', { handbrake: v });
    hand.style.setProperty('--v', v.toFixed(2));
    hand.classList.toggle('locked', mode() === 'toggle' && v > 0);
  };
  track(hand, {
    down: (pt) => {
      hand.classList.add('on');
      const m = mode();
      if (m === 'toggle') show(pulled > 0 ? 0 : 1);
      else if (m === 'analog') { startY = pt.y; show(0.15); }
      else show(1);
    },
    move: (pt) => { if (mode() === 'analog') show(Math.max(0.15, Math.min(1, (startY - pt.y) / (hand.offsetHeight * 1.6) + 0.15))); },
    up: () => { hand.classList.remove('on'); if (mode() !== 'toggle') show(0); },
  });
  return { el: hand, reset: () => show(0) };
}
