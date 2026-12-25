// Surface of the code-modelled cars (tools/cars): every point carries its own colour, metalness, roughness and
// flags (kind: paint, glass, lamp, shade), so no pictures are loaded. Painted steel takes the garage colour under a
// clear coat with a fine metallic flake, windows show the cabin behind them, lamps light up, dust settles on top.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { CAR_LOOK } from '../data/carLook.js';
import { CABIN_GLSL } from './cabinGlass.js';
import { DUST_GLSL } from './paint.js';
import { HURT_VERTEX, HURT_POINT, HURT_GLSL, HURT_CALL, HURT_NORMAL } from './hurt.js';

const HEAD = /* glsl */ `
uniform vec3 uBody;
uniform vec4 uLamps; // tail base, brake, head
uniform vec4 uSills; // dust: height of the sills, of the shoulder, start and end of the tail
varying vec2 vMr;
varying vec4 vKind;
varying vec3 vCar, vCarN, vCarEye;
${DUST_GLSL}
${HURT_GLSL}
${CABIN_GLSL}`;

const SURFACE = /* glsl */ `
  float painted = vKind.x, glass = smoothstep(0.5, 0.9, vKind.y), lamp = vKind.z, ao = vKind.w;
  vec3 lens = diffuseColor.rgb;
  float flake = dustHash(floor(vCar * 900.0));
  float near = 1.0 - smoothstep(0.0004, 0.0016, fwidth(vCar.x) + fwidth(vCar.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, uBody * (1.0 + (flake - 0.5) * 0.10 * near), painted);
  ${HURT_CALL.replaceAll('LAMP', 'smoothstep(0.05, 0.3, lamp)')}
  float patchy = dustNoise(vCar * 3.1) * 0.6 + dustNoise(vCar * 11.0) * 0.4;
  float low = 1.0 - smoothstep(uSills.x, uSills.y, vCar.y + (patchy - 0.5) * 0.45);
  float tail = smoothstep(uSills.z, uSills.w, vCar.z) * smoothstep(0.2, 0.8, vCarN.z) * 0.55;
  float tops = smoothstep(0.55, 0.95, vCarN.y) * 0.30;
  float dust = clamp(uDust * (max(max(low, tail), tops) * (0.62 + 0.6 * patchy) + 0.05), 0.0, 0.9) * (1.0 - 0.72 * glass) * (1.0 - 0.6 * smoothstep(0.1, 0.5, lamp));
  diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor * (0.85 + 0.3 * patchy), dust);`;

const GLOW = /* glsl */ `
  float behind = step(0.0, vCar.z);
  totalEmissiveRadiance += lens * lamp * (behind * (uLamps.x + uLamps.y) + (1.0 - behind) * uLamps.z) * (1.0 - 0.5 * dust);
  totalEmissiveRadiance += glass * (1.0 - dust) * cabin(vCar, normalize(vCar - vCarEye));`;

// body: linear rgb of the paint; cabin: see tuneParts cabinOf; room: { lo, hi, front, rear, wheel } from src/data/carModel.js.
export function shellMaterial(env, body, cabin, room, sills) {
  const L = CAR_LOOK, mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 1, roughness: 1, shadowSide: THREE.DoubleSide,
    clearcoat: L.paint.clearcoat, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: L.envIntensity });
  const v3 = (a) => ({ value: new THREE.Vector3(...a) }), v4 = (a) => ({ value: new THREE.Vector4(...a) });
  const u = mat.userData.look = { uBody: v3(body), uLamps: v4([L.lamps.tail, 0, L.lamps.head, 0]), uSills: v4(sills), uDust: { value: L.dust.fresh }, uDustColor: v3(L.dust.color),
    uCabin: v4(cabin), uRoomLo: v3(room.lo), uRoomHi: v3(room.hi), uSeats: v4(room.seats) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mr;\nattribute vec4 kind;\nvarying vec2 vMr;\nvarying vec4 vKind;\nvarying vec3 vCar, vCarN, vCarEye;\n' + HURT_VERTEX)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMr = mr; vKind = kind; vCar = position - moved; ${HURT_POINT} vCarN = normal;
        vCarEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`);
    const after = { map_fragment: '', color_fragment: SURFACE, emissivemap_fragment: GLOW, normal_fragment_maps: HURT_NORMAL,
      lights_physical_fragment: 'material.clearcoat *= max(max(painted, glass), step(0.05, lamp)) * (1.0 - dust) * (1.0 - max(bare, gone));',
      aomap_fragment: `reflectedLight.indirectDiffuse *= ao;
        reflectedLight.indirectSpecular *= ao;
        reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
        clearcoatSpecularIndirect *= ao;` };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(vMr.y, 0.62, max(bare, web)), 0.95, max(dust, gone));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vMr.x, 0.55, bare) * (1.0 - max(dust, gone));');
    for (const [chunk, code] of Object.entries(after)) if (code) sh.fragmentShader = sh.fragmentShader.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
  };
  mat.customProgramCacheKey = () => 'car-shell';
  return mat;
}
