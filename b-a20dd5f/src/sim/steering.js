// Steering rack: the driver's wheel (intent.steer, -1..1) to the front road-wheel angle.
// Why it is shaped like this (L019): a phone thumb moves a few millimetres, so a straight line from
// stick to angle made the car dart and spin.
//  - Progressive rack: gentle around the centre, full lock at the end of the stick.
//  - Speed-sensitive reach, the usual rule of driving games: full stick asks for the angle the tightest turn
//    needs at this speed (wheelbase x side pull / speed squared) plus the slip angle where the tyres pull
//    hardest. Walking pace gives full lock for turning round; at speed the same stick stays calm (L035).
//  - Slow, the stick is nearly straight-line: half a stick gives half the lock.
//  - Caster: the wheels trail the direction the front axle is really moving (as a real steering
//    wheel does when let go), so the car settles straight and countersteers itself in a slide.
//  - The rack turns more slowly at speed and recentres a little faster than it turns in.
import { clamp, lerp, dot, rotate, cross, add, v3 } from './vec.js';
import { peakSlipAngle } from './tire.js';
import { TRANSFER } from '../data/driveline.js';

// Direction of travel of the front axle relative to the body (rad, + to the right).
export function frontAxleAngle(body, axleZ) {
  const r = rotate(body.q, v3(0, 0, axleZ));
  const v = add(body.vel, cross(body.angvel || v3(), r));
  const fwd = rotate(body.q, v3(0, 0, -1)), right = rotate(body.q, v3(1, 0, 0));
  const vf = dot(v, fwd), vr = dot(v, right);
  return Math.abs(vf) < 0.5 ? 0 : Math.atan2(vr, Math.abs(vf)) * Math.sign(vf);
}

export function shapeStick(st, x, fast = 1) {
  const a = clamp(Math.abs(x), 0, 1), lin = lerp(st.slowLinear ?? 0.9, st.linear ?? 0.4, fast);
  return Math.sign(x) * (lin * a + (1 - lin) * a * a * a);
}

// Moves state.steer toward the wanted angle for this step. psi: average tyre pressure now.
export function stepSteering(spec, state, intent, body, axleZ, speedFwd, psi, dt) {
  const st = spec.steering, v = Math.abs(speedFwd);
  const fast = clamp((v - st.slipFrom) / (st.slipFull - st.slipFrom), 0, 1);
  const u = shapeStick(st, intent.steer || 0, fast);
  const slip = peakSlipAngle(spec, psi) * st.slipShare;
  const reach = Math.min(st.maxAngle, Math.atan((spec.wheelbase * st.sidePull) / Math.max(v * v, 1)) + Math.max(slip, st.minReach));
  const trail = fast * st.caster * frontAxleAngle(body, axleZ);
  // On a side slope the driver holds the wheel a touch uphill without thinking; the stick needs no correction.
  const hold = (st.slopeHold ?? 0) * clamp((v - 0.5) / 2, 0, 1) * Math.sign(speedFwd) * rotate(body.q, v3(1, 0, 0)).y;
  const target = clamp(trail + hold + u * reach, -st.maxAngle, st.maxAngle);
  const softRate = lerp(0.55, 1, clamp((psi - spec.tire.minPsi) / (spec.tire.maxPsi - spec.tire.minPsi), 0, 1));
  const back = Math.abs(target) < Math.abs(state.steer) ? st.recentre : 1;
  const heavy = state.frontLocked ? TRANSFER.steerHeavy : 1; // a locked front axle fights the turn
  const ds = (st.rate * softRate * back * heavy * dt) / (1 + v / st.rateFalloff);
  state.steer += clamp(target - state.steer, -ds, ds);
  return target;
}

// The two front wheels do not stand parallel: the inner one turns more, so both roll round the same centre.
export function wheelAngle(spec, steer, left) {
  const t = Math.tan(steer), side = ((left ? 1 : -1) * spec.track) / 2;
  return Math.atan((spec.wheelbase * t) / (spec.wheelbase + side * t));
}
