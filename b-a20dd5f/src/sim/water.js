// Deep water on the car: float, push of the current, drag of the hull, and the engine that drowns when water
// reaches its air intake. A snorkel, a lift and taller tyres each raise what the car can cross.
import { v3, clamp, dot } from './vec.js';
import { WATER as W } from '../data/ground.js';

// Water above the ground at the front and rear axles, from the wheel contacts.
export function axleDepth(contacts) {
  const at = (i) => (contacts[i]?.hit && contacts[i].water > -100 ? Math.max(0, contacts[i].water - contacts[i].point.y) : 0);
  return [(at(0) + at(1)) / 2, (at(2) + at(3)) / 2];
}

export const intakeHeight = (spec) => (spec.snorkel ? W.snorkel : W.intake) + (spec.clearance || 0);

export function stepWater(spec, state, body, contacts, dt, events) {
  const [front, rear] = axleDepth(contacts), depth = (front + rear) / 2;
  const speed = Math.hypot(body.vel.x, body.vel.z);
  if (front - (state.frontWater || 0) > 0 && front > W.plungeDepth && !(state.plungeWait > 0) && speed > W.plungeSpeed && !state.inWater) events.push('plunge');
  state.inWater = front > W.plungeDepth;
  state.plungeWait = state.inWater ? 1.5 : Math.max(0, (state.plungeWait || 0) - dt);
  state.frontWater = front; state.depth = depth;
  // Air intake.
  const high = front + W.wave * speed;
  state.drown = high > intakeHeight(spec) ? (state.drown || 0) + dt : Math.max(0, (state.drown || 0) - dt * 2);
  state.flooded = high > intakeHeight(spec);
  if (state.drown > W.drownSeconds && state.engineOn && !state.engineDead) {
    state.engineOn = false; state.drown = 0; state.rpm = 0;
    state.engineDamage = Math.min(0.9, state.engineDamage + W.damage);
    events.push('flood');
  } else if (high > intakeHeight(spec) - 0.15 && state.engineOn && !(state.waterWarned > 0)) { state.waterWarned = 6; events.push('water-high'); }
  state.waterWarned = Math.max(0, (state.waterWarned || 0) - dt);
  if (depth < 0.05) return [];
  const over = Math.max(0, depth - W.belly - (spec.clearance || 0));
  const lift = Math.min(W.liftMost * spec.mass * 9.81, over * W.lift);
  const flow = contacts.reduce((a, c) => (c?.hit && c.flow ? [a[0] + c.flow[0] / 4, a[1] + c.flow[1] / 4] : a), [0, 0]);
  const rx = body.vel.x - flow[0], rz = body.vel.z - flow[1], v = Math.hypot(rx, rz);
  const side = Math.abs(dot(v3(rx, 0, rz), body.right)) / Math.max(v, 0.01); // broadside, the hull is far wider
  const area = (W.hull * over + W.legs * Math.min(depth, 0.45)) * (1 + 1.3 * side);
  const push = Math.min(0.5 * 1000 * W.drag * area * v, spec.mass / dt * 0.3); // N per m/s, never enough to flip the speed
  return [{ force: v3(-rx * push, clamp(lift, 0, 1e6), -rz * push), point: null }];
}
