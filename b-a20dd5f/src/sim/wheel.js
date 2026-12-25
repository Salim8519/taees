// One wheel on the ground: sand sinkage and resistance, wheel spin, and the tire force on the chassis.
// Longitudinal force uses a stick / slip solve per sub-step so a braked or slowly rolling wheel
// holds on a slope without jitter; a spinning wheel uses the grip curve (sand rewards wheel speed).
import { dot, cross, norm, sub, scale, clamp, lerp } from './vec.js';
import { slipCurve, slipRatio, frictionCircle, peakSlipAngle, relaxedSlip } from './tire.js';
import { compoundOf } from './tires.js';
import { groundPressure, staticSinkage, resistance, sandGrip, sandAt, updateDig, digFactor } from './sand.js';
import { CHASSIS } from '../data/tuning.js';
import { GROUND } from '../data/ground.js';
import { GRAVITY } from '../config/constants.js';

const G = { x: 0, y: -GRAVITY, z: 0 };

// Contact frame from the ground normal and the wheel heading (world vectors).
export function contactFrame(normal, heading) {
  const fwd = norm(sub(heading, scale(normal, dot(heading, normal))));
  return { fwd, right: cross(fwd, normal) };
}

// Sinkage for this wheel. Returns { z, z0, sandType }.
export function wheelSinkage(spec, sand, w, psi, fz, softness) {
  const sandType = sandAt(sand, softness);
  const p = groundPressure(spec.tire, psi, Math.max(fz, 1));
  const z0 = fz > 1 ? staticSinkage(sandType, p) : 0;
  return { z: Math.min(z0 + w.zDig, sand.maxSinkage), z0, sandType };
}

// Advance one grounded wheel. p = { spec, sand, w, psi, fz, softness, heading, normal, vel,
//   drive, brake, rutShare, belly, inertia, mass, dt, substeps }. Mutates w; returns { fx, fy, fwd, right }.
// The car steps all four wheels together (prepareWheel, substepWheel, finishWheel) so locked
// differentials can tie wheel speeds inside every sub-step, where the tyres really fight each other.
export function stepWheel(p) {
  const c = prepareWheel(p);
  for (let i = 0; i < c.n; i++) substepWheel(c);
  return finishWheel(c);
}

export function prepareWheel(p) {
  const { spec, sand, w, fz, dt } = p;
  const r = w.radius || spec.wheel.radius; // a flat tyre rolls on a smaller radius
  const { fwd, right } = contactFrame(p.normal, p.heading);
  const vLong = dot(p.vel, fwd);
  const vLat = dot(p.vel, right);
  let mu = sandGrip(sand, p.psi, spec.tire.sandTread);
  if (sand.surface === 'asphalt') mu = (!p.rear ? sand.grip : p.handbrake ? sand.lockedGrip : sand.rearGrip) * compoundOf(spec).asphalt;
  const g = p.ground; // the wadi: grip, rolling loss and sinking blended from its kinds of ground (ground.js)
  if (g) mu = g.mu * (p.rock ? 1 : lerp(GROUND.slope.least, 1, clamp((p.normal.y - GROUND.slope.none) / (GROUND.slope.full - GROUND.slope.none), 0, 1)));
  // Load transfer cannot create grip. A heavily loaded patch has diminishing returns.
  const loadRatio = clamp(fz / CHASSIS.referenceLoad, 0.5, 2);
  // A landing presses for a blink only: the ground shears, it does not grip three times harder.
  const usual = (CHASSIS.gripLoad * spec.mass * GRAVITY) / 4, held = Math.min(fz, usual + CHASSIS.gripOver * Math.max(0, fz - usual));
  // Rubber temperature, wear, damage and a flat tyre scale the grip (tires.js).
  const limit = mu * held * loadRatio ** -CHASSIS.loadSensitivity * (1 - CHASSIS.looseGripLoss * p.softness) * (w.grip ?? 1);
  w.lateralSpeed = vLat;

  // Sand resistance acts like a brake that can only stop the wheel, never spin it backwards.
  const sink = g ? g : sand.surface ? { z: 0, z0: 0, sandType: sand.firm } : wheelSinkage(spec, sand, w, p.psi, fz, p.softness);
  const v = Math.abs(vLong), fast = g ? g.rough * Math.max(0, v - GROUND.crawl) * held : sand.surface ? 0 : (sand.plough ?? 0) * spec.wheel.width * sink.z0 * v * Math.min(v, sand.ploughMost ?? 18) * loadRatio;
  const res = (g ? g.res : resistance(sink.sandType, spec.wheel.width, sink.z0) * digFactor(sand, w.zDig) * p.rutShare) + p.belly + fast;
  const block = p.brake + (res + (g ? g.roll : sand.rollingCoeff) * fz * (w.rollMul ?? 1)) * r;

  // Share grip before integrating wheel spin. Otherwise the wheel loses torque
  // for forward grip that the chassis never gets while cornering.
  const need = -p.mass * (vLat / dt + dot(G, right));
  const speed = Math.abs(vLong);
  const alpha = relaxedSlip(spec, w, vLat, vLong, p.psi, dt);
  // Loose ground piles up beside a tyre that moves sideways, so it holds more across than along.
  const steady = sand.surface !== 'asphalt' && !(p.rear && p.handbrake), side = !steady ? limit : g && !p.rock ? limit * Math.min(CHASSIS.sideBite, GROUND.sideTop / g.mu) : limit * clamp(CHASSIS.sideMost / mu, 1, CHASSIS.sideBite);
  let cap = Math.abs(side * slipCurve(alpha, peakSlipAngle(spec, p.psi, w.flat || 0), spec.tire.shape));
  if (speed < 3) cap = Math.max(cap, side * 0.9 * (1 - speed / 3));
  return { p, w, r, fwd, right, vLong, limit, block, sink, res, n: p.substeps, h: dt / p.substeps,
    gA: dot(G, fwd), lateral: clamp(need, -cap, cap), steady, side, fxSum: 0, fySum: 0 };
}

