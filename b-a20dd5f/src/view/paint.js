// The car body's material: one generated texture turned into real surfaces in the shader.
// The parts map (tools/bake-car-maps.py) says what each texel is: red = glass, green = lamps,
// blue = ambient occlusion. Painted steel gets a clear coat and the garage colour, windows become
// tinted glass with a cabin behind them (cabinGlass.js), lamps light up, sand dust settles on top.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { CAR_LOOK } from '../data/carLook.js';
import { CABIN_GLSL } from './cabinGlass.js';
import { HURT_VERTEX, HURT_POINT, HURT_GLSL, HURT_CALL, HURT_NORMAL } from './hurt.js';

const SRC_HUE = 0.47; // the generated model's green, measured from green-color.jpg

export const DUST_GLSL = /* glsl */ `
uniform float uDust;
uniform vec3 uDustColor;
float dustHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float dustNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dustHash(i), dustHash(i + vec3(1,0,0)), f.x), mix(dustHash(i + vec3(0,1,0)), dustHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dustHash(i + vec3(0,0,1)), dustHash(i + vec3(1,0,1)), f.x), mix(dustHash(i + vec3(0,1,1)), dustHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const GLSL = /* glsl */ `
uniform vec4 uPaint; // hue, sat, value factor, on
uniform vec4 uLamps; // tail base, brake, head
uniform sampler2D uParts;
varying vec3 vCar;
varying vec3 vCarN;
varying vec3 vCarEye;
varying vec3 vNose;
vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
${DUST_GLSL}
${HURT_GLSL}
${CABIN_GLSL}`;

// Sort the texel into paint, glass and lamp, then lay the dust over it.
const SURFACE = /* glsl */ `
  vec3 parts = texture2D(uParts, vMapUv).rgb;
  float glass = smoothstep(0.35, 0.65, parts.r);
  float lamp = smoothstep(0.3, 0.7, parts.g);
  vec3 lens = diffuseColor.rgb;
  vec3 srgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  vec3 hsv = rgb2hsv(srgb);
  float painted = smoothstep(0.09, 0.04, abs(hsv.x - ${SRC_HUE.toFixed(3)})) * smoothstep(0.12, 0.24, hsv.y) * (1.0 - glass) * (1.0 - lamp);
  vec3 repaint = hsv2rgb(vec3(uPaint.x, uPaint.y, clamp(hsv.z * uPaint.z, 0.0, 0.95)));
  diffuseColor.rgb = mix(diffuseColor.rgb, pow(repaint, vec3(2.2)), painted * uPaint.w);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.008, 0.008), glass);
  // Front end, drawn by position because the model's texture is blank there: fluted reflectors with a
  // bulb behind the lens, and a plain fine mesh in the grille (no slots or badge, D005).
  vec2 lampAt = vec2(abs(vCar.x) - 0.612, vCar.y + 0.016) / vec2(0.108, 0.076);
  float nose = step(vCar.z, -2.04) * step(0.1, -vCarN.z);
  // By position alone inside the lens: a few of the model's triangles there have wrong normals and colour.
  float edge = max(abs(lampAt.x), abs(lampAt.y));
  float reflector = step(vCar.z, -2.04) * (1.0 - smoothstep(0.92, 1.0, edge)) * (1.0 - painted * step(0.78, edge));
  float bowl = dot(lampAt, lampAt);
  float flutes = 0.5 + 0.5 * sin(lampAt.x * 34.0) * (1.0 - smoothstep(0.25, 0.7, fwidth(lampAt.x) * 34.0));
  float bulb = 1.0 - smoothstep(0.05, 0.1, bowl);
  vec3 mirror = vec3(0.50, 0.52, 0.55) * (0.35 + 0.65 * flutes) * (0.45 + 0.55 * smoothstep(0.1, 0.7, bowl)) + bulb * vec3(0.55, 0.52, 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, mirror, reflector);
  lens = mix(lens, mirror, reflector);
  lamp = max(lamp, reflector);
  float grille = nose * step(abs(vCar.x), 0.475) * step(-0.15, vCar.y) * step(vCar.y, 0.075) * (1.0 - painted);
  vec2 cell = abs(fract(vec2(vCar.x + vCar.y, vCar.x - vCar.y) * 52.0) - 0.5);
  float wire = mix(smoothstep(0.30, 0.42, max(cell.x, cell.y)), 0.35, smoothstep(0.2, 0.6, fwidth(vCar.x) * 52.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.004), vec3(0.05), wire), grille);
  ${HURT_CALL.replaceAll('LAMP', 'lamp')}
  // Dust: thrown up from the wheels onto the sills and the tail, and settled on flat tops.
  float patchy = dustNoise(vCar * 3.1) * 0.6 + dustNoise(vCar * 11.0) * 0.4;
  float low = 1.0 - smoothstep(-0.45, 0.42, vCar.y + (patchy - 0.5) * 0.45);
  float tail = smoothstep(1.7, 2.35, vCar.z) * smoothstep(0.2, 0.8, vCarN.z) * 0.62;
  float tops = smoothstep(0.55, 0.95, vCarN.y) * 0.34;
  float dust = clamp(uDust * (max(max(low, tail), tops) * (0.62 + 0.6 * patchy) + 0.06), 0.0, 0.9) * (1.0 - 0.72 * glass) * (1.0 - 0.6 * lamp);
  diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor * (0.85 + 0.3 * patchy), dust);`;

const FINISH = /* glsl */ `
  roughnessFactor = mix(roughnessFactor, ${CAR_LOOK.paint.roughness.toFixed(2)}, painted);
  metalnessFactor = mix(metalnessFactor, ${CAR_LOOK.paint.metalness.toFixed(2)}, painted);
  roughnessFactor = mix(roughnessFactor, 0.05, max(glass, lamp));
  metalnessFactor *= 1.0 - max(glass, lamp);
  roughnessFactor = mix(roughnessFactor, 0.6, grille);
  metalnessFactor *= 1.0 - grille;
  roughnessFactor = mix(mix(roughnessFactor, 0.62, max(bare, web)), 0.95, max(dust, gone));
  metalnessFactor = mix(metalnessFactor, 0.55, bare) * (1.0 - max(dust, gone));`;

const GLOW = /* glsl */ `
  float behind = step(0.0, vCar.z);
  float red = 1.0 - smoothstep(0.12, 0.3, lens.g / max(lens.r, 0.01));
  totalEmissiveRadiance += lens * lamp * (behind * red * (uLamps.x + uLamps.y) + (1.0 - behind) * uLamps.z * (1.0 - red)) * (1.0 - 0.5 * dust);
  totalEmissiveRadiance += glass * (1.0 - dust) * cabin(vCar, normalize(vCar - vCarEye));`;

export function applyPaint(material, paint, partsMap, cabin = [1, 0, 1, 0]) {
  const L = CAR_LOOK, u = material.userData.look = {
    uPaint: { value: new THREE.Vector4(paint?.hue ?? 0, paint?.sat ?? 0, paint?.val ?? 0, paint ? 1 : 0) },
    uLamps: { value: new THREE.Vector4(L.lamps.tail, 0, L.lamps.head, 0) },
    uParts: { value: partsMap }, uCabin: { value: new THREE.Vector4(...cabin) }, uRoomLo: { value: new THREE.Vector3(-0.8, -0.35, -0.95) },
    uRoomHi: { value: new THREE.Vector3(0.8, 0.8, 2.15) }, uSeats: { value: new THREE.Vector4(0.42, 1.32, 0, 0.28) }, uDust: { value: L.dust.fresh }, uDustColor: { value: new THREE.Vector3(...L.dust.color) },
  };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCar, vCarN, vCarEye, vNose;\n' + HURT_VERTEX)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCar = position - moved; ${HURT_POINT} vCarN = normal; vNose = normalMatrix * vec3(0.0, 0.12, -1.0);
        vCarEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`);
    const after = { map_fragment: SURFACE, metalnessmap_fragment: FINISH, emissivemap_fragment: GLOW,
      normal_fragment_maps: 'normal = normalize(mix(normal, nonPerturbedNormal, glass));\nnormal = normalize(mix(normal, normalize(vNose), reflector));\n' + HURT_NORMAL,
      lights_physical_fragment: 'material.clearcoat *= max(max(painted, glass), lamp) * (1.0 - dust) * (1.0 - max(bare, gone));',
      aomap_fragment: `float ao = mix(parts.b, 1.0, reflector);
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.indirectSpecular *= ao;
        reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
        clearcoatSpecularIndirect *= ao;` };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`);
    for (const [chunk, code] of Object.entries(after)) sh.fragmentShader = sh.fragmentShader.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
  };
  material.customProgramCacheKey = () => 'car-body';
  material.needsUpdate = true;
  return u;
}
