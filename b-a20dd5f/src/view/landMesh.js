// Draws a big height grid without drawing all of it: near the car every grid cell, further out every second,
// fourth and eighth point. The points stay in one buffer; only the list of triangles is rebuilt when the car
// enters another block, and block edges are stitched to the coarser neighbour so no gap ever shows.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { LAND } from '../config/constants.js';

const B = LAND.block;

// Step (1, 2, 4, 8) for a block whose nearest side is d metres from the car.
const stepAt = (d, rings) => { let s = 1; for (const r of rings) if (d > r) s *= 2; return s; };

// Writes the triangles for a car at (x, z) into out; returns how many numbers were written.
export function landIndex(grid, x, z, out) {
  const { n, cell, half } = grid, blocks = (n - 1) / B, size = B * cell, steps = new Uint8Array(blocks * blocks);
  for (let bz = 0; bz < blocks; bz++) for (let bx = 0; bx < blocks; bx++) {
    const x0 = bx * size - half, z0 = bz * size - half;
    steps[bz * blocks + bx] = stepAt(Math.max(x0 - x, x - x0 - size, z0 - z, z - z0 - size, 0), grid.rings || LAND.rings);
  }
  let k = 0;
  const near = (bx, bz, own) => (bx < 0 || bz < 0 || bx >= blocks || bz >= blocks ? own : Math.max(own, steps[bz * blocks + bx]));
  for (let bz = 0; bz < blocks; bz++) for (let bx = 0; bx < blocks; bx++) {
    const s = steps[bz * blocks + bx], west = near(bx - 1, bz, s), east = near(bx + 1, bz, s), north = near(bx, bz - 1, s), south = near(bx, bz + 1, s);
    const base = bz * B * n + bx * B;
    // A point on a side shared with a coarser block moves to that block's nearest point.
    const at = (i, j) => {
      if (i === 0) j -= j % west; else if (i === B) j -= j % east;
      if (j === 0) i -= i % north; else if (j === B) i -= i % south;
      return base + j * n + i;
    };
    for (let j = 0; j < B; j += s) for (let i = 0; i < B; i += s) {
      const a = at(i, j), b = at(i + s, j), d = at(i, j + s), e = at(i + s, j + s);
      // The far corner cell is cut the other way, or its stitched triangle would turn over.
      const turn = i + s === B && j + s === B, p = turn ? e : b, q = turn ? a : d;
      if (a !== d && d !== p && a !== p) { out[k++] = a; out[k++] = d; out[k++] = p; }
      if (b !== q && q !== e && b !== e) { out[k++] = b; out[k++] = q; out[k++] = e; }
    }
  }
  return k;
}

// Geometry of the whole grid with position and normal; follow(x, z) refreshes the triangles.
export function landGeometry(grid) {
  const { n, cell, half, heights } = grid;
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
  const h = (ix, iz) => heights[Math.min(n - 1, Math.max(0, iz)) * n + Math.min(n - 1, Math.max(0, ix))];
  const r = grid.rings ? 2 : 1; // drawn coarsely far away: slopes from a wider look, or cliff edges turn to teeth
  for (let iz = 0, i = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++, i += 3) {
    pos[i] = ix * cell - half; pos[i + 1] = h(ix, iz); pos[i + 2] = iz * cell - half;
    const nx = h(ix - r, iz) - h(ix + r, iz), nz = h(ix, iz - r) - h(ix, iz + r), ny = 2 * r * cell, l = Math.hypot(nx, ny, nz);
    nor[i] = nx / l; nor[i + 1] = ny / l; nor[i + 2] = nz / l;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const index = new THREE.BufferAttribute(new Uint32Array(LAND.maxTriangles * 3), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), half * 2);
  let bx = null, bz = null;
  return { geo,
    follow(x, z) {
      const size = B * cell, i = Math.floor(x / size), j = Math.floor(z / size);
      if (i === bx && j === bz) return;
      bx = i; bz = j;
      const count = landIndex(grid, (i + 0.5) * size, (j + 0.5) * size, index.array);
      index.clearUpdateRanges(); index.addUpdateRange(0, count);
      index.needsUpdate = true;
      geo.setDrawRange(0, count);
    },
  };
}
