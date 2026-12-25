// Vehicle step: pedals, steering, suspension, engine and gearbox, then each wheel's forces.
// Takes spec + state + intent + body pose + wheel contacts + dt; returns forces for the physics layer.
// Imports neither Three.js nor Rapier, so it runs in tests and can move to another engine.
import { v3, add, scale, dot, rotate, clamp, lerp, norm } from './vec.js';
import { CHASSIS, TYRE } from '../data/tuning.js';
import { stepSuspension } from './suspension.js';
import { RPM_TO_RAD } from './engine.js';
import { autoShift } from './gearbox.js';
import { stepPowertrain } from './powertrain.js';
import { onShift } from './transmission.js';
import { stepTire } from './tires.js';
import { ambientOf } from './heat.js';
import { prepareWheel, substepWheel, finishWheel } from './wheel.js';
import { wheelLayout } from './layout.js';
import { applyDifferentials, lsdLimits } from './drivetrain.js';
import { stepTransfer, activeCouplings, stepBind } from './transfer.js';
import { engagement } from './clutch.js';
import { TRANSFER, AUTO } from '../data/driveline.js';
import { PSI_TO_KPA } from './sand.js';
import { stepSteering, wheelAngle } from './steering.js';
import { wheelGround } from './ground.js';
import { stepStuck } from './stuck.js';
import { stepWater } from './water.js';
import { GRAVITY, WHEEL_SUBSTEPS, AIR_DENSITY } from '../config/constants.js';

const layoutCache = new WeakMap();
function layoutOf(spec) {
  if (!layoutCache.has(spec)) layoutCache.set(spec, wheelLayout(spec));
  return layoutCache.get(spec);
}

// Sand numbers adjusted by the car's parts (tire type, clearance, skid plates); cached per spec.
const sandCache = new WeakMap();
function sandFor(spec, sand) {
  const hit = sandCache.get(spec);
  if (hit && hit.base === sand) return hit.out;
  const out = {
    ...sand,
    rollingCoeff: sand.rollingCoeff * (spec.tire.rollMul ?? 1),
    digRate: sand.digRate * (spec.tire.digMul ?? 1),
    bellySinkage: sand.bellySinkage + (spec.clearance ?? 0),
    bellyDragShare: sand.bellyDragShare * (spec.skid ?? 1),
  };
  sandCache.set(spec, { base: sand, out });
  return out;
}

// Tire pressure is a live setting, changed only when nearly stopped (or slow, with the onboard
// air system part). Returns true if applied.
export function setPressure(spec, state, psi) {
  if (Math.abs(state.speed) * 3.6 > (spec.air?.maxKmh ?? 2)) return false;
  state.psi = clamp(Math.round(psi), spec.tire.minPsi, spec.tire.maxPsi);
  return true;
}

// Low range (4L) at once, only with a low-range transfer case and only at a crawl (garage tests; the
// drive itself goes through stepTransfer, which also needs neutral and waits for the gears to mesh).
export const LOW_SHIFT_KMH = TRANSFER.lowKmh;
export function setLowRange(spec, state, on) {
  if (!spec.transfer?.low || Math.abs(state.speed) * 3.6 > LOW_SHIFT_KMH) return false;
  state.range = on ? '4L' : '4H';
  state.lowRange = !!on;
  return true;
}

// Pedals and gear selector. The brake only brakes. A manual box takes the pedals as they are (its lever
// is read in manual.js). Automatic: intent.neutral is N, intent.reverse the R/D selector; the box
// changes direction once the car has nearly stopped, and until then the gas pedal brakes instead,
// so flicking the selector and holding the gas rocks the car back and forth out of soft sand.
function pedals(state, intent, speedFwd) {
  const gas = clamp(intent.throttle || 0, 0, 1);
  const brk = clamp(intent.brake || 0, 0, 1);
  state.box = intent.box === 'manual' || intent.box === 'clutch' ? intent.box : 'auto';
  if (state.box !== 'auto' || intent.neutral) {
    if (state.box === 'auto') { state.gear = 0; state.gearTarget = 0; }
    state.throttle = gas; state.brake = brk;
    return;
  }
  if (state.gear === 0) state.gear = 1; // out of N (or a manual's neutral) into drive
  state.gearTarget = state.gear;
  const wantReverse = !!intent.reverse;
  const inReverse = state.gear === -1;
  if (wantReverse !== inReverse) {
    const slow = wantReverse ? speedFwd < 1 : speedFwd > -1;
    if (slow) { state.gear = wantReverse ? -1 : 1; state.shiftTimer = 0; }
    else { state.throttle = 0; state.brake = Math.max(brk, gas); return; }
  }
  state.throttle = gas;
  state.brake = brk;
}

