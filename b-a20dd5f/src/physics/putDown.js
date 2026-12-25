// Where and how a car is put back on the ground: flat on the slope it stands on, and not on a slope it would roll off.
import { landAt } from './footprint.js';
import { SPOT as S } from '../config/constants.js';

const g = { y: 0, gx: 0, gz: 0 };
// The plane under the four wheels at a place. Returns { y, n }.
export function planeAt(grid, x, z, heading, spec) {
  const s = Math.sin(heading), c = Math.cos(heading), h = [];
  for (const along of [-1, 1]) for (const side of [-1, 1]) { // along: 1 is the nose (heading 0 faces -z)
    const a = (along * spec.wheelbase) / 2, b = (side * spec.track) / 2;
    h.push(landAt(grid, x - s * a + c * b, z - c * a - s * b, g).y);
  }
  const rise = (h[2] + h[3] - h[0] - h[1]) / (2 * spec.wheelbase), lean = (h[1] + h[3] - h[0] - h[2]) / (2 * spec.track);
  const gx = -s * rise + c * lean, gz = -c * rise - s * lean, l = Math.hypot(gx, 1, gz);
  return { y: (h[0] + h[1] + h[2] + h[3]) / 4, n: { x: -gx / l, y: 1 / l, z: -gz / l } };
}

const free = (grid, x, z) => ![...(grid.rocks || []), ...(grid.ledges || [])].some((r) => Math.hypot(r.x - x, r.z - z) < S.room + Math.max(r.s[0], r.s[2]))
  && !grid.obstacles.some((o) => Math.abs(o.x - x) < o.w / 2 + S.room && Math.abs(o.z - z) < o.d / 2 + S.room);

// The place asked for, or the nearest gentle one when that is a wall. Returns { x, z, y, n }.
export function spotNear(grid, x, z, heading, spec) {
  const here = planeAt(grid, x, z, heading, spec), limit = grid.half - 16;
  if (here.n.y >= S.leastUp) return { x, z, ...here };
  let best = null;
  for (let r = S.step; r <= S.reach && !best; r += S.step) for (let a = 0; a < 6.28; a += 0.5) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (Math.abs(px) > limit || Math.abs(pz) > limit) continue;
    const p = planeAt(grid, px, pz, heading, spec);
    if (p.n.y >= S.goodUp && p.n.y > (best?.n.y ?? 0) && free(grid, px, pz)) best = { x: px, z: pz, ...p };
  }
  return best || { x, z, ...here };
}

// Turn of a car with this heading that stands flat on a plane with normal n.
export function standOn(n, heading) {
  const l = Math.hypot(n.z, -n.x, 1 + n.y), t = { x: n.z / l, z: -n.x / l, w: (1 + n.y) / l }, s = Math.sin(heading / 2), c = Math.cos(heading / 2);
  return { x: t.x * c - t.z * s, y: t.w * s, z: t.z * c + t.x * s, w: t.w * c };
}
