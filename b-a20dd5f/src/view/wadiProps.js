// Draws what stands in the wadi from the Blender models (assets/models/wadi.json, canyon.json): rocks, ledges,
// date palms, acacias, houses, loose stones.
// Rocks and palms near the car use the full model; far ones a simple shape or a picture, sorted again as the
// car moves. All of them take the baked sun, so a rock in a mountain's shadow is dark too.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { HAZE_GLSL, hazeUniforms } from './sky.js';
import { createPlants } from './plants.js';
import { createPebbles } from './pebbles.js';
import { BAKED_LIGHT, photo } from './wadiGround.js';

const NEAR = { rock: 40, ledge: 42, palm: 50, acacia: 46, step: 10 }, PALM_PICTURE = 8.8; // metres the palm picture covers
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

export async function loadModels(url = 'assets/models/wadi.json') {
  const out = {};
  for (const [name, m] of Object.entries(await (await fetch(url)).json())) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(m.p)), (v) => v / 500), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.n)), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(bytes(m.c)), 3, true));
    if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(bytes(m.uv)), (v) => v / 1024), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i)), 1));
    if (m.trunk) { g.addGroup(0, m.trunk * 3, 0); g.addGroup(m.trunk * 3, g.index.count - m.trunk * 3, 1); }
    out[name] = g;
  }
  return out;
}

// Adds world-wide photo cover (o.cover: texture and size in metres), baked sun and haze to a material.
export function dress(mat, o) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, hazeUniforms, { sunMap: { value: o.sunMap }, extent: { value: o.extent }, cover: { value: o.cover?.[0] || null }, capMap: { value: o.cap || null } });
    const vary = '\nvarying vec3 vAt, vUpW;\n';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${vary}`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 placed = vec4(transformed, 1.0); vec3 turned = objectNormal;
      #ifdef USE_INSTANCING
        placed = instanceMatrix * placed; turned = mat3(instanceMatrix) * turned;
      #endif
      vAt = (modelMatrix * placed).xyz; vUpW = normalize(mat3(modelMatrix) * turned);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${vary}uniform sampler2D cover, capMap, sunMap; uniform float extent;${HAZE_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${BAKED_LIGHT}
        float sunny = ${o.tall ? 'mix(lit.r, 1.0, 0.35)' : 'lit.r'};
        reflectedLight.directDiffuse *= sunny; reflectedLight.indirectDiffuse *= 0.5 + 0.5 * open;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vAt);');
    if (o.cover) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 side = pow(abs(normalize(vUpW)), vec3(4.0)); side /= side.x + side.y + side.z;
      vec3 q = vAt / ${o.cover[1].toFixed(2)};
      diffuseColor.rgb *= ${(o.cover[2] || 1).toFixed(2)} * (texture2D(cover, q.zy).rgb * side.x + ${o.cap ? 'texture2D(capMap, vAt.xz / 3.4).rgb * vec3(1.55, 1.06, 0.72)' : 'texture2D(cover, q.xz).rgb'} * side.y + texture2D(cover, q.xy).rgb * side.z);`);
  };
  mat.customProgramCacheKey = () => `wadi-${o.key}`;
  return mat;
}

// Instances that swap between a full and a simple model by distance.
// reach: metres at which a thing of size 1 is too small to see (it is left out beyond).
function sorted(items, full, simple, mats, near, matrixOf, tintOf, reach = 1e9) {
  const a = new THREE.InstancedMesh(full, mats, items.length), b = simple && new THREE.InstancedMesh(simple, mats, items.length);
  const m = items.map(matrixOf), tint = items.map(tintOf);
  for (const mesh of [a, b]) if (mesh) { mesh.frustumCulled = false; mesh.receiveShadow = true; }
  a.castShadow = true;
  return { meshes: b ? [a, b] : [a],
    sort(x, z, each) {
      let i = 0, j = 0;
      items.forEach((it, k) => {
        const d = Math.hypot(it.x - x, it.z - z), close = d < near;
        if (!close && d > reach * (it.s?.[0] || 1)) return;
        if (close) { a.setMatrixAt(i, m[k]); a.setColorAt(i++, tint[k]); } else if (b) { b.setMatrixAt(j, m[k]); b.setColorAt(j++, tint[k]); }
        each?.(k, close);
      });
      a.count = i; a.instanceMatrix.needsUpdate = true; if (a.instanceColor) a.instanceColor.needsUpdate = true;
      if (b) { b.count = j; b.instanceMatrix.needsUpdate = true; if (b.instanceColor) b.instanceColor.needsUpdate = true; }
    } };
}

