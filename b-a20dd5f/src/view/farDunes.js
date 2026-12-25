// Dunes from the map's edge to the horizon. Look only: nobody can drive there. Rings of points grow
// outwards from the edge of the driven grid, so the join is hidden and near rings stay detailed.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { noise2, sampleGrid } from '../world/dunes.js';
import { MAP } from '../data/map.js';
import { sandTint } from './sandSurface.js';

const { smoothstep } = THREE.MathUtils;
const AROUND = 384, RINGS = 34, REACH = 4.4; // points around, rings, last ring as a multiple of the map

// Long ridges across the wind with sharp crests, like the big Sharqiya dune lines.
function ridge(wx, wz) {
  const down = wx * MAP.wind.x + wz * MAP.wind.z, side = wx * MAP.wind.z - wz * MAP.wind.x; // down the wind, across it
  const sway = 90 * noise2(side / 420, 3.1) + 26 * noise2(side / 130, down / 600);
  const u = (down + sway) / 270, k = Math.floor(u), t = u - k;
  const height = 24 + 46 * noise2(side / 330 + k * 5.7, k * 2.3);
  const profile = t < 0.72 ? Math.pow(t / 0.72, 1.35) : 1 - (t - 0.72) / 0.28;
  return height * profile + 5 * noise2(side / 60, down / 60);
}

export function farDunes(grid, material) {
  const { half, heights } = grid;
  const pos = [], uv = [], color = [], exposure = [], index = [];
  for (let r = 0; r <= RINGS; r++) {
    const grow = r === 0 ? 0.985 : Math.pow(REACH, (r - 1) / (RINGS - 1));
    for (let a = 0; a <= AROUND; a++) {
      // Walk around the square edge of the map; further out the square rounds off into a circle.
      const s = (a / AROUND) * 8, side = Math.floor(s / 2) % 4, along = (s % 2) - 1;
      let x = [along, 1, -along, -1][side], z = [-1, along, 1, -along][side];
      const round = smoothstep(grow, 1.2, 3), len = Math.hypot(x, z);
      x *= (1 - round) + (round * 1.15) / len; z *= (1 - round) + (round * 1.15) / len;
      const wx = x * half * grow, wz = z * half * grow;
      const edge = sampleGrid(grid, heights, Math.max(-half, Math.min(half, wx)), Math.max(-half, Math.min(half, wz)));
      const y = r === 0 ? edge - 1.5 : THREE.MathUtils.lerp(edge, 8 + ridge(wx, wz), smoothstep(grow, 1, 1.5));
      pos.push(wx, y, wz);
      uv.push((0.8 * wx - 0.6 * wz) / 3.1, (0.6 * wx + 0.8 * wz) / 3.1);
      exposure.push(0.75, 1);
      sandTint(color, r * (AROUND + 1) + a, 0.35 + 0.35 * noise2(wx / 90, wz / 90) + 0.2 * smoothstep(y, 10, 60), 1);
    }
  }
  const row = AROUND + 1;
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < AROUND; a++) {
    const i = r * row + a;
    index.push(i, i + 1, i + row, i + 1, i + row + 1, i + row);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', pos, 3], ['uv', uv, 2], ['color', color, 3], ['exposure', exposure, 2]]) {
    geo.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  }
  geo.setIndex(index);
  geo.computeVertexNormals();
  if (geo.attributes.normal.getY(row * 3) < 0) { geo.setIndex(index.reverse()); geo.computeVertexNormals(); }
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = false;
  return mesh;
}
