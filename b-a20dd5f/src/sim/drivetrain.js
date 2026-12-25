// Differentials: after the wheels step, locked axles and a locked centre share one wheel speed.
// Open axles keep their own speeds (equal torque split, so the wheel with less grip sets the limit).
// A free centre (2H) leaves the front axle rolling on its own. Locking keeps the total angular momentum
// (all wheels have the same inertia), so it adds no energy; the energy it removes is returned (joules):
// that is the driveline wind-up the tyres could not scrub off (src/sim/transfer.js stepBind).
import { LSD } from '../data/driveline.js';

export function applyDifferentials(drivetrain, wheels, inertia = 1, limits = null) {
  let work = 0;
  if (limits) for (const [a, most, I] of limits) {
    const d = wheels[a].omega - wheels[a + 1].omega, push = Math.min(most, Math.abs(d) * I / 2) * Math.sign(d);
    wheels[a].omega -= push / I; wheels[a + 1].omega += push / I;
    work += push * d - push * push / I;
  }
  const lock = (a, b) => {
    const d = wheels[a].omega - wheels[b].omega;
    work += 0.25 * inertia * d * d;
    const m = (wheels[a].omega + wheels[b].omega) / 2;
    wheels[a].omega = m;
    wheels[b].omega = m;
  };
  if (drivetrain.front === 'locked') lock(0, 1);
  if (drivetrain.rear === 'locked') lock(2, 3);
  if (drivetrain.centre === 'locked') {
    const f = (wheels[0].omega + wheels[1].omega) / 2;
    const r = (wheels[2].omega + wheels[3].omega) / 2;
    const m = (f + r) / 2;
    work += 0.5 * inertia * (f - r) * (f - r);
    wheels[0].omega += m - f; wheels[1].omega += m - f;
    wheels[2].omega += m - r; wheels[3].omega += m - r;
  }
  return work;
}

// Limited slip: gears press on each other with the torque they carry, and that friction holds the faster wheel back and
// pushes the slower one. It carries up to `ratio` times the torque of the weak side, so with a wheel in the air only
// the small preload is left: it helps, it is not a lock. inertia: each wheel with its share of the engine's. Returns [left wheel, most it can move per step (N m s), inertia].
export function lsdLimits(couple, wheels, r, inertia, dt) {
  const out = [], share = (LSD.ratio - 1) / (LSD.ratio + 1);
  for (const [k, a] of [['front', 0], ['rear', 2]]) {
    if (couple[k] !== 'lsd') continue;
    // What the ground takes from the two tyres is what goes through the gears (from the step before).
    const carried = wheels[a].grounded && wheels[a + 1].grounded ? Math.abs(wheels[a].fx + wheels[a + 1].fx) * r : 0;
    out.push([a, (LSD.preload + share * carried) / 2 * dt, inertia[a]]);
  }
  return out;
}

// Engine-side speed of the gearbox output, from the average driven wheel speed.
export const averageOmega = (wheels, driven = [0, 1, 2, 3]) => driven.reduce((t, i) => t + wheels[i].omega, 0) / driven.length;
