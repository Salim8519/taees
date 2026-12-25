// The river: a sheet over every flooded cell. Ripples travel with the current, shallows show the stones,
// pools go dark, fast shallow water breaks white, and it mirrors the sky and the sun.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { HAZE_GLSL, hazeUniforms } from './sky.js';

// Tiling ripples: red and green lean, blue height. Sum of waves that fit the tile exactly.
function ripples() {
  const n = 128, data = new Uint8Array(n * n * 4), waves = [];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) { const f = 2 + Math.floor(rand() * 12), a = rand() * 6.28; waves.push([Math.round(f * Math.cos(a)), Math.round(f * Math.sin(a)), rand() * 6.28, 1 / Math.pow(f, 1.1)]); }
  const t = 6.2831853 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h = 0, gx = 0, gy = 0;
    for (const [u, v, p, s] of waves) { const q = (u * x + v * y) * t + p, c = Math.cos(q) * s; h += Math.sin(q) * s; gx += u * c; gy += v * c; }
    data.set([128 + gx * 9, 128 + gy * 9, 128 + h * 55, 255], (y * n + x) * 4);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}

export function river(grid, { sun, sky, zenith, sunMap, extent }) {
  const { n, half, cell, heights: h, water, flow } = grid, pos = [], depth = [], run = [], index = [], at = new Map();
  const point = (i) => {
    if (!at.has(i)) {
      at.set(i, depth.length);
      pos.push((i % n) * cell - half, water[i], Math.floor(i / n) * cell - half); depth.push(water[i] - h[i]); run.push(flow[2 * i], flow[2 * i + 1]);
    }
    return at.get(i);
  };
  for (let z = 0; z < n - 1; z++) for (let x = 0; x < n - 1; x++) {
    const c = [z * n + x, z * n + x + 1, (z + 1) * n + x, (z + 1) * n + x + 1];
    if (c.some((i) => water[i] < -500) || c.every((i) => h[i] > water[i])) continue;
    const [a, b, d, e] = c.map(point);
    index.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
  geo.setAttribute('run', new THREE.Float32BufferAttribute(run, 2));
  geo.setIndex(index);
  const clock = { value: 0 };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { ...hazeUniforms, clock, wave: { value: ripples() }, sun: { value: sun }, low: { value: sky }, top: { value: zenith }, sunMap: { value: sunMap }, extent: { value: extent } },
    vertexShader: `attribute float depth; attribute vec2 run; varying float vDepth; varying vec2 vRun; varying vec3 vAt;
      void main() { vDepth = depth; vRun = run; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying float vDepth; varying vec2 vRun; varying vec3 vAt;
      uniform float clock, extent; uniform sampler2D wave, sunMap; uniform vec3 sun, low, top;
      ${HAZE_GLSL}
      void main() {
        if (vDepth < -0.02) discard;
        vec3 toEye = cameraPosition - vAt; float far = length(toEye); toEye /= far;
        // Two copies carried by the current, each reset while the other covers it, so nothing stretches.
        float a = fract(clock * 0.45), b = fract(a + 0.5), speed = length(vRun);
        vec2 p = vAt.xz;
        vec3 ra = texture2D(wave, (p - vRun * a * 2.2) / 3.7).rgb, rb = texture2D(wave, (p - vRun * b * 2.2) / 3.7 + 0.37).rgb;
        vec3 r = mix(ra, rb, abs(a * 2.0 - 1.0));
        vec3 fine = texture2D(wave, p / 1.3 + vec2(0.05, 0.03) * clock).rgb;
        vec2 lean = (r.xy - 0.5) * (0.28 + 0.4 * speed) + (fine.xy - 0.5) * 0.18;
        lean *= 1.0 / (1.0 + far * 0.012);
        vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
        vec2 lit = texture2D(sunMap, p / extent + 0.5).rg;
        float facing = max(dot(n, toEye), 0.0), mirror = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
        vec3 bounce = reflect(-toEye, n); bounce.y = abs(bounce.y);
        vec3 above = mix(low, top, smoothstep(0.05, 0.75, bounce.y)) * vec3(0.92, 0.84, 0.76);
        // Low rays meet the banks and mountains, not the sky, where the place is closed in.
        above = mix(vec3(0.30, 0.235, 0.17) * (0.55 + 0.45 * lit.r), above, smoothstep(0.10, 0.46, bounce.y + 0.3 * (lit.g - 1.0)));
        float deep = 1.0 - exp(-max(vDepth, 0.0) * 1.9);
        vec3 body = mix(vec3(0.30, 0.22, 0.15), vec3(0.075, 0.085, 0.060), deep) * (0.35 + 0.65 * lit.r) * (0.5 + 0.5 * lit.g);
        vec3 color = mix(body, above, mirror);
        float glint = pow(max(dot(reflect(-sun, n), toEye), 0.0), 220.0);
        color += vec3(1.0, 0.9, 0.72) * glint * 5.0 * lit.r;
        float foam = smoothstep(0.72, 1.0, r.z + 0.35 * fine.z - 0.12) * smoothstep(0.8, 1.5, speed) * smoothstep(0.5, 0.08, vDepth) * smoothstep(60.0, 25.0, far);
        foam += 0.5 * smoothstep(0.07, 0.0, vDepth) * smoothstep(0.35, 0.6, fine.z);
        color = mix(color, vec3(0.86, 0.88, 0.86) * (0.4 + 0.6 * lit.r), foam * 0.6);
        float alpha = smoothstep(0.0, 0.10, vDepth) * mix(0.30 + 0.66 * deep, 1.0, max(mirror, glint));
        gl_FragColor = vec4(applyHaze(color, vAt), max(alpha, foam * 0.8 * smoothstep(-0.02, 0.04, vDepth)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return { mesh, flowBy(dt) { clock.value += dt || 0; } };
}
