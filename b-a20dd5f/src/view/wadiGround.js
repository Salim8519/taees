// The wadi's ground: red earth, river gravel, mud, hard clay and the layered cliff, laid by the same numbers
// the tyres feel, blended stone by stone through their bump, wet and shiny near water and in
// mud, with the ruts of groundPatch.js. Sun and sky shade come from the load-time bake.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { HAZE_GLSL, hazeUniforms } from './sky.js';
import { RUT_VERTEX, RUT_PLACE, RUT_GLSL } from './groundPatch.js';

const SURFACE = `
  vec3 up = normalize(vUp);
  vec2 p = vAt.xz;
  // A ragged edge between slope and cliff, more so far away where the land is drawn coarsely.
  float ragged = smoothstep(50.0, 220.0, vFar), steep = smoothstep(0.87, 0.72 - 0.14 * ragged, up.y + 0.05 * sin(vAt.x * 0.21 + vAt.z * 0.17) + (0.1 + 0.5 * ragged) * (texture2D(earthMap, (p + vAt.y) / 37.0).a - 0.5));
  float close = 1.0 - smoothstep(18.0, 75.0, vFar), bumpy = 1.0 - smoothstep(12.0, 38.0, vFar);
  float macro = texture2D(earthMap, p / 43.0).a - 0.5 + 0.7 * (texture2D(gravelMap, p.yx / 131.0).a - 0.5);
  vec4 w = vMix * (1.0 - steep);
  float bare = max(0.0, 1.0 - w.x - w.y - w.z - w.w);
  // Each photo is read only where it shows.
  vec4 land = vec4(0.0);
  float sum = 0.0, here = 0.5;
  vec2 lean = vec2(0.0); // slope of the stones, from two more looks at the bump beside this point
  // Stones of the stronger layer stand out of the weaker one at the seam.
  #define LAYER(weight, sampled) if (weight > 0.01) { vec4 t = sampled; here = t.a; float k = weight * (0.12 + pow(weight, 1.5) + t.a * t.a * 1.4); land += t * k; sum += k; }
  #define BUMP(weight, map, size, here) if (weight * bumpy > 0.05) lean += weight * 2.0 * vec2(here - texture2D(map, (p + vec2(0.03, 0.0)) / size).a, here - texture2D(map, (p + vec2(0.0, 0.03)) / size).a);
  if (w.w > 0.01) {
    vec4 near = texture2D(gravelMap, p / 2.7);
    BUMP(w.w, gravelMap, 2.7, near.a)
    LAYER(w.w, mix(near, texture2D(gravelMap, p.yx / 7.9 + 0.3), 0.35 + 0.4 * (1.0 - close)) * vec4(1.14, 0.88, 0.68, 1.0))
  }
  LAYER(w.x, texture2D(mudMap, p / 3.4) * vec4(0.86, 0.52, 0.35, 1.0))
  BUMP(w.x, mudMap, 3.4, here)
  LAYER(w.y, mix(texture2D(clayMap, p / 2.1), texture2D(earthMap, p / 5.0), 0.45) * vec4(1.02, 0.72, 0.52, 1.0))
  BUMP(w.y, clayMap, 2.1, here)
  LAYER(w.z, texture2D(earthMap, p / 3.1) * vec4(0.60, 0.355, 0.235, 1.0))
  BUMP(w.z, earthMap, 3.1, here)
  if (bare * (1.0 - steep) > 0.01) {
    // Open ground: red earth with chips of stone lying on it.
    vec4 e = texture2D(earthMap, p / 4.3) * vec4(0.92, 0.585, 0.385, 1.0), g = texture2D(gravelMap, p.yx / 3.3);
    BUMP(bare, earthMap, 4.3, e.a)
    float stones = smoothstep(0.55, 0.72, g.a + 0.6 * macro);
    vec4 t = mix(e, vec4(g.rgb * vec3(1.30, 0.90, 0.62), g.a), stones * 0.75);
    float k = bare * (1.0 - steep) * 1.1; land += t * k; sum += k;
  }
  float shelf = 0.0; // how the cliff's beds stand out, for the light
  if (steep > 0.01) {
    vec3 q = vAt; q.y += 0.5 * sin(q.z * 0.07) + 0.4 * sin(q.x * 0.09); q /= 14.0;
    vec2 side = pow(abs(up.xz), vec2(3.0)); side /= side.x + side.y;
    vec4 t = texture2D(cliffMap, q.zy) * side.x + texture2D(cliffMap, q.xy + 0.37) * side.y;
    if (bumpy > 0.0) shelf = bumpy * steep * (t.a - (texture2D(cliffMap, q.zy + vec2(0.0, 0.006)).a * side.x + texture2D(cliffMap, q.xy + vec2(0.37, 0.376)).a * side.y));
    t.rgb *= mix(vec3(0.94, 0.86, 0.80), vec3(1.06, 1.0, 0.95), smoothstep(10.0, 90.0, vAt.y));
    float k = steep * (1.0 + t.a); land += t * k; sum += k;
  }
  land /= max(sum, 0.001);
  land.rgb *= 1.0 + 0.55 * macro;
  // Under and beside water everything is dark and wet.
  float damp = smoothstep(0.55, 0.0, vAt.y - vLevel) * step(-500.0, vLevel);
  vec3 rut = rutHere(p);
  // Old ruts beyond the finely drawn square around the car: two dark lines along the track.
  float groove = smoothstep(0.42, 0.10, abs(abs(vLane.x) - 0.8)), line = groove * vLane.y;
  rut.z = max(rut.z, line * (1.0 - smoothstep(0.0, 2.0, rutEdge(p))));
  float sunk = smoothstep(0.01, 0.12, rut.z);
  // Standing water in the hollows of the mud and in fresh ruts: flat, dark, a mirror for the sky.
  float puddle = smoothstep(0.55, 0.9, w.x) * smoothstep(0.44, 0.30, land.a * 0.45 + 0.55 * texture2D(mudMap, p / 23.0).a - 0.5 * sunk);
  lean *= (1.0 - 0.92 * puddle) * (1.0 - 0.5 * sunk);
  float gloss = clamp(damp * 0.55 + w.x * 0.34 + puddle, 0.0, 1.0) * (1.0 - steep * 0.7);
  land.rgb *= 1.0 - 0.5 * puddle;
  land.rgb *= mix(1.0, 0.58, damp) * (1.0 - 0.36 * sunk) * (1.0 - 0.34 * groove * smoothstep(0.01, 0.04, vLane.y)) * (1.0 + 0.12 * smoothstep(0.0, 0.05, -rut.z));
  diffuseColor.rgb *= land.rgb * 1.04;
  float shade = 1.0 - smoothstep(0.05, 1.0, dot(vGround.xy, vGround.xy));
  float contact = 1.0 - 0.7 * shade * (1.0 - smoothstep(1.0, 2.2, vGround.z));`;
