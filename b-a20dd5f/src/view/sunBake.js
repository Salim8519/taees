// Dune shadows and sky light, computed once on the graphics chip at load: three texels per grid cell,
// so the edge between a lit slope and its shadow is crisp instead of a two-metre smudge.
// red = direct sun reaching the sand, green = how much of the sky it sees.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const SIZE = 2048, TILES = 4; // drawn in tiles, so a phone's graphics chip never stalls on one long job

export function heightTexture(grid) {
  const data = new Uint16Array(grid.heights.length);
  grid.heights.forEach((h, i) => { data[i] = THREE.DataUtils.toHalfFloat(h); });
  const tex = new THREE.DataTexture(data, grid.n, grid.n, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// limit: rays stop at the map's edge slopes, which would otherwise shade the last dunes all day.
export function bakeSun(renderer, grid, sun, limit) {
  const heights = heightTexture(grid);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { heights: { value: heights }, sun: { value: sun }, map: { value: new THREE.Vector4(grid.n, grid.cell, grid.half, limit) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D heights; uniform vec3 sun; uniform vec4 map; varying vec2 vAt;
      float ground(vec2 p) { return texture2D(heights, ((p + map.z) / map.y + 0.5) / map.x).r; }
      float inside(vec2 p) { return step(max(abs(p.x), abs(p.y)), map.w); }
      void main() {
        vec2 p = (vAt * 2.0 - 1.0) * map.z;
        float h = ground(p), clear = 1.0, t = 1.2;
        for (int i = 0; i < 64; i++) {
          vec2 q = p + t * sun.xz;
          if (inside(q) < 0.5) break;
          clear = min(clear, sun.y - (ground(q) - h) / t);
          t *= 1.075;
        }
        float open = 0.0;
        for (int d = 0; d < 10; d++) {
          float a = float(d) * 0.6283 + 0.2, rise = 0.0;
          for (int k = 0; k < 7; k++) {
            float r = 3.0 * pow(1.75, float(k));
            vec2 q = p + r * vec2(cos(a), sin(a));
            if (inside(q) > 0.5) rise = max(rise, (ground(q) - h) / r);
          }
          open += 1.0 - rise / sqrt(1.0 + rise * rise);
        }
        gl_FragColor = vec4(smoothstep(-0.006, 0.022, clear), open / 10.0, 0.0, 1.0);
      }`,
  });
  const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const eye = new THREE.Camera(), step = SIZE / TILES;
  target.scissorTest = true;
  for (let y = 0; y < TILES; y++) for (let x = 0; x < TILES; x++) {
    target.scissor.set(x * step, y * step, step, step);
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
  }
  target.scissorTest = false;
  renderer.setRenderTarget(before);
  heights.dispose(); mat.dispose(); quad.geometry.dispose();
  return target.texture;
}
