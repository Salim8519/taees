// The ground right around the car, drawn finely enough to show the ruts the tyres press (world/ruts.js).
// A 20 m square of 20 cm cells follows the car; it uses the same material and carries the same values as the
// land below it, which sinks out of sight under it, so nothing changes at its edge except that ruts have depth.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { RUTS } from '../config/constants.js';

const HALF = RUTS.patch / 2, SIDE = Math.round(RUTS.patch / RUTS.patchCell) + 1, SPAN = (RUTS.cell * RUTS.window).toFixed(1);
// Shader pieces for any ground material. rutHere: x, y = how the rut's sides lean, z = depth there.
const COMMON = `
  uniform sampler2D rutMap; uniform vec3 patchAt;
  float rutEdge(vec2 p) { vec2 d = abs(p - patchAt.xy); return patchAt.z - max(d.x, d.y); }`;
// Depth of the ground at a point, for things that lie on it.
export const RUT_LOW = `${COMMON}
  float rutLow(vec2 p) { return max(0.0, texture2D(rutMap, p / ${SPAN}).r) * smoothstep(0.0, 2.0, rutEdge(p)); }`;
export const RUT_VERTEX = `${COMMON}
  attribute float dig;`;
export const RUT_PLACE = `
  float rutIn = rutEdge(position.xz);
  if (dig > 0.5) transformed.y -= texture2D(rutMap, position.xz / ${SPAN}).r * smoothstep(0.0, 2.0, rutIn);
  else if (rutIn > 0.01) transformed.y -= 1.0;`;
export const RUT_GLSL = `${COMMON}
  vec3 rutHere(vec2 p) {
    float show = smoothstep(0.0, 2.0, rutEdge(p));
    if (show <= 0.0) return vec3(0.0);
    // Three points in a small triangle: enough for the lean of the sides and the depth.
    vec2 u = p / ${SPAN}; float e = 0.1 / ${SPAN};
    float a = texture2D(rutMap, u + vec2(-e, -e)).r, b = texture2D(rutMap, u + vec2(e, -e)).r, c = texture2D(rutMap, u + vec2(0.0, e)).r;
    return show * vec3((b - a) / 0.2, (c - 0.5 * (a + b)) / 0.2, (a + b + c) / 3.0);
  }`;

export function createGroundPatch(grid, land, ruts) {
  const map = new THREE.DataTexture(ruts.near, RUTS.window, RUTS.window, THREE.RedFormat, THREE.HalfFloatType);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const uniforms = { rutMap: { value: map }, patchAt: { value: new THREE.Vector3(1e6, 1e6, HALF) } };
  const geo = new THREE.BufferGeometry(), copies = [];
  for (const [name, a] of Object.entries(land.attributes)) {
    const b = new THREE.BufferAttribute(new Float32Array(SIDE * SIDE * a.itemSize), a.itemSize).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, b);
    copies.push([a.array, b, a.itemSize]);
  }
  geo.setAttribute('dig', new THREE.BufferAttribute(new Float32Array(SIDE * SIDE).fill(1), 1));
  const index = [];
  for (let j = 0; j < SIDE - 1; j++) for (let i = 0; i < SIDE - 1; i++) {
    const a = j * SIDE + i, d = a + SIDE;
    index.push(a, d, a + 1, a + 1, d, d + 1);
  }
  geo.setIndex(index);
  const { n, cell, half } = grid;
  let cx = null, cz = null, seen = -1;
  return { uniforms, geo,
    follow(x, z) {
      ruts.follow(x, z);
      if (seen !== ruts.version) { seen = ruts.version; map.needsUpdate = true; }
      const limit = half - HALF, c = (v) => Math.max(-limit, Math.min(limit, Math.round(v / cell) * cell)), nx = c(x), nz = c(z);
      if (nx === cx && nz === cz) return;
      cx = nx; cz = nz;
      uniforms.patchAt.value.set(cx, cz, HALF);
      // Every value the land carries, blended inside the very same triangle of the land.
      for (let j = 0, k = 0; j < SIDE; j++) {
        const gz = (cz - HALF + j * RUTS.patchCell + half) / cell, iz = Math.min(n - 2, Math.floor(gz + 1e-6)), fz = gz - iz;
        for (let i = 0; i < SIDE; i++, k++) {
          const gx = (cx - HALF + i * RUTS.patchCell + half) / cell, ix = Math.min(n - 2, Math.floor(gx + 1e-6)), fx = gx - ix;
          const a = iz * n + ix, first = fx + fz <= 1, p = first ? a : a + n + 1, wb = first ? fx : 1 - fz, wd = first ? fz : 1 - fx;
          for (let q = 0; q < copies.length; q++) {
            const [from, to, size] = copies[q];
            for (let s = 0; s < size; s++) {
              const v = from[p * size + s];
              to.array[k * size + s] = v + (from[(a + 1) * size + s] - v) * wb + (from[(a + n) * size + s] - v) * wd;
            }
          }
        }
      }
      for (const [, to] of copies) to.needsUpdate = true;
    },
  };
}
