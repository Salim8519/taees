// Engine: torque curve lookup, friction (engine braking), turbo boost, nitrous and power maths.
import { spool, chargeEfficiency, chargeTarget } from './induction.js';
import { CHARGE } from '../data/tuning.js';
export { updateBoost } from './induction.js';

export const RPM_TO_RAD = Math.PI / 30;

// Torque at rpm, scaled by engine tune parts (torqueScale, 1 when stock).
export function curveTorque(engine, rpm) {
  const filling = engine.cam ? rawCurve(engine.cam, rpm) : 1;
  return rawCurve(engine.torque, rpm) * filling * (engine.torqueScale ?? 1);
}

function rawCurve(pts, rpm) {
  if (rpm <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [r1, t1] = pts[i];
    if (rpm <= r1) {
      const [r0, t0] = pts[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return pts[pts.length - 1][1];
}

export const powerKw = (torqueNm, rpm) => (torqueNm * rpm) / 9549;

export const frictionTorque = (engine, rpm) => engine.frictionBase + engine.frictionPerRpm * rpm;

// Crank torque for this step (before gearing). Zero at or over the redline (limiter).
export function crankTorque(spec, rpm, throttle, boost, nitroOn, temp = CHARGE.ambientC) {
  const e = spec.engine;
  if (rpm >= e.redline) return -frictionTorque(e, rpm);
  const t = curveTorque(e, rpm) * throttle * (1 + boost * (spec.turbo?.gain || 0)) * chargeEfficiency(temp);
  const n = nitroOn ? spec.nitrous.torque : 0;
  return t + n - frictionTorque(e, rpm) * (1 - throttle) * 0.6;
}

// Steady full throttle in high boost, no nitrous. Cooling airflow matches the test speed.
export function steadyTorque(spec, rpm, speed) {
  const boost = spool(spec.turbo, rpm);
  return crankTorque(spec, rpm, 1, boost, false, chargeTarget(spec.turbo, boost, speed));
}

export function dynoCurve(spec, step = 100) {
  const out = [];
  for (let rpm = spec.engine.idle; rpm < spec.engine.redline; rpm += step) {
    const torque = steadyTorque(spec, rpm, CHARGE.fullFlowSpeed);
    const intakeC = chargeTarget(spec.turbo, spool(spec.turbo, rpm), CHARGE.fullFlowSpeed);
    out.push({ rpm, torque, kw: powerKw(torque, rpm), intakeC });
  }
  return out;
}
