// Real wheels for the car: a lathed tyre with raised tread blocks, a five-spoke alloy rim, brake disc
// and nuts, merged into one mesh per wheel. The model's own wheels are cut off at load (carModel.js)
// because their rims were smeared paint. Axle along x, outer face towards +x (right) or -x (left).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR_LOOK, treadOf } from '../data/carLook.js';
import { DUST_GLSL } from './paint.js';

const R = 0.4, HW = 0.14, RIM = 0.232, TAU = Math.PI * 2; // stock tyre radius, half width, rim edge
// [colour (linear), metalness, roughness]
const RUBBER = [[0.018, 0.017, 0.016], 0, 0.88], WALL = [[0.026, 0.025, 0.024], 0, 0.74], ALLOY = [[0.56, 0.57, 0.58], 1, 0.3];
const POCKET = [[0.09, 0.09, 0.095], 0.8, 0.55], STEEL = [[0.32, 0.31, 0.30], 1, 0.42], DARK = [[0.03, 0.03, 0.032], 0.2, 0.6];

function tint(geo, [color, metal, rough]) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, c = new Float32Array(n * 3), mr = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { c.set(color, i * 3); mr[i * 2] = metal; mr[i * 2 + 1] = rough; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('mr', new THREE.BufferAttribute(mr, 2));
  g.deleteAttribute('uv');
  return g;
}

// points: [radius, x] outline, turned around the axle.
function lathe(points, segments, look) {
  const g = new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), segments);
  g.rotateZ(-Math.PI / 2);
  return tint(g, look);
}

function disc(radius, depth, x, segments, look) {
  const g = new THREE.CylinderGeometry(radius, radius, depth, segments);
  g.rotateZ(-Math.PI / 2);
  g.translate(x, 0, 0);
  return tint(g, look);
}

function treadBlocks(tread) {
  const out = [], base = R - tread.depth, pitch = TAU / tread.blocks;
  const chord = base * pitch * (1 - tread.gap);
  const put = (w, h, len, x, radius, angle, lean) => {
    const g = new THREE.BoxGeometry(w, h, len);
    if (lean) g.rotateZ(lean);
    g.translate(x, radius + h / 2, 0);
    g.rotateX(angle);
    out.push(tint(g, RUBBER));
  };
  for (let i = 0; i < tread.blocks; i++) {
    for (const [at, half, stagger] of tread.rows) {
      // The crown falls away towards the shoulders.
      put(half * 2 * HW * 0.9, tread.depth + 0.012, chord, at * HW * 0.9, base - 0.012 - 0.012 * at * at, (i + stagger) * pitch, -at * 0.12);
    }
    // Shoulder lugs that reach down the sidewall: they break up the tyre's outline.
    if (tread.lugs && i % 2 === 0) for (const s of [-1, 1]) put(0.012, 0.045, chord, s * 0.134, R - 0.066, (i + 0.25) * pitch, -s * 0.2);
  }
  return out;
}

function spokes(n) {
  const face = new THREE.Shape();
  face.absarc(0, 0, 0.215, 0, TAU, false);
  for (let i = 0; i < n; i++) { // the open windows leave the spokes
    const P = TAU / n, a = i * P, thin = n > 6 ? 0.7 : 1, hole = new THREE.Path();
    hole.absarc(0, 0, 0.196, a + 0.2 * thin * P, a + (1 - 0.2 * thin) * P, false);
    hole.absarc(0, 0, 0.098, a + (1 - 0.334 * thin) * P, a + 0.334 * thin * P, true);
    hole.closePath();
    face.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(face, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 2, curveSegments: 14 });
  g.rotateY(Math.PI / 2);
  g.translate(0.062, 0, 0);
  return tint(g, ALLOY);
}

