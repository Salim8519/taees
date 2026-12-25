// Garage camera: circles the parked car slowly and moves to the part that was just picked. The car is
// framed in the free part of the screen beside (or above) the parts list. A drag on it turns the car.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { sampleGrid } from '../world/dunes.js';
import { GARAGE_VIEWS } from '../data/carLook.js';

const LIST = 0.56; // share of the screen the parts list covers: must match .garage in garage.css

export function createGarageCamera(canvas, grid, isOpen) {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 3000);
  let size = 1, [az, height, dist, aim] = GARAGE_VIEWS.start, goal = [...GARAGE_VIEWS.start], idle = 0, drag = null, wide = true;
  const along = (e) => (canvas.closest('.rotated') ? e.clientY : e.clientX); // the game may be turned on upright phones
  canvas.addEventListener('pointerdown', (e) => { if (isOpen()) drag = { id: e.pointerId, x: along(e) }; });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    goal[0] -= (along(e) - drag.x) * 0.009; az = goal[0]; drag.x = along(e); idle = -3;
  });
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, (e) => { if (drag?.id === e.pointerId) drag = null; });
  return {
    camera,
    resize(w, h) {
      wide = w >= h;
      camera.aspect = w / h;
      camera.setViewOffset(w, h, wide ? w * LIST / 2 : 0, wide ? 0 : h * LIST / 2, w, h);
    },
    // Longer cars are seen from further away. half: the car's half length (m).
    setCar(half) { size = Math.max(0.94, half / 2.35); },
    focus(group) { goal = [...(GARAGE_VIEWS[group] || GARAGE_VIEWS.start)]; idle = 0; },
    update(pose, dt) {
      idle += dt;
      if (idle > 2.5 && !drag) goal[0] += dt * 0.14;
      const k = 1 - Math.exp(-dt * 4.5);
      // Turn the short way round.
      const turn = Math.atan2(Math.sin(goal[0] - az), Math.cos(goal[0] - az));
      az += turn * k; height += (goal[1] - height) * k; dist += (goal[2] - dist) * k; aim += (goal[3] - aim) * k;
      const yaw = Math.atan2(2 * (pose.qw * pose.qy + pose.qx * pose.qz), 1 - 2 * (pose.qy ** 2 + pose.qx ** 2)) - az;
      const d = dist * size * (wide ? 1.3 : 1.55);
      const x = pose.x - Math.sin(yaw) * d, z = pose.z - Math.cos(yaw) * d;
      camera.position.set(x, Math.max(pose.y + height, sampleGrid(grid, grid.heights, x, z) + 0.25), z);
      camera.lookAt(pose.x, pose.y + aim, pose.z);
    },
  };
}
