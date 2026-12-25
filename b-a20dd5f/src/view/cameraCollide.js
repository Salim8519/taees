// Camera collision maths (no Three.js): keeps the line from the car to the camera above the sand and
// clear of solid boxes (rocks, walls, barriers), so the camera never goes underground or through them.
import { sampleGrid } from '../world/dunes.js';

// How far (metres) the camera must rise so the car-to-camera line clears the terrain by `clear`.
// from/to: {x,y,z}. Returns 0 when the line is already clear.
export function terrainLift(grid, from, to, clear, samples) {
  let lift = 0;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t;
    const y = from.y + (to.y - from.y) * t;
    const need = sampleGrid(grid, grid.heights, x, z) + clear - y;
    // Raising the camera end by L raises this point by L * t, so it needs need / t.
    if (need > 0) lift = Math.max(lift, need / t);
  }
  return lift;
}

// First hit (0..1 along from->to) of the segment with any obstacle box grown by pad, or 1 if none.
export function obstacleHit(boxes, from, to, pad) {
  let best = 1;
  const start = from, end = to, span = Math.hypot(to.x - from.x, to.z - from.z) + pad;
  for (const o of boxes || []) {
    if (Math.hypot(o.x - start.x, o.z - start.z) > span + o.w + o.d) continue;
    // A turned box: look from its own side.
    const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0), turn = (p) => ({ x: o.x + c * (p.x - o.x) - s * (p.z - o.z), y: p.y, z: o.z + s * (p.x - o.x) + c * (p.z - o.z) });
    from = turn(start); to = turn(end);
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const lo = { x: o.x - o.w / 2 - pad, y: o.y - o.h / 2 - pad, z: o.z - o.d / 2 - pad };
    const hi = { x: o.x + o.w / 2 + pad, y: o.y + o.h / 2 + pad, z: o.z + o.d / 2 + pad };
    let t0 = 0, t1 = 1, ok = true;
    for (const k of ['x', 'y', 'z']) {
      if (Math.abs(d[k]) < 1e-9) { if (from[k] < lo[k] || from[k] > hi[k]) { ok = false; break; } continue; }
      let a = (lo[k] - from[k]) / d[k], b = (hi[k] - from[k]) / d[k];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 < best) best = t0;
  }
  return best;
}

// True if point p lies inside any obstacle box (for tests and checks).
export const insideBox = (boxes, p) => (boxes || []).some((o) => Math.abs(p.x - o.x) < o.w / 2
  && Math.abs(p.y - o.y) < o.h / 2 && Math.abs(p.z - o.z) < o.d / 2);
