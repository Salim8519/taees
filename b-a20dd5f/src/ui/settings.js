// Settings screen: eight categories down the side (driving, transmission, controls, camera, display, sound,
// language, accessibility), compact rows of choices, switches and sliders. Every change is saved at once
// and reported with onChange(key) so the game applies it (gearbox, layout, camera, language...).
// The game pauses while it is open. RTL is set on the panel itself, never on the page.
import { PRESET_ORDER } from '../data/controls.js';
import { kindOf } from './layouts.js';
import { t, dir } from './i18n.js';

const P = { classic: 'pClassic', drift: 'pDrift', dunes: 'pDunes', manual: 'pManual', lefty: 'pLefty', custom: 'pCustom' };
const opts = (pairs) => pairs.map(([v, k]) => ({ v, k }));
const ROWS = {
  catDriving: [
    { key: 'steerMode', label: 'steering', type: 'choice', options: opts([['slider', 'steerSlider'], ['arrows', 'steerArrows']]) },
    { key: 'handbrake', label: 'handMode', type: 'choice', options: opts([['hold', 'handHold'], ['toggle', 'handToggle'], ['analog', 'handAnalog']]) },
    { key: 'handPos', label: 'handPlace', type: 'choice', options: opts([['BR', 'posBR'], ['BL', 'posBL'], ['TR', 'posTR'], ['TL', 'posTL'], ['custom', 'posCustom']]) },
  ],
  catTrans: [
    { key: 'box', label: 'gearbox', type: 'choice', options: opts([['auto', 'auto'], ['manual', 'manual'], ['clutch', 'manualClutch']]) },
    { key: 'shifter', label: 'shifter', type: 'choice', options: opts([['gate', 'shGate'], ['seq', 'shSeq']]), when: (s) => s.box !== 'auto' },
    { key: 'assists.autoClutch', label: 'autoClutch', type: 'toggle', when: (s) => s.box === 'clutch' },
    { key: 'assists.revMatch', label: 'revMatch', type: 'toggle', when: (s) => s.box !== 'auto' },
    { key: 'assists.antiStall', label: 'antiStall', type: 'toggle', when: (s) => s.box === 'clutch' },
  ],
  catControls: [
    { key: 'customize', label: 'customize', type: 'action' },
    { key: 'preset', label: 'preset', type: 'choice', options: PRESET_ORDER.map((v) => ({ v, k: P[v] })),
      get: (s) => s.layouts[kindOf(s)].preset, set: (s, v) => { s.layouts[kindOf(s)].preset = v; } },
    { key: 'opacity', label: 'opacity', type: 'range', min: 0.2, max: 1, step: 0.05 },
  ],
  catCamera: [
    { key: 'camera', label: 'camMode', type: 'choice', options: opts([[0, 'camChase'], [1, 'camFar'], [2, 'camBumper'], [3, 'camHood'], [4, 'camDrift']]) },
    { key: 'cam.autoReturn', label: 'camReturn', type: 'toggle', dflt: true },
    { key: 'cam.returnSpeed', label: 'camReturnSpeed', type: 'range', min: 0.5, max: 2, step: 0.1, dflt: 1 },
    { key: 'cam.sensitivity', label: 'camSens', type: 'range', min: 0.5, max: 2, step: 0.1, dflt: 1 },
    { key: 'cam.distance', label: 'camDist', type: 'range', min: 0.7, max: 1.6, step: 0.05, dflt: 1 },
    { key: 'cam.height', label: 'camHeight', type: 'range', min: 0.6, max: 1.6, step: 0.05, dflt: 1 },
    { key: 'cam.stiffness', label: 'camStiff', type: 'range', min: 0.5, max: 2, step: 0.1, dflt: 1 },
    { key: 'cam.horizon', label: 'camHorizon', type: 'toggle', dflt: true },
    { key: 'cam.invertY', label: 'camInvert', type: 'toggle', dflt: false },
  ],
  catDisplay: [
    { key: 'fullscreen', label: 'fullscreen', type: 'action' },
    { key: 'debug', label: 'debug', type: 'action' },
  ],
  catSound: [{ key: 'volume', label: 'volume', type: 'range', min: 0, max: 1, step: 0.05 }],
  catLang: [{ key: 'lang', label: 'language', type: 'choice', options: [{ v: 'ar', text: 'العربية' }, { v: 'en', text: 'English' }] }],
  catAccess: [
    { key: 'uiScale', label: 'uiScale', type: 'range', min: 0.8, max: 1.3, step: 0.05 },
    { key: 'highContrast', label: 'highContrast', type: 'toggle' },
  ],
};
const CATS = Object.keys(ROWS);

const getPath = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
function setPath(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  const parent = ks.reduce((a, k) => (a[k] ||= {}), o);
  parent[last] = v;
}
const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };

// onChange(key, value): after a change was saved; onAction(key): buttons (customize, fullscreen, debug).
export function createSettings(app, save, { onChange, onAction, onClose, persist }) {
  const box = mk('div', 'settings hidden', app);
  let cat = CATS[0];

  function render() {
    box.innerHTML = '';
    box.dir = dir();
    const head = mk('div', 'ghead', box);
    mk('b', 'gtitle', head, t('settings'));
    mk('span', 'gstats', head);
    const close = mk('button', 'gbtn go', head, t('close'));
    close.addEventListener('click', hide);
    const body = mk('div', 'sbody', box);
    const tabs = mk('div', 'stabs', body);
    for (const c of CATS) {
      const b = mk('button', `stab${c === cat ? ' on' : ''}`, tabs, t(c));
      b.dataset.cat = c;
      b.addEventListener('click', () => { cat = c; render(); });
    }
    const list = mk('div', 'gbody slist', body);
    for (const r of ROWS[cat]) {
      if (r.when && !r.when(save)) continue;
      const row = mk('div', 'grow', list);
      row.dataset.key = r.key;
      mk('div', 'gname', row, t(r.label));
      const ctl = mk('div', 'gopts', row);
      const value = r.get ? r.get(save) : getPath(save, r.key) ?? r.dflt;
      const commit = (v) => {
        if (r.set) r.set(save, v); else setPath(save, r.key, v);
        persist();
        onChange(r.key, v);
        render();
      };
      if (r.type === 'choice') for (const o of r.options) {
        const b = mk('button', `gopt${o.v === value ? ' on' : ''}`, ctl, o.text || t(o.k));
        b.addEventListener('click', () => commit(o.v));
      } else if (r.type === 'toggle') for (const v of [true, false]) {
        const b = mk('button', `gopt${!!value === v ? ' on' : ''}`, ctl, t(v ? 'on' : 'off'));
        b.addEventListener('click', () => commit(v));
      } else if (r.type === 'range') {
        const input = mk('input', 'srange', ctl);
        Object.assign(input, { type: 'range', min: r.min, max: r.max, step: r.step, value });
        const out = mk('span', 'gchip', ctl, Number(value).toFixed(2));
        input.addEventListener('input', () => { out.textContent = Number(input.value).toFixed(2); setPath(save, r.key, Number(input.value)); onChange(r.key, Number(input.value)); });
        input.addEventListener('change', persist);
      } else {
        const b = mk('button', 'gbtn', ctl, t(r.label));
        b.addEventListener('click', () => onAction(r.key));
      }
    }
  }
  function hide() { box.classList.add('hidden'); onClose(); }

  return {
    get open() { return !box.classList.contains('hidden'); },
    show(which) { if (which) cat = which; render(); box.classList.remove('hidden'); },
    hide,
    refresh() { if (!box.classList.contains('hidden')) render(); },
  };
}
