// Batch static park furniture by material. Local seeded variation keeps the course repeatable.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function furniture(parent) {
  const batch = new THREE.Group(), materials = new Map();
  const cube = new THREE.BoxGeometry();
  const put = (shape, tint, x, y, z, w, h, d, yaw = 0) => {
    if (!materials.has(tint)) {
      const material = tint.startsWith('+')
        ? new THREE.MeshBasicMaterial({ color: tint.slice(1), toneMapped: false })
        : new THREE.MeshLambertMaterial({ color: tint });
      materials.set(tint, material);
    }
    const mesh = new THREE.Mesh(shape, materials.get(tint));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.y = yaw;
    batch.add(mesh);
    return mesh;
  };
  return { put, box: (...args) => put(cube, ...args), finish: () => parent.add(mergeByMaterial(batch)) };
}
