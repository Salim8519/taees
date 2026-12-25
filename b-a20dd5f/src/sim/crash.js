// The car's list of dents: each knock is one entry in car space (centre of mass, forward -z), so a reset, a flip, a save
// or another player's screen can carry it. Knocks close together in time and place grow one dent. Look only (D017).
import { CRASH as C } from '../data/crash.js';
import { clamp } from './vec.js';

// Two directions across the push n: first level, then up. Sizes w and h of a dent are measured along them.
export function acrossOf(n) {
  const flat = Math.abs(n.y) > 0.8 ? { x: 1, y: 0, z: 0 } : norm({ x: n.z, y: 0, z: -n.x });
  return [flat, { x: n.y * flat.z - n.z * flat.y, y: n.z * flat.x - n.x * flat.z, z: n.x * flat.y - n.y * flat.x }];
}
const norm = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

// Centre and half sizes of the touched points, seen along the push.
export function spread(points, n) {
  const [a, b] = acrossOf(n), lim = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]];
  for (const p of points) [a, b, n].forEach((d, k) => { const v = p.x * d.x + p.y * d.y + p.z * d.z; lim[k][0] = Math.min(lim[k][0], v); lim[k][1] = Math.max(lim[k][1], v); });
  const m = lim.map(([lo, hi]) => (lo + hi) / 2);
  m[2] = lim[2][0]; // the outermost skin that was touched
  const at = (k) => a[k] * m[0] + b[k] * m[1] + n[k] * m[2];
  return { at: { x: at('x'), y: at('y'), z: at('z') }, w: (lim[0][1] - lim[0][0]) / 2, h: (lim[1][1] - lim[1][0]) / 2 };
}

// How deep a knock of this many km/h bends the skin when nothing folds.
export const dentOf = (kmh, kind) => clamp((kmh - C[kind].from) * C[kind].dent + 0.006, 0, C[kind].most);

// hit: { at, n (push on the car), w, h, d (m), hurt (0..1), hard }. Returns the dent it became part of.
export function addDent(state, hit, now) {
  const list = state.dents, last = list[list.length - 1];
  if (last && now - last.t < C.again && last.n.x * hit.n.x + last.n.y * hit.n.y + last.n.z * hit.n.z > 0.6
    && Math.hypot(last.at.x - hit.at.x, last.at.y - hit.at.y, last.at.z - hit.at.z) < C.near + last.d) {
    last.d = Math.max(last.d, hit.d); last.hurt = Math.max(last.hurt, hit.hurt); last.t = now;
    if (hit.w > last.w + 0.08 || hit.h > last.h + 0.08) { last.w = Math.max(last.w, hit.w); last.h = Math.max(last.h, hit.h); last.at = { ...hit.at }; } // more of it touches now
    return last;
  }
  const dent = { id: (last?.id || 0) + 1, ...hit, t: now };
  list.push(dent);
  if (list.length > C.max) list.splice(Math.max(0, list.findIndex((x) => x.d < 0.02)), 1); // forget an old scratch first
  return dent;
}

// Worth a visit to the workshop: something is bent, not only scratched.
export const isBent = (state) => state.dents.some((d) => d.d > 0.015 || d.hurt > 0.35);
