// The body on the ground, without Rapier: the hull is a set of points, each one pushed out of the land no harder than that
// ground can push (sand gives, tarmac does not), and never faster than a slow lift. So a nose digs in and stops, a car
// wedged between two dunes lies still, and nothing is thrown into the air (D018). Rocks, trunks and walls stay with Rapier.
import { HULL as H } from '../data/hull.js';
import { rotate, v3, cross, dot, add } from '../sim/vec.js';
import { landAt } from './footprint.js';

export function hullPoints(spec) {
  const b = spec.body, bz = b.offsetZ || 0, low = b.offsetY - b.halfY, top = b.offsetY + b.halfY;
  const out = H.points.map(([x, y, z]) => ({ x: x * b.halfX, y: y < 0 ? top + y : low + y, z: bz + z * b.halfZ, end: Math.abs(z) > 0.9 ? Math.sign(z) : 0, under: y === 0 }));
  for (const s of spec.boxes || []) for (const x of [-1, 1]) for (const y of [-1, 1]) out.push({ x: s.at[0] + x * s.half[0], y: s.at[1] + y * s.half[1], z: s.at[2] + (s.at[2] < bz ? -1 : 1) * s.half[2], end: s.at[2] < bz - b.halfZ * 0.8 ? -1 : 0, under: false });
  return out;
}

export function createHull(spec, grid, surface) {
  const points = hullPoints(spec), G = H.ground[surface || 'sand'], land = { y: 0, gx: 0, gz: 0 }, skid = 0.6 + 0.4 * (spec.skid ?? 1);
  const M = spec.mass, I = spec.inertia, inv = { x: 1 / I.x, y: 1 / I.y, z: 1 / I.z };

  // p.in: how far a landing has bent that place in (crumple.js).
  // forces: everything else that acts on the body in this step. folded(end): metres the nose (-1) or tail (1) has folded.
  // Adds its own forces to the list. Returns the touching points in car space with the impulse of each (N s), or null.
  return function step(body, forces, dt, folded) {
    const t = body.translation(), q = body.rotation(), back = { x: -q.x, y: -q.y, z: -q.z, w: q.w }, hits = [];
    for (const p of points) {
      const px = p.x + (p.in?.x || 0), py = p.y + (p.in?.y || 0), z = p.z - p.end * folded(p.end) + (p.in?.z || 0), arm = rotate(q, v3(px, py, z)), x = t.x + arm.x, y = t.y + arm.y, wz = t.z + arm.z;
      landAt(grid, x, wz, land);
      if (y >= land.y) continue;
      const l = Math.hypot(land.gx, 1, land.gz), n = v3(-land.gx / l, 1 / l, -land.gz / l);
      hits.push({ p, x: px, y: py, z, at: v3(x, y, wz), arm, n, deep: (land.y - y) / l, j: 0, side: v3(), slide: G.slide * (p.under ? skid : 1) });
    }
    if (!hits.length) return null;
    // Where the body would be heading without the ground, then rounds of impulses that share the load.
    const lv = body.linvel(), av = body.angvel(), v = v3(lv.x, lv.y - 9.81 * dt, lv.z), turn = v3();
    for (const f of forces) {
      v.x += f.force.x * dt / M; v.y += f.force.y * dt / M; v.z += f.force.z * dt / M;
      if (f.point) { const m = cross(v3(f.point.x - t.x, f.point.y - t.y, f.point.z - t.z), f.force); turn.x += m.x * dt; turn.y += m.y * dt; turn.z += m.z * dt; }
    }
    const spin = (k) => { const b = rotate(back, k); return rotate(q, v3(b.x * inv.x, b.y * inv.y, b.z * inv.z)); };
    const w = add(av, spin(turn));
    const push = (h, j) => {
      v.x += j.x / M; v.y += j.y / M; v.z += j.z / M;
      const s = spin(cross(h.arm, j)); w.x += s.x; w.y += s.y; w.z += s.z;
    };
    const speedAt = (h) => add(v, cross(w, h.arm)), light = (h, d) => 1 / M + dot(cross(spin(cross(h.arm, d)), h.arm), d);
    for (const h of hits) {
      h.mass = 1 / light(h, h.n);
      h.lift = Math.min(H.liftMost, Math.max(0, h.deep - H.slop) * H.lift);
      h.most = (G.hold * h.deep + G.drag * Math.max(0, -dot(speedAt(h), h.n))) * dt;
    }
    for (let k = 0; k < H.passes; k++) for (const h of hits) {
      const s = speedAt(h), vn = dot(s, h.n), j = Math.min(h.most, Math.max(0, h.j + (h.lift - vn) * h.mass)), dj = j - h.j;
      h.j = j;
      push(h, v3(h.n.x * dj, h.n.y * dj, h.n.z * dj));
      const u = speedAt(h), un = dot(u, h.n), side = v3(h.side.x - (u.x - h.n.x * un) * h.mass, h.side.y - (u.y - h.n.y * un) * h.mass, h.side.z - (u.z - h.n.z * un) * h.mass);
      const l = Math.hypot(side.x, side.y, side.z), c = l > h.slide * j ? (h.slide * j) / l : 1;
      push(h, v3(side.x * c - h.side.x, side.y * c - h.side.y, side.z * c - h.side.z));
      h.side = v3(side.x * c, side.y * c, side.z * c);
    }
    for (const h of hits) {
      h.push = v3(h.n.x * h.j + h.side.x, h.n.y * h.j + h.side.y, h.n.z * h.j + h.side.z);
      if (h.j > 0) forces.push({ force: v3(h.push.x / dt, h.push.y / dt, h.push.z / dt), point: h.at });
    }
    return hits.filter((h) => h.j > 0);
  };
}
