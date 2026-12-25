// Drivetrain panel: always shows the engaged range (2H / 4H / 4L with its Gulf name) and the lockers on
// a compact button; a tap opens the full panel. Range buttons and locker buttons show their state:
// ON (مفعّل), ENGAGING (جاري التعشيق, blinks), OFF (غير مفعّل), LOCKED (مقفول) and UNAVAILABLE (غير متوفر,
// dimmed: a tap says which garage part adds it). Nothing important is hidden (the 4H that vanished, L021).
// Writes only the intent (range lever, locker switches); the sim decides when they engage.
import { setSwitch, toggleSwitch, switchValue } from './intent.js';
import { rangesOf, lockerFitted } from '../sim/transfer.js';
import { el } from './pedals.js';
import { t, dir } from '../ui/i18n.js';

const RANGES = ['2H', '4H', '4L'];
const LOCKS = [{ k: 'rear', sw: 'lockRear', code: 'R.DIFF' }, { k: 'front', sw: 'lockFront', code: 'F.DIFF' }, { k: 'centre', sw: 'lockCentre', code: 'C.DIFF' }];

// hint(text): shows a toast.
export function createDrivePanel(root, hint) {
  const box = el('div', 'drive', root);
  const head = el('div', 'ctl drivebtn', box);
  const big = el('b', 'range', head), small = el('small', '', head), dots = el('span', 'dots', head);
  const dot = Object.fromEntries(LOCKS.map((l) => [l.k, el('i', '', dots)]));
  const panel = el('div', 'drivepanel pill hidden', box);
  const info = el('div', 'dinfo', panel);
  const rangeRow = el('div', 'drow', panel), lockRow = el('div', 'drow', panel);
  const rangeBtns = Object.fromEntries(RANGES.map((r) => {
    const b = el('div', 'dbtn', rangeRow);
    el('b', '', b, r); el('small', '', b); el('em', '', b);
    return [r, b];
  }));
  const lockBtns = Object.fromEntries(LOCKS.map((l) => {
    const b = el('div', 'dbtn lock', lockRow);
    el('b', '', b, l.code); el('small', '', b); el('em', '', b);
    return [l.k, b];
  }));
  let spec = null, openFor = 0, note = ''; // note: a line shown while the panel is open
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); openFor = 6; };

  // Open toward the middle of the screen so the panel never leaves it.
  function place() {
    const left = box.offsetLeft + box.offsetWidth / 2 < root.clientWidth / 2;
    panel.style.left = left ? '0' : 'auto'; panel.style.right = left ? 'auto' : '0';
  }
  head.addEventListener('pointerdown', (e) => {
    stop(e);
    place();
    panel.classList.toggle('hidden'); head.classList.add('on'); setTimeout(() => head.classList.remove('on'), 400); });
  for (const r of RANGES) rangeBtns[r].addEventListener('pointerdown', (e) => {
    stop(e);
    if (spec && rangesOf(spec)[0] === 'FWD') { hint(t('fwdOnly')); return; }
    if (!spec || !rangesOf(spec).includes(r)) { hint(t(r === '2H' ? 'need2H' : r === '4L' ? 'need4L' : 'need4H')); return; }
    setSwitch('range', r);
  });
  for (const l of LOCKS) lockBtns[l.k].addEventListener('pointerdown', (e) => {
    stop(e);
    if (spec?.drivetrain[l.k] === 'lsd') { hint(t('lsdAuto')); return; }
    if (spec && !rangesOf(spec).includes('4H')) { hint(t('fwdOnly')); return; }
    if (!spec || !lockerFitted(spec, l.k)) { hint(t(l.k === 'centre' ? (spec?.transfer?.centre === 'fixed' ? 'centreFixed' : 'needCentre') : 'needLocker')); return; }
    toggleSwitch(l.sw);
  });

  // A locker's state word: off / engaging / locked / unavailable (a fixed centre is always locked).
  function lockState(state, l) {
    if (l.k !== 'centre' && spec.drivetrain[l.k] === 'lsd') return 'auto'; // works by itself, no switch
    if (l.k === 'centre' && spec.transfer?.centre !== 'diff') return state.range === '2H' || state.range === 'FWD' ? 'unavail' : 'fixed';
    if (!lockerFitted(spec, l.k)) return 'unavail';
    if (l.k !== 'rear' && state.range === '2H' && switchValue(l.sw)) return 'need4';
    return state.lockers[l.k] === 'on' ? 'locked' : state.lockers[l.k] === 'engaging' ? 'engaging' : 'off';
  }

  return {
    el: box,
    setBuild(next) { spec = next; },
    relabel() { box.dir = dir(); },
    close() { panel.classList.add('hidden'); },
    show(text) { note = text; place(); panel.classList.remove('hidden'); openFor = 9; },
    get open() { return !panel.classList.contains('hidden'); },
    update(state, dt) {
      if (!spec) return;
      if (openFor > 0 && (openFor -= dt) <= 0) panel.classList.add('hidden');
      if (panel.classList.contains('hidden')) note = '';
      const target = state.rangeTarget;
      big.textContent = state.range + (target ? `→${target}` : '');
      small.textContent = t(`range${state.range}`);
      head.classList.toggle('wait', !!target);
      for (const l of LOCKS) { const s = lockState(state, l); dot[l.k].className = s === 'locked' || s === 'fixed' || s === 'auto' ? 'lit' : s === 'engaging' ? 'wait' : s === 'unavail' ? 'gone' : ''; }
      const avail = rangesOf(spec);
      for (const r of RANGES) {
        const b = rangeBtns[r], ok = avail.includes(r);
        const s = !ok ? 'unavail' : state.range === r && !target ? 'on' : target === r ? 'engaging' : 'off';
        b.className = `dbtn ${s}`;
        b.children[1].textContent = t(`range${r}`);
        b.children[2].textContent = t(`state-${s}`);
      }
      for (const l of LOCKS) {
        const s = lockState(state, l), b = lockBtns[l.k];
        b.className = `dbtn lock ${s === 'fixed' || s === 'auto' ? 'locked' : s === 'need4' ? 'engaging' : s}`;
        b.children[1].textContent = t(`lock-${l.k}`);
        b.children[2].textContent = t(s === 'fixed' ? 'state-fixed' : s === 'need4' ? 'state-need4' : `state-${s}`);
      }
      info.textContent = note || (avail[0] === 'FWD' ? t('fwdOnly') : avail.length === 1 ? t('only4H') : state.bind > 0.5 ? t('bind') : '');
      info.classList.toggle('hidden', !info.textContent);
    },
  };
}
