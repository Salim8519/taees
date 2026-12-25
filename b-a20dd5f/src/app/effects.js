// What the tyres throw up and leave behind, by the ground they are on: sand grains and dust in the dunes,
// tyre smoke and marks in the drift park, water, mud and dry dust in the wadi. Also how loud the river is here.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { sampleGrid } from '../world/dunes.js';

// g: { scene, map, grid, dust, tracks, drift, get(): { spec, state, phys } }
export function createEffects(g) {
  const { map, dust, tracks, drift, grid } = g;
  const arrows = [0, 1, 2, 3].map(() => new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, 0x33ccff));
  arrows.forEach((a) => { a.visible = false; g.scene.add(a); });
  let forces = false, stream = 0, listen = 0;

  function smoke(i, w, c, fwd, dt) {
    const skid = Math.hypot(w.slipSpeed, w.lateralSpeed);
    if (skid > 2 && w.load > 0) {
      tracks.stamp(i, c.point, c.normal, fwd, 0.015);
      dust.cloud(c.point, Math.min(52, (skid - 2) * 6) * dt, c.pointVel);
    } else tracks.lift(i);
  }
  function wadi(i, w, c, fwd, dt, spec, state) {
    const spin = Math.abs(w.slipSpeed), speed = Math.abs(state.speed);
    if (w.water > 0.02) { dust.splash(c.point, w.water, c.pointVel, dt); tracks.lift(i); return; }
    if (w.mud > 0.25) {
      dust.mud(c.point, Math.min(60, (spin * 7 + speed * 1.2) * w.mud) * dt, fwd, w.omega * spec.wheel.radius - state.speed, c.pointVel);
    } else dust.cloud(c.point, Math.min(12, spin + speed * (0.12 + 0.3 * (c.track || 0) + 0.35 * (c.clay || 0))) * dt, c.pointVel);
    if (c.rock || c.bed > 0.5) tracks.lift(i); else tracks.stamp(i, c.point, c.normal, fwd, w.sink * 0.3);
  }
  function sand(i, w, c, fwd, dt, spec, state) {
    const surface = Math.abs(w.omega * spec.wheel.radius), slipAmt = Math.min(2, Math.abs(w.slip)) * Math.min(surface, 25);
    // Grains fly when the tyre spins faster than the ground; a dust cloud trails with speed and spin.
    dust.roost(c.point, Math.min(140, slipAmt * 12) * dt, fwd, w.omega * spec.wheel.radius - state.speed, c.pointVel);
    dust.cloud(c.point, Math.min(30, slipAmt * 2.5 + Math.abs(state.speed) * (0.3 + w.softness * 0.8)) * dt, c.pointVel);
    tracks.stamp(i, c.point, c.normal, fwd, w.sink);
  }

  // Near running water: 1 at the bank, 0 from about 40 m.
  function hear(p) {
    let near = 0;
    for (let k = 0; k < 24; k++) {
      const r = [2, 14, 32][k >> 3], a = k * 0.785, x = p.x + r * Math.cos(a), z = p.z + r * Math.sin(a);
      if (sampleGrid(grid, grid.water, x, z) - sampleGrid(grid, grid.heights, x, z) > 0.05) near = Math.max(near, 1 - r / 45);
    }
    return near;
  }

  return {
    get stream() { return stream; },
    showForces(on) { forces = on; arrows.forEach((a) => { a.visible = on; }); },
    update(dt, pose) {
      const { spec, state, phys } = g.get(), fwd = phys.lastOut?.fwd || { x: 0, y: 0, z: -1 };
      const act = drift ? smoke : map.id === 'wadi' ? wadi : sand;
      for (let i = 0; i < 4; i++) {
        const w = state.wheels[i], c = phys.contacts[i];
        if (!w.grounded || !c.hit) continue;
        act(i, w, c, fwd, dt, spec, state);
        if (!forces) continue;
        arrows[i].position.set(c.point.x, c.point.y + 0.05, c.point.z);
        arrows[i].setLength(Math.min(4, Math.hypot(w.fx, w.load * 0.3, w.fy) / 2500) + 0.01);
      }
      dust.update(dt);
      if (grid.water && (listen -= dt) < 0) { listen = 0.3; stream = hear(pose); }
    },
  };
}
