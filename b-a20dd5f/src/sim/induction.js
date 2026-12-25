// Turbo response and intake charge temperature. Boost is a fraction of the fitted turbo's range.
import { CHARGE as C } from '../data/tuning.js';
import { clamp, lerp } from './vec.js';

export function spool(turbo, rpm) {
  if (!turbo?.gain) return 0;
  return clamp((rpm - turbo.spoolStart) / Math.max(1, turbo.spoolFull - turbo.spoolStart), 0, 1);
}

export function updateBoost(turbo, b, throttle, rpm, dt) {
  if (!turbo?.gain) return 0;
  const target = throttle * spool(turbo, rpm);
  const tau = target < b ? C.purgeSeconds : turbo.lag;
  return lerp(b, target, 1 - Math.exp(-dt / tau));
}

// Ideal-gas compressor outlet rise, then remove a share through the cooler.
// Use the game's calibrated boost gain as a gauge pressure ratio approximation.
export function chargeTarget(turbo, boost, speed) {
  const ratio = 1 + boost * (turbo?.gain || 0);
  const rise = (C.ambientC + 273.15) * (ratio ** (2 / 7) - 1) / C.compressorEfficiency;
  const flow = clamp(Math.abs(speed) / C.fullFlowSpeed, 0, 1);
  const removal = (turbo?.cooling ?? C.cooling) * lerp(C.stillFlow, 1, flow);
  return C.ambientC + rise * (1 - removal);
}

export function chargeEfficiency(temp) {
  const density = (273.15 + C.ambientC) / (273.15 + temp);
  const retard = clamp((temp - C.retardStart) / (C.retardEnd - C.retardStart), 0, 1);
  return density * (1 - C.maxRetardLoss * retard);
}

export function stepInduction(spec, state, low, dt) {
  const target = state.throttle * (low ? C.lowMap : 1) * (state.shiftTimer > 0 ? C.shiftFlow : 1);
  state.boost = updateBoost(spec.turbo, state.boost, target, state.rpm, dt);
  const temp = chargeTarget(spec.turbo, state.boost, state.speed);
  const tau = temp > state.intakeTemp ? C.heatSeconds : C.coolSeconds;
  state.intakeTemp = lerp(state.intakeTemp, temp, 1 - Math.exp(-dt / tau));
}
