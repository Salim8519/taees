// The Bidiyah sand: two photographs of real-looking sand layered at three sizes, so there is grain at the
// tyre, ripples around the car and broad wind waves out to the far dunes. Steep downwind faces lose the
// ripples and show the streaks of sand that slid down them. Haze follows the sky's colour.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { HAZE_GLSL, hazeUniforms } from './sky.js';
import { RUT_VERTEX, RUT_PLACE, RUT_GLSL } from './groundPatch.js';

const VERTEX = `
  attribute vec2 exposure;
  varying vec2 vExposure, vFineUv;
  varying float vViewDist;
  varying vec3 vGround, vAt, vUp;
  uniform vec3 car;
  uniform vec2 heading;`;
const PLACE = `
  vExposure = exposure;
  vFineUv = mat2(0.84, -0.54, 0.54, 0.84) * uv * 1.55 + position.xz * vec2(0.02, -0.07);
  vViewDist = -mvPosition.z;
  vAt = transformed; vUp = normal;
  vec3 delta = position - car;
  vGround = vec3(dot(delta.xz, vec2(heading.y, -heading.x)) / 1.35, dot(delta.xz, heading) / 2.7, -delta.y);`;
const SURFACE = `
  // Each photo is divided by its average, so blending them never makes a colour seam.
  float near = 1.0 - smoothstep(9.0, 46.0, vViewDist);
  float mid = smoothstep(5.0, 26.0, vViewDist) * (1.0 - smoothstep(120.0, 420.0, vViewDist));
  float slip = smoothstep(0.30, 0.46, -vUp.z) * step(vUp.y, 0.93);
  vec2 waveUv = mat2(0.94, 0.34, -0.34, 0.94) * vMapUv * 0.23 + vFineUv * 0.02;
  // Read a photo only where it shows: each branch ends where its weight is already zero, so no seam.
  float powder = 1.0, ridge = 1.0, wave = 1.0, slide = 1.0;
  vec3 mapN = vec3(0.0, 0.0, 1.0), waveN = vec3(0.0, 0.0, 1.0);
  if (near > 0.0) {
    powder = texture2D(fine, vFineUv).r / 0.599;
    ridge = texture2D(map, vMapUv).r / 0.775;
    mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
  }
  if (mid > 0.0) {
    wave = texture2D(map, waveUv).r / 0.775;
    waveN = texture2D(normalMap, waveUv).xyz * 2.0 - 1.0;
  }
  float drift = texture2D(fine, vFineUv * vec2(0.117, 0.134) + vec2(0.41, 0.23)).r / 0.599;
  if (slip > 0.0) slide = texture2D(fine, vec2(vAt.x * 0.19, vAt.z * 0.021 + drift * 0.05)).r / 0.599;
  float wind = vExposure.x * (1.0 - slip);
  float grain = mix(powder, ridge, 0.8 * wind);
  float tone = 1.0 + (grain - 1.0) * near * (0.75 + 0.35 * wind)
    + (wave - 1.0) * mid * (0.30 + 0.55 * wind) * (1.0 - slip)
    + (drift - 1.0) * 0.30 + (slide - 1.0) * slip * 0.75;
  diffuseColor.rgb *= tone;
  // Darker, heavier grains stay in the ripple troughs; pale dust rides on the crests.
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 0.97, 0.90), clamp((1.0 - tone) * 2.0, -1.0, 1.0));
  // Soft contact shadow under the car.
  float shade = 1.0 - smoothstep(0.05, 1.0, dot(vGround.xy, vGround.xy));
  float contact = 1.0 - 0.7 * shade * (1.0 - smoothstep(1.0, 2.2, vGround.z));
  // Pressed sand in the ruts is packed and a little darker, the pushed-up sides are loose and pale.
  vec3 rut = rutHere(vAt.xz);
  diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.0, 0.10, rut.z) + 0.10 * smoothstep(0.0, 0.03, -rut.z);`;
const NORMAL = `
  waveN.xy = mat2(0.94, -0.34, 0.34, 0.94) * waveN.xy;
  mapN.xy = normalScale * (mapN.xy * near * (0.25 + 0.75 * wind) + waveN.xy * mid * (0.35 + 0.65 * wind) * (1.0 - 0.8 * slip) * 0.8);
  normal = normalize(tbn * vec3(mapN.xy, 1.0));
  normal = normalize(normal + 0.9 * (viewMatrix * vec4(rut.x, 0.0, rut.y, 0.0)).xyz);`;
// Direct sun and sky light from the load-time bake; past the map the vertex carries them.
const LIGHT = `
  vec2 bakeUv = vAt.xz / extent + 0.5;
  float within = step(max(abs(vAt.x), abs(vAt.z)), extent * 0.5);
  vec2 lit = mix(vec2(vExposure.y, 1.0), texture2D(sunMap, bakeUv).rg, within);
  float open = lit.g * lit.g;
  // Shaded hollows are lit by blue sky plus warm light bounced off the slopes opposite.
  reflectedLight.indirectDiffuse *= mix(vec3(0.86, 0.72, 0.62), vec3(1.0), lit.r) * (0.45 + 0.55 * open) * contact;
  reflectedLight.directDiffuse *= lit.r * mix(contact, 1.0, 0.4);
  // Low sun through the grains: slopes seen against the light glow a little at the edge.
  float graze = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0);
  reflectedLight.directDiffuse *= 1.0 + 0.35 * graze;`;

export function sandMaterial({ anisotropy, car, heading, sunMap, extent, patch }) {
  const load = (url, srgb) => {
    const t = new THREE.TextureLoader().load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const fine = load('assets/textures/bidiyah.webp', true);
  fine.wrapS = fine.wrapT = THREE.MirroredRepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: load('assets/textures/sand.jpg', true),
    normalMap: load('assets/textures/sand-normal.jpg', false), normalScale: new THREE.Vector2(1.15, 1.15), fog: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, hazeUniforms, patch, { fine: { value: fine }, car: { value: car }, heading: { value: heading },
      sunMap: { value: sunMap }, extent: { value: extent } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${VERTEX}${RUT_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${RUT_PLACE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${PLACE}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vExposure, vFineUv; varying float vViewDist; varying vec3 vGround, vAt, vUp;
        uniform sampler2D fine, sunMap; uniform float extent;
        ${HAZE_GLSL}${RUT_GLSL}`)
      .replace('#include <map_fragment>', SURFACE)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${LIGHT}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vAt);');
  };
  return mat;
}
