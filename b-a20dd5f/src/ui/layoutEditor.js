// Control layout editor: the game pauses, every control of the current setup shows, and the player drags
// them anywhere. Tapping one selects it for the size and opacity sliders. Moves snap to a light grid and to
// other controls' centres (a guide line shows); overlapping controls turn red. Undo, reset to the preset,
// cancel, save. Presets (classic, drifting, dunes, manual, left-handed, custom) for the current gearbox kind;
// automatic and manual layouts are kept apart. Positions are saved as shares of the safe area (layouts.js).
// Touches are caught on the controls layer before any control sees them, so nothing drives while editing.
import { presetLayout, PRESET_ORDER, BOX_PRESET, LAYOUT_LIMITS as LIM } from '../data/controls.js';
import { kindOf, overlaps } from './layouts.js';
import { toLocal } from '../input/pedals.js';
import { t, dir } from './i18n.js';

const NAMES = { classic: 'pClassic', drift: 'pDrift', dunes: 'pDunes', manual: 'pManual', lefty: 'pLefty', custom: 'pCustom' };
const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e; };

// touch: the touch controls (els, applyLayout, shown); root: #controls; app: #app; hint(text) toast.
export function createLayoutEditor({ app, root, touch, save, onClose, hint }) {
  let working = null, preset = 'classic', edited = false, sel = null, undo = [], drag = null, isOpen = false;
  const ui = mk('div', 'editor hidden', app);
  const guideX = mk('i', 'guide gx hidden', ui), guideY = mk('i', 'guide gy hidden', ui);
  const bar = mk('div', 'edbar pill', ui);
  const title = mk('b', 'edtitle', bar);
  const chips = mk('div', 'edchips', bar);
  const chip = Object.fromEntries(PRESET_ORDER.map((p) => [p, mk('button', 'gopt', chips)]));
  const sliders = mk('div', 'edsliders', bar);
  const size = mk('input', '', mk('label', '', sliders)), alpha = mk('input', '', mk('label', '', sliders));
  size.type = alpha.type = 'range';
  Object.assign(size, { min: LIM.minScale, max: LIM.maxScale, step: 0.05 });
  Object.assign(alpha, { min: LIM.minOpacity, max: LIM.maxOpacity, step: 0.05 });
  const warn = mk('div', 'edwarn hidden', bar);
  const row = mk('div', 'edbtns', bar);
  const bUndo = mk('button', 'gbtn', row), bReset = mk('button', 'gbtn', row), bCancel = mk('button', 'gbtn', row), bSave = mk('button', 'gbtn go', row);

  const idOf = (e) => Object.entries(touch.els).find(([, el]) => el === e || el.contains(e))?.[0];
  const area = () => { const r = touch.els.steer.parentElement; return { w: r.clientWidth, h: r.clientHeight }; };
  const push = () => { undo.push(structuredClone(working)); if (undo.length > 40) undo.shift(); };
  const label = () => {
    title.textContent = `${t('edTitle')} · ${t(kindOf(save) === 'auto' ? 'auto' : 'manual')}`;
    for (const [p, b] of Object.entries(chip)) { b.textContent = t(NAMES[p]); b.classList.toggle('on', p === (edited ? 'custom' : preset)); }
    size.parentElement.dataset.t = t('edSize'); alpha.parentElement.dataset.t = t('edAlpha');
    bUndo.textContent = t('edUndo'); bReset.textContent = t('edReset'); bCancel.textContent = t('edCancel'); bSave.textContent = t('edSave');
    bar.dir = dir();
  };

  function refresh() {
    touch.applyLayout(working);
    const boxes = [];
    for (const [id, e] of Object.entries(touch.els)) {
      e.classList.toggle('sel', id === sel);
      e.classList.remove('clash');
      if (id === 'steer' || e.classList.contains('hidden') || !e.offsetWidth) continue;
      boxes.push({ id, x0: e.offsetLeft, y0: e.offsetTop, x1: e.offsetLeft + e.offsetWidth, y1: e.offsetTop + e.offsetHeight });
    }
    const bad = overlaps(boxes, 0);
    for (const [a, b] of bad) { touch.els[a].classList.add('clash'); touch.els[b].classList.add('clash'); }
    warn.textContent = bad.length ? t('edOverlap') : '';
    warn.classList.toggle('hidden', !bad.length);
    const L = sel && working[sel];
    sliders.classList.toggle('off', !L);
    if (L) { size.value = L.s || 1; alpha.value = L.o ?? save.opacity; }
    label();
    return bad.length;
  }

  // Snap a centre to a 2.5% grid and to the other controls' centres; show the guide lines.
  function snap(id, x, y) {
    const { w, h } = area(), px = LIM.snapPx / w, py = LIM.snapPx / h;
    let gx = null, gy = null;
    for (const [o, L] of Object.entries(working)) {
      if (o === id || !touch.shown(o)) continue;
      if (Math.abs(L.x - x) < px) { x = L.x; gx = x; }
      if (Math.abs(L.y - y) < py) { y = L.y; gy = y; }
    }
    if (gx === null && Math.abs(x - 0.5) < px) { x = 0.5; gx = x; }
    if (gx === null) x = Math.round(x * 400) / 400;
    if (gy === null) y = Math.round(y * 400) / 400;
    guideX.classList.toggle('hidden', gx === null); guideY.classList.toggle('hidden', gy === null);
    if (gx !== null) guideX.style.left = `${gx * 100}%`;
    if (gy !== null) guideY.style.top = `${gy * 100}%`;
    return { x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.03, Math.min(0.97, y)) };
  }

  const down = (ev) => {
    if (!isOpen) return;
    ev.stopPropagation(); ev.preventDefault();
    const id = idOf(ev.target);
    sel = id || null;
    if (id && working[id]) {
      push();
      const p = toLocal(ev.clientX, ev.clientY);
      drag = { id, pointer: ev.pointerId, px: p.x, py: p.y, x: working[id].x, y: working[id].y };
    }
    refresh();
  };
  const move = (ev) => {
    if (!isOpen || !drag || ev.pointerId !== drag.pointer) return;
    ev.stopPropagation();
    const p = toLocal(ev.clientX, ev.clientY), { w, h } = area();
    const at = snap(drag.id, drag.x + (p.x - drag.px) / w, drag.y + (p.y - drag.py) / h);
    Object.assign(working[drag.id], at);
    edited = true;
    refresh();
  };
  const up = (ev) => {
    if (!drag || ev.pointerId !== drag.pointer) return;
    drag = null;
    guideX.classList.add('hidden'); guideY.classList.add('hidden');
  };
  for (const [type, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]) root.addEventListener(type, fn, true);
  // Clicks too: some controls act on click.
  root.addEventListener('click', (e) => { if (isOpen) e.stopPropagation(); }, true);

  const slide = (key, input) => {
    input.addEventListener('pointerdown', () => { if (sel) push(); });
    input.addEventListener('input', () => {
      if (!sel) return;
      const L = working[sel];
      if (key === 's' && L.w) { const k = Number(input.value) / (L.s || 1); L.w = Math.min(0.9, L.w * k); L.h = Math.min(0.95, L.h * k); }
      L[key] = Number(input.value);
      edited = true;
      refresh();
    });
  };
  slide('s', size); slide('o', alpha);
  const tap = (b, fn) => b.addEventListener('click', (e) => { e.preventDefault(); fn(); });
  for (const p of PRESET_ORDER) tap(chip[p], () => {
    push();
    preset = p;
    working = presetLayout(p, save.layouts[kindOf(save)].custom);
    edited = false;
    refresh();
  });
  tap(bUndo, () => { if (undo.length) { working = undo.pop(); edited = true; refresh(); } });
  tap(bReset, () => { push(); preset = BOX_PRESET[kindOf(save)]; working = presetLayout(preset); edited = false; sel = null; refresh(); });
  tap(bCancel, () => close(false));
  tap(bSave, () => close(true));

  function close(keep) {
    const slot = save.layouts[kindOf(save)];
    if (keep) {
      if (edited || preset === 'custom') { slot.preset = 'custom'; slot.custom = working; } else slot.preset = preset;
      hint(t('saved'));
    }
    isOpen = false; sel = null; drag = null;
    app.classList.remove('editing');
    ui.classList.add('hidden');
    for (const e of Object.values(touch.els)) e.classList.remove('sel', 'clash');
    onClose(keep);
  }

  return {
    get open() { return isOpen; },
    show(current) {
      const slot = save.layouts[kindOf(save)];
      preset = slot.preset; edited = false; undo = []; sel = null;
      working = structuredClone(current);
      isOpen = true;
      app.classList.add('editing');
      ui.classList.remove('hidden');
      refresh();
    },
    close,
    // Test hook: the boxes that overlap right now.
    clashes: () => refresh(),
  };
}
