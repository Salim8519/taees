// Rocks for the physics: each is a convex shape the body hits and the tyres climb. The tyre is a real
// cylinder pushed down onto the rock, not a single ray, so it rolls up the face instead of jumping.
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs';

const LAND = 1, ROCK = 2, GROUND = 4;
export const GROUP = { ground: GROUND << 16, // the sand and stones underfoot: the hull and the tyres read them themselves (hull.js, footprint.js)
  land: (LAND << 16) | 0xffff, rock: (ROCK << 16) | 0xffff, findRock: (0xffff << 16) | ROCK };
// A rock or a ledge, not sand, a trunk or a wall.
export const isRock = (collider) => collider.collisionGroups() === GROUP.rock;
const LEAST_UP = 0.3; // a face steeper than this is a wall: the bumper meets it, the tyre does not climb it

export function addRocks(world, rocks, hulls) {
  for (const r of rocks) {
    const h = hulls[r.kind], c = Math.cos(r.yaw), s = Math.sin(r.yaw), pts = new Float32Array(h.length);
    for (let i = 0; i < h.length; i += 3) { // turned here, so the shape itself is never rotated
      const x = h[i] * r.s[0], z = h[i + 2] * r.s[2];
      pts[i] = c * x + s * z; pts[i + 1] = h[i + 1] * r.s[1]; pts[i + 2] = -s * x + c * z;
    }
    const d = RAPIER.ColliderDesc.convexHull(pts);
    if (d) world.createCollider(d.setTranslation(r.x, r.y, r.z).setFriction(0.45).setCollisionGroups(GROUP.rock));
  }
}

const shapes = new Map(), SIDE = Math.SQRT1_2;
// The rock under a tyre, if it is higher than the ground (reach: distance down to it), else null.
export function castRock(world, origin, q, down, radius, width, reach) {
  const key = `${radius.toFixed(2)}|${width}`;
  if (!shapes.has(key)) shapes.set(key, new RAPIER.Cylinder(width * 0.42, radius));
  // Lay the cylinder on its side: the car's turn after a quarter turn about its own z.
  const rot = { x: q.x * SIDE + q.y * SIDE, y: q.y * SIDE - q.x * SIDE, z: q.z * SIDE + q.w * SIDE, w: q.w * SIDE - q.z * SIDE };
  const hit = world.castShape(origin, rot, down, shapes.get(key), 0, Math.max(0.01, reach - radius), true, undefined, GROUP.findRock);
  if (!hit) return null;
  const toi = hit.time_of_impact, centre = { x: origin.x + down.x * toi, y: origin.y + down.y * toi, z: origin.z + down.z * toi };
  let n = hit.normal1;
  if (n.x * down.x + n.y * down.y + n.z * down.z > 0) n = { x: -n.x, y: -n.y, z: -n.z };
  if (n.y < LEAST_UP || toi + radius > reach) return null;
  const point = { x: centre.x - n.x * radius, y: centre.y - n.y * radius, z: centre.z - n.z * radius };
  return { dist: toi + radius, normal: { x: n.x, y: n.y, z: n.z }, point };
}
