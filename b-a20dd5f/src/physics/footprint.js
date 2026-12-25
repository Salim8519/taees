// The ground under a tyre: the same triangles the land is drawn and collided with, felt over the length of the tyre's
// footprint instead of at one point, so the straight edges between triangles do not kick the wheel.
import { FOOTPRINT as F } from '../config/constants.js';

// Height and slope of the land at a point. out: { y, gx, gz }.
export function landAt(grid, x, z, out) {
  const { n, cell, half, heights: h } = grid, top = n - 1.0001;
  const gx = Math.min(top, Math.max(0, (x + half) / cell)), gz = Math.min(top, Math.max(0, (z + half) / cell));
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, a = iz * n + ix;
  const hb = h[a + 1], hc = h[a + n];
  if (fx + fz <= 1) {
    const ha = h[a];
    out.y = ha + (hb - ha) * fx + (hc - ha) * fz; out.gx = (hb - ha) / cell; out.gz = (hc - ha) / cell;
  } else {
    const hd = h[a + n + 1];
    out.y = hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz); out.gx = (hd - hc) / cell; out.gz = (hd - hb) / cell;
  }
  return out;
}

const g = { y: 0, gx: 0, gz: 0 };
// Distance from a point along `down` to the land. Along a wall as steep as the strut itself there is no such distance.
function reach(grid, x, y, z, down) {
  let d = 0;
  for (let i = 0; i < 3; i++) {
    landAt(grid, x + down.x * d, z + down.z * d, g);
    const close = g.gx * down.x + g.gz * down.z - down.y; // height over the land lost per metre
    if (close < F.leastClose) return Infinity;
    d = Math.max(0, d + (y + down.y * d - g.y) / close);
  }
  return d;
}

// origin: top of the strut. down, along: the car's down and forward axes. Returns null or { dist, normal, point }.
export function footprint(grid, origin, down, along, most) {
  if (down.y > -F.leastDown) return null;
  let dist = 0, sx = 0, sz = 0, mid = 0;
  for (let i = 0; i < F.at.length; i++) {
    const s = F.at[i], share = F.share[i], d = reach(grid, origin.x + along.x * s, origin.y + along.y * s, origin.z + along.z * s, down);
    if (!i) { mid = d; if (mid > most) return null; }
    dist += share * Math.min(mid + F.edge, Math.max(mid - F.edge, d)); // the edge of a cliff is not a slope
    sx += share * g.gx; sz += share * g.gz;
  }
  if (dist > most) return null;
  const l = Math.hypot(sx, 1, sz);
  return { dist, normal: { x: -sx / l, y: 1 / l, z: -sz / l }, point: { x: origin.x + down.x * dist, y: origin.y + down.y * dist, z: origin.z + down.z * dist } };
}
