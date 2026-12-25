// Automatic gearbox fluid temperature, its consequences and failure, independent of the engine.
// Heat in: torque converter slip, friction loss of the power going through, clutch heat at each shift
// and slipping clutches once it is hot. Heat out: the cooler in the engine radiator (so a hot engine
// cools the box worse), an optional air cooler part and the case.
// Consequences as it heats: slower shifts, slipping clutches (less torque reaches the wheels), a
// damaged box drops to neutral for a moment after each shift, and at full damage it breaks: the engine
// revs but nothing reaches the wheels.
import { TRANS_HEAT as H } from '../data/wear.js';
import { clamp, lerp } from './vec.js';

const part = (spec) => spec.trans ?? {};
const mark = (spec, base) => base + (part(spec).limit ?? 0);

// Share of the torque lost to slipping clutches now.
export function transSlip(spec, state) {
  const T = state.transTemp, from = mark(spec, H.slip), to = mark(spec, H.severe);
  const heat = T <= from ? 0 : T <= to ? H.slipAtSevere * (T - from) / (to - from)
    : lerp(H.slipAtSevere, H.slipMax, clamp((T - to) / (mark(spec, H.fail) - to), 0, 1));
  return Math.min(H.slipMax + H.damageSlip, heat + H.damageSlip * state.transDamage);
}

// Shift time multiplier: hot fluid and worn clutches make shifts slow.
export function shiftFactor(spec, state) {
  const from = mark(spec, H.hot), to = mark(spec, H.severe);
  const heat = (H.shiftSlow - 1) * clamp((state.transTemp - from) / (to - from), 0, 1);
  return 1 + heat + H.damageShift * state.transDamage;
}

// Share of the engine torque that reaches the gearbox output this step.
export function transPass(spec, state) {
  if (state.transBroken) return 0;
  if (state.transGap > 0) return 0;
  return 1 - transSlip(spec, state);
}

export function transDamageRate(spec, T) {
  const sev = mark(spec, H.severe), fail = mark(spec, H.fail);
  let r = 0;
  if (T > sev) r = T <= fail ? H.damageSevere * (T - sev) / (fail - sev) : H.damageSevere + H.damageFail + H.damageSlope * (T - fail);
  return r / (part(spec).toughness ?? 1);
}

// A shift happened: stretch it when hot and leave a damaged box in neutral for a moment.
export function onShift(spec, state, throttle) {
  state.shiftTimer *= shiftFactor(spec, state);
  if (state.transDamage > H.engageFrom) state.transGap = H.engageGap * state.transDamage;
  state.transTemp += (H.shiftKj * (0.25 + throttle) / H.capacityKj) * (part(spec).slipHeat ?? 1);
}

// One step. p = { slipKw (converter), throughKw (power into the box), coolant, speed, ambient, air }.
export function stepTransmission(spec, state, p, dt, events) {
  const t = part(spec);
  state.transGap = Math.max(0, state.transGap - dt);
  const loss = (1 - spec.gearbox.efficiency) * H.lossShare * (t.lossMul ?? 1);
  const clutch = transSlip(spec, state) * p.throughKw * H.clutchHeat;
  const heatIn = state.transBroken ? 0 : (p.slipKw * H.slipShare * (t.slipHeat ?? 1) + p.throughKw * loss + clutch);
  const T = state.transTemp;
  const air = p.air / (p.air + 6);
  const heatOut = H.coolerKw * (spec.cooling ?? 1) ** 0.5 * (T - p.coolant)
    + (t.cooler ?? 0) * air * (T - p.ambient) + (H.caseKw + H.caseAir * p.speed) * (T - p.ambient);
  state.transTemp += ((heatIn - heatOut) / H.capacityKj) * dt;

  const before = state.transDamage;
  if (!state.transBroken) state.transDamage = Math.min(1, state.transDamage + transDamageRate(spec, state.transTemp) * dt);
  if (state.transDamage >= 1 && !state.transBroken) { state.transBroken = true; events.push('trans-broken'); }
  if (before < 0.4 && state.transDamage >= 0.4) events.push('trans-hurt');
  const stage = state.transTemp > mark(spec, H.severe) ? 3 : state.transTemp > mark(spec, H.slip) ? 2 : state.transTemp > mark(spec, H.hot) ? 1 : 0;
  if (stage > (state.transStage ?? 0)) events.push(`trans-heat-${stage}`);
  state.transStage = stage;
}
