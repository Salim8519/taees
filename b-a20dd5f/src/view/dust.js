// Sand effects in pools (one draw call each):
//  - roost: heavy sand grains a spinning tyre throws back and up; they fall fast under gravity.
//  - mud: dark heavy drops in the wadi's mud.
//  - cloud: soft, slowly growing dust behind the car that drifts, rises a little and fades.
// Both use a soft, noisy sprite (made once on a canvas) turned at random per particle.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { DUST } from '../config/constants.js';

export function puffTexture() {
  const s = 64, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
  const img = g.getImageData(0, 0, s, s); // break the perfect circle with noise
  for (let i = 3; i < img.data.length; i += 4) img.data[i] *= 0.6 + Math.random() * 0.4;
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

export function pool(N, color, opts) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), age = new Float32Array(N);
  const floor = new Float32Array(N); // ground height where the particle was born: below it, it dies
  const size = new Float32Array(N), alpha = new Float32Array(N), spin = new Float32Array(N).map(() => Math.random() * 6.28);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('spin', new THREE.BufferAttribute(spin, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { color: { value: new THREE.Color(color) }, scale: { value: 300 }, tex: { value: opts.tex },
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 } },
    vertexShader: `attribute float alpha; attribute float size; attribute float spin; varying float vA; varying float vS;
      uniform float scale; varying float vFogDepth;
      void main(){ vA = alpha; vS = spin; vec4 mv = modelViewMatrix * vec4(position,1.0); vFogDepth = -mv.z;
        gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform sampler2D tex; varying float vA; varying float vS;
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vFogDepth;
      void main(){ vec2 d = gl_PointCoord - 0.5; float c = cos(vS), s = sin(vS);
        vec2 uv = vec2(c * d.x - s * d.y, s * d.x + c * d.y) + 0.5;
        float a = texture2D(tex, uv).a * vA; if (a < 0.01) discard;
        vec3 col = mix(color, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
        gl_FragColor = vec4(col, a); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let next = 0, carry = 0;
  return {
    points, mat,
    alive: () => { let n = 0; for (let i = 0; i < N; i++) if (age[i] < life[i]) n++; return n; },
    emit(p, amount, vx, vy, vz, spread) {
      carry += amount;
      while (carry >= 1) {
        carry -= 1;
        const i = next; next = (next + 1) % N;
        pos[i * 3] = p.x + (Math.random() - 0.5) * 0.35; pos[i * 3 + 1] = p.y + 0.12; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.35;
        vel[i * 3] = vx + (Math.random() - 0.5) * spread; vel[i * 3 + 1] = vy * (0.6 + Math.random() * 0.8);
        vel[i * 3 + 2] = vz + (Math.random() - 0.5) * spread;
        life[i] = opts.life * (0.7 + Math.random() * 0.6); age[i] = 0; floor[i] = p.y - 0.1;
        size[i] = opts.size * (0.7 + Math.random() * 0.6);
      }
    },
    update(dt) {
      const drag = Math.exp(-opts.drag * dt);
      for (let i = 0; i < N; i++) {
        if (age[i] >= life[i]) { alpha[i] = 0; continue; }
        age[i] += dt;
        vel[i * 3] *= drag; vel[i * 3 + 2] *= drag;
        vel[i * 3 + 1] = vel[i * 3 + 1] * drag - opts.gravity * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < floor[i]) { age[i] = life[i]; alpha[i] = 0; continue; }
        size[i] += opts.grow * dt;
        spin[i] += dt * 0.4;
        const t = age[i] / life[i];
        alpha[i] = opts.alpha * Math.min(1, t * 6) * (1 - t) * (1 - t);
      }
      for (const k of ['position', 'alpha', 'size', 'spin']) geo.attributes[k].needsUpdate = true;
    },
  };
}

export function createDust(stage) {
  const tex = puffTexture();
  const roost = pool(DUST.roost, stage === 'wadi' ? '#b8eff9' : '#c08a55', { tex, life: 1.1, size: 0.6, grow: 0.9, gravity: 8, drag: 0.5, alpha: 0.9 });
  const cloud = pool(DUST.cloud, stage === 'drift' ? '#f4f6ff' : stage === 'wadi' ? '#c5ae98' : '#ecd0a8', { tex, life: 3.4, size: 1.6, grow: 1.8, gravity: -0.25, drag: 1.2, alpha: 0.5 });
  const mud = stage === 'wadi' && pool(DUST.roost, '#4b3424', { tex, life: 1.0, size: 0.26, grow: 0.12, gravity: 9.5, drag: 0.4, alpha: 1.6 });
  const all = [roost, cloud, mud].filter(Boolean), group = new THREE.Group();
  group.add(...all.map((p) => p.points));
  return {
    points: group,
    setScale(h) { for (const p of all) p.mat.uniforms.scale.value = h * 0.6; },
    setFog(fog) {
      for (const { mat: m } of all) { m.uniforms.fogColor.value.copy(fog.color); m.uniforms.fogNear.value = fog.near; m.uniforms.fogFar.value = fog.far; }
    },
    // Grains thrown backwards by a slipping tyre: surface speed along the car's forward direction.
    roost(p, amount, fwd, surfaceSpeed, carVel) {
      const back = -Math.sign(surfaceSpeed) * Math.min(12, Math.abs(surfaceSpeed)) * 0.55;
      roost.emit(p, amount, carVel.x * 0.6 + fwd.x * back, 2.8 + Math.min(12, Math.abs(surfaceSpeed)) * 0.2, carVel.z * 0.6 + fwd.z * back, 1.6);
    },
    mud(p, amount, fwd, surfaceSpeed, carVel) {
      const back = -Math.sign(surfaceSpeed) * Math.min(9, Math.abs(surfaceSpeed)) * 0.6;
      mud.emit(p, amount, carVel.x * 0.5 + fwd.x * back, 2.2 + Math.min(9, Math.abs(surfaceSpeed)) * 0.35, carVel.z * 0.5 + fwd.z * back, 2.2);
    },
    splash(point, depth, velocity, dt) {
      const speed = Math.hypot(velocity.x, velocity.z);
      const p = { x: point.x, z: point.z, y: point.y + depth };
      const strength = Math.min(1, speed * depth * 0.35);
      roost.emit(p, 115 * strength * dt, velocity.x * 0.25, 4.5 * strength, velocity.z * 0.25, 6 * strength);
    },
    cloud(p, amount, carVel) { cloud.emit(p, amount, carVel.x * 0.25, 0.9, carVel.z * 0.25, 1.2); },
    update(dt) { for (const p of all) p.update(dt); },
    alive: () => ({ roost: roost.alive(), cloud: cloud.alive() }),
  };
}
