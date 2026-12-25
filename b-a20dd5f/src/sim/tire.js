// Tire grip curve (simplified magic formula), side slip with relaxation, and the friction-circle limit.
import { clamp, lerp } from './vec.js';
export function slipCurve(x, peak, shape) {
  const B = 2.6 / peak;
  return Math.sin(shape * Math.atan(B * x));
}

export function slipRatio(omega, radius, vLong) {
  return (omega * radius - vLong) / Math.max(Math.abs(vLong), 0.5);
}

// Longitudinal force from slip. Positive pushes the car forward along the wheel heading.
export function longForce(tire, fz, mu, slip) {
  return fz * mu * slipCurve(slip, tire.peakSlip, tire.shape);
}

export function latForce(tire, fz, mu, vLat, vLong) {
  const alpha = Math.atan2(vLat, Math.max(Math.abs(vLong), 1.0));
  return -fz * mu * slipCurve(alpha, tire.peakAngle, tire.shape);
}

// Scale (fx, fy) to stay inside mu * fz.
export function frictionCircle(fx, fy, limit) {
  const m = Math.hypot(fx, fy);
  if (m <= limit || m < 1e-6) return [fx, fy];
  const s = limit / m;
  return [fx * s, fy * s];
}

// Lateral slip angle (rad) where this tyre gives its peak side force: softer sidewalls at low pressure
// (and a flat tyre) reach it later, so they answer the wheel more lazily.
export function peakSlipAngle(spec, psi, flat = 0) {
  const t = clamp((psi - spec.tire.minPsi) / (spec.tire.maxPsi - spec.tire.minPsi), 0, 1);
  return spec.tire.peakAngle * lerp(spec.tire.softPeak ?? 1.45, 1, t) * (1 + 0.6 * flat);
}

// Side slip angle with relaxation: a tyre must roll part of a metre before its side force builds,
// longer when soft. Mutates w.alpha; returns it.
export function relaxedSlip(spec, w, vLat, vLong, psi, dt) {
  const target = Math.atan2(vLat, Math.max(Math.abs(vLong), 1.0));
  const t = clamp((psi - spec.tire.minPsi) / (spec.tire.maxPsi - spec.tire.minPsi), 0, 1);
  const length = (spec.tire.relax ?? 0.5) * lerp(2, 1, t) * (1 + (w.flat || 0));
  w.alpha = (w.alpha || 0) + (target - (w.alpha || 0)) * Math.min(1, ((Math.abs(vLong) + 1) * dt) / length);
  return w.alpha;
}
