// Engine coolant temperature, overheating stages, accumulated damage and the catastrophic failure.
// Heat in: share of brake power (more with tune, boost and nitrous), friction and idle heat.
// Heat out: radiator (needs airflow: road speed or the fan, and an open thermostat) and the block.
// Damage only builds above 120 C and fast above 130 C, so a short spike never kills the engine.
import { ENGINE_HEAT as H } from '../data/wear.js';
import { CHARGE } from '../data/tuning.js';
import { clamp, lerp } from './vec.js';
import { frictionTorque, powerKw } from './engine.js';

export const ambientOf = (sand) => sand.ambientC ?? CHARGE.ambientC;

// Airflow through the radiator (m/s): road speed and the fan pulling together.
export const airflow = (speed, fan) => Math.hypot(speed, fan);

// kW per C the radiator removes at this airflow, with the radiator part's multiplier.
export function radiatorKw(spec, air) {
  return (spec.cooling ?? 1) * H.radiatorKw * air / (air + H.airHalf);
}

// Torque multiplier from heat (ignition pulled back, then detonation and expansion) and damage.
export function heatPowerFactor(state) {
  const T = state.engineTemp;
  let f = 1;
  if (T > H.warn) f = T < H.severe ? lerp(1, H.powerAtSevere, (T - H.warn) / (H.severe - H.warn))
    : lerp(H.powerAtSevere, H.powerAtCritical, clamp((T - H.severe) / (H.critical - H.severe), 0, 1));
  return f * (1 - H.damagePower * state.engineDamage);
}

// Damage per second at temperature T.
export function damageRate(T) {
  if (T <= H.severe) return 0;
  if (T <= H.critical) return H.damageSevere * (T - H.severe) / (H.critical - H.severe);
  return H.damageSevere + H.damageCritical + H.damageSlope * (T - H.critical);
}

// One step. p = { crank, rpm, nitroKw, boost, speed, ambient }. Pushes events; returns heat in (kW).
export function stepEngineHeat(spec, state, p, dt, events) {
  const e = spec.engine;
  let heatIn = 0, fan = 0;
  if (!state.engineDead) {
    const brake = Math.max(0, powerKw(p.crank, p.rpm));
    const friction = powerKw(frictionTorque(e, p.rpm), p.rpm);
    const boostHeat = brake * p.boost * (spec.turbo?.gain || 0) * H.boostExtra;
    heatIn = (brake * H.coolantShare + boostHeat) * (e.heat ?? 1) + friction * H.frictionShare + H.idleKw + p.nitroKw * H.nitroExtra;
    fan = spec.fan ?? H.fanAirflow;
  }
  const T = state.engineTemp;
  const open = lerp(0.08, 1, clamp((T - H.thermostat[0]) / (H.thermostat[1] - H.thermostat[0]), 0, 1));
  const heatOut = (radiatorKw(spec, airflow(p.speed, fan)) * open + H.blockKw) * (T - p.ambient);
  state.engineTemp += ((heatIn - heatOut) / H.capacityKj) * dt;
  state.steam = clamp((state.engineTemp - (H.severe - 2)) / 12, 0, 1);

  const before = state.engineDamage;
  if (!state.engineDead) state.engineDamage = Math.min(1, state.engineDamage + damageRate(state.engineTemp) * dt);
  if (state.engineDamage >= 1 && !state.engineDead) { state.engineDead = true; events.push('engine-blown'); }
  if (before < 0.5 && state.engineDamage >= 0.5) events.push('engine-hurt');
  const stage = state.engineTemp > H.critical ? 3 : state.engineTemp > H.severe ? 2 : state.engineTemp > H.warn ? 1 : 0;
  if (stage > (state.heatStage ?? 0)) events.push(`engine-heat-${stage}`);
  state.heatStage = stage;
  return heatIn;
}

// Coolant temperature a build settles at under steady load (for the garage numbers).
export function settleTemp(spec, brakeKw, rpm, speed, ambient = CHARGE.ambientC) {
  const friction = powerKw(frictionTorque(spec.engine, rpm), rpm);
  const q = brakeKw * H.coolantShare * (spec.engine.heat ?? 1) + friction * H.frictionShare + H.idleKw;
  return Math.max(H.thermostat[1] - 6, ambient + q / (radiatorKw(spec, airflow(speed, spec.fan ?? H.fanAirflow)) + H.blockKw));
}