export function substepWheel(c) {
  const { p, w, r, h, block, limit } = c;
  const I = p.inertia, m = p.mass;
  // Off the asphalt the tyre holds its line first and pulls with the grip that is left, so full gas in a turn
  // runs wide instead of spinning the car round (L034). The handbrake still lets the tail go.
  const share = c.side > 0 ? c.lateral / c.side : 0, along = c.steady ? limit * Math.max(CHASSIS.leastPull, Math.sqrt(1 - share * share)) : limit;
  const longitudinal = longSolve(w.omega, c.vLong, p.drive, block, r, m, I, c.gA, h, along, p.spec.tire);
  const [fx, fy] = c.steady ? [longitudinal, c.lateral] : frictionCircle(longitudinal, c.lateral, limit);
  c.fySum += fy;
  // Wheel spin from drive, tire reaction and blocking torque (blocking never reverses spin).
  let omega = w.omega + ((p.drive - fx * r) * h) / I;
  const stop = (block * h) / I;
  omega = Math.abs(omega) <= stop ? 0 : omega - Math.sign(omega) * stop;
  w.omega = omega;
  c.vLong += (fx / m + c.gA) * h;
  c.fxSum += fx;
}

export function finishWheel(c) {
  const { p, w, r, sink } = c;
  const { spec, sand, fz, dt } = p;
  const fx = c.fxSum / c.n, fy = c.fySum / c.n;
  const slip = slipRatio(w.omega, r, dot(p.vel, c.fwd));
  // Digging needs weight on the wheel: a nearly unloaded wheel just throws sand.
  const loadShare = clamp(fz / ((spec.mass * GRAVITY) / 4), 0, 1.5);
  w.mud = p.ground?.mud || 0;
  w.zDig = updateDig(p.ground ? { ...sand, digRate: p.ground.digRate } : sand, w.zDig, slip * loadShare, w.omega * r, dot(p.vel, c.fwd), dt);
  w.sink += (sink.z - w.sink) * Math.min(1, dt / CHASSIS.sinkSeconds); // sand gives way over a moment
  w.slip = slip;
  w.slipSpeed = w.omega * r - dot(p.vel, c.fwd);
  w.fx = fx;
  w.fy = fy;
  w.resistance = c.res;
  return { fx, fy, fwd: c.fwd, right: c.right };
}

// Longitudinal tire force for one sub-step: stick (exact no-slip force) if grip allows, else curve.
// Blocking torque (brake, sand) works like static friction on the wheel: it may hold it still
// (locked candidate) or, once overcome, act fully against the direction it turns.
function longSolve(omega, v, drive, block, r, m, I, gA, h, limit, tire) {
  const denom = h * (1 / m + (r * r) / I);
  let stick;
  if (block > 0) {
    const fLock = (-m * v) / h - m * gA;             // force that stops the car on a still wheel
    const hold = drive - fLock * r + (omega * I) / h; // torque the block must supply to keep it still
    if (Math.abs(hold) <= block) stick = fLock;
    else {
      const s = Math.sign(hold);
      stick = (omega * r - v + h * (((drive - s * block) * r) / I - gA)) / denom;
    }
  } else {
    stick = (omega * r - v + h * ((drive * r) / I - gA)) / denom;
  }
  if (Math.abs(stick) <= limit) return stick;
  const slip = slipRatio(omega, r, v);
  const dir = Math.abs(slip) > 1e-3 ? Math.sign(slip) : Math.sign(stick);
  return dir * limit * Math.abs(slipCurve(Math.max(Math.abs(slip), 0.02), tire.peakSlip, tire.shape));
}
