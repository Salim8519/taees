// Loose stones lying around the car: the same ones every time the car comes back, thick under the cliffs and on
// the banks, thin on the tracks. Only a circle around the car is drawn; stones grow in at its edge. Look only.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { noise2, sampleGrid } from '../world/dunes.js';
import { PEBBLES as P } from '../config/constants.js';

const hash = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

export function createPebbles(grid, shapes, material) {
  const meshes = shapes.map((g) => { const m = new THREE.InstancedMesh(g, material, P.max); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; return m; });
  const place = new THREE.Object3D(), tint = new THREE.Color(), at = (a, x, z) => sampleGrid(grid, a, x, z);
  let px = 1e9, pz = 1e9;
  return { meshes,
    follow(x, z) {
      if (Math.hypot(x - px, z - pz) < P.step) return;
      px = x; pz = z;
      const count = [0, 0, 0], reach = P.radius, i0 = Math.floor((x - reach) / P.cell), i1 = Math.ceil((x + reach) / P.cell), j0 = Math.floor((z - reach) / P.cell), j1 = Math.ceil((z + reach) / P.cell);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const sx = (i + hash(i, j, 1)) * P.cell, sz = (j + hash(i, j, 2)) * P.cell, d = Math.hypot(sx - x, sz - z);
        if (d > reach || Math.max(Math.abs(sx), Math.abs(sz)) > grid.half - 4) continue;
        const y = at(grid.heights, sx, sz), slope = Math.hypot(at(grid.heights, sx + 1.5, sz) - y, at(grid.heights, sx, sz + 1.5) - y) / 1.5;
        const patch = noise2(sx / 9, sz / 9), many = (0.16 + 0.75 * Math.max(0, patch - 0.35) + 0.6 * Math.min(1, slope * 1.6)) * (1 - 0.85 * at(grid.track, sx, sz)) * (1 - 0.95 * at(grid.mud, sx, sz)) * (1 - 0.6 * at(grid.bed, sx, sz));
        if (hash(i, j, 3) > many || slope > 0.95) continue;
        const k = Math.floor(hash(i, j, 4) * 3), size = (0.07 + 0.27 * hash(i, j, 5) ** 2.6) * Math.min(1, (reach - d) / 6);
        if (count[k] >= P.max) continue;
        place.position.set(sx, y + size * 0.18, sz); place.rotation.set(hash(i, j, 6) - 0.5, hash(i, j, 7) * 6.28, hash(i, j, 8) - 0.5); place.scale.setScalar(size); place.updateMatrix();
        meshes[k].setMatrixAt(count[k], place.matrix);
        meshes[k].setColorAt(count[k]++, tint.setRGB(0.66, 0.37, 0.20).multiplyScalar(0.65 + 0.7 * hash(i, j, 9)));
      }
      meshes.forEach((m, k) => { m.count = count[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    } };
}
