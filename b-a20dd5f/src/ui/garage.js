// Garage screen: every part group as a row of choices, grouped in sections, with the car's numbers
// (power, torque, weight) updating as you pick, and the best times this exact build has set.
// Opens only when stopped; the game pauses while it is open and rebuilds the car when it closes.
// The cars and their build maths come in as cars (src/sim/build.js bound to each car by src/app/carRig.js),
// so this layer imports only data. Every car keeps its own parts.
import { PART_SECTIONS } from '../data/parts.js';
import { showDyno } from './dyno.js';
import { getLang, dir } from './i18n.js';

const L = {
  ar: { title: 'الكراج', cars: 'السيارة', go: 'جرّب ✓', reset: 'رجّع الأصلي', sure: 'متأكد؟ اضغط مرة ثانية', hp: 'حصان', nm: 'نيوتن·م', kg: 'كجم', perTon: 'حصان/طن',
    nitro: 'نيترو', s: 'ث', top: 'أقصى سرعة بالرمل', kmh: 'كم/س', front: 'الوزن قدام', roll: 'تقلب على ميلان', cm: 'سم', clear: 'ارتفاع البطن', inside: 'قطعة داخلية', best: 'أفضل وقت بهالتجهيزة', any: 'أفضل وقت بأي تجهيزة', none: 'ما جربتها بعد', low: '4L' },
  en: { title: 'Garage', cars: 'Car', go: 'Drive ✓', reset: 'Back to default', sure: 'Sure? Tap again', hp: 'hp', nm: 'N·m', kg: 'kg', perTon: 'hp/t',
    nitro: 'NOS', s: 's', top: 'Top speed on sand', kmh: 'km/h', front: 'Front weight', roll: 'Tips at', cm: 'cm', clear: 'Clearance', inside: 'inside part', best: 'Best with this build', any: 'Best with any build', none: 'not tried yet', low: '4L' },
};
const tx = (k) => L[getLang()][k];
const nm = (o) => o[getLang()] || o.en;

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

// Taps right after opening are ignored: the tap that opened the garage must not land on a garage button.
const OPEN_GUARD_MS = 450;

