// Sunset sky shared by the background and the car's reflection probe.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { noise2 } from '../world/dunes.js';

// Low late-afternoon sun from the side: it rakes across the dunes, so crests split light from shade.
export const SUN_DIR = new THREE.Vector3(0.80, 0.37, -0.54).normalize();
export const HORIZON = new THREE.Color('#f3d3b0');

// Desert haze in the same colours as the sky at the horizon, so far dunes melt into it with no edge:
// warm towards the sun, cooler and bluer away from it. Applied in linear light, before tone mapping.
export const hazeUniforms = { hazeHorizon: { value: HORIZON }, hazeSun: { value: SUN_DIR }, hazeDensity: { value: 0.00085 } };
export const HAZE_GLSL = `
  uniform vec3 hazeHorizon, hazeSun; uniform float hazeDensity;
  vec3 hazeAt(vec3 dir) {
    float s = dot(dir, hazeSun);
    vec3 base = hazeHorizon * mix(vec3(1.0), vec3(0.80, 0.89, 1.05), smoothstep(0.35, -0.9, s));
    return base + vec3(1.0, 0.56, 0.22) * 0.5 * pow(max(s, 0.0), 7.0);
  }
  vec3 applyHaze(vec3 color, vec3 at) {
    vec3 d = at - cameraPosition;
    float far = length(d);
    return mix(color, hazeAt(d / max(far, 0.01)), 1.0 - exp(-far * hazeDensity * exp(-max(at.y, 0.0) * 0.008)));
  }`;

// Bake thin, wind-stretched clouds once. Map the whole upper hemisphere into one
// disk in the texture so there is no longitude seam or tiling near the horizon.
function cloudMap() {
  const n = 256;
  const data = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / 32, v = y / 12 + noise2(u, y / 48);
      let value = 0;
      for (let f = 1; f <= 8; f *= 2) value += noise2(u * f, v * f) / f;
      data[y * n + x] = 255 * THREE.MathUtils.smoothstep(value, 0.98, 1.6);
    }
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function makeSky(horizon, direction, light) {
  if (light?.haze) { hazeUniforms.hazeHorizon.value = horizon; hazeUniforms.hazeSun.value = direction; hazeUniforms.hazeDensity.value = light.haze; }
  const geo = new THREE.SphereGeometry(1000, 32, 16), dunes = !light || !!light.haze;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, defines: dunes ? { DUNES: 1 } : {},
    uniforms: { ...hazeUniforms, horizon: { value: horizon }, sunDir: { value: direction },
      base: { value: new THREE.Vector3(...(light?.sky ?? [0.15, 0.39, 0.67])) },
      zenith: { value: new THREE.Vector3(...(light?.zenith ?? [0.026, 0.10, 0.28])) }, clouds: { value: cloudMap() } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 horizon, sunDir, base, zenith;
      uniform sampler2D clouds;
      varying vec3 vDir;
      ${HAZE_GLSL}
      void main() {
        vec3 dir = normalize(vDir);
        float h = max(dir.y, 0.0);
        vec3 blue = mix(base, zenith, smoothstep(0.24, 0.95, h));
        #ifdef DUNES
          vec3 sky = mix(hazeAt(normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0, 0.02, 0.0))), blue, 1.0 - exp(-h * 5.2));
        #else
          vec3 sky = mix(horizon, blue, smoothstep(0.015, 0.33, h));
        #endif
        float s = max(dot(dir, sunDir), 0.0);
        vec2 uv = 0.5 + 0.49 * dir.xz / (1.0 + h);
        float cloud = texture2D(clouds, uv).r * smoothstep(0.05, 0.22, h);
        sky = mix(sky, vec3(1.0, 0.76, 0.63), cloud * (0.32 + 0.45 * s));
        float disc = 1.0 - smoothstep(0.015, 0.019, length(dir - sunDir));
        #ifdef DUNES
          float veil = smoothstep(0.0, 0.35, h);
          sky += vec3(1.0, 0.66, 0.36) * (0.30 * veil * pow(s, 9.0) + 0.9 * pow(s, 90.0) + 3.0 * pow(s, 900.0)) + vec3(1.0, 0.82, 0.6) * 24.0 * disc;
        #else
          sky += vec3(1.0, 0.56, 0.22) * (0.65 * pow(s, 9.0) + 1.8 * pow(s, 180.0) + 12.0 * disc);
        #endif
        // Warm ground in the lower half of the reflection probe.
        sky = mix(sky, vec3(0.28, 0.12, 0.055), smoothstep(0.0, 0.24, -dir.y));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  sky.onBeforeRender = (r, s, cam) => sky.position.copy(cam.position);
  return sky;
}
