// Pieces a hard knock breaks off the car: side mirrors and the pickup's chrome bumper. The piece is cut out of the body,
// flies off with the car's speed, bounces and stays lying on the ground. A repair puts it back (dents.js restores the body).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { DENT as D } from '../data/crash.js';
import { dentField } from './dentField.js';
import { cutOut } from './refine.js';

const MOST = 6;

// places: C.breaks of src/data/carModel.js. bend: spec.look.bumper keeps a steel one on. body: the car body mesh.
export function createBreakOff(root, body, places, look = {}) {
  const parts = [];
  for (const s of [-1, 1]) parts.push({ on: true, in: (x, y, z) => inside(places.mirror, s * x, y, z), at: mid(places.mirror, s), gone: (k, d) => k * d.d > D.mirror || k * d.hurt * (d.hard ? 1 : 0.5) > D.mirrorHurt * 2 || (Math.abs(d.n.x) > 0.7 && Math.sign(d.at.x) === s && k * d.hurt > D.mirrorHurt), away: [s * 1.5, 1.6, 0.4] });
  if (places.bumper && !look.bumper) { const B = places.bumper; parts.push({ on: true, in: (x, y, z) => z < B.behind && y < B.under, front: true, away: [0.3, 1.2, -0.6] }); }
  const flying = [];

  function drop(part, vel) {
    const geo = cutOut(body.geometry, part.in);
    part.on = false;
    if (!geo || !root.parent) return;
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3()), size = geo.boundingBox.getSize(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    // The paint shader finds lamps and glass by place on the car: `moved` leads each point back to where it was.
    const n = geo.attributes.position.count, M = geo.attributes.moved || new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    for (let i = 0; i < n; i++) M.setXYZ(i, M.getX(i) - c.x, M.getY(i) - c.y, M.getZ(i) - c.z);
    geo.setAttribute('moved', M);
    const mesh = new THREE.Mesh(geo, body.material);
    mesh.castShadow = true;
    mesh.position.copy(c).add(body.position).applyQuaternion(root.quaternion).add(root.position);
    mesh.quaternion.copy(root.quaternion);
    root.parent.add(mesh);
    const out = new THREE.Vector3(...part.away).applyQuaternion(root.quaternion);
    flying.push({ mesh, half: Math.min(size.x, size.y, size.z) / 2, v: new THREE.Vector3(vel.x * 0.55, Math.max(0, vel.y) * 0.4, vel.z * 0.55).add(out), spin: new THREE.Vector3(3 + size.y * 4, 2, part.front ? 1 : 5) });
    if (flying.length > MOST) remove(flying.shift());
  }
  const remove = (f) => { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); };
  const q = new THREE.Quaternion(), axis = new THREE.Vector3();
  return {
    // After the shape changed: what does the newest dent break?
    check(dents, vel) {
      const d = dents[dents.length - 1];
      if (!d) { for (const p of parts) p.on = true; this.clear(); return; } // repaired
      const f = dentField(d);
      for (const p of parts) {
        if (!p.on) continue;
        const k = p.at ? f.weight(p.at[0] + body.position.x, p.at[1] + body.position.y, p.at[2] + body.position.z) : 0;
        if (p.front ? d.n.z > 0.7 && d.d > D.bumper : p.gone(k, d)) drop(p, vel);
      }
    },
    update(dt, groundAt) {
      for (const f of flying) {
        if (f.still) continue;
        f.v.y -= 9.81 * dt;
        f.mesh.position.addScaledVector(f.v, dt);
        const speed = f.spin.length();
        if (speed > 0.01) f.mesh.quaternion.premultiply(q.setFromAxisAngle(axis.copy(f.spin).divideScalar(speed), speed * dt));
        const low = groundAt(f.mesh.position.x, f.mesh.position.z) + f.half * 0.8;
        if (f.mesh.position.y < low) { f.mesh.position.y = low; f.v.set(f.v.x * 0.45, Math.abs(f.v.y) * 0.25, f.v.z * 0.45); f.spin.multiplyScalar(0.35); f.still = f.v.length() < 0.3; }
      }
    },
    clear() { flying.splice(0).forEach(remove); },
  };
}
const inside = (b, x, y, z) => x > b.x[0] && x < b.x[1] && y > b.y[0] && y < b.y[1] && z > b.z[0] && z < b.z[1];
const mid = (b, s) => [s * b.x[0], (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2];
