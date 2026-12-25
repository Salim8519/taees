// The solid body as blocks around a stiff cabin, so every side can give way: nose, tail, both flanks and the roof (D019).
// Each block belongs to one or more faces and loses thickness from there. Until the first hard hit it is one plain box.
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs';
import { CRASH } from '../data/crash.js';
import { v3 } from '../sim/vec.js';

const F = CRASH.fold;
// axis and direction of the skin of each face, the axis its blocks stand side by side along, and how deep it may fold.
export const FACES = {
  front: { axis: 'z', dir: -1, along: 'x', most: F.most }, rear: { axis: 'z', dir: 1, along: 'x', most: F.most },
  left: { axis: 'x', dir: -1, along: 'z', most: F.side }, right: { axis: 'x', dir: 1, along: 'z', most: F.side },
  roof: { axis: 'y', dir: 1, along: 'z', most: F.roof },
};
// The face a push in this direction (car space) lands on, or null for the belly and for glancing hits.
export function faceOf(n) {
  for (const [name, f] of Object.entries(FACES)) if (-n[f.axis] * f.dir > F.square) return name;
  return null;
}

export function createBlocks(world, body, spec) {
  const b = spec.body, bz = b.offsetZ || 0, friction = 0.14 + 0.21 * (spec.skid ?? 1); // skid plates slide over rock
  const X = b.halfX, lo = b.offsetY - b.halfY, hi = b.offsetY + b.halfY, front = bz - b.halfZ, rear = bz + b.halfZ, solid = [], blocks = [];
  function set(s, from, to) {
    s.half = from.map((v, i) => Math.max(0.01, (to[i] - v) / 2)); s.at = from.map((v, i) => (v + to[i]) / 2);
    s.c.setHalfExtents(v3(...s.half)); s.c.setTranslationWrtParent(v3(...s.at));
  }
  function make(from, to, tune) {
    const s = { half: from.map((v, i) => (to[i] - v) / 2), at: from.map((v, i) => (v + to[i]) / 2), from, to };
    s.c = world.createCollider(tune(RAPIER.ColliderDesc.cuboid(...s.half).setTranslation(...s.at)).setRestitution(0), body);
    solid.push(s);
    return s;
  }
  const core = make([-X, lo, front], [X, hi, rear], (d) => d.setFriction(friction)
    .setMassProperties(spec.mass, { x: 0, y: -b.offsetY, z: -bz }, spec.inertia, { x: 0, y: 0, z: 0, w: 1 }));
  // Solid garage parts (steel bumper, roof basket): their mass is already above. A front bumper goes back with the nose.
  for (const x of spec.boxes || []) {
    const s = make(x.at.map((v, i) => v - x.half[i]), x.at.map((v, i) => v + x.half[i]), (d) => d.setDensity(0).setFriction(0.4));
    s.steel = x.at[2] < bz - b.halfZ * 0.8;
  }

  // First hard hit: nose and tail become three blocks each. Flanks and roof are cut out of the middle only when they are
  // hit themselves, and a little above the belly: a belly made of many blocks catches its seams on every rock (L045).
  const L = F.length, T = F.thick, top = hi - F.thickRoof, a = front + L, z = rear - L, len = (z - a) / 3, w = (2 * X) / 3, cut = new Set();
  const add = (from, to, faces) => { const s = make(from, to, (d) => d.setDensity(0).setFriction(friction)); s.faces = faces; s.back = {}; for (const f of faces) s.back[f] = 0; blocks.push(s); };
  function split(face) {
    if (cut.has('ends') && (cut.has(face) || FACES[face].axis === 'z')) return;
    if (!cut.has('ends')) {
      cut.add('ends');
      for (const k of [0, 1, 2]) for (const end of ['front', 'rear']) add([-X + k * w, lo, end === 'front' ? front : z], [-X + (k + 1) * w, hi, end === 'front' ? a : rear], [end, ...(k === 0 ? ['left'] : k === 2 ? ['right'] : [])]);
    }
    if (!cut.has(face) && FACES[face].axis !== 'z') {
      cut.add(face);
      for (const k of [0, 1, 2]) {
        const from = a + k * len, to = from + len;
        if (face === 'left') add([-X, lo + F.above, from], [-X + T, top, to], ['left']);
        else if (face === 'right') add([X - T, lo + F.above, from], [X, top, to], ['right']);
        else add([-X + F.slant, top, from], [X - F.slant, hi, to], ['roof']);
      }
    }
    // What is left in the middle keeps the whole mass, at the place it always was.
    set(core, [-X + (cut.has('left') ? T : 0), lo, a], [X - (cut.has('right') ? T : 0), cut.has('roof') ? top : hi, z]);
    core.c.setMassProperties(spec.mass, v3(-core.at[0], -core.at[1], -core.at[2]), spec.inertia, { x: 0, y: 0, z: 0, w: 1 });
  }
  function shape(s) {
    const from = [...s.from], to = [...s.to], K = s.back;
    if (K.front) from[2] += K.front;
    if (K.rear) to[2] -= K.rear;
    if (K.left) from[0] += K.left;
    if (K.right) to[0] -= K.right;
    if (K.roof) to[1] -= K.roof;
    set(s, from, to);
  }
  const backOf = (face) => blocks.reduce((m, s) => Math.max(m, s.back[face] || 0), 0);
  function followSteel() {
    const d = backOf('front');
    for (const s of solid) if (s.steel) set(s, [s.from[0], s.from[1], s.from[2] + d], [s.to[0], s.to[1], s.to[2] + d]);
  }
  return {
    solid, blocks, backOf,
    // Where the untouched skin of a face lies on its axis.
    skin: (face) => ({ front, rear, left: -X, right: X, roof: hi })[face],
    of(face) { split(face); return blocks.filter((s) => s.faces.includes(face)); },
    range(s, face) { const i = 'xyz'.indexOf(FACES[face].along); return [s.from[i], s.to[i]]; },
    give(s, face, back) { if (back > s.back[face] + 1e-5) { s.back[face] = back; shape(s); if (face === 'front') followSteel(); } },
    straighten() { for (const s of blocks) { for (const f of s.faces) s.back[f] = 0; shape(s); } followSteel(); },
  };
}
