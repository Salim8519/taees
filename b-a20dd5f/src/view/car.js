// The "Rimal Classic" 4x4 built from simple shapes: an invented boxy design (cream body, terracotta
// band, horizontal-bar grille, rear spare wheel, roof rack). No real brand, badge or lettering.
// Origin is the centre of mass; forward is -z; the ground is 0.75 m below at rest.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';
import { createAxles } from './axles.js';
import { createWeathering } from './weathering.js';

const M = {
  paint: new THREE.MeshLambertMaterial({ color: '#efe4cf' }),
  band: new THREE.MeshLambertMaterial({ color: '#c8553d' }),
  trim: new THREE.MeshLambertMaterial({ color: '#2b2522' }),
  glass: new THREE.MeshLambertMaterial({ color: '#2d3a44', emissive: '#0d1418' }),
  light: new THREE.MeshLambertMaterial({ color: '#fff6dc', emissive: '#6b5a3a' }),
  tail: new THREE.MeshLambertMaterial({ color: '#c0281e', emissive: '#3a0a06' }),
  tire: new THREE.MeshLambertMaterial({ color: '#25201d' }),
  rim: new THREE.MeshLambertMaterial({ color: '#d8c7a3' }),
};

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// Cabin from a side profile (z, y), extruded across the car.
function cabin(width) {
  const s = new THREE.Shape();
  s.moveTo(2.22, 0.48); s.lineTo(2.18, 1.1); s.lineTo(-0.55, 1.1); s.lineTo(-1.0, 0.48); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(-width / 2, 0, 0);
  const m = new THREE.Mesh(g, M.paint);
  m.castShadow = true;
  return m;
}

function wheelMesh(r, w) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20), M.tire);
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10), M.rim);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w + 0.05, 8), M.trim);
  hub.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire, rim, hub);
  // Five dark holes on each rim face so the spin reads.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.07, w + 0.04, 6), M.trim);
    hole.rotation.z = Math.PI / 2;
    hole.position.set(0, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
    g.add(hole);
  }
  return g;
}

// model: optional result of loadCarModel (generated body + its own wheels); else the shape-built car.
export function createCar(spec, layout, model = null) {
  const root = new THREE.Group();
  const body = model ? model.body : new THREE.Group();
  root.add(body);
  if (!model) buildBody(body, layout);

  const wheels = layout.map((L, i) => {
    const pivot = new THREE.Group();
    const w = model ? model.wheels[i].mesh : wheelMesh(spec.wheel.radius, spec.wheel.width);
    const squash = new THREE.Group(); // does not spin: a flat tyre stays squashed at the bottom
    squash.add(w);
    pivot.add(squash);
    pivot.position.set(model ? model.wheels[i].x : L.x, L.anchor.y - spec.suspension.rest, L.z);
    root.add(pivot);
    return { pivot, squash, mesh: w, L };
  });
  const axles = createAxles(layout, spec);
  root.add(axles.group);
  const weathering = model && createWeathering([model.body.material, model.wheelMaterial]);
  return carApi(root, wheels, spec, axles, weathering);
}

function buildBody(body, layout) {
  const W = 1.86;
  // Lower body, band, bumpers, flares.
  body.add(box(W, 0.6, 4.5, M.paint, 0, 0.18, 0));
  body.add(box(W + 0.02, 0.12, 4.3, M.band, 0, 0.05, 0.05));
  body.add(box(W + 0.1, 0.22, 0.3, M.trim, 0, -0.02, -2.32));
  body.add(box(W + 0.06, 0.22, 0.26, M.trim, 0, -0.02, 2.3));
  for (const L of layout) body.add(box(0.14, 0.12, 1.12, M.trim, L.x * 1.13, 0.3, L.z));
  body.add(cabin(W - 0.12));
  // Glass: windscreen on the slant, side strips, rear window.
  const ws = box(W - 0.2, 0.68, 0.04, M.glass, 0, 0.8, -0.78);
  ws.rotation.x = -0.94;
  body.add(ws);
  for (const sx of [-1, 1]) body.add(box(0.03, 0.42, 2.45, M.glass, sx * (W / 2 - 0.05), 0.86, 0.85));
  body.add(box(W - 0.5, 0.34, 0.03, M.glass, 0, 0.9, 2.21));
  // Front: horizontal-bar grille, square lamps, round fog lamps.
  body.add(box(1.0, 0.34, 0.04, M.trim, 0, 0.3, -2.26));
  for (const y of [0.2, 0.3, 0.4]) body.add(box(0.94, 0.04, 0.03, M.paint, 0, y, -2.285));
  for (const sx of [-1, 1]) {
    body.add(box(0.3, 0.2, 0.05, M.light, sx * 0.7, 0.32, -2.26));
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), M.light);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(sx * 0.62, -0.02, -2.48);
    body.add(fog);
    body.add(box(0.12, 0.3, 0.05, M.tail, sx * 0.84, 0.34, 2.26));
    body.add(box(0.06, 0.12, 0.18, M.trim, sx * (W / 2 + 0.05), 0.72, -0.62)); // mirrors
  }
  // Snorkel on the right pillar, roof rack with a light bar, spare wheel on the back door.
  body.add(box(0.1, 0.75, 0.1, M.trim, W / 2 + 0.04, 0.72, -0.9));
  for (const z of [0.1, 0.9, 1.7]) body.add(box(W - 0.24, 0.05, 0.06, M.trim, 0, 1.17, z));
  for (const sx of [-1, 1]) body.add(box(0.05, 0.1, 2.4, M.trim, sx * (W / 2 - 0.12), 1.2, 0.9));
  body.add(box(1.2, 0.1, 0.12, M.trim, 0, 1.25, -0.2));
  for (const sx of [-0.45, -0.15, 0.15, 0.45]) body.add(box(0.2, 0.08, 0.03, M.light, sx, 1.25, -0.27));
  const spare = wheelMesh(0.34, 0.22);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 0.42, 2.4);
  body.add(spare);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), M.band);
  cover.rotation.x = Math.PI / 2;
  cover.position.set(0, 0.42, 2.52);
  body.add(cover);

  mergeByMaterial(body);
}

function carApi(root, wheels, spec, axles, weathering) {
  const heights = [0, 0, 0, 0], lean = [0, 0, 0, 0];
  return {
    root, lean,
    // Dust gathers with driving and the brake lamps light; ground: the stage's surface (undefined = sand).
    weather(dt, state, ground) { weathering?.(dt, state, ground); this.tuned?.update(state); },
    // Pose: interpolated chassis pose; state: sim state (steer, wheel spin and compression).
    update(pose, state) {
      root.position.set(pose.x, pose.y, pose.z);
      root.quaternion.set(pose.qx, pose.qy, pose.qz, pose.qw);
      for (let i = 0; i < 4; i++) {
        const wv = wheels[i], ws = state.wheels[i];
        heights[i] = wv.pivot.position.y = wv.L.anchor.y - (spec.suspension.rest - ws.compression);
        wv.pivot.rotation.y = wv.L.front ? -(state.wheels[wv.L.index]?.angle ?? state.steer) : 0;
        wv.pivot.rotation.z = lean[i]; // knocked out of line by a crash (look only)
        wv.mesh.rotation.x = -ws.spin;
        // A burst tyre rolls on a smaller radius (the sim lowers the axle); squash it to meet the ground.
        wv.squash.scale.y = (ws.radius || spec.wheel.radius) / spec.wheel.radius;
      }
      axles.update(heights);
    },
  };
}
