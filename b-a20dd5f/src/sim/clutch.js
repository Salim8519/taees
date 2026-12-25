// Dry clutch between the flywheel and the manual gearbox: how much torque it can hold for a pedal
// position, its temperature from slip work, fade when hot and wear. Pedal 0 = foot off (fully engaged),
// 1 = floored (free). Engagement builds through the bite band, softly at first.
import { CLUTCH as C } from '../data/driveline.js';
import { clamp } from './vec.js';

export const clutchSpec = (spec) => ({ capacity: C.capacity, curve: C.curve, heat: 1, ...(spec.clutch || {}) });

// 0 (free) .. 1 (fully engaged) for a pedal position.
export function engagement(spec, pedal) {
  const [free, full] = C.bite;
  const x = clamp((free - pedal) / (free - full), 0, 1);
  return x ** clutchSpec(spec).curve;
}

// Torque the clutch holds now (N m).
export function clutchCapacity(spec, state, pedal) {
  const fade = 1 - (1 - C.fadeMin) * clamp((state.clutchTemp - C.fadeFrom) / (C.fadeTo - C.fadeFrom), 0, 1);
  const worn = 1 - C.wornGrip * state.clutchWear;
  return engagement(spec, pedal) * clutchSpec(spec).capacity * fade * worn;
}

// Slip work this step heats the clutch and wears the facing. slipW: torque x slip speed (watts).
export function stepClutchHeat(spec, state, slipW, ctx, dt, events) {
  const cs = clutchSpec(spec);
  const kj = (Math.abs(slipW) / 1000) * dt;
  const out = (C.coolKw + C.coolAir * ctx.speed) * (state.clutchTemp - ctx.ambient) * dt;
  state.clutchTemp = Math.min(C.maxC, state.clutchTemp + (kj * cs.heat - out) / C.capacityKj);
  const hot = state.clutchTemp > C.fadeFrom ? C.wearHot * (state.clutchTemp - C.fadeFrom) / 50 : 0;
  const before = state.clutchWear;
  state.clutchWear = Math.min(1, state.clutchWear + kj * (C.wear + hot));
  if (state.clutchTemp > C.hot && !state.clutchHotSaid) { state.clutchHotSaid = true; events.push('clutch-hot'); }
  if (state.clutchTemp < C.hot - 40) state.clutchHotSaid = false;
  if (before < 0.6 && state.clutchWear >= 0.6) events.push('clutch-worn');
}