const NORMAL = `
  normal = normalize((viewMatrix * vec4(normalize(up + vec3(lean.x, 0.0, lean.y) * 1.5 * bumpy + 0.95 * vec3(rut.x, 0.0, rut.y) + vec3(0.0, 2.6 * shelf, 0.0)), 0.0)).xyz);`;
export const BAKED_LIGHT = `
  vec2 lit = texture2D(sunMap, clamp(vAt.xz / extent + 0.5, 0.001, 0.999)).rg;
  float open = lit.g * lit.g;`;
const LIGHT = `${BAKED_LIGHT}
  reflectedLight.indirectDiffuse *= mix(vec3(0.88, 0.80, 0.74), vec3(1.0), lit.r) * (0.42 + 0.58 * open) * contact;
  reflectedLight.directDiffuse *= lit.r * mix(contact, 1.0, 0.4);
  if (gloss > 0.02) {
    vec3 sunDir = directionalLights[0].direction, halfway = normalize(sunDir + geometryViewDir);
    float seen = 1.0 - saturate(dot(normal, geometryViewDir)), glance = 0.04 + 0.38 * seen * seen * seen * seen;
    reflectedLight.indirectDiffuse += gloss * glance * 0.8 * skyShine * open * contact;
    reflectedLight.directDiffuse += gloss * lit.r * contact * pow(saturate(dot(normal, halfway)), 40.0) * 0.07 * directionalLights[0].color;
  }`;

export function photo(name, aniso, mirrored) {
  const t = new THREE.TextureLoader().load(`assets/textures/${name}.webp`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// o: { aniso, car, heading, sunMap, extent, patch, cliff, sky }
export function wadiGround(o) {
  const mat = new THREE.MeshLambertMaterial({ fog: false });
  const maps = { gravelMap: photo('wadi-gravel', o.aniso), mudMap: photo('wadi-mud', o.aniso), clayMap: photo('wadi-clay', o.aniso), earthMap: photo('wadi-earth', o.aniso), cliffMap: o.cliff };
  mat.onBeforeCompile = (sh) => {
    for (const [k, value] of Object.entries(maps)) sh.uniforms[k] = { value };
    Object.assign(sh.uniforms, hazeUniforms, o.patch, { car: { value: o.car }, heading: { value: o.heading }, sunMap: { value: o.sunMap }, extent: { value: o.extent }, skyShine: { value: o.sky } });
    const vary = '\nvarying vec4 vMix; varying vec2 vLane; varying vec3 vAt, vUp, vGround; varying float vFar, vLevel;\n';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${vary}attribute vec4 blend; attribute vec2 lane; attribute float level; uniform vec3 car; uniform vec2 heading;${RUT_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${RUT_PLACE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vMix = blend; vLane = lane; vLevel = level; vAt = transformed; vUp = normal; vFar = -mvPosition.z;
        vec3 delta = position - car;
        vGround = vec3(dot(delta.xz, vec2(heading.y, -heading.x)) / 1.35, dot(delta.xz, heading) / 2.7, -delta.y);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${vary}uniform sampler2D gravelMap, mudMap, clayMap, earthMap, cliffMap, sunMap; uniform float extent; uniform vec3 skyShine;${HAZE_GLSL}${RUT_GLSL}`)
      .replace('#include <map_fragment>', SURFACE)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${LIGHT}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vAt);');
  };
  return mat;
}
