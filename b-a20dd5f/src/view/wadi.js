// The big wadi's view: ground, river, rocks, trees, village and the mountains beyond the map.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { landGeometry } from './landMesh.js';
import { createGroundPatch } from './groundPatch.js';
import { wadiGround, photo } from './wadiGround.js';
import { river } from './wadiWater.js';
import { createProps, dress } from './wadiProps.js';
import { bakeSun } from './sunBake.js';
import { noise2, sampleGrid, smoothstep } from '../world/dunes.js';

// Ridges from the map's edge to the horizon. Look only.
function farMountains(grid, mat) {
  const AROUND = 460, RINGS = 30, half = grid.half, pos = [], col = [], index = [];
  for (let r = 0; r <= RINGS; r++) for (let a = 0; a <= AROUND; a++) {
    const ang = (a / AROUND) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang), square = 1 / Math.max(Math.abs(c), Math.abs(s));
    const grow = r === 0 ? 0.985 : 1 + 2.6 * ((r - 1) / (RINGS - 1)) ** 1.5, k = half * grow * THREE.MathUtils.lerp(square, 1.2, Math.min(1, (grow - 1) * 1.2)), x = c * k, z = s * k;
    const edge = sampleGrid(grid, grid.heights, Math.max(-half, Math.min(half, x)), Math.max(-half, Math.min(half, z)));
    const fold = 1 - Math.abs(2 * noise2(x / 380 + 7, z / 380) - 1), fine = 1 - Math.abs(2 * noise2(x / 130, z / 130 + 3) - 1);
    // Flat-topped hills in two storeys, like the ones the car drives between.
    const mesa = 30 + 46 * smoothstep(0.30, 0.46, fold) + 44 * smoothstep(0.60, 0.70, fold + 0.12 * fine) + 9 * fine + 7 * noise2(x / 34, z / 34);
    pos.push(x, r === 0 ? edge - 2 : THREE.MathUtils.lerp(edge, mesa + 40 * Math.min(1, (grow - 1) / 1.6), Math.min(1, (grow - 1) * 3)), z);
    col.push(0.8, 0.8, 0.8);
  }
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < AROUND; a++) { const i = r * (AROUND + 1) + a, j = i + AROUND + 1; index.push(i, i + 1, j, i + 1, j + 1, j); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

export async function wadi(grid, map, aniso, renderer) {
  const group = new THREE.Group(), L = map.light, sun = new THREE.Vector3(...L.sun).normalize(), extent = map.size;
  const land = landGeometry(grid), { geo } = land, count = grid.n * grid.n, blend = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { blend[4 * i] = grid.mud[i]; blend[4 * i + 1] = grid.clay[i]; blend[4 * i + 2] = grid.track[i]; blend[4 * i + 3] = grid.bed[i]; }
  geo.setAttribute('blend', new THREE.BufferAttribute(blend, 4));
  geo.setAttribute('lane', new THREE.BufferAttribute(grid.lane, 2));
  geo.setAttribute('level', new THREE.BufferAttribute(grid.water, 1));
  const patch = createGroundPatch(grid, geo, grid.ruts);
  // Buildings throw their shade in the bake: raise the ground where they stand.
  const heights = grid.heights.slice();
  for (const b of grid.buildings) {
    const [w, d, h] = map.sizes[b.kind], c = Math.cos(b.yaw), s = Math.sin(b.yaw), at = (v) => Math.round((v + grid.half) / grid.cell);
    for (let u = -w / 2; u <= w / 2; u++) for (let v = -d / 2; v <= d / 2; v++) { const i = at(b.z - s * u + c * v) * grid.n + at(b.x + c * u + s * v); heights[i] = Math.max(heights[i], b.y + h); }
  }
  const sunMap = bakeSun(renderer, { ...grid, heights }, sun, grid.half), rock = photo('hajar', aniso, true), cliff = photo('wadi-cliff', aniso);
  const car = new THREE.Vector3(), heading = new THREE.Vector2(0, 1), sky = new THREE.Vector3(...L.sky), zenith = new THREE.Vector3(...L.zenith);
  const mat = wadiGround({ aniso, car, heading, sunMap, extent, patch: patch.uniforms, cliff, sky: new THREE.Vector3(0.52, 0.45, 0.39) });
  const mesh = new THREE.Mesh(geo, mat), near = new THREE.Mesh(patch.geo, mat);
  near.renderOrder = -1;
  mesh.frustumCulled = near.frustumCulled = false;
  mesh.receiveShadow = near.receiveShadow = true;
  const water = river(grid, { sun, sky, zenith, sunMap, extent });
  const props = await createProps(grid, map, { sunMap, extent, sun, rock, cliff, aniso });
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true; // no baked shade out there
  const far = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { sunMap: white, extent: 1e5, key: 'far', cover: [cliff, 58, 1.0] });
  const ring = farMountains(grid, far);
  if (ring.geometry.attributes.normal.getY(461 * 3) < 0) { ring.geometry.setIndex([...ring.geometry.index.array].reverse()); ring.geometry.computeVertexNormals(); }
  group.add(mesh, near, ring, water.mesh, props.group);
  return { group, patch: patch.uniforms,
    follow(pose, dt) {
      car.set(pose.x, pose.y, pose.z);
      heading.set(2 * (pose.qx * pose.qz + pose.qw * pose.qy), 1 - 2 * (pose.qx ** 2 + pose.qy ** 2)).normalize();
      land.follow(pose.x, pose.z); patch.follow(pose.x, pose.z);
      props.follow(pose.x, pose.z, dt); water.flowBy(dt);
    } };
}