// save: the game save (save.car, save.builds by car id, save.best, save.buildBest). goals: challenge goals (id, label).
// cars: { list: [car], api(id) } ; api: { car, groups, spec(picks), stats(spec), key(build), defaults(), clean(picks), optionOf(gid, picks), has(gid) }.
// persist(): writes the save; called on every pick so a choice is never lost (app closed, tab killed).
// onClose(changed): called when the player leaves the garage. onPick(spec, group): fits the pick on the car now.
export function createGarage(app, save, goals, cars, onClose, persist = () => {}, onPick = () => {}) {
  const root = el('div', 'garage hidden', app);
  let api = cars.api(save.car), picks = api.clean(save.builds[api.car.id]);
  let opened = '', fitted, openedAt = 0, confirmUntil = 0;
  const ready = () => performance.now() - openedAt > OPEN_GUARD_MS;
  const keep = () => { save.car = api.car.id; save.builds[api.car.id] = { ...picks }; persist(); };
  const now = () => `${api.car.id} ${api.key(picks)}`;
  const cursor = { rpm: 3600 };

  const head = el('div', 'ghead', root);
  const title = el('b', 'gtitle', head);
  const stats = el('div', 'gstats', head);
  const resetBtn = el('button', 'gbtn', head);
  const goBtn = el('button', 'gbtn go', head);
  const body = el('div', 'gbody', root);
  const foot = el('div', 'gfoot', root);

  // Reset needs a second tap within 3 s: one stray tap must not wipe a whole build.
  resetBtn.addEventListener('click', () => {
    if (!ready()) return;
    if (performance.now() > confirmUntil) { confirmUntil = performance.now() + 3000; resetBtn.textContent = tx('sure'); return; }
    confirmUntil = 0; picks = api.defaults(); keep(); render(); onPick(api.spec(picks), 'start');
  });
  goBtn.addEventListener('click', () => { if (ready()) close(); });
  root.addEventListener('pointerdown', (e) => e.stopPropagation());

  function chip(text, cls = '') { const c = el('span', `gchip ${cls}`, stats); c.textContent = text; }

  function renderStats(spec, st) {
    stats.innerHTML = '';
    chip(`${st.hp} ${tx('hp')}`, 'big');
    chip(`${st.nm} ${tx('nm')}`);
    chip(`${st.kg} ${tx('kg')}`);
    chip(`${st.hpPerTon} ${tx('perTon')}`);
    chip(`${tx('top')} ${st.topKmh} ${tx('kmh')}`);
    chip(`${tx('front')} ${st.frontPct}%`);
    chip(`${tx('roll')} ${st.rollDeg}°`);
    chip(`${tx('clear')} ${st.clearanceCm} ${tx('cm')}`);
    if (st.nitro) chip(`${tx('nitro')} ${st.nitro} ${tx('s')}`);
    if (st.low) chip(tx('low'));
    const mine = save.buildBest?.[api.key(spec.build)] || {};
    const fmt = (v) => (v ? `${v.toFixed(1)} ${tx('s')}` : '—');
    if (!goals.length) {
      foot.textContent = getLang() === 'ar' ? 'أفضل سلسلة درفت · ' + (save.driftBest || 0) : 'Best drift chain · ' + (save.driftBest || 0);
      return;
    }
    foot.textContent = `${tx('best')}: ${goals.map((g) => `${nm(g.label)} ${fmt(mine[g.id])}`).join(' · ')}   |   ${tx('any')}: ${goals.map((g) => fmt(save.best?.[g.id])).join(' · ')}`;
  }

  // The cars: name, what it is, power and weight as it stands now. A tap swaps the car, each with its own parts.
  function carRow() {
    const row = el('div', 'gcars', body);
    for (const car of cars.list) {
      const a = cars.api(car.id), st = a.stats(a.spec(car.id === api.car.id ? picks : save.builds[car.id]));
      const b = el('button', `gcar${car.id === api.car.id ? ' on' : ''}`, row);
      b.dataset.car = car.id;
      el('b', '', b, nm(car.name)); el('small', '', b, nm(car.about).split(' · ').map((p) => `\u2068${p}\u2069`).join(' · ')) /* each piece keeps its own direction */; el('small', '', b, `${st.hp} ${tx('hp')} · ${st.kg} ${tx('kg')}`);
      b.addEventListener('click', () => {
        if (!ready() || car.id === api.car.id) return;
        api = a; picks = api.clean(save.builds[car.id]); confirmUntil = 0;
        keep(); fitted = api.stats(api.spec(picks)); render(); onPick(api.spec(picks), 'start');
      });
    }
  }

  function render() {
    root.dir = dir();
    title.textContent = tx('title');
    resetBtn.textContent = performance.now() < confirmUntil ? tx('sure') : tx('reset');
    goBtn.textContent = tx('go');
    const top = body.scrollTop;
    body.innerHTML = '';
    const spec = api.spec(picks), st = api.stats(spec);
    carRow();
    showDyno(body, spec, st, fitted, cursor);
    for (const sec of PART_SECTIONS) {
      el('div', 'gsec', body, nm(sec.name));
      for (const gid of sec.groups.filter(api.has)) {
        const g = api.groups[gid];
        const row = el('div', 'grow', body);
        const name = el('div', 'gname', row, nm(g.name));
        const pick = api.optionOf(gid, picks);
        if (pick.note) el('small', '', name, nm(pick.note));
        if (g.inside) el('i', 'ginside', name, tx('inside'));
        const opts = el('div', 'gopts', row);
        for (const o of g.options) {
          const b = el('button', `gopt${o.id === pick.id ? ' on' : ''}${gid === 'paint' ? ` paint ${o.id}` : ''}`, opts, nm(o.name));
          b.dataset.part = `${gid}:${o.id}`;
          b.addEventListener('click', () => { if (!ready()) return; picks = { ...picks, [gid]: o.id }; keep(); render(); onPick(api.spec(picks), gid); });
        }
      }
    }
    renderStats(spec, st);
    body.scrollTop = top;
  }

  function close() {
    root.classList.add('hidden');
    keep();
    const changed = now() !== opened;
    onClose(changed);
  }

  return {
    get open() { return !root.classList.contains('hidden'); },
    show() {
      openedAt = performance.now(); confirmUntil = 0;
      opened = now();
      fitted = api.stats(api.spec(picks));
      render();
      root.classList.remove('hidden');
    },
    // The spec the game drives: the saved build.
    spec() { return api.spec(picks); },
  };
}