export function stepVehicle(spec, baseSand, state, intent, body, contacts, dt) {
  const events = [];
  const sand = sandFor(spec, baseSand);
  const L = layoutOf(spec);
  const up = rotate(body.q, v3(0, 1, 0));
  const fwdBody = rotate(body.q, v3(0, 0, -1));
  const speedFwd = dot(body.vel, fwdBody);
  state.time += dt;
  state.speed = speedFwd;
  state.sideSpeed = dot(body.vel, rotate(body.q, v3(1, 0, 0)));
  state.surface = sand.surface;
  state.pitch = Math.asin(clamp(fwdBody.y, -1, 1)) * 180 / Math.PI;
  pedals(state, intent, speedFwd);
  // Transfer case range and lockers (transfer.js): each change waits for its conditions, then meshes.
  const pedalNow = intent.autoClutch ? state.clutchPedal : intent.clutch || 0;
  const free = state.gear === 0 || (state.box !== 'auto' && engagement(spec, pedalNow) < 0.3);
  stepTransfer(spec, state, intent, { kmh: Math.abs(speedFwd) * 3.6, free, dt }, events);

  // Steering rack (see steering.js): progressive, slip-angle based at speed, with caster.
  const psiNow = state.wheels.reduce((t, w) => t + (w.psiNow ?? state.psi), 0) / 4;
  stepSteering(spec, state, intent, body, L[0].z, speedFwd, psiNow, dt);

  // Suspension (suspension.js): four wheels with their own weight between the tyre and the spring.
  const r = spec.wheel.radius;
  for (let i = 0; i < 4; i++) {
    const c = contacts[i];
    state.wheels[i].water = sand.surface === 'gravel' && c?.hit ? clamp(c.water - c.point.y, 0, sand.maxDepth) || 0 : 0;
  }
  const { load: fz, push, grounded } = stepSuspension(spec, state, contacts, up, L, TYRE.ground[sand.surface || 'sand'] ?? 0, dt);
  if (grounded) state.slope = contacts.reduce((t, c, i) => t + (state.wheels[i].grounded ? Math.acos(clamp(c.normal.y, -1, 1)) : 0), 0) / grounded * 180 / Math.PI;
  if (grounded === 0) state.airTime += dt;
  else {
    if (state.airTime > CHASSIS.minAirTime) {
      let impact = 0;
      for (const c of contacts) if (c?.hit) impact = Math.max(impact, -dot(c.pointVel, c.normal));
      state.landing = clamp((impact - CHASSIS.landingSpeed) / (CHASSIS.hardLanding - CHASSIS.landingSpeed), 0, 1);
      if (state.landing > 0) events.push('landed');
    }
    state.airTime = 0;
  }

  // Engine, converter, nitrous, gearbox and their heat (powertrain.js).
  const { ratio, wheelRpm, drive, inertia: reflected } = stepPowertrain(spec, state, intent, baseSand, speedFwd, dt, events);
  const thr = state.throttle;

  // Wheels.
  const forces = [];
  const mShare = (spec.mass + (state.cargo || 0)) / 4;
  // Rear tyres leave the packed front tracks progressively as the turn tightens.
  const offset = spec.wheelbase * Math.abs(Math.tan(state.steer)) / 2;
  const overlap = clamp(1 - offset / (spec.wheel.width * CHASSIS.rutFade), 0, 1);
  const axleSink = [(state.wheels[0].sink + state.wheels[1].sink) / 2, (state.wheels[2].sink + state.wheels[3].sink) / 2];
  // Handbrake: an analog lever (0..1; true from older callers counts as fully pulled).
  const hb = clamp(Number(intent.handbrake) || 0, 0, 1);
  const couple = activeCouplings(spec, state);
  // Release the centre coupling on the drift pad while the handbrake locks the rear.
  if (sand.surface === 'asphalt' && hb > 0.5 && couple.centre === 'locked') couple.centre = 'open';
  const ctx = [null, null, null, null];
  for (let i = 0; i < 4; i++) {
    const w = state.wheels[i];
    const lw = L[i];
    const c = contacts[i];
    const brakeT = spec.brakes.torque * state.brake * (lw.front ? spec.brakes.frontShare : 1 - spec.brakes.frontShare) * 2
      + (!lw.front ? spec.brakes.handbrake * hb : 0);
    const inertia = spec.wheel.inertia + reflected[i];
    if (!w.grounded) {
      let om = w.omega + (drive[i] * dt) / inertia;
      const stop = ((brakeT + 4) * dt) / inertia;
      w.omega = Math.abs(om) <= stop ? 0 : om - Math.sign(om) * stop;
      w.slip = 0; w.slipSpeed = 0; w.lateralSpeed = 0; w.fx = 0; w.fy = 0;
      w.zDig = Math.max(0, w.zDig - dt * 0.1);
      w.sink = Math.max(0, w.sink - dt * 0.5);
      continue;
    }
    const angle = lw.front ? wheelAngle(spec, state.steer, lw.left) : 0;
    w.angle = angle;
    const heading = rotate(body.q, v3(Math.sin(angle), 0, -Math.cos(angle)));
    w.softness = c.softness;
    ctx[i] = prepareWheel({
      spec, sand, w, psi: w.psiNow ?? state.psi, fz: fz[i], softness: c.softness, heading, normal: c.normal,
      rear: !lw.front, handbrake: hb > 0.5, rock: c.rock,
      ground: sand.surface === 'gravel' ? wheelGround(spec, c, w, w.psiNow ?? state.psi, fz[i]) : null,
      vel: c.pointVel, drive: drive[i], brake: brakeT,
      rutShare: !lw.front && speedFwd > 0.5 ? lerp(1, sand.rutShare, overlap) : 1,
      belly: 0, inertia, mass: mShare, dt, substeps: WHEEL_SUBSTEPS,
    });
  }
  // Sub-steps for all wheels together; locked differentials tie the speeds inside each one, so a tyre
  // that wants to turn faster than its partner drags against it (traction, understeer, wind-up).
  const limits = lsdLimits(couple, state.wheels, r, reflected.map((x) => x + spec.wheel.inertia), dt / WHEEL_SUBSTEPS);
  for (let k = 0; k < WHEEL_SUBSTEPS; k++) {
    for (const c of ctx) if (c) substepWheel(c);
    applyDifferentials(couple, state.wheels, spec.wheel.inertia, limits);
  }
  for (let i = 0; i < 4; i++) {
    const w = state.wheels[i], c = contacts[i];
    w.spin += w.omega * dt;
    // A wheel in the air still pulls on its spring and stops.
    if (!ctx[i]) { if (body.t) forces.push({ force: push[i], point: add(body.t, rotate(body.q, L[i].anchor)) }); continue; }
    const out = finishWheel(ctx[i]);
    forces.push({ force: add(add(push[i], scale(out.fwd, out.fx)), scale(out.right, out.fy)), point: c.point });
  }
  stepBind(state, couple, TRANSFER.bindGrip[sand.surface || 'sand'] ?? 0.12, r, dt, events);
  if (state.bind > 0.95) state.transDamage = Math.min(1, state.transDamage + 0.004 * dt); // axles and joints suffer

  // Each tyre's heat, pressure, wear and damage from this step's forces (tires.js).
  const ambient = ambientOf(baseSand);
  for (let i = 0; i < 4; i++) stepTire(spec, sand, state.wheels[i], { coldPsi: state.psi, ambient, dt, index: i, events });

  if (sand.surface === 'gravel') forces.push(...stepWater(spec, state, { vel: body.vel, right: rotate(body.q, v3(1, 0, 0)) }, contacts, dt, events));

  // Belly drag: an axle sunk past the belly line drags the chassis (never pushes it backwards).
  const vh = v3(body.vel.x, 0, body.vel.z);
  const vhLen = Math.hypot(vh.x, vh.z);
  let belly = 0;
  for (let a = 0; a < 2; a++) if (axleSink[a] > sand.bellySinkage) belly += sand.bellyDragShare * (fz[a * 2] + fz[a * 2 + 1]);
  if (belly > 0 && vhLen > 1e-3) {
    const f = Math.min(belly, (spec.mass * vhLen) / dt);
    forces.push({ force: scale(vh, -f / vhLen), point: null });
  }
  state.belly = belly > 0;

  // Aerodynamic drag at the centre of mass.
  const speed = Math.hypot(body.vel.x, body.vel.y, body.vel.z);
  const drag = scale(body.vel, -0.5 * AIR_DENSITY * spec.dragArea * speed);
  forces.push({ force: drag, point: null });

  // A wing presses on the rear axle.
  if (spec.downforce && body.t) forces.push({ force: scale(up, -0.5 * AIR_DENSITY * spec.downforce * speed * speed), point: add(body.t, rotate(body.q, v3(0, 0, L[2].z))) });

  // Allow modest tyre slip, but cap the shift signal by road speed to avoid hunting on a climb.
  const roadRpm = (Math.abs(speedFwd) / r) * Math.abs(ratio) / RPM_TO_RAD;
  if (state.box === 'auto') {
    const ctx = { pitch: state.pitch, side: state.sideSpeed, speed: speedFwd };
    // The shift map knows the converter slips when unlocked, so it does not sit on the limiter.
    const conv = state.lockup ? 0 : AUTO.slip + AUTO.slipThrottle * thr;
    const shift = autoShift(spec, state, Math.min(wheelRpm, roadRpm * (1 + CHASSIS.shiftSlip)) * (1 + conv), thr, dt, ctx);
    if (shift) { onShift(spec, state, thr); events.push(shift); }
  }

  stepStuck(spec, sand, state, intent, grounded, dt, events);

  return { forces, events, up, fwd: fwdBody };
}

export const psiToKpa = (psi) => psi * PSI_TO_KPA;
export { norm, GRAVITY };
