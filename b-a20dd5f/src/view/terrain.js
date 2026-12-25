// The same heightfield as the tyres, dressed in Bidiyah sand (sandMaterial.js) with dunes beyond the map,
// fine ground with ruts around the car (groundPatch.js), plants and old tracks.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { MAP } from '../data/map.js';
import { SUN_DIR } from './sky.js';
import { sandSurface } from './sandSurface.js';
import { sandMaterial } from './sandMaterial.js';
import { bakeSun } from './sunBake.js';
import { farDunes } from './farDunes.js';
import { createPlants } from './plants.js';
import { createTracks, layRoute } from './tracks.js';
import { landGeometry } from './landMesh.js';
import { createGroundPatch } from './groundPatch.js';
import { STOCK_4X4 } from '../data/vehicle.js';

export function createTerrain(grid, renderer, anisotropy = 4) {
  const land = landGeometry(grid), { geo } = land;
  const { uv, color, exposure } = sandSurface(grid, geo.attributes.normal, MAP);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('exposure', new THREE.BufferAttribute(exposure, 2));
  const patch = createGroundPatch(grid, geo, grid.ruts);
  // Express the ground in the car's horizontal frame for a soft contact shadow.
  const car = new THREE.Vector3();
  const heading = new THREE.Vector2();
  const mat = sandMaterial({ anisotropy, car, heading, sunMap: bakeSun(renderer, grid, SUN_DIR, MAP.wall.from), extent: MAP.size, patch: patch.uniforms });
  const mesh = new THREE.Mesh(geo, mat), near = new THREE.Mesh(patch.geo, mat);
  near.renderOrder = -1; // first, so the land hidden under it is never painted
  near.frustumCulled = mesh.frustumCulled = false;
  mesh.receiveShadow = near.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh, near, farDunes(grid, mat));
  const plants = grid.plants && createPlants(grid, SUN_DIR, MAP.wall.from);
  if (plants) group.add(plants.group);
  const old = createTracks(STOCK_4X4.wheel.width, false, MAP.oldStamps);
  for (const route of MAP.oldTracks) layRoute(old, grid, route, STOCK_4X4.track);
  group.add(old.mesh);
  function follow(pose, dt) {
    car.set(pose.x, pose.y, pose.z);
    heading.set(2 * (pose.qx * pose.qz + pose.qw * pose.qy), 1 - 2 * (pose.qx ** 2 + pose.qy ** 2)).normalize();
    land.follow(pose.x, pose.z);
    patch.follow(pose.x, pose.z);
    plants?.sway(dt);
  }
  follow({ x: MAP.start.x, y: 0, z: MAP.start.z, qx: 0, qy: 0, qz: 0, qw: 1 });
  return { group, mesh, near, follow, patch: patch.uniforms };
}
