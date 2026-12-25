// How car skin moves around a dent: a plain function of a point in car space, so the body, the bolt-on parts and pieces
// that broke off all bend alike. Sheet steel does not flow like rubber: it stays straight between sharp folds. So the
// thing that hit presses its own shape in, straight sheets run from there to the untouched metal, what is squeezed behind
// it folds like an accordion, a bonnet rises in a ridge, and the whole field is broken into flat facets (D019).
import { DENT as D } from '../data/crash.js';
import { acrossOf } from '../sim/crash.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tri = (x) => 2 * Math.abs(2 * (x - Math.floor(x + 0.5))) - 1; // straight up, sharp turn, straight down: -1..1
// Facets: the larger of slanting folds that cross at odd angles. Straight ridges, flat faces, no pattern the eye can find.
const facets = (x, y, z, s) => {
  const big = 0.5 + 0.5 * tri(0.9 * x - 0.7 * y + 0.8 * z + 0.4 * s); // some places are smooth, some are full of folds
  return (Math.max(tri(2.1 * x + 1.3 * y + 2.6 * z + s), tri(-2.9 * x + 1.7 * y + 1.5 * z + 1.7 * s)) - 0.35) * (0.35 + 0.75 * big) + 0.4 * (1 - big) * tri(2.4 * x - 3.7 * y - 3.1 * z + 2.3 * s);
};

// dent: an entry of state.dents. Returns { weight(x, y, z), move(x, y, z, out) }: weight 0..1, out = metres moved.
export function dentField(dent) {
  const { at, n } = dent, [a, b] = acrossOf(n), end = Math.abs(n.z) > 0.62, top = !end && n.y < -0.62;
  const d = Math.min(dent.d, end ? D.most.end : top ? D.most.roof : D.most.side), reach = D.reach + D.reachMore * d;
  const zone = Math.max(end ? D.zone.end : top ? D.zone.roof : D.zone.side, d / D.zoneMore + 0.12), last = { across: 0, depth: 0 };
  const L = D.least, w = Math.min(Math.max(dent.w, L.w + L.share * d), end ? 1.1 : 1.6), h = Math.min(Math.max(dent.h, L.h + L.share * d), 0.6), seed = (at.x * 7.3 + at.y * 3.1 + at.z * 5.7) % 1, corner = end ? Math.max(-1, Math.min(1, at.x / 0.75)) : 0;
  function weight(x, y, z) {
    const rx = x - at.x, ry = y - at.y, rz = z - at.z, deep = rx * n.x + ry * n.y + rz * n.z;
    if (deep > zone || deep < -1) return 0;
    const u = Math.max(0, Math.abs(rx * a.x + ry * a.y + rz * a.z) - w), v = Math.max(0, Math.abs(rx * b.x + ry * b.y + rz * b.z) - h);
    const far = Math.sqrt(u * u + v * v) / reach;
    if (far >= 1) return 0;
    last.depth = Math.max(0, deep) / zone;
    last.across = 0.72 * (1 - far) + 0.28 * (1 - far * far) * (1 - far * far); // a tight sheet, only a little rounded
    return last.across * (1 - last.depth);
  }
  return {
    weight, d, total: end ? D.total.end : top ? D.total.roof : D.total.side, side: [a, b, w, h],
    move(x, y, z, out) {
      const k = weight(x, y, z);
      if (!k || !d) { out.x = out.y = out.z = 0; return k; }
      const s = last.depth, squeezed = last.across * smooth(0, 0.12, s) * smooth(1, 0.55, s), size = Math.min(D.facet, d * D.facetShare);
      const facet = facets(x, y, z, seed) * size * Math.min(1, 6 * k * k * (1 - 0.4 * k) + 0.4 * k), push = k * d + facet * (end ? 0.55 : 0.8);
      out.x = n.x * push; out.y = n.y * push; out.z = n.z * push;
      if (end) {
        // Behind the hit the sheets fold outwards and inwards in turn, the bonnet rises in a ridge across the car,
        // the bumper hangs, and a hit on one corner drags the whole nose to the other side.
        const fold = squeezed * Math.min(0.055, d * D.fold) * tri(s * zone / D.foldLength + seed), side = Math.max(-1, Math.min(1, x / 0.7));
        out.x += side * fold + facet * 0.4 * side - corner * d * D.skew * k;
        out.y += (squeezed * (1 - Math.abs(2 * Math.min(1, s / 0.86) - 0.9) / 1.1) * d * D.buckle + fold * 0.6 + facet * 0.4) * smooth(0.05, 0.3, y);
        out.y -= smooth(-0.02, -0.25, y) * smooth(0.35, 0.05, s) * last.across * d * D.sag;
      } else if (top) out.x += facet * 0.3; // the roof sinks between its rails
      else out.y += squeezed * d * D.sill * Math.sign(y - at.y || 1) + facet * 0.35; // sill and window line are pulled towards the hit
      return k;
    },
  };
}

// How far a wheel at this place leans after all these dents (rad about the car's length axis).
export function wheelLean(dents, x, y, z) {
  let a = 0;
  const o = {};
  for (const d of dents) if (d.d > 0.03 && Math.abs(d.n.y) < 0.7) { dentField(d).move(x, y, z, o); a += Math.hypot(o.x, o.z); }
  return Math.sign(x) * Math.min(D.lean.most, a * D.lean.per);
}
