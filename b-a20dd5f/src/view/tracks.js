// Tire tracks: flat dark stamps laid behind each wheel on the ground, recycled from a ring buffer.
// Each stamp is twice the spacing long and fades to nothing at both ends and at its sides, so
// overlapping stamps blend into one smooth groove instead of a row of dark boxes.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { TRACKS } from '../config/constants.js';
import { RUT_LOW } from './groundPatch.js';
import { sampleGrid } from '../world/dunes.js';

function grooveTexture() {
  const w = 32, h = 64, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const along = 1 - Math.abs((y + 0.5) / h * 2 - 1);          // triangle: overlaps sum to an even groove
    for (let x = 0; x < w; x++) {
      const u = Math.abs((x + 0.5) / w * 2 - 1);                // 0 centre, 1 edge
      const across = 1 - Math.pow(u, 3);                         // soft shoulders
      const k = (y * w + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = 255 * along * across * (0.85 + Math.random() * 0.15);
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

// Pressed sand, as a factor on the ground under it: 0.5 leaves it alone, darker is the packed groove with
// its tread bars, lighter is the ridge pushed up on each side. It works the same in sun and in shade.
function pressedTexture() {
  const w = 64, h = 128, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const along = 1 - Math.abs((y + 0.5) / h * 2 - 1);
    for (let x = 0; x < w; x++) {
      const u = Math.abs((x + 0.5) / w * 2 - 1);
      const groove = THREE.MathUtils.smoothstep(u, 0.72, 0.58), ridge = Math.exp(-(((u - 0.82) / 0.085) ** 2));
      const bar = Math.sin(((y / h) * 12 + u * 1.6) * Math.PI * 2) > 0.1 ? 1 : 0; // 12 bars a stamp: neighbours line up
      const v = 0.5 + along * (-0.115 * groove - 0.055 * groove * bar + 0.10 * ridge + (Math.random() - 0.5) * 0.02 * (groove + ridge));
      const k = (y * w + x) * 4;
      data.set([255 * v * 1.0, 255 * (0.5 + (v - 0.5) * 1.06), 255 * (0.5 + (v - 0.5) * 1.1), 255], k);
    }
  }
  const t = new THREE.DataTexture(data, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function sandPrint() {
  return new THREE.MeshBasicMaterial({ map: pressedTexture(), transparent: true, depthWrite: false, toneMapped: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor,
    polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40 });
}

// Lay a finished pair of tracks along a route of [x, z] points (older drivers' tracks at load).
export function layRoute(tracks, grid, points, trackWidth) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const steps = Math.floor(curve.getLength() / TRACKS.spacing), e = grid.cell / 2;
  const at = (x, z) => sampleGrid(grid, grid.heights, x, z);
  tracks.lift(0); tracks.lift(1);
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps);
    for (const side of [0, 1]) {
      const off = (side - 0.5) * trackWidth, x = p.x - t.z * off, z = p.z + t.x * off;
      const n = new THREE.Vector3(at(x - e, z) - at(x + e, z), 2 * e, at(x, z - e) - at(x, z + e)).normalize();
      tracks.stamp(side, { x, y: at(x, z), z }, n, { x: t.x, y: 0, z: t.z }, 0.02);
    }
  }
}

// patch: where the fine ground around the car is (groundPatch.js); the prints sink to the bottom of the real ruts there.
export function createTracks(width, drift, max = TRACKS.max, patch = null) {
  const geo = new THREE.PlaneGeometry(drift ? width : width * 1.75, TRACKS.spacing * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = !drift ? sandPrint() : new THREE.MeshLambertMaterial({ color: '#090817', map: grooveTexture(), transparent: true, opacity: 0.55,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40 });
  if (patch) mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, patch);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${RUT_LOW}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= 0.35 * rutLow(instanceMatrix[3].xz);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), f = new THREE.Vector3(), r = new THREE.Vector3();
  const last = [null, null, null, null];
  let next = 0;
  return {
    mesh,
    reset() { last.fill(null); next = mesh.count = 0; },
    lift(i) { last[i] = null; },
    setWidth(w) { geo.scale(w / width, 1, 1); width = w; }, // other tyres fitted
    // Lay a stamp when wheel i has moved a spacing from its last stamp. depth deepens the mark.
    stamp(i, p, normal, heading, depth) {
      const prev = last[i];
      if (prev && prev.distanceToSquared(p) < TRACKS.spacing * TRACKS.spacing) return;
      if (prev && prev.distanceToSquared(p) > 9) { last[i] = new THREE.Vector3(p.x, p.y, p.z); return; }
      n.set(normal.x, normal.y, normal.z);
      if (prev) f.set(p.x - prev.x, p.y - prev.y, p.z - prev.z); // the way the wheel really moved (sliding too)
      else f.set(heading.x, heading.y, heading.z);
      last[i] = new THREE.Vector3(p.x, p.y, p.z);
      f.addScaledVector(n, -n.dot(f)).normalize();
      r.crossVectors(f, n).normalize();
      m.makeBasis(r, n, f.negate());
      q.setFromRotationMatrix(m);
      s.set(1 + Math.min(depth * 4, 0.6), 1, 1);  // deeper sink = wider groove
      m.compose(new THREE.Vector3(p.x, p.y + 0.03, p.z), q, s);
      mesh.setMatrixAt(next, m);
      next = (next + 1) % max;
      mesh.count = Math.max(mesh.count, next === 0 ? max : next);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
