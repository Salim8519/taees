// The wadi under one wheel: a blend of rock, gravel, track, hard clay and mud becomes grip, rolling loss and
// sinking. Mud works by pressure: a hard narrow tyre cuts deep and has to push all that mud away, an aired-down
// one stays higher. A wheel sits at least as deep as the rut it is in, but a rut is already packed.
import { clamp } from './vec.js';
import { groundPressure } from './sand.js';
import { GROUND as G } from '../data/ground.js';

// c: contact { mud, clay, track, bed (0..1), rut (m), rock }. Returns { mu, roll, z, z0, res, digRate }.
export function wheelGround(spec, c, w, psi, fz) {
  const t = G.tyres[spec.tire.compound] || G.tyres.at, r = spec.wheel.radius, width = spec.wheel.width;
  const mud = c.rock ? 0 : clamp(c.mud || 0, 0, 1), rest = 1 - mud, bed = (c.bed || 0) * rest;
  const clay = Math.min(rest - bed, c.clay || 0), track = Math.min(rest - bed - clay, c.track || 0), rock = Math.max(0, rest - bed - clay - track);
  const mix = (a, b) => rock * a.rock * (b?.rock ?? 1) + bed * a.gravel * (b?.gravel ?? 1) + track * a.track * (b?.track ?? 1) + clay * a.clay * (b?.clay ?? 1) + mud * a.mud * (b?.mud ?? 1);
  const wet = 1 - (1 - G.wet) * clamp((w.water || 0) / 0.1, 0, 1) * rest;
  const wrap = 1 + G.soft.gain * clamp((G.soft.hard - psi) / (G.soft.hard - G.soft.psi), 0, 1.3) * rest;
  const out = { mu: mix(G.grip, t) * wet * wrap, roll: mix(G.roll) * (spec.tire.rollMul ?? 1), rough: mix(G.rough), z: 0, z0: 0, res: 0, digRate: 0, mud };
  if (mud > 0.02) {
    const M = G.mud, p = groundPressure(spec.tire, psi, Math.max(fz, 1)) * (M.widthRef / width) ** M.widthPower * (M.radiusRef / r);
    const fresh = (p / M.k) * mud, rut = Math.min(c.rut || 0, M.maxSink);
    const push = Math.max(fresh - M.tubby * rut, fresh * 0.3); // mud still in the way
    out.z0 = fresh;
    out.z = Math.min(M.maxSink, Math.max(fresh, rut) + w.zDig);
    out.res = width * M.k * push * push * M.push * (1 + 2.5 * w.zDig);
    out.digRate = M.digRate * mud;
  }
  return out;
}