let cache = new Map();
function wheelGeometry(tread, side, count) {
  const key = `${tread.blocks}:${tread.depth}:${side}:${count}`;
  if (cache.has(key)) return cache.get(key);
  const base = R - tread.depth - 0.002;
  const parts = [
    lathe([[RIM - 0.006, -0.108], [0.262, -0.128], [0.31, -0.141], [0.35, -0.139], [0.376, -0.13]], 48, WALL),
    lathe([[0.376, -0.13], [base - 0.004, -0.112], [base, -0.05], [base, 0.05], [base - 0.004, 0.112], [0.376, 0.13]], 48, DARK),
    lathe([[0.376, 0.13], [0.35, 0.139], [0.33, 0.1415], [0.326, 0.139], [0.31, 0.141], [0.262, 0.128], [RIM - 0.006, 0.108]], 48, WALL),
    ...treadBlocks(tread),
    // Rim: polished lip, then the barrel you see through the spokes.
    lathe([[0.206, 0.082], [0.214, 0.092], [0.222, 0.112], [RIM, 0.116], [RIM + 0.002, 0.106]].reverse(), 48, ALLOY),
    lathe([[0.2, -0.1], [0.2, 0.082], [0.207, 0.084]].reverse(), 40, POCKET),
    spokes(count),
    disc(0.158, 0.02, 0.0, 28, STEEL), disc(0.085, 0.06, 0.02, 20, POCKET), disc(0.205, 0.004, -0.05, 24, DARK),
    disc(0.034, 0.022, 0.1, 18, DARK),
  ];
  if (tread.band) parts.push(lathe([[0.318, 0.139], [0.32, 0.1428], [0.332, 0.1428], [0.334, 0.139]], 48, [tread.band, 0, 0.7]));
  if (tread.ribs) for (const r of [0.272, 0.296, 0.352]) parts.push(lathe([[r - 0.007, 0.134], [r - 0.004, 0.146], [r + 0.004, 0.146], [r + 0.007, 0.134]], 48, WALL));
  for (let i = 0; i < 5; i++) {
    const nut = new THREE.CylinderGeometry(0.0105, 0.0105, 0.02, 6);
    nut.rotateZ(-Math.PI / 2);
    const a = ((i + 0.5) / 5) * TAU;
    nut.translate(0.098, Math.cos(a) * 0.06, Math.sin(a) * 0.06);
    parts.push(tint(nut, STEEL));
  }
  const g = mergeGeometries(parts);
  if (side < 0) g.rotateY(Math.PI);
  cache.set(key, g);
  return g;
}

export function wheelMaterial(env) {
  const L = CAR_LOOK, mat = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, envMapIntensity: L.envIntensity, side: THREE.DoubleSide });
  const u = mat.userData.look = { uDust: { value: L.dust.fresh }, uDustColor: { value: new THREE.Vector3(...L.dust.color) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mr;\nvarying vec2 vMr;\nvarying vec3 vWheel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr = mr; vWheel = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vMr;\nvarying vec3 vWheel;\n${DUST_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float reach = length(vWheel.yz);
        float patchy = dustNoise(vWheel * 23.0) * 0.6 + dustNoise(vWheel * 71.0) * 0.4;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Sand packs into the tread and the rim's corners; the spokes' faces stay cleaner.
        float dust = clamp((0.05 + uDust * (0.4 + 0.5 * smoothstep(0.24, 0.4, reach))) * (0.45 + patchy), 0.0, 0.85) * mix(1.0, 0.35, vMr.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor * 0.9, dust);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMr.y, 0.95, dust);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMr.x * (1.0 - dust);');
  };
  mat.customProgramCacheKey = () => 'car-wheel';
  return mat;
}

// The rim takes its own size (m) and the tyre fills the rest: a low road tyre or a tall sand tyre.
function fitRim(geo, rim) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const at = Math.hypot(p.getY(i), p.getZ(i));
    if (at < 1e-6) continue;
    const k = (at <= RIM ? (at / RIM) * rim : rim + ((at - RIM) / (R - RIM)) * (R - rim)) / at;
    p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  return geo;
}

// One wheel mesh. look.wheelScale fits the tyre size part; L = physics wheel layout entry.
export function buildWheel(spec, L, material, count = 5) {
  const mesh = new THREE.Mesh(wheelGeometry(treadOf(spec.tire.compound), Math.sign(L.x), count).clone(), material);
  const [w, r] = spec.look?.wheelScale || [1, 1];
  if (spec.wheel.rim) fitRim(mesh.geometry, spec.wheel.rim / r);
  mesh.scale.set(w, r, r);
  mesh.castShadow = true;
  return mesh;
}