export async function createProps(grid, map, o) {
  const group = new THREE.Group(), models = Object.assign(...await Promise.all([loadModels(), loadModels('assets/models/canyon.json')])), base = { sunMap: o.sunMap, extent: o.extent };
  const place = new THREE.Object3D(), matrix = (x, y, z, yaw, sx, sy = sx, sz = sx) => { place.position.set(x, y, z); place.rotation.set(0, yaw, 0); place.scale.set(sx, sy, sz); place.updateMatrix(); return place.matrix.clone(); };
  const stone = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...base, key: 'rock', cover: [o.cliff, 5.2, 1.45], cap: o.rock });
  const lists = [];
  for (let k = 0; k < 5; k++) {
    const mine = grid.rocks.filter((r) => r.kind === k);
    lists.push(sorted(mine, models[`rock${k}`], models[`rock${k}far`], stone, NEAR.rock, (r) => matrix(r.x, r.y, r.z, r.yaw, ...r.s), (r) => new THREE.Color().setScalar(0.82 + 0.3 * ((r.yaw * 7) % 1)), 230));
  }
  for (let k = 0; k < 3; k++) lists.push(sorted(grid.ledges.filter((l) => l.kind === k), models[`ledge${k}`], models[`ledge${k}far`], stone, NEAR.ledge, (l) => matrix(l.x, l.y, l.z, l.yaw, ...l.s), (l) => new THREE.Color().setScalar(0.92 + 0.2 * ((l.yaw * 5) % 1)), 480));
  const pebbles = createPebbles(grid, [models.chip0, models.chip1, models.chip2], dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...base, key: 'chip' }));
  const mud = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...base, key: 'house', tall: true, cover: [photo('wadi-brick', o.aniso), 3.2, 1.05] });
  for (const kind of new Set(grid.buildings.map((b) => b.kind))) {
    const mine = grid.buildings.filter((b) => b.kind === kind), mesh = new THREE.InstancedMesh(models[kind], mud, mine.length);
    mine.forEach((b, i) => mesh.setMatrixAt(i, matrix(b.x, b.y, b.z, b.yaw, 1)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const trunk = dress(new THREE.MeshLambertMaterial({ vertexColors: true, color: '#e8d6bd' }), { ...base, key: 'trunk', tall: true });
  const frond = dress(new THREE.MeshLambertMaterial({ vertexColors: true, map: photo('wadi-frond', 4), alphaTest: 0.35, side: THREE.DoubleSide, color: '#f4ffe2', emissive: '#0c1204' }), { ...base, key: 'frond', tall: true });
  const palms = sorted(grid.palms, models.palm, null, [trunk, frond], NEAR.palm, (p) => matrix(p.x, p.y, p.z, p.yaw, p.size), (p) => new THREE.Color().setScalar(0.9 + 0.2 * ((p.yaw * 5) % 1)));
  const bark = dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...base, key: 'trunk', tall: true });
  const leaf = dress(new THREE.MeshLambertMaterial({ vertexColors: true, map: photo('wadi-leaf', 4), alphaTest: 0.42, side: THREE.DoubleSide, emissive: '#0a0f04' }), { ...base, key: 'frond', tall: true });
  const acacias = sorted(grid.acacias, models.acacia, models.acaciafar, [bark, leaf], NEAR.acacia, (p) => matrix(p.x, p.y, p.z, p.yaw, p.size), (p) => new THREE.Color().setScalar(0.85 + 0.3 * ((p.yaw * 5) % 1)));
  const shrubs = createPlants({ ...grid, plants: grid.shrubs }, o.sun, grid.half, map.shrubs.sheet);
  const flat = grid.palms.map((p) => ({ cell: 0, x: p.x, y: p.y, z: p.z, nx: 0, nz: 0, yaw: p.yaw, size: PALM_PICTURE * p.size, height: PALM_PICTURE * p.size }));
  const pictures = createPlants({ ...grid, plants: flat }, o.sun, grid.half, map.sheet), plants = createPlants(grid, o.sun, grid.half, map.sheet);
  for (const l of [...lists, palms, acacias]) group.add(...l.meshes);
  group.add(pictures.group, plants.group, shrubs.group, ...pebbles.meshes);
  let sx = null, sz = null;
  return { group,
    follow(x, z, dt) {
      plants.sway(dt); pictures.sway(dt); shrubs.sway(dt); pebbles.follow(x, z);
      if (sx !== null && Math.hypot(x - sx, z - sz) < NEAR.step) return;
      sx = x; sz = z;
      for (const l of lists) l.sort(x, z);
      palms.sort(x, z, pictures.hide);
      acacias.sort(x, z);
    } };
}
