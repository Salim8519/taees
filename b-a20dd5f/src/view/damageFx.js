// Damage effects in five particle pools: engine steam, dark smoke, a short fire burst from the engine
// bay when it blows, rubber chunks and smoke when a tyre bursts, and sparks from a rim on hard ground.
// Crashes throw paint chips and splinters, dust from the ground and, off rock, sparks.
// Fed every frame from the sim state; the one-off bursts come from sim events.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { pool, puffTexture } from './dust.js';

const BAY = new THREE.Vector3(0, 0.45, -1.85); // engine bay vents, car-local (forward is -z)

export function createDamageFx() {
  const tex = puffTexture();
  const steam = pool(160, '#f2f5f7', { tex, life: 1.6, size: 0.7, grow: 1.6, gravity: -1.6, drag: 1.4, alpha: 0.55 });
  const smoke = pool(200, '#3a3633', { tex, life: 2.6, size: 0.9, grow: 1.4, gravity: -1.1, drag: 1.0, alpha: 0.6 });
  const fire = pool(90, '#ff8a2a', { tex, life: 0.45, size: 0.8, grow: 1.2, gravity: -2.5, drag: 2.0, alpha: 0.95, additive: true });
  const chunks = pool(80, '#151312', { tex, life: 1.2, size: 0.16, grow: 0, gravity: 9, drag: 0.4, alpha: 1 });
  const sparks = pool(160, '#ffd46a', { tex, life: 0.35, size: 0.1, grow: 0, gravity: 6, drag: 0.8, alpha: 1, additive: true });
  const chips = pool(110, '#cfd6d8', { tex, life: 1.1, size: 0.075, grow: 0, gravity: 9.8, drag: 0.3, alpha: 1 });
  const dirt = pool(90, '#c79a63', { tex, life: 1.3, size: 0.7, grow: 1.7, gravity: 0.5, drag: 2.2, alpha: 0.42 });
  const all = [steam, smoke, fire, chunks, sparks, chips, dirt];
  const group = new THREE.Group();
  for (const p of all) group.add(p.points);
  const q = new THREE.Quaternion(), bay = new THREE.Vector3();
  let fireLeft = 0;

  function bayPoint(pose) {
    q.set(pose.qx, pose.qy, pose.qz, pose.qw);
    return bay.copy(BAY).applyQuaternion(q).add({ x: pose.x, y: pose.y, z: pose.z });
  }

  return {
    group,
    setScale(h) { for (const p of all) p.mat.uniforms.scale.value = h * 0.6; },
    setFog(fog) { for (const p of all) { p.mat.uniforms.fogColor.value.copy(fog.color); p.mat.uniforms.fogNear.value = fog.near; p.mat.uniforms.fogFar.value = fog.far; } },
    engineBlown(pose) { fireLeft = 0.7; const b = bayPoint(pose); smoke.emit(b, 40, 0, 2.5, 0, 2.5); },
    tireBurst(point, vel) {
      chunks.emit(point, 26, vel.x * 0.5, 3.5, vel.z * 0.5, 5);
      smoke.emit(point, 14, vel.x * 0.3, 1.2, vel.z * 0.3, 2);
    },
    // k: how hard, 0..1; hard: a thing, not sand; rock: stone strikes sparks from steel.
    crash(p, vel, k, hard, rock) {
      const x = vel.x * 0.35, z = vel.z * 0.35;
      if (hard) { chips.emit(p, 14 + 60 * k, x, 2.6 + 2 * k, z, 4 + 5 * k); chunks.emit(p, 6 + 22 * k, x, 2.2 + 1.5 * k, z, 3 + 4 * k); }
      dirt.emit(p, 8 + 26 * k, x, 1.1, z, 2 + 2 * k);
      if (rock) sparks.emit(p, 10 + 40 * k, x, 2.2, z, 4 + 3 * k);
    },
    scrape(p, vel) { sparks.emit(p, 7, vel.x * 0.5, 1.5, vel.z * 0.5, 2.4); },
    // The radiator was hit: steam from the bonnet for a while (look only).
    leak(dt, pose, vel) { steam.emit(bayPoint(pose), 9 * dt, vel.x * 0.6, 1.3, vel.z * 0.6, 1); },
    // state: sim state; pose: interpolated chassis pose; contacts: wheel contacts; surface: ground kind.
    update(dt, state, pose, contacts, surface, vel) {
      const b = bayPoint(pose);
      if (state.steam > 0) steam.emit(b, state.steam * 45 * dt, vel.x * 0.6, 1.6, vel.z * 0.6, 1.2);
      const dark = state.engineDead ? 1 : Math.max(0, (state.engineDamage - 0.4) / 0.6);
      if (dark > 0) smoke.emit(b, dark * 22 * dt, vel.x * 0.5, 1.2, vel.z * 0.5, 1);
      if (fireLeft > 0) { fireLeft -= dt; fire.emit(b, 130 * dt, vel.x * 0.5, 2.2, vel.z * 0.5, 1.4); }
      const hard = surface === 'asphalt' || surface === 'gravel';
      for (let i = 0; i < 4; i++) {
        const w = state.wheels[i], c = contacts[i];
        if (!w.grounded || !c?.hit) continue;
        const roll = Math.abs(w.omega * (w.radius || 0.4));
        if (w.rim && hard && roll > 1.5) sparks.emit(c.point, Math.min(90, roll * 9) * dt, c.pointVel.x * 0.4, 2.2, c.pointVel.z * 0.4, 3);
        else if (w.burst && roll > 2) smoke.emit(c.point, 4 * dt, c.pointVel.x * 0.3, 0.6, c.pointVel.z * 0.3, 0.8);
      }
      for (const p of all) p.update(dt);
    },
  };
}
