// Loads the generated car: its shape (glTF + binary as base64 in one .json) and its paint images,
// split by tools/glb-to-web.py because web hosts often refuse .glb files. Rebuilds the GLB in memory,
// turns and scales it so its wheelbase matches the physics, drops its four painted-on wheel parts and
// returns the body plus real wheels (wheels.js) at the same places.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/loaders/GLTFLoader.js';
import { CAR_MODEL } from '../data/carModel.js';
import { CAR_LOOK } from '../data/carLook.js';
import { buildWheel, wheelMaterial } from './wheels.js';

// GLB container: 12-byte header, then a JSON chunk and a BIN chunk, each padded to 4 bytes.
function toGlb(gltf, bin) {
  const enc = new TextEncoder().encode(JSON.stringify(gltf));
  const jl = Math.ceil(enc.length / 4) * 4, bl = Math.ceil(bin.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + jl + 8 + bl), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jl); out.set(enc, 20);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004e4942, true); out.set(bin, 28 + jl);
  return out.buffer;
}

// The files load once; a garage rebuild reuses them (each rebuild still clones the material).
let parts = null;
function loadParts(C) {
  if (!parts) parts = fetchParts(C).catch((e) => { parts = null; throw e; });
  return parts;
}

async function fetchParts(C) {
  const [file, ...maps] = await Promise.all([
    fetch(C.url).then((r) => { if (!r.ok) throw new Error(`car ${r.status}`); return r.json(); }),
    ...['color', 'mr', 'normal', 'parts'].map((k) => new THREE.TextureLoader().loadAsync(C.maps[k])),
  ]);
  const bin = Uint8Array.from(atob(file.bin), (c) => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(toGlb(file.gltf, bin), '');
  for (const t of maps) { t.flipY = false; t.anisotropy = 4; }  // glTF textures are not flipped
  maps[0].colorSpace = THREE.SRGBColorSpace;
  return { gltf, color: maps[0], mr: maps[1], normal: maps[2], partsMap: maps[3] };
}

export async function loadCarModel(spec, layout, env) {
  const C = CAR_MODEL;
  const { gltf, color, mr, normal, partsMap } = await loadParts(C);
  const look = spec.look || { lift: 0, wheelScale: [1, 1] };
  gltf.scene.updateMatrixWorld(true);
  let mesh = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const wb = Math.abs(C.wheelCentres[2][0] - C.wheelCentres[0][0]);
  const s = spec.wheelbase / wb;
  const m = new THREE.Matrix4().makeRotationY(C.yaw).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(mesh.matrixWorld);
  const geo = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(m);
  const centres = C.wheelCentres.map((c) => new THREE.Vector3(...c).applyMatrix4(new THREE.Matrix4().makeRotationY(C.yaw).multiply(new THREE.Matrix4().makeScale(s, s, s))));
  // Game wheel order (layout): match each by side and axle.
  const order = layout.map((L) => centres.findIndex((c) => Math.sign(c.x) === Math.sign(L.x) && Math.sign(c.z) === Math.sign(L.z)));
  const bodyGeo = withoutWheels(geo, centres, C.wheelRadius * s, C.wheelHalfWidth * s);

  const mat = new THREE.MeshPhysicalMaterial({ map: color, metalnessMap: mr, roughnessMap: mr, normalMap: normal, metalness: 1, roughness: 1,
    shadowSide: THREE.DoubleSide, clearcoat: CAR_LOOK.paint.clearcoat, clearcoatRoughness: CAR_LOOK.paint.clearcoatRoughness, envMap: env, envMapIntensity: CAR_LOOK.envIntensity });
  mat.normalScale.set(1, -1); // no stored tangents: same flip GLTFLoader applies to an embedded normal map
  const front = centres[order[0]];
  // Put the model's front wheel centres on the physics front wheel pivots.
  // A lift kit moves the wheels down (the pivots follow the longer springs) but not the body.
  const offset = new THREE.Vector3(0, layout[0].anchor.y - spec.suspension.rest - front.y + look.lift, layout[0].z - front.z);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.copy(offset);
  body.castShadow = true;
  const rubber = wheelMaterial(env);
  const wheels = order.map((k, i) => ({ mesh: buildWheel(spec, layout[i], rubber), x: centres[k].x }));
  return { body, wheels, partsMap, wheelMaterial: rubber };
}

// Drop the triangles inside a wheel's cylinder from a non-indexed geometry.
function withoutWheels(geo, centres, radius, halfWidth) {
  const pos = geo.attributes.position, keep = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < pos.count / 3; t++) {
    a.fromBufferAttribute(pos, 3 * t).add(b.fromBufferAttribute(pos, 3 * t + 1)).add(c.fromBufferAttribute(pos, 3 * t + 2)).divideScalar(3);
    if (!centres.some((w) => Math.abs(a.x - w.x) < halfWidth && Math.hypot(a.y - w.y, a.z - w.z) < radius)) keep.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, src] of Object.entries(geo.attributes)) {
    const n = src.itemSize * 3, arr = new src.array.constructor(keep.length * n);
    keep.forEach((t, i) => arr.set(src.array.subarray(t * n, (t + 1) * n), i * n));
    out.setAttribute(name, new THREE.BufferAttribute(arr, src.itemSize, src.normalized));
  }
  return out;
}
