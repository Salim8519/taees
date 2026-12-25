// Loads for the delivery jobs: water drums, sacks of dates, cut stone, wooden crates. The same pile waits on
// the ground at the loading place and then rides on the roof, tied down. Look only: the weight is in the physics.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';

const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
const LOOK = { drum: mat('#2f6f9a', 0.5), lid: mat('#1d4560', 0.6), sack: mat('#a9834f'), tie: mat('#4b3a26'), stone: mat('#a8906f', 0.95), wood: mat('#8a6238'), slat: mat('#6d4b29'), strap: mat('#c7a13a', 0.7) };
export const PILE = { w: 1.12, l: 1.5 };

export function cargoPile(kind, strapped = false) {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, yaw = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = yaw; g.add(o); return o; };
  let top = 0.4;
  if (kind === 'water') {
    for (const x of [-0.29, 0.29]) for (const z of [-0.46, 0, 0.46]) {
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 18), LOOK.drum, x, 0.23, z);
      for (const y of [0.02, 0.23, 0.45]) add(new THREE.TorusGeometry(0.202, 0.012, 6, 20).rotateX(Math.PI / 2), LOOK.lid, x, y, z);
    }
    top = 0.47;
  } else if (kind === 'dates') {
    let i = 0;
    for (const y of [0.13, 0.35]) for (const x of [-0.28, 0.28]) for (const z of y < 0.2 ? [-0.45, 0, 0.45] : [-0.22, 0.24]) {
      add(new THREE.SphereGeometry(1, 14, 10).scale(0.29, 0.14, 0.24), LOOK.sack, x, y, z, 0.25 * Math.sin(i++ * 2.3));
      add(new THREE.TorusGeometry(0.05, 0.02, 6, 10).rotateY(Math.PI / 2), LOOK.tie, x + Math.sign(x) * 0.27, y, z);
    }
    top = 0.47;
  } else if (kind === 'stone') {
    let i = 0;
    for (const y of [0.1, 0.31]) for (const x of [-0.27, 0.27]) for (const z of y < 0.2 ? [-0.45, 0, 0.45] : [-0.2, 0.26]) add(new THREE.BoxGeometry(0.48, 0.19, 0.38), LOOK.stone, x, y, z, 0.07 * Math.sin(i++ * 3.1));
    top = 0.41;
  } else {
    for (const z of [-0.37, 0.37]) {
      add(new THREE.BoxGeometry(0.94, 0.4, 0.62), LOOK.wood, 0, 0.2, z);
      for (const y of [0.06, 0.2, 0.34]) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.97, 0.07, 0.02), LOOK.slat, 0, y, z + s * 0.315);
      for (const s of [-1, 1]) for (const k of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.02, 0.4, 0.07), LOOK.slat, s * 0.475, 0.2, z + k);
    }
  }
  if (strapped) for (const z of [-0.34, 0.34]) {
    add(new THREE.BoxGeometry(PILE.w, 0.012, 0.045), LOOK.strap, 0, top + 0.02, z);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.012, top + 0.02, 0.045), LOOK.strap, s * PILE.w / 2, top / 2, z);
  }
  return mergeByMaterial(g);
}

// The load on a car: on the roof, or at `at` (body space: a pickup's bed). set(kind) ties it on, set(null) takes it off;
// making room: hides what covers the bed.
export function carryLoad(car, body, at = null, makeRoom = () => {}) {
  const box = new THREE.Box3().setFromObject(body), place = new THREE.Group();
  if (at) place.position.set(0, body.position.y + at.y, body.position.z + at.z);
  else place.position.set(0, box.max.y + 0.03, (box.min.z + box.max.z) / 2 + 0.55);
  car.root.add(place);
  return (kind) => {
    makeRoom(!!kind);
    for (const c of [...place.children]) { place.remove(c); c.geometry?.dispose(); }
    if (kind) for (const m of [...cargoPile(kind, true).children]) place.add(m);
  };
}
