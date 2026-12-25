// Automatic gearbox brain: picks the forward gear from rpm, throttle and what the car is doing.
// Light throttle shifts up early, full throttle holds to near the redline; a quick stab of throttle kicks
// down one or two gears; climbing hard or drifting holds the gear; off the gas nose-down it shifts down
// for engine braking. It never shifts again right after a shift, and never straight back the other way
// (hunting, L017). The converter locks up in the higher gears once things are steady.
import { CHASSIS } from '../data/tuning.js';
import { AUTO } from '../data/driveline.js';
import { clamp, lerp } from './vec.js';

export function gearRatio(gb, gear) {
  if (gear === -1) return -gb.reverse * gb.final;
  if (gear <= 0) return 0;
  return gb.ratios[gear - 1] * gb.final;
}

function shift(state, gb, to) {
  state.lastDir = Math.sign(to - state.gear);
  state.gear = to;
  state.shiftTimer = gb.shiftTime;
  state.sinceShift = 0;
  state.lockup = false;
  return state.lastDir > 0 ? 'upshift' : 'downshift';
}

// state: { gear, shiftTimer, ... }. ctx: { pitch (deg, + nose up), side (m/s), speed (m/s) }.
// Returns 'upshift', 'downshift' or null.
export function autoShift(spec, state, wheelRpmAtCrank, throttle, dt, ctx = {}) {
  const gb = spec.gearbox, r = gb.ratios, top = r.length;
  const red = spec.engine.redline;
  state.shiftTimer = Math.max(0, state.shiftTimer - dt);
  state.sinceShift = (state.sinceShift ?? 9) + dt;
  const rate = (throttle - (state.thrPrev ?? throttle)) / dt;
  state.thrPrev = throttle;
  const g = state.gear;
  state.lockup = g >= AUTO.lockupGear && state.sinceShift > AUTO.lockupDelay && throttle < 0.9;
  if (g < 1 || state.shiftTimer > 0) return null;
  const rpm = wheelRpmAtCrank;
  const limiter = rpm > red * 0.97;
  const settled = state.sinceShift > AUTO.holdAfterShift;
  const pitch = ctx.pitch ?? 0;
  const climbing = pitch > AUTO.climbDeg && throttle > 0.4;
  const drifting = Math.abs(ctx.side ?? 0) > AUTO.driftSide && Math.abs(ctx.speed ?? 0) > 5;
  const down = throttle > 0.3 ? gb.downshiftAt : gb.downshiftCoast;

  // Kickdown: the gas pushed down fast. Drop to the lowest gear that stays under 85% of the redline.
  if (throttle > AUTO.kickdown && rate > AUTO.kickRate && g > 1 && !drifting) {
    let k = g;
    while (k > 1 && (rpm * r[k - 2]) / r[g - 1] < red * 0.85) k--;
    if (k < g) return shift(state, gb, k);
  }

  let upAt = red * lerp(AUTO.lightUp, gb.upshiftAt, clamp(throttle, 0, 1) ** 0.8);
  const descending = throttle < 0.05 && pitch < -AUTO.descentDeg;
  if (climbing || drifting) upAt = red * gb.upshiftAt;
  if (descending) upAt = red * 0.8;
  if (g < top && rpm > upAt && (settled || limiter)) {
    const next = (rpm * r[g]) / r[g - 1];
    const backSoon = state.lastDir < 0 && state.sinceShift < AUTO.reverseHold;
    if (limiter || (next > red * down * 1.15 && !backSoon)) return shift(state, gb, g + 1);
  }

  if (g > 1 && (settled || rpm < red * gb.downshiftCoast * 0.8)) {
    let downAt = red * down;
    if (descending) downAt = Math.max(downAt, red * AUTO.brakeRpm * (r[g - 1] / r[g - 2]));
    if (drifting) downAt = red * gb.downshiftCoast * 0.8;
    const backSoon = state.lastDir > 0 && state.sinceShift < AUTO.reverseHold && throttle < 0.6;
    if (rpm < downAt && !backSoon) {
      const next = (rpm * r[g - 2]) / r[g - 1];
      if (next < red * (gb.upshiftAt - CHASSIS.shiftMargin) && next < upAt * 1.02 + red * 0.05) return shift(state, gb, g - 1);
    }
  }
  return null;
}
