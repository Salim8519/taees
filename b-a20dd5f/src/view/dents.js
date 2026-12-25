// Bends the drawn car: follows state.dents and moves the points of the body and the bolt-on parts. Costs nothing until the
// first dent, which then finds a finer copy of the body ready, so the crash itself does not stutter.
// Extra values per point for the paint shaders (hurt.js): moved = how far it was pushed, hurt = 0..1.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { DENT as D } from '../data/crash.js';
import { dentField } from './dentField.js';
import { refine } from './refine.js';

const E = 0.012; // m, step for reading how the skin turns

// meshes: car parts that only sit moved (not turned) inside root. body: the one whose panels are cut finer.
export function createDents(root, meshes, body) {
  const skins = meshes.map((mesh) => ({ mesh, main: mesh === body, off: null, clean: null }));
  // The spare body: same shape, long triangles already cut. Never sent to the graphics card unless the car is hit.
  let spare = null;
  if (body?.geometry.attributes.position) { spare = body.geometry.clone(); refine(spare, () => true, D.base, 3, D.baseExtra); }
  let list = null, last = null, added = 0;

  function open(s) { // first dent on this mesh: keep the clean shape
    const g = s.mesh.geometry;
    s.clean = { attributes: { ...g.attributes }, index: g.index };
    for (let o = s.mesh, v = s.off = new THREE.Vector3(); o && o !== root; o = o.parent) v.add(o.position);
    if (s.main) { for (const [k, a] of Object.entries(spare.attributes)) g.setAttribute(k, a.clone()); g.setIndex(spare.index); }
    else for (const k of ['position', 'normal']) g.setAttribute(k, g.attributes[k].clone());
  }
  function restore() {
    for (const s of skins) if (s.clean) {
      const g = s.mesh.geometry;
      for (const k of Object.keys(g.attributes)) if (!s.clean.attributes[k]) g.deleteAttribute(k);
      for (const [k, a] of Object.entries(s.clean.attributes)) g.setAttribute(k, a);
      g.setIndex(s.clean.index);
      s.clean = null;
    }
    last = null; added = 0;
  }

  // The solid body is a box, the drawn one leans in at the windows: where along the push does the drawn skin begin?
  function onSkin(dent) {
    const s = skins.find((x) => x.main), P = s?.mesh.geometry.attributes.position;
    if (!P) return dent.at;
    if (!s.clean) open(s);
    const { at, n } = dent, [a, b, w, h] = dentField({ ...dent, d: Math.max(dent.d, 0.05) }).side, Q = s.mesh.geometry.attributes.position;
    let first = Infinity;
    for (let i = 0; i < Q.count; i++) {
      const x = Q.getX(i) + s.off.x - at.x, y = Q.getY(i) + s.off.y - at.y, z = Q.getZ(i) + s.off.z - at.z;
      if (Math.abs(x * a.x + y * a.y + z * a.z) < w + 0.06 && Math.abs(x * b.x + y * b.y + z * b.z) < h + 0.06) first = Math.min(first, x * n.x + y * n.y + z * n.z);
    }
    const deep = Math.min(D.skin, Math.max(0, first === Infinity ? 0 : first));
    return { x: at.x + n.x * deep, y: at.y + n.y * deep, z: at.z + n.z * deep };
  }

  // Which points a new dent can reach, and where they are before it.
  function begin(dent, at = onSkin(dent)) {
    const f = dentField({ ...dent, d: Math.max(dent.d, dent.hard ? 0.3 : 0.08), at }), jobs = [];
    for (const s of skins) {
      const g = s.mesh.geometry;
      if (!g.attributes.position) continue;
      if (!s.clean) open(s);
      const { x: ox, y: oy, z: oz } = s.off;
      if (s.main && dent.d > 0.01 && added < D.extra) added += refine(g, (x, y, z) => f.weight(x + ox, y + oy, z + oz) > 0.03, D.edge, D.passes, D.extra - added);
      const P = g.attributes.position, near = [];
      for (let i = 0; i < P.count; i++) if (f.weight(P.getX(i) + ox, P.getY(i) + oy, P.getZ(i) + oz) > 0) near.push(i);
      if (!near.length) continue;
      if (!g.attributes.hurt) {
        g.setAttribute('hurt', new THREE.BufferAttribute(new Float32Array(P.count), 1));
        g.setAttribute('moved', new THREE.BufferAttribute(new Float32Array(P.count * 3), 3));
      }
      const keep = (a) => { const out = new Float32Array(near.length * a.itemSize); near.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(v, c); }); return out; };
      jobs.push({ g, s, near, p: keep(P), n: keep(g.attributes.normal), h: keep(g.attributes.hurt), m: keep(g.attributes.moved) });
    }
    return { dent, at, w: dent.w, h: dent.h, jobs, d: -1, hurt: -1, cut: dent.d > 0.01 };
  }

  const o = {}, ox = {}, oy = {}, oz = {};
  function apply(job) {
    const { dent } = job, f = dentField({ ...dent, at: job.at }), { n: way } = dent;
    job.d = dent.d; job.hurt = dent.hurt;
    for (const { g, s, near, p, n, h, m } of job.jobs) {
      const { position: P, normal: N, hurt: H, moved: M } = g.attributes, c = s.off;
      for (let i = 0; i < near.length; i++) {
        const v = near[i], j = i * 3, x = p[j] + c.x, y = p[j + 1] + c.y, z = p[j + 2] + c.z, k = f.move(x, y, z, o);
        H.setX(v, Math.max(h[i], Math.min(1, dent.hurt * Math.sqrt(k))));
        if (!dent.d) continue;
        // Metal that is already pushed in does not go in for ever.
        const go = o.x * way.x + o.y * way.y + o.z * way.z, room = f.total - (m[j] * way.x + m[j + 1] * way.y + m[j + 2] * way.z);
        if (go > room) { const c = Math.max(0, room) / go; o.x *= c; o.y *= c; o.z *= c; }
        P.setXYZ(v, p[j] + o.x, p[j + 1] + o.y, p[j + 2] + o.z);
        M.setXYZ(v, m[j] + o.x, m[j + 1] + o.y, m[j + 2] + o.z);
        // The normal turns with the skin: three nearby points show how the surface is stretched here.
        f.move(x + E, y, z, ox); f.move(x, y + E, z, oy); f.move(x, y, z + E, oz);
        const ax = 1 + (ox.x - o.x) / E, ay = (ox.y - o.y) / E, az = (ox.z - o.z) / E, bx = (oy.x - o.x) / E, by = 1 + (oy.y - o.y) / E, bz = (oy.z - o.z) / E,
          cx = (oz.x - o.x) / E, cy = (oz.y - o.y) / E, cz = 1 + (oz.z - o.z) / E, nx = n[j], ny = n[j + 1], nz = n[j + 2];
        const X = nx * (by * cz - bz * cy) + ny * (cy * az - cz * ay) + nz * (ay * bz - az * by), Y = nx * (bz * cx - bx * cz) + ny * (cz * ax - cx * az) + nz * (az * bx - ax * bz),
          Z = nx * (bx * cy - by * cx) + ny * (cx * ay - cy * ax) + nz * (ax * by - ay * bx), l = Math.hypot(X, Y, Z) || 1;
        N.setXYZ(v, X / l, Y / l, Z / l);
      }
      P.needsUpdate = N.needsUpdate = H.needsUpdate = M.needsUpdate = true;
    }
  }

  // Call each frame. Returns true when the shape changed.
  return function follow(dents) {
    if (dents !== list) { if (list?.length) restore(); list = dents; }
    let changed = false;
    for (const dent of dents) {
      if (last && dent.id < last.dent.id) continue;
      if (!last || dent.id !== last.dent.id) last = begin(dent);
      else if ((!last.cut && dent.d > 0.01) || last.w !== dent.w || last.h !== dent.h) { const same = last.w === dent.w && last.h === dent.h ? last.at : undefined; last.jobs.forEach(undo); last = begin(dent, same); }
      if (last.d === dent.d && last.hurt === dent.hurt) continue;
      apply(last); changed = true;
    }
    return changed;
  };
  function undo({ g, near, p, n, h, m }) {
    near.forEach((v, i) => { g.attributes.position.setXYZ(v, p[3 * i], p[3 * i + 1], p[3 * i + 2]); g.attributes.normal.setXYZ(v, n[3 * i], n[3 * i + 1], n[3 * i + 2]);
      g.attributes.hurt.setX(v, h[i]); g.attributes.moved.setXYZ(v, m[3 * i], m[3 * i + 1], m[3 * i + 2]); });
  }
}
