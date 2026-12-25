// HUD: one thin line at the top: gear, speed, engine and gearbox temperature, tyre pressure, with the rpm as its
// lower edge; under it the goal arrow and distance. It stays see-through while all is well and wakes up by itself
// when something needs a look (heat, a burst tyre, sinking, a pressure change, a new goal), see L037. The rest shows only when it matters:
// clutch heat when hot, tyre squares and sink bars, nitrous on cars that have it. Also the short hint toasts.
import { t, dir } from './i18n.js';
import { HUD } from '../config/constants.js';

// Tyre colour by temperature against its compound window: blue cold, green right, orange hot, red over.
function tyreColour(w, c) {
  if (w.burst) return w.rim ? '#111' : '#3b2a26';
  if (w.temp < c.window[0] - 15) return '#6fa8ff';
  if (w.temp <= c.window[1]) return '#6fd38a';
  return w.temp < c.max ? '#ffb15c' : '#ff5a4a';
}

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}

export function createHud(root, spec) {
  root.innerHTML = '';
  const stack = el('div', 'topstack', root); // gauge with the goal line under it, never on top of it
  const gauge = el('div', 'gauge pill', stack);
  const gear = el('b', 'gear', gauge, '1');
  const speed = el('b', 'speed', gauge, '0'), unit = el('small', 'unit', gauge);
  const chip = (cls) => { const box = el('span', `chip ${cls}`, gauge); return { box, name: el('small', '', box), value: el('b', '', box) }; };
  const engine = chip('engine'), trans = chip('trans'), clutch = chip('clutch'), psi = chip('psi'), nitro = chip('nos');
  const tyres = el('div', 'tyres', gauge);
  const tyreDots = [0, 1, 2, 3].map(() => el('i', '', tyres));
  const bars = el('div', 'bars', gauge);
  const sinkFills = [0, 1, 2, 3].map(() => el('i', '', el('span', '', bars)));
  const rpmFill = el('i', '', el('div', 'rpm', gauge));
  const goal = el('div', 'goal pill', stack);
  const arrow = el('span', 'arrow', goal, '<svg viewBox="0 0 20 20" width="14" height="14"><path d="M10 1 L17 17 L10 13 L3 17 Z" fill="#ffd27a"/></svg>');
  const goalText = el('span', '', goal);
  const toast = el('div', 'toast pill hidden', root);
  const quiet = new Map(); // text -> the clock time it may show again
  let clock = 0, toastDone = null, toastTimer = 0, awake = HUD.awake, tyreTimer = 0, sinkTimer = 0, lastPsi = null, lastGoal = null;
  const set = (c, show, name, value, warn) => {
    c.box.classList.toggle('hidden', !show);
    c.name.textContent = name; c.value.textContent = value; c.box.classList.toggle('warn', !!warn);
  };

  return {
    setSpec(next) { spec = next; }, // after a garage rebuild
    // rest: seconds the same text stays quiet after this (0: an answer to a tap, always shown). done(state): take it away.
    show(text, seconds = 3, { rest = 0, done = null } = {}) {
      if (clock < (quiet.get(text) ?? -1)) return;
      quiet.set(text, clock + rest);
      toastDone = done;
      toast.textContent = text;
      toast.dir = dir();
      toast.classList.remove('hidden');
      toastTimer = seconds;
    },
    update(state, info, dt) {
      clock += dt;
      speed.textContent = Math.round(info.kmh);
      unit.textContent = t('kmh');
      gear.textContent = state.gear === -1 ? 'R' : state.gear === 0 ? 'N' : String(state.gear);
      gear.dataset.box = state.box === 'auto' ? 'A' : 'M';
      gauge.classList.toggle('off', !state.engineOn);
      gauge.dir = dir();
      rpmFill.style.width = `${Math.min(100, (state.rpm / spec.engine.redline) * 100)}%`;
      rpmFill.style.background = state.rpm > spec.engine.redline * HUD.redline ? '#ff4a32' : '';
      const deg = (v) => `${Math.round(v ?? 0)}°`, hotEngine = state.engineDead || state.engineTemp > HUD.hot, hotTrans = state.transBroken || state.transTemp > HUD.hot, hotClutch = state.clutchTemp > HUD.clutchHot;
      set(engine, true, t('engine'), state.engineDead ? '✕' : deg(state.engineTemp), hotEngine);
      set(trans, true, t('trans'), state.transBroken ? '✕' : deg(state.transTemp), hotTrans);
      set(clutch, state.box !== 'auto' && state.clutchTemp > HUD.clutchShow, t('tempClutch'), deg(state.clutchTemp), hotClutch);
      set(psi, true, t('psi'), String(state.psi));
      set(nitro, spec.nitrous.bottleSeconds > 0, t('nitro'), `${Math.round((state.nitro / spec.nitrous.bottleSeconds) * 100)}%`);
      const tyreTrouble = state.wheels.some((w) => w.burst || w.temp > info.compound.window[1]), sinking = !info.drift && state.wheels.some((w) => w.sink > HUD.sink || w.water > HUD.sink);
      tyreTimer = tyreTrouble ? HUD.awake : tyreTimer - dt; sinkTimer = sinking ? HUD.awake : sinkTimer - dt;
      tyres.classList.toggle('hidden', tyreTimer <= 0);
      bars.classList.toggle('hidden', sinkTimer <= 0 && !info.drift);
      const goalId = info.goal?.label || '';
      const wake = hotEngine || hotTrans || (state.box !== 'auto' && hotClutch) || !state.engineOn || state.wheels.some((w) => w.burst) || state.psi !== lastPsi || goalId !== lastGoal;
      awake = wake ? HUD.awake : awake - dt;
      lastPsi = state.psi; lastGoal = goalId;
      stack.classList.toggle('faint', awake <= 0);
      state.wheels.forEach((w, i) => { tyreDots[i].style.background = tyreColour(w, info.compound); });
      state.wheels.forEach((w, i) => {
        const value = info.drift ? Math.hypot(w.slipSpeed, w.lateralSpeed) / 10 : w.water ? w.water / .41 : w.sink / .3;
        sinkFills[i].style.height = `${Math.min(100, value * 100)}%`;
        sinkFills[i].style.background = w.water ? '#67efef' : info.drift ? '#ff87ab' : '';
      });
      if (info.drift) {
        const d = info.drift;
        goal.classList.remove('hidden');
        goal.dir = dir();
        arrow.style.display = 'none';
        goalText.textContent = `${d.points} ${t('score')}  ×${d.combo}  ·  ${d.angle}°  ·  ${t('record')} ${d.best}`;
        goalText.style.color = d.points ? '#ffcb70' : '#fff';
      } else if (info.goal) {
        goal.classList.remove('hidden');
        goal.dir = dir();
        arrow.style.transform = `rotate(${info.goal.bearing}rad)`;
        goalText.textContent = `${info.goal.label} · ${Math.round(info.goal.distance)} ${t('m')} · ${info.goal.timer}`;
      } else goal.classList.add('hidden');
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastDone?.(state)) toastTimer = 0;
        if (toastTimer <= 0) toast.classList.add('hidden');
      }
    },
  };
}
