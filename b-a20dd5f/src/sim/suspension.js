// Suspension with real wheels: each wheel is its own mass between two springs, the tyre below and the car's spring,
// shock absorber and rubber stops above (D018). A bump is taken by the light wheel first, a landing sinks into the
// stops and stays down, and over a crest the wheel drops at its own pace instead of pushing the car into the air.
import { CHASSIS, TYRE } from '../data/tuning.js';
import { SUSPENSION_SUBSTEPS, GRAVITY } from '../config/constants.js';
import { clamp, dot } from './vec.js';

// Separate compression and rebound valves. Above the knee, the bypass lets
// oil escape faster. Position-sensitive shocks close the bypass near the stop.
export function damperForce(s, stroke, velocity) {
  const speed = Math.abs(velocity);
  const slow = Math.min(speed, CHASSIS.kneeSpeed);
  const flow = slow + (speed - slow) * (s.highSpeed ?? CHASSIS.highSpeed);
  const start = CHASSIS.bypassEndStart;
  const end = clamp((stroke / s.travel - start) / (1 - start), 0, 1);
  const valve = velocity < 0 ? -(s.rebound ?? CHASSIS.rebound)
    : CHASSIS.compression * (1 + (s.endZone ?? 0) * end * end);
  return s.damper * valve * flow;
}

// Tyre as a spring: air makes it stiff, an aired-down one swallows stones.
export const tyreRate = (psi) => TYRE.base + TYRE.perPsi * psi;

// The rubber stops at both ends. They push back hard but give little of it back (hydraulic), so nothing pogoes.
function stops(s, x, v) {
  const over = x - s.travel;
  if (over > 0) return Math.max(0, s.bumpStop * over * (1 + over / CHASSIS.stopFirm) + CHASSIS.stopDamping * Math.min(1, over / 0.02) * v);
  if (x < 0) return Math.min(0, CHASSIS.droopStop * x + CHASSIS.droopDamping * v);
  return 0;
}

// One corner for one step, in small sub-steps. w.hub: how far the wheel is pushed up (m), w.hubSpeed: its speed.
// gap: how far the unloaded tyre would stand under the ground now (m), or null in the air; closing: how fast that grows.
// The body above (mass kg) is followed through the step too: without that the stops push one step too long and throw it.
// Returns { link: force on the body along its up axis, tyre: force of the ground on the tyre }, averages over the step.
export function stepCorner(s, w, { gap, closing = 0, rate = 1, k, give = 0, extra = 0, mass }, dt) {
  const n = SUSPENSION_SUBSTEPS, h = dt / n, m = s.unsprung ?? TYRE.unsprung;
  let x = w.hub ?? 0, v = w.hubSpeed ?? 0, g = gap, gs = closing, link = 0, tyre = 0;
  for (let i = 0; i < n; i++) {
    let up = 0;
    if (gap !== null) {
      const squash = g - x, sv = gs - v;
      if (squash > 0) up = Math.min(mass * GRAVITY * TYRE.mostLoad, Math.max(0, k * squash * (1 + squash / TYRE.rim) + (TYRE.damping * (1 + (squash / TYRE.firm) ** 2) + (sv > 0 ? give : give * TYRE.slack)) * sv));
    }
    const down = (s.spring * Math.max(0, x) + damperForce(s, x, v)) * rate + stops(s, x, v) + extra;
    v += ((up - down) * h) / m;
    x += v * h;
    gs += (GRAVITY - down / mass) * h;
    g += gs * h;
    link += down / n; tyre += up / n;
  }
  w.hub = x; w.hubSpeed = v;
  return { link, tyre };
}

// All four corners. Returns { load[], push[], grounded }: load presses the tyre on the ground (grip, sinking), push is
// the force on the body: along its up axis through the spring, and across it where the ground itself is tilted, so a
// bump takes speed from the car instead of giving height for nothing.
// ground: how much the ground itself gives under a hard hit (N s/m).
export function stepSuspension(spec, state, contacts, up, layout, ground, dt) {
  const s = spec.suspension, load = [0, 0, 0, 0], push = [null, null, null, null];
  const bar = [[0, 1], [2, 3]].flatMap(([a, b]) => {
    const f = ((state.wheels[a].hub ?? 0) - (state.wheels[b].hub ?? 0)) * s.antiRoll;
    return [f, -f];
  });
  let grounded = 0;
  const share = [spec.frontWeight, spec.frontWeight, 1 - spec.frontWeight, 1 - spec.frontWeight], whole = spec.mass + (state.cargo || 0);
  for (let i = 0; i < 4; i++) {
    const w = state.wheels[i], c = contacts[i], hit = !!c?.hit, n = hit ? c.normal : up, square = Math.max(TYRE.leastSquare, dot(n, up));
    // A flat tyre drops its corner. Deeper than the rim the body itself is on the ground.
    const gap = hit ? Math.min(s.travel + TYRE.most, s.rest + (w.radius || spec.wheel.radius) - c.dist - w.sink) : null;
    const f = stepCorner(s, w, { gap, closing: hit ? -dot(c.pointVel, n) / square : 0, rate: layout[i].rate, k: tyreRate(w.psiNow ?? state.psi),
      give: ground, extra: bar[i], mass: whole * share[i] / 2 }, dt);
    w.compression = clamp(w.hub, 0, s.travel);
    w.grounded = f.tyre > 1;
    if (w.grounded) grounded++;
    load[i] = w.load = f.tyre / square;
    push[i] = { x: up.x * f.link + f.tyre * (n.x / square - up.x), y: up.y * f.link + f.tyre * (n.y / square - up.y), z: up.z * f.link + f.tyre * (n.z / square - up.z) };
  }
  return { load, push, grounded };
}
