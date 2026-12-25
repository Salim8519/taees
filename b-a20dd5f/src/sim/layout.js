// Wheel layout in body space (origin at the centre of mass): anchors, rest geometry, wheel order.
// Order: 0 front-left, 1 front-right, 2 rear-left, 3 rear-right. Forward is -z, right is +x.
import { GRAVITY } from '../config/constants.js';

export function wheelLayout(spec) {
  const a = spec.wheelbase * (1 - spec.frontWeight); // COM to front axle
  const b = spec.wheelbase - a;                      // COM to rear axle
  const half = spec.track / 2;
  const s = spec.suspension;
  const loadPerWheel = (spec.mass * GRAVITY) / 4;
  const staticComp = loadPerWheel / s.spring;
  const centreY = -(spec.comHeight - spec.wheel.radius); // wheel centre at static load
  const anchorY = centreY + (s.rest - staticComp);
  const list = [
    { x: -half, z: -a, front: true, left: true },
    { x: half, z: -a, front: true, left: false },
    { x: -half, z: b, front: false, left: true },
    { x: half, z: b, front: false, left: false },
  ];
  // Springs match the weight each axle carries, so a nose-heavy car still sits level.
  const rate = s.frontRate ?? 1;
  return list.map((w, i) => ({ ...w, index: i, rate: w.front ? rate : 2 - rate, anchor: { x: w.x, y: anchorY, z: w.z }, rayLength: s.rest + spec.wheel.radius + 0.5 }));
}
