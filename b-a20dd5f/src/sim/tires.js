// Each tyre on its own: temperature, hot pressure, tread wear, carcass damage, grip and the blowout.
// Heat comes from real sliding power (longitudinal and side slip x force) and from flexing (load x
// speed, much more when soft); it leaves to the air and the ground (sand is hot, water cools).
// A tyre bursts only when its carcass damage reaches 1: from running over its heat limit, from
// tread worn to the cords, from a hard hit on a soft tyre, from sharp gravel, or from overpressure.
// No timers and no dice (L020).
import { TIRE_HEAT as H, COMPOUNDS } from '../data/wear.js';
import { clamp, lerp } from './vec.js';

export const compoundOf = (spec) => COMPOUNDS[spec.tire.compound] || COMPOUNDS.at;
const surfaceOf = (sand) => sand.surface || 'sand';

export function freshTire(spec, ambient) {
  return { temp: ambient + 4, psiNow: spec.tire.maxPsi, wear: 0, damage: 0, burst: false, flat: 0, rim: false,
    flatDist: 0, radius: spec.wheel.radius, grip: 1, rollMul: 1, alpha: 0 };
}

// Grip from rubber temperature: cold and greasy-hot both lose grip.
export function tempGrip(c, T) {
  const [lo, hi] = c.window;
  if (T < lo) return lerp(c.cold, 1, clamp((T - (lo - 40)) / 40, 0, 1));
  if (T > hi) return lerp(1, c.over, clamp((T - hi) / 50, 0, 1));
  return 1;
}

// Pressure of a tyre set cold (at the air temperature) once it is at temperature T (gas law).
export const hotPsi = (coldPsi, T, ambient) => (coldPsi + 14.7) * (T + 273.15) / (ambient + 273.15) - 14.7;

// Load over which a hit pinches the carcass (lower at low pressure).
export const pinchLoad = (spec, psi) => H.pinch * (spec.mass * 9.81 / 4) * Math.pow(Math.max(psi, 4) / 20, 0.6);

// One tyre, one step. Mutates w (the wheel state). Pushes 'burst:i' when it blows. ctx = { coldPsi,
// ambient, dt, index, events }.
export function stepTire(spec, sand, w, ctx) {
  const { dt } = ctx, c = compoundOf(spec), surf = surfaceOf(sand), r = spec.wheel.radius;
  const rolling = Math.abs(w.omega * (w.radius || r));
  const slide = w.grounded ? Math.abs(w.fx * w.slipSpeed) + Math.abs(w.fy * w.lateralSpeed) : 0; // W
  const psi = Math.max(w.psiNow, 2);
  const flex = w.grounded ? H.flex * w.load * rolling * Math.pow(H.refPsi / psi, 1.3) * (1 + 2 * w.flat) : 0;
  const share = H.slideShare[surf] ?? H.slideShare.sand;
  const heatIn = (slide * share + flex) / 1000;
  const groundT = ctx.ambient + (w.grounded ? H.ground[surf] ?? H.ground.sand : 0);
  let heatOut = (H.coolKw + H.coolAir * rolling) * (w.temp - groundT);
  if (w.water > 0) heatOut += H.water.kw * clamp(w.water / 0.2, 0, 1) * (w.temp - H.water.temp);
  w.temp += ((heatIn - heatOut) / H.capacityKj) * dt;

  // Pressure follows temperature until the tyre bursts, then it empties in a fraction of a second.
  if (w.burst) w.flat = Math.min(1, w.flat + dt / H.deflateSeconds);
  w.psiNow = w.burst ? hotPsi(ctx.coldPsi, w.temp, ctx.ambient) * (1 - w.flat) : hotPsi(ctx.coldPsi, w.temp, ctx.ambient);

  // Tread wear from sliding work; hot rubber wears faster.
  const hot = 1 + Math.max(0, w.temp - c.window[1]) / 30;
  w.wear = Math.min(1, w.wear + (H.wear * (slide * dt / 1000) * (H.abrasion[surf] ?? 1) * hot) / c.life);

  if (!w.burst) {
    let rate = 0;
    if (w.temp > c.max) rate += H.overheat * (w.temp - c.max) / 25;
    if (w.wear > H.cordsAt) rate += H.cords * (w.wear - H.cordsAt) / (1 - H.cordsAt) * (1 + rolling / 10);
    const pinch = pinchLoad(spec, w.psiNow);
    if (w.load > pinch) rate += H.pinchRate * (w.load / pinch - 1);
    if (surf === 'gravel') rate += H.gravelCut * (slide / 1000) * (20 / psi);
    if (w.psiNow > H.overPsi) rate += H.overPsiRate;
    w.damage = Math.min(1, w.damage + (rate / c.toughness) * dt);
    if (w.damage >= 1) { w.burst = true; ctx.events.push(`burst:${ctx.index}`); }
  } else if (!w.rim) {
    w.flatDist += rolling * dt;
    if (w.flatDist > H.shredMetres) { w.rim = true; ctx.events.push(`rim:${ctx.index}`); }
  }

  // What the rest of the sim reads: rolling radius, grip and rolling-resistance multipliers.
  w.radius = w.rim ? H.rimRadius : r - H.flatDrop * (r / 0.4) * w.flat;
  const flatGrip = w.rim ? H.rimGrip : lerp(1, H.flatGrip, w.flat);
  w.grip = tempGrip(c, w.temp) * (1 - 0.18 * w.wear * w.wear) * (1 - 0.15 * w.damage) * flatGrip;
  w.rollMul = w.rim ? H.rimRoll : lerp(1, H.flatRoll, w.flat);
}
