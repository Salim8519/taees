// Draws the desert plants (places from src/world/plants.js): each is three crossed cards from one picture
// sheet, swaying in the wind, plus its long evening shadow laid on the sand. Two draw calls in all.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { sunlight } from './sandSurface.js';
import { HAZE_GLSL, hazeUniforms } from './sky.js';

const CELLS = 4;

function cards() {
  const pos = [], uv = [], index = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, c = Math.cos(a) / 2, s = Math.sin(a) / 2, i = k * 4;
    pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(12).fill([0, 1, 0]).flat(), 3)); // lit like the sand they stand on
  g.setIndex(index);
  return g;
}

export function createPlants(grid, sun, limit, picture = 'assets/textures/plants.webp') {
  const plants = grid.plants, group = new THREE.Group(), clock = { value: 0 };
  const sheet = new THREE.TextureLoader().load(picture);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  // Pick the plant's cell in the sheet, and sway the top of the card.
  const patch = (mat, sway) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, hazeUniforms, { clock });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;\nuniform float clock;\nvarying vec3 vAt;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.x = (cell + clamp(uv.x, 0.004, 0.996)) / ${CELLS.toFixed(1)};`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float gust = sin(clock * 1.7 + instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.09) + 0.5 * sin(clock * 4.3 + instanceMatrix[3].x);
          ${sway ? 'transformed.xz += uv.y * uv.y * 0.022 * gust;' : ''}`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;\n${HAZE_GLSL}`);
      if (!sway) return;
      // Thin twigs fade out in the small mip levels: lift their alpha with distance so a bush keeps its body.
      // Both sides of a card take the light of the ground they stand on, or every second card turns black.
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 px = max(abs(dFdx(vMapUv)), abs(dFdy(vMapUv))) * vec2(${(CELLS * 512).toFixed(1)}, 512.0);
        diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + 0.3 * max(0.0, log2(max(px.x, px.y)))));`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vAt);');
    };
    mat.customProgramCacheKey = () => `plants-${sway}`;
    return mat;
  };
  const leaf = patch(new THREE.MeshLambertMaterial({ map: sheet, alphaTest: 0.28, side: THREE.DoubleSide, fog: false }), true);
  const dark = patch(new THREE.MeshBasicMaterial({ map: sheet, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), false);
  const cell = new THREE.InstancedBufferAttribute(new Float32Array(plants.map((p) => p.cell)), 1);
  const stand = new THREE.InstancedMesh(cards().setAttribute('cell', cell), leaf, plants.length);
  // The shadow: one card lying on the slope, stretched away from the sun.
  const flat = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const lying = new THREE.InstancedMesh(flat.setAttribute('cell', cell), dark, plants.length);
  const m = new THREE.Matrix4(), o = new THREE.Object3D(), tint = new THREE.Color();
  const away = new THREE.Vector3(-sun.x, 0, -sun.z).normalize(), up = new THREE.Vector3(), along = new THREE.Vector3(), side = new THREE.Vector3();
  const slope = Math.hypot(sun.x, sun.z) / sun.y;
  plants.forEach((p, i) => {
    const lit = sunlight(grid, sun, p.x, p.z, p.y, limit);
    o.position.set(p.x, p.y - 0.04, p.z); o.rotation.y = p.yaw; o.scale.set(p.size, p.height, p.size);
    o.updateMatrix();
    stand.setMatrixAt(i, o.matrix);
    stand.setColorAt(i, tint.setScalar(1.25 * (0.42 + 0.58 * lit)));
    up.set(p.nx, 1, p.nz).normalize();
    along.copy(away).addScaledVector(up, -up.dot(away)).normalize();
    side.crossVectors(along, up);
    const length = lit > 0.3 ? p.height * Math.min(slope, 2.6) : 0;
    m.makeBasis(side.multiplyScalar(p.size), along.multiplyScalar(length), up);
    m.setPosition(p.x, p.y + 0.04, p.z);
    lying.setMatrixAt(i, m);
  });
  stand.frustumCulled = lying.frustumCulled = false;
  group.add(stand, lying);
  const none = new THREE.Matrix4().makeScale(0, 0, 0), kept = new THREE.Matrix4(), shown = stand.instanceMatrix.array.slice();
  return { group, sway(dt) { clock.value += dt || 0; },
    // Take one card away (a full model stands there now) or put it back.
    hide(i, away) { stand.setMatrixAt(i, away ? none : kept.fromArray(shown, i * 16)); stand.instanceMatrix.needsUpdate = true; } };
}
